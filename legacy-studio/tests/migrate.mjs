import { readFileSync } from 'node:fs'
const { entries } = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8'))
// All integration suites exercise the same ordered migrations the host applies.
export async function migrate(db, start = 0, end = entries.length) {
  for (const entry of entries.slice(start, end)) {
    const sql = readFileSync('drizzle/' + entry.tag + '.sql', 'utf8')
    for (const statement of sql.split('--> statement-breakpoint')) {
      if (statement.trim()) await db.prepare(statement).run()
    }
  }
}
