/* 자동화 설계 파트 — 3D 뷰어 (실제 사진 참고 재현 모델)
   Three.js r147 + OrbitControls + RoomEnvironment + RoundedBoxGeometry.
   화면에 보일 때 한 번만 불러옵니다. */
(() => {
  const box = document.getElementById('v3d');
  if (!box) return;
  const loadEl = document.getElementById('v3dLoad');
  const hint = document.getElementById('v3dHint');
  const CDN = 'https://cdn.jsdelivr.net/npm/three@0.147.0/';

  const addScript = src => new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s);
  });

  let started = false;
  const io = new IntersectionObserver(es => {
    if (started || !es.some(e => e.isIntersecting)) return;
    started = true; io.disconnect();
    addScript(CDN + 'build/three.min.js')
      .then(() => Promise.all([
        addScript(CDN + 'examples/js/controls/OrbitControls.js'),
        addScript(CDN + 'examples/js/environments/RoomEnvironment.js'),
        addScript(CDN + 'examples/js/geometries/RoundedBoxGeometry.js')
      ]))
      .then(init)
      .catch(() => { loadEl.textContent = '3D 모델을 불러오지 못했어요. 새로고침해 주세요.'; });
  }, { rootMargin: '300px' });
  io.observe(box);

  function init() {
    const T = window.THREE;
    T.ColorManagement.legacyMode = false;

    /* ── 렌더러 ── */
    const renderer = new T.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.physicallyCorrectLights = true;
    box.prepend(renderer.domElement);

    const scene = new T.Scene();
    scene.background = new T.Color(0xeef0f3);
    const pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new T.RoomEnvironment(), 0.04).texture;

    const cam = new T.PerspectiveCamera(32, 1, 0.1, 500);
    const controls = new T.OrbitControls(cam, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 8;
    controls.maxDistance = 70;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.7;

    /* ── 조명 ── */
    scene.add(new T.HemisphereLight(0xffffff, 0xb9bfc8, 0.6));
    const sun = new T.DirectionalLight(0xffffff, 2.2);
    sun.position.set(12, 26, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
    scene.add(sun);
    const fill = new T.DirectionalLight(0xffffff, 0.6); fill.position.set(-14, 10, -10); scene.add(fill);

    /* ── 바닥 ── */
    const floor = new T.Mesh(new T.PlaneGeometry(200, 200), new T.ShadowMaterial({ opacity: 0.2 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const g1 = new T.GridHelper(140, 140, 0xd8dbe1, 0xe0e3e8); g1.position.y = 0.002; scene.add(g1);
    const g2 = new T.GridHelper(140, 28, 0xc8ccd4, 0xc8ccd4); g2.position.y = 0.004; scene.add(g2);

    /* ── 텍스처 (캔버스로 직접 생성) ── */
    const canvasTex = (w, h, draw, rep) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      const t = new T.CanvasTexture(c);
      t.encoding = T.sRGBEncoding; t.anisotropy = 8;
      if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; }
      return t;
    };
    // 민트 밴드 (니트 리브 + 가장자리 줄)
    const bandTex = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#6ec8bb'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 4) { g.fillStyle = 'rgba(40,120,110,.16)'; g.fillRect(0, y, w, 1.4); }
      for (let x = 0; x < w; x += 3) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x, 0, 1, h); }
      g.fillStyle = '#4faea1'; g.fillRect(0, 0, 7, h); g.fillRect(w - 7, 0, 7, h);
    }, true);
    // 감긴 롤 옆면 (동심원)
    const ringTex = canvasTex(256, 256, (g, w) => {
      g.fillStyle = '#74cbbf'; g.fillRect(0, 0, w, w);
      for (let r = 30; r < 128; r += 2.2) { g.strokeStyle = r % 6 < 2.2 ? 'rgba(40,120,110,.28)' : 'rgba(255,255,255,.12)'; g.lineWidth = 1; g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); }
    });
    // 브러시드 금속
    const brushTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1400; i++) { const y = Math.random() * h; g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},${Math.random() * .08})`; g.fillRect(0, y, w, 1); }
    }, true);
    brushTex.encoding = T.LinearEncoding;

    /* ── 재질 ── */
    const S = (c, o = {}) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55, metalness: 0 }, o));
    const P = (c, o = {}) => new T.MeshPhysicalMaterial(Object.assign({ color: c }, o));
    const alu = S(0xd2d6dc, { metalness: 0.55, roughness: 0.42, roughnessMap: brushTex });
    const steel = S(0xdadde1, { metalness: 0.6, roughness: 0.3, roughnessMap: brushTex });
    const chrome = S(0xeceef1, { metalness: 0.85, roughness: 0.16 });
    const nickel = S(0xcfcac0, { metalness: 0.75, roughness: 0.3 });
    const brass = S(0xd2a94e, { metalness: 0.8, roughness: 0.3 });
    const cream = P(0xece8d8, { roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.35 });
    const ivory = S(0xf1eee4, { roughness: 0.5 });
    const whiteP = S(0xf6f6f4, { roughness: 0.35 });
    const lightGray = S(0xdedfe1, { roughness: 0.45 });
    const beige = S(0xc9c5ae, { roughness: 0.6 });
    const blackGloss = P(0x0c0d0f, { roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
    const black = S(0x141516, { roughness: 0.5 });
    const rubber = S(0x1d1e20, { roughness: 0.85 });
    const red = P(0xd0182b, { roughness: 0.3, clearcoat: 0.8 });
    const pu = S(0xf4f3ee, { roughness: 0.35 });
    const glass = P(0xe8f4f6, { roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false, side: T.DoubleSide });
    const acrylicEdge = S(0xbfe3e6, { transparent: true, opacity: 0.55, roughness: 0.1 });
    const hoseM = S(0x202124, { roughness: 0.6 });
    const cableM = S(0x6b6e73, { roughness: 0.7 });
    const bandM = S(0xffffff, { map: bandTex, roughness: 0.85, side: T.DoubleSide });
    const rollSide = S(0xffffff, { map: bandTex, roughness: 0.9 });
    const rollCap = S(0xffffff, { map: ringTex, roughness: 0.9 });
    const coneM = S(0x7fcdb8, { roughness: 0.8 });
    const thread = new T.LineBasicMaterial({ color: 0x8fd6cc, transparent: true, opacity: 0.8 });

    let root = null;
    const sh = m => { m.castShadow = true; m.receiveShadow = true; return m; };
    const put = (geo, mat, x, y, z, p = root) => { const m = sh(new T.Mesh(geo, mat)); m.position.set(x, y, z); p.add(m); return m; };
    const RB = (w, h, d, r, m, x, y, z, p) => put(new T.RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001)), m, x, y, z, p);
    const BX = (w, h, d, m, x, y, z, p) => put(new T.BoxGeometry(w, h, d), m, x, y, z, p);
    const CY = (r1, r2, h, m, x, y, z, axis = 'y', p, seg = 32) => {
      const o = put(new T.CylinderGeometry(r1, r2, h, seg), m, x, y, z, p);
      if (axis === 'x') o.rotation.z = Math.PI / 2; else if (axis === 'z') o.rotation.x = Math.PI / 2;
      return o;
    };
    const tube = (pts, r, m, p = root) => sh(p.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v => new T.Vector3(...v))), 48, r, 10), m)) && p.children[p.children.length - 1]);

    /* 알루미늄 압출 프로파일 (T-슬롯 홈 4면) */
    const profShape = (() => {
      const s = 0.2, g = 0.045, d = 0.06, sp = new T.Shape();
      sp.moveTo(-s, -s);
      sp.lineTo(-g, -s); sp.lineTo(-g, -s + d); sp.lineTo(g, -s + d); sp.lineTo(g, -s);
      sp.lineTo(s, -s);
      sp.lineTo(s, -g); sp.lineTo(s - d, -g); sp.lineTo(s - d, g); sp.lineTo(s, g);
      sp.lineTo(s, s);
      sp.lineTo(g, s); sp.lineTo(g, s - d); sp.lineTo(-g, s - d); sp.lineTo(-g, s);
      sp.lineTo(-s, s);
      sp.lineTo(-s, g); sp.lineTo(-s + d, g); sp.lineTo(-s + d, -g); sp.lineTo(-s, -g);
      sp.closePath(); return sp;
    })();
    const profGeoCache = {};
    const PROF = (len, axis, x, y, z) => {
      const k = len.toFixed(3);
      const geo = profGeoCache[k] || (profGeoCache[k] = (() => { const gg = new T.ExtrudeGeometry(profShape, { depth: len, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 }); gg.translate(0, 0, -len / 2); return gg; })());
      const m = put(geo, alu, x, y, z);
      if (axis === 'x') m.rotation.y = Math.PI / 2; else if (axis === 'y') m.rotation.x = Math.PI / 2;
      return m;
    };

    /* 별 손잡이 */
    const starKnob = (x, y, z, axis, p = root) => {
      const g = new T.Group(); g.position.set(x, y, z); p.add(g);
      CY(0.11, 0.11, 0.16, rubber, 0, 0, 0, 'y', g, 16);
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; CY(0.075, 0.075, 0.16, rubber, Math.cos(a) * 0.14, 0, Math.sin(a) * 0.14, 'y', g, 12); }
      CY(0.05, 0.05, 0.18, chrome, 0, -0.16, 0, 'y', g, 12);
      if (axis === 'z') g.rotation.x = Math.PI / 2; else if (axis === '-z') g.rotation.x = -Math.PI / 2; else if (axis === 'x') g.rotation.z = -Math.PI / 2;
      return g;
    };
    /* 리브 손잡이 (장력 조절 노브) */
    const ribbedGeo = (() => {
      const g = new T.CylinderGeometry(0.2, 0.2, 0.42, 48, 1);
      const pa = g.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const x = pa.getX(i), z = pa.getZ(i), r = Math.hypot(x, z);
        if (r > 0.19) { const a = Math.atan2(z, x), k = Math.round(a / (Math.PI * 2 / 48)); const f = (k & 1) ? 0.88 : 1; pa.setX(i, x * f); pa.setZ(i, z * f); }
      }
      g.computeVertexNormals(); return g;
    })();
    const knurlGeo = (() => {
      const g = new T.CylinderGeometry(0.13, 0.13, 0.42, 40, 1); const pa = g.attributes.position;
      for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), z = pa.getZ(i), r = Math.hypot(x, z); if (r > .12) { const k = Math.round(Math.atan2(z, x) / (Math.PI * 2 / 40)); const f = (k & 1) ? .9 : 1; pa.setX(i, x * f); pa.setZ(i, z * f); } }
      g.computeVertexNormals(); return g;
    })();
    const hex = (r, h, m, x, y, z, axis, p) => CY(r, r, h, m, x, y, z, axis, p, 6);

    /* 리본 (밴드) — 폭 방향은 항상 z */
    const ribbon = (pts, w, z0) => {
      const curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], z0 + (p[2] || 0))), false, 'centripetal');
      const n = 140, pos = [], uv = [], idx = []; let L = 0, prev = null;
      for (let i = 0; i <= n; i++) {
        const p = curve.getPoint(i / n); if (prev) L += p.distanceTo(prev); prev = p;
        pos.push(p.x, p.y, p.z - w / 2, p.x, p.y, p.z + w / 2);
        uv.push(0, L / w, 1, L / w);
        if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals();
      return sh(root.add(new T.Mesh(g, bandM)) && root.children[root.children.length - 1]);
    };

    function buildBand() {
    /* ═════════ 치수 기준 ═════════ */
    const TABLE = 6.6;                  // 상판 높이
    const XL = -5.4, XR = 3.4, ZB = -3.4, ZF = 3.4;
    const BAND_Y = TABLE + 1.0;         // 재봉 높이
    const BANDS = [-0.95, 0, 0.95], BW = 0.82;

    /* ── 하부 프레임 (압출 프로파일) ── */
    [[XL, ZB], [XL, ZF], [XR, ZB], [XR, ZF]].forEach(([x, z]) => {
      PROF(TABLE - 0.55, 'y', x, (TABLE - 0.55) / 2 + 0.5, z);
      // 캐스터
      BX(0.5, 0.08, 0.5, steel, x, 0.52, z);
      BX(0.08, 0.36, 0.3, steel, x - 0.12, 0.33, z); BX(0.08, 0.36, 0.3, steel, x + 0.12, 0.33, z);
      CY(0.24, 0.24, 0.16, rubber, x, 0.24, z, 'x', root, 24);
    });
    [0.7, TABLE - 0.2].forEach(y => {
      PROF(XR - XL, 'x', (XL + XR) / 2, y, ZB); PROF(XR - XL, 'x', (XL + XR) / 2, y, ZF);
      PROF(ZF - ZB, 'z', XL, y, 0); PROF(ZF - ZB, 'z', XR, y, 0);
    });
    PROF(ZF - ZB, 'z', -1.2, TABLE - 0.2, 0);
    // 모서리 브래킷
    [[XL, ZF], [XR, ZF], [XL, ZB], [XR, ZB]].forEach(([x, z]) => { BX(0.36, 0.36, 0.06, steel, x + (x < 0 ? 0.3 : -0.3), TABLE - 0.5, z + (z > 0 ? 0.23 : -0.23)); });

    /* 검은 아크릴 패널 */
    BX(5.6, TABLE - 1.3, 0.05, blackGloss, -2.5, (TABLE + 0.9) / 2, ZF + 0.03);
    BX(0.05, TABLE - 1.3, ZF - ZB - 0.4, blackGloss, XL - 0.03, (TABLE + 0.9) / 2, 0);
    BX(XR - XL - 0.4, TABLE - 1.3, 0.05, blackGloss, (XL + XR) / 2, (TABLE + 0.9) / 2, ZB - 0.03);
    // 패널 볼트
    [[-5.1, 1.2], [-5.1, TABLE - 0.6], [0.1, 1.2], [0.1, TABLE - 0.6]].forEach(([x, y]) => CY(0.06, 0.06, 0.05, chrome, x, y, ZF + 0.07, 'z', root, 12));

    /* 실 콘 (캐비닛 안) */
    BX(3.2, 0.12, 1.6, black, -3, 0.85, 0.4);
    [-4.1, -3.0, -1.9].forEach(x => { CY(0.45, 0.45, 0.05, black, x, 0.93, 0.4, 'y', root, 32); CY(0.13, 0.33, 1.25, coneM, x, 1.58, 0.4); CY(0.03, 0.03, 0.5, chrome, x, 2.4, 0.4); });

    /* 베이지 전기함 (앞쪽) */
    RB(1.7, 5.2, 0.7, 0.04, beige, 2.45, 3.3, ZF + 0.38);
    CY(0.09, 0.09, 0.12, black, 2.0, 3.8, ZF + 0.78, 'z', root, 20);
    BX(0.05, 0.38, 0.06, black, 2.0, 3.8, ZF + 0.86);
    for (let i = 0; i < 6; i++) BX(0.9, 0.04, 0.03, black, 2.6, 1.2 + i * 0.12, ZF + 0.74);

    /* 상판 */
    RB(XR - XL + 0.3, 0.12, ZF - ZB + 0.3, 0.03, steel, (XL + XR) / 2, TABLE + 0.06, 0);

    /* ── 원단 공급부 연장 프레임 ── */
    const FY = TABLE - 1.0, FX = 10.4;
    [-2.9, 2.9].forEach(z => {
      PROF(FX - XR, 'x', (FX + XR) / 2, FY, z);
      PROF(FY - 0.5, 'y', FX - 0.2, (FY - 0.5) / 2 + 0.5, z);
      BX(0.5, 0.08, 0.5, steel, FX - 0.2, 0.52, z); CY(0.24, 0.24, 0.16, rubber, FX - 0.2, 0.24, z, 'x', root, 24);
      PROF(2.2, 'y', 8.6, FY + 1.1, z);              // 릴 지지 기둥
    });
    PROF(5.8, 'z', FX - 0.2, FY, 0);

    /* 릴 축 + 아크릴 릴 3개 */
    const RX = 8.6, RY = FY + 1.75, RR = 1.75;
    CY(0.09, 0.09, 6.6, steel, RX, RY, 0, 'z');
    starKnob(RX, RY, 3.35, 'z'); starKnob(RX, RY, -3.35, '-z');
    BANDS.forEach(z => {
      put(new T.CylinderGeometry(RR, RR, BW, 64, 1), [rollSide, rollCap, rollCap], RX, RY, z).rotation.x = Math.PI / 2;
      CY(0.36, 0.36, BW + 0.12, steel, RX, RY, z, 'z', root, 32);
      [z - 0.47, z + 0.47].forEach(dz => {
        const d = CY(2.45, 2.45, 0.04, glass, RX, RY, dz, 'z', root, 72); d.castShadow = false;
        const rim = put(new T.TorusGeometry(2.45, 0.022, 6, 96), acrylicEdge, RX, RY, dz); rim.castShadow = false;
      });
    });

    /* ── 가이드 롤러 프레임 (기울어진 알루미늄 바 + 흰 PU 휠) ── */
    const gA = new T.Vector3(XR + 0.1, BAND_Y + 0.05, 0), gB = new T.Vector3(7.3, BAND_Y - 0.75, 0);
    const gLen = gA.distanceTo(gB), gAng = Math.atan2(gB.y - gA.y, gB.x - gA.x);
    [-2.05, 2.05].forEach(z => {
      const bar = RB(gLen, 0.36, 0.12, 0.03, alu, (gA.x + gB.x) / 2, (gA.y + gB.y) / 2, z);
      bar.rotation.z = gAng;
      for (let i = 0; i < 6; i++) { const t = (i + .5) / 6; CY(0.05, 0.05, 0.03, black, gA.x + (gB.x - gA.x) * t, gA.y + (gB.y - gA.y) * t + .05, z + (z > 0 ? .07 : -.07), 'z', root, 12); }
    });
    [0.18, 0.5, 0.82].forEach(t => {
      const x = gA.x + (gB.x - gA.x) * t, y = gA.y + (gB.y - gA.y) * t + 0.12;
      CY(0.055, 0.055, 4.9, chrome, x, y, 0, 'z');
      [-1, 1].forEach(s => {
        put(new T.LatheGeometry([new T.Vector2(0.06, -0.17), new T.Vector2(0.33, -0.17), new T.Vector2(0.4, -0.1), new T.Vector2(0.4, 0.1), new T.Vector2(0.33, 0.17), new T.Vector2(0.06, 0.17)], 40), pu, x, y, s * 2.32).rotation.x = Math.PI / 2;
        starKnob(x, y + 0.42, s * 2.32, 'y');
      });
    });
    // 스테인리스 슈트
    const ch = BX(2.2, 0.03, 3.1, steel, XR + 1.0, BAND_Y - 0.35, 0); ch.rotation.z = -0.25;
    BX(0.03, 0.55, 3.1, steel, XR + 0.0, BAND_Y - 0.62, 0);

    /* 포토센서 바 */
    const sx = XR - 0.6, sy = BAND_Y + 1.1;
    RB(0.26, 0.26, 3.4, 0.02, alu, sx, sy, 0);
    const arm = RB(0.2, 1.6, 0.14, 0.02, alu, sx + 0.5, sy - 0.55, 1.75); arm.rotation.z = 0.55;
    BANDS.forEach((z, i) => {
      hex(0.2, 0.1, nickel, sx, sy + 0.18, z, 'y'); hex(0.2, 0.1, nickel, sx, sy - 0.18, z, 'y');
      CY(0.15, 0.15, 0.45, nickel, sx, sy - 0.4, z);
      CY(0.15, 0.15, 0.5, whiteP, sx, sy + 0.45, z);
      CY(0.155, 0.155, 0.12, S(0x9ad7a0, { transparent: true, opacity: .8, emissive: 0x2a7a35, emissiveIntensity: .6 }), sx, sy + 0.76, z);
      CY(0.11, 0.11, 0.12, black, sx, sy + 0.88, z);
      tube([[sx, sy + 0.95, z], [sx, sy + 1.5, z], [sx - 0.6, sy + 1.6, z * 0.6 - 0.6], [sx - 1.6, sy + 1.2, -2.6]], 0.045, cableM);
    });

    /* 스테인리스 가이드 판 (밴드 위) */
    BANDS.forEach((z, i) => { [-0.2, -2.6].forEach(x => { const pl = BX(0.7, 0.025, BW + 0.08, steel, x + (i - 1) * 0.15, BAND_Y + 0.03, z); }); });

    /* ── 재봉기 헤드 ── */
    const head = (x, zN) => {
      const g = new T.Group(); g.position.set(x, TABLE + 0.12, zN); root.add(g);
      // 베드
      RB(1.7, 0.86, 4.6, 0.08, cream, 0, 0.43, -2.2, g);
      BX(1.5, 0.02, 1.2, steel, 0, 0.87, 0.2, g);                         // 침판
      // 기둥
      RB(1.9, 3.2, 1.7, 0.18, cream, 0, 1.8, -4.0, g);
      // 암
      RB(1.6, 1.15, 4.3, 0.14, cream, 0, 3.55, -1.95, g);
      // 앞머리(면판)
      RB(1.75, 2.0, 1.2, 0.14, cream, 0, 3.0, 0.2, g);
      BX(0.02, 1.7, 0.95, ivory, 0.88, 3.0, 0.25, g);
      CY(0.13, 0.13, 0.05, chrome, 0.9, 2.55, 0.45, 'x', g, 24);
      BX(0.04, 0.62, 0.12, black, 0.9, 3.2, -0.05, g).rotation.x = 0.25;   // 실채기 슬롯
      // 바늘대 + 노루발
      CY(0.06, 0.06, 0.9, chrome, 0, 1.6, 0.45, 'y', g, 16);
      BX(0.35, 0.12, 0.5, chrome, 0, 1.1, 0.45, g);
      BX(0.5, 0.06, 0.7, chrome, 0, 0.99, 0.5, g);
      // 상단 압력 나사 (널링)
      CY(0.2, 0.2, 0.25, chrome, 0, 4.12, 0.45, 'y', g); put(knurlGeo, chrome, 0, 4.45, 0.45, g);
      // 실 가이드
      BX(0.03, 0.75, 0.1, chrome, 0.83, 3.6, -0.7, g); BX(0.03, 0.06, 0.35, chrome, 0.83, 3.95, -0.6, g);
      BX(0.03, 0.85, 0.12, chrome, 0.83, 3.3, -1.0, g);
      // 로고 판 (글자 없이)
      RB(0.03, 0.3, 1.15, 0.13, blackGloss, 0.81, 3.9, -1.55, g);
      // 측면 원형 커버
      CY(0.24, 0.24, 0.05, steel, 0.81, 3.45, -2.5, 'x', g, 32);
      // 장력 노브 (위 2, 아래 2)
      [[3.75, -3.55], [3.3, -3.25], [2.0, -3.55], [1.55, -3.25]].forEach(([y, z]) => {
        const k = put(ribbedGeo, pu, 1.18, y, z, g); k.rotation.z = Math.PI / 2;
        CY(0.07, 0.07, 0.04, brass, 1.4, y, z, 'x', g, 16);
        CY(0.03, 0.03, 0.3, chrome, 0.95, y + 0.25, z + 0.1, 'x', g, 8);
      });
      // 검은 마개
      [[2.7, -4.45], [1.0, -4.45], [0.45, -4.45], [2.7, -3.7]].forEach(([y, z]) => CY(0.24, 0.24, 0.05, blackGloss, 0.96, y, z, 'x', g, 32));
      // 기름 확인창
      CY(0.2, 0.2, 0.12, glass, 0, 3.45, -4.2, 'y', g); CY(0.22, 0.22, 0.04, chrome, 0, 3.4, -4.2, 'y', g);
      // 뒤쪽 모터 커플링
      CY(0.42, 0.42, 0.7, ivory, 0, 1.3, -5.15, 'z', g, 40);
      CY(0.28, 0.28, 0.32, red, 0, 1.3, -5.65, 'z', g, 24);
      CY(0.32, 0.32, 0.25, steel, 0, 1.3, -5.95, 'z', g, 24);
      CY(0.12, 0.12, 0.8, steel, 0, 1.3, -6.4, 'z', g, 16);
      return g;
    };
    const hA = head(-0.6, 1.0);
    const hB = head(-2.9, 0.1);

    /* 공압 실린더 + 검은 실걸이 판 */
    [[0.9, -2.2], [-1.4, -3.0]].forEach(([x, z]) => {
      CY(0.17, 0.17, 1.7, steel, x, TABLE + 4.4, z);
      CY(0.06, 0.06, 0.6, chrome, x, TABLE + 3.35, z);
      [4.95, 3.9].forEach(y => { CY(0.06, 0.06, 0.2, brass, x + 0.2, TABLE + y, z, 'x', root, 12); });
      tube([[x + .3, TABLE + 4.95, z], [x + 1.2, TABLE + 5.3, z + .3], [x + 1.8, TABLE + 3, z + .5], [x + 2.3, TABLE + 1, z - .2]], 0.05, hoseM);
      tube([[x + .3, TABLE + 3.9, z], [x + 0.9, TABLE + 3.6, z + .2], [x + 1.6, TABLE + 1.8, z + .4]], 0.05, hoseM);
    });
    [[1.5, -1.6, 0.18], [-0.8, -2.5, 0.12]].forEach(([x, z, rz]) => {
      const pl = RB(0.38, 4.4, 0.07, 0.03, black, x, TABLE + 3.6, z); pl.rotation.z = rz;
      [1, 2.4, 3.8].forEach(dy => { const e = put(new T.TorusGeometry(0.06, 0.02, 8, 16), brass, x - Math.sin(rz) * (dy - 2.2), TABLE + 1.4 + dy, z + 0.05); });
    });
    // 실 (상단 실걸이 → 헤드)
    const thr = (a, b) => root.add(new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(...a), new T.Vector3(...b)]), thread));
    thr([1.1, TABLE + 5.2, -1.55], [0.3, TABLE + 3.9, -2.6]);
    thr([1.1, TABLE + 5.2, -1.55], [-0.6, TABLE + 4.4, 1.0]);
    thr([-1.1, TABLE + 5.0, -2.45], [-2.9, TABLE + 4.4, 0.1]);

    /* 흰 모터 커버 박스 */
    RB(3.2, 2.6, 2.1, 0.05, whiteP, 2.0, TABLE + 1.42, -2.35);
    [[0.5, 0.3], [3.5, 0.3], [0.5, 2.5], [3.5, 2.5]].forEach(([x, y]) => CY(0.05, 0.05, 0.03, black, x, TABLE + 0.1 + y, -1.29, 'z', root, 12));
    CY(0.15, 0.15, 3.6, steel, -1.6, TABLE + 1.42, -3.0, 'x');
    [-0.6, -2.9].forEach(x => { CY(0.35, 0.35, 0.3, steel, x + 0.9, TABLE + 1.42, -3.0, 'x', root, 24); CY(0.22, 0.22, 0.2, red, x + 0.6, TABLE + 1.42, -3.0, 'x', root, 24); });

    /* ── 풀러(인출) 박스 — 스테인리스, 슬롯 + 롤러 ── */
    const PX = -5.9, PW = 1.0, PH = 4.0, PZ = 6.6, PY0 = TABLE + 0.12;
    const slotFace = (x) => {
      const s = new T.Shape(); s.moveTo(-PZ / 2, 0); s.lineTo(PZ / 2, 0); s.lineTo(PZ / 2, PH); s.lineTo(-PZ / 2, PH); s.closePath();
      const h = new T.Path(); const hy = BAND_Y - PY0 - 0.35, hh = 0.85, hw = 4.2; h.moveTo(-hw / 2 + .12, hy); h.lineTo(hw / 2 - .12, hy); h.quadraticCurveTo(hw / 2, hy, hw / 2, hy + .12); h.lineTo(hw / 2, hy + hh - .12); h.quadraticCurveTo(hw / 2, hy + hh, hw / 2 - .12, hy + hh); h.lineTo(-hw / 2 + .12, hy + hh); h.quadraticCurveTo(-hw / 2, hy + hh, -hw / 2, hy + hh - .12); h.lineTo(-hw / 2, hy + .12); h.quadraticCurveTo(-hw / 2, hy, -hw / 2 + .12, hy); s.holes.push(h);
      const g = new T.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: .015, bevelSize: .015, bevelSegments: 2 });
      const m = put(g, steel, x, PY0, 0); m.rotation.y = Math.PI / 2; return m;
    };
    slotFace(PX + PW / 2 - 0.04); slotFace(PX - PW / 2 - 0.04);
    BX(PW, 0.08, PZ, steel, PX, PY0 + PH - 0.04, 0);
    BX(PW, PH, 0.08, steel, PX, PY0 + PH / 2, PZ / 2 - 0.04);
    BX(PW, PH, 0.08, steel, PX, PY0 + PH / 2, -PZ / 2 + 0.04);
    // 볼트 머리
    for (let i = 0; i < 7; i++) [PY0 + 0.25, PY0 + PH - 0.25].forEach(y => CY(0.07, 0.07, 0.05, blackGloss, PX + PW / 2 + 0.07, y, -PZ / 2 + 0.35 + i * (PZ - 0.7) / 6, 'x', root, 16));
    [PY0 + 1.4, PY0 + 2.3].forEach(y => [-PZ / 2 + 0.35, PZ / 2 - 0.35].forEach(z => CY(0.07, 0.07, 0.05, blackGloss, PX + PW / 2 + 0.07, y, z, 'x', root, 16)));
    for (let i = 0; i < 6; i++) CY(0.07, 0.07, 0.05, blackGloss, PX - 0.25 + (i % 2) * 0.5, PY0 + PH + 0.03, -2.6 + Math.floor(i / 2) * 2.6, 'y', root, 16);
    CY(0.3, 0.3, 0.06, blackGloss, PX + PW / 2 + 0.06, PY0 + 2.6, 2.6, 'x', root, 24);
    // 인출 롤러
    CY(0.27, 0.27, 4.4, lightGray, PX, BAND_Y + 0.3, 0, 'z', root, 40);
    CY(0.27, 0.27, 4.4, lightGray, PX, BAND_Y - 0.26, 0, 'z', root, 40);
    // 흰 이송 롤러 (헤드 뒤)
    CY(0.42, 0.42, 4.0, whiteP, -4.4, BAND_Y + 0.45, 0, 'z', root, 40);
    CY(0.42, 0.42, 4.0, whiteP, -4.4, BAND_Y - 0.42, 0, 'z', root, 40);
    [-2.15, 2.15].forEach(z => RB(1.0, 2.0, 0.14, 0.04, alu, -4.4, BAND_Y, z));

    /* ── 컨트롤 박스 ── */
    const cb = new T.Group(); cb.position.set(5.2, FY + 0.5, 3.05); root.add(cb);
    RB(2.9, 0.62, 1.0, 0.08, lightGray, 0, 0, 0, cb);
    CY(0.2, 0.22, 0.14, chrome, -1.05, 0.38, 0, 'y', cb); CY(0.3, 0.3, 0.16, red, -1.05, 0.52, 0, 'y', cb);
    [-0.4, 0.05, 0.5].forEach(x => {
      hex(0.1, 0.08, chrome, x, 0.35, 0, 'y', cb); BX(0.24, 0.01, 0.2, steel, x, 0.315, 0.12, cb);
      const lv = RB(0.08, 0.42, 0.11, 0.035, red, x, 0.55, 0.06, cb); lv.rotation.x = 0.35;
    });
    CY(0.19, 0.2, 0.12, chrome, 1.05, 0.37, 0, 'y', cb); CY(0.13, 0.13, 0.1, red, 1.05, 0.43, 0, 'y', cb);
    [[-1.3, -.38], [1.3, -.38], [-1.3, .38], [1.3, .38]].forEach(([x, z]) => CY(0.05, 0.05, 0.02, whiteP, x, 0.315, z, 'y', cb, 12));
    tube([[5.2 - 1.45, FY + 0.5, 3.05], [3.4, FY + 0.3, 3.2], [3.0, FY - 0.6, 3.3]], 0.06, cableM);

    /* ── 밴드 (3줄) ── */
    BANDS.forEach((z, i) => {
      ribbon([
        [RX - 0.05, RY + RR + 0.01], [RX - 1.2, RY + RR - 0.15], [gB.x - 0.2, gB.y + 0.02], [gA.x + 1.6, gA.y - 0.22 + 0.17],
        [XR + 0.2, BAND_Y + 0.01], [1.5, BAND_Y + 0.02], [-1.5, BAND_Y + 0.02], [-4.4, BAND_Y + 0.02], [PX, BAND_Y + 0.02],
        [PX - 0.9, BAND_Y - 0.25], [PX - 1.15, BAND_Y - 1.4], [PX - 1.0, 3.6, 0.05 * (i - 1)], [PX - 1.25, 1.8, 0.1 * (i - 1)], [PX - 1.6, 0.6, 0.15 * (i - 1)]
      ], BW, z);
    });

    }

    /* ═════════ 추가 모델 공통 재질 ═════════ */
    const wPaint = S(0xf3f4f5, { roughness: 0.45 });
    const gPaint = S(0xd6d9dd, { roughness: 0.5 });
    const dGray = S(0x3b3e43, { roughness: 0.55 });
    const panelGray = S(0xc4c9cf, { roughness: 0.5 });
    const green = S(0x8fd47e, { roughness: 0.55 });
    const greenDark = S(0x6cbf5c, { roughness: 0.55 });
    const yellow = S(0xf4c21a, { roughness: 0.4 });
    const orange = S(0xf07a22, { roughness: 0.45 });
    const tan = S(0xc9a46b, { roughness: 0.8 });
    const kraft = S(0xc79e68, { roughness: 0.85 });
    const copper = S(0xc7743e, { metalness: 0.6, roughness: 0.35 });
    const screen = S(0x1b3b7a, { roughness: 0.2, emissive: 0x1d4fb5, emissiveIntensity: 0.55 });
    const blueLine = S(0x1f5aa6, { roughness: 0.5 });
    const beltBlack = S(0x16171a, { roughness: 0.9 });
    const beltGreen = S(0x2fae4a, { roughness: 0.7 });
    const fabricGray = S(0xb7bec7, { roughness: 0.85, side: T.DoubleSide });
    const fabricBrown = S(0xa4533b, { roughness: 0.85, side: T.DoubleSide });
    const amberGlass = S(0xf2a93b, { transparent: true, opacity: 0.55, roughness: 0.2 });

    /* 공통 부품 */
    const foot = (x, z, y0 = 0) => { CY(0.09, 0.09, 0.35, steel, x, y0 + 0.3, z, 'y', root, 12); CY(0.28, 0.3, 0.12, rubber, x, y0 + 0.06, z, 'y', root, 24); };
    const caster = (x, z, m = rubber) => { BX(0.45, 0.07, 0.45, steel, x, 0.55, z); BX(0.07, 0.32, 0.3, steel, x - 0.12, 0.36, z); BX(0.07, 0.32, 0.3, steel, x + 0.12, 0.36, z); CY(0.22, 0.22, 0.16, m, x, 0.22, z, 'x', root, 24); };
    const sqTube = (len, axis, x, y, z, s = 0.3, m = gPaint) => { const g = axis === 'x' ? [len, s, s] : axis === 'y' ? [s, len, s] : [s, s, len]; return BX(...g, m, x, y, z); };
    const roller = (len, r, x, y, z, m = steel, axis = 'z') => { CY(r, r, len, m, x, y, z, axis, root, 32); CY(r * 0.35, r * 0.35, len + 0.4, chrome, x, y, z, axis, root, 12); };
    const monitor = (x, y, z, ry = 0, scale = 1) => {
      const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(scale); root.add(g);
      RB(1.5, 1.2, 0.35, 0.06, steel, 0, 0, 0, g); BX(1.15, 0.85, 0.02, screen, 0, 0.03, 0.18, g);
      CY(0.06, 0.06, 0.06, blackGloss, 0.62, -0.45, 0.18, 'z', g, 12); return g;
    };
    const cabinetDoors = (x0, x1, y0, y1, z, n, m = wPaint) => {
      const w = (x1 - x0) / n;
      for (let i = 0; i < n; i++) {
        const cx = x0 + w * (i + 0.5);
        RB(w - 0.06, y1 - y0 - 0.06, 0.06, 0.02, m, cx, (y0 + y1) / 2, z);
        BX(0.04, 0.32, 0.05, dGray, cx + (i % 2 ? -w / 2 + 0.25 : w / 2 - 0.25), (y0 + y1) / 2 + 0.3, z + Math.sign(z || 1) * 0.06);
      }
    };
    const insoleShape = (L, W) => {
      const pts = [], n = 36;
      const hw = t => W / 2 * (0.66 + 0.34 * Math.sin(Math.PI * Math.min(1, (t - 0.05) / 0.85))) * Math.pow(Math.sin(Math.PI * t), 0.45) * (t < 0.55 ? 0.82 + 0.18 * Math.abs(t - 0.38) / 0.38 : 1);
      for (let i = 0; i <= n; i++) { const t = i / n; pts.push(new T.Vector2(t * L - L / 2, hw(t))); }
      for (let i = n; i >= 0; i--) { const t = i / n; pts.push(new T.Vector2(t * L - L / 2, -hw(t) * (t > 0.45 ? 0.9 : 0.75))); }
      return new T.Shape(pts);
    };
    const flatShape = (shape, h, m, x, y, z, ry = 0) => { const g = new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); const o = put(g, m, x, y, z); o.rotation.y = ry; return o; };
    const smallHead = (x, y, z, ry = 0, s = 1, body = cream) => {
      const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); root.add(g);
      RB(1.2, 0.6, 3.2, 0.08, body, 0, 0.3, -1.2, g); RB(1.2, 2.2, 1.1, 0.14, body, 0, 1.3, -2.4, g);
      RB(1.1, 0.8, 3.0, 0.12, body, 0, 2.5, -1.1, g); RB(1.2, 1.4, 0.8, 0.12, body, 0, 2.1, 0.25, g);
      CY(0.05, 0.05, 0.7, chrome, 0, 1.15, 0.45, 'y', g, 12); BX(0.3, 0.08, 0.4, chrome, 0, 0.82, 0.45, g);
      CY(0.12, 0.12, 0.35, chrome, 0, 3.0, 0.35, 'y', g, 16);
      [[2.6, -2.3], [1.6, -2.3]].forEach(([yy, zz]) => { const k = put(ribbedGeo, pu, 0.75, yy, zz, g); k.rotation.z = Math.PI / 2; k.scale.setScalar(0.8); });
      return g;
    };


    /* ═════════ 2. 원단 슬리터 (롤 원단 재단·권취기) ═════════ */
    function buildSlitter() {
      const W = 7.2, HX = W / 2;                    // 롤러 폭 (x 방향), 앞쪽 = +z, 뒤쪽 = -z
      const blueM = S(0x1b6aa6, { roughness: 0.95 });
      const knifeRed = P(0xb3141f, { roughness: 0.32, clearcoat: 0.7, metalness: 0.1 });
      const bladeM = S(0x232427, { metalness: 0.6, roughness: 0.35 });
      const galv = S(0xc5cad0, { metalness: 0.5, roughness: 0.38, roughnessMap: brushTex });
      const castGray = S(0x9aa0a6, { metalness: 0.35, roughness: 0.55 });
      const cabGray = S(0xc3c8cd, { roughness: 0.5 });
      const acryl = P(0xeef6fb, { roughness: 0.05, transparent: true, opacity: 0.45, depthWrite: false });
      const spin = [];
      const spinRoll = (len, r, m, x, y, z, seg = 40) => {
        const g = new T.Group(); g.position.set(x, y, z); root.add(g);
        CY(r, r, len, m, 0, 0, 0, 'x', g, seg);
        spin.push([g, 1 / r]); return g;
      };
      const shaft = (len, r, x, y, z) => CY(r, r, len, chrome, x, y, z, 'x', root, 16);
      const stripe = (x, y, z, r) => {
        CY(r + 0.005, r + 0.005, 0.12, yellow, x, y, z, 'x', root, 32);
        CY(r + 0.006, r + 0.006, 0.05, black, x + Math.sign(x) * 0.02, y, z, 'x', root, 32);
      };
      const blueRoll = (r, y, z) => { spinRoll(W - 0.2, r, blueM, 0, y, z); stripe(-HX + 0.25, y, z, r); stripe(HX - 0.25, y, z, r); shaft(W + 0.1, Math.min(0.07, r * 0.3), 0, y, z); };

      /* ── 좌우 흰 본체 박스 ── */
      const SX = HX + 0.45;
      [-1, 1].forEach(sg => {
        RB(0.9, 3.3, 2.6, 0.05, wPaint, sg * SX, 1.65, 0.1);
        BX(0.04, 3.2, 2.5, panelGray, sg * (SX + 0.45), 1.65, 0.1);
        CY(0.05, 0.05, 0.02, black, sg * SX + sg * 0.25, 0.35, 1.41, 'z', root, 16);
      });
      BX(0.62, 0.86, 0.02, steel, -SX - 0.05, 2.45, 1.41);
      BX(0.5, 0.08, 0.021, blueLine, -SX - 0.1, 2.8, 1.412);
      for (let i = 0; i < 6; i++) BX(0.46, 0.025, 0.021, dGray, -SX - 0.05, 2.62 - i * 0.09, 1.412);

      /* ── 회색 전기 캐비닛 (오른쪽 뒤) ── */
      const cabX = SX + 0.92;
      RB(0.95, 3.4, 1.9, 0.04, cabGray, cabX, 1.75, -0.6);
      RB(0.3, 3.4, 1.9, 0.04, wPaint, cabX - 0.62, 1.75, -0.6);
      BX(0.02, 0.12, 0.08, dGray, cabX + 0.48, 3.25, -0.15);
      CY(0.04, 0.04, 0.02, black, cabX + 0.48, 3.3, -1.35, 'x', root, 12);

      /* ── 하부 프레임 + 앞 권취 샤프트 (아크릴 원판) ── */
      sqTube(W, 'x', 0, 0.75, -0.6, 0.3, wPaint);
      sqTube(W, 'x', 0, 1.55, -0.1, 0.26, wPaint);
      const batch = spinRoll(W + 0.3, 0.07, chrome, 0, 0.95, 0.45, 16);
      [-1, 1].forEach(sg => {
        const d = new T.Group(); d.position.set(sg * (HX - 0.3), 0, 0); batch.add(d);
        CY(0.42, 0.42, 0.05, acryl, 0, 0, 0, 'x', d, 40);
        for (let i = 0; i < 4; i++) { const r = CY(0.025, 0.025, 0.75, acryl, -sg * 0.38, 0, 0, 'x', d, 8); r.position.y = (i - 1.5) * 0.09; }
      });
      sqTube(W, 'x', 0, 1.85, 0.65, 0.22, wPaint);

      /* ── 앞쪽: 파란 롤러 2개 + 흰 선반 + 에지 가이드 ── */
      blueRoll(0.2, 2.28, 1.12);
      blueRoll(0.2, 2.52, 0.68);
      RB(W + 1.0, 0.1, 0.55, 0.03, wPaint, 0, 2.66, 1.55);
      BX(W + 0.9, 0.04, 0.04, panelGray, 0, 2.6, 1.82);
      spinRoll(W - 0.1, 0.06, chrome, 0, 2.16, 0.5, 16);
      [-2.75, 2.75].forEach(x => {
        RB(0.04, 1.45, 0.55, 0.01, steel, x, 3.15, 1.0).rotation.x = 0.08;
        RB(0.04, 0.5, 0.35, 0.01, steel, x + 0.12, 2.9, 0.7);
      });

      /* ── 재단부: 큰 파란 롤러 + 칼 빔 + 빨간 칼 7개 ── */
      const KY = 3.05, KZ = 0.0, KR = 0.26;
      blueRoll(KR, KY, KZ);
      sqTube(W + 0.2, 'x', 0, 3.95, 0.4, 0.3, wPaint);
      sqTube(W + 0.2, 'x', 0, 4.55, 0.15, 0.3, wPaint);
      BX(0.02, 0.3, 0.3, panelGray, 0, 3.95, 0.401); BX(0.02, 0.3, 0.3, panelGray, 0, 4.55, 0.151);
      const blades = [], KN = [-2.55, -1.7, -0.85, 0, 0.85, 1.7, 2.55];
      KN.forEach(x => {
        const g = new T.Group(); g.position.set(x, 0, 0); root.add(g);
        RB(0.2, 0.32, 0.26, 0.03, knifeRed, 0, 4.82, 0.12, g);              // 상단 실린더 블록
        CY(0.05, 0.05, 0.22, chrome, 0, 5.05, 0.12, 'y', g, 12);
        CY(0.035, 0.035, 0.12, rubber, 0.07, 5.08, 0.12, 'y', g, 10);
        CY(0.03, 0.03, 0.55, steel, 0, 4.3, 0.12, 'y', g, 10);               // 승강 로드
        tube([[0.07, 5.02, 0.12], [0.12, 5.12, -0.05], [0.16, 4.95, -0.3]], 0.014, hoseM, g);
        const bl = new T.Group(); bl.position.set(0, KY + KR + 0.17, 0.05); g.add(bl);
        RB(0.1, 0.42, 0.34, 0.06, knifeRed, 0, 0.08, -0.02, bl);           // 빨간 칼 커버
        const blade = new T.Group(); bl.add(blade);
        CY(0.2, 0.2, 0.02, chrome, 0.06, 0, 0, 'x', blade, 40);
        CY(0.13, 0.13, 0.05, bladeM, 0.08, 0, 0, 'x', blade, 32);
        CY(0.035, 0.035, 0.06, brass, 0.11, 0, 0, 'x', blade, 12);
        blades.push(blade);
      });

      /* ── 뒤쪽 갠트리: 흰 기둥 2개 (상단 구멍 판) + 꼭대기 크롬 롤러 ── */
      const GZ = -1.35, GX = HX - 0.55, TOP = 5.95;
      [-1, 1].forEach(sg => {
        sqTube(TOP - 2.2, 'y', sg * GX, 2.2 + (TOP - 2.2) / 2, GZ, 0.26, wPaint);
        BX(0.3, 0.42, 0.62, wPaint, sg * GX, TOP - 0.08, GZ);                  // 상단 판
        CY(0.055, 0.055, 0.32, black, sg * GX, TOP - 0.05, GZ - 0.17, 'x', root, 16);
        CY(0.055, 0.055, 0.32, black, sg * GX, TOP - 0.05, GZ + 0.17, 'x', root, 16);
        sqTube(1.2, 'z', sg * GX, 2.2, GZ + 0.5, 0.22, wPaint);
      });
      spinRoll(2 * GX - 0.26, 0.12, chrome, 0, TOP - 0.05, GZ, 24); shaft(2 * GX + 0.4, 0.045, 0, TOP - 0.05, GZ);
      sqTube(2 * GX + 0.6, 'x', 0, 4.75, GZ - 0.05, 0.2, galv);                // 아연 레일
      [-1, 1].forEach(sg => {
        RB(0.32, 0.28, 0.26, 0.04, castGray, sg * (GX - 0.45), 4.95, GZ - 0.05);  // 작은 모터 박스
        CY(0.09, 0.09, 0.2, castGray, sg * (GX - 0.45), 4.75, GZ + 0.15, 'z', root, 16);
        /* 회색 주물 암 + 핸들 (작게) */
        const a = new T.Group(); a.position.set(sg * (GX + 0.2), 4.25, GZ + 0.05); root.add(a);
        RB(0.14, 0.34, 0.26, 0.04, castGray, 0, 0, 0, a);
        const arm = CY(0.055, 0.06, 0.6, castGray, -sg * 0.24, -0.16, 0.2, 'y', a, 16); arm.rotation.set(0.6, 0, sg * 0.9);
        const h = new T.Group(); h.position.set(sg * 0.2, 0, 0.05); h.rotation.z = Math.PI / 2; a.add(h);
        const ring = sh(new T.Mesh(new T.TorusGeometry(0.12, 0.016, 8, 28), chrome)); ring.rotation.x = Math.PI / 2; h.add(ring);
        for (let i = 0; i < 3; i++) { const sp = BX(0.24, 0.016, 0.016, chrome, 0, 0, 0, h); sp.rotation.y = i * Math.PI / 3; }
        CY(0.02, 0.02, 0.1, rubber, 0.12, -0.05, 0, 'y', h, 8);
      });

      /* ── 스파이럴 확폭 롤러 (갠트리 뒤) ── */
      const SPZ = -2.0, SPY = 2.75;
      const spiral = new T.Group(); spiral.position.set(0, SPY, SPZ); root.add(spiral); spin.push([spiral, 1 / 0.14]);
      CY(0.11, 0.11, W - 0.2, chrome, 0, 0, 0, 'x', spiral, 24);
      {
        const pts = [], turns = 46, L = W - 0.4;
        for (let i = 0; i <= turns * 24; i++) { const a = i / 24 * Math.PI * 2, t = i / (turns * 24); pts.push(new T.Vector3(-L / 2 + t * L, Math.cos(a) * 0.12, Math.sin(a) * 0.12)); }
        spiral.add(sh(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), turns * 24, 0.028, 6), steel)));
      }
      shaft(W + 0.15, 0.05, 0, SPY, SPZ);
      [-1, 1].forEach(sg => {
        RB(0.3, 1.1, 0.5, 0.12, wPaint, sg * (HX + 0.05), SPY - 0.35, SPZ);     // 흰 둥근 받침판
        sqTube(SPY - 0.3, 'y', sg * (HX + 0.05), (SPY - 0.3) / 2, SPZ - 0.15, 0.24, wPaint);
      });
      spinRoll(W - 0.1, 0.07, chrome, 0, 2.15, -1.95, 16);

      /* ── 뒤쪽 공급 받침대 (원단 롤이 놓이는 곳) ── */
      const RZ0 = -2.55, RZ1 = -4.75, RCZ = -3.75;
      [-1, 1].forEach(sg => {
        sqTube(RZ0 - RZ1 + 1.2, 'z', sg * (HX + 0.2), 0.22, (RZ0 + RZ1) / 2 + 0.6, 0.36, wPaint);   // 바닥 레일
        RB(0.14, 1.0, 1.7, 0.03, panelGray, sg * (HX + 0.25), 0.95, RCZ - 0.2);   // 회색 끝판
        BX(0.18, 0.12, 2.1, wPaint, sg * (HX + 0.25), 1.48, RCZ - 0.15);
        BX(0.42, 0.4, 0.42, wPaint, sg * (HX + 0.2), 0.2, RZ1 - 0.25);
        [0, 1].forEach(k => CY(0.04, 0.04, 0.02, black, sg * (HX + 0.33), 1.25, RCZ + 0.5 - k * 0.9, 'x', root, 10));
      });
      sqTube(W + 0.7, 'x', 0, 0.3, RZ1, 0.3, wPaint);
      for (let k = 0; k < 6; k++) CY(0.035, 0.035, 0.02, black, -HX + 0.8 + k * 1.15, 0.3, RZ1 - 0.16, 'z', root, 10);
      sqTube(W + 0.7, 'x', 0, 0.3, RZ0, 0.3, wPaint);
      blueRoll(0.22, 0.95, RCZ + 0.45);                                       // 받침 파란 롤러
      spinRoll(W + 0.3, 0.075, chrome, 0, 1.15, RCZ - 0.55, 16);              // 크롬 받침 봉
      spinRoll(W + 0.3, 0.07, chrome, 0, 1.55, RZ1 + 0.1, 16);                // 앞 손잡이 봉
      spinRoll(W + 0.3, 0.06, chrome, 0, 1.6, RZ0 + 0.05, 16);
      [-1, 1].forEach(sg => {                                              // 흰 롤 가이드 판
        const gp = RB(0.04, 0.6, 0.95, 0.02, wPaint, sg * (HX - 0.85), 1.85, RCZ - 0.2); gp.rotation.x = -0.35;
        BX(0.04, 0.05, 1.6, wPaint, sg * (HX - 0.85), 1.6, RCZ - 0.1);
        starKnob(sg * (HX - 0.85), 1.7, RZ1 + 0.3, 'y');
      });
      /* ── 오른쪽 조작반 (받침 기둥 + 스테인리스 박스) ── */
      const CXp = SX + 0.1;
      BX(0.12, 0.7, 0.12, wPaint, CXp, 3.6, 1.1);
      BX(0.6, 0.1, 0.5, wPaint, CXp, 3.32, 1.1);
      const cb = new T.Group(); cb.position.set(CXp + 0.1, 4.4, 1.15); cb.rotation.y = -0.15; root.add(cb);
      RB(1.2, 0.95, 0.45, 0.04, galv, 0, 0, 0, cb);
      BX(0.62, 0.36, 0.03, S(0xe9ecef, { roughness: 0.4 }), -0.2, 0.17, 0.23, cb);   // 장력 컨트롤러
      BX(0.5, 0.05, 0.031, blueLine, -0.22, 0.3, 0.235, cb);
      BX(0.24, 0.1, 0.032, S(0x1a1a1a), -0.15, 0.17, 0.235, cb);
      BX(0.2, 0.06, 0.033, S(0xd83a2a, { emissive: 0xd83a2a, emissiveIntensity: 0.6 }), -0.15, 0.17, 0.24, cb);
      CY(0.06, 0.06, 0.05, chrome, 0.0, 0.07, 0.26, 'z', cb, 20);
      BX(0.28, 0.3, 0.03, S(0x101114), 0.33, 0.2, 0.23, cb);                         // 카운터
      BX(0.2, 0.05, 0.031, S(0xd83a2a, { emissive: 0xd83a2a, emissiveIntensity: 0.6 }), 0.33, 0.27, 0.24, cb);
      CY(0.09, 0.09, 0.08, red, -0.32, -0.25, 0.26, 'z', cb, 20);
      [[-0.48, -0.25], [-0.14, -0.25], [0.04, -0.25], [0.24, -0.25], [0.44, -0.25], [0.25, -0.02], [0.44, -0.02]].forEach(([x, y]) => CY(0.055, 0.055, 0.08, black, x, y, 0.26, 'z', cb, 16));
      tube([[CXp + 0.55, 4.3, 1.05], [CXp + 0.9, 3.0, 1.3], [CXp + 1.0, 1.2, 1.5], [CXp + 0.9, 0.04, 1.7]], 0.03, hoseM);

      return () => {
        const dt = 0.016, v = 0.25;
        spin.forEach(([g, k]) => { g.rotation.x -= dt * v * k; });
        blades.forEach(b => { b.rotation.x -= dt * 3; });
      };
    }

    /* ═════════ 3·4번 공통: 작업대·재봉기·레일 부품 ═════════ */
    const makeKit = () => {
      const TH = 2.2;                                            // 작업대 높이 (약 880mm)
      const bodyGray = S(0x8f959b, { roughness: 0.55 });        // 포츄나 느낌 회색 몸체
      const trimWhite = S(0xf2f2ef, { roughness: 0.4 });
      const topWhite = P(0xf4f4f1, { roughness: 0.35, clearcoat: 0.3 });
      const beltM = S(0xdcdfdc, { roughness: 0.75 });
      const plateM = S(0xc9cdd1, { metalness: 0.3, roughness: 0.4 });
      const motorM = S(0x2b2e33, { roughness: 0.5, metalness: 0.2 });
      const seamM = S(0xb9bdb9, { roughness: 0.8 });
      const lineGray = S(0x6c7278, { roughness: 0.5 });
      const moving = [], needles = [];
      const airTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d9dcdf'; g.fillRect(0, 0, w, h); g.fillStyle = '#9ea4aa'; for (let y = 8; y < h; y += 16) for (let x = 8; x < w; x += 16) { g.beginPath(); g.arc(x + ((y / 16) % 2) * 8, y, 3.2, 0, 7); g.fill(); } }, true);
      airTex.repeat.set(6, 6);
      const airM = S(0xffffff, { map: airTex, roughness: 0.45, metalness: 0.2 });

      /* 작업대 (회색 캐비닛 + 흰 상판 + 컨베이어 벨트) */
      const table = (x0, x1, z0, z1, dir, beltPad, kind = 'belt') => {
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
        RB(w - 0.1, TH - 0.55, d - 0.1, 0.04, bodyGray, cx, 0.3 + (TH - 0.55) / 2, cz);
        BX(w - 0.06, 0.1, d - 0.06, lineGray, cx, 0.27, cz);
        [[x0 + 0.15, z0 + 0.15], [x1 - 0.15, z0 + 0.15], [x0 + 0.15, z1 - 0.15], [x1 - 0.15, z1 - 0.15]].forEach(([x, z]) => foot(x, z, -0.08));
        cabinetDoors(x0 + 0.1, x1 - 0.1, 0.42, TH - 0.4, z1 - 0.03, Math.max(2, Math.round(w / 1.6)), bodyGray);
        cabinetDoors(x0 + 0.1, x1 - 0.1, 0.42, TH - 0.4, z0 + 0.03, Math.max(2, Math.round(w / 1.6)), bodyGray);
        RB(w, 0.22, d, 0.04, trimWhite, cx, TH - 0.2, cz);                  // 흰 띠 (상판 테두리)
        RB(w + 0.08, 0.06, d + 0.08, 0.02, alu, cx, TH - 0.06, cz);
        if (kind === 'air') {                                            // 기포(에어) 플랫폼: 구멍 뚫린 판
          BX(w - 0.3, 0.04, d - 0.3, airM, cx, TH + 0.0, cz);
          BX(w - 0.05, 0.03, d - 0.05, S(0xeef2f4, { roughness: 0.4 }), cx, TH - 0.02, cz);
          return;
        }
        // 벨트
        const bx0 = dir === 'z' ? x0 + beltPad : x0 + 0.25, bx1 = dir === 'z' ? x1 - beltPad : x1 - 0.25;
        const bz0 = dir === 'z' ? z0 + 0.25 : z0 + beltPad, bz1 = dir === 'z' ? z1 - 0.25 : z1 - beltPad;
        const bw = bx1 - bx0, bd = bz1 - bz0, bcx = (bx0 + bx1) / 2, bcz = (bz0 + bz1) / 2;
        BX(bw, 0.05, bd, beltM, bcx, TH + 0.005, bcz);
        // 벨트 양 옆 금속판
        if (dir === 'z') { BX(bx0 - x0 - 0.05, 0.03, d - 0.1, plateM, (x0 + bx0) / 2, TH - 0.01, cz); BX(x1 - bx1 - 0.05, 0.03, d - 0.1, plateM, (x1 + bx1) / 2, TH - 0.01, cz); }
        else { BX(w - 0.1, 0.03, bz0 - z0 - 0.05, plateM, cx, TH - 0.01, (z0 + bz0) / 2); BX(w - 0.1, 0.03, z1 - bz1 - 0.05, plateM, cx, TH - 0.01, (z1 + bz1) / 2); }
        // 끝 롤러
        if (dir === 'z') [bz0, bz1].forEach(z => CY(0.09, 0.09, bw + 0.1, steel, bcx, TH - 0.06, z, 'x', root, 24));
        else [bx0, bx1].forEach(x => CY(0.09, 0.09, bd + 0.1, steel, x, TH - 0.06, bcz, 'z', root, 24));
        // 움직이는 이음선
        const L = dir === 'z' ? bd : bw, segs = [];
        for (let i = 0; i < 4; i++) segs.push(dir === 'z' ? BX(bw, 0.012, 0.03, seamM, bcx, TH + 0.035, 0) : BX(0.03, 0.012, bd, seamM, 0, TH + 0.035, bcz));
        moving.push(t => segs.forEach((m, i) => { const u = ((t * 0.35 + i * L / 4) % L); if (dir === 'z') m.position.z = bz0 + u; else m.position.x = bx0 + u; }));
        // 서보모터
        if (dir === 'z') { RB(0.35, 0.35, 0.6, 0.04, motorM, bx1 + 0.35, TH - 0.55, bz0 + 0.4); }
        else { RB(0.6, 0.35, 0.35, 0.04, motorM, bx0 + 0.4, TH - 0.55, bz1 + 0.35); }
      };

      /* 공업용 본봉 재봉기 (일반적인 주물 몸체 형태, 직결 서보) — 로컬 +x 방향이 바늘 쪽 */
      const castM = P(0xe8e9e6, { roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
      const castGrayM = S(0xa3a8ad, { roughness: 0.45, metalness: 0.1 });
      const bedM = P(0xdfe1e2, { roughness: 0.35, clearcoat: 0.4, metalness: 0.05 });
      const darkM = S(0x3a3d42, { roughness: 0.5 });
      const bodyGeo = (() => {                                   // 옆에서 본 C자 실루엣을 둥글게 압출
        const sp = new T.Shape();
        sp.moveTo(0.06, 0.38);
        sp.lineTo(0.3, 0.38); sp.quadraticCurveTo(0.36, 0.38, 0.36, 0.46);
        sp.lineTo(0.36, 1.2); sp.quadraticCurveTo(0.36, 1.32, 0.24, 1.32);
        sp.lineTo(-1.58, 1.32); sp.quadraticCurveTo(-1.7, 1.32, -1.7, 1.2);
        sp.lineTo(-1.72, 0.0); sp.lineTo(-1.08, 0.0);
        sp.lineTo(-1.06, 0.62); sp.quadraticCurveTo(-1.04, 0.86, -0.82, 0.88);
        sp.lineTo(-0.14, 0.9); sp.quadraticCurveTo(0.02, 0.9, 0.04, 0.72);
        sp.lineTo(0.06, 0.38);
        const g = new T.ExtrudeGeometry(sp, { depth: 0.36, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 4, curveSegments: 16 });
        g.translate(0, 0, -0.18); g.computeVertexNormals(); return g;
      })();
      const bedGeo = (() => {
        const w = 2.5, d = 0.98, r = 0.12, x0 = -1.98, z0 = -d / 2, sp = new T.Shape();
        sp.moveTo(x0 + r, z0); sp.lineTo(x0 + w - r, z0); sp.quadraticCurveTo(x0 + w, z0, x0 + w, z0 + r);
        sp.lineTo(x0 + w, z0 + d - r); sp.quadraticCurveTo(x0 + w, z0 + d, x0 + w - r, z0 + d);
        sp.lineTo(x0 + r, z0 + d); sp.quadraticCurveTo(x0, z0 + d, x0, z0 + d - r); sp.lineTo(x0, z0 + r); sp.quadraticCurveTo(x0, z0, x0 + r, z0);
        const g = new T.ExtrudeGeometry(sp, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
        g.rotateX(Math.PI / 2); g.translate(0, 0.1, 0); return g;
      })();
      const head = (x, z, ry, stand = true) => {
        const g = new T.Group(); g.position.set(x, TH, z); g.rotation.y = ry; root.add(g);
        put(bedGeo, bedM, 0, 0, 0, g);                                         // 베드 판 (둥근 모서리)
        BX(1.9, 0.26, 0.6, darkM, -0.75, -0.13, 0, g);                         // 베드 아래 기계부
        CY(0.11, 0.11, 0.012, chrome, 0.14, 0.111, 0.04, 'y', g, 28);          // 침판
        BX(0.3, 0.01, 0.18, chrome, 0.14, 0.11, -0.2, g);                      // 슬라이드판
        CY(0.06, 0.06, 0.01, steel, -0.12, 0.111, 0.2, 'y', g, 16);
        const body = put(bodyGeo, castM, 0, 0.1, 0, g);                        // 주물 몸체
        // 머리 면판 · 윗덮개 (회색)
        RB(0.07, 0.8, 0.4, 0.03, castGrayM, 0.43, 0.95, 0, g);
        RB(1.55, 0.03, 0.3, 0.015, castGrayM, -0.6, 1.455, 0, g);
        // 실채기 슬롯 · 실 안내 · 장력 조절
        BX(0.05, 0.32, 0.01, darkM, 0.2, 1.12, 0.245, g);
        BX(0.1, 0.03, 0.03, chrome, 0.05, 1.32, 0.25, g);
        CY(0.05, 0.05, 0.06, chrome, 0.1, 0.72, 0.26, 'z', g, 20);
        CY(0.035, 0.035, 0.05, darkM, 0.1, 0.72, 0.3, 'z', g, 16);
        BX(0.12, 0.025, 0.02, chrome, -0.05, 0.86, 0.25, g);
        // 윗면: 압력 조절 나사, 보빈 와인더, 오일 창
        CY(0.03, 0.03, 0.12, darkM, 0.27, 1.5, 0, 'y', g, 12);
        CY(0.11, 0.11, 0.035, castGrayM, -0.62, 1.49, 0.03, 'y', g, 28);
        CY(0.035, 0.035, 0.05, darkM, -1.0, 1.48, -0.08, 'y', g, 12);
        // 기둥: 땀 길이 다이얼 + 후진 레버 + 버튼
        CY(0.09, 0.09, 0.04, castGrayM, -1.38, 0.72, 0.25, 'z', g, 28);
        CY(0.03, 0.03, 0.05, darkM, -1.38, 0.72, 0.28, 'z', g, 12);
        const lev = RB(0.34, 0.05, 0.05, 0.02, castGrayM, -1.38, 0.38, 0.26, g); lev.rotation.z = -0.2;
        RB(0.12, 0.05, 0.04, 0.02, darkM, -0.25, 0.48, 0.26, g);              // 터치백 스위치
        // 직결 서보모터 (기둥 뒤)
        RB(0.42, 0.42, 0.42, 0.05, S(0x1d1f23, { roughness: 0.45, metalness: 0.2 }), -2.0, 1.05, 0, g);
        CY(0.16, 0.16, 0.06, castGrayM, -1.77, 1.05, 0, 'x', g, 24);
        CY(0.025, 0.025, 0.2, darkM, -2.0, 0.78, 0.12, 'y', g, 8);
        // 바늘대 · 노루발 · 바늘
        const nb = new T.Group(); nb.position.set(0.22, 0.38, 0.02); g.add(nb);
        CY(0.022, 0.022, 0.24, chrome, 0, 0, 0, 'y', nb, 10);
        CY(0.03, 0.03, 0.04, chrome, 0, -0.1, 0, 'y', nb, 10);
        CY(0.006, 0.006, 0.12, chrome, 0, -0.18, 0, 'y', nb, 6);
        needles.push(nb);
        BX(0.03, 0.24, 0.03, steel, 0.27, 0.27, -0.05, g);
        RB(0.18, 0.025, 0.08, 0.01, chrome, 0.26, 0.125, -0.03, g);
        // 광 센서 (빨간 봉)
        CY(0.012, 0.012, 1.25, red, 0.52, 0.72, 0.32, 'y', g, 8);
        BX(0.05, 0.1, 0.05, darkM, 0.52, 1.38, 0.32, g);
        if (stand) {                                                           // 작은 받침대
          RB(2.6, 0.07, 1.1, 0.03, trimWhite, -0.75, -0.3, 0, g);
          [[-1.9, -0.45], [0.4, -0.45], [-1.9, 0.45], [0.4, 0.45]].forEach(([lx, lz]) => BX(0.08, TH - 0.33, 0.08, alu, lx, -0.33 - (TH - 0.33) / 2, lz, g));
          BX(2.3, 0.05, 0.05, alu, -0.75, -1.65, 0.45, g); BX(2.3, 0.05, 0.05, alu, -0.75, -1.65, -0.45, g);
        }
        return g;
      };

      /* 알루미늄 레일 (프로파일 2줄 + 다리) */
      const rail = (axis, a0, a1, c, y) => {
        const len = a1 - a0, mid = (a0 + a1) / 2;
        const at = (u, v) => axis === 'x' ? [u, v] : [v, u];
        [-0.09, 0.09].forEach(o => { const [x, z] = at(mid, c + o); BX(axis === 'x' ? len : 0.16, 0.16, axis === 'x' ? 0.16 : len, alu, x, y, z); });
        const [gx, gz] = at(mid, c); BX(axis === 'x' ? len : 0.02, 0.04, axis === 'x' ? 0.02 : len, lineGray, gx, y + 0.08, gz);
        [a0, a1].forEach(u => { const [x, z] = at(u, c); BX(0.3, y, 0.3, alu, x, y / 2, z); BX(0.5, 0.06, 0.5, lineGray, x, 0.03, z); });
      };
      /* 위치 검출부 (프로파일 + 실린더 3개 + 누름판) */
      const detector = (axis, a0, a1, c) => {
        const len = a1 - a0, mid = (a0 + a1) / 2, y = TH + 0.75;
        const at = (u, v) => axis === 'x' ? [u, v] : [v, u];
        const [x, z] = at(mid, c);
        BX(axis === 'x' ? len : 0.22, 0.14, axis === 'x' ? 0.22 : len, alu, x, y, z);
        [a0, a1].forEach(u => { const [px, pz] = at(u, c); BX(0.22, 0.75, 0.22, alu, px, TH + 0.37, pz); });
        const plate = new T.Group(); root.add(plate);
        const [qx, qz] = at(mid, c + 0.35);
        BX(axis === 'x' ? len - 0.6 : 0.5, 0.03, axis === 'x' ? 0.5 : len - 0.6, S(0xbfe8e4, { roughness: 0.3, transparent: true, opacity: 0.85 }), qx, 0, qz, plate);
        [0.25, 0.5, 0.75].forEach(f => {
          const [cx, cz] = at(a0 + len * f, c + 0.12);
          RB(0.16, 0.3, 0.16, 0.03, plateM, cx, y - 0.2, cz);
          const [rx, rz] = at(a0 + len * f, c + 0.3);
          CY(0.025, 0.025, 0.4, chrome, rx, 0, rz, 'y', plate, 8).position.y = 0.2;
        });
        moving.push(t => { plate.position.y = TH + 0.08 + Math.max(0, Math.sin(t * 0.8)) * 0.25; });
      };

      const hmi = (x, z, ry = 0) => {
        const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g);
        CY(0.07, 0.07, TH + 0.9, steel, 0, (TH + 0.9) / 2, 0, 'y', g, 16);
        BX(0.6, 0.06, 0.6, lineGray, 0, 0.03, 0, g);
        const mon = new T.Group(); mon.position.set(0, TH + 1.25, 0.02); mon.rotation.x = -0.25; g.add(mon);
        RB(1.1, 0.82, 0.12, 0.05, trimWhite, 0, 0, 0, mon); BX(0.92, 0.62, 0.02, screen, 0, 0.02, 0.065, mon);
        const bb = new T.Group(); bb.position.set(0, TH + 0.25, 0.15); bb.rotation.x = -0.3; g.add(bb);
        RB(0.8, 0.4, 0.4, 0.04, trimWhite, 0, 0, 0, bb);
        CY(0.07, 0.07, 0.06, red, -0.22, 0.03, 0.21, 'z', bb, 16);
        CY(0.055, 0.055, 0.06, S(0x2fae4a), 0.0, 0.03, 0.21, 'z', bb, 16);
        CY(0.055, 0.055, 0.06, yellow, 0.2, 0.03, 0.21, 'z', bb, 16);
      };
      const tick = t => { moving.forEach(f => f(t)); needles.forEach((n, i) => { n.position.y = 0.38 + Math.sin(t * 14 + i) * 0.05; }); };
      return { TH, table, head, rail, detector, hmi, tick, plateM, bodyGray };
    };

    /* ═════════ 3. 4면 자동 봉제기 (컨베이어 2대 + 평판 재봉기 4대) ═════════ */
    function buildFourSide() {
      const { TH, table, head, rail, detector, hmi, tick, plateM, bodyGray } = makeKit();
      const A = { x0: -6.6, x1: -1.6, z0: -2.0, z1: 3.0 }, B = { x0: -0.2, x1: 7.0, z0: -5.5, z1: 3.0 };
      table(A.x0, A.x1, A.z0, A.z1, 'z', 0.6);
      table(B.x0, B.x1, B.z0, B.z1, 'x', 0.6);
      RB(1.4, 0.1, 2.2, 0.03, plateM, -0.9, TH - 0.02, -0.4);
      BX(1.2, TH - 0.5, 0.1, bodyGray, -0.9, (TH - 0.5) / 2 + 0.25, -1.45);
      rail('x', A.x0 - 1.2, A.x1 + 0.6, 1.6, TH + 1.75);
      head(A.x0 - 0.35, 1.6, 0);
      head(A.x1 + 0.35, 1.6, Math.PI);
      detector('x', A.x0 + 0.3, A.x1 - 0.3, 0.2);
      rail('z', B.z0 - 1.2, B.z1 + 0.9, 0.9, TH + 1.75);
      head(0.9, B.z0 - 0.35, -Math.PI / 2);
      head(0.9, B.z1 + 0.35, Math.PI / 2);
      detector('z', B.z0 + 0.3, B.z1 - 0.3, 2.2);
      hmi(-0.9, 3.6);
      return tick;
    }

    /* ═════════ 4. KCM-8000 직선형 4면 봉제 라인 (11m) ═════════ */
    function buildKCM() {
      const { TH, table, head, rail, detector, hmi, tick } = makeKit();
      const Z0 = -3.8, Z1 = 3.8;                       // 폭 3040mm
      // 투입 → 봉제 1 → 에어 회전대 → 봉제 2 → 배출
      table(-13.75, -9.0, Z0, Z1, 'x', 0.7);                 // 투입 벨트
      table(-9.0, -2.5, Z0, Z1, 'x', 0.7);                   // 봉제 스테이션 1
      table(-2.5, 3.25, Z0 - 0.3, Z1 + 0.3, 'x', 0.5, 'air');  // 에어 플랫폼 (작업자가 90° 회전)
      table(3.25, 9.75, Z0, Z1, 'x', 0.7);                   // 봉제 스테이션 2
      table(9.75, 13.75, Z0 - 0.3, Z1 + 0.3, 'x', 0.5, 'air'); // 배출 에어 플랫폼
      [[-9.0, -3.3], [3.25, 9.45]].forEach(([s0, hx]) => {
        rail('z', Z0 - 2.4, Z1 + 2.4, hx, TH + 1.75);          // 재봉기 레일
        head(hx, Z0 - 0.35, -Math.PI / 2);                     // 뒤쪽 재봉기
        head(hx, Z1 + 0.35, Math.PI / 2);                      // 앞쪽 재봉기
        detector('z', Z0 + 0.4, Z1 - 0.4, hx - 1.2);           // 저지 위치결정 (실린더 하강)
        hmi(hx - 1.6, Z1 + 1.2);
      });
      return tick;
    }

    /* ═════════ 5. 롤 폴리백 자동 포장기 (W950 × L1620 × H2020) ═════════ */
    function buildPolybag() {
      const U = 1 / 0.4;                                   // 1 단위 ≈ 400mm
      const W = 0.95 * U, TH = 0.92 * U;                   // 폭, 작업대 높이
      const bodyW = P(0xecebe6, { roughness: 0.4, clearcoat: 0.3 });
      const frameG = S(0xd9dad8, { roughness: 0.45 });
      const yellowM = S(0xf2c21b, { roughness: 0.4 });
      const darkM = S(0x2a2c30, { roughness: 0.55 });
      const filmM = S(0xf6f6f4, { roughness: 0.6, side: T.DoubleSide });
      const hx = W / 2;
      const casterR = (x, z) => { BX(0.3, 0.05, 0.3, steel, x, 0.36, z); CY(0.15, 0.15, 0.1, red, x, 0.17, z, 'x', root, 20); BX(0.05, 0.2, 0.2, steel, x - 0.07, 0.25, z); BX(0.05, 0.2, 0.2, steel, x + 0.07, 0.25, z); };

      /* 하부 본체: 좌우 기둥 + 바닥 프레임 (앞이 열린 형태) */
      const D = 1.15 * U, z0 = -D / 2 + 0.2, z1 = D / 2 - 0.5;   // 본체 깊이
      [-1, 1].forEach(sg => {
        RB(0.34, TH - 0.55, z1 - z0, 0.04, bodyW, sg * (hx - 0.17), 0.38 + (TH - 0.55) / 2, (z0 + z1) / 2);
        CY(0.05, 0.05, 0.02, S(0x3cbf5a, { emissive: 0x2a9a44, emissiveIntensity: 0.4 }), sg * (hx - 0.17), TH - 0.45, z1 + 0.005, 'z', root, 16);
      });
      RB(W, 0.22, z1 - z0, 0.04, bodyW, 0, 0.45, (z0 + z1) / 2);                 // 바닥 프레임
      RB(W - 0.7, TH - 0.6, 0.06, 0.02, frameG, 0, 0.4 + (TH - 0.6) / 2, z0 + 0.05);  // 뒤판
      [[-hx + 0.2, z1 - 0.15], [hx - 0.2, z1 - 0.15], [-hx + 0.2, z0 + 0.15], [hx - 0.2, z0 + 0.15]].forEach(([x, z]) => casterR(x, z));
      // 내부: 크롬 가이드 봉 + 흰 필름 + 라벨 프린터
      [0.8, 1.15, 1.75].forEach(y => CY(0.035, 0.035, W - 0.6, chrome, 0, y, z1 - 0.35, 'x', root, 12));
      [1.0, 1.6].forEach(y => CY(0.05, 0.05, W - 0.6, steel, 0, y, z0 + 0.5, 'x', root, 16));
      const film = new T.Mesh(new T.PlaneGeometry(W - 0.9, TH - 0.95), filmM); film.position.set(0, 0.55 + (TH - 0.95) / 2, z0 + 0.3); root.add(film);
      RB(0.42, 0.55, 0.4, 0.04, S(0xf4f4f2, { roughness: 0.35 }), 0.05, 1.55, z1 - 0.2);   // 라벨 프린터
      BX(0.26, 0.08, 0.04, darkM, 0.05, 1.8, z1);
      const lab = new T.Mesh(new T.PlaneGeometry(0.24, 0.9), S(0xffffff, { roughness: 0.5, side: T.DoubleSide })); lab.position.set(0.05, 0.92, z1 + 0.02); root.add(lab);
      for (let i = 0; i < 5; i++) BX(0.16, 0.05, 0.002, darkM, 0.05, 0.65 + i * 0.12, z1 + 0.025);
      RB(0.36, 0.3, 0.1, 0.03, frameG, 0.05, 0.62, z1 + 0.05);

      /* 상판 (앞 선반) + 중앙 투입구 */
      const TZ0 = z0, TZ1 = z1 + 0.55;
      RB(W + 0.15, 0.16, TZ1 - TZ0, 0.06, bodyW, 0, TH - 0.08, (TZ0 + TZ1) / 2);
      BX(1.25, 0.012, 0.85, darkM, 0, TH + 0.003, -0.05);                         // 검은 투입부
      [[-hx + 0.25, TZ1 - 0.25], [hx - 0.25, TZ1 - 0.25]].forEach(([x, z]) => CY(0.07, 0.07, 0.03, S(0x2fae4a), x, TH + 0.01, z, 'y', root, 20));
      [[-0.75, 0.42], [0.75, 0.42]].forEach(([x, z]) => CY(0.04, 0.04, 0.05, red, x, TH + 0.03, z, 'y', root, 12));

      /* 위 문틀: 좌우 기둥 + 윗보 + 노란 안전 센서 + 실링바 */
      const GH = 1.55 * U * 0.55, GT = TH + GH;
      [-1, 1].forEach(sg => {
        RB(0.22, GH, 0.42, 0.03, bodyW, sg * (hx - 0.11), TH + GH / 2, -0.2);
        BX(0.06, GH - 0.25, 0.06, yellowM, sg * (hx - 0.32), TH + GH / 2 - 0.05, 0.25);
        BX(0.02, GH - 0.35, 0.04, darkM, sg * (hx - 0.29), TH + GH / 2 - 0.05, 0.25);
        CY(0.03, 0.03, GH - 0.1, steel, sg * (hx - 0.45), TH + GH / 2, -0.25, 'y', root, 12);
      });
      RB(W, 0.28, 0.5, 0.04, bodyW, 0, GT, -0.2);
      BX(W - 0.5, 0.06, 0.06, red, 0, GT - 0.18, -0.05);                         // 실링 바
      BX(W - 0.5, 0.05, 0.3, steel, 0, GT - 0.16, -0.25);

      /* HMI 패널 (오른쪽 위) */
      const hm = new T.Group(); hm.position.set(hx - 0.42, GT + 0.42, -0.15); root.add(hm);
      RB(0.7, 0.62, 0.3, 0.04, bodyW, 0, 0, 0, hm);
      BX(0.48, 0.32, 0.02, screen, 0, 0.08, 0.155, hm);
      [[-0.18, yellowM], [0, S(0x2fae4a)], [0.18, red]].forEach(([x, m]) => CY(0.045, 0.045, 0.05, m, x, -0.2, 0.17, 'z', hm, 16));
      // 모니터 + 키보드 선반 (왼쪽 위)
      CY(0.04, 0.04, 0.7, steel, -0.3, GT + 0.45, -0.3, 'y', root, 12);
      BX(0.9, 0.04, 0.35, darkM, -0.3, GT + 0.4, -0.15);
      const mn = new T.Group(); mn.position.set(-0.3, GT + 0.98, -0.3); root.add(mn);
      RB(1.3, 0.8, 0.06, 0.02, darkM, 0, 0, 0, mn); BX(1.22, 0.7, 0.01, S(0x1a6fd0, { emissive: 0x1a5fc0, emissiveIntensity: 0.5, roughness: 0.3 }), 0, 0.02, 0.035, mn);
      tube([[-0.9, GT + 0.15, -0.3], [-0.95, GT + 0.9, -0.3], [-0.85, GT + 1.6, -0.35], [-0.7, GT + 1.9, -0.4]], 0.05, darkM);   // 케이블 체인
      // 바코드 스캐너 (왼쪽 기둥)
      const sc = new T.Group(); sc.position.set(-hx - 0.18, TH + 0.85, 0.25); root.add(sc);
      BX(0.05, 0.6, 0.05, steel, 0.12, -0.3, 0, sc);
      CY(0.13, 0.11, 0.18, darkM, 0, 0, 0, 'z', sc, 24); CY(0.1, 0.1, 0.02, S(0x8a8f94, { metalness: 0.5 }), 0, 0, 0.1, 'z', sc, 24);

      /* 뒤쪽: 필름 롤 + 공급 암 (도면 측면도) */
      const RZ = z0 - 0.75;
      RB(0.12, 0.65, 0.9, 0.03, frameG, -hx + 0.25, 0.55, RZ + 0.25); RB(0.12, 0.65, 0.9, 0.03, frameG, hx - 0.25, 0.55, RZ + 0.25);
      BX(W - 0.4, 0.12, 0.9, frameG, 0, 0.3, RZ + 0.25);
      const roll = new T.Group(); roll.position.set(0, 1.05, RZ); root.add(roll);
      CY(0.62, 0.62, W - 0.7, S(0xf2f2ef, { roughness: 0.55 }), 0, 0, 0, 'x', roll, 48);
      CY(0.16, 0.16, W - 0.66, kraft, 0, 0, 0, 'x', roll, 24);
      CY(0.04, 0.04, W - 0.3, chrome, 0, 0, 0, 'x', roll, 12);
      const film2 = new T.Mesh(new T.PlaneGeometry(W - 0.7, 0.9), filmM); film2.position.set(0, 1.35, z0 - 0.08); film2.rotation.x = 0.35; root.add(film2);
      [-1, 1].forEach(sg => { BX(0.08, 0.08, 1.0, steel, sg * (hx - 0.1), TH - 0.2, z0 - 0.45); });   // 뒤 공급 암
      casterR(-hx + 0.25, RZ - 0.05); casterR(hx - 0.25, RZ - 0.05);
      // 오른쪽 옆 박스 (프린터·전장)
      RB(0.4, 1.0, 0.9, 0.04, bodyW, hx + 0.22, TH - 0.6, -0.1);

      /* 에어로 벌어지는 봉투 (영상 참고) */
      const bag = new T.Group(); bag.position.set(0, TH + 0.02, -0.05); root.add(bag);
      const BW = 1.55, BL = 1.15;
      const outer = new T.Mesh(new T.CylinderGeometry(1, 1, BL, 40, 1, true, -Math.PI / 2, Math.PI), S(0xf4f4f6, { roughness: 0.55, side: T.FrontSide, transparent: true, opacity: 0.96 }));
      const inner = new T.Mesh(new T.CylinderGeometry(0.985, 0.985, BL, 40, 1, true, -Math.PI / 2, Math.PI), S(0x55595f, { roughness: 0.7, side: T.BackSide }));
      [outer, inner].forEach(m => { m.rotation.x = -Math.PI / 2; m.castShadow = true; bag.add(m); });
      const backCap = new T.Mesh(new T.CircleGeometry(1, 40, 0, Math.PI), S(0xe9e9ec, { roughness: 0.6, side: T.DoubleSide })); backCap.position.z = -BL / 2; bag.add(backCap);
      const lip = new T.Mesh(new T.PlaneGeometry(2, 0.35), S(0xf4f4f6, { roughness: 0.55, side: T.DoubleSide })); lip.rotation.x = -Math.PI / 2; lip.position.set(0, 0.005, BL / 2 + 0.17); bag.add(lip);
      bag.scale.set(BW / 2, 0.5, 1);

      return t => {
        const c = (t % 6) / 6;                                // 6초 주기: 펼침 → 유지 → 접힘
        const k = c < 0.25 ? c / 0.25 : c < 0.75 ? 1 : 1 - (c - 0.75) / 0.25;
        const e = k * k * (3 - 2 * k);
        bag.scale.y = 0.04 + e * 0.62;
        bag.scale.x = BW / 2 * (0.94 + e * 0.06);
        roll.rotation.x = -t * 0.2;
      };
    }

    /* ═════════ 6. 의류 자동 접기·폴리백 포장기 (문 6개 개폐) ═════════ */
    function buildFolder() {
      const L = 11.5, W = 3.5, HW = W / 2, TH = 2.4, X0 = -L / 2, X1 = L / 2;
      const blueM = S(0x4f8fd4, { roughness: 0.5 });
      const whiteM = P(0xeef0ef, { roughness: 0.4, clearcoat: 0.3 });
      const hoodM = P(0xf2f2ee, { roughness: 0.35, clearcoat: 0.4 });
      const amberM = P(0xd9761e, { roughness: 0.08, transparent: true, opacity: 0.42, depthWrite: false, side: T.DoubleSide });
      const stainM = S(0xd0d4d8, { metalness: 0.75, roughness: 0.28, roughnessMap: brushTex });
      const blackM = S(0x1c1d20, { roughness: 0.5 });
      const beltDark = S(0x2a2b2e, { roughness: 0.85 });
      const beltBlue = S(0x2f7fd8, { roughness: 0.6 });
      const greenBelt = S(0x1f5a46, { roughness: 0.7 });
      const holeTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#1b1c1f'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9dcdf'; for (let y = 16; y < h; y += 32) for (let x = 16; x < w; x += 32) { g.beginPath(); g.arc(x + ((y / 32 | 0) % 2) * 10, y, 7, 0, 7); g.fill(); } }, true);
      const perfM = S(0xffffff, { map: holeTex, roughness: 0.5 });
      const moving = [];

      /* ── 하부 캐비닛: 흰 받침 + 파란 패널 + 흰 윗띠 ── */
      RB(L, 0.32, W, 0.04, whiteM, 0, 0.33, 0);
      RB(L - 0.06, TH - 0.85, W - 0.06, 0.03, blueM, 0, 0.49 + (TH - 0.85) / 2, 0);
      RB(L + 0.04, 0.38, W + 0.06, 0.05, whiteM, 0, TH - 0.19, 0);
      BX(L - 0.4, 0.02, W - 0.4, S(0xf5f6f6, { roughness: 0.4 }), 0, TH + 0.005, 0);
      [-1, 1].forEach(sg => {
        const fz = sg * (HW + 0.0);
        [-4.1, -1.3, 1.5, 4.3].forEach(x => BX(0.02, TH - 0.95, 0.02, S(0x3a74b5), x, 0.5 + (TH - 0.95) / 2, fz + sg * 0.01));
        [-4.7, -2.0, 0.8, 3.6].forEach(x => RB(0.34, 0.12, 0.06, 0.02, blackM, x, TH - 0.62, fz + sg * 0.03));
        [-3.2, 2.2].forEach(x => {                                         // 검은 핸들휠 (폭·봉투 크기 조절)
          const h = new T.Group(); h.position.set(x, TH - 0.85, fz + sg * 0.06); root.add(h);
          const ring = sh(new T.Mesh(new T.TorusGeometry(0.2, 0.045, 12, 32), blackM)); h.add(ring);
          CY(0.12, 0.12, 0.06, S(0xb9bdc1, { metalness: 0.6, roughness: 0.3 }), 0, 0, 0, 'z', h, 24);
          CY(0.035, 0.035, 0.22, blackM, 0.1, -0.12, sg * 0.12, 'z', h, 12);
        });
        [[-5.4, 0.15], [-0.4, 0.15], [5.0, 0.15]].forEach(([x]) => { CY(0.09, 0.09, 0.06, rubber, x, 0.09, sg * (HW - 0.3), 'x', root, 16); });
      });
      /* ── 투입부 끝면 (조작반) ── */
      RB(0.1, 1.0, W - 0.5, 0.03, S(0xc9cdd1, { roughness: 0.4 }), X1 + 0.05, TH - 0.85, 0.1);
      BX(0.02, 0.38, 0.5, screen, X1 + 0.11, TH - 0.85, 0.2);
      [[0.75, S(0x2fae4a)], [-0.45, red], [-0.45, S(0x2fae4a)]].forEach(([z, m], i) => CY(0.07, 0.07, 0.05, m, X1 + 0.12, TH - (i === 2 ? 1.15 : 0.7), z, 'x', root, 16));
      BX(0.02, 0.35, 0.35, S(0x7d838a), X1 + 0.08, 0.95, -1.1);
      BX(0.04, 0.12, W + 0.1, stainM, X1 + 0.1, TH - 0.05, 0);              // 스테인리스 앞 바
      RB(0.3, 0.32, 0.3, 0.03, yellowM(), X1 - 0.2, TH + 0.16, HW - 0.25);  // 비상정지 박스
      CY(0.1, 0.1, 0.12, S(0x2fae4a), X1 - 0.2, TH + 0.38, HW - 0.25, 'y', root, 20);
      function yellowM() { return S(0xf2c21b, { roughness: 0.4 }); }

      /* ── 투입대: 검은 타공판 2장 + 가운데 파란 벨트 ── */
      const IX0 = 2.7, IX1 = X1 - 0.2, icx = (IX0 + IX1) / 2, il = IX1 - IX0;
      const flips = [-1, 1].map(sg => {                                // 좌/우 접기 판 (타공판이 뒤집히며 접음)
        const pv = new T.Group(); pv.position.set(icx, TH + 0.045, sg * 0.4); root.add(pv);
        BX(il, 0.03, 1.1, perfM, 0, 0, sg * 0.55, pv);
        [-0.9, 0.9].forEach(dx => CY(0.03, 0.03, 0.12, chrome, dx, 0.02, 0, 'x', pv, 10));
        return { pv, sg };
      });
      for (let i = 0; i < 5; i++) BX(il + 2.6, 0.025, 0.11, beltBlue, icx - 1.3, TH + 0.035, -0.32 + i * 0.16);
      BX(il, 0.02, 0.75, stainM, icx, TH + 0.015, 0);
      // HMI 기둥 (뒤쪽)
      CY(0.06, 0.06, 1.3, whiteM, 3.2, TH + 0.65, -HW + 0.25, 'y', root, 16);
      const hm = new T.Group(); hm.position.set(3.2, TH + 1.55, -HW + 0.25); root.add(hm);
      RB(0.8, 0.62, 0.32, 0.04, whiteM, 0, 0, 0, hm); BX(0.55, 0.36, 0.02, screen, 0, 0.08, 0.165, hm);
      [[-0.2, S(0x2fae4a)], [0, S(0x1f5a46)], [0.2, red]].forEach(([x, m]) => CY(0.045, 0.045, 0.05, m, x, -0.2, 0.17, 'z', hm, 16));
      hm.rotation.y = 0;

      /* ── 내부 기구 (문 안쪽) ── */
      BX(7.6, 0.02, 2.6, stainM, -1.2, TH + 0.012, 0);
      for (let i = 0; i < 9; i++) BX(3.0, 0.025, 0.08, beltDark, 1.0, TH + 0.03, -0.64 + i * 0.16);   // 접는부 좁은 벨트
      BX(2.4, 0.04, 0.9, greenBelt, -1.6, TH + 0.04, 0);                     // 초록 벨트
      const head = new T.Group(); head.position.set(-1.4, TH + 1.25, -0.25); root.add(head);   // 흰 접기 헤드 박스
      RB(1.6, 0.6, 1.5, 0.08, whiteM, 0, 0, 0, head);
      [-0.5, 0.5].forEach(x => CY(0.04, 0.04, 0.8, chrome, x, -0.65, 0.4, 'y', head, 12));
      BX(1.1, 0.02, 0.8, stainM, -0.2, -1.05, 0.35, head);
      // 봉투 투입부: 스테인리스 기둥 + 투명 봉투 더미
      for (let i = 0; i < 3; i++) { RB(0.08, 0.55, 0.02, 0.01, stainM, -3.3 + i * 0.55, TH + 0.3, 0.75); RB(0.08, 0.55, 0.02, 0.01, stainM, -3.3 + i * 0.55, TH + 0.3, -0.75); }
      [-0.95, 0.95].forEach(z => BX(1.8, 0.04, 0.3, blackM, -2.75, TH + 0.03, z));
      // 케이블 체인 + 끝 브러시 갠트리
      tube([[-3.8, TH + 0.6, -1.4], [-1.5, TH + 0.6, -1.4], [-1.2, TH + 0.4, -1.4], [-1.5, TH + 0.2, -1.4], [-2.5, TH + 0.2, -1.4]], 0.06, blackM);
      [-1, 1].forEach(sg => BX(0.12, 1.1, 0.12, whiteM, -4.75, TH + 0.55, sg * 1.2));
      BX(0.2, 0.14, 2.6, alu, -4.75, TH + 1.1, 0);
      CY(0.05, 0.05, 0.45, chrome, -4.75, TH + 1.35, 0.1, 'y', root, 12);
      const brush = BX(0.06, 0.4, 0.3, blackM, -4.7, TH + 0.82, -0.2);
      for (let i = 0; i < 3; i++) BX(1.2, 0.03, 0.22, beltDark, -4.75, TH + 0.03, -0.4 + i * 0.4);
      // 배출 스테인리스 트레이
      const tr = BX(1.4, 0.04, 2.6, stainM, X0 - 0.6, TH - 0.35, 0); tr.rotation.z = 0.12;
      [-1, 1].forEach(sg => BX(1.4, 0.15, 0.04, stainM, X0 - 0.6, TH - 0.28, sg * 1.3));

      /* ── 지붕 틀 (흰 팔각 아치 4개) ── */
      const CX0 = -5.0, CX1 = 2.6, nSec = 3, secL = (CX1 - CX0) / nSec;
      const sideH = 1.0, chamf = 0.75, topY = TH + sideH + chamf, topHW = HW - chamf - 0.05;
      const archPts = [[HW, TH], [HW, TH + sideH], [topHW, topY], [-topHW, topY], [-HW, TH + sideH], [-HW, TH]];
      for (let i = 0; i <= nSec; i++) {                              // 곧은 각재로 짠 팔각 문틀
        const x = CX0 + i * secL, bt = 0.12;
        for (let k = 0; k < archPts.length - 1; k++) {
          const [z0, y0] = archPts[k], [z1, y1] = archPts[k + 1];
          const len = Math.hypot(z1 - z0, y1 - y0) + bt * 0.9;
          const bar = RB(bt, len, bt, 0.025, whiteM, x, (y0 + y1) / 2, (z0 + z1) / 2);
          bar.rotation.x = Math.atan2(z1 - z0, y1 - y0);
        }
      }
      BX(CX1 - CX0, 0.08, 0.3, whiteM, (CX0 + CX1) / 2, topY + 0.02, 0);          // 윗 능선 (경첩)

      /* ── 문 6개: 지붕 능선에서 위로 열리는 갈매기 날개 ── */
      const doors = [];
      for (let s = 0; s < nSec; s++) {
        const cx = CX0 + secL * (s + 0.5), len = secL - 0.06;
        [1, -1].forEach(sg => {
          const piv = new T.Group(); piv.position.set(cx, topY + 0.04, 0); root.add(piv);
          const d = new T.Group(); piv.add(d);
          // 윗판 (흰색) + 모서리 사선판 (흰색) + 옆 창 (주황 투명) + 아래 흰 띠
          BX(len, 0.05, topHW, hoodM, 0, 0, sg * topHW / 2, d);
          const ch = BX(len, 0.05, Math.hypot(chamf, chamf) + 0.05, hoodM, 0, -chamf / 2, sg * (topHW + chamf / 2), d); ch.rotation.x = sg * Math.PI / 4;
          const win = new T.Mesh(new T.BoxGeometry(len - 0.1, sideH - 0.12, 0.02), amberM); win.position.set(0, -chamf - sideH / 2 + 0.02, sg * (HW + 0.03)); d.add(win);
          BX(len, 0.06, 0.06, hoodM, 0, -chamf - 0.04, sg * (HW + 0.03), d);
          BX(len, 0.06, 0.06, hoodM, 0, -chamf - sideH + 0.06, sg * (HW + 0.03), d);
          [-len / 2 + 0.03, len / 2 - 0.03].forEach(ex => BX(0.05, sideH, 0.05, hoodM, ex, -chamf - sideH / 2, sg * (HW + 0.03), d));
          RB(0.32, 0.1, 0.06, 0.02, blackM, 0, -chamf - sideH + 0.2, sg * (HW + 0.07), d);   // 손잡이
          // 가스 스프링 (문에 붙어 같이 움직임)
          const gs = CY(0.03, 0.03, 0.9, blackM, len / 2 - 0.25, -0.55, sg * (topHW + 0.2), 'y', d, 10); gs.rotation.x = sg * 0.6;
          const door = { piv, sg, open: 0, target: 0, name: `${sg > 0 ? '앞' : '뒤'} ${s + 1}` };
          d.traverse(m => { if (m.isMesh) m.userData.door = door; });
          doors.push(door);
        });
      }
      doors.forEach(dr => { dr.target = dr.sg > 0 ? 1 : 0; dr.open = dr.target; });   // 기본: 앞쪽 열림, 뒤쪽 닫힘
      root.userData.doors = doors;

      /* ── 티셔츠: 좌/우 접기 → 상/하 접기 → 폴리백 투입 → 봉투째 배출 ── */
      const clothM = S(0x1e1f23, { roughness: 0.92, side: T.DoubleSide });
      const printM = S(0xc9ccd3, { roughness: 0.8, side: T.DoubleSide });
      const flat = (pts, m, p, y = 0) => {                       // (x, z) 점들로 납작한 천 조각
        const sp = new T.Shape(pts.map(([x, z]) => new T.Vector2(x, z)));
        const g = new T.ShapeGeometry(sp); g.rotateX(Math.PI / 2);
        const me = new T.Mesh(g, m); me.position.y = y; me.castShadow = true; me.receiveShadow = true; p.add(me); return me;
      };
      const SL = 0.85, FZ = 0.32, BZ = 0.66;                      // 반 길이, 접는 선, 몸판 끝
      const shirt = new T.Group(); root.add(shirt); shirt.scale.setScalar(1.2);
      const sideFlaps = [];
      const flap = (parent, sg, pts, y) => {                       // 접는 선(z=±FZ)에 경첩
        const pv = new T.Group(); pv.position.set(0, y, sg * FZ); parent.add(pv);
        flat(pts.map(([x, z]) => [x, sg * (z - FZ)]), clothM, pv);
        sideFlaps.push({ pv, sg }); return pv;
      };
      // 윗판 (목·소매 쪽, -x)
      const topH = new T.Group(); shirt.add(topH);
      flat([[0, -FZ], [0, FZ], [-SL, FZ], [-SL, 0.17], [-SL + 0.12, 0.08], [-SL + 0.14, -0.08], [-SL, -0.17], [-SL, -FZ]], clothM, topH);
      [-1, 1].forEach(sg => flap(topH, sg, [[0, FZ], [0, BZ], [-0.38, BZ], [-0.42, 1.08], [-0.72, 1.02], [-0.76, 0.6], [-SL, 0.5], [-SL, FZ]], 0.006));
      // 아랫판 (밑단 쪽, +x) — x=0 선에서 위로 접혀 올라감
      const botPiv = new T.Group(); botPiv.position.y = 0.03; shirt.add(botPiv);
      const botH = new T.Group(); botH.position.y = -0.03; botPiv.add(botH);
      flat([[0, -FZ], [SL, -FZ], [SL, FZ], [0, FZ]], clothM, botH);
      [-1, 1].forEach(sg => flap(botH, sg, [[0, FZ], [SL, FZ], [SL, BZ - 0.02], [0, BZ]], 0.006));
      // 폴리백 (투명 봉투)
      const bagG = new T.Group(); root.add(bagG); bagG.visible = false; bagG.scale.setScalar(1.2);
      const bagM = P(0xf4f9fc, { roughness: 0.05, transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide });
      const bagBody = BX(1.0, 0.14, 0.82, bagM, 0, 0.07, 0, bagG); bagBody.castShadow = false;
      const bagEdge = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.0, 0.14, 0.82)), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })); bagEdge.position.y = 0.07; bagG.add(bagEdge);
      const bagLip = new T.Mesh(new T.PlaneGeometry(0.35, 0.82), bagM); bagLip.rotation.set(-Math.PI / 2, 0, 0); bagLip.position.set(0.67, 0.005, 0); bagG.add(bagLip);
      const sealM = S(0xd8e6ee, { roughness: 0.3, transparent: true, opacity: 0.7 });
      const seal = BX(0.04, 0.15, 0.84, sealM, 0.5, 0.075, 0, bagG); seal.visible = false;

      const ease = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
      const seg = (t, a, b) => ease((t - a) / (b - a));
      const lerp = (a, b, k) => a + (b - a) * k;
      const BAGX = -3.0;
      const FOLDX = 1.0;                                             // 세로 접기 위치 (좁은 벨트 구간)
      const fpv = new T.Group(); fpv.position.set(FOLDX, TH + 0.105, 0); root.add(fpv);   // 벨트 사이에서 튀어나와 접는 판
      BX(1.05, 0.03, 1.0, S(0x2a2c31, { roughness: 0.6 }), 0.53, -0.05, 0, fpv);
      [-0.3, 0.3].forEach(z => CY(0.03, 0.03, 0.14, chrome, 0.02, -0.05, z, 'z', fpv, 10));
      const animShirt = t => {
        const c = t % 14;
        let x;
        if (c < 1.2) x = lerp(5.4, icx, seg(c, 0, 1.2));
        else if (c < 3.4) x = icx;                                     // 투입대에서 좌/우 접기
        else if (c < 4.8) x = lerp(icx, FOLDX, seg(c, 3.4, 4.8));
        else if (c < 6.6) x = FOLDX;                                   // 좁은 벨트에서 상/하 접기
        else if (c < 8.4) x = lerp(FOLDX, BAGX + SL * 0.6, seg(c, 6.6, 8.4));
        else x = BAGX + SL * 0.6;
        const side = seg(c, 1.5, 2.7), updown = seg(c, 5.0, 6.3);
        sideFlaps.forEach(({ pv, sg }) => { pv.rotation.x = -sg * side * Math.PI * 0.985; });
        const plate = c < 2.7 ? side : 1 - seg(c, 2.8, 3.4);           // 타공판은 접은 뒤 제자리로
        flips.forEach(({ pv, sg }) => { pv.rotation.x = -sg * plate * Math.PI * 0.97; });
        botPiv.rotation.z = updown * Math.PI * 0.99;                   // 벨트 쪽 판이 밑단을 들어 올려 접음
        fpv.rotation.z = (c < 6.3 ? updown : 1 - seg(c, 6.4, 7.0)) * Math.PI * 0.97;
        shirt.position.set(x, TH + 0.075 + (c < 3.4 ? 0.01 : 0), 0);
        shirt.visible = c < 12.6;
        bagG.visible = c > 6.4 && c < 13.4;
        let bx = BAGX - 0.05, by = TH + 0.06;
        seal.visible = c > 9.2;
        bagLip.scale.x = 1 - seg(c, 8.8, 9.4) * 0.9; bagLip.position.x = 0.5 + 0.17 * bagLip.scale.x;
        if (c > 9.4) {
          const k = seg(c, 9.4, 11.4); bx = lerp(BAGX - 0.05, -5.0, k);
          const d = seg(c, 11.4, 12.6); bx = lerp(bx, X0 - 0.75, d); by = lerp(TH + 0.06, TH - 0.36, d);
          shirt.position.x = bx + 0.07 + SL * 0.6; shirt.position.y = by + 0.03;
        }
        bagG.position.set(bx, by, 0);
        bagG.rotation.z = c > 11.4 ? seg(c, 11.4, 12.6) * 0.12 : 0;
        shirt.rotation.z = bagG.rotation.z;
        const fade = 1 - seg(c, 13.0, 13.4); bagM.opacity = 0.5 * fade; bagEdge.material.opacity = 0.9 * fade;
      };

      return t => {
        doors.forEach(dr => {
          dr.open += (dr.target - dr.open) * 0.12;
          dr.piv.rotation.x = -dr.sg * dr.open * 1.95;
        });
        moving.forEach(f => f(t));
        animShirt(t);
      };
    }

    /* ═════════ 7. 인솔 자동 재단·오버록 시스템 ═════════ */
    function buildInsole() {
      const L = 8.4, D = 2.9, TH = 2.2, X0 = -L / 2, X1 = L / 2, Z0 = -D / 2, Z1 = D / 2;
      const prof = S(0x1c1d20, { roughness: 0.5, metalness: 0.2 });
      const panel = S(0xb9bec4, { roughness: 0.5 });
      const cover = S(0xc7ccd1, { roughness: 0.45 });
      const board = S(0xc9a978, { roughness: 0.8 });
      const yel = S(0xf3dc1c, { roughness: 0.55 });
      const brown = S(0x8a5a32, { roughness: 0.7 });
      const copperM = S(0xc0784a, { metalness: 0.5, roughness: 0.4 });
      const goldM = S(0xd6a33a, { metalness: 0.4, roughness: 0.45 });
      const PS = 0.12;
      const bar = (x0, y0, z0, x1, y1, z1) => BX(Math.abs(x1 - x0) || PS, Math.abs(y1 - y0) || PS, Math.abs(z1 - z0) || PS, prof, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      const moving = [];

      /* 하부 프레임 (검은 프로파일) + 회색 패널 */
      const posts = [X0, X0 + 2.6, X0 + 4.3, X0 + 5.9, X1];
      posts.forEach(x => { bar(x, 0.35, Z0, x, TH, Z0); bar(x, 0.35, Z1, x, TH, Z1); });
      [0.4, TH - 0.06].forEach(y => { bar(X0, y, Z0, X1, y, Z0); bar(X0, y, Z1, X1, y, Z1); bar(X0, y, Z0, X0, y, Z1); bar(X1, y, Z0, X1, y, Z1); });
      for (let i = 0; i < posts.length - 1; i++) {
        const a = posts[i] + PS / 2, b = posts[i + 1] - PS / 2;
        BX(b - a, TH - 0.55, 0.02, panel, (a + b) / 2, 0.4 + (TH - 0.55) / 2, Z1 + 0.01);
        BX(b - a, TH - 0.55, 0.02, panel, (a + b) / 2, 0.4 + (TH - 0.55) / 2, Z0 - 0.01);
      }
      BX(0.02, TH - 0.55, D - 0.1, panel, X0 - 0.01, 0.4 + (TH - 0.55) / 2, 0);
      BX(0.02, TH - 0.55, D - 0.1, panel, X1 + 0.01, 0.4 + (TH - 0.55) / 2, 0);
      BX(0.06, 0.26, 0.012, S(0xffffff), X0 - 0.02, 1.2, 0.9).rotation.y = Math.PI / 2;
      posts.forEach(x => [Z0 + 0.1, Z1 - 0.1].forEach(z => { CY(0.06, 0.06, 0.2, steel, x, 0.22, z, 'y', root, 10); CY(0.16, 0.18, 0.12, copperM, x, 0.07, z, 'y', root, 20); }));

      /* 위 프레임 (작업 공간 둘레) + 상단 덮개 */
      const UH = TH + 0.75, TOPY = TH + 2.0;
      posts.filter((_, i) => i === 0 || i === posts.length - 1).forEach(x => { bar(x, TH, Z0, x, TOPY, Z0); bar(x, TH, Z1, x, UH, Z1); });
      bar(X0, UH, Z1, X1, UH, Z1); bar(X0, UH, Z0, X0, UH, Z1); bar(X1, UH, Z0, X1, UH, Z1);
      [X0 + 0.9, X1 - 0.9].forEach(x => bar(x, TH, Z0, x, TOPY, Z0));
      RB(L + 0.1, 0.5, 0.75, 0.08, cover, 0, TOPY + 0.2, Z0 + 0.25);                  // 긴 윗덮개
      [X0 + 1.0, X1 - 1.0].forEach(x => RB(1.9, 0.45, 0.85, 0.06, cover, x, TOPY - 0.3, Z0 + 0.75));   // 양끝 모듈 덮개
      BX(L - 0.2, 0.02, 0.02, S(0x6e7378), 0, TOPY - 0.05, Z0 + 0.63);

      /* 작업대: 가운데 나무 판 + 양쪽 공급 판 */
      const BX0 = X0 + 1.3, BX1 = X1 - 1.6;
      BX(BX1 - BX0, 0.06, D - 0.5, board, (BX0 + BX1) / 2, TH + 0.03, 0.05);
      [X0 + 0.6, X1 - 0.65].forEach(x => BX(1.1, 0.04, 1.2, S(0xd3d7db, { metalness: 0.3, roughness: 0.4 }), x, TH - 0.1, 0.35));
      // 원단 롤 더미 (노란 인솔 원단 + 갈색 심)
      [X0 + 0.6, X1 - 0.65].forEach(x => { const r = RB(0.6, 0.55, 0.95, 0.2, yel, x, TH + 0.2, 0.35); RB(0.55, 0.5, 0.9, 0.18, brown, x + 0.06, TH + 0.2, 0.35); });
      // 재단된 인솔 (노란색)
      const ins = insoleShape(1.05, 0.42);
      [[BX0 + 0.9, 0.55, 0.2], [BX0 + 2.1, 0.55, 0.1], [BX1 - 1.9, 0.45, -0.1], [BX1 - 0.8, 0.4, 0.15]].forEach(([x, z, ry]) => flatShape(ins, 0.02, yel, x, TH + 0.06, z, ry));
      const work = flatShape(insoleShape(1.3, 0.5), 0.025, S(0xd9dde0, { roughness: 0.5 }), 0, TH + 0.065, 0.55);   // 재단 중인 원단
      const rim = flatShape(insoleShape(1.36, 0.56), 0.02, yel, 0, TH + 0.06, 0.55);

      /* 가운데 X-Y 갠트리 + 재단 헤드 */
      const RY = TH + 1.15;
      BX(BX1 - BX0 + 0.6, 0.18, 0.3, alu, (BX0 + BX1) / 2, RY, Z0 + 0.5);                 // 뒤 레일
      for (let i = 0; i < 26; i++) BX(0.02, 0.1, 0.02, S(0x8a8f94), BX0 + 0.1 + i * 0.22, RY - 0.12, Z0 + 0.66);
      const gx = new T.Group(); root.add(gx);
      RB(0.55, 0.2, 1.25, 0.03, alu, 0, RY + 0.05, Z0 + 1.05, gx);                      // Y축 빔
      const head = new T.Group(); head.position.set(0, RY - 0.1, Z0 + 1.45); gx.add(head);
      RB(0.42, 0.6, 0.36, 0.03, alu, 0, -0.15, 0, head);
      CY(0.13, 0.13, 0.4, black, 0, 0.35, -0.05, 'y', head, 24);                           // 서보모터
      CY(0.18, 0.18, 0.08, black, 0.22, 0.25, -0.05, 'x', head, 24);
      const ring = sh(new T.Mesh(new T.TorusGeometry(0.25, 0.06, 10, 28, Math.PI * 1.3), black)); ring.position.set(0.35, 0.2, -0.05); ring.rotation.y = Math.PI / 2; head.add(ring);
      const spindle = RB(0.22, 0.45, 0.22, 0.03, S(0xa8adb2, { roughness: 0.4 }), 0, -0.6, 0.05, head);
      BX(0.2, 0.32, 0.05, S(0x6e7378), 0.2, -0.3, 0.12, head);
      const knife = CY(0.02, 0.02, 0.42, chrome, 0, -1.0, 0.05, 'y', head, 8);

      /* 양끝 픽업 (인솔 옮기기) */
      const pick = (x, sg) => {
        const g = new T.Group(); g.position.set(x, TH + 0.95, 0.1); root.add(g);
        BX(0.12, 0.12, 1.4, alu, 0, 0, 0, g);
        BX(0.1, 0.55, 0.1, goldM, 0, 0.3, -0.75, g);
        const arm = new T.Group(); g.add(arm);
        [-0.4, 0.4].forEach(z => { CY(0.025, 0.025, 0.5, chrome, 0, -0.25, z, 'y', arm, 8); RB(0.22, 0.12, 0.18, 0.02, black, 0, -0.55, z, arm); RB(0.24, 0.04, 0.24, 0.02, yel, 0, -0.63, z, arm); });
        moving.push(t => { const k = (Math.sin(t * 1.2 + sg) + 1) / 2; arm.position.y = -k * 0.25; g.position.x = x + sg * Math.max(0, Math.sin(t * 0.6 + sg)) * 0.6; });
      };
      pick(BX0 + 0.35, 1); pick(BX1 - 0.35, -1);

      /* 앞쪽 오버록 재봉기 + 접이 선반 */
      const OX = X0 + 5.1, OZ = Z1 + 0.6;
      BX(1.5, 0.05, 1.1, S(0xd3d7db, { metalness: 0.25, roughness: 0.4 }), OX, TH - 0.15, OZ);
      [-0.55, 0.55].forEach(dx => { const br = BX(0.06, 0.9, 0.06, prof, OX + dx, TH - 0.55, Z1 + 0.35); br.rotation.x = -0.75; });
      const ov = new T.Group(); ov.position.set(OX, TH - 0.12, OZ - 0.1); ov.rotation.y = -0.35; root.add(ov);
      RB(0.6, 0.55, 0.5, 0.05, goldM, 0, 0.28, 0, ov);
      RB(0.45, 0.35, 0.48, 0.05, copperM, -0.05, 0.7, 0, ov);
      CY(0.16, 0.16, 0.1, S(0xd9dde0), 0.36, 0.35, 0, 'x', ov, 24);
      RB(0.3, 0.25, 0.2, 0.03, S(0x8a8f94, { metalness: 0.5 }), -0.25, 0.15, 0.32, ov);
      BX(0.3, 0.02, 0.25, chrome, -0.2, 0.01, 0.35, ov);

      /* 동작: 칼 헤드가 인솔 윤곽을 따라 움직임 */
      return t => {
        const a = t * 0.9, x = Math.cos(a) * 0.62, z = 0.55 + Math.sin(a) * 0.22 * (Math.cos(a) > 0 ? 1 : 0.85);
        gx.position.x = x; head.position.z = z - 0.05;
        knife.position.y = -1.0 + Math.sin(t * 30) * 0.03;
        moving.forEach(f => f(t));
      };
    }

    const MODELS = [
      { name: '밴드 자동 재봉기', build: () => { buildBand(); return null; } },
      { name: '원단 슬리터 (롤 재단·권취기)', build: buildSlitter },
      { name: '4면 자동 봉제기', build: buildFourSide },
      { name: 'KCM-8000 직선형 4면 봉제 라인', build: buildKCM },
      { name: '롤 폴리백 자동 포장기', build: buildPolybag },
      { name: '의류 자동 접기·폴리백 포장기', build: buildFolder },
      { name: '인솔 자동 재단·오버록 시스템', build: buildInsole }
    ];
    const built = [];
    let cur = -1, update = null, VIEWS = {}, TARGET = new T.Vector3();
    const titleEl = box.querySelector('#v3dName'), countEl = box.querySelector('#v3dCount');

    const frame = (g) => {
      const bb = new T.Box3().setFromObject(g), size = bb.getSize(new T.Vector3()), c = bb.getCenter(new T.Vector3());
      const r = Math.max(size.x * 0.8, size.z * 1.2, size.y * 1.6) * 0.5;
      const d = r / Math.tan(T.MathUtils.degToRad(cam.fov / 2)) * (cam.aspect < 1.1 ? 1.25 : 0.95) / Math.min(1.6, Math.max(0.7, cam.aspect * 0.62));
      TARGET.set(c.x, c.y * 0.85, c.z);
      VIEWS = {
        home: [c.x + d * 0.62, c.y + d * 0.48, c.z + d * 0.72],
        front: [c.x, c.y + d * 0.25, c.z + d * 1.05],
        side: [c.x + d * 1.05, c.y + d * 0.25, c.z + 0.01],
        top: [c.x, c.y + d * 1.15, c.z + 0.01]
      };
      controls.minDistance = r * 0.6; controls.maxDistance = d * 3;
      const sc = sun.shadow.camera, ext = Math.max(size.x, size.z) * 0.62 + 2;
      Object.assign(sc, { left: -ext, right: ext, top: ext, bottom: -ext, far: ext * 4 + 40 });
      sc.updateProjectionMatrix();
      sun.position.set(c.x + ext * 0.7, ext * 1.6 + 8, c.z + ext * 0.8); sun.target.position.copy(c); sun.target.updateMatrixWorld();
    };

    let drawDoorUI = () => {};
    const show = (i, instant) => {
      i = (i + MODELS.length) % MODELS.length;
      if (i === cur) return;
      if (built[cur]) built[cur].g.visible = false;
      cur = i;
      if (!built[i]) {
        const g = new T.Group(); scene.add(g); root = g;
        const up = MODELS[i].build();
        built[i] = { g, up };
      }
      built[i].g.visible = true; update = built[i].up;
      frame(built[i].g);
      titleEl.textContent = MODELS[i].name; countEl.textContent = `${i + 1} / ${MODELS.length}`;
      drawDoorUI();
      if (instant) { cam.position.set(...VIEWS.home); controls.target.copy(TARGET); } else go('home');
    };


    /* ═════════ 문 열고 닫기 (문이 있는 장비) ═════════ */
    const doorUI = document.createElement('div'); doorUI.className = 'v3d-doors'; doorUI.hidden = true; box.appendChild(doorUI);
    doorUI.addEventListener('pointerdown', e => e.stopPropagation());
    const doorsNow = () => (built[cur] && built[cur].g.userData.doors) || null;
    drawDoorUI = () => {
      const ds = doorsNow(); doorUI.hidden = !ds; if (!ds) return;
      const allOpen = ds.every(d => d.target === 1);
      doorUI.innerHTML = `<div class="dl">문 열기·닫기</div><div class="dg">${ds.map((d, i) => `<button data-door="${i}" aria-pressed="${d.target === 1}">${d.name}</button>`).join('')}</div><button class="da" data-door="all">${allOpen ? '전체 닫기' : '전체 열기'}</button>`;
    };
    doorUI.addEventListener('click', e => {
      const b = e.target.closest('button[data-door]'); const ds = doorsNow(); if (!b || !ds) return;
      if (b.dataset.door === 'all') { const open = !ds.every(d => d.target === 1); ds.forEach(d => d.target = open ? 1 : 0); }
      else { const d = ds[+b.dataset.door]; d.target = d.target ? 0 : 1; }
      drawDoorUI();
    });
    const ray = new T.Raycaster(), ptr = new T.Vector2(); let downAt = null;
    const pick = e => {
      const ds = doorsNow(); if (!ds) return null;
      const r = renderer.domElement.getBoundingClientRect();
      ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ptr, cam);
      const hit = ray.intersectObject(built[cur].g, true).find(h => h.object.userData.door);
      return hit ? hit.object.userData.door : null;
    };
    renderer.domElement.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY]; });
    renderer.domElement.addEventListener('pointerup', e => {
      if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
      const d = pick(e); if (d) { d.target = d.target ? 0 : 1; drawDoorUI(); }
    });
    renderer.domElement.addEventListener('pointermove', e => { if (e.buttons) return; renderer.domElement.style.cursor = pick(e) ? 'pointer' : ''; });

    /* ═════════ 카메라 · 조작 ═════════ */
    let anim = null;
    const go = name => {
      const from = cam.position.clone(), to = new T.Vector3(...VIEWS[name]);
      const ft = controls.target.clone();
      const t0 = performance.now();
      anim = now => {
        const k = Math.min((now - t0) / 800, 1), e = 1 - Math.pow(1 - k, 3);
        cam.position.lerpVectors(from, to, e); controls.target.lerpVectors(ft, TARGET, e);
        if (k >= 1) anim = null;
      };
    };
    const zoom = f => {
      const d = cam.position.clone().sub(controls.target);
      const len = Math.min(controls.maxDistance, Math.max(controls.minDistance, d.length() * f));
      cam.position.copy(controls.target).add(d.setLength(len));
    };

    const spinBtn = box.querySelector('[data-v=spin]');
    const ctl = box.querySelector('.v3d-ctl');
    ctl.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const v = b.dataset.v;
      if (v === 'in') zoom(0.8);
      else if (v === 'out') zoom(1.25);
      else if (v === 'spin') { controls.autoRotate = !controls.autoRotate; spinBtn.setAttribute('aria-pressed', controls.autoRotate); }
      else if (v === 'reset') go('home');
      else go(v);
    });
    ctl.addEventListener('pointerdown', e => e.stopPropagation());
    box.querySelectorAll('.v3d-nav').forEach(b => {
      b.addEventListener('pointerdown', e => e.stopPropagation());
      b.addEventListener('click', () => show(cur + +b.dataset.nav));
    });
    if (MODELS.length < 2) { box.querySelectorAll('.v3d-nav').forEach(b => b.style.display = 'none'); countEl.style.display = 'none'; }
    box.tabIndex = 0;
    box.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); show(cur + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); show(cur - 1); } });

    controls.addEventListener('start', () => {
      hint.classList.add('off');
      if (controls.autoRotate) { controls.autoRotate = false; spinBtn.setAttribute('aria-pressed', 'false'); }
    });
    setTimeout(() => hint.classList.add('off'), 6000);

    const fit = () => {
      const w = box.clientWidth, h = box.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false); cam.aspect = w / h;
      cam.fov = w / h < 1.1 ? 46 : 32;
      cam.updateProjectionMatrix();
      if (built[cur]) frame(built[cur].g);
    };
    const ro = new ResizeObserver(fit); ro.observe(box); fit();

    let visible = true;
    const vis = new IntersectionObserver(es => { visible = es[0].isIntersecting; });
    vis.observe(box);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { controls.autoRotate = false; spinBtn.setAttribute('aria-pressed', 'false'); }

    const loop = now => {
      requestAnimationFrame(loop);
      if (!visible) return;
      if (anim) anim(now);
      if (update) update(now / 1000);
      controls.update();
      renderer.render(scene, cam);
    };
    show(0, true);
    requestAnimationFrame(loop);
    loadEl.remove();
  }
})();
