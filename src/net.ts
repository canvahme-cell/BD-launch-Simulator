// Playing together. On claude.ai the page's own live room and shared store carry it; elsewhere two tabs of one browser can meet.
export interface Peer { id: string; p: Record<string, any> }
export interface Link { me: string; live: boolean; peers(): Peer[]; set(p: Record<string, any>): void; leave(): void }
const use = async (n: string): Promise<any> => { const c = (window as any).claude; if (!c?.use) return null; return Promise.race([c.use(n).catch(() => null), new Promise(r => setTimeout(() => r(null), 9000))]); };
export const hosted = () => !!(window as any).claude?.use;
export async function open(code: string): Promise<Link | null> {
  const name = 'nodir-' + code.toLowerCase().replace(/[^a-z0-9]/g, ''); const room = await use('room');
  if (room) { try { const r = await room.join(name); const own = () => (r.peers() as any[]).find(q => q.sameTab)?.peer || ''; return { get me() { return own(); }, live: true, peers: () => (r.peers() as any[]).filter(q => !q.sameTab && q.kind === 'viewer').map(q => ({ id: q.peer, p: q.presence || {} })), set: p => { r.presence(p).catch(() => {}); }, leave: () => { r.leave().catch(() => {}); } }; } catch { return null; } }
  if (hosted() || !('BroadcastChannel' in window)) return null;
  const ch = new BroadcastChannel(name), me = Math.random().toString(36).slice(2, 10), all = new Map<string, { p: any; t: number }>(); let mine: Record<string, any> = {};
  const say = () => ch.postMessage({ id: me, p: mine }); ch.onmessage = e => { const { id, p, bye } = e.data || {}; if (!id || id === me) return; if (bye) all.delete(id); else { const fresh = !all.has(id); all.set(id, { p, t: Date.now() }); if (fresh) say(); } }; const beat = setInterval(say, 1000);
  return { me, live: false, peers: () => [...all].filter(([, v]) => Date.now() - v.t < 5000).map(([id, v]) => ({ id, p: v.p })), set: p => { mine = { ...mine, ...p }; for (const k in mine) if (mine[k] === null) delete mine[k]; say(); }, leave: () => { ch.postMessage({ id: me, bye: true }); clearInterval(beat); ch.close(); } };
}
// ---- weekly table: one row for each captain, who alone may write it
export interface Row { id: string; name: string; dist: string; score: number; me: boolean }
/** Weeks run from Sunday, Bangladesh time. */
export const week = (d = new Date()) => { const t = Math.floor((d.getTime() / 36e5 + 6) / 24); return Math.floor((t + 4) / 7); };
let store: { db: any; id: string } | null = null;
async function table() { if (store) return store; const [db, user] = await Promise.all([use('db'), use('user')]); const id = await user?.id?.().catch(() => null); return store = db && id ? { db, id } : null; }
export async function post(name: string, dist: string, score: number): Promise<boolean> { const s = await table(); if (!s || !name) return false; try { await s.db.doc('scores/' + s.id).set({ name: name.slice(0, 24), dist: dist.slice(0, 20), week: week(), score: Math.round(score) }); return true; } catch { return false; } }
export async function top(dist: string): Promise<Row[] | null> { const s = await table(); if (!s) return null; try { const q = await s.db.collection('scores').where('week', '==', week()).get(); return (q.docs as any[]).map(d => { const v = d.data() || {}; return { id: d.id, name: String(v.name || '?').slice(0, 24), dist: String(v.dist || ''), score: +v.score || 0, me: d.id === s.id }; }).filter(r => !dist || r.dist === dist).sort((a, b) => b.score - a.score).slice(0, 50); } catch { return null; } }
/** Hand a picture to the viewer: the page's own save, the phone's share sheet or a plain download. */
export async function save(blob: Blob, name: string): Promise<boolean> { const d = await use('downloads'); if (d) { try { await d.save({ filename: name, data: blob }); return true; } catch { return false; } } if (hosted()) return false; const f = new File([blob], name, { type: blob.type }); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return true; } catch { /* closed */ } } const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return true; }
/** iPhones only ask while a tap is still fresh, so that question goes first. */
export const motion = async () => { const w = window as any, a = [w.DeviceMotionEvent, w.DeviceOrientationEvent].map(q => q?.requestPermission ? q.requestPermission().catch(() => {}) : null); const p = await use('permissions'); if (p?.request) await p.request(['motion']).catch(() => {}); await Promise.all(a); };
