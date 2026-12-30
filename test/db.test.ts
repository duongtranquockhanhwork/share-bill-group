import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { MIGRATIONS, openDb } from '@/server/db'
import { Groups } from '@/server/groups'

let folder: string
let path: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'song-phang-'))
  path = join(folder, 'test.db')
})
afterEach(() => rmSync(folder, { recursive: true }))

test('a database from the first version is upgraded and keeps its data', () => {
  const old = new DatabaseSync(path)
  old.exec(`${MIGRATIONS[0]} PRAGMA user_version = 1;
    INSERT INTO groups (id, token, name, created_at) VALUES (1, 'old-link', 'Đà Lạt', '2026-12-01T00:00:00.000Z');
    INSERT INTO members (id, group_id, name, color, position) VALUES ('m1', 1, 'An', 0, 0);`)
  old.close()

  const db = openDb(path)
  const group = new Groups(db).get('old-link')
  expect(group).toMatchObject({ name: 'Đà Lạt', closedAt: null, members: [{ name: 'An', left: false }] })
  db.close()

  // Opening it again changes nothing.
  const again = openDb(path)
  expect(new Groups(again).get('old-link')).toEqual(group)
  again.close()
})

test('refuses a database from a newer version instead of damaging it', () => {
  const newer = new DatabaseSync(path)
  newer.exec(`PRAGMA user_version = ${MIGRATIONS.length + 1}`)
  newer.close()
  expect(() => openDb(path)).toThrow('newer version')
})
