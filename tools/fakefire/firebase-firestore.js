/* Stand-in for Cloud Firestore, shared between tabs through localStorage, with a hand copy of
   the checks in firestore.rules so client writes that the real rules would refuse fail here too. */
const KEY = 'fakefs';
const bill = (k, n = 1) => { try { const m = JSON.parse(localStorage.getItem('fakefs-bill') || '{}'); m[k] = (m[k] || 0) + n; localStorage.setItem('fakefs-bill', JSON.stringify(m)); } catch (e) { } };
const load = () => JSON.parse(localStorage.getItem(KEY) || '{}'), store = db => localStorage.setItem(KEY, JSON.stringify(db));
const uid = () => sessionStorage.getItem('fakeauth') ? 'fb-' + ((location.search.match(/[?&]fu=([a-z0-9]+)/) || [])[1] || 'tester') : null;
const deny = why => { const e = new Error('Missing or insufficient permissions (' + why + ')'); e.code = 'permission-denied'; throw e; };
export const getFirestore = () => ({});
export const doc = (db, ...p) => { if (db && db.type === 'col') { p = [...db.path.split('/'), ...(p.length ? p : [Math.random().toString(36).slice(2, 12)])]; } const path = p.join('/'); return { type: 'doc', path, id: p[p.length - 1] }; };
export const collection = (db, ...p) => ({ type: 'col', path: p.join('/') });
export const serverTimestamp = () => ({ __op: 'ts' });
export const deleteField = () => ({ __op: 'del' });
export const arrayUnion = (...v) => ({ __op: 'union', v });
export const Timestamp = { fromMillis: ms => ms };
export const where = (f, op, v) => ({ k: 'where', f, op, v });
export const orderBy = (f, d) => ({ k: 'order', f, d });
export const limit = n => ({ k: 'limit', n });
export const query = (col, ...c) => ({ type: 'query', path: col.path, c });
function noUndef(v, at) { if (v === undefined) throw new Error(`Function called with invalid data. Unsupported field value: undefined (found in field ${at})`); if (v && typeof v === 'object' && !v.__op) for (const [k, x] of Object.entries(v)) noUndef(x, at ? at + '.' + k : k); }
function resolve(v) { if (v && v.__op === 'ts') return Date.now(); if (Array.isArray(v)) return v.map(resolve); if (v && typeof v === 'object' && !v.__op) { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = resolve(x); return o; } return v; }
function applyPatch(old, patch) {
  const d = JSON.parse(JSON.stringify(old));
  for (const [k, v] of Object.entries(patch)) {
    const p = k.split('.'); let o = d; while (p.length > 1) { const q = p.shift(); o = o[q] = (o[q] && typeof o[q] === 'object') ? o[q] : {}; }
    if (v && v.__op === 'del') delete o[p[0]]; else if (v && v.__op === 'union') { o[p[0]] = [...new Set([...(o[p[0]] || []), ...v.v])]; } else o[p[0]] = resolve(v);
  }
  return d;
}
/* ---- the rules ---- */
const seg = path => path.split('/');
const adult = (db, u) => (db['users/' + u] || {}).ageBand === '18+';
function check(db, op, path, now, old) {
  const s = seg(path), u = uid();
  if (!u) deny('not signed in');
  if (s[0] === 'users') { if (s[1] !== u) deny('other user'); return; }
  if (s[0] !== 'rooms') return;
  const room = db['rooms/' + s[1]];
  if (s.length === 2) {
    if (op === 'get') return;
    if (op === 'create') { if (!/^[A-Z0-9]{6}$/.test(s[1])) deny('room id'); if (now.host !== u) deny('host'); if (JSON.stringify(now.members) !== JSON.stringify([u])) deny('members'); if (now.status !== 'lobby') deny('status'); if (typeof now.open !== 'boolean') deny('open not bool'); if (now.open && !adult(db, u)) deny('open room needs adult'); return; }
    if (op === 'update') {
      if (old.members.includes(u)) { if ('s' in now && !(typeof now.s === 'string' && now.s.length < 900000)) deny('state too big'); return; }
      const keys = new Set([...Object.keys(old), ...Object.keys(now)].filter(k => JSON.stringify(old[k]) !== JSON.stringify(now[k])));
      const os = old.seats || {}, ns = now.seats || {}, added = Object.keys(ns).filter(k => !(k in os));
      const seatsOk = Object.keys(os).every(k => k in ns && JSON.stringify(os[k]) === JSON.stringify(ns[k])) && added.length === 1 && added[0] === now.joinSeat && ns[now.joinSeat].uid === u;
      const ok = old.status === 'lobby' && old.members.every(m => now.members.includes(m)) && now.members.length === old.members.length + 1 && now.members.includes(u) && [...keys].every(k => ['members', 'seats', 'joinSeat', 'updatedAt'].includes(k)) && seatsOk && (!old.open || adult(db, u));
      if (!ok) deny('join check failed: ' + [...keys].join(',')); return;
    }
    if (op === 'delete') { if (old.host !== u) deny('not host'); return; }
  }
  if (s[2] === 'state') { if (!room || !room.members.includes(u)) deny('state: not a member'); if (op !== 'get' && !(typeof now.s === 'string' && now.s.length < 900000)) deny('state shape'); return; }
  if (s[2] === 'msgs') { if (!room || !room.members.includes(u)) deny('msgs: not a member'); if (op === 'create') { const ks = Object.keys(now); if (!ks.every(k => ['uid', 'seat', 'm', 'at'].includes(k)) || now.uid !== u || !Number.isInteger(now.m) || now.m < 0 || now.m >= 20) deny('msg shape'); } return; }
}
function listCheck(db, q) { if (q.path === 'rooms') { if (!q.c.some(c => c.k === 'where' && c.f === 'open' && c.op === '==' && c.v === true)) deny('list rooms needs open==true'); } else if (seg(q.path)[0] === 'rooms') check(db, 'get', q.path + '/x', null, null); }
/* ---- reads and writes ---- */
const snap = (path, d) => ({ id: seg(path).pop(), ref: { path }, exists: () => d !== undefined, data: () => d === undefined ? undefined : JSON.parse(JSON.stringify(d)) });
export async function getDoc(ref) { const db = load(); check(db, 'get', ref.path); bill('reads'); return snap(ref.path, db[ref.path]); }
const locked = f => navigator.locks.request('fakefs', f);
export async function setDoc(ref, data) { return locked(() => setDoc_(ref, data)); }
async function setDoc_(ref, data) { noUndef(data, ''); const db = load(); const old = db[ref.path]; const now = resolve(data); check(db, old ? 'update' : 'create', ref.path, now, old); db[ref.path] = now; store(db); bill('writes'); ping(); }
export async function updateDoc(ref, patch) { return locked(() => updateDoc_(ref, patch)); }
async function updateDoc_(ref, patch) { noUndef(patch, ''); const db = load(); const old = db[ref.path]; if (!old) { const e = new Error('No document to update'); e.code = 'not-found'; throw e; } const now = applyPatch(old, patch); check(db, 'update', ref.path, now, old); db[ref.path] = now; store(db); bill('writes'); ping(); }
export async function addDoc(col, data) { const ref = doc(col); await setDoc(ref, data); return ref; }
export async function deleteDoc(ref) { return locked(() => deleteDoc_(ref)); }
async function deleteDoc_(ref) { const db = load(); check(db, 'delete', ref.path, null, db[ref.path]); delete db[ref.path]; store(db); bill('deletes'); ping(); }
function runQuery(db, q) {
  let rows = Object.entries(db).filter(([p]) => p.startsWith(q.path + '/') && seg(p).length === seg(q.path).length + 1);
  for (const c of q.c || []) { if (c.k === 'where') rows = rows.filter(([, d]) => c.op === '==' ? d[c.f] === c.v : c.op === 'array-contains' ? (d[c.f] || []).includes(c.v) : true); }
  const o = (q.c || []).find(c => c.k === 'order'); if (o) rows.sort((a, b) => (a[1][o.f] > b[1][o.f] ? 1 : -1) * (o.d === 'desc' ? -1 : 1));
  const l = (q.c || []).find(c => c.k === 'limit'); if (l) rows = rows.slice(0, l.n);
  return rows;
}
export async function getDocs(q) { if (q.type === 'col') q = { path: q.path, c: [] }; const db = load(); listCheck(db, q); const docs = runQuery(db, q).map(([p, d]) => snap(p, d)); bill('reads', Math.max(1, docs.length)); return { docs, forEach: f => docs.forEach(f), size: docs.length }; }
export async function runTransaction(dbx, fn) {
  for (let i = 0; ; i++) { try { return await locked(() => tx(fn)); } catch (e) { if (e.code !== 'aborted' || i >= 4) throw e; } }
}
async function tx(fn) {
  const reads = {}, writes = [];
  const t = { get: async ref => { const db = load(); check(db, 'get', ref.path); bill('reads'); reads[ref.path] = JSON.stringify(db[ref.path]); return snap(ref.path, db[ref.path]); }, set: (ref, d) => { writes.push(['set', ref, d]); return t; }, update: (ref, p) => { writes.push(['update', ref, p]); return t; } };
  const out = await fn(t);
  const db = load();
  for (const [p, v] of Object.entries(reads)) if (JSON.stringify(db[p]) !== v) { const e = new Error('Transaction conflict'); e.code = 'aborted'; throw e; }
  const db2 = JSON.parse(JSON.stringify(db));
  for (const [k, ref, d] of writes) { noUndef(d, ''); const old = db2[ref.path]; let now; if (k === 'set') now = resolve(d); else { if (!old) throw new Error('No document to update'); now = applyPatch(old, d); } check(db2, k === 'set' ? (old ? 'update' : 'create') : 'update', ref.path, now, old); db2[ref.path] = now; bill('writes'); }
  store(db2); ping(); return out;
}
/* ---- live listeners ---- */
const L = []; let last = {};
function ping() { setTimeout(fire, 0); }
function fire() {
  const db = load();
  for (const l of L) {
    try {
      let v;
      if (l.ref.type === 'doc') { check(db, 'get', l.ref.path); v = db[l.ref.path]; const j = JSON.stringify(v); if (j === l.last) continue; l.last = j; bill('reads'); l.next(snap(l.ref.path, v)); }
      else { listCheck(db, l.ref); const rows = runQuery(db, l.ref); const j = JSON.stringify(rows); if (j === l.last) continue; const prev = l.rows || {}; const changed = rows.filter(([p, d]) => JSON.stringify(d) !== prev[p]).length; l.rows = Object.fromEntries(rows.map(([p, d]) => [p, JSON.stringify(d)])); l.last = j; bill('reads', Math.max(1, changed)); const docs = rows.map(([p, d]) => snap(p, d)); l.next({ docs, forEach: f => docs.forEach(f), size: docs.length }); }
    } catch (e) { if (l.err) l.err(e); }
  }
}
setInterval(fire, 300);
export function onSnapshot(ref, next, err) { const l = { ref, next, err, last: null }; L.push(l); setTimeout(fire, 0); return () => { const i = L.indexOf(l); if (i >= 0) L.splice(i, 1); }; }
