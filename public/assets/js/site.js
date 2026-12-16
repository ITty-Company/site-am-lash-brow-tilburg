// AM Lash & Brow — сквозной JS. Механика (прелоадер, шторка, ?demo=1 / ?fp / ?p / ?at, часы Europe/Amsterdam) — по образцу stoom-013-tilburg/site.js;
// всё остальное своё: заголовки «Wachlarz» (волосок 1px → веер 7 штрихов → слово из маски, курсив Ms Madi дописывается), шторка «Pinceta» (клинки пинцета смыкаются,
// веер + имя страницы), курсор «Pinceta» (V смыкается над ссылкой), шапка «Taśma» (часы, веер 1→7 = прогресс, линейка), прелоадер «Rzęsa po rzęsie».
import { MK } from '/assets/vendor/motion-kit.js';
import { initFilm } from '/assets/js/film.js';
const D = window.AM0, g = window.gsap, ST = window.ScrollTrigger;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, MOB = matchMedia('(max-width: 760px)').matches, FINE = matchMedia('(pointer: fine)').matches;
const QP = new URLSearchParams(location.search), DEMO = QP.has('demo'), SKIP = QP.has('skip') || QP.has('fp') || QP.has('p') || QP.has('at') || DEMO;
const page = document.body.dataset.page, html = document.documentElement;
g.registerPlugin(...[ST, window.Flip, window.ScrambleTextPlugin, window.DrawSVGPlugin, window.MotionPathPlugin].filter(Boolean));
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- заголовки «Wachlarz» ----------
const FANSVG = '<svg class="wz-fan" viewBox="0 0 10 10" aria-hidden="true">' + Array.from({ length: 7 }, () => '<line x1="5" y1="10" x2="5" y2="0"/>').join('') + '</svg>';
function wPrep(el) {
  if (!el || el._wz) return; el._wz = 1; el.classList.add('wz');
  const label = el.textContent.replace(/\s+/g, ' ').trim(); el.setAttribute('aria-label', label);
  const out = [];
  el.childNodes.forEach(n => {
    if (n.nodeType === 3) n.textContent.split(/(\s+)/).forEach(w => { if (!w) return; if (/^\s+$/.test(w)) out.push(' '); else out.push(`<span class="wz-w" aria-hidden="true"><span class="wz-in">${w}</span>${FANSVG}</span>`); });
    else if (n.nodeName === 'EM') out.push(`<em class="wz-s" aria-hidden="true"><span class="wz-in">${n.innerHTML}</span></em>`);
    else if (n.nodeName === 'BR') out.push('<br>');
  });
  el.innerHTML = out.join('');
}
function wIn(el, d = 0) {
  if (!el) return; wPrep(el); if (RM) return;
  const words = $$('.wz-w', el), sc = $$('.wz-s .wz-in', el), tl = g.timeline({ delay: d });
  words.forEach((w, i) => {
    const ln = $$('line', w), inn = w.querySelector('.wz-in'), t = i * .07;
    g.set(ln, { opacity: 1, rotation: 0, scaleY: 0, svgOrigin: '5 10' });
    tl.to(ln, { scaleY: 1, duration: .22, ease: 'power3.out' }, t)
      .to(ln, { rotation: k => -32 + k * 64 / 6, duration: .5, ease: 'power3.out' }, t + .18)
      .to(ln, { opacity: 0, duration: .35, ease: 'power1.in' }, t + .5)
      .fromTo(inn, { clipPath: 'inset(100% -10% -20% -10%)', yPercent: 22 }, { clipPath: 'inset(0% -10% -20% -10%)', yPercent: 0, duration: .8, ease: 'power3.out' }, t + .32);
  });
  sc.forEach((s, i) => tl.fromTo(s, { clipPath: 'inset(-30% 100% -30% 0%)' }, { clipPath: 'inset(-30% -5% -30% 0%)', duration: 1, ease: 'power2.inOut' }, words.length * .07 + .35 + i * .2));
  return tl;
}
function wAuto() {
  $$('[data-wach]').forEach(el => { if (el.closest('.cap')) return; wPrep(el);
    if (RM) return; $$('.wz-in', el).forEach(x => g.set(x, { clipPath: 'inset(100% -10% -20% -10%)' }));
    ST.create({ trigger: el, start: 'top 86%', once: true, onEnter: () => wIn(el) }); });
}

// ---------- прелоадер ----------
async function preloader(tasks) {
  const pl = $('[data-pl]'), num = $('[data-pl-n]'), strokes = pl ? $$('.h', pl) : [];
  let seen = false; try { seen = !!sessionStorage.getItem('am-seen'); } catch (e) {}
  if (!pl || SKIP || seen || RM) { if (pl) pl.remove(); document.body.classList.remove('is-locked'); try { sessionStorage.setItem('am-seen', '1'); } catch (e) {} return; }
  document.body.classList.add('is-locked');
  let shown = 0, target = 0, done = false, t0 = performance.now(), skip = false;
  const sk = () => { if (performance.now() - t0 > 1000) skip = true; };
  addEventListener('wheel', sk, { passive: true }); addEventListener('touchstart', sk, { passive: true }); addEventListener('keydown', e => { if (e.code === 'Space') sk(); });
  const total = tasks.reduce((s, t) => s + t.w, 0);
  tasks.forEach(t => Promise.resolve(t.p).catch(() => {}).then(() => { target += t.w / total; }));
  const all = Promise.all(tasks.map(t => Promise.resolve(t.p).catch(() => {}))).then(() => { done = true; });
  await new Promise(res => {
    let last = performance.now();
    (function tick(now) {
      const dt = Math.min(1 / 30, (now - last) / 1000); last = now;   // медленный кадр двигает счётчик максимум на 1/30 с
      shown = Math.min(target, shown + dt * 1.6);
      if (num) num.textContent = String(Math.round(shown * 100)).padStart(2, '0');
      strokes.forEach((s, k) => s.classList.toggle('on', shown >= (k + 1) / 7 - .001 || (k === 3 && shown > .02)));
      if ((done && shown >= .999) || skip || now - t0 > 9000) return res();
      requestAnimationFrame(tick);
    })(last);
  });
  try { sessionStorage.setItem('am-seen', '1'); } catch (e) {}
  strokes.forEach(s => s.classList.add('on'));
  await new Promise(r => g.timeline({ onComplete: r }).to($('.pl-fan', pl), { scale: 1.4, opacity: 0, duration: .5, ease: 'power3.in' }).to(pl, { clipPath: 'inset(0 0 100% 0)', duration: .8, ease: 'expo.inOut' }, .25));
  pl.remove(); document.body.classList.remove('is-locked');
}

// ---------- шторка «Pinceta» ----------
const pc = $('[data-pc]');
const pageName = href => { try { const u = new URL(href, location.href); const keys = Object.keys(D.paths); for (const k of keys) if (D.paths[k].includes(u.pathname)) return [D.names[k], keys.indexOf(k) + 1]; } catch (e) {} return ['AM Lash & Brow', 1]; };
function pcSet(x, f, m) { pc.style.setProperty('--pcx', x); pc.style.setProperty('--pcf', f); pc.style.setProperty('--pcm', m); }
function pcFan(n) { $$('.pc-fan .h', pc).forEach((s, k) => s.classList.toggle('on', k < n)); }
let pcOpened;
function pcOpen() {   // на входе на страницу: клинки расходятся
  pcOpened = new Promise(res => {
    if (!html.classList.contains('pc-in')) return res();
    let nm = null; try { nm = JSON.parse(sessionStorage.getItem('am-cur') || 'null'); sessionStorage.removeItem('am-cur'); } catch (e) {}
    if (nm) { $('[data-pc-name]').textContent = nm[0]; $('[data-pc-no]').textContent = `0${nm[1]} / 05`; }
    pc.classList.add('on'); pcFan(7); const o = { x: 1 };
    g.to(o, { x: 0, duration: RM ? .01 : .75, delay: .15, ease: 'power3.inOut', onUpdate: () => pcSet(o.x, clamp(o.x * 1.6 - .3), clamp(o.x * 2 - 1)), onComplete: () => { pc.classList.remove('on'); html.classList.remove('pc-in'); pcSet(0, 0, 0); res(); } });
  });
}
function pcGo(href) {
  const [nm, no] = pageName(href); $('[data-pc-name]').textContent = nm; $('[data-pc-no]').textContent = `0${no} / 05`;
  try { sessionStorage.setItem('am-cur', JSON.stringify([nm, no])); } catch (e) {}
  pc.classList.add('on'); pcFan(0); const o = { x: 0 };
  g.timeline().to(o, { x: 1, duration: RM ? .01 : .55, ease: 'back.out(1.2)', onUpdate: () => pcSet(o.x, clamp(o.x * 1.6 - .3), clamp(o.x * 2.2 - 1.2)) })
    .call(() => { for (let k = 0; k <= 7; k++) setTimeout(() => pcFan(k), k * 35); })
    .call(() => { location.href = href; }, null, '+=.32');
}
function curtainLinks() {
  $$('a[href]').forEach(a => {
    const h = a.getAttribute('href'); if (!h || h[0] === '#' || /^(https?:|tel:|mailto:)/.test(h) || a.target) return;
    a.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; const u = new URL(h, location.href); if (u.pathname === location.pathname && u.hash) return; e.preventDefault(); closeMenu(); pcGo(h); });
  });
  addEventListener('pageshow', e => { if (e.persisted) { pc.classList.remove('on'); pcSet(0, 0, 0); } });
}

// ---------- курсор «Pinceta» ----------
function cursor() {
  const c = $('[data-cur]'); if (!c || !FINE || RM) return;
  const x = g.quickTo(c, 'x', { duration: .18, ease: 'power3.out' }), y = g.quickTo(c, 'y', { duration: .18, ease: 'power3.out' });
  addEventListener('pointermove', e => { x(e.clientX); y(e.clientY); c.classList.add('live'); }, { passive: true });
  document.addEventListener('pointerover', e => { const on = !!e.target.closest('a,button,label,[data-tilt],.idle-cv'); g.to(c, { '--cg': on ? 1 : 0, duration: on ? .25 : .35, ease: on ? 'back.out(1.2)' : 'power2.out', overwrite: true }); });
}

// ---------- шапка «Taśma» + меню ----------
let hdClock, hdN, hdFan;
function nowAms() { try { const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date()); const o = {}; p.forEach(x => o[x.type] = x.value); return { d: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(o.weekday), m: (+o.hour % 24) * 60 + +o.minute, s: `${o.hour}:${o.minute}` }; } catch (e) { const n = new Date(); return { d: (n.getDay() + 6) % 7, m: n.getHours() * 60 + n.getMinutes(), s: n.toTimeString().slice(0, 5) }; } }
const toM = s => +s.slice(0, 2) * 60 + +s.slice(3);
function header() {
  hdClock = $('[data-hclock]'); hdN = $('[data-hn]'); hdFan = $$('.tape-fan .h');
  const rule = $('[data-hrule]'), LIGHT = '.dl,.bw,.sz,.pr,.cf,.bs,.sj,.kf,.kw,.sh';
  let lastN = -1;
  const setFan = n => { if (n === lastN) return; lastN = n; hdFan.forEach((s, k) => s.classList.toggle('on', k < n)); if (hdN) hdN.textContent = String(n).padStart(2, '0'); };
  if (page !== 'home' && hdClock) { const tick = () => { const n = nowAms(); hdClock.textContent = n.m >= 540 && n.m < 1080 && n.d < 6 ? n.s : '09:00'; }; tick(); setInterval(tick, 30000); }
  function upd() {
    const H = document.documentElement.scrollHeight - innerHeight, sp = H > 0 ? clamp(scrollY / H) : 0;
    if (rule) rule.parentElement.style.setProperty('--sp', sp.toFixed(4));
    if (page !== 'home' || !$('[data-film]') || $('[data-film]').getBoundingClientRect().bottom < innerHeight * .5) setFan(1 + Math.round(sp * 6));
    const on = $$(LIGHT).some(s => { const r = s.getBoundingClientRect(); return r.top <= 34 && r.bottom > 34; }) || document.body.style.backgroundColor === 'rgb(236, 233, 226)' && !!$$('.dl').find(s => { const r = s.getBoundingClientRect(); return r.top <= 34 && r.bottom > 34; });
    document.body.classList.toggle('hd-light', on);
  }
  addEventListener('scroll', upd, { passive: true }); upd(); header.upd = upd; header.setFan = n => { lastN = -1; setFan(n); };
  const b = $('[data-burger]'), mm = $('[data-mm]');
  b && b.addEventListener('click', () => { const o = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', o); if (o) { mm.hidden = false; requestAnimationFrame(() => mm.classList.add('open')); if (MK.lenis) MK.lenis.stop(); } else closeMenu(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
}
function closeMenu() { const b = $('[data-burger]'), mm = $('[data-mm]'); if (!mm || !mm.classList.contains('open')) return; b.setAttribute('aria-expanded', 'false'); mm.classList.remove('open'); setTimeout(() => { if (!mm.classList.contains('open')) mm.hidden = true; }, 800); if (MK.lenis) MK.lenis.start(); }

// ---------- переходы В секцию (все разные) ----------
const enter = (el, from, to, o = {}) => { if (!el || RM) return; g.fromTo(el, from, { ...to, ease: 'none', scrollTrigger: { trigger: el, start: o.start || 'top bottom', end: o.end || 'top top', scrub: true } }); };
function slats(sec, color) {   // ламели тетради: 9 горизонтальных полос сходят по очереди
  if (!sec || RM) return; const w = document.createElement('div'); w.setAttribute('aria-hidden', 'true'); w.style.cssText = 'position:absolute;inset:0;z-index:4;pointer-events:none;display:flex;flex-direction:column';
  for (let i = 0; i < 9; i++) { const s = document.createElement('i'); s.style.cssText = `flex:1;background:${color};transform-origin:50% 0`; w.appendChild(s); }
  sec.appendChild(w); g.to(w.children, { scaleY: 0, ease: 'none', stagger: .08, scrollTrigger: { trigger: sec, start: 'top 95%', end: 'top 20%', scrub: true } });
}

// ---------- главная ----------
function od() {
  const sec = $('[data-od]'); if (!sec) return;
  const L = D.lash, strokes = $$('.ofh', sec), steps = $$('[data-od-step]', sec), num = $('[data-od-n]', sec), pr = $('[data-od-p]', sec), tm = $('[data-od-t]', sec), ds = $('[data-od-d]', sec), rf = $('[data-od-r]', sec), mark = $('[data-od-mark]', sec), end = $('.od-end', sec);
  let cur = -1;
  function show(i) {
    if (i === cur) return; const first = cur < 0; cur = i; const s = L[i], n = s.n, lo = Math.floor((7 - n) / 2);
    strokes.forEach((el, k) => { const on = k >= lo && k < lo + n, a = n > 1 ? (-6 * n + (k - lo) * (12 * n) / (n - 1)) : 0; el.classList.toggle('on', on);
      g.to(el, { rotation: on ? a * (s.k === 'Wet/Wispy' ? .6 : 1) : 0, opacity: on ? 1 : 0, svgOrigin: '200 380', duration: RM ? 0 : .7, ease: on ? 'back.out(1.2)' : 'power2.out', overwrite: true }); });
    steps.forEach((el, k) => el.classList.toggle('on', k === i));
    if (first || RM) { num.textContent = s.k; pr.textContent = s.np; } else { g.to(num, { duration: .5, scrambleText: { text: s.k, chars: '1234567D:-', speed: .8 } }); g.to(pr, { duration: .6, scrambleText: { text: s.np, chars: '0123456789€', speed: .7 } }); }
    tm.textContent = s.nt; ds.textContent = s.d; rf.textContent = s.rp;
  }
  show(0);
  ST.create({ trigger: sec, start: 'top top', end: () => '+=' + innerHeight * (MOB ? 2.4 : 3), pin: true, scrub: true,
    onUpdate: st => { const p = st.progress; show(Math.min(L.length - 1, Math.floor(p * L.length * .999 / .9))); mark.style.left = (clamp(p / .9) * 100).toFixed(2) + '%'; if (end) end.style.opacity = clamp((p - .9) / .06); } });
  enter(sec, { clipPath: 'inset(0% 49.6% 0% 49.6%)' }, { clipPath: 'inset(0% 0% 0% 0%)' }, { start: 'top 95%', end: 'top 5%' });
}
async function stolik() {
  const sec = $('[data-st]'); if (!sec) return Promise.resolve();
  enter(sec, { clipPath: 'polygon(0% 50%, 50% 47%, 100% 50%, 50% 53%)' }, { clipPath: 'polygon(-60% 50%, 50% -120%, 160% 50%, 50% 220%)' }, { start: 'top 95%', end: 'top 0%' });
  try {
    const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) throw new Error('no webgl2');
    const m = await import('/assets/js/stolik3d.js');
    const parts = $$('[data-lab]', sec).map(l => [l.querySelector('b').textContent, l.querySelector('span').textContent, l.querySelector('em').textContent]);
    const s = m.initStolik(sec, { parts, steps: D.steps, tour: D.tour });
    return s.ready;
  } catch (e) { sec.classList.add('no3d'); return Promise.resolve(); }
}
function dlCards() {
  const cards = $$('.dl-card'); if (!cards.length || RM) return;
  const rot = cards.map(c => g.quickTo(c, 'rotation', { duration: .6, ease: 'power3.out' }));
  ST.create({ trigger: '.dl', start: 'top bottom', end: 'bottom top', onUpdate: s => { const v = clamp(s.getVelocity() / 1800, -1, 1); rot.forEach((f, i) => f(-v * (3 + i % 3))); clearTimeout(dlCards.t); dlCards.t = setTimeout(() => rot.forEach(f => f(0)), 120); } });
  $$('.dl-lash i').forEach((l, i) => g.from(l, { scaleY: 0, transformOrigin: '50% 100%', duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.dl', start: 'top 60%' }, delay: i * .08 }));
}
function brows() {
  const sec = $('.bw'); if (!sec) return;
  enter(sec, { clipPath: 'ellipse(60% 0% at 50% 0%)' }, { clipPath: 'ellipse(160% 170% at 50% 0%)' }, { start: 'top 98%', end: 'top 15%' });
  const a = $('[data-arch]', sec); if (a) { if (RM) { a.style.setProperty('--aw', '72%'); a.style.setProperty('--ah', '100%'); } else g.fromTo(a, { '--aw': '10%', '--ah': '8%' }, { '--aw': '72%', '--ah': '100%', ease: 'none', scrollTrigger: { trigger: a, start: 'top 90%', end: 'center 45%', scrub: true } }); }
  const img = $('.bw-img', sec); if (img && !RM) g.to(img, { scale: 1, ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: true } });
  const ln = $('.bw-line path', sec); if (ln && !RM) g.from(ln, { drawSVG: '0%', ease: 'none', scrollTrigger: { trigger: sec, start: 'top 70%', end: 'center 40%', scrub: true } });
  const lis = $$('.bw-list li', sec); if (!RM) ST.create({ trigger: '.bw-list', start: 'top 80%', end: 'bottom 45%', scrub: true, onUpdate: st => lis[1] && lis[1].style.setProperty('--hf', clamp(st.progress * 1.6).toFixed(3)) });
  if (!RM) g.from($$('.bw-list li', sec), { x: -30, opacity: 0, stagger: .07, duration: .8, ease: 'power3.out', scrollTrigger: { trigger: '.bw-list', start: 'top 85%' } });
}
function school() {
  const sec = $('.sz'); if (!sec) return; slats(sec, '#ECE9E2');
  if (!RM) { g.from($$('.sz-lines line', sec), { drawSVG: '0%', ease: 'none', stagger: .04, scrollTrigger: { trigger: sec, start: 'top 80%', end: 'center 40%', scrub: true } });
    g.from($('.sz-u', sec), { clipPath: 'inset(0 100% 0 0)', duration: 1.2, ease: 'power2.inOut', scrollTrigger: { trigger: '.sz-8', start: 'top 75%' } }); }
}
function weeks() {
  const sec = $('[data-tw]'); if (!sec) return;
  const ticks = $$('.tw-t', sec), n = $('[data-tw-n]', sec), lab = $('[data-tw-s]', sec), arc = $('.tw-arc', sec);
  ticks.forEach(t => { if (+t.dataset.d > 21) t.classList.add('x'); });
  let last = -1;
  const set = d => { if (d === last) return; last = d; ticks.forEach(t => t.classList.toggle('on', +t.dataset.d <= d)); n.textContent = d; const over = d > 21; if (sec.classList.contains('over') !== over) { sec.classList.toggle('over', over); const tx = over ? D.tx.od_new : D.tx.od_ref; lab.textContent = tx; if (!RM) g.fromTo(lab, { rotationX: 90, opacity: 0 }, { rotationX: 0, opacity: 1, duration: .5, ease: 'back.out(1.4)' }); } };
  if (arc && !RM) g.set(arc, { drawSVG: '0%' });
  set(1);
  ST.create({ trigger: sec, start: 'top top', end: () => '+=' + innerHeight * 1.6, pin: true, scrub: true, onUpdate: s => { const d = Math.max(1, Math.round(s.progress * 28)); set(d); if (arc && !RM) g.set(arc, { drawSVG: `0% ${(s.progress * 100).toFixed(1)}%` }); } });
  enter(sec, { clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(75% at 50% 50%)' }, { start: 'top 95%', end: 'top 5%' });
}
function finale() {
  const sec = $('.fin'); if (sec && !RM) { g.timeline({ scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top 10%', scrub: true } }).fromTo(sec, { clipPath: 'polygon(0% 100%, 100% 100%, 100% 100%, 0% 100%)' }, { clipPath: 'polygon(0% 34%, 100% 0%, 100% 100%, 0% 100%)', ease: 'none' }).to(sec, { clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)', ease: 'none' }); }
  const ft = $('[data-ft]'); if (!ft) return;
  const am = $$('.ft-am b', ft), fs = $$('.ft-fan .h', ft);
  if (RM) { fs.forEach(s => s.classList.add('on')); return; }
  g.from(am, { yPercent: 60, opacity: 0, stagger: .12, ease: 'none', scrollTrigger: { trigger: '.ft-word', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  ST.create({ trigger: '.ft-word', start: 'top 95%', end: 'bottom bottom', scrub: true, onUpdate: s => fs.forEach((el, k) => el.classList.toggle('on', s.progress > k / 7)) });
}
async function home() {
  const fs = $('[data-film]');
  D.cIn = el => wIn(el);
  D.onChapter = i => { if (hdClock) hdClock.textContent = D.clock[i]; header.setFan && header.setFan(i + 1); };
  const film = fs ? initFilm(fs, D) : null;
  $$('.cap [data-wach]').forEach(wPrep);
  od(); const st3 = stolik(); dlCards(); brows(); school(); weeks();
  await preloader([{ w: 1, p: document.fonts.ready }, { w: 2, p: film ? film.ready : null }, { w: 2, p: st3 }]);
  pcOpen(); await pcOpened;
  if (!SKIP && !RM) wIn($('.cap.is-on .cap-h')); else $$('.cap [data-wach]').forEach(wPrep);
  afterInit();
}

// ---------- /rzesy/ ----------
async function idle3d() {
  const cvs = $$('[data-idle]'); if (!cvs.length) return;
  try { if (!document.createElement('canvas').getContext('webgl2')) throw 0; const m = await import('/assets/js/stolik3d.js'); cvs.forEach(c => m.initIdle(c, c.dataset.idle)); } catch (e) { cvs.forEach(c => c.parentElement.classList.add('no3d')); }
}
function pricing() {
  const sec = $('.pr'); if (!sec) return; const bs = $$('.tgl-b', sec), ind = $('.tgl-i', sec), vals = $$('.pr-v', sec), list = $('.pr-list', sec);
  const place = b => { ind.style.setProperty('--tw', b.offsetWidth + 'px'); ind.style.setProperty('--tx', (b.offsetLeft - 4) + 'px'); };
  place(bs[0]); addEventListener('resize', () => place($('.tgl-b.on', sec)));
  bs.forEach(b => b.addEventListener('click', () => {
    if (b.classList.contains('on')) return; const mode = b.dataset.mode;
    const state = window.Flip ? Flip.getState($$('.pr-row', sec)) : null;
    bs.forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); place(b); sec.classList.toggle('ref', mode === 'ref');
    vals.forEach(v => { const tx = v.dataset[mode === 'ref' ? 'ref' : 'new']; if (RM) v.textContent = tx; else g.to(v, { duration: .6, scrambleText: { text: tx, chars: '0123456789€', speed: .7 } }); });
    const rows = $$('.pr-row', sec); if (mode === 'ref') rows.slice().reverse().forEach(r => list.appendChild(r)); else rows.slice().reverse().forEach(r => list.appendChild(r));
    if (state && !RM) Flip.from(state, { duration: .7, ease: 'power3.inOut', stagger: .03 });
  }));
}
function configurator() {
  const f = $('[data-cf]'); if (!f) return;
  const steps = $$('.cf-s', f), dots = $$('.cf-steps li', f), next = $('[data-cf-next]', f), back = $('[data-cf-back]', f), err = $('[data-cf-err]', f);
  const out = { st: $('[data-cf-st]'), ty: $('[data-cf-ty]'), pr: $('[data-cf-pr]'), tm: $('[data-cf-tm]') }, fan = $$('.cf-fan .h');
  let s = 0;
  const val = () => ({ i: (f.querySelector('[name=cf-style]:checked') || {}).value, last: (f.querySelector('[name=cf-last]:checked') || {}).value });
  function paint() {
    const v = val(), L = D.lash[v.i];
    if (L) { out.st.textContent = L.k; const lo = Math.floor((7 - L.n) / 2); fan.forEach((h, k) => h.classList.toggle('on', k >= lo && k < lo + L.n)); }
    if (L && v.last) { const ref = v.last === 'ref'; out.ty.textContent = ref ? D.tx.cf_res_ref : D.tx.cf_res_new; const tx = ref ? L.rp : L.np; if (RM) out.pr.textContent = tx; else g.to(out.pr, { duration: .6, scrambleText: { text: tx, chars: '0123456789€', speed: .7 } }); out.tm.textContent = ref ? D.tx.cf_time_na : `${D.tx.cf_time} ${L.nt}`; }
    else if (L) { out.pr.textContent = L.np; out.ty.textContent = D.tx.cf_res_new; out.tm.textContent = `${D.tx.cf_time} ${L.nt}`; }
  }
  const go = k => { s = k; steps.forEach((x, j) => x.classList.toggle('on', j === s)); dots.forEach((x, j) => x.classList.toggle('on', j <= s)); back.disabled = s === 0; next.style.display = s === 2 ? 'none' : ''; err.textContent = ''; const fi = steps[s].querySelector('input'); if (fi && FINE) fi.focus({ preventScroll: true }); };
  f.addEventListener('change', paint);
  next.addEventListener('click', () => { const v = val(); if (s === 0 && v.i == null) return err.textContent = D.tx.cf_err1; if (s === 1 && !v.last) return err.textContent = D.tx.cf_err2; go(s + 1); });
  back.addEventListener('click', () => go(Math.max(0, s - 1)));
  go(0);
}
function rule3() {
  const bar = $('[data-r3]'); if (!bar) return; const d = $$('i', bar);
  if (RM) return d.forEach(x => x.classList.add('on'));
  ST.create({ trigger: bar, start: 'top 85%', end: 'top 30%', scrub: true, onUpdate: s => { const n = Math.round(s.progress * 28); d.forEach((x, k) => x.classList.toggle('on', k < n)); } });
}
async function rzesy() { idle3d(); pricing(); configurator(); rule3(); await preloader([{ w: 1, p: document.fonts.ready }]); pcOpen(); await pcOpened; afterInit(); }

// ---------- /brwi/ ----------
function wordFill() {
  const sec = $('[data-bt]'); if (!sec) return; const w = $$('.w', sec);
  if (RM) return; ST.create({ trigger: sec, start: 'top 70%', end: 'bottom 70%', scrub: true, onUpdate: s => { const n = s.progress * w.length * 1.1; w.forEach((x, k) => x.style.opacity = (.22 + .78 * clamp(n - k)).toFixed(2)); } });
}
async function brwi() { idle3d(); wordFill(); await preloader([{ w: 1, p: document.fonts.ready }]); pcOpen(); await pcOpened; afterInit(); }

// ---------- /szkolenia/ ----------
function ring8() {
  const sec = $('[data-s8]'); if (!sec) return; const segs = $$('.s8-seg', sec), n = $('[data-s8-n]', sec);
  if (RM) { segs.forEach(s => s.classList.add('on')); n.textContent = 8; return; }
  ST.create({ trigger: sec, start: 'top top', end: () => '+=' + innerHeight * 1.2, pin: true, scrub: true, onUpdate: s => { const k = Math.round(s.progress * 8); segs.forEach((x, j) => x.classList.toggle('on', j < k)); n.textContent = k; } });
}
function joinPath() {
  const p = $('.sj-path path'); if (p && !RM) g.from(p, { drawSVG: '0%', ease: 'none', scrollTrigger: { trigger: '.sj-path', start: 'top 80%', end: 'bottom 50%', scrub: true } });
  if (!RM) g.from($$('.sj-step'), { y: 40, opacity: 0, stagger: .15, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: '.sj-steps', start: 'top 80%' } });
}
async function szkolenia() { idle3d(); ring8(); joinPath(); await preloader([{ w: 1, p: document.fonts.ready }]); pcOpen(); await pcOpened; afterInit(); }

// ---------- /kontakt/ ----------
function openState() {
  const el = $('[data-open]'), n = nowAms(), h = D.hours[n.d]; let tx, open = false;
  if (h && n.m >= toM(h[0]) && n.m < toM(h[1])) { open = true; tx = `${D.tx.open_now} · ${h[0]}–${h[1]}`; }
  else { let k = n.d, add = 0; if (h && n.m < toM(h[0])) add = 0; else { k = (k + 1) % 7; add = 1; } while (!D.hours[k]) { k = (k + 1) % 7; add++; } const day = $$('.kw-n')[k] ? $$('.kw-n')[k].textContent : ''; tx = `${D.tx.closed_now} · ${D.tx.opens} ${add ? day + ' ' : ''}${D.hours[k][0]}`; }
  if (el) { el.classList.toggle('closed', !open); if (RM) el.textContent = tx; else g.to(el, { duration: 1, scrambleText: { text: tx, chars: 'abcdefghijklmnoprstuwz0123456789', speed: .5 }, delay: .4 }); }
  const today = $(`.kw-d[data-day="${n.d}"]`); if (today) today.classList.add('today');
}
function building() {
  const s = $('.kf-svg'); if (!s) return;
  if (!RM) { const tl = g.timeline({ scrollTrigger: { trigger: s, start: 'top 80%', end: 'bottom 55%', scrub: true } });
    tl.from($$('.kf-b, .kf-f, .kf-door', s), { drawSVG: '0%', ease: 'none', stagger: .1 }).from($('.kf-st', s), { drawSVG: '0%', ease: 'none' }, .2)
      .to($('.kf-dot', s), { motionPath: { path: '#kfst', align: '#kfst', alignOrigin: [.5, .5] }, ease: 'none' }, .2).from($$('.kf-u, .kf-ut', s), { opacity: 0, scale: .6, transformOrigin: '50% 50%', ease: 'back.out(1.4)' }, .7); }
  const week = $('[data-week]'); if (week) { const bars = $$('.kw-b', week); if (RM) bars.forEach(b => b.style.setProperty('--g', 1)); else g.to(bars, { '--g': 1, duration: 1, ease: 'power3.out', stagger: .08, scrollTrigger: { trigger: week, start: 'top 80%' } }); }
}
function copyBtns() { $$('[data-copy]').forEach(b => b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.copy); } catch (e) {} const sp = b.querySelector('span'), o = sp.textContent; sp.textContent = D.tx.copied; setTimeout(() => sp.textContent = o, 1800); })); }
async function kontakt() { openState(); building(); copyBtns(); await preloader([{ w: 1, p: document.fonts.ready }]); pcOpen(); await pcOpened; afterInit(); }

async function e404() {
  await preloader([{ w: 1, p: document.fonts.ready }]); pcOpen(); await pcOpened;
  const l = $('.e4-lash'); if (l && !RM) g.fromTo(l, { y: -120, rotation: -30, opacity: 0 }, { y: 0, rotation: 8, opacity: 1, duration: 2.2, ease: 'bounce.out', transformOrigin: '50% 100%' });
  afterInit();
}

// ---------- общее ----------
function afterInit() {
  wAuto();
  ST.sort && ST.sort(); ST.refresh(); header.upd && header.upd();
  const go = y => { if (MK.lenis) MK.lenis.resize(); scrollTo(0, y); if (MK.lenis) MK.lenis.scrollTo(y, { immediate: true, force: true }); };
  const jump = (sec, f) => { if (!sec) return; go(sec.getBoundingClientRect().top + scrollY + f * (sec.offsetHeight - innerHeight)); };
  if (QP.has('fp')) jump($('[data-film]'), +QP.get('fp')); else if (QP.has('p')) jump($('[data-st]'), +QP.get('p'));
  else if (QP.has('at')) { const el = $(QP.get('at')); if (el) { const stt = ST.getAll().find(s => s.pin && (s.trigger === el || el.contains(s.trigger))); go(stt ? stt.start + (+QP.get('f') || 0) * (stt.end - stt.start) : el.getBoundingClientRect().top + scrollY + (+QP.get('f') || 0) * Math.max(0, el.offsetHeight - innerHeight)); } }
  else if (location.hash) { const t = $(location.hash); if (t) setTimeout(() => go(t.getBoundingClientRect().top + scrollY - 70), 60); }
  if (DEMO) setTimeout(demo, (+QP.get('wait') || .6) * 1000);
}
function demo() {   // детерминированный прогон: прокрутка от часов (фильм и 3D медленнее), window.__demo.t наружу
  const total = (+QP.get('len') || 40) * 1000, H = () => document.documentElement.scrollHeight - innerHeight, t0 = performance.now();
  const map = t => { const pts = [[0, 0], [.04, .004], [.42, .3], [.72, .58], [1, 1]]; for (let k = 1; k < pts.length; k++) if (t <= pts[k][0]) { const [a, A] = pts[k - 1], [b, B] = pts[k], u = (t - a) / (b - a), e = u * u * (3 - 2 * u); return A + (B - A) * (u * .6 + e * .4); } return 1; };
  window.__demo = { t: 0 };
  (function step(now) { const t = clamp((now - t0) / total); window.__demo.t = t; const y = H() * map(t); if (MK.lenis) MK.lenis.scrollTo(y, { immediate: true }); else scrollTo(0, y); if (t < 1) requestAnimationFrame(step); })(t0);
}
function start() {
  MK.init();
  header(); curtainLinks(); cursor();
  $$('.btn').forEach(b => b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.setProperty('--bx', (e.clientX - r.left) + 'px'); b.style.setProperty('--by', (e.clientY - r.top) + 'px'); }));
  ({ home, rzesy, brwi, szkolenia, kontakt }[page] || e404)();
  addEventListener('load', () => ST.refresh());
}
start();
