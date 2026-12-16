// 3D «Stolik stylistki» — рабочий столик стилистки ресниц, 7 частей, процедурно (three.js r170, без внешних моделей/текстур).
// 01 Paletka (Extrude + InstancedMesh ресниц-Tube с C-изгибом на светлых лентах) · 02 Pęseta (2 Extrude-плеча, сталь) · 03 Kamień jadeitowy (Lathe, transmission+sheen)
// 04 Kropla kleju (сфера, transmission 1, ior 1.45) · 05 Wachlarz 5D (5 сужающихся Tube из одной точки) · 06 Płatek żelowy (полумесяц Extrude) · 07 Szczoteczka (спуля: InstancedMesh щетинок по спирали).
// Поза — чистая функция от progress p (?p=0.5 = всегда тот же кадр): 0–.1 hero · .1–.22 пинцет снимает веер с палетки · .22–.34 касается капли на камне ·
// .34–.48 разлёт 7 частей + выноски · .48–.8 тур CZĘŚĆ 0X/07 (часть светится) · .8–.9 сборка · .9–1 щелчок пинцета + волна Jadeit. PostFX: bloom + grade (виньетка, зерно).
// Mobile: меньше инстансов, без postFX, DPR ≤ 1.5, выноски скрыты. initIdle(canvas, 'fan'|'spool'|'tweezers') — одна часть крупно для внутренних страниц (drag).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const s5 = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const seg = (p, a, b) => s5((p - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const JADE = new THREE.Color('#5DBF9F'), NOC = new THREE.Color('#141B1E');
const MOB = matchMedia('(max-width: 760px)').matches, RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------- геометрия ----------------
function lashGeo(L = .3, r = .007, curl = .32, tub = 10) {   // ресница: база в 0, вверх по +y, C-изгиб к +z, сужается к кончику
  const c = new THREE.QuadraticBezierCurve3(V(0, 0, 0), V(0, L * .62, 0), V(0, L * .96, L * curl));
  const g = new THREE.TubeGeometry(c, tub, r, 5, false), pos = g.attributes.position, R = 6;
  for (let i = 0; i <= tub; i++) { const P = c.getPointAt(i / tub), k = 1 - .86 * (i / tub);
    for (let j = 0; j < R; j++) { const n = i * R + j; if (n >= pos.count) break; pos.setXYZ(n, P.x + (pos.getX(n) - P.x) * k, P.y + (pos.getY(n) - P.y) * k, P.z + (pos.getZ(n) - P.z) * k); } }
  g.computeVertexNormals(); return g;
}
function rrect(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
const M = {
  lash: () => new THREE.MeshPhysicalMaterial({ color: '#0b0b0d', roughness: .32, clearcoat: .8, clearcoatRoughness: .25, sheen: .6, sheenColor: new THREE.Color('#5a6b70') }),
  steel: () => new THREE.MeshPhysicalMaterial({ color: '#cfd4d8', metalness: 1, roughness: .2, clearcoat: .4 }),
};
function halo(size = 1.6, col = '#9fd9c4', op = .18) {   // мягкий световой диск за частью (видимость тёмных ресниц на фоне Noc)
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.set(size, size, 1); s.userData.op = op; return s;
}
function makePalette(q) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(rrect(2, .92, .07), { depth: .05, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2 }),
    new THREE.MeshPhysicalMaterial({ color: '#111214', roughness: .3, clearcoat: .7 }));
  body.rotation.x = -Math.PI / 2; body.position.y = .0; g.add(body);
  const rows = q ? 5 : 4, per = q ? 40 : 24, W = 1.74, D = .78;
  const tape = new THREE.InstancedMesh(new THREE.BoxGeometry(W + .06, .006, .07), new THREE.MeshStandardMaterial({ color: '#cfccc4', roughness: .85 }), rows);
  const lash = new THREE.InstancedMesh(lashGeo(.19, .007, .32, 8), M.lash(), rows * per);
  const m = new THREE.Matrix4(), qn = new THREE.Quaternion(), e = new THREE.Euler(), s = V(1, 1, 1);
  let n = 0;
  for (let r = 0; r < rows; r++) {
    const z = -D / 2 + (r + .5) * D / rows;
    m.compose(V(0, .068, z + .03), qn.identity(), s); tape.setMatrixAt(r, m);
    for (let k = 0; k < per; k++) {
      const x = -W / 2 + (k + .5) * W / per, len = .85 + .3 * (r / rows);
      e.set(-Math.PI / 2 + .12, 0, 0); qn.setFromEuler(e); m.compose(V(x, .074, z + .07), qn, V(1, len, 1)); lash.setMatrixAt(n++, m);
    }
  }
  tape.castShadow = lash.castShadow = true; g.add(tape, lash); g.userData.tipLift = .1;
  return g;
}
function makeTweezers() {   // группа с осью в заднем конце (x=0), кончики в (-1.55, 0, 0); g.userData.arms для раскрытия
  const g = new THREE.Group(), arms = [];
  const sh = new THREE.Shape(); sh.moveTo(0, -.05); sh.lineTo(-1.2, -.032); sh.quadraticCurveTo(-1.5, -.02, -1.56, -.004); sh.lineTo(-1.56, .004); sh.quadraticCurveTo(-1.5, .02, -1.2, .032); sh.lineTo(0, .05); sh.lineTo(0, -.05);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: .022, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 2, curveSegments: 10 });
  geo.translate(0, 0, -.011);
  const mat = M.steel();
  for (const s of [-1, 1]) { const p = new THREE.Group(), a = new THREE.Mesh(geo, mat); a.rotation.x = Math.PI / 2; a.position.y = 0; a.castShadow = true; p.add(a); p.userData.s = s; g.add(p); arms.push(p); }
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .05, 20), mat); grip.position.set(-.02, 0, 0); g.add(grip);
  g.userData.arms = arms; g.userData.tip = V(-1.56, 0, 0); return g;
}
function setTweezersOpen(g, o) { for (const a of g.userData.arms) a.rotation.y = a.userData.s * (.012 + o * .05); }
function makeStone() {
  const pts = [V(0, 0, 0), V(.42, .005, 0), V(.53, .04, 0), V(.56, .09, 0), V(.52, .15, 0), V(.38, .185, 0), V(0, .195, 0)].map(v => new THREE.Vector2(v.x, v.y));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), new THREE.MeshPhysicalMaterial({ color: '#2f8f6d', roughness: .18, transmission: .32, thickness: .6, ior: 1.6, sheen: .8, sheenColor: new THREE.Color('#a8f0d4'), clearcoat: 1, clearcoatRoughness: .1, attenuationColor: new THREE.Color('#1d6a54'), attenuationDistance: .8 }));
  m.castShadow = true; m.receiveShadow = true; const g = new THREE.Group(); g.add(m); return g;
}
function makeDrop() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(.075, 32, 18), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0, transmission: 1, thickness: .15, ior: 1.45, clearcoat: 1 }));
  m.scale.y = .62; const g = new THREE.Group(); g.add(m); g.userData.m = m; return g;
}
function makeFan(L = .46, r = .009) {
  const g = new THREE.Group(), lashes = [], geo = lashGeo(L, r, .3, 24), mat = M.lash();
  for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(geo, mat); l.castShadow = true; g.add(l); lashes.push(l); }
  const dot = new THREE.Mesh(new THREE.SphereGeometry(.018, 12, 8), new THREE.MeshPhysicalMaterial({ color: '#202426', roughness: .1, transmission: .5, clearcoat: 1 })); g.add(dot);
  g.userData.lashes = lashes; return g;
}
function setFanSpread(g, s) { g.userData.lashes.forEach((l, i) => { const a = (i - 2) / 2; l.rotation.set(0, a * .25 * s, a * .55 * s); }); }
function makePad() {
  const s = new THREE.Shape(); s.absellipse(0, 0, .5, .2, Math.PI, 2 * Math.PI, false); s.absellipse(0, 0, .5, .07, 0, Math.PI, true);
  const geo = new THREE.ExtrudeGeometry(s, { depth: .02, bevelEnabled: true, bevelSize: .01, bevelThickness: .008, bevelSegments: 3, curveSegments: 32 });
  const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: '#eef4f4', roughness: .35, transmission: .45, thickness: .2, clearcoat: .6, sheen: .4, sheenColor: new THREE.Color('#ffffff') }));
  m.rotation.x = -Math.PI / 2; m.castShadow = true; const g = new THREE.Group(); g.add(m); return g;
}
function makeSpool(q) {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(.028, .034, .95, 20), new THREE.MeshPhysicalMaterial({ color: '#1f2a2c', roughness: .35, clearcoat: .8 }));
  handle.position.y = -.475; g.add(handle);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.03, .006, 8, 24), M.steel()); ring.rotation.x = Math.PI / 2; g.add(ring);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .36, 8), M.steel()); core.position.y = .18; g.add(core);
  const N = q ? 150 : 70, br = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0035, .0035, .1, 4), new THREE.MeshStandardMaterial({ color: '#141416', roughness: .5 }), N);
  const m = new THREE.Matrix4(), qq = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < N; i++) { const t = i / N, a = t * Math.PI * 2 * 12, y = .03 + t * .32, len = .7 + .3 * Math.sin(t * Math.PI);
    e.set(0, -a, Math.PI / 2); qq.setFromEuler(e); m.compose(V(Math.cos(a) * .045 * len, y, Math.sin(a) * .045 * len), qq, V(1, len, 1)); br.setMatrixAt(i, m); }
  br.castShadow = true; g.add(br); handle.castShadow = true; return g;
}

// ---------------- полная сцена (главная) ----------------
export function initStolik(sec, D = {}) {
  const cv = sec.querySelector('.st-cv');
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: !MOB, powerPreference: 'high-performance' });
  R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .9;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const S = new THREE.Scene(); S.background = NOC.clone(); S.fog = new THREE.FogExp2(NOC, .055);
  const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .55;
  const C = new THREE.PerspectiveCamera(35, 1, .05, 80);
  const key = new THREE.SpotLight('#fff3e2', 26, 18, .55, .7, 1.6); key.position.set(-3.2, 6.5, 3.4); key.castShadow = true; key.shadow.mapSize.set(MOB ? 512 : 1024, MOB ? 512 : 1024); key.shadow.bias = -.0004; key.shadow.radius = 4; S.add(key, key.target);
  const rim = new THREE.DirectionalLight('#8fe3c6', .9); rim.position.set(4, 3, -4); S.add(rim);
  S.add(new THREE.HemisphereLight('#c8d6da', '#0b0d0e', .35));
  // поднос-столик
  const tray = new THREE.Mesh(new THREE.ExtrudeGeometry(rrect(5.8, 3.5, .18), { depth: .08, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 3 }), new THREE.MeshPhysicalMaterial({ color: '#273134', roughness: .5, clearcoat: .3 }));
  tray.rotation.x = -Math.PI / 2; tray.position.y = -.11; tray.receiveShadow = true; S.add(tray);
  const floorGlow = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.MeshBasicMaterial({ color: '#1b2629', transparent: true, opacity: .6, depthWrite: false })); floorGlow.rotation.x = -Math.PI / 2; floorGlow.position.y = -.2; S.add(floorGlow);
  // волна Jadeit (финал)
  const wave = new THREE.Mesh(new THREE.RingGeometry(.96, 1, 96), new THREE.MeshBasicMaterial({ color: JADE, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); wave.rotation.x = -Math.PI / 2; wave.position.y = .01; S.add(wave);
  const Q = !MOB;
  const parts = [makePalette(Q), makeTweezers(), makeStone(), makeDrop(), makeFan(), makePad(), makeSpool(Q)];
  const root = new THREE.Group(); S.add(root); parts.forEach(p => root.add(p));
  const halos = parts.map((p, i) => { const h = halo(i === 0 ? 2.4 : i === 1 ? 2.2 : 1.3, i === 4 || i === 6 ? '#bfe8da' : '#9fd9c4', 0); S.add(h); return h; });
  const mats = parts.map(p => { const a = []; p.traverse(o => { if (o.isMesh && o.material && o.material.emissive) { o.material = o.material.clone(); a.push(o.material); } }); return a; });
  // ---- позы ----
  const E = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
  const REST = [
    { p: V(-1.25, 0, -.35), q: E(0, .08, 0) }, { p: V(1.55, .045, .75), q: E(0, -.32, 0) }, { p: V(1.3, 0, -.55), q: E(0, 0, 0) },
    { p: V(1.3, .21, -.55), q: E(0, 0, 0) }, { p: V(-.95, .09, -.05), q: E(-Math.PI / 2 + .1, 0, 0) }, { p: V(-.15, .02, 1.05), q: E(0, -.2, 0) },
    { p: V(-1.55, .04, 1.05), q: E(0, -.5, Math.PI / 2) }];
  const XY = [3.1, 2.55, 2.0, 1.48, .98, .48, -.02], XX = MOB ? [0, 0, 0, 0, 0, 0, 0] : [.95, 1.35, .9, 1.4, .95, 1.35, .9];
  const EXPL = XY.map((y, i) => ({ p: MOB ? V(i === 0 ? 0 : (i % 2 ? .35 : -.35), 1.05 + (3 - i) * .52, 0) : V(XX[i], y, 0),
    q: [E(.95, -.25, 0), E(.4, .5, .25), E(.75, 0, 0), E(.3, 0, 0), E(.15, .2, 0), E(1.1, 0, 0), E(.35, .3, -.9)][i] }));
  const fanOnTip = E(0, 0, .55);
  const tmpQ = new THREE.Quaternion(), tmpV = V(0, 0, 0);
  function tipPose(tip, rz, ry = -.32) {   // где поставить группу пинцета, чтобы кончик оказался в tip
    const q = E(0, ry, rz), off = parts[1].userData.tip.clone().applyQuaternion(q); return { p: tip.clone().sub(off), q };
  }
  const FAN_TOP = V(-.95, .2, -.05), DROP_TOP = V(1.3, .27, -.55);
  function basePose(i, p) {   // поза до разлёта (0..0.34)
    const r = REST[i];
    if (i === 1) {
      const A = { p: r.p, q: r.q }, B = tipPose(FAN_TOP.clone().add(V(0, .32, 0)), .38), Cc = tipPose(FAN_TOP, .42), Dd = tipPose(DROP_TOP.clone().add(V(0, .3, 0)), .38), Ee = tipPose(DROP_TOP.clone().add(V(0, .02, 0)), .42);
      const k = [[.1, .17, A, B], [.17, .21, B, Cc], [.21, .28, Cc, Dd], [.28, .315, Dd, Ee], [.315, .34, Ee, Dd]];
      let cur = A; for (const [a, b, X, Y] of k) { if (p >= a) { const t = seg(p, a, b); cur = { p: X.p.clone().lerp(Y.p, t), q: X.q.clone().slerp(Y.q, t) }; } }
      return cur;
    }
    if (i === 4) {
      if (p < .195) return { p: r.p, q: r.q };
      const tw = basePose(1, p), tip = parts[1].userData.tip.clone().applyQuaternion(tw.q).add(tw.p), att = { p: tip, q: tw.q.clone().multiply(fanOnTip) };
      const t = seg(p, .195, .215); return { p: r.p.clone().lerp(att.p, t), q: r.q.clone().slerp(att.q, t) };
    }
    return { p: r.p, q: r.q };
  }
  const ST_N = 7, T0 = .48, T1 = .78, TL = (T1 - T0) / ST_N;
  const st = { p: 0, hover: -1, tilt: V(0, 0, 0) };
  const lift = new Float32Array(7);
  function pose(p, now) {
    const ex = seg(p, .34, .46), back = seg(p, .8, .9), hotI = p >= T0 && p < T1 ? Math.min(ST_N - 1, Math.floor((p - T0) / TL)) : -1, hl = hotI >= 0 ? (p - T0 - hotI * TL) / TL : 0;
    for (let i = 0; i < 7; i++) {
      const g = parts[i], b = basePose(i, Math.min(p, .34)), x = EXPL[i];
      let P = b.p.clone().lerp(x.p, ex), Qq = b.q.clone().slerp(x.q, ex);
      if (back > 0) { P.lerp(REST[i].p, back); Qq.slerp(REST[i].q, back); }
      let sc = 1;
      if (i === hotI) { const k = Math.sin(Math.PI * clamp(hl * 1.15)); sc = 1 + .14 * k; Qq.multiply(tmpQ.setFromEuler(new THREE.Euler(0, (hl - .5) * .9, 0))); }
      if (!FROZEN && !RM) { P.y += Math.sin(now * .9 + i * 1.3) * .012 * (1 - ex * .5) + Math.sin(now * .6 + i) * .03 * ex * (1 - back); P.y += lift[i]; }
      g.position.copy(P); g.quaternion.copy(Qq); g.scale.setScalar(sc * (MOB ? (ex > .5 && back < 1 ? (i === 0 ? .62 : .9) : 1) : 1 + (i === 4 ? .9 : i === 3 ? .6 : .3) * ex * (1 - back)));
      const em = i === hotI ? .22 * Math.sin(Math.PI * clamp(hl * 1.15)) : 0; for (const m of mats[i]) m.emissive.copy(JADE).multiplyScalar(em);
      const h = halos[i]; h.position.copy(P).add(V(root.position.x, 0, -.35)); h.material.opacity = h.userData.op = (.12 + (i === hotI ? .14 : 0)) * ex * (1 - back);
    }
    root.position.x = MOB ? 0 : 1.15 * (1 - ex * (1 - back)) * (1 - seg(p, .88, .97));
    tray.position.x = root.position.x; floorGlow.position.x = root.position.x; wave.position.x = root.position.x;
    tray.position.y = -.11 - ex * (1 - back) * 1.6; floorGlow.position.y = tray.position.y - .09;
    // пинцет: раскрытие (щелчок в финале)
    let open = 1; open = lerp(open, 0, seg(p, .18, .21)); open = lerp(open, .7, seg(p, .34, .4)); open = lerp(open, 1, back);
    const clk = clamp((p - .915) / .05); open *= 1 - Math.sin(Math.PI * clk) * (clk < 1 ? 1 : 0);
    setTweezersOpen(parts[1], open);
    setFanSpread(parts[4], lerp(lerp(.18, 1, seg(p, .14, .215)), .18, back));
    const sq = Math.sin(Math.PI * clamp((p - .29) / .05)); parts[3].userData.m.scale.set(1 + .18 * sq, .62 - .2 * sq, 1 + .18 * sq);
    const w = clamp((p - .925) / .075); wave.scale.setScalar(.3 + w * 4.2); wave.material.opacity = w > 0 && w < 1 ? .55 * (1 - w) : 0;
    return { ex, back, hotI, hl };
  }
  // ---- камера ----
  const CAM = [[0, V(0, 4.6, 6.4), V(-.1, .1, .1)], [.1, V(-.4, 3.6, 5.2), V(-.3, .2, 0)], [.2, V(-1.1, 2.7, 4.3), V(-.15, .38, -.1)], [.29, V(3.1, 2.3, 3.9), V(2.0, .42, -.5)],
    [.34, V(1.8, 2.0, 4.4), V(1, .6, -.2)], [.46, V(-.6, 1.9, 8.2), V(.45, 1.5, 0)], [.8, V(-.6, 1.9, 8.2), V(.45, 1.5, 0)], [.9, V(-.6, 4.4, 6.2), V(.2, .1, 0)], [1, V(0, 5.2, 7.4), V(0, 0, 0)]];
  const CAMM = [[0, V(0, 5.6, 8.6), V(0, -.2, .3)], [.2, V(-.5, 5.4, 8.6), V(-.2, -.6, 0)], [.29, V(1.1, 5, 8.4), V(.7, -.6, -.4)], [.46, V(0, 1.5, 11), V(0, .2, 0)], [.8, V(0, 1.5, 11), V(0, .2, 0)], [.9, V(0, 5.6, 8.6), V(0, -.3, .3)], [1, V(0, 6.2, 9.4), V(0, -.3, .3)]];
  const camP = V(0, 0, 0), camT = V(0, 0, 0);
  function camera(p, info) {
    const K = MOB ? CAMM : CAM; let k = 0; while (k < K.length - 2 && p > K[k + 1][0]) k++;
    const [a, A, At] = K[k], [b, B, Bt] = K[k + 1], t = s5((p - a) / Math.max(1e-4, b - a));
    camP.copy(A).lerp(B, t); camT.copy(At).lerp(Bt, t);
    if (info.hotI >= 0) { const hp = parts[info.hotI].getWorldPosition(tmpV), k2 = .3 * Math.sin(Math.PI * clamp(info.hl * 1.1)); camT.lerp(hp, k2 * .6); camP.y += (hp.y - camT.y) * .15 * k2; }
    const asp = C.aspect; if (!MOB && asp < 1.5) camP.multiplyScalar(1 + (1.5 - asp) * .35);
    C.position.copy(camP).add(V(st.tilt.x * .25, st.tilt.y * -.15, 0)); C.lookAt(camT);
  }
  // ---- postFX ----
  let composer = null, grade = null;
  const fxReady = (async () => {
    if (MOB || new URLSearchParams(location.search).has('nofx')) return;
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { ShaderPass }, { OutputPass }] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'), import('three/addons/postprocessing/UnrealBloomPass.js'),
      import('three/addons/postprocessing/ShaderPass.js'), import('three/addons/postprocessing/OutputPass.js')]);
    composer = new EffectComposer(R); composer.addPass(new RenderPass(S, C));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), .22, .5, .94));
    grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uV: { value: .38 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform sampler2D tDiffuse;uniform float uT,uV;varying vec2 vUv;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){vec4 c=texture2D(tDiffuse,vUv);float l=dot(c.rgb,vec3(.299,.587,.114));c.rgb=mix(c.rgb,c.rgb*vec3(.94,1.02,1.03),.5*(1.-l))+vec3(.012,.008,0.)*l;float d=distance(vUv,vec2(.56,.52));c.rgb*=1.-uV*smoothstep(.25,.85,d);c.rgb+=(h(vUv*vec2(1617.,911.)+uT)-.5)*.035;gl_FragColor=c;}' });
    composer.addPass(grade); composer.addPass(new OutputPass()); size();
  })().catch(e => { composer = null; });
  // ---- размеры, DPR ----
  let dprS = 1, W = 1, H = 1;
  function size() { W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight; const d = Math.min(devicePixelRatio || 1, MOB ? 1.5 : 1.6) * dprS;
    R.setPixelRatio(d); R.setSize(W, H, false); C.aspect = W / H; C.updateProjectionMatrix(); if (composer) { composer.setPixelRatio(d); composer.setSize(W, H); } }
  addEventListener('resize', size); size();
  // ---- курсор: наклон + подъём части под курсором ----
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(9, 9); let MX = 0, MY = 0;
  if (!MOB) cv.closest('.st-stick').addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); MX = (e.clientX - r.left) / r.width * 2 - 1; MY = (e.clientY - r.top) / r.height * 2 - 1; mouse.set(MX, -MY); }, { passive: true });
  const liftV = new Float32Array(7);
  // ---- DOM ----
  const labs = [...sec.querySelectorAll('[data-lab]')], tourEl = sec.querySelector('[data-st-tour]'), nameEl = sec.querySelector('[data-st-name]'), svcEl = sec.querySelector('[data-st-svc]');
  const stepEl = sec.querySelector('[data-st-step]'), barEl = sec.querySelector('[data-st-bar]');
  const NAMES = D.parts || [], STEPS = D.steps || [], TOUR = D.tour || 'CZĘŚĆ';
  let lastHot = -2, lastStep = -1;
  const pv = V(0, 0, 0);
  function dom(p, info) {
    sec.classList.toggle('tour', info.hotI >= 0); sec.classList.toggle('go', p > .07 && p < .48); sec.classList.toggle('end', p > .905);
    if (info.hotI !== lastHot && info.hotI >= 0) { lastHot = info.hotI; const n = NAMES[info.hotI] || [];
      if (tourEl) tourEl.textContent = `${TOUR} ${String(info.hotI + 1).padStart(2, '0')}/07`; if (nameEl) nameEl.textContent = n[0] || ''; if (svcEl) svcEl.textContent = n[2] || '';
      if (D.onTour) D.onTour(info.hotI); }
    if (info.hotI < 0) lastHot = -1;
    const step = p < .1 ? 0 : p < .22 ? 1 : p < .34 ? 2 : p < .48 ? 3 : p < .8 ? 4 : p < .9 ? 5 : 6;
    if (step !== lastStep) { lastStep = step; if (stepEl) stepEl.textContent = STEPS[step] || ''; }
    if (barEl) barEl.style.transform = `scaleX(${p.toFixed(4)})`;
    if (MOB) return;
    const show = info.ex > .7 && info.back < .3, colX = W * .73;
    labs.forEach((l, i) => {
      parts[i].getWorldPosition(pv).project(C); const sx = (pv.x * .5 + .5) * W, sy = (-pv.y * .5 + .5) * H;
      l.style.transform = `translate(${colX.toFixed(1)}px, ${sy.toFixed(1)}px)`; l.style.setProperty('--lead', Math.max(30, colX - sx - 40).toFixed(0) + 'px');
      l.classList.toggle('on', show); l.classList.toggle('hot', i === info.hotI);
    });
  }
  // ---- цикл ----
  const QP = new URLSearchParams(location.search), FP = QP.has('p') ? +QP.get('p') : null, FROZEN = FP != null;
  let vis = true, last = performance.now(), frames = 0, slow = 0, acc = 0, accN = 0, rendered = 0, resolveReady;
  const ready = new Promise(r => { resolveReady = r; setTimeout(r, 4000); });
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; }, { rootMargin: '20% 0px' }).observe(sec);
  function progress() { const r = sec.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if ((!vis || document.hidden) && rendered > 30) return;
    const target = FP != null ? FP : progress();
    st.p = RM || FROZEN ? target : st.p + (target - st.p) * (1 - Math.exp(-5 * dt));
    if (Math.abs(target - st.p) < 1e-4) st.p = target;
    st.tilt.x += (MX - st.tilt.x) * .05; st.tilt.y += (MY - st.tilt.y) * .05;
    // hover-подъём (аддитивно, пружина)
    if (!MOB && !FROZEN && frames % 3 === 0) { ray.setFromCamera(mouse, C); const hit = ray.intersectObjects(parts, true)[0]; let hi = -1; if (hit) { let o = hit.object; while (o && !parts.includes(o)) o = o.parent; hi = parts.indexOf(o); } st.hover = hi; }
    for (let i = 0; i < 7; i++) { const tgt = i === st.hover ? .08 : 0; liftV[i] += ((tgt - lift[i]) * 190 - liftV[i] * 19) * dt; lift[i] += liftV[i] * dt; }
    root.rotation.y = FROZEN ? 0 : st.tilt.x * .05; root.rotation.x = FROZEN ? 0 : st.tilt.y * .025;
    const t = FROZEN ? 0 : now / 1000, info = pose(st.p, t); camera(st.p, info); dom(st.p, info);
    if (grade) grade.uniforms.uT.value = (now * .001) % 10;
    const t0 = performance.now(); composer ? composer.render() : R.render(S, C); frames++; rendered++;
    if (rendered === 3) resolveReady();
    // адаптивный DPR
    acc += dt; accN++; if (acc > 1) { const avg = acc / accN; if (avg > .024 && dprS > .55) { dprS -= .12; size(); } else if (avg < .013 && dprS < 1) { dprS = Math.min(1, dprS + .06); size(); } acc = 0; accN = 0; }
  }
  requestAnimationFrame(frame);
  return { ready: Promise.all([ready, fxReady]), get p() { return st.p; } };
}

// ---------------- idle (внутренние страницы) ----------------
export function initIdle(cv, kind = 'fan') {
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const S = new THREE.Scene(); const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .7;
  const C = new THREE.PerspectiveCamera(30, 1, .05, 40);
  const key = new THREE.SpotLight('#fff3e2', 40, 14, .6, .7, 1.6); key.position.set(-2.5, 4.5, 3); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); S.add(key);
  const rim = new THREE.DirectionalLight('#8fe3c6', kind === 'fan' ? 4.5 : 2.2); rim.position.set(3, 2, -3); S.add(rim); S.add(new THREE.HemisphereLight('#dfe8ea', '#101213', .5));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.ShadowMaterial({ opacity: .28 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; S.add(ground);
  const obj = new THREE.Group(); S.add(obj);
  let part, base = new THREE.Euler(), y = .9, dist = 3.6;
  if (kind === 'fan') { part = makeFan(1.5, .0105); setFanSpread(part, 1); part.position.y = .05; base.set(0, 0, 0); y = .8; dist = 3.3;
    part.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.set('#0c0d0f'); o.material.sheen = 1; o.material.sheenColor.set('#9fd9c4'); o.material.roughness = .22; o.material.clearcoat = 1; } }); }
  else if (kind === 'spool') { part = makeSpool(true); part.scale.setScalar(1.6); part.position.y = .95; base.set(0, 0, -.5); y = .75; dist = 3.4; }
  else { part = makeTweezers(); part.scale.setScalar(1.2); part.position.set(.95, .5, 0); base.set(0, 0, .3); y = .35; dist = 3.6; const st = makeStone(); st.position.set(-.55, 0, .35); obj.add(st); const dr = makeDrop(); dr.position.set(-.55, .21, .35); obj.add(dr); }
  part.rotation.copy(base); obj.add(part);
  const h = halo(3.4, '#9fd9c4', kind === 'fan' ? .42 : .26); h.position.set(0, y, -1); S.add(h);
  part.traverse(o => { if (o.isMesh) o.castShadow = true; });
  let W = 1, H = 1; function size() { W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return; R.setPixelRatio(Math.min(devicePixelRatio || 1, MOB ? 1.5 : 1.75)); R.setSize(W, H, false); C.aspect = W / H; C.updateProjectionMatrix(); }
  addEventListener('resize', size); size();
  let rotY = 0, vY = .25, drag = false, px = 0, MX = 0, MY = 0, mx = 0, my = 0, vis = true, open = 0, t0 = performance.now();
  cv.addEventListener('pointerdown', e => { drag = true; px = e.clientX; cv.setPointerCapture(e.pointerId); open = 1; });
  cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); MX = (e.clientX - r.left) / r.width - .5; MY = (e.clientY - r.top) / r.height - .5; if (drag) { vY = (e.clientX - px) * .01; rotY += vY; px = e.clientX; } });
  addEventListener('pointerup', () => { drag = false; });
  new IntersectionObserver(([e]) => vis = e.isIntersecting).observe(cv);
  let last = performance.now();
  R.setAnimationLoop(now => {
    if (!vis || document.hidden) return; const dt = Math.min(.05, (now - last) / 1000); last = now; const t = (now - t0) / 1000;
    if (!drag) { vY += (.25 * dt - vY) * .05; rotY += RM ? 0 : vY; }
    mx += (MX - mx) * .06; my += (MY - my) * .06;
    obj.rotation.y = rotY + mx * .4; obj.rotation.x = my * .15; obj.position.y = RM ? 0 : Math.sin(t * .9) * .03;
    if (kind === 'fan') setFanSpread(part, .75 + .25 * Math.sin(t * 1.1));
    if (kind === 'tweezers') { open += ((drag ? 0 : 1) - open) * .1; setTweezersOpen(part, open); }
    C.position.set(Math.sin(.3) * dist, y + .55, Math.cos(.3) * dist); C.lookAt(0, y, 0);
    R.render(S, C);
  });
}
