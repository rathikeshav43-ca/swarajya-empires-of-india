/* Firebase backend (ES module, loaded only on the real site). Same interface as backend-mock.js. */
const V = (window.CFG && CFG.firebaseVersion) || '12.15.0';
const base = `https://www.gstatic.com/firebasejs/${V}/`;
const [{ initializeApp }, A, F, Fn] = await Promise.all([
  import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js'), import(base + 'firebase-functions.js')
]);
const app = initializeApp(CFG.firebase);
const auth = A.getAuth(app), db = F.getFirestore(app), fns = Fn.getFunctions(app, CFG.functionsRegion);
const provider = () => { const p = new A.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return p; };
const today = () => Math.floor((Date.now() + 19800000) / 86400000);
const tsMs = v => (v && v.toMillis ? v.toMillis() : v || 0);

export default {
  name: 'firebase',
  async init() { try { await A.setPersistence(auth, A.browserLocalPersistence); await A.getRedirectResult(auth); } catch (e) { console.warn(e); } },
  onUser(cb) { A.onAuthStateChanged(auth, u => cb(u ? { uid: u.uid, displayName: u.displayName || '' } : null)); },
  async signIn() {
    try { await A.signInWithPopup(auth, provider()); }
    catch (e) { if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) await A.signInWithRedirect(auth, provider()); else if (e.code !== 'auth/popup-closed-by-user') throw e; }
  },
  async signOut() { await A.signOut(auth); },
  async getProfile() {
    const s = await F.getDoc(F.doc(db, 'users', auth.currentUser.uid)); if (!s.exists()) return null;
    const d = s.data(); return { ...d, premiumUntil: tsMs(d.premiumUntil) };
  },
  async createProfile(p) {
    const data = { name: p.name, emblem: p.emblem, realm: p.realm, ageBand: p.ageBand, createdAt: F.serverTimestamp(), tutorialDone: !!p.tutorialDone };
    if (p.consent) data.consent = { parentUid: p.consent.parentUid, at: F.serverTimestamp() };
    await F.setDoc(F.doc(db, 'users', auth.currentUser.uid), data);
  },
  async updateProfile(patch) { await F.updateDoc(F.doc(db, 'users', auth.currentUser.uid), patch); },
  async claimDay() {
    const ref = F.doc(db, 'users', auth.currentUser.uid);
    try { await F.updateDoc(ref, { newDay: today() }); return true; }
    catch (e) { if (e.code === 'permission-denied') return false; throw e; }
  },
  async loadSaves() {
    const out = {}; const qs = await F.getDocs(F.collection(db, 'users', auth.currentUser.uid, 'saves'));
    qs.forEach(d => { out[d.id] = { state: d.data().state, turn: d.data().turn || 0 }; }); return out;
  },
  async putSave(sc, state, turn) { await F.setDoc(F.doc(db, 'users', auth.currentUser.uid, 'saves', sc), { state, turn, at: F.serverTimestamp() }); },
  async deleteSave(sc) { await F.deleteDoc(F.doc(db, 'users', auth.currentUser.uid, 'saves', sc)); },
  async parentConsent() {
    /* the parent signs in with their own Google account in a separate, temporary session */
    const papp = initializeApp(CFG.firebase, 'parent-' + Date.now()), pauth = A.getAuth(papp);
    await A.setPersistence(pauth, A.inMemoryPersistence);
    const r = await A.signInWithPopup(pauth, provider());
    const parentUid = r.user.uid; await A.signOut(pauth);
    if (parentUid === auth.currentUser.uid) throw new Error('same-account');
    return { parentUid };
  },
  async buyPremium() {
    const { data: o } = await Fn.httpsCallable(fns, 'createOrder')();
    await new Promise((res, rej) => { if (window.Razorpay) return res(); const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = res; s.onerror = () => rej(new Error('checkout')); document.head.appendChild(s); });
    return new Promise((resolve, reject) => {
      const rz = new window.Razorpay({
        key: o.keyId, amount: o.amount, currency: o.currency, order_id: o.orderId,
        name: 'Shasan: Rise of Empires', description: 'Premium for one year', theme: { color: '#f28a2e' },
        handler: async r => { try { await Fn.httpsCallable(fns, 'verifyPayment')({ orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature }); resolve(true); } catch (e) { reject(e); } },
        modal: { ondismiss: () => resolve(false) }
      });
      rz.on('payment.failed', () => resolve(false)); rz.open();
    });
  },
  async deleteData() {
    const uid = auth.currentUser.uid; const qs = await F.getDocs(F.collection(db, 'users', uid, 'saves'));
    await Promise.all(qs.docs.map(d => F.deleteDoc(d.ref))); await F.deleteDoc(F.doc(db, 'users', uid)); await A.signOut(auth);
  },

  /* ---------- multiplayer rooms (the room's id is its 6-letter invite code) ---------- */
  async createRoom(id, data) {
    const ref = F.doc(db, 'rooms', id);
    await F.runTransaction(db, async t => { const x = await t.get(ref); if (x.exists()) throw new Error('taken'); t.set(ref, { ...data, ver: 0, createdAt: F.serverTimestamp(), updatedAt: F.serverTimestamp(), expireAt: F.Timestamp.fromMillis(Date.now() + 14 * 864e5) }); });
    return id;
  },
  async getRoom(id) { const x = await F.getDoc(F.doc(db, 'rooms', id)); return x.exists() ? { id, ...x.data() } : null; },
  async openRooms(pace) { const qs = await F.getDocs(F.query(F.collection(db, 'rooms'), F.where('open', '==', true), F.where('status', '==', 'lobby'), F.where('pace', '==', pace), F.limit(10))); const out = []; qs.forEach(d => out.push({ id: d.id, ...d.data() })); return out; },
  async joinRoom(id, seat, who) {
    const ref = F.doc(db, 'rooms', id);
    await F.runTransaction(db, async t => { const x = await t.get(ref); const r = x.data(); if (!r || r.status !== 'lobby' || (r.seats[seat] && (r.seats[seat].uid || r.seats[seat].bot))) throw new Error('seat-taken'); t.update(ref, { ['seats.' + seat]: who, joinSeat: seat, members: F.arrayUnion(who.uid), updatedAt: F.serverTimestamp() }); });
  },
  async moveSeat(id, from, to, who) {
    const ref = F.doc(db, 'rooms', id);
    await F.runTransaction(db, async t => { const x = await t.get(ref); const r = x.data(); if (!r || r.status !== 'lobby' || (r.seats[to] && (r.seats[to].uid || r.seats[to].bot))) throw new Error('seat-taken'); const p = { ['seats.' + to]: who, updatedAt: F.serverTimestamp() }; if (from && r.seats[from] && r.seats[from].uid === who.uid) p['seats.' + from] = F.deleteField(); t.update(ref, p); });
  },
  async updateRoom(id, patch) { const p = {}; for (const [k, v] of Object.entries(patch)) p[k] = v === undefined ? F.deleteField() : v; p.updatedAt = F.serverTimestamp(); await F.updateDoc(F.doc(db, 'rooms', id), p); },
  async commitTurn(id, ver, state, patch) {
    const ref = F.doc(db, 'rooms', id);
    // the game travels inside the room document: one write per turn, and each player's device reads it once
    await F.runTransaction(db, async t => { const x = await t.get(ref); if (!x.exists() || x.data().ver !== ver) throw new Error('stale'); t.update(ref, { ...patch, s: state, ver: ver + 1, updatedAt: F.serverTimestamp() }); });
  },
  async getState(id) { const x = await F.getDoc(F.doc(db, 'rooms', id)); const d = x.exists() ? x.data() : null; return d && d.s ? { s: d.s, ver: d.ver } : null; },
  async sendMsg(id, m, seat) { await F.addDoc(F.collection(db, 'rooms', id, 'msgs'), { uid: auth.currentUser.uid, seat, m, at: F.serverTimestamp() }); },
  /* one listener per room serves both the room and the game inside it (a second listener would double the reads) */
  _roomSub(id) {
    const subs = this._subs = this._subs || {};
    if (!subs[id]) { const h = subs[id] = { room: new Set(), state: new Set(), lastVer: -1 };
      h.off = F.onSnapshot(F.doc(db, 'rooms', id), x => {
        const d = x.exists() ? x.data() : null, { s, ...rest } = d || {};
        h.room.forEach(f => f(d ? { id, ...rest } : null));
        if (d && s && d.ver !== h.lastVer) { h.lastVer = d.ver; h.state.forEach(f => f({ s, ver: d.ver })); }
      }, e => console.warn(e)); }
    return subs[id];
  },
  _watch(id, kind, fn) { const h = this._roomSub(id); h[kind].add(fn); return () => { h[kind].delete(fn); if (!h.room.size && !h.state.size) { h.off(); delete this._subs[id]; } }; },
  watchRoom(id, fn) { return this._watch(id, 'room', fn); },
  watchState(id, fn) { return this._watch(id, 'state', fn); },
  watchMsgs(id, fn) { return F.onSnapshot(F.query(F.collection(db, 'rooms', id, 'msgs'), F.orderBy('at', 'desc'), F.limit(8)), qs => { const l = []; qs.forEach(d => l.unshift({ ...d.data(), at: tsMs(d.data().at) })); fn(l); }, e => console.warn(e)); }
};
