/* Stand-in backend for testing the account flow without Firebase. Used only with ?mock=1.
   Everything stays in this browser; payments are simulated. */
'use strict';
const MockBE = (() => {
  const K = 'mockbe-', get = k => { try { return JSON.parse(localStorage.getItem(K + k)); } catch (e) { return null; } }, set = (k, v) => localStorage.setItem(K + k, JSON.stringify(v));
  let cb = null; const today = () => Math.floor((Date.now() + 19800000) / 86400000);
  const me = () => get('user');
  return {
    name: 'mock',
    async init() { },
    onUser(f) { cb = f; setTimeout(() => cb(me()), 0); },
    async signIn() { set('user', { uid: 'test-player', displayName: 'Test Player' }); cb(me()); },
    async signOut() { localStorage.removeItem(K + 'user'); cb(null); },
    async getProfile() { return get('profile-' + me().uid); },
    async createProfile(p) { if (p.ageBand !== '18+' && !(p.consent && p.consent.parentUid && p.consent.parentUid !== me().uid)) throw new Error('consent'); set('profile-' + me().uid, { name: p.name, emblem: p.emblem, realm: p.realm, ageBand: p.ageBand, consent: p.consent || null, tutorialDone: !!p.tutorialDone, premiumUntil: 0 }); },
    async updateProfile(patch) { const p = get('profile-' + me().uid); set('profile-' + me().uid, { ...p, ...patch }); },
    async claimDay() { const p = get('profile-' + me().uid); if (p.newDay === today()) return false; p.newDay = today(); set('profile-' + me().uid, p); return true; },
    async loadSaves() { return get('saves-' + me().uid) || {}; },
    async putSave(sc, state, turn) { const s = get('saves-' + me().uid) || {}; s[sc] = { state, turn }; set('saves-' + me().uid, s); },
    async deleteSave(sc) { const s = get('saves-' + me().uid) || {}; delete s[sc]; set('saves-' + me().uid, s); },
    async parentConsent() { return { parentUid: 'test-parent' }; },
    async buyPremium() { const p = get('profile-' + me().uid); p.premiumUntil = Date.now() + 365 * 864e5; set('profile-' + me().uid, p); return true; },
    async deleteData() { const u = me(); localStorage.removeItem(K + 'profile-' + u.uid); localStorage.removeItem(K + 'saves-' + u.uid); await this.signOut(); }
  };
})();
