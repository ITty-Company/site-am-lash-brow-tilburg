// Фильм «Jeden dzień w studiu» (09:00 → 18:00): 7 кадров k1–k7 (ujęcia poglądowe) + 6 переходов LTX c1–c6 — только годные куски (_notes/clips_plan.py),
// скраб по скроллу, H.264 all-intra -g 1. Механика — копия stoom-013-tilburg/film.js; живой слой свой (пыль в утреннем луче, блик кольцевой лампы,
// солнечное пятно на учебном столе, сумерки + лампа). Стыки c1, c2, c4, c5, c6 закрывает шторка «Pinceta» прямо в канвасе (два стальных клинка смыкаются,
// на пике — веер + часы «09:00 → 10:00», клинки расходятся). c3 — растворение. ?fp=0..1 — стоп-кадр. reduced-motion — без наездов и живого слоя.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const ANCH = [[.45, .5], [.38, .55], [.52, .6], [.62, .62], [.3, .6], [.4, .6], [.55, .5]];
const ZOOM = [1, 1.03, 1.05, 1.06, 1.04, 1.04, 1.02];
const GRADE = [['rgba(150,175,200,A)', 'soft-light', .3], ['rgba(190,205,215,A)', 'soft-light', .16], ['rgba(241,237,231,A)', 'soft-light', .1], ['rgba(93,191,159,A)', 'soft-light', .08],
  ['rgba(240,214,180,A)', 'soft-light', .14], ['rgba(255,196,130,A)', 'soft-light', .22], ['rgba(40,60,120,A)', 'soft-light', .26]];
const NOC = '#141B1E', JED = '241,237,231', JAD = '93,191,159', TUSZ = '#0E0E11';

export function initFilm(sec, D) {
  const F = D.film || { k: [], c: [] };
  const NK = F.k.length, HOLD = 1.45, TAIL = .7, UNITS = NK * HOLD + (NK - 1) + TAIL;
  const mob = matchMedia('(max-width: 760px)').matches, RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = sec.querySelector('.film-cv'), ctx = cv.getContext('2d', { alpha: false });
  const caps = [...sec.querySelectorAll('.cap')], chn = sec.querySelector('[data-chn]'), clock = sec.querySelector('[data-clock]'), hint = sec.querySelector('.film-hint');
  const marks = [...sec.querySelectorAll('.hs')], veil = sec.querySelector('.film-veil'), poster = sec.querySelector('.film-poster');
  let WK = 0, WK0 = -1, dirty = true;
  const CLOCK = D.clock || [];
  const mkImg = src => { const im = new Image(); im.decoding = 'async'; im.src = src; im._ok = false; im.onload = () => { im._ok = true; dirty = true; }; return im; };
  const imgs = F.k.map(k => mkImg(mob && k.s ? k.s : k.d));
  const ready = new Promise(res => { const f = imgs[0]; if (!f) return res(); if (f.complete && f.naturalWidth) return res(); f.addEventListener('load', res); f.addEventListener('error', res); setTimeout(res, 5000); });
  const vids = F.c.map(c => c ? ({ src: mob ? c.m : c.mp4, a: c.a || 0, b: c.b == null ? 1 : c.b, wipe: !!c.wipe, j: c.j || .5, el: null, ok: false }) : ({ src: null, a: 0, b: 1, wipe: false, j: .5, el: null, ok: false }));
  function loadClip(i) {
    const v = vids[i]; if (!v || v.el || !v.src) return;
    const el = v.el = document.createElement('video');
    el.muted = true; el.playsInline = true; el.preload = 'auto'; el.setAttribute('muted', ''); el.setAttribute('playsinline', '');
    el.addEventListener('loadeddata', () => { v.ok = true; dirty = true; });
    el.addEventListener('seeked', () => { dirty = true; });
    el.addEventListener('error', () => { v.ok = false; });
    el.src = v.src; el.load();
  }
  let dpr = 1, ps = 0, vis = true, last = performance.now(), TS = 0, lastLife = 0, LAST = null;
  function size() { dpr = Math.min(devicePixelRatio || 1, mob ? 1.5 : 1.3); cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr); dirty = true; }
  addEventListener('resize', size); size();
  let MX = 0, MY = 0, mxs = 0, mys = 0;
  if (!mob && !RM) addEventListener('pointermove', e => { MX = e.clientX / innerWidth - .5; MY = e.clientY / innerHeight - .5; }, { passive: true });
  function place(sw, sh, sc, fx, fy) {
    const cw = cv.width, ch = cv.height;
    if (mob) { const r0 = Math.max(cw / sw, ch * .62 / sh) * 1.02, r = r0 * sc, dw = sw * r, dh = sh * r; return { x: cw / 2 - fx * dw, y: ch * .31 - fy * dh, dw, dh }; }
    const r0 = Math.max(cw / sw, ch / sh), x0 = (cw - sw * r0) / 2, y0 = (ch - sh * r0) * .5;
    const ax = x0 + fx * sw * r0, ay = y0 + fy * sh * r0, r = r0 * sc;
    return { x: ax - fx * sw * r - mxs * cw * .012, y: ay - fy * sh * r - mys * ch * .01, dw: sw * r, dh: sh * r };
  }
  function shot(src, sw, sh, sc, fx, fy, alpha) {
    if (!sw || !sh || alpha <= 0) return;
    const P = place(sw, sh, sc, fx, fy);
    ctx.globalAlpha = alpha; ctx.drawImage(src, P.x, P.y, P.dw, P.dh); ctx.globalAlpha = 1;
    if (alpha >= .5 || !LAST) LAST = P;
  }
  function still(i, sc, a, fx, fy) { const im = imgs[i]; if (im && im._ok) shot(im, im.naturalWidth, im.naturalHeight, sc, fx, fy, a); }
  function seg(p) {
    let u = clamp(p) * UNITS;
    for (let i = 0; i < NK; i++) {
      if (u <= HOLD) return { i, t: 0, hold: true, h: u / HOLD };
      u -= HOLD;
      if (i < NK - 1) { if (u <= 1) return { i, t: u, hold: false }; u -= 1; }
    }
    return { i: NK - 1, tail: clamp(u / TAIL), hold: true, h: 1 };
  }
  // ---------- живой слой ----------
  function glow(px, py, R, col, amt) {
    if (!LAST || amt <= .02) return; const { x, y, dw } = LAST, cx = x + px * dw, cy = y + py * LAST.dh, rr = R * dw;
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr); g.addColorStop(0, col.replace('A', amt.toFixed(3))); g.addColorStop(1, col.replace('A', '0'));
    ctx.fillStyle = g; ctx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2); ctx.restore();
  }
  const MOTES = Array.from({ length: mob ? 26 : 54 }, (_, i) => ({ x: (i * .618) % 1, y: (i * .377) % 1, s: .4 + ((i * 29) % 7) / 7, o: ((i * 53) % 11) / 11 }));
  function dust(x0, x1, y0, y1, amt, tilt = .25) {   // пылинки в луче окна: медленно плывут вниз-вбок, мерцают
    if (!LAST || amt <= .02) return; const { x, y, dw, dh } = LAST;
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    for (const m of MOTES) {
      const u = (m.y + TS * .012 * m.s) % 1, px = x + dw * (lerp(x0, x1, m.x) + u * tilt * .1 + Math.sin(TS * .5 + m.o * 6) * .004), py = y + dh * lerp(y0, y1, u);
      const a = amt * .5 * Math.sin(Math.PI * u) * (.5 + .5 * Math.sin(TS * 1.7 + m.o * 9)), r = (1 + m.s * 1.6) * dpr;
      ctx.fillStyle = `rgba(255,248,235,${a.toFixed(3)})`; ctx.beginPath(); ctx.arc(px, py, r, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }
  function beam(x0, x1, x2, x3, amt, col = '255,246,226') {   // мягкий наклонный луч из окна
    if (!LAST || amt <= .02) return; const { x, y, dw, dh } = LAST;
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    const g = ctx.createLinearGradient(x + dw * x0, y, x + dw * x3, y + dh);
    g.addColorStop(0, `rgba(${col},${(amt * .16).toFixed(3)})`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + dw * x0, y); ctx.lineTo(x + dw * x1, y); ctx.lineTo(x + dw * x3, y + dh); ctx.lineTo(x + dw * x2, y + dh); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function ring(px, py, R, amt) {   // кольцевая лампа: тёплый ореол + тонкое кольцо дышит
    if (!LAST || amt <= .02) return; glow(px, py, R * 3.2, 'rgba(255,236,206,A)', amt * (.22 + .04 * Math.sin(TS * 1.3)));
    const { x, y, dw, dh } = LAST; ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.strokeStyle = `rgba(255,250,240,${(amt * .3).toFixed(3)})`; ctx.lineWidth = 3 * dpr;
    ctx.beginPath(); ctx.ellipse(x + px * dw, y + py * dh, R * dw, R * dw * 1.05, 0, 0, 6.283); ctx.stroke(); ctx.restore();
  }
  function sparkle(px, py, amt, ph) {   // блик на стали пинцета / камне
    if (!LAST || amt <= .02) return; const { x, y, dw, dh } = LAST, k = Math.max(0, Math.sin(TS * .9 + ph)) ** 8;
    if (k < .02) return; const cx = x + px * dw, cy = y + py * dh, r = dw * .018 * k;
    ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.strokeStyle = `rgba(255,255,255,${(amt * .8 * k).toFixed(3)})`; ctx.lineWidth = 1.2 * dpr;
    ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke(); ctx.restore();
    glow(px, py, .02, 'rgba(255,255,255,A)', amt * .5 * k);
  }
  function life(i, j, mix) {
    if (!LAST || RM) return;
    const fa = k => (i === j ? (i === k ? 1 : 0) : mix < .5 ? (k === i ? 1 - ss(mix * 2) : 0) : (k === j ? ss(mix * 2 - 1) : 0));
    beam(.2, .38, .3, .62, fa(0) * 1.1, '205,220,240'); dust(.2, .5, .1, .9, fa(0)); ring(.425, .31, .03, fa(0) * .7);
    beam(.0, .2, .2, .55, fa(1)); dust(.05, .5, .05, .7, fa(1) * .8); ring(.72, .1, .028, fa(1) * .6);
    sparkle(.62, .5, fa(2), 0); dust(.1, .7, 0, .6, fa(2) * .6); glow(.55, .62, .25, 'rgba(255,248,235,A)', fa(2) * .1);
    glow(.36, .66, .1, `rgba(${JAD},A)`, fa(3) * (.2 + .06 * Math.sin(TS * 1.4))); sparkle(.86, .55, fa(3), 1.7); dust(.1, .8, 0, .5, fa(3) * .6);
    glow(.08, .3, .3, 'rgba(255,226,190,A)', fa(4) * .14); ring(.44, .17, .03, fa(4) * .55); dust(.0, .4, .05, .8, fa(4) * .7);
    beam(.05, .3, .35, .75, fa(5) * 1.4, '255,214,160'); dust(.05, .55, .1, .9, fa(5) * 1.2); glow(.24, .58, .18, 'rgba(255,196,130,A)', fa(5) * .14);
    ring(.6, .285, .027, fa(6) * 1.3); glow(.6, .29, .5, 'rgba(255,220,180,A)', fa(6) * .12);
  }
  // ---------- шторка «Pinceta» в канвасе ----------
  let ZI = 0;
  function blade(side, u, cw, ch) {   // клинок пинцета: длинный клин стали, входит с края под углом
    const L = cw * .64, H = Math.max(ch * .17, 80 * dpr), ang = (1 - u) * .26 * (side < 0 ? -1 : 1);
    ctx.save(); ctx.translate(side < 0 ? lerp(-L, 0, u) : lerp(cw + L, cw, u), ch / 2); ctx.rotate(ang);
    const gr = ctx.createLinearGradient(0, -H / 2, 0, H / 2); gr.addColorStop(0, '#e7ebee'); gr.addColorStop(.38, '#a3abb2'); gr.addColorStop(.62, '#6d757c'); gr.addColorStop(1, '#c9ced2');
    ctx.fillStyle = gr; ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 40 * dpr; ctx.shadowOffsetY = 14 * dpr;
    ctx.beginPath(); const s = side < 0 ? 1 : -1;
    ctx.moveTo(0, -H / 2); ctx.lineTo(s * L, -H * .04); ctx.lineTo(s * L, H * .04); ctx.lineTo(0, H / 2); ctx.closePath(); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1 * dpr; ctx.beginPath(); ctx.moveTo(0, -H * .3); ctx.lineTo(s * L * .98, -H * .02); ctx.stroke();
    ctx.restore();
  }
  function pinceta(t, j) {
    const cw = cv.width, ch = cv.height;
    const inn = ss((t - (j - .16)) / .14), out = ss((t - (j + .02)) / .14);
    if (inn <= 0 || out >= 1) return;
    WK = inn * (1 - out);
    const u = out > 0 ? 1 - out : inn, fill = ss((u - .55) / .45);
    if (fill > 0) { ctx.save(); ctx.globalAlpha = fill; ctx.fillStyle = TUSZ; ctx.fillRect(0, 0, cw, ch); ctx.restore(); }
    blade(-1, u, cw, ch); blade(1, u, cw, ch);
    const lit = ss((inn - .85) / .15) * (1 - ss(out / .35));
    if (lit > 0) {
      const cs = getComputedStyle(document.documentElement), FM = cs.getPropertyValue('--f-m').trim() || 'monospace';
      const cx = cw / 2, cy = ch / 2, R = Math.min(cw * .05, ch * .09), f1 = Math.round(Math.max(11 * dpr, Math.min(cw * .01, ch * .018)));
      ctx.save(); ctx.globalAlpha = lit; ctx.translate(cx, cy - R * .2); ctx.strokeStyle = `rgb(${JAD})`; ctx.lineWidth = 1.6 * dpr; ctx.lineCap = 'round';
      const n = Math.min(7, ZI + 2), open = ss((inn - .85) / .15);
      for (let k = 0; k < n; k++) { const a = (-32 + (n > 1 ? k * 64 / (n - 1) : 32)) * Math.PI / 180 * open; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(Math.sin(a) * R * .5, -R * .6, Math.sin(a) * R * 1.15 + R * .08, -Math.cos(a) * R * 1.3); ctx.stroke(); }
      ctx.restore(); ctx.save(); ctx.globalAlpha = lit; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `${f1}px ${FM}`; ctx.fillStyle = '#A3ABB2'; ctx.fillText(`${D.wach || 'WACHLARZ'} ${String(ZI + 1).padStart(2, '0')} → ${String(ZI + 2).padStart(2, '0')}`, cx, cy + R * .5);
      ctx.fillStyle = `rgb(${JED})`; ctx.font = `${Math.round(R * .55)}px ${FM}`; ctx.fillText((CLOCK[ZI] || '') + ' → ' + (CLOCK[ZI + 1] || ''), cx, cy + R * 1.1);
      ctx.restore();
    }
  }
  const GRAIN = (() => { try { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), d = x.createImageData(128, 128);
    for (let k = 0; k < d.data.length; k += 4) { const v = Math.random() * 255 | 0; d.data[k] = d.data[k + 1] = d.data[k + 2] = v; d.data[k + 3] = 255; } x.putImageData(d, 0, 0); return ctx.createPattern(c, 'repeat'); } catch (e) { return null; } })();
  function bg() { ctx.fillStyle = NOC; ctx.fillRect(0, 0, cv.width, cv.height); }
  function edgesMob() { if (!LAST) return; const { y, dh } = LAST, e = 120 * dpr;
    const g = ctx.createLinearGradient(0, y + dh - e, 0, y + dh); g.addColorStop(0, 'rgba(20,27,30,0)'); g.addColorStop(1, 'rgba(20,27,30,1)'); ctx.fillStyle = g; ctx.fillRect(0, y + dh - e, cv.width, e + 2);
    ctx.fillStyle = NOC; ctx.fillRect(0, y + dh, cv.width, cv.height); }
  const PUSH = .06;
  function draw(p) {
    const s = seg(p); bg(); WK = 0; let ZT = -1, ZJ = .5;
    if (s.hold) {
      const [fx, fy] = ANCH[s.i];
      if (s.tail != null) { const z = RM ? 0 : ss(s.tail); still(NK - 1, ZOOM[NK - 1] + PUSH + z * .08, 1, fx, fy); life(NK - 1, NK - 1, 0); }
      else { still(s.i, ZOOM[s.i] + (RM ? 0 : PUSH * ss(s.h)), 1, fx, fy); life(s.i, s.i, 0); }
    } else {
      loadClip(s.i); loadClip(s.i + 1);
      const v = vids[s.i], t = s.t, i = s.i;
      const fx = lerp(ANCH[i][0], ANCH[i + 1][0], ss(t)), fy = lerp(ANCH[i][1], ANCH[i + 1][1], ss(t));
      const sc = lerp(ZOOM[i], ZOOM[i + 1], ss(t)) + (RM ? 0 : PUSH * (1 - Math.sin(Math.PI * t) * .4) + .04 * ss(t));
      if (v && v.ok && v.el && v.el.duration) {
        const A = v.a, B = v.b, u = clamp((t - A) / Math.max(.001, B - A));
        const target = u * (v.el.duration - .05);
        if (!v.el.seeking && Math.abs(v.el.currentTime - target) > 1 / 60) { try { v.el.currentTime = target; } catch (e) {} }
        shot(v.el, v.el.videoWidth, v.el.videoHeight, sc, fx, fy, 1);
        const a0 = 1 - ss(t / .1), a1 = ss((t - .9) / .1);
        if (a0 > 0) still(i, sc, a0, fx, fy);
        if (a1 > 0) still(i + 1, sc, a1, fx, fy);
      } else { still(i, sc, 1, fx, fy); const a = ss((t - .42) / .16); if (a > 0) still(i + 1, sc, a, fx, fy); }
      life(i, i + 1, t);
      if (v && v.wipe && !RM) { ZT = t; ZJ = v.j; ZI = i; }
    }
    { const a = s.i, b = s.hold ? s.i : s.i + 1, m = s.hold ? 0 : ss(s.t);
      const tint = (k, w) => { if (w <= .01) return; const [c, mode, amt] = GRADE[k]; ctx.save(); ctx.globalCompositeOperation = mode; ctx.fillStyle = c.replace('A', (amt * w).toFixed(3)); ctx.fillRect(0, 0, cv.width, cv.height); ctx.restore(); };
      tint(a, 1 - m); if (b !== a) tint(b, m); }
    { const cw = cv.width, ch = cv.height, vg = ctx.createRadialGradient(cw * .5, ch * .48, Math.min(cw, ch) * .35, cw * .5, ch * .5, Math.max(cw, ch) * .78);
      vg.addColorStop(0, 'rgba(20,27,30,0)'); vg.addColorStop(1, 'rgba(20,27,30,.42)'); ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = vg; ctx.fillRect(0, 0, cw, ch);
      if (GRAIN && !RM) { ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .05; ctx.fillStyle = GRAIN; const o = (TS * 997 | 0) % 128; ctx.translate(-o, -(o * 1.7 | 0) % 128); ctx.fillRect(0, 0, cw + 256, ch + 256); }
      ctx.restore(); }
    if (mob) edgesMob();
    if (ZT >= 0) pinceta(ZT, ZJ);
    if (Math.abs(WK - WK0) > .01) { if (veil) veil.style.setProperty('--wk', (1 - WK).toFixed(2)); sec.classList.toggle('wiping', WK > .35); WK0 = WK; }
    if (poster && LAST && !poster._gone) { poster._gone = 1; poster.style.opacity = 0; }
    return s;
  }
  const VPOS = [['22%', '72%'], ['78%', '30%'], ['22%', '42%'], ['24%', '30%'], ['22%', '30%'], ['78%', '74%'], ['50%', '50%']];
  let cur = -1;
  function chapter(i) {
    if (i === cur) return;
    const jump = cur < 0 || Math.abs(i - cur) > 1;
    caps.forEach((c, k) => { if (k !== i && c.classList.contains('is-on')) { c.classList.remove('is-on'); } c.classList.toggle('no-tr', jump); });
    const next = caps[i]; if (next) { next.classList.add('is-on'); if (cur >= 0 && D.cIn) D.cIn(next.querySelector('.cap-h')); }
    if (jump) requestAnimationFrame(() => requestAnimationFrame(() => caps.forEach(c => c.classList.remove('no-tr'))));
    if (chn) chn.textContent = String(i + 1).padStart(2, '0');
    sec.style.setProperty('--veil', i === 0 ? 1.15 : i === 6 ? .9 : .75); sec.style.setProperty('--vx', VPOS[i][0]); sec.style.setProperty('--vy', VPOS[i][1]);
    marks.forEach((e, k) => { e.classList.toggle('on', k <= i); e.classList.toggle('cur', k === i); });
    if (clock && CLOCK[i]) { if (jump || !window.gsap || RM) clock.textContent = CLOCK[i]; else { const tx = CLOCK[i]; gsap.killTweensOf(clock); gsap.to(clock, { duration: .6, scrambleText: { text: tx, chars: '0123456789', speed: .6 } }); } }
    D.onChapter && D.onChapter(i);
    cur = i;
  }
  const chIdx = s => s.tail != null ? NK - 1 : s.hold ? s.i : (s.t >= .5 ? s.i + 1 : s.i);
  function hud(p, s) { chapter(chIdx(s)); if (hint) hint.style.opacity = p > .015 ? 0 : 1; }
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis) loadClip(0); }, { rootMargin: '100% 0px' }).observe(sec);
  function progress() { const r = sec.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); }
  const QP = new URLSearchParams(location.search), FP = QP.get('fp');
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.max(0, Math.min(.1, (now - last) / 1000)); last = now;
    if (!vis || document.hidden) return;
    const p = FP != null ? +FP : progress();
    const k = RM ? 1 : 1 - Math.exp(-9 * dt), np = ps + (p - ps) * k;
    TS = now / 1000; mxs += (MX - mxs) * .06; mys += (MY - mys) * .06;
    const moving = Math.abs(np - ps) > 1e-5 || dirty;
    if (moving || (!RM && now - lastLife > 33)) { lastLife = now; ps = Math.abs(p - np) < 1e-4 ? p : np; const s = draw(ps); hud(ps, s); dirty = false; }
  }
  requestAnimationFrame(loop);
  return { ready, get p() { return ps; } };
}
