/* Sound: music and effects synthesised live with Web Audio, so nothing is downloaded.
   Music is built from Indian classical elements: a tanpura drone, tabla and dhol rhythms, and shehnai-like phrases
   drawn from a raga, in a reverberant hall. Its mood follows the game:
     menu  solemn, slow (home screen and story intro)        calm   peace on the map (raga Yaman)
     war   enemies on the march: faster drums, raga Marwa    battle war drums and horns during a battle scene
   Effects: clicks, marching drums, sword clashes, cannon, arrows, coins, hammers, a horn, the season gong.
   Settings (volume of music and effects, mute) are kept in this browser. Audio starts on the first tap, as browsers require. */
'use strict';
const SND = (() => {
  const KEY = 'shasan-audio';
  let cfg = { music: .55, sfx: .8, mute: false };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
  let ac = null, master, musicBus, sfxBus, verb, mood = 'menu', want = 'menu', timer = null, next = 0, step = 0, phrase = [], lastNote = 0;
  const SA = 146.83; // Sa (tonic) on D
  // swara offsets in semitones for each raga: Sa Re Ga Ma Pa Dha Ni
  const RAGA = { yaman: [0, 2, 4, 6, 7, 9, 11], marwa: [0, 1, 4, 6, 7, 9, 11], bhairav: [0, 1, 4, 5, 7, 8, 11], durga: [0, 2, 5, 7, 9] };
  const MOOD = {
    menu: { bpm: 54, raga: 'bhairav', drum: 'theka', lead: .55, dens: .45 },
    calm: { bpm: 72, raga: 'yaman', drum: 'theka', lead: .45, dens: .55 },
    war: { bpm: 104, raga: 'marwa', drum: 'war', lead: .6, dens: .75 },
    battle: { bpm: 138, raga: 'marwa', drum: 'battle', lead: .7, dens: .9 }
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { } };
  const hz = semis => SA * Math.pow(2, semis / 12);

  function init() {
    if (ac) return true;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ac = new AC(); graph();
    timer = setInterval(schedule, 90);
    document.addEventListener('visibilitychange', () => { if (!ac) return; document.hidden ? ac.suspend() : ac.resume(); });
    return true;
  }
  function graph() {
    master = ac.createGain(); master.gain.value = cfg.mute ? 0 : 1;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3.5;
    master.connect(comp); comp.connect(ac.destination);
    musicBus = ac.createGain(); musicBus.gain.value = cfg.music * 1.25; sfxBus = ac.createGain(); sfxBus.gain.value = cfg.sfx;
    // a hall: impulse response of decaying noise
    verb = ac.createConvolver(); const len = ac.sampleRate * 2.6, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    verb.buffer = ir; const wet = ac.createGain(); wet.gain.value = .32; verb.connect(wet); wet.connect(master);
    musicBus.connect(master); musicBus.connect(verb); sfxBus.connect(master); sfxBus.connect(verb);
    drone();
  }
  const noiseBuf = () => { if (noiseBuf.b && noiseBuf.b.sampleRate === ac.sampleRate && noiseBuf.ctx === ac) return noiseBuf.b; noiseBuf.ctx = ac; const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return (noiseBuf.b = b); };
  function env(g, t, a, peak, d, sus = 0) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(Math.max(.0001, sus || .0001), t + a + d); }

  /* ---------- the tanpura drone: Pa, Sa, Sa, low Sa, plucked in a slow cycle ---------- */
  let droneG = null;
  function drone() {
    droneG = ac.createGain(); droneG.gain.value = .0001; droneG.connect(musicBus);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = .6; lp.connect(droneG);
    for (const [f, g] of [[hz(-5), .05], [hz(0), .06], [hz(0) * 1.003, .05], [hz(-12), .07]]) {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const og = ac.createGain(); og.gain.value = g; o.connect(og); og.connect(lp); o.start();
      const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .07 + Math.random() * .1; lg.gain.value = g * .5; lfo.connect(lg); lg.connect(og.gain); lfo.start();
    }
    droneG.gain.setTargetAtTime(.55, ac.currentTime, 2);
  }

  /* ---------- drums ---------- */
  function drum(t, kind, vol = 1) {
    const v = vol * (mood === 'battle' ? 1.1 : 1);
    if (kind === 'dha' || kind === 'dhol' || kind === 'nagara') { // deep stroke: falling sine with a skin slap
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
      const f0 = kind === 'nagara' ? 95 : kind === 'dhol' ? 120 : 150, f1 = kind === 'nagara' ? 42 : 58;
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + .22);
      env(g, t, .004, .55 * v, kind === 'nagara' ? .7 : .4); o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 1);
    }
    if (kind !== 'nagara') { // the bright stroke (na, tin) or the dhol's stick side
      const n = ac.createBufferSource(); n.buffer = noiseBuf(); const bp = ac.createBiquadFilter(); bp.type = 'bandpass';
      bp.frequency.value = kind === 'na' ? 2400 : kind === 'tin' ? 3200 : 1500; bp.Q.value = kind === 'dhol' ? 1.2 : 4;
      const g = ac.createGain(); env(g, t, .002, (kind === 'dhol' ? .35 : .22) * v, kind === 'na' ? .12 : .08); n.connect(bp); bp.connect(g); g.connect(musicBus); n.start(t); n.stop(t + .3);
      if (kind === 'na' || kind === 'tin') { const o = ac.createOscillator(), og = ac.createGain(); o.frequency.value = kind === 'na' ? hz(12) : hz(19); env(og, t, .002, .12 * v, .35); o.connect(og); og.connect(musicBus); o.start(t); o.stop(t + .5); }
    }
  }
  const PAT = { // 16 steps per bar
    theka: ['dha', 0, 'na', 0, 'dha', 'dha', 'na', 0, 'dha', 0, 'tin', 0, 'na', 'dha', 'na', 0],
    war: ['dhol', 0, 'na', 'dhol', 'dhol', 0, 'na', 0, 'dhol', 'na', 'dhol', 0, 'dhol', 'na', 'na', 'dhol'],
    battle: ['nagara', 'dhol', 'na', 'dhol', 'nagara', 'dhol', 'na', 'dhol', 'nagara', 'dhol', 'na', 'dhol', 'nagara', 'na', 'dhol', 'na']
  };

  /* ---------- the lead: a shehnai-like reed, gliding between notes of the raga ---------- */
  function reed(t, f, dur, vol, from) {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), bp = ac.createBiquadFilter(), lp = ac.createBiquadFilter();
    o.type = 'sawtooth'; o2.type = 'square'; o2.detune.value = 6;
    if (from) { o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(f, t + Math.min(.18, dur * .4)); o2.frequency.setValueAtTime(from, t); o2.frequency.exponentialRampToValueAtTime(f, t + Math.min(.18, dur * .4)); }
    else { o.frequency.value = f; o2.frequency.value = f; }
    const vib = ac.createOscillator(), vg = ac.createGain(); vib.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * .012, t + dur * .6); vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
    bp.type = 'bandpass'; bp.frequency.value = 1250; bp.Q.value = 1.1; lp.type = 'lowpass'; lp.frequency.value = 3200;
    const m = ac.createGain(); m.gain.value = .5; o.connect(bp); o2.connect(m); m.connect(bp); bp.connect(lp); lp.connect(g); g.connect(musicBus);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .06); g.gain.setValueAtTime(vol, t + dur * .75); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .08);
    for (const x of [o, o2, vib]) { x.start(t); x.stop(t + dur + .15); }
  }
  function horn(t, f, dur, vol) { // a turhi war horn for battles
    const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * .94, t); o.frequency.exponentialRampToValueAtTime(f, t + .12);
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(2200, t + .2); o.connect(lp); lp.connect(g); g.connect(musicBus);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .08); g.gain.setValueAtTime(vol, t + dur * .8); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.start(t); o.stop(t + dur + .05);
  }
  function newPhrase(m) { // a short melodic walk through the raga, resting on Sa or Pa
    const sc = RAGA[m.raga], deg = []; let d = Math.floor(Math.random() * sc.length);
    const L = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < L; i++) { d += [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]; deg.push(d); }
    deg.push(Math.random() < .5 ? 0 : 4);
    return deg.map(x => { const o = Math.floor(x / sc.length), r = ((x % sc.length) + sc.length) % sc.length; return sc[r] + 12 * o + 12; });
  }

  /* ---------- the scheduler: looks a little ahead and books notes on the audio clock ---------- */
  function schedule(offline) {
    if (!ac || (!offline && ac.state !== 'running')) return;
    if (want !== mood) { mood = want; step = 0; phrase = []; }
    const m = MOOD[mood], sixteenth = 60 / m.bpm / 4;
    if (!offline && next < ac.currentTime) next = ac.currentTime + .05;
    const horizon = (offline ? offline : ac.currentTime) + .35;
    while (next < horizon) {
      const s = step % 16, p = PAT[m.drum][s];
      if (p && Math.random() < (s % 4 === 0 ? 1 : m.dens)) drum(next, p, s % 4 === 0 ? 1 : .7);
      if (mood === 'battle' && s === 0 && Math.random() < .5) horn(next, hz(Math.random() < .5 ? 7 : 12), sixteenth * 6, .16);
      if (s % 2 === 0 && Math.random() < m.lead * .5) {
        if (!phrase.length && Math.random() < .35) phrase = newPhrase(m);
        if (phrase.length) { const n = phrase.shift(), f = hz(n), dur = sixteenth * (phrase.length ? 2 + Math.floor(Math.random() * 3) : 6); reed(next, f, dur, .12, lastNote && Math.random() < .5 ? lastNote : 0); lastNote = f; }
      }
      next += sixteenth; step++;
    }
  }

  /* ---------- effects ---------- */
  function noise(t, f, q, vol, d, type = 'bandpass', bus = sfxBus) { const n = ac.createBufferSource(); n.buffer = noiseBuf(); const bp = ac.createBiquadFilter(); bp.type = type; bp.frequency.value = f; bp.Q.value = q; const g = ac.createGain(); env(g, t, .003, vol, d); n.connect(bp); bp.connect(g); g.connect(bus); n.start(t); n.stop(t + d + .1); return bp; }
  function tone(t, f, type, vol, d, f2) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); env(g, t, .004, vol, d); o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + d + .1); }
  const FX = {
    click: t => { tone(t, 620, 'triangle', .08, .07, 380); noise(t, 3000, 6, .03, .03); },
    open: t => { tone(t, 440, 'sine', .06, .12, 660); },
    coin: t => { for (let i = 0; i < 3; i++) { tone(t + i * .06, 1900 + i * 340, 'sine', .07, .25); tone(t + i * .06, 2900 + i * 500, 'sine', .03, .18); } },
    build: t => { for (let i = 0; i < 3; i++) { noise(t + i * .16, 2600, 9, .16, .06); tone(t + i * .16, 1400, 'square', .04, .05); } },
    recruit: t => { const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(hz(7) * .97, t); o.frequency.exponentialRampToValueAtTime(hz(7), t + .1); o.frequency.setValueAtTime(hz(12), t + .32); lp.type = 'lowpass'; lp.frequency.value = 1600; o.connect(lp); lp.connect(g); g.connect(sfxBus); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.14, t + .06); g.gain.setValueAtTime(.14, t + .55); g.gain.exponentialRampToValueAtTime(.0001, t + .7); o.start(t); o.stop(t + .75); },
    march: t => { for (let i = 0; i < 6; i++) { const tt = t + i * .11; const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(140, tt); o.frequency.exponentialRampToValueAtTime(60, tt + .15); env(g, tt, .003, i % 2 ? .18 : .3, .18); o.connect(g); g.connect(sfxBus); o.start(tt); o.stop(tt + .25); } },
    clash: t => { noise(t, 4200, 3, .22, .18, 'highpass'); for (const f of [2210, 3170, 4430]) tone(t, f, 'sine', .05, .5); },
    cannon: t => { noise(t, 180, .7, .7, 1.1, 'lowpass'); tone(t, 90, 'sine', .5, .6, 30); },
    arrows: t => { for (let i = 0; i < 4; i++) { const bp = noise(t + i * .07, 1800, 2.5, .07, .35); bp.frequency.setValueAtTime(3200, t + i * .07); bp.frequency.exponentialRampToValueAtTime(900, t + i * .07 + .35); } },
    gong: t => { for (const [r, v, d] of [[1, .22, 3.2], [2.04, .09, 2.4], [2.76, .07, 2], [3.9, .04, 1.4], [5.4, .025, 1]]) tone(t, 98 * r, 'sine', v, d); noise(t, 600, 1, .06, .2); },
    alarm: t => { for (let i = 0; i < 2; i++) { const tt = t + i * .2; const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(110, tt); o.frequency.exponentialRampToValueAtTime(45, tt + .5); env(g, tt, .003, .45, .5); o.connect(g); g.connect(sfxBus); o.start(tt); o.stop(tt + .6); } },
    spy: t => { tone(t, hz(24), 'triangle', .06, .3); tone(t + .12, hz(25), 'triangle', .05, .4); },
    win: t => { [0, 4, 7, 12].forEach((n, i) => horn(t + i * .18, hz(n + 12), .5, .14)); },
    lose: t => { [12, 11, 8, 7].forEach((n, i) => reed(t + i * .32, hz(n), .45, .13)); }
  };
  function play(k, delay = 0) { if (!ac || cfg.mute || !FX[k] || ac.state !== 'running') return; try { FX[k](ac.currentTime + delay); } catch (e) { } }

  /* a battle scene: the war theme, then clashes, arrows and cannon fire timed to the animation */
  function battle(r) {
    if (!ac) return; setMood('battle', true); lockUntil = ac.currentTime + 4.2;
    play('alarm'); if ((r.att.arc || 0) + (r.def.arc || 0)) { play('arrows', .35); play('arrows', 1.3); }
    if ((r.att.gun || 0) + (r.def.gun || 0)) { play('cannon', .3); play('cannon', 1.1); }
    for (let i = 0; i < 7; i++) play('clash', 1.15 + i * .32 + Math.random() * .1);
    play(r.win ? 'win' : 'lose', 2.8);
  }
  let lockUntil = 0;
  function setMood(m, force) { if (!MOOD[m]) return; if (!force && ac && ac.currentTime < lockUntil && m !== 'battle') return; want = m; }

  /* ---------- settings ---------- */
  function apply() { if (!ac) return; master.gain.setTargetAtTime(cfg.mute ? 0 : 1, ac.currentTime, .05); musicBus.gain.setTargetAtTime(cfg.music * 1.25, ac.currentTime, .05); sfxBus.gain.setTargetAtTime(cfg.sfx, ac.currentTime, .05); }
  function set(k, v) { cfg[k] = v; save(); apply(); }
  // audio may only start after the person interacts with the page
  const wake = () => { if (init() && ac.state !== 'running') ac.resume(); };
  addEventListener('pointerdown', wake, { capture: true }); addEventListener('keydown', wake, { capture: true });
  // interface sounds, by what was tapped
  addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button, [data-tab], .node'); if (!b || !ac) return;
    const d = b.dataset || {};
    if ('r' in d) play('recruit'); else if ('b' in d) play('build'); else if ('atk' in d || 'ride' in d || d.c === 'march') play('march');
    else if ('bomb' in d) play('cannon'); else if (d.c === 'spy' || d.c === 'hunt' || 'miss' in d) play('spy'); else if ('tr' in d || 'tax' in d) play('coin');
    else if (b.id === 'endBtn') { } else if (b.classList.contains('node')) play('open'); else play('click');
  }, { capture: true });
  async function renderOffline(m, secs, fx = []) {
    const keep = { ac, master, musicBus, sfxBus, verb, mood, want, next, step, phrase, lastNote, cfg: { ...cfg } };
    ac = new OfflineAudioContext(2, 44100 * secs, 44100); cfg.mute = false; graph(); mood = want = m; next = .05; step = 0; phrase = [];
    for (let t = 0; t < secs; t += .25) schedule(t);
    for (const [k, at] of fx) FX[k](at);
    const buf = await ac.startRendering();
    ({ ac, master, musicBus, sfxBus, verb, mood, want, next, step, phrase, lastNote } = keep); cfg = keep.cfg;
    const L = buf.getChannelData(0), R = buf.getChannelData(1), n = L.length, out = new DataView(new ArrayBuffer(44 + n * 4));
    const w = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true); out.setUint32(24, 44100, true); out.setUint32(28, 44100 * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * 4, true);
    for (let i = 0; i < n; i++) { out.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); out.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
    let s = ''; const u8 = new Uint8Array(out.buffer); for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s);
  }
  return { play, battle, setMood, set, _render: renderOffline, get cfg() { return { ...cfg }; }, get on() { return !!ac && ac.state === 'running'; } };
})();
