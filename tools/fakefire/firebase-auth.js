/* Stand-in for Firebase Auth: each tab is a user named by ?fu=<name> in its URL. */
const who = (location.search.match(/[?&]fu=([a-z0-9]+)/) || [])[1] || 'tester';
const user = () => sessionStorage.getItem('fakeauth') ? { uid: 'fb-' + who, displayName: who[0].toUpperCase() + who.slice(1) } : null;
const subs = [];
export const getAuth = app => ({ get currentUser() { return user(); } });
export const setPersistence = async () => { };
export const browserLocalPersistence = {}, inMemoryPersistence = {};
export const getRedirectResult = async () => null;
export const onAuthStateChanged = (auth, cb) => { subs.push(cb); setTimeout(() => cb(user()), 0); return () => { }; };
export class GoogleAuthProvider { setCustomParameters() { } }
export const signInWithPopup = async () => { sessionStorage.setItem('fakeauth', '1'); subs.forEach(f => f(user())); return { user: user() }; };
export const signInWithRedirect = signInWithPopup;
export const signOut = async () => { sessionStorage.removeItem('fakeauth'); subs.forEach(f => f(null)); };
