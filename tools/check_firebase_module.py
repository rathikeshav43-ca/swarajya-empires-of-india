#!/usr/bin/env python3
"""Checks that js/backend-firebase.js loads in a browser: Firebase's own files are replaced by
stubs, then the game must reach cloud mode and show the Sign in button. Run against the local server."""
from playwright.sync_api import sync_playwright
STUB = {
 'firebase-app.js': 'export const initializeApp = () => ({});',
 'firebase-auth.js': 'export const getAuth=()=>({}); export const setPersistence=async()=>{}; export const browserLocalPersistence={}; export const getRedirectResult=async()=>null; export const onAuthStateChanged=(a,cb)=>setTimeout(()=>cb(null),0); export class GoogleAuthProvider{setCustomParameters(){}}; export const signInWithPopup=async()=>{}; export const signInWithRedirect=async()=>{}; export const signOut=async()=>{};',
 'firebase-firestore.js': 'export const getFirestore=()=>({});',
 'firebase-functions.js': 'export const getFunctions=()=>({}); export const httpsCallable=()=>async()=>({data:{}});',
}
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if 'unavailable' in m.text.lower() else None)
    pg.route('https://www.gstatic.com/firebasejs/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=STUB[r.request.url.rsplit('/', 1)[1]]))
    pg.goto('http://localhost:8766/index.html'); pg.wait_for_timeout(1500)
    mode = pg.evaluate('Account.mode'); chip = pg.inner_text('#acct')
    print('mode:', mode, '| account chip:', chip.strip()[:40], '| errors:', errs[:3])
    b.close()
    raise SystemExit(0 if mode == 'cloud' and 'Sign in' in chip and not errs else 1)
