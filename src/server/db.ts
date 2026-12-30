import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

/**
 * Each entry takes the database up one version, and user_version says how many have already run.
 * An entry that has been released must never change, because existing databases will not run it again.
 */
export const MIGRATIONS = [
  `
CREATE TABLE groups (
  id         INTEGER PRIMARY KEY,
  token      TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  sample     INTEGER NOT NULL DEFAULT 0,
  revision   INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
) STRICT;

CREATE TABLE members (
  id           TEXT PRIMARY KEY,
  group_id     INTEGER NOT NULL REFERENCES groups(id),
  name         TEXT NOT NULL,
  color        INTEGER NOT NULL,
  position     INTEGER NOT NULL,
  bank_bin     TEXT,
  account_no   TEXT,
  account_name TEXT,
  UNIQUE (group_id, id)
) STRICT;

CREATE TABLE expenses (
  id         TEXT PRIMARY KEY,
  group_id   INTEGER NOT NULL REFERENCES groups(id),
  title      TEXT NOT NULL,
  category   TEXT NOT NULL,
  amount     INTEGER NOT NULL CHECK (amount > 0),
  payer_id   TEXT NOT NULL,
  mode       TEXT NOT NULL CHECK (mode IN ('equal', 'shares', 'exact')),
  spent_on   TEXT NOT NULL,
  version    INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  deleted_at TEXT,
  UNIQUE (group_id, id),
  FOREIGN KEY (group_id, payer_id) REFERENCES members (group_id, id)
) STRICT;

-- "owed" is stored, not recomputed, so a later change to the rounding rule cannot rewrite old expenses.
-- group_id is repeated so that the foreign keys rule out shares for a member of another group.
CREATE TABLE shares (
  group_id   INTEGER NOT NULL,
  expense_id TEXT NOT NULL,
  member_id  TEXT NOT NULL,
  position   INTEGER NOT NULL,
  value      INTEGER NOT NULL,
  owed       INTEGER NOT NULL CHECK (owed >= 0),
  PRIMARY KEY (expense_id, member_id),
  FOREIGN KEY (group_id, expense_id) REFERENCES expenses (group_id, id),
  FOREIGN KEY (group_id, member_id) REFERENCES members (group_id, id)
) STRICT, WITHOUT ROWID;

CREATE TABLE payments (
  id         TEXT PRIMARY KEY,
  group_id   INTEGER NOT NULL REFERENCES groups(id),
  from_id    TEXT NOT NULL,
  to_id      TEXT NOT NULL,
  amount     INTEGER NOT NULL CHECK (amount > 0),
  paid_on    TEXT NOT NULL,
  created_at TEXT NOT NULL,
  deleted_at TEXT,
  CHECK (from_id <> to_id),
  FOREIGN KEY (group_id, from_id) REFERENCES members (group_id, id),
  FOREIGN KEY (group_id, to_id) REFERENCES members (group_id, id)
) STRICT;

CREATE TABLE events (
  id         INTEGER PRIMARY KEY,
  group_id   INTEGER NOT NULL REFERENCES groups(id),
  kind       TEXT NOT NULL,
  actor      TEXT NOT NULL,
  subject_id TEXT,
  label      TEXT NOT NULL,
  amount     INTEGER,
  changes    TEXT NOT NULL,
  at         TEXT NOT NULL
) STRICT;

CREATE INDEX members_by_group ON members (group_id, position);
CREATE INDEX expenses_by_group ON expenses (group_id, spent_on);
CREATE INDEX payments_by_group ON payments (group_id, paid_on);
CREATE INDEX events_by_group ON events (group_id, id);

-- The history is append-only, even for code with a bug in it.
CREATE TRIGGER events_no_update BEFORE UPDATE ON events BEGIN SELECT RAISE(ABORT, 'history is append-only'); END;
CREATE TRIGGER events_no_delete BEFORE DELETE ON events BEGIN SELECT RAISE(ABORT, 'history is append-only'); END;
`,
  `
ALTER TABLE groups ADD COLUMN closed_at TEXT;
ALTER TABLE members ADD COLUMN left_at TEXT;
`,
]

export type Db = DatabaseSync

export function openDb(path: string): Db {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;')
  // Two processes may open the same file at once, so check and upgrade under one lock.
  transaction(db, () => {
    const { user_version: version } = db.prepare('PRAGMA user_version').get() as { user_version: number }
    if (version > MIGRATIONS.length) throw new Error(`${path} was written by a newer version of this app`)
    if (version === MIGRATIONS.length) return
    for (const sql of MIGRATIONS.slice(version)) db.exec(sql)
    db.exec(`PRAGMA user_version = ${MIGRATIONS.length}`)
  })
  return db
}

export function transaction<T>(db: Db, work: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

const shared = globalThis as { songPhangDb?: Db }

/** One connection per process. Kept on globalThis because dev reloads re-run this module. */
export function getDb(): Db {
  shared.songPhangDb ??= openDb(process.env.DATABASE_PATH || 'data/song-phang.db')
  return shared.songPhangDb
}
