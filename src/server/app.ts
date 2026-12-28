import express, { type Request } from 'express';
import { rateLimit } from 'express-rate-limit';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pool } from './db.js';
import { validPoints } from '../shared/battle.js';

const load = (f: string) => JSON.parse(readFileSync(`data/${f}.json`, 'utf8')) as { id: string; enemy?: boolean }[];
const playable = load('dinosaurs').filter(d => !d.enemy).map(d => d.id);
const starters = load('cards').map(c => c.id);
const hash = (code: string) => createHash('sha256').update(code).digest('hex');
async function find(req: Request) {
  const code = req.get('authorization')?.replace('Bearer ', '') ?? '';
  return (await pool!.query('select id, dino, points, wins, losses from saves where code_hash=$1', [hash(code)])).rows[0];
}

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.get('/api/health', (_req, res) => { res.json({ ok: true }); });
app.use('/api', rateLimit({ windowMs: 60_000, limit: 60 }), express.json({ limit: '2kb' }), (_req, res, next) => {
  if (pool) next(); else res.sendStatus(503);
});
app.post('/api/save', rateLimit({ windowMs: 3_600_000, limit: 20 }), async (_req, res) => {
  const code = randomBytes(18).toString('base64url');
  await pool!.query('with s as (insert into saves (code_hash) values ($1) returning id) insert into save_cards select s.id, unnest($2::text[]) from s', [hash(code), starters]);
  res.json({ code });
});
app.get('/api/save', async (req, res) => {
  const s = await find(req);
  if (!s) { res.sendStatus(401); return; }
  const cards = (await pool!.query('select card_id from save_cards where save_id=$1', [s.id])).rows.map(r => r.card_id);
  res.json({ dino: s.dino, points: s.points, wins: s.wins, losses: s.losses, cards });
});
app.put('/api/save', async (req, res) => {
  const s = await find(req), { dino, points } = req.body ?? {};
  if (!s) { res.sendStatus(401); return; }
  if (!playable.includes(dino) || !validPoints(points)) { res.sendStatus(400); return; }
  const { rock, paper, scissors, hp } = points;
  await pool!.query('update saves set dino=$1, points=$2 where id=$3', [dino, { rock, paper, scissors, hp }, s.id]);
  res.sendStatus(204);
});
app.post('/api/result', async (req, res) => {
  const s = await find(req), won = req.body?.won;
  if (!s) { res.sendStatus(401); return; }
  if (typeof won !== 'boolean') { res.sendStatus(400); return; }
  await pool!.query('update saves set wins=wins+$1, losses=losses+$2 where id=$3', [+won, +!won, s.id]);
  res.sendStatus(204);
});
app.use(express.static(path.resolve('dist/client')));
