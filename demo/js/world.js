/* 학교 세계(코드로 그린 도트): 본관 단면(5층+옥상, 층마다 겉벽/안쪽), 정문 장면(교장선생님), 옥상 장면,
 * 층 배치도(2026 교육과정운영계획서 부록 '교실 및 특별실 배치도'), 두루마리, 효과, 소리.
 * 그림 파일 없이 캔버스에 칸을 찍어 그린다. 움직임 줄이기 설정이면 효과를 줄인다. */
(function () {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hash = n => { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); return (n ^ (n >>> 15)) >>> 0; };
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  const rgbOf = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  function painter(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
    const put = (x, y, col) => { x = Math.round(x); y = Math.round(y); if (!col || x < 0 || y < 0 || x >= w || y >= h) return; const [r, gg, b] = rgbOf(col); const i = (y * w + x) * 4; d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255; };
    const rect = (x0, y0, x1, y1, col) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, col); };
    return { put, rect, c, done: () => { g.putImageData(img, 0, 0); return c; } };
  }
  const sleep = ms => new Promise(r => setTimeout(r, RM ? Math.min(ms, 60) : ms));
  // 캔버스를 기기 화소 정수배로 키우기
  function fitInt(cv, maxW, maxH) {
    const dpr = devicePixelRatio || 1, s = Math.max(1, Math.floor(Math.min(maxW / cv.width, maxH / cv.height) * dpr));
    cv.style.width = cv.width * s / dpr + 'px'; cv.style.height = cv.height * s / dpr + 'px'; return s / dpr;
  }
  function sky(p, w, h, cols, band) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = Math.min(cols.length - 1, y / band); let i = Math.floor(v); if (v - i > BAYER[y & 3][x & 3] / 16) i++; p.put(x, y, cols[Math.min(cols.length - 1, i)]); }
  }
  function cloud(p, x0, y0, w) {
    for (let y = 0; y < 6; y++) for (let x = 0; x < w; x++) {
      const cx = x - w / 2, r = (w / 2) * (1 - Math.abs(y - 3) / 4);
      if (Math.abs(cx) < r) p.put(x0 + x, y0 + y, y >= 4 ? '#d6ebf9' : '#ffffff');
    }
  }
  function tree(p, cx, base, r) {
    for (let y = base - r - 2; y <= base; y++) p.put(cx, y, '#6b4a2e');
    for (let y = -r * 2; y <= 0; y++) for (let x = -r; x <= r; x++) {
      const d = (x * x) / (r * r) + ((y + r) * (y + r)) / (r * r); if (d > 1) continue;
      let c = (x + y) < -r * .6 ? '#9be06e' : (x - y) > r * 1.2 ? '#4f9e3c' : '#6cc04a';
      if (hash(x * 31 + y * 17 + cx) % 7 === 0) c = '#5aae42';
      p.put(cx + x, base - r - 2 + y, c);
    }
  }

  /* ═════════ 1. 본관 단면 160×112 ═════════ */
  const BW = 160, BH = 112;
  const fTop = n => 100 - 16 * n;               // n층 위쪽 줄(1~5층), 옥상 = 16~19
  const LB = [10, 22, 34, 46, 58], RB = [92, 104, 116, 128, 140];   // 칸(교실 창) 왼쪽 x
  const PIL = [8, 20, 32, 44, 56, 68, 90, 102, 114, 126, 138, 150];
  const brick = (x, y) => { const h = hash(x * 7 + y * 131); return h % 6 === 0 ? '#6a3125' : h % 13 === 0 ? '#8d4636' : '#7b3a2c'; };
  function facade(n) {
    const p = painter(BW, 16);
    for (let x = 8; x <= 151; x++) for (let y = 0; y < 16; y++) {
      if (x >= 70 && x <= 89) continue;
      p.put(x, y, y === 0 ? '#efede4' : y === 1 ? '#cfcac0' : brick(x, y + n * 16));
    }
    for (const b of LB.concat(RB)) {
      p.rect(b + 1, 4, b + 8, 4, '#e4edf3'); p.rect(b + 1, 5, b + 8, 9, '#5f87a9'); p.rect(b + 1, 5, b + 8, 5, '#7fa3c2');
      p.rect(b + 4, 5, b + 5, 9, '#e4edf3'); p.rect(b + 1, 10, b + 8, 10, '#efede4');
      p.put(b + 2, 6, '#a9c6dd'); p.put(b + 7, 7, '#a9c6dd');
    }
    for (const x of PIL) { p.rect(x, 0, x, 15, '#e2dfd4'); p.rect(x + 1, 0, x + 1, 15, '#cfcac0'); }
    // 가운데 계단 탑(밝은 돌 + 세로 유리)
    p.rect(70, 0, 89, 15, '#d9d2c3'); p.rect(70, 0, 70, 15, '#bdb6a8'); p.rect(89, 0, 89, 15, '#bdb6a8'); p.rect(70, 0, 89, 0, '#efede4');
    if (n === 1) {
      p.rect(64, 0, 95, 2, '#626b78'); p.rect(64, 3, 95, 3, '#3d4450');
      p.rect(73, 5, 86, 15, '#8a8f98'); p.rect(74, 6, 85, 15, '#3a4a5a'); p.rect(79, 6, 80, 15, '#8a8f98');
      p.put(75, 8, '#7fa3c2'); p.put(82, 9, '#7fa3c2'); p.rect(66, 4, 67, 15, '#efede4'); p.rect(92, 4, 93, 15, '#efede4');
    } else {
      p.rect(75, 2, 84, 14, '#8a8f98'); p.rect(76, 3, 83, 13, '#4f6f8c');
      for (let i = 0; i < 6; i++) p.put(77 + i, 12 - i * 2, '#a9c6dd');
      p.rect(76, 8, 83, 8, '#8a8f98');
    }
    return p.done();
  }
  function interior(n) {
    const p = painter(BW, 16);
    p.rect(8, 0, 151, 0, '#efede4'); p.rect(8, 1, 151, 1, '#cfcac0');
    p.rect(8, 2, 151, 12, '#efe6d0'); p.rect(8, 2, 151, 2, '#ddd2b8');
    for (let x = 12; x < 150; x += 8) p.put(x, 3, '#fff6c8');
    p.rect(8, 13, 151, 15, '#c9a46a'); p.rect(8, 13, 151, 13, '#b08a50');
    for (let x = 10; x < 150; x += 6) p.put(x, 14, '#d8b680');
    for (const x of PIL) if (x !== 68 && x !== 90) p.rect(x, 2, x + 1, 12, '#d8ccb0');
    for (const b of LB.concat(RB)) {
      p.rect(b + 3, 5, b + 6, 12, '#8a5a3b'); p.rect(b + 4, 6, b + 5, 7, '#cfe8f7'); p.put(b + 6, 9, '#f0c04a');
      p.rect(b + 2, 4, b + 7, 4, n === 5 ? '#6fb3d9' : '#2f7d73');       // 교실 팻말
    }
    // 계단
    p.rect(70, 2, 89, 12, '#d8ccb0');
    for (let i = 0; i < 8; i++) { p.rect(71 + i * 2, 12 - i, 72 + i * 2, 12 - i, '#a3a19a'); p.rect(71 + i * 2, 13 - i, 72 + i * 2, 12, '#8a877f'); }
    p.rect(71, 5, 88, 5, '#6b4a2e');
    return p.done();
  }
  function shell() {
    const p = painter(BW, BH);
    sky(p, BW, BH, ['#3d8fe0', '#55a3eb', '#71b9f2', '#8fcdf6', '#b3e0fa'], 22);
    cloud(p, 14, 6, 22); cloud(p, 118, 3, 28); cloud(p, 96, 12, 14);
    // 옥상 난간 + 계단 탑 지붕
    p.rect(8, 16, 151, 19, '#cfcac0'); p.rect(8, 16, 151, 16, '#efede4');
    for (let x = 8; x <= 151; x += 3) p.put(x, 15, '#efede4');
    p.rect(70, 4, 89, 19, '#d9d2c3'); p.rect(70, 4, 89, 5, '#efede4'); p.rect(70, 6, 70, 19, '#bdb6a8'); p.rect(89, 6, 89, 19, '#bdb6a8');
    p.rect(76, 8, 83, 15, '#4f6f8c'); p.rect(79, 8, 80, 15, '#8a8f98');
    p.rect(84, 0, 84, 4, '#8a8f98'); p.rect(85, 0, 88, 2, '#d9534a'); p.put(85, 1, '#f0c04a');
    // 땅
    ['#a7acb4', '#c2c6cc', '#d4d7dc', '#c2c6cc', '#b5bac1'].forEach((c, j) => p.rect(0, 100 + j, BW - 1, 100 + j, c));
    for (let y = 105; y < BH; y++) for (let x = 0; x < BW; x++) p.put(x, y, (hash(x * 13 + y * 7) % 9 === 0) ? '#5aa440' : (((x >> 3) + (y >> 1)) & 1 ? '#7cc753' : '#86cd5c'));
    p.rect(72, 100, 87, 104, '#efede4'); p.rect(70, 104, 89, 104, '#cfcac0');
    tree(p, 3, 101, 5); tree(p, 156, 101, 5); tree(p, 160, 99, 4);
    return p.done();
  }
  function roofTop() {
    const p = painter(BW, 20);
    p.rect(8, 16, 151, 19, '#b8bcc2');
    for (let x = 10; x < 150; x += 6) p.rect(x, 17, x + 2, 18, '#c9cdd3');
    return p.done();
  }

  // 건물 그리기 + 움직임. el: 캔버스를 담을 곳
  function Building(holder) {
    const cv = document.createElement('canvas'); cv.width = BW; cv.height = BH; cv.className = 'bld-cv';
    holder.appendChild(cv);
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    const SH = shell(), FA = [null], IN = [null];
    for (let n = 1; n <= 5; n++) { FA.push(facade(n)); IN.push(interior(n)); }
    const RT = roofTop();
    const st = { active: 0, alpha: [1, 1, 1, 1, 1, 1], dim: 0, me: null, x: 76, y: fTop(1) + 1, dir: 'front', f: 0, walking: false, mark: {} };
    let raf = 0, last = 0;
    function render(now) {
      const tgt = n => st.active === n ? 0.15 : 1;
      let moving = false;
      for (let n = 1; n <= 5; n++) { const a = st.alpha[n], t = tgt(n); if (Math.abs(a - t) > 0.01) { st.alpha[n] = a + (t - a) * (RM ? 1 : 0.18); moving = true; } else st.alpha[n] = t; }
      const dt = st.active ? 1 : 0; if (Math.abs(st.dim - dt) > 0.01) { st.dim += (dt - st.dim) * 0.2; moving = true; } else st.dim = dt;
      g.clearRect(0, 0, BW, BH); g.drawImage(SH, 0, 0);
      if (st.active === 6) g.drawImage(RT, 0, 0);
      for (let n = 1; n <= 5; n++) {
        const y = fTop(n);
        if (st.alpha[n] < 1) g.drawImage(IN[n], 0, y);
        g.globalAlpha = st.alpha[n]; g.drawImage(FA[n], 0, y); g.globalAlpha = 1;
        if (st.dim > 0 && st.active !== n) { g.fillStyle = `rgba(26,18,48,${0.38 * st.dim})`; g.fillRect(8, y, 144, 16); }
        const mk = st.mark[n]; if (mk) { g.fillStyle = mk; g.fillRect(4, y + 5, 3, 6); }
      }
      if (st.active >= 1 && st.active <= 5) { const y = fTop(st.active); g.fillStyle = '#f0b429'; g.fillRect(7, y - 1, 146, 1); g.fillRect(7, y + 16, 146, 1); g.fillRect(7, y, 1, 16); g.fillRect(152, y, 1, 16); }
      if (st.active === 6) { g.fillStyle = '#f0b429'; g.fillRect(7, 14, 146, 1); g.fillRect(7, 20, 146, 1); }
      if (st.me) { const fr = st.walking ? Math.floor(now / 140) % 4 : 0; Sprites.draw(g, Sprites.mini(Object.assign({}, st.me, { dir: st.dir, f: fr })), st.x, st.y); }
      return moving || st.walking;
    }
    function loop(now) { raf = 0; if (!cv.isConnected) return; const more = render(now); if (more) raf = requestAnimationFrame(loop); }
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    function tween(x1, y1, ms, dir) {
      return new Promise(res => {
        const x0 = st.x, y0 = st.y, t0 = performance.now(); st.dir = dir || st.dir; st.walking = true;
        const step = now => { const k = RM ? 1 : Math.min(1, (now - t0) / ms); st.x = Math.round(x0 + (x1 - x0) * k); st.y = Math.round(y0 + (y1 - y0) * k); if (k < 1 && cv.isConnected) requestAnimationFrame(step); else { st.walking = false; kick(); res(); } };
        requestAnimationFrame(step); kick();
      });
    }
    const floorY = n => n === 6 ? 4 : n === 0 ? 92 : fTop(n) + 1;
    return {
      cv, st,
      set(o) { Object.assign(st, o); kick(); },
      focus(n) { st.active = n; kick(); },
      place(n, x = 76) { st.x = x; st.y = floorY(n); kick(); },
      mark(n, col) { st.mark[n] = col; kick(); },
      // n층 → m층 계단으로 걸어 오르내리기(가운데 계단 탑)
      async climb(n, m) {
        if (!RM) { await tween(76, st.y, 200, 'back'); }
        const dir = m > n ? 'back' : 'front';
        for (let k = n; k !== m; k += m > n ? 1 : -1) { const nx = k + (m > n ? 1 : -1); await tween(76, floorY(nx), 520, dir); if (SFX.on) sfx('step'); }
        st.dir = 'front'; kick();
      },
      async enterFrom(outsideX = 30) { st.x = outsideX; st.y = 92; st.dir = 'side'; kick(); await tween(76, 92, 900, 'side'); await tween(76, floorY(1), 400, 'back'); st.dir = 'front'; kick(); },
      fit(maxW, maxH) { return fitInt(cv, maxW, maxH); },
      floorRect(n) { return n === 6 ? { y: 10, h: 12 } : { y: fTop(n), h: 16 }; },
      size: { w: BW, h: BH },
    };
  }

  /* ═════════ 2. 정문 장면 160×100 ═════════ */
  function gateBG() {
    const p = painter(160, 100);
    sky(p, 160, 100, ['#5aa7ee', '#71b9f2', '#8fcdf6', '#b3e0fa', '#d3eefc'], 12);
    cloud(p, 10, 6, 26); cloud(p, 104, 10, 20); cloud(p, 136, 4, 16);
    // 먼 산
    for (let x = 0; x < 160; x++) { const h = 34 + Math.round(5 * Math.sin(x / 17) + 3 * Math.sin(x / 7 + 1)); for (let y = h; y < 44; y++) p.put(x, y, y === h ? '#8fb8a6' : '#a3c7b6'); }
    // 본관(멀리): 5층 + 가운데 탑
    const bx0 = 22, bx1 = 137, top = 17, base = 50;
    for (let x = bx0; x <= bx1; x++) for (let y = top; y <= base; y++) p.put(x, y, y === top ? '#efede4' : brick(x, y));
    for (let x = bx0; x <= bx1; x += 6) for (let y = top; y <= base; y++) p.put(x, y, '#e2dfd4');
    for (let f = 0; f < 5; f++) { const y = base - 4 - f * 6; for (let x = bx0 + 2; x < bx1; x += 6) { p.rect(x, y, x + 2, y + 1, '#5f87a9'); p.put(x, y, '#a9c6dd'); } p.rect(bx0, y + 3, bx1, y + 3, '#cfcac0'); }
    p.rect(72, 11, 87, 50, '#d9d2c3'); p.rect(72, 11, 87, 11, '#efede4'); p.rect(77, 13, 82, 44, '#4f6f8c'); for (let y = 15; y < 44; y += 6) p.rect(77, y, 82, y, '#8a8f98');
    p.rect(70, 44, 89, 45, '#626b78'); p.rect(76, 46, 83, 50, '#3a4a5a'); p.rect(86, 5, 86, 11, '#8a8f98'); p.rect(87, 5, 90, 7, '#d9534a');
    [[10, 52, 6], [20, 53, 5], [140, 52, 6], [151, 53, 5], [60, 53, 4], [100, 53, 4]].forEach(a => tree(p, ...a));
    // 운동장·길
    for (let y = 51; y < 100; y++) for (let x = 0; x < 160; x++) p.put(x, y, (((x >> 4) + (y >> 2)) & 1) ? '#86cd5c' : '#7cc753');
    for (let y = 51; y < 100; y++) { const half = 6 + (y - 51) * 0.45; for (let x = Math.round(80 - half); x <= Math.round(79 + half); x++) p.put(x, y, (y + (x >> 2)) % 7 === 0 ? '#b5bac1' : '#c2c6cc'); }
    // 담장 + 정문 기둥 + 학교 이름판
    for (let x = 0; x < 160; x++) { if (x > 54 && x < 105) continue; p.rect(x, 62, x, 67, x % 8 === 0 ? '#bdb6a8' : '#d9d2c3'); p.put(x, 61, '#efede4'); }
    for (const [a, b] of [[46, 55], [104, 113]]) { p.rect(a, 46, b, 76, '#cfc8b8'); p.rect(a, 46, b, 47, '#efede4'); p.rect(a, 48, a, 76, '#efede4'); p.rect(b, 48, b, 76, '#a39c8c'); for (let y = 52; y < 76; y += 5) p.rect(a + 1, y, b - 1, y, '#bdb6a8'); }
    p.rect(47, 52, 54, 64, '#3d4450'); p.rect(48, 53, 53, 63, '#24407a'); for (let y = 55; y < 62; y += 2) p.rect(49, y, 52, y, '#f0c04a');
    // 앞길(인도)
    for (let y = 76; y < 100; y++) for (let x = 0; x < 160; x++) if (y > 76 + Math.abs(x - 80) * 0 && (y < 84)) p.put(x, y, (x + y) % 9 === 0 ? '#a7acb4' : '#b5bac1');
    p.rect(0, 76, 159, 76, '#8f949c');
    for (let y = 84; y < 100; y++) for (let x = 0; x < 160; x++) p.put(x, y, hash(x * 3 + y * 11) % 11 === 0 ? '#5aa440' : '#6ab845');
    tree(p, 14, 96, 6); tree(p, 148, 97, 6);
    return p.done();
  }
  function roofBG() {
    const p = painter(160, 100);
    sky(p, 160, 100, ['#2a2160', '#4a3d86', '#8378c2', '#e0907a', '#f6c48a', '#ffe8a8'], 11);
    for (let i = 0; i < 18; i++) { const x = hash(i * 7) % 160, y = hash(i * 13) % 30; p.put(x, y, i % 3 ? '#fdf8ea' : '#ffe08a'); }
    // 먼 도시와 산
    for (let x = 0; x < 160; x++) { const h = 50 + Math.round(6 * Math.sin(x / 19) + 3 * Math.sin(x / 6)); for (let y = h; y < 66; y++) p.put(x, y, '#6a5a9c'); }
    for (let i = 0; i < 16; i++) { const x0 = i * 10 + (hash(i) % 4), w = 5 + hash(i * 3) % 5, h = 6 + hash(i * 5) % 12; p.rect(x0, 66 - h, x0 + w, 65, '#4a3d86'); for (let y = 66 - h + 2; y < 64; y += 3) for (let x = x0 + 1; x < x0 + w; x += 2) if (hash(x * y) % 3 === 0) p.put(x, y, '#ffe08a'); }
    // 옥상 바닥 + 난간
    for (let y = 66; y < 100; y++) for (let x = 0; x < 160; x++) p.put(x, y, (((x >> 3) + (y >> 2)) & 1) ? '#b8bcc2' : '#c9cdd3');
    p.rect(0, 66, 159, 66, '#efede4'); for (let x = 0; x < 160; x += 6) p.rect(x, 58, x, 66, '#efede4'); p.rect(0, 58, 159, 58, '#efede4'); p.rect(0, 62, 159, 62, '#d9d2c3');
    // 바닥 문양(전직의 원)
    for (let a = 0; a < 64; a++) { const t = a / 64 * Math.PI * 2; p.put(80 + Math.round(Math.cos(t) * 30), 86 + Math.round(Math.sin(t) * 8), '#f0b429'); p.put(80 + Math.round(Math.cos(t) * 22), 86 + Math.round(Math.sin(t) * 6), '#ffe08a'); }
    return p.done();
  }

  // 장면 플레이어: 배경 + 배우들(학생·교장선생님) + 말풍선 없는 간단한 컷
  function Scene(holder, bgFn) {
    const cv = document.createElement('canvas'); cv.width = 160; cv.height = 100; cv.className = 'cut-cv'; holder.appendChild(cv);
    const g = cv.getContext('2d'), BG = bgFn();
    const actors = [];
    let raf = 0, fx = [];
    function render(now) {
      g.imageSmoothingEnabled = false; g.drawImage(BG, 0, 0);
      actors.slice().sort((a, b) => a.y - b.y).forEach(a => {
        if (a.hidden) return;
        const fr = a.walking ? Math.floor(now / 130) % 4 : (a.pose === 'wave' ? Math.floor(now / 300) % 2 : 0);
        const bob = !a.walking && a.pose === 'idle' && Math.floor(now / 600) % 2 ? 1 : 0;
        if (a.kind === 'hat') {   // 길잡이 모자(로그인 화면의 그 모자): 공중에 둥둥
          g.globalAlpha = a.alpha == null ? 1 : a.alpha;
          Sprites.draw(g, Pixel.makeHat(Pixel.FACE[a.face] || Pixel.FACE.idle), a.x, a.y + (RM ? 0 : [0, -1, -2, -1][Math.floor(now / 260) % 4]));
          g.globalAlpha = 1; return;
        }
        const img = a.kind === 'principal' ? Sprites.principal(a.pose, fr) : Sprites.student(Object.assign({}, a.me, { dir: a.dir, pose: a.walking ? 'walk' : a.pose, f: fr }));
        g.globalAlpha = a.alpha == null ? 1 : a.alpha;
        Sprites.draw(g, img, a.x, a.y + bob, 1, a.flip);
        g.globalAlpha = 1;
        if (a.say) { g.fillStyle = '#fdf8ea'; g.fillRect(a.x + 4, a.y - 9, 9, 7); g.fillStyle = '#1a1230'; g.fillRect(a.x + 6, a.y - 6, 1, 1); g.fillRect(a.x + 8, a.y - 6, 1, 1); g.fillRect(a.x + 10, a.y - 6, 1, 1); g.fillRect(a.x + 6, a.y - 2, 2, 1); }
      });
      fx = fx.filter(p => { p.t++; p.x += p.vx; p.y += p.vy; p.vy += 0.08; g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); return p.t < p.life; });
    }
    function loop(now) { if (!cv.isConnected) { raf = 0; return; } raf = requestAnimationFrame(loop); render(now); }
    raf = requestAnimationFrame(loop);
    function add(a) { const o = Object.assign({ x: 0, y: 0, dir: 'front', pose: 'idle', walking: false }, a); actors.push(o); return o; }
    function walk(a, x1, y1, ms, dir) {
      return new Promise(res => {
        const x0 = a.x, y0 = a.y, t0 = performance.now(); a.walking = true; if (dir) a.dir = dir; a.flip = dir === 'side' && x1 < x0;
        const step = now => { const k = RM ? 1 : Math.min(1, (now - t0) / ms); a.x = x0 + (x1 - x0) * k; a.y = y0 + (y1 - y0) * k; if (k < 1 && cv.isConnected) requestAnimationFrame(step); else { a.walking = false; res(); } };
        requestAnimationFrame(step);
      });
    }
    function sparkle(x, y, n = 18, cols = ['#ffe08a', '#f0b429', '#fdf8ea']) { if (RM) return; for (let i = 0; i < n; i++) fx.push({ x, y, vx: (Math.random() - .5) * 1.6, vy: -Math.random() * 1.8, c: cols[i % cols.length], t: 0, life: 24 + Math.random() * 16 }); }
    return { cv, add, walk, sparkle, fit: (w, h) => fitInt(cv, w, h) };
  }

  /* ═════════ 3. 층 배치도(계획서 부록 8, 28칸 기준) ═════════ */
  // 칸: [이름, 너비, 종류] 종류: room·class·stair·cstair·void·ev·wc
  const N = (a) => a.map(x => typeof x === 'number' ? ['', x, 'void'] : x);
  const FLOORS = {
    2: { name: '2층', grade: 1,
      n: N([['계단', 1, 'stair'], ['화장실', 1, 'wc'], ['자료실', 1, 'room'], ['교직원 휴게실', 1, 'room'], 8, ['서버실', 1, 'room'], ['계단', 2, 'cstair'], ['학생 선도실', 1, 'room'], ['E/V', 1, 'ev'], 7, ['수학교실 2', 2, 'room'], ['화장실', 1, 'wc'], ['계단', 1, 'stair']]),
      s: N([['국어교실 2', 2, 'room'], ['1-9', 2, 'class'], ['1-8', 2, 'class'], ['1-7', 2, 'class'], ['1-6', 2, 'class'], ['1-5', 2, 'class'], ['자치 회의실', 1, 'room'], ['1학년 홈베이스(한별)', 3, 'room'], ['1학년 교무실', 2, 'room'], ['1-4', 2, 'class'], ['1-3', 2, 'class'], ['1-2', 2, 'class'], ['1-1', 2, 'class'], ['외국어교실 2', 2, 'room']]) },
    3: { name: '3층', grade: 2,
      n: N([['계단', 1, 'stair'], ['화장실', 1, 'wc'], ['진로교실', 2, 'room'], 8, ['교사 휴게실', 1, 'room'], ['계단', 2, 'cstair'], ['평가 관리실', 1, 'room'], ['E/V', 1, 'ev'], 7, ['수학교실 3', 2, 'room'], ['화장실', 1, 'wc'], ['계단', 1, 'stair']]),
      s: N([['국어교실 3', 2, 'room'], ['2-9', 2, 'class'], ['2-8', 2, 'class'], ['2-7', 2, 'class'], ['2-6', 2, 'class'], ['2-5', 2, 'class'], ['소강의실 3', 1, 'room'], ['2학년 홈베이스(가온누리)', 3, 'room'], ['2학년 교무실', 2, 'room'], ['2-4', 2, 'class'], ['2-3', 2, 'class'], ['2-2', 2, 'class'], ['2-1', 2, 'class'], ['사회교실 3', 2, 'room']]) },
    4: { name: '4층', grade: 3,
      n: N([['계단', 1, 'stair'], ['화장실', 1, 'wc'], ['사회교실 4', 2, 'room'], 8, ['교사 휴게실', 1, 'room'], ['계단', 2, 'cstair'], ['진학 상담실', 1, 'room'], ['E/V', 1, 'ev'], 7, ['수학교실 4', 2, 'room'], ['화장실', 1, 'wc'], ['계단', 1, 'stair']]),
      s: N([['국어교실 4', 2, 'room'], ['3-9', 2, 'class'], ['3-8', 2, 'class'], ['3-7', 2, 'class'], ['3-6', 2, 'class'], ['3-5', 2, 'class'], ['소강의실 4', 1, 'room'], ['3학년 홈베이스(아람)', 3, 'room'], ['3학년 교무실', 2, 'room'], ['3-4', 2, 'class'], ['3-3', 2, 'class'], ['3-2', 2, 'class'], ['3-1', 2, 'class'], ['외국어교실 4', 2, 'room']]) },
    5: { name: '5층', grade: 0,
      n: N([['계단', 1, 'stair'], ['컴퓨터실', 3, 'room'], 8, ['통합과학 준비실', 1, 'room'], ['계단', 2, 'cstair'], ['지구과학 준비실', 1, 'room'], ['E/V', 1, 'ev'], 7, ['음악실', 3, 'room'], ['계단', 1, 'stair']]),
      s: N([['물리학실', 3, 'room'], ['물리학 준비실', 1, 'room'], ['화학 준비실', 1, 'room'], ['화학실', 3, 'room'], ['생명과학 준비실', 1, 'room'], ['생명과학실', 3, 'room'], ['지구과학실', 2, 'room'], ['미술실', 2, 'room'], ['미술 준비실', 1, 'room'], ['도서실', 4, 'room'], ['열람실', 1, 'room'], ['다목적교실', 6, 'room']]) },
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // roles: { 방이름: { kind: skill|info|joint|save|goal|up|record, no, label, sub, state } }
  function floorHTML(n, roles) {
    const F = FLOORS[n]; if (!F) return '';
    const cell = ([nm, u, k], side) => {
      if (k === 'void') return `<div class="fp-void" style="--u:${u}"></div>`;
      const r = k === 'cstair' ? roles.__stair : roles[nm];
      if (!r) return `<div class="fp-room k-${k}" style="--u:${u}"><span>${esc(nm)}</span></div>`;
      return `<button type="button" class="fp-room k-${k} on r-${r.kind} ${r.state || ''}" style="--u:${u}" data-room="${esc(k === 'cstair' ? '__stair' : nm)}" data-side="${side}">
        ${r.no ? `<i class="no">${r.no}</i>` : ''}<span class="rn">${esc(r.label || nm)}</span>${r.sub ? `<small>${r.sub}</small>` : ''}${r.badge ? `<b class="bd">${r.badge}</b>` : ''}</button>`;
    };
    return `<div class="fplan" data-floor="${n}">
      <div class="fp-row fp-n">${F.n.map(c => cell(c, 'n')).join('')}</div>
      <div class="fp-corr"><span>${esc(F.name)} 복도</span></div>
      <div class="fp-row fp-s">${F.s.map(c => cell(c, 's')).join('')}</div>
      <canvas class="walker" width="16" height="24" aria-hidden="true"></canvas></div>`;
  }
  // 배치도 위 걷는 학생: 복도를 따라 방 문 앞까지 → 방으로 들어감
  function Walker(plan, me) {
    const cv = plan.querySelector('.walker'), g = cv.getContext('2d');
    let pos = null, dir = 'front', flip = false, walking = false, raf = 0;
    const vertical = () => getComputedStyle(plan).getPropertyValue('--vert').trim() === '1';
    function draw(now) {
      g.clearRect(0, 0, 16, 24);
      const fr = walking ? Math.floor(now / 130) % 4 : 0;
      Sprites.draw(g, Sprites.student(Object.assign({}, me, { dir, pose: walking ? 'walk' : 'idle', f: fr })), 0, 0, 1, flip);
      if (walking) raf = requestAnimationFrame(draw); else raf = 0;
    }
    function put(x, y) { pos = { x, y }; cv.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; }
    function corridor() { const c = plan.querySelector('.fp-corr').getBoundingClientRect(), p = plan.getBoundingClientRect(); return { x: c.left - p.left, y: c.top - p.top, w: c.width, h: c.height }; }
    function spot(btn) {
      const b = btn.getBoundingClientRect(), p = plan.getBoundingClientRect(), c = corridor(), W = cv.offsetWidth, H = cv.offsetHeight;
      if (vertical()) return { door: { x: c.x + c.w / 2 - W / 2, y: b.top - p.top + b.height / 2 - H / 2 }, axis: 'y' };
      return { door: { x: b.left - p.left + b.width / 2 - W / 2, y: c.y + c.h / 2 - H / 2 - 4 }, axis: 'x' };
    }
    async function go(to, ms) {
      walking = true; if (!raf) raf = requestAnimationFrame(draw);
      const from = pos || to, d = Math.hypot(to.x - from.x, to.y - from.y), dur = RM ? 0 : Math.min(1400, Math.max(250, d * (ms || 4)));
      cv.style.transition = `transform ${dur}ms linear`; put(to.x, to.y);
      await sleep(dur); walking = false; cv.style.transition = ''; requestAnimationFrame(draw);
    }
    return {
      // 처음 자리: 가운데 계단 앞
      placeAt(btn) { const s = spot(btn); dir = btn.dataset.side === 'n' ? 'back' : 'front'; flip = false; put(s.door.x, s.door.y); requestAnimationFrame(draw); },
      home() { const st = plan.querySelector('[data-room="__stair"]') || plan.querySelector('.k-cstair'); if (!st) return; const s = spot(st); dir = 'front'; flip = false; put(s.door.x, s.door.y); requestAnimationFrame(draw); },
      async walkTo(btn) {
        const s = spot(btn), v = vertical();
        if (!pos) this.home();
        dir = v ? (s.door.y < pos.y ? 'back' : 'front') : 'side'; flip = !v && s.door.x < pos.x;
        await go(s.door); dir = btn.dataset.side === 'n' ? (v ? 'side' : 'back') : (v ? 'side' : 'front'); flip = v && btn.dataset.side === 'n';
        requestAnimationFrame(draw);
      },
    };
  }

  /* ═════════ 4. 두루마리 그림(막대·종이) ═════════ */
  function scrollArt() {
    // 나무 막대(가운데 이어 붙임) + 양 끝 손잡이
    const mid = painter(4, 12); mid.rect(0, 2, 3, 9, '#b07a3c'); mid.rect(0, 2, 3, 2, '#5c3a20'); mid.rect(0, 3, 3, 3, '#e0a868'); mid.rect(0, 4, 3, 4, '#c98a4a'); mid.rect(0, 8, 3, 8, '#8a5a30'); mid.rect(0, 9, 3, 9, '#5c3a20'); mid.put(1, 6, '#a06a3c');
    const knob = flip => { const k = painter(8, 12); const X = x => flip ? 7 - x : x;
      for (let y = 0; y < 12; y++) for (let x = 0; x < 8; x++) { const e = y === 0 || y === 11 || x === 0; k.put(X(x), y, e ? '#4a2e1c' : x < 3 ? '#a06a3c' : '#7a4f36'); }
      k.put(X(1), 2, '#e0a868'); k.put(X(2), 2, '#e0a868'); k.put(X(1), 3, '#e0a868'); k.rect(X(7) < X(5) ? X(7) : X(5), 2, X(7) < X(5) ? X(5) : X(7), 9, '#b07a3c'); return k.done(); };
    const paper = painter(16, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const h = hash(x * 31 + y * 7); paper.put(x, y, h % 11 === 0 ? '#ecd7a6' : h % 17 === 0 ? '#f8ebc8' : '#f3e2b8'); }
    const R = document.documentElement.style;
    R.setProperty('--rodM', `url(${mid.done().toDataURL()})`); R.setProperty('--rodL', `url(${knob(false).toDataURL()})`); R.setProperty('--rodR', `url(${knob(true).toDataURL()})`); R.setProperty('--paperTex', `url(${paper.done().toDataURL()})`);
  }
  // 창(.sheet)을 두루마리처럼 펼치기: 위아래 막대가 가운데에서 벌어지며 글이 나온다
  function unroll(box) {
    if (!box) return;
    box.classList.remove('unroll'); void box.offsetWidth;
    if (!box.querySelector(':scope > .rod')) box.insertAdjacentHTML('afterbegin', '<i class="rod top" aria-hidden="true"></i><i class="rod bot" aria-hidden="true"></i>');
    box.style.setProperty('--h', box.offsetHeight + 'px');
    if (!RM) box.classList.add('unroll');
    sfx('scroll');
  }

  /* ═════════ 5. 효과 ═════════ */
  function burst(x, y, cols = ['#ffe08a', '#f0b429', '#fdf8ea', '#9be06e']) {
    if (RM) return;
    const cv = document.createElement('canvas'), S = 3; cv.width = 80; cv.height = 80; cv.className = 'fx-burst';
    cv.style.left = (x - 40 * S / 2) + 'px'; cv.style.top = (y - 40 * S / 2) + 'px'; cv.style.width = cv.style.height = 80 * S / 2 + 'px';
    document.body.appendChild(cv);
    const g = cv.getContext('2d'), ps = Array.from({ length: 26 }, (_, i) => { const a = i / 26 * Math.PI * 2; return { x: 40, y: 40, vx: Math.cos(a) * (1.2 + Math.random()), vy: Math.sin(a) * (1.2 + Math.random()), c: cols[i % cols.length] }; });
    let t = 0;
    (function step() { g.clearRect(0, 0, 80, 80); ps.forEach(p => { p.x += p.vx; p.y += p.vy; p.vx *= .93; p.vy *= .93; g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), t < 10 ? 2 : 1, t < 10 ? 2 : 1); }); if (++t < 26) requestAnimationFrame(step); else cv.remove(); })();
  }
  // 스킬 습득 연출: 가운데에 아이콘 + 빛줄기 + '스킬 습득!'
  function skillFx(iconHTML, name, sub, kind = 'learn') {
    sfx(kind === 'learn' ? 'learn' : 'unlearn');
    const el = document.createElement('div'); el.className = 'fx-skill ' + kind; el.setAttribute('role', 'status');
    el.innerHTML = `<div class="rays" aria-hidden="true"></div><div class="ico">${iconHTML}</div><b>${kind === 'learn' ? '스킬 습득!' : '스킬 해제'}</b><span>${esc(name)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}`;
    document.body.appendChild(el);
    if (kind === 'learn') { const r = el.querySelector('.ico').getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2); }
    setTimeout(() => el.classList.add('out'), RM ? 700 : 1000); setTimeout(() => el.remove(), RM ? 900 : 1400);
  }
  // 층 이름 띠(예: '3층 · 2학년 스킬 수련장')
  function banner(text, sub) {
    const el = document.createElement('div'); el.className = 'fx-banner'; el.innerHTML = `<b>${esc(text)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`;
    document.body.appendChild(el); setTimeout(() => el.classList.add('out'), RM ? 900 : 1500); setTimeout(() => el.remove(), RM ? 1100 : 2000);
  }

  /* ═════════ 6. 소리(짧은 8비트 효과음, 기본은 끔) ═════════ */
  const SFX = { on: false, ctx: null };
  try { SFX.on = localStorage.getItem('iq-sound') === '1'; } catch (e) { /* 저장 못 해도 됨 */ }
  const SOUNDS = {
    step: [['square', [[180, .03]], .04]],
    select: [['square', [[660, .04], [880, .05]], .06]],
    learn: [['square', [[523, .06], [659, .06], [784, .06], [1047, .14]], .07], ['triangle', [[262, .32]], .08]],
    unlearn: [['square', [[660, .06], [494, .06], [330, .12]], .05]],
    scroll: [['noise', [[0, .18]], .05], ['triangle', [[220, .05], [330, .08]], .04]],
    door: [['triangle', [[140, .06], [90, .1]], .1]],
    levelup: [['square', [[392, .08], [523, .08], [659, .08], [784, .08], [1047, .25]], .07], ['triangle', [[196, .5]], .08]],
    bow: [['triangle', [[440, .08], [660, .12]], .06]],
  };
  function sfx(name) {
    if (!SFX.on || !SOUNDS[name]) return;
    try {
      const ac = SFX.ctx || (SFX.ctx = new (window.AudioContext || window.webkitAudioContext)()); if (ac.state === 'suspended') ac.resume();
      for (const [type, notes, vol] of SOUNDS[name]) {
        let t = ac.currentTime + 0.01;
        for (const [f, d] of notes) {
          const gn = ac.createGain(); gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + d); gn.connect(ac.destination);
          if (type === 'noise') { const b = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length); const s = ac.createBufferSource(); s.buffer = b; s.connect(gn); s.start(t); }
          else { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(gn); o.start(t); o.stop(t + d); }
          t += d;
        }
      }
    } catch (e) { /* 소리 못 내도 진행 */ }
  }
  function setSound(on) { SFX.on = !!on; try { localStorage.setItem('iq-sound', on ? '1' : '0'); } catch (e) { /* */ } if (on) sfx('select'); }

  /* ═════════ 7. 능력치 그림(6각형) ═════════ */
  // vals: [{ k: '국어', v: 0~1 }], over: 두 번째 다각형(선만)
  function radar(cv, vals, over, cols = { fill: '#e0505a', line: '#f0b429', grid: '#cfc4a4', text: '#1a1230' }) {
    const W = 64, H = 64; cv.width = W; cv.height = H;
    const g = cv.getContext('2d'); g.clearRect(0, 0, W, H);
    const cx = 32, cy = 33, R = 24, n = vals.length;
    const pt = (i, r) => [Math.round(cx + Math.sin(i / n * Math.PI * 2) * r), Math.round(cy - Math.cos(i / n * Math.PI * 2) * r)];
    const line = (a, b, c) => { let [x0, y0] = a; const [x1, y1] = b, dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; g.fillStyle = c; for (;;) { g.fillRect(x0, y0, 1, 1); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } };
    for (const k of [1, .66, .33]) for (let i = 0; i < n; i++) line(pt(i, R * k), pt(i + 1, R * k), cols.grid);
    for (let i = 0; i < n; i++) line([cx, cy], pt(i, R), cols.grid);
    const poly = (vs, c, fill) => {
      const ps = vs.map((v, i) => pt(i, Math.max(.08, v.v) * R));
      if (fill) { g.fillStyle = fill; g.beginPath(); ps.forEach((p, i) => i ? g.lineTo(p[0] + .5, p[1] + .5) : g.moveTo(p[0] + .5, p[1] + .5)); g.closePath(); g.fill(); }
      ps.forEach((p, i) => line(p, ps[(i + 1) % ps.length], c));
    };
    if (vals) poly(vals, cols.fill, cols.fill + 'aa');
    if (over) poly(over, cols.line);
    return cv;
  }

  window.World = { Building, Scene, gateBG, roofBG, FLOORS, floorHTML, Walker, scrollArt, unroll, burst, skillFx, banner, sfx, setSound, get sound() { return SFX.on; }, radar, fitInt, sleep, RM };
})();
