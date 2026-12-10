/* Accounts: Google sign-in, profile (with parent consent for under-18s), cloud saves,
   one new campaign a day for free players, Rs 9/year premium, and the ad hook.
   On hosts not listed in CFG.hosts (local files, previews) the game runs without accounts. */
'use strict';
const EMBLEMS = {
  sun: '<circle cx="20" cy="20" r="7" fill="#f2a04a"/><g stroke="#f2a04a" stroke-width="2.5" stroke-linecap="round"><path d="M20 4v5M20 31v5M4 20h5M31 20h5M8.7 8.7l3.5 3.5M27.8 27.8l3.5 3.5M8.7 31.3l3.5-3.5M27.8 12.2l3.5-3.5"/></g>',
  fort: '<path d="M7 32V16h4v-4h4v4h4v-6h2v6h4v-4h4v4h4v16z" fill="#c99a6a"/><path d="M17 32v-7a3 3 0 016 0v7z" fill="#2a1a10"/>',
  lotus: '<path d="M20 30c-6-3-9-9-8-16 4 2 7 6 8 11 1-5 4-9 8-11 1 7-2 13-8 16z" fill="#e48ab0"/><path d="M20 30c-3-4-3-11 0-17 3 6 3 13 0 17z" fill="#f3b4cf"/><path d="M8 31h24" stroke="#5aa07a" stroke-width="2.5"/>',
  swords: '<g stroke="#d8dde2" stroke-width="3" stroke-linecap="round"><path d="M9 9l20 20M31 9L11 29"/></g><g stroke="#c99a3a" stroke-width="3" stroke-linecap="round"><path d="M25 31l6-6M9 25l6 6"/></g>',
  peak: '<path d="M4 32l11-18 6 9 4-6 11 15z" fill="#7aa087"/><path d="M15 14l3 5h-6z" fill="#fff"/>',
  moon: '<circle cx="19" cy="20" r="11" fill="#e6d9a8"/><circle cx="24" cy="16" r="9.5" fill="#24312a"/><circle cx="30" cy="10" r="1.6" fill="#e6d9a8"/>',
  wave: '<path d="M4 22c4-5 8-5 12 0s8 5 12 0 6-5 8-2" fill="none" stroke="#5aa7d0" stroke-width="3" stroke-linecap="round"/><path d="M4 29c4-5 8-5 12 0s8 5 12 0 6-5 8-2" fill="none" stroke="#3d7392" stroke-width="3" stroke-linecap="round"/>',
  flag: '<path d="M12 6v28" stroke="#e9dcc6" stroke-width="2.5"/><path d="M13 7l18 4-12 3 13 4-19 3z" fill="#f28a2e"/>'
};
const emblemSvg = (k, s = 40) => `<svg viewBox="0 0 40 40" width="${s}" height="${s}" aria-hidden="true"><rect width="40" height="40" rx="10" fill="#24312a"/>${EMBLEMS[k] || EMBLEMS.flag}</svg>`;
const AGE = { u13: 'Under 13', '13-17': '13 to 17', '18+': '18 or older' };

const Account = {
  be: null, mode: 'local', user: null, profile: null, ready: false, saveT: null, busy: false,
  async init() {
    const mock = /[?&]mock=1/.test(location.search);
    if (mock && typeof MockBE !== 'undefined') this.be = MockBE;
    else if (window.CFG && CFG.hosts.includes(location.hostname) && location.protocol.startsWith('http')) {
      try { this.be = (await import('./backend-firebase.js')).default; } catch (e) { console.warn('Accounts unavailable, playing locally.', e); this.be = null; }
    }
    if (!this.be) { this.mode = 'local'; this.ready = true; this.render(); return; }
    this.mode = 'cloud';
    try { await this.be.init(); } catch (e) { console.warn(e); }
    this.be.onUser(async u => {
      this.user = u; this.profile = null;
      if (u) { try { this.profile = await this.be.getProfile(); } catch (e) { console.warn(e); } }
      if (u && this.profile) await this.syncSaves();
      this.ready = true; this.render();
      if (!$('#home').hidden) home();
      if (u && !this.profile) this.profileDialog();
      const rm = location.search.match(/[?&]room=([A-Za-z0-9]{6})/); if (u && this.profile && rm && typeof MP !== 'undefined' && !MP._link) { MP._link = 1; MP.join(rm[1]); }
    });
    this.initAds();
  },
  cloud() { return this.mode === 'cloud'; },
  premium() { return !this.cloud() || !!(this.profile && this.profile.premiumUntil > Date.now()); },
  freeUser() { return this.cloud() && !!this.profile && !this.premium(); },

  /* ---------- top-right account chip ---------- */
  render() {
    const el = $('#acct'); if (!el) return;
    if (!this.cloud()) { el.innerHTML = ''; return; }
    if (!this.ready) { el.innerHTML = '<span class="inc">Connecting…</span>'; return; }
    if (!this.user) { el.innerHTML = `<button class="btn pri" id="acSign">Sign in with Google</button>`; $('#acSign').onclick = () => this.signIn(); return; }
    if (!this.profile) { el.innerHTML = `<button class="btn pri" id="acProf">Finish your profile</button>`; $('#acProf').onclick = () => this.profileDialog(); return; }
    const p = this.profile, prem = this.premium();
    el.innerHTML = `<button class="acchip" id="acMe" aria-label="Your profile">${emblemSvg(p.emblem, 34)}<span><b>${esc(p.name)}</b><small>${prem ? `Premium until ${new Date(p.premiumUntil).toLocaleDateString('en-IN')}` : 'Free · 1 new campaign a day'}</small></span></button>`;
    $('#acMe').onclick = () => this.menu();
  },
  menu() {
    const p = this.profile, prem = this.premium();
    modal(`<p class="kick">Your profile</p><div style="display:flex;gap:12px;align-items:center">${emblemSvg(p.emblem, 56)}<div><h2 style="margin:0">${esc(p.name)}</h2><p class="inc" style="margin:0">Favourite realm: ${SCEN[p.realm] ? SCEN[p.realm].title : p.realm} · Age: ${AGE[p.ageBand]}</p></div></div>
    <p style="margin-top:12px">${prem ? `<b style="color:var(--gold)">Premium</b> until ${new Date(p.premiumUntil).toLocaleDateString('en-IN')}: unlimited campaigns, no ads.` : `<b>Free</b>: one new campaign a day on any map, with ads. You can always continue campaigns you have started.`}</p>
    <p class="inc">We store only your ruler name, emblem, favourite realm, age band${p.ageBand !== '18+' ? ', your parent’s consent record' : ''} and your campaign saves.</p>`,
      [prem ? null : [`Go Premium: ₹${CFG.price} for a year`, () => this.buy(), 'pri'], ['Edit name and emblem', () => this.editDialog()], ['Sign out', async () => { closeM(); await this.be.signOut(); }], ['Delete my data', () => this.deleteDialog()], ['Close', closeM]].filter(Boolean));
  },
  async signIn() { try { await this.be.signIn(); } catch (e) { modal(`<h2>Sign-in failed</h2><p>${esc(e.message || String(e))}</p><p class="inc">If you use the installed app, try opening the site in your browser once to sign in.</p>`, [['OK', closeM, 'pri']]); } },

  /* ---------- profile creation ---------- */
  profileDialog(step) {
    const d = this.draft = this.draft || { name: (this.user && this.user.displayName || '').split(' ')[0].slice(0, 24), emblem: 'flag', realm: Object.keys(SCEN)[0], ageBand: '' };
    if (step === 'consent') return this.consentDialog();
    modal(`<p class="kick">Welcome</p><h2>Create your ruler</h2><p class="inc">This takes a few seconds and is saved to your account, so your campaigns follow you to any device.</p>
    <div class="opt"><label style="display:block"><b>Ruler name</b><small>2 to 24 letters. Shown only to you.</small><input id="pfName" class="txt" maxlength="24" value="${esc(d.name)}" autocomplete="off"></label></div>
    <p class="inc" style="margin:8px 0 4px">Emblem</p><div class="embl">${Object.keys(EMBLEMS).map(k => `<label><input type="radio" name="pfEm" value="${k}" ${d.emblem === k ? 'checked' : ''}>${emblemSvg(k, 44)}</label>`).join('')}</div>
    <p class="inc" style="margin:10px 0 4px">Favourite realm</p><div class="opt">${Object.values(SCEN).map(s => `<label><input type="radio" name="pfRealm" value="${s.id}" ${d.realm === s.id ? 'checked' : ''}><span><b>${s.title}</b><small>${s.era}</small></span></label>`).join('')}</div>
    <p class="inc" style="margin:10px 0 4px">Your age</p><div class="opt">${Object.entries(AGE).map(([k, v]) => `<label><input type="radio" name="pfAge" value="${k}" ${d.ageBand === k ? 'checked' : ''}><span><b>${v}</b>${k !== '18+' ? '<small>A parent or guardian will need to give consent.</small>' : ''}</span></label>`).join('')}</div>
    <p class="inc">We store only these four things plus your campaign saves. No phone number, school or birth date. You can delete it all at any time from your profile. By continuing you agree to the <a href="legal/terms.html" target="_blank" rel="noopener">terms</a> and <a href="legal/privacy.html" target="_blank" rel="noopener">privacy policy</a>.</p><p class="inc" id="pfErr" style="color:var(--red)"></p>`,
      [['Continue', () => this.submitProfile(), 'pri'], ['Sign out', async () => { closeM(); await this.be.signOut(); }]]);
  },
  readDraft() {
    const d = this.draft; d.name = ($('#pfName') ? $('#pfName').value : d.name).trim().replace(/\s+/g, ' ');
    const em = document.querySelector('[name=pfEm]:checked'), re = document.querySelector('[name=pfRealm]:checked'), ag = document.querySelector('[name=pfAge]:checked');
    if (em) d.emblem = em.value; if (re) d.realm = re.value; if (ag) d.ageBand = ag.value; return d;
  },
  async submitProfile() {
    const d = this.readDraft(), err = m => { const e = $('#pfErr'); if (e) e.textContent = m; };
    if (!/^[\p{L} .'\-]{2,24}$/u.test(d.name)) return err('Use 2 to 24 letters for your ruler name.');
    if (!d.ageBand) return err('Please choose your age.');
    if (d.ageBand !== '18+') return this.consentDialog();
    await this.saveProfile();
  },
  consentDialog() {
    const d = this.draft;
    modal(`<p class="kick">Parent or guardian consent</p><h2>Ask a parent to confirm</h2>
    <p>Because ${esc(d.name)} is under 18, a parent or guardian must agree before we save anything to this account.</p>
    <p><b>For the parent:</b> we will store the ruler name, emblem, favourite realm, age band and game saves. We do not show personalised ads to anyone, collect no contact details from your child, and you can delete everything from the profile at any time. Paying for Premium is your decision.</p>
    <p class="inc">To confirm, the parent signs in with <b>their own</b> Google account in the next window. We keep only a record that consent was given and when; the parent stays signed out of the game.</p><p class="inc" id="pfErr" style="color:var(--red)"></p>`,
      [['I am the parent: sign in to consent', async () => {
        try { const c = await this.be.parentConsent(); this.draft.consent = c; await this.saveProfile(); }
        catch (e) { const el = $('#pfErr'); if (el) el.textContent = e.message === 'same-account' ? 'The parent must use a different Google account from the child.' : 'Consent was not completed. Please try again.'; }
      }, 'pri'], ['Back', () => this.profileDialog()]]);
  },
  async saveProfile() {
    const d = this.draft;
    try { await this.be.createProfile({ ...d, tutorialDone: tutDone() }); this.profile = await this.be.getProfile(); this.draft = null; closeM(); await this.syncSaves(true); this.render(); home(); modal(`<h2>Welcome, ${esc(this.profile.name)}</h2><p>Your profile is saved. Campaigns you play are now kept in your account and follow you to any device.</p><p class="inc">Free plan: one new campaign a day on any map. Premium (₹${CFG.price} a year) removes the limit and the ads.</p>`, [['Choose a campaign', closeM, 'pri']]); }
    catch (e) { console.warn(e); const el = $('#pfErr'); if (el) el.textContent = 'Could not save your profile. Check your connection and try again.'; else modal('<h2>Could not save your profile</h2><p>Check your connection and try again.</p>', [['OK', () => this.profileDialog(), 'pri']]); }
  },
  editDialog() {
    const p = this.profile;
    modal(`<h2>Edit profile</h2><div class="opt"><label style="display:block"><b>Ruler name</b><input id="pfName" class="txt" maxlength="24" value="${esc(p.name)}"></label></div><div class="embl">${Object.keys(EMBLEMS).map(k => `<label><input type="radio" name="pfEm" value="${k}" ${p.emblem === k ? 'checked' : ''}>${emblemSvg(k, 44)}</label>`).join('')}</div><p class="inc" id="pfErr" style="color:var(--red)"></p>`,
      [['Save', async () => { const name = $('#pfName').value.trim().replace(/\s+/g, ' '), em = document.querySelector('[name=pfEm]:checked').value; if (!/^[\p{L} .'\-]{2,24}$/u.test(name)) { $('#pfErr').textContent = 'Use 2 to 24 letters.'; return; } await this.be.updateProfile({ name, emblem: em }); Object.assign(this.profile, { name, emblem: em }); closeM(); this.render(); }, 'pri'], ['Cancel', closeM]]);
  },
  deleteDialog() {
    modal('<h2>Delete your data?</h2><p>This removes your profile and every cloud save from our servers and signs you out. Campaigns saved in this browser stay on this device. This cannot be undone.</p>',
      [['Delete everything', async () => { closeM(); try { await this.be.deleteData(); modal('<h2>Deleted</h2><p>Your profile and cloud saves have been removed.</p>', [['OK', closeM, 'pri']]); } catch (e) { modal('<h2>Could not delete</h2><p>Please sign in again and retry.</p>', [['OK', closeM, 'pri']]); } }, 'pri'], ['Cancel', closeM]]);
  },

  /* ---------- the daily limit ---------- */
  async gateNewCampaign() {
    if (!this.cloud()) return true;
    if (!this.ready) return false;
    if (!this.user) { modal(`<h2>Sign in to play</h2><p>Sign in with Google to start a campaign. Your progress is saved to your account and follows you to any device.</p>`, [['Sign in with Google', () => { closeM(); this.signIn(); }, 'pri'], ['Cancel', closeM]]); return false; }
    if (!this.profile) { this.profileDialog(); return false; }
    if (this.premium()) return true;
    let ok = false; try { ok = await this.be.claimDay(); } catch (e) { console.warn(e); modal('<h2>Connection problem</h2><p>Could not reach the server. Check your connection and try again.</p>', [['OK', closeM, 'pri']]); return false; }
    if (ok) return true;
    this.upsell(); return false;
  },
  upsell() {
    modal(`<p class="kick">Today’s free campaign is used</p><h2>Come back tomorrow, or go Premium</h2>
    <p>Free players can start one new campaign a day on any map. You can still <b>continue</b> any campaign you have started: use Continue on its card.</p>
    <p><b>Premium: ₹${CFG.price} for a whole year.</b> Start as many campaigns as you like, on every map, with no ads.</p><p class="inc">One-time payment, no automatic renewal. <a href="legal/refund.html" target="_blank" rel="noopener">Refund policy</a> · <a href="legal/terms.html" target="_blank" rel="noopener">Terms</a></p>`,
      [[`Go Premium: ₹${CFG.price} a year`, () => this.buy(), 'pri'], ['Maybe tomorrow', closeM]]);
  },
  async buy() {
    if (this.busy) return; this.busy = true; closeM();
    modal('<h2>Opening secure payment…</h2><p class="inc">Payments are handled by Razorpay. We never see your card or UPI details.</p>');
    try {
      const paid = await this.be.buyPremium(); closeM();
      if (paid) { this.profile = await this.be.getProfile(); this.render(); modal(`<h2>Thank you!</h2><p>Premium is active until <b>${new Date(this.profile.premiumUntil).toLocaleDateString('en-IN')}</b>. Unlimited campaigns, no ads.</p>`, [['Play', closeM, 'pri']]); }
    } catch (e) { console.warn(e); closeM(); modal(`<h2>Payment not completed</h2><p>${esc(e.message || 'Something went wrong.')}</p><p class="inc">If money left your account, it will be refunded automatically by Razorpay if the payment could not be confirmed, or contact us with the payment ID.</p>`, [['OK', closeM, 'pri']]); }
    this.busy = false;
  },

  /* ---------- cloud saves ---------- */
  queueSave() {
    if (!this.cloud() || !this.user || !this.profile || !S) return;
    const sc = S.sc, turn = S.turn; this.pend = { sc, snap: JSON.stringify(S), turn };
    if (this.cloudTurn && this.cloudTurn[sc] === turn && !S.over) return; // this season is already in the cloud; the rest goes up when the season ends or the page closes
    clearTimeout(this.saveT); this.saveT = setTimeout(() => this.flushSave(), 2500);
  },
  flushSave() {
    clearTimeout(this.saveT); const p = this.pend; if (!p || !this.cloud() || !this.user) return; this.pend = null;
    (this.cloudTurn = this.cloudTurn || {})[p.sc] = p.turn;
    this.be.putSave(p.sc, p.snap, p.turn).catch(e => { console.warn('cloud save failed', e); if (this.cloudTurn) delete this.cloudTurn[p.sc]; });
  },
  async syncSaves() {
    if (!this.user || !this.profile) return;
    let cloud = {}; try { cloud = await this.be.loadSaves(); } catch (e) { console.warn(e); return; }
    for (const sc of Object.keys(SCEN)) {
      const local = load(sc), c = cloud[sc];
      if (c && (!local || (c.turn || 0) >= (local.turn || 0))) { try { localStorage.setItem(SAVE + sc, c.state); } catch (e) { } }
      else if (local && !local.over && (!c || (local.turn || 0) > (c.turn || 0))) { try { await this.be.putSave(sc, JSON.stringify(local), local.turn || 0); } catch (e) { console.warn(e); } }
    }
    if (this.profile.tutorialDone) tutMarkDone(); else if (tutDone()) this.be.updateProfile({ tutorialDone: true }).catch(() => { });
  },

  /* ---------- ads (Google H5 Games Ads), only for free players, never personalised ---------- */
  initAds() {
    if (!CFG.ads.client || this.adsOn) return; this.adsOn = true;
    window.adsbygoogle = window.adsbygoogle || []; window.adsbygoogle.requestNonPersonalizedAds = 1;
    window.adBreak = window.adConfig = function (o) { window.adsbygoogle.push(o); };
    const s = document.createElement('script'); s.async = true; s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js'; s.setAttribute('data-ad-client', CFG.ads.client); if (CFG.ads.test) s.setAttribute('data-adbreak-test', 'on'); s.crossOrigin = 'anonymous'; document.head.appendChild(s);
    adConfig({ preloadAdBreaks: 'on', sound: 'on' });
  },
  maybeAd(turn) { if (!this.freeUser() || !CFG.ads.client || !window.adBreak) return Promise.resolve(); if (turn % CFG.ads.everySeasons) return Promise.resolve(); return new Promise(res => { try { adBreak({ type: 'next', name: 'season-' + turn, afterAd: res, adBreakDone: res }); } catch (e) { res(); } setTimeout(res, 15000); }); }
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* send any unsaved single-player progress when the page is hidden or closed */
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') Account.flushSave(); });
addEventListener('pagehide', () => Account.flushSave());
