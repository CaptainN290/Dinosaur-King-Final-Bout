import type { Points } from '../shared/battle';
export type Save = { dino: string; points: Points; wins: number; losses: number; cards: string[] };
const KEY = 'dkfb-code';
export const getCode = () => { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } };
export const setCode = (c: string) => { try { localStorage.setItem(KEY, c); } catch { /* private mode */ } };
export const call = (method: string, url: string, body?: object) => fetch(url, {
  method, body: body && JSON.stringify(body),
  headers: { authorization: `Bearer ${getCode()}`, 'content-type': 'application/json' },
});
export async function loadSave(): Promise<Save | null> {
  try {
    let res = getCode() ? await call('GET', '/api/save') : null;
    if (!res || res.status === 401) {
      const made = await call('POST', '/api/save');
      if (!made.ok) return null;
      setCode((await made.json()).code);
      res = await call('GET', '/api/save');
    }
    return res.ok ? await res.json() : null;
  } catch { return null; }
}
