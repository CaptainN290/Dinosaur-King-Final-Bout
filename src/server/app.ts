import express from 'express';
import { rateLimit } from 'express-rate-limit';
import path from 'node:path';
import { readdirSync, readFileSync } from 'node:fs';
import { pool } from './db.js';
import { SIGNS, validPoints, budget } from '../shared/battle.js';

const load = (dir: string) => readdirSync(`data/${dir}`).map(f => JSON.parse(readFileSync(`data/${dir}/${f}`, 'utf8')) as { id: string; sign?: string });
const dinos = load('dinosaurs'), cards = load('cards');
const ids = new Set([...dinos, ...cards].map(x => x.id));
const count = (n: unknown) => Number.isSafeInteger(n) && (n as number) >= 0;
const known = (a: unknown) => Array.isArray(a) && a.length <= ids.size && a.every(i => ids.has(i));
const validXp = (x: unknown) => x === undefined || (!!x && typeof x === 'object' && Object.entries(x).every(([id, n]) => dinos.some(d => d.id === id) && count(n)));
export function validProgress(p: any): boolean {
  return !!p && typeof p.name === 'string' && p.name.length <= 12 && [p.done, p.wins, p.losses, p.at].every(count)
    && known(p.unlocked) && known(p.seen) && validXp(p.xp) && !!p.gear && typeof p.gear === 'object'
    && Object.entries<any>(p.gear).every(([id, g]) => dinos.some(d => d.id === id) && validPoints(g?.points, budget(p.xp?.[id]))
      && Array.isArray(g.moves) && g.moves.length === 3 && g.moves.every((m: string, i: number) => cards.some(c => c.id === m && c.sign === SIGNS[i])));
}

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((_req, res, next) => {
  res.set({
    'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
  });
  next();
});
app.get('/api/health', (_req, res) => { res.json({ ok: true }); });
app.use('/api', rateLimit({ windowMs: 60_000, limit: 120 }), express.json({ limit: '16kb' }), (_req, res, next) => {
  if (pool) next(); else res.sendStatus(503);
});
app.get('/api/save', async (_req, res) => {
  res.set('cache-control', 'no-store').json({ data: (await pool!.query('select data from progress')).rows[0]?.data ?? null });
});
app.put('/api/save', async (req, res) => {
  if (!validProgress(req.body)) { res.sendStatus(400); return; }
  const { name, done, unlocked, seen, gear, wins, losses, at, tutorial, xp = {} } = req.body;
  // An older copy never overwrites a newer one.
  await pool!.query(`insert into progress (data) values ($1) on conflict (id) do update set data = excluded.data, updated_at = now()
    where (progress.data->>'at')::bigint <= (excluded.data->>'at')::bigint`, [{ name, done, unlocked, seen, gear, wins, losses, at, tutorial: tutorial === true, xp }]);
  res.sendStatus(204);
});
// Link previews need full addresses, so fill in this host's own.
app.get(['/', '/index.html'], (_req, res) => {
  res.type('html').send(readFileSync('dist/client/index.html', 'utf8').replaceAll('__ORIGIN__', process.env.RENDER_EXTERNAL_URL ?? ''));
});
app.use(express.static(path.resolve('dist/client')));
// Never send error details or stack traces to the browser.
app.use((err: { status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => { res.sendStatus(err.status ?? 500); });
