/** Stand-ins for the Cloudflare parts, so the server can be tested on this computer without an account. */
import { readFileSync } from 'node:fs';
import type { Env } from '../../server/worker';
interface Db { exec(q: string): void; prepare(q: string): { all(...v: unknown[]): unknown[]; run(...v: unknown[]): unknown; get(...v: unknown[]): unknown } }
export function fakeDb(): NonNullable<Env['DB']> {
  const { DatabaseSync } = (process as unknown as { getBuiltinModule(n: string): { DatabaseSync: new (p: string) => Db } }).getBuiltinModule('node:sqlite'), db = new DatabaseSync(':memory:'); db.exec(readFileSync('server/schema.sql', 'utf8'));
  const stmt = (q: string, v: unknown[] = []): ReturnType<NonNullable<Env['DB']>['prepare']> => ({ bind: (...x: unknown[]) => stmt(q, x), all: async <T,>() => ({ results: db.prepare(q).all(...v) as T[] }), run: async () => db.prepare(q).run(...v), first: async <T,>() => (db.prepare(q).get(...v) ?? null) as T | null });
  return { prepare: q => stmt(q) };
}
