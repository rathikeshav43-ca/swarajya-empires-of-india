/* Stand-in backend for testing the account flow without Firebase. Used only with ?mock=1.
   Everything stays in this browser; payments are simulated. */
'use strict';
const MockBE = (() => {
  const K = 'mockbe-', get = k => { try { return JSON.parse(localStorage.getItem(K + k)); } catch (e) { return null; } }, set = (k, v) => localStorage.setItem(K + k, JSON.stringify(v));
  let cb = null; const today = () => Math.floor((Date.now() + 19800000) / 86400000);
  const U = (location.search.match(/[?&]u=([a-z0-9]+)/) || [])[1];
  const me = () => U ? JSON.parse(sessionStorage.getItem('mock-user') || 'null') : get('user');
  return {
    name: 'mock',
    async init() { },
    onUser(f) { cb = f; setTimeout(() => cb(me()), 0); },
    async signIn() { const u = U ? { uid: 'u-' + U, displayName: U[0].toUpperCase() + U.slice(1) } : { uid: 'test-player', displayName: 'Test Player' }; if (U) sessionStorage.setItem('mock-user', JSON.stringify(u)); else set('user', u); cb(me()); },
    async signOut() { if (U) sessionStorage.removeItem('mock-user'); else localStorage.removeItem(K + 'user'); cb(null); },
    async getProfile() { return get('profile-' + me().uid); },
    async createProfile(p) { if (p.ageBand !== '18+' && !(p.consent && p.consent.parentUid && p.consent.parentUid !== me().uid)) throw new Error('consent'); set('profile-' + me().uid, { name: p.name, emblem: p.emblem, realm: p.realm, ageBand: p.ageBand, consent: p.consent || null, tutorialDone: !!p.tutorialDone, premiumUntil: 0 }); },
    async updateProfile(patch) { const p = get('profile-' + me().uid); set('profile-' + me().uid, { ...p, ...patch }); },
    async claimDay() { const p = get('profile-' + me().uid); if (p.newDay === today()) return false; p.newDay = today(); set('profile-' + me().uid, p); return true; },
    async loadSaves() { return get('saves-' + me().uid) || {}; },
    async putSave(sc, state, turn) { const s = get('saves-' + me().uid) || {}; s[sc] = { state, turn }; set('saves-' + me().uid, s); },
    async deleteSave(sc) { const s = get('saves-' + me().uid) || {}; delete s[sc]; set('saves-' + me().uid, s); },
    async parentConsent() { return { parentUid: 'test-parent' }; },
    async buyPremium() { const p = get('profile-' + me().uid); p.premiumUntil = Date.now() + 365 * 864e5; set('profile-' + me().uid, p); return true; },
    /* ---------- multiplayer rooms, kept in this browser (open several tabs with different ?u= to test) ---------- */
    _rooms() { return get('rooms') || {}; }, _saveRooms(r) { set('rooms', r); },
    async createRoom(id, data) { const r = this._rooms(); if (r[id]) throw new Error('taken'); r[id] = { ...data, id, createdAt: Date.now(), updatedAt: Date.now(), ver: 0 }; this._saveRooms(r); return id; },
    async getRoom(id) { return this._rooms()[id] || null; },
    async openRooms(pace) { return Object.values(this._rooms()).filter(r => r.open && r.status === 'lobby' && r.pace === pace); },
    joinRoom(id, seat, who) { return navigator.locks ? navigator.locks.request('mockbe', () => this._joinRoom(id, seat, who)) : this._joinRoom(id, seat, who); },
    async _joinRoom(id, seat, who) { const r = this._rooms(), x = r[id]; if (!x || x.status !== 'lobby' || (x.seats[seat] && (x.seats[seat].uid || x.seats[seat].bot))) throw new Error('seat-taken'); x.seats[seat] = who; x.joinSeat = seat; if (!x.members.includes(who.uid)) x.members.push(who.uid); x.updatedAt = Date.now(); this._saveRooms(r); },
    moveSeat(id, from, to, who) { return navigator.locks ? navigator.locks.request('mockbe', () => this._moveSeat(id, from, to, who)) : this._moveSeat(id, from, to, who); },
    async _moveSeat(id, from, to, who) { const r = this._rooms(), x = r[id]; if (!x || x.status !== 'lobby' || (x.seats[to] && (x.seats[to].uid || x.seats[to].bot))) throw new Error('seat-taken'); if (from && x.seats[from] && x.seats[from].uid === who.uid) delete x.seats[from]; x.seats[to] = who; x.updatedAt = Date.now(); this._saveRooms(r); },
    async updateRoom(id, patch) { const r = this._rooms(), x = r[id]; if (!x) return; for (const [k, v] of Object.entries(patch)) { const p = k.split('.'); let o = x; while (p.length > 1) { const q = p.shift(); o = o[q] = o[q] || {}; } if (v === undefined) delete o[p[0]]; else o[p[0]] = v; } x.updatedAt = Date.now(); this._saveRooms(r); },
    commitTurn(id, ver, state, patch) { return navigator.locks ? navigator.locks.request('mockbe', () => this._commitTurn(id, ver, state, patch)) : this._commitTurn(id, ver, state, patch); },
    async _commitTurn(id, ver, state, patch) { const r = this._rooms(), x = r[id]; if (!x || x.ver !== ver) throw new Error('stale'); set('state-' + id, { s: state, ver: ver + 1 }); x.ver = ver + 1; this._saveRooms(r); await this.updateRoom(id, patch); },
    async getState(id) { return get('state-' + id); },
    async sendMsg(id, m, seat) { const l = get('msgs-' + id) || []; l.push({ uid: me().uid, seat, m, at: Date.now() }); set('msgs-' + id, l.slice(-20)); },
    _watch(fn, read) { let last = ''; const tick = () => { const v = read(), j = JSON.stringify(v); if (j !== last) { last = j; fn(v); } }; tick(); const iv = setInterval(tick, 400); return () => clearInterval(iv); },
    watchRoom(id, fn) { return this._watch(fn, () => this._rooms()[id] || null); },
    watchState(id, fn) { return this._watch(fn, () => get('state-' + id)); },
    watchMsgs(id, fn) { return this._watch(fn, () => (get('msgs-' + id) || []).slice(-8)); },
    async deleteData() { const u = me(); localStorage.removeItem(K + 'profile-' + u.uid); localStorage.removeItem(K + 'saves-' + u.uid); await this.signOut(); }
  };
})();
