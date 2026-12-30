import { sqliteTable, integer, text, primaryKey, index, uniqueIndex } from 'drizzle-orm/sqlite-core'

// The primary key serializes concurrent changes. Records contain the domain payload, not SQL fragments.
export const revisions = sqliteTable(
  'revisions',
  {
    space: text('space').notNull(),
    version: integer('version').notNull(),
    action: text('action').notNull(),
    recorded: integer('recorded').notNull(),
  },
  (t) => [primaryKey({ columns: [t.space, t.version] })],
)
export const records = sqliteTable(
  'records',
  {
    space: text('space').notNull(),
    kind: text('kind').notNull(),
    id: text('id').notNull(),
    data: text('data').notNull(),
  },
  (t) => [primaryKey({ columns: [t.space, t.kind, t.id] })],
)
export const invites = sqliteTable(
  'invites',
  {
    token: text('token').primaryKey(),
    space: text('space').notNull(),
    target: text('target').notNull(),
    recipient: text('recipient').notNull(),
    expires: integer('expires').notNull(),
    profilePath: text('profile_path'),
    activity: text('activity'),
  },
  (t) => [
    index('by_owner').on(t.space, t.target),
    uniqueIndex('by_profile_path').on(t.profilePath),
  ],
)
export const usage = sqliteTable(
  'usage',
  {
    space: text('space').notNull(),
    day: text('day').notNull(),
    calls: integer('calls').notNull(),
  },
  (t) => [primaryKey({ columns: [t.space, t.day] })],
)
