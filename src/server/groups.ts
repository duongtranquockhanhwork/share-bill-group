import { randomBytes, randomUUID } from 'node:crypto'
import type { Change, Expense, ExpenseShare, Group, HistoryEvent, Member, Payment } from '@/core/model'
import { formatVnd } from '@/core/money'
import { SplitError, split } from '@/core/split'
import { type Db, transaction } from './db'
import type { ExpenseBody, ExpensePatch, MemberPatch, NewExpense, NewGroup, NewMember, NewPayment } from './schemas'

export type Problem =
  'not-found' | 'conflict' | 'member-in-use' | 'name-taken' | 'too-many-members' | 'bad-split' | 'invalid'

export class GroupError extends Error {
  constructor(readonly problem: Problem) {
    super(problem)
  }
}

export const MAX_MEMBERS = 30
const HISTORY_LIMIT = 200

interface GroupRow {
  id: number
  token: string
  name: string
  sample: number
  revision: number
  created_at: string
}

type Row = Record<string, string | number | null>

/** Every rule about what may change in a group lives here. Each public method is one transaction. */
export class Groups {
  constructor(
    private readonly db: Db,
    private readonly now: () => Date = () => new Date(),
  ) {}

  create({ name, members }: NewGroup, sample = false): Group {
    if (new Set(members.map(nameKey)).size !== members.length) throw new GroupError('name-taken')
    return transaction(this.db, () => {
      // 128 random bits. Whoever holds the link is in the group, so it must not be guessable.
      const token = randomBytes(16).toString('base64url')
      this.run(
        'INSERT INTO groups (token, name, sample, created_at) VALUES (?, ?, ?, ?)',
        token,
        name,
        sample ? 1 : 0,
        this.at(),
      )
      const group = this.group(token)
      members.forEach((member, position) => {
        this.run(
          'INSERT INTO members (id, group_id, name, color, position) VALUES (?, ?, ?, ?, ?)',
          randomUUID(),
          group.id,
          member,
          position,
          position,
        )
      })
      this.log(group, 'group.created', members[0] ?? '', null, name)
      return this.snapshot(this.group(token))
    })
  }

  get(token: string): Group {
    // A transaction, so that the several reads all see the same moment.
    return transaction(this.db, () => this.snapshot(this.group(token)))
  }

  revision(token: string): number {
    return this.group(token).revision
  }

  addMember(token: string, { id, name, actorId }: NewMember): Group {
    return this.change(token, (group) => {
      if (this.alreadyIn('members', group, id)) return
      const members = this.members(group)
      if (members.length >= MAX_MEMBERS) throw new GroupError('too-many-members')
      this.requireFreeName(members, name)
      const next = this.one(
        'SELECT coalesce(max(position), -1) + 1 AS position FROM members WHERE group_id = ?',
        group.id,
      )
      const position = Number(next?.position)
      this.run(
        'INSERT INTO members (id, group_id, name, color, position) VALUES (?, ?, ?, ?, ?)',
        id,
        group.id,
        name,
        position,
        position,
      )
      this.log(group, 'member.added', actorId ? this.memberName(members, actorId) : name, id, name)
    })
  }

  updateMember(token: string, id: string, patch: MemberPatch): Group {
    return this.change(token, (group) => {
      const members = this.members(group)
      const actor = this.memberName(members, patch.actorId)
      const member = members.find((candidate) => candidate.id === id)
      if (!member) throw new GroupError('not-found')
      let name = member.name
      if (patch.name !== undefined && patch.name !== name) {
        this.requireFreeName(
          members.filter((other) => other.id !== id),
          patch.name,
        )
        this.run('UPDATE members SET name = ? WHERE id = ?', patch.name, id)
        this.log(group, 'member.renamed', actor, id, patch.name, null, [
          { field: 'name', before: name, after: patch.name },
        ])
        name = patch.name
      }
      if (patch.bank !== undefined) {
        const { bin = null, accountNo = null, accountName = null } = patch.bank ?? {}
        if (bin === member.bankBin && accountNo === member.accountNo && accountName === member.accountName) return
        this.run(
          'UPDATE members SET bank_bin = ?, account_no = ?, account_name = ? WHERE id = ?',
          bin,
          accountNo,
          accountName,
          id,
        )
        // Changing where money goes is worth a line in the history. The number itself is not copied there.
        this.log(group, 'member.bank', actor, id, name)
      }
    })
  }

  removeMember(token: string, id: string, actorId: string): Group {
    return this.change(token, (group) => {
      const members = this.members(group)
      const actor = this.memberName(members, actorId)
      const name = this.memberName(members, id)
      const used = this.one(
        `SELECT 1 AS used WHERE EXISTS (SELECT 1 FROM shares WHERE member_id = :id)
            OR EXISTS (SELECT 1 FROM expenses WHERE payer_id = :id)
            OR EXISTS (SELECT 1 FROM payments WHERE :id IN (from_id, to_id))`,
        { id },
      )
      if (used || members.length === 1) throw new GroupError('member-in-use')
      this.run('DELETE FROM members WHERE id = ?', id)
      this.log(group, 'member.removed', actor, id, name)
    })
  }

  addExpense(token: string, body: NewExpense): Group {
    return this.change(token, (group) => {
      // The browser picks the id, so sending the same request again after a lost reply adds nothing.
      if (this.alreadyIn('expenses', group, body.id)) return
      const actor = this.memberName(this.members(group), body.actorId)
      const shares = this.shares(group, body.id, body)
      this.run(
        `INSERT INTO expenses (id, group_id, title, category, amount, payer_id, mode, spent_on, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        body.id,
        group.id,
        body.title,
        body.category,
        body.amount,
        body.payerId,
        body.mode,
        body.spentOn,
        this.at(),
      )
      this.writeShares(group, body.id, shares)
      this.log(group, 'expense.added', actor, body.id, body.title, body.amount)
    })
  }

  editExpense(token: string, id: string, body: ExpensePatch): Group {
    return this.change(token, (group) => {
      const members = this.members(group)
      const actor = this.memberName(members, body.actorId)
      const before = this.expenses(group).find((expense) => expense.id === id)
      if (!before) throw new GroupError('not-found')
      // Someone else saved first. Refuse rather than quietly undo their edit.
      if (before.version !== body.version) throw new GroupError('conflict')
      const shares = this.shares(group, id, body)
      const changes = describeChanges(before, { ...body, shares }, members)
      if (changes.length === 0) return
      this.run(
        `UPDATE expenses SET title = ?, category = ?, amount = ?, payer_id = ?, mode = ?, spent_on = ?, version = version + 1
         WHERE id = ?`,
        body.title,
        body.category,
        body.amount,
        body.payerId,
        body.mode,
        body.spentOn,
        id,
      )
      this.run('DELETE FROM shares WHERE expense_id = ?', id)
      this.writeShares(group, id, shares)
      this.log(group, 'expense.edited', actor, id, body.title, body.amount, changes)
    })
  }

  addPayment(token: string, body: NewPayment): Group {
    return this.change(token, (group) => {
      if (this.alreadyIn('payments', group, body.id)) return
      if (body.fromId === body.toId) throw new GroupError('invalid')
      const members = this.members(group)
      const actor = this.memberName(members, body.actorId)
      const label = `${this.memberName(members, body.fromId)} → ${this.memberName(members, body.toId)}`
      this.run(
        'INSERT INTO payments (id, group_id, from_id, to_id, amount, paid_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        body.id,
        group.id,
        body.fromId,
        body.toId,
        body.amount,
        body.paidOn,
        this.at(),
      )
      this.log(group, 'payment.added', actor, body.id, label, body.amount)
    })
  }

  /** Deleting only hides the row, so it can be restored with the exact amounts it had. */
  setDeleted(token: string, what: 'expense' | 'payment', id: string, actorId: string, deleted: boolean): Group {
    return this.change(token, (group) => {
      const members = this.members(group)
      const actor = this.memberName(members, actorId)
      const row = this.one(
        what === 'expense'
          ? 'SELECT title, amount, deleted_at FROM expenses WHERE id = ? AND group_id = ?'
          : 'SELECT from_id, to_id, amount, deleted_at FROM payments WHERE id = ? AND group_id = ?',
        id,
        group.id,
      )
      if (!row) throw new GroupError('not-found')
      if ((row.deleted_at !== null) === deleted) return
      this.run(`UPDATE ${what}s SET deleted_at = ? WHERE id = ?`, deleted ? this.at() : null, id)
      const label =
        what === 'expense'
          ? String(row.title)
          : `${this.memberName(members, String(row.from_id))} → ${this.memberName(members, String(row.to_id))}`
      this.log(group, `${what}.${deleted ? 'deleted' : 'restored'}`, actor, id, label, Number(row.amount))
    })
  }

  private change(token: string, work: (group: GroupRow) => void): Group {
    return transaction(this.db, () => {
      const group = this.group(token)
      work(group)
      return this.snapshot(this.group(token))
    })
  }

  /** Writes one line of history and moves the group to its next revision. */
  private log(
    group: GroupRow,
    kind: HistoryEvent['kind'],
    actor: string,
    subjectId: string | null,
    label: string,
    amount: number | null = null,
    changes: Change[] = [],
  ): void {
    this.run(
      'INSERT INTO events (group_id, kind, actor, subject_id, label, amount, changes, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      group.id,
      kind,
      actor,
      subjectId,
      label,
      amount,
      JSON.stringify(changes),
      this.at(),
    )
    this.run('UPDATE groups SET revision = revision + 1 WHERE id = ?', group.id)
  }

  private shares(group: GroupRow, expenseId: string, body: ExpenseBody): ExpenseShare[] {
    const known = new Set(this.members(group).map((member) => member.id))
    if (!known.has(body.payerId) || !body.shares.every((share) => known.has(share.memberId)))
      throw new GroupError('invalid')
    try {
      const owed = split(body.amount, body.mode, body.shares, expenseId)
      return owed.map((share, index) => ({
        ...share,
        value: body.mode === 'equal' ? 1 : (body.shares[index]?.value ?? 0),
      }))
    } catch (error) {
      if (error instanceof SplitError) throw new GroupError('bad-split')
      throw error
    }
  }

  private writeShares(group: GroupRow, expenseId: string, shares: ExpenseShare[]): void {
    shares.forEach((share, position) => {
      this.run(
        'INSERT INTO shares (group_id, expense_id, member_id, position, value, owed) VALUES (?, ?, ?, ?, ?, ?)',
        group.id,
        expenseId,
        share.memberId,
        position,
        share.value,
        share.owed,
      )
    })
  }

  /** True for a repeated request. An id that belongs to another group is refused instead. */
  private alreadyIn(table: 'members' | 'expenses' | 'payments', group: GroupRow, id: string): boolean {
    const row = this.one(`SELECT group_id FROM ${table} WHERE id = ?`, id)
    if (row && row.group_id !== group.id) throw new GroupError('invalid')
    return row !== undefined
  }

  private requireFreeName(members: Member[], name: string): void {
    if (members.some((member) => nameKey(member.name) === nameKey(name))) throw new GroupError('name-taken')
  }

  private memberName(members: Member[], id: string): string {
    const member = members.find((candidate) => candidate.id === id)
    if (!member) throw new GroupError('invalid')
    return member.name
  }

  private group(token: string): GroupRow {
    const row = this.one('SELECT * FROM groups WHERE token = ?', token)
    if (!row) throw new GroupError('not-found')
    return row as unknown as GroupRow
  }

  private snapshot(group: GroupRow): Group {
    const deleted = this.all(
      `SELECT id FROM expenses WHERE group_id = :id AND deleted_at IS NOT NULL
       UNION ALL SELECT id FROM payments WHERE group_id = :id AND deleted_at IS NOT NULL`,
      { id: group.id },
    )
    return {
      token: group.token,
      name: group.name,
      sample: group.sample === 1,
      createdAt: group.created_at,
      revision: group.revision,
      members: this.members(group),
      expenses: this.expenses(group),
      payments: this.payments(group),
      history: this.history(group),
      deletedIds: deleted.map((row) => String(row.id)),
    }
  }

  private members(group: GroupRow): Member[] {
    return this.all(
      `SELECT id, name, color, bank_bin AS bankBin, account_no AS accountNo, account_name AS accountName
       FROM members WHERE group_id = ? ORDER BY position`,
      group.id,
    ) as unknown as Member[]
  }

  private expenses(group: GroupRow): Expense[] {
    const shares = Map.groupBy(
      this.all('SELECT * FROM shares WHERE group_id = ? ORDER BY expense_id, position', group.id),
      (row) => row.expense_id,
    )
    const rows = this.all(
      `SELECT id, title, category, amount, payer_id AS payerId, mode, spent_on AS spentOn, version
       FROM expenses WHERE group_id = ? AND deleted_at IS NULL ORDER BY spent_on DESC, created_at DESC, rowid DESC`,
      group.id,
    )
    return rows.map((row) => ({
      ...(row as unknown as Omit<Expense, 'shares'>),
      shares: (shares.get(row.id ?? '') ?? []).map((share) => ({
        memberId: String(share.member_id),
        value: Number(share.value),
        owed: Number(share.owed),
      })),
    }))
  }

  private payments(group: GroupRow): Payment[] {
    return this.all(
      `SELECT id, from_id AS fromId, to_id AS toId, amount, paid_on AS paidOn
       FROM payments WHERE group_id = ? AND deleted_at IS NULL ORDER BY paid_on DESC, created_at DESC, rowid DESC`,
      group.id,
    ) as unknown as Payment[]
  }

  private history(group: GroupRow): HistoryEvent[] {
    const rows = this.all(
      `SELECT id, kind, actor, subject_id AS subjectId, label, amount, changes, at
       FROM events WHERE group_id = ? ORDER BY id DESC LIMIT ${HISTORY_LIMIT}`,
      group.id,
    )
    return rows.map((row) => ({ ...(row as unknown as HistoryEvent), changes: JSON.parse(String(row.changes)) }))
  }

  private at(): string {
    return this.now().toISOString()
  }

  private run(sql: string, ...values: (string | number | null)[]): void {
    this.db.prepare(sql).run(...values)
  }

  private one(sql: string, ...values: (string | number | null | Record<string, string | number>)[]): Row | undefined {
    return this.all(sql, ...values)[0]
  }

  private all(sql: string, ...values: (string | number | null | Record<string, string | number>)[]): Row[] {
    const rows = this.db.prepare(sql).all(...(values as string[])) as Row[]
    // node:sqlite rows have no prototype, which React refuses to pass from server to browser.
    return rows.map((row) => ({ ...row }))
  }
}

function nameKey(name: string): string {
  return name.normalize('NFC').toLocaleLowerCase('vi')
}

function describeChanges(
  before: Expense,
  after: ExpenseBody & { shares: ExpenseShare[] },
  members: Member[],
): Change[] {
  const name = (id: string) => members.find((member) => member.id === id)?.name ?? '?'
  const splitText = (mode: string, shares: ExpenseShare[]) =>
    `${mode}|${shares.map((share) => `${name(share.memberId)} ${formatVnd(share.owed)}`).join(', ')}`
  const all: Change[] = [
    { field: 'title', before: before.title, after: after.title },
    { field: 'amount', before: formatVnd(before.amount), after: formatVnd(after.amount) },
    { field: 'payer', before: name(before.payerId), after: name(after.payerId) },
    { field: 'split', before: splitText(before.mode, before.shares), after: splitText(after.mode, after.shares) },
    { field: 'date', before: before.spentOn, after: after.spentOn },
    { field: 'category', before: before.category, after: after.category },
  ]
  return all.filter((change) => change.before !== change.after)
}
