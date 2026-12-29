// For the checks: Cloudflare's D1 database played by Node's own SQLite, so the real server code runs here.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
export function makeEnv(more = {}) {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../server/reports/schema.sql', import.meta.url), 'utf8'));
  const prepare = (sql) => ({
    bind: (...v) => ({
      first: async () => db.prepare(sql).get(...v) ?? null,
      all: async () => ({ results: db.prepare(sql).all(...v) }),
      run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...v).changes) } }),
    }),
  });
  return { DB: { prepare }, READ_KEY: 'read-me', ALLOWED_ORIGINS: 'https://app.example', ...more };
}
