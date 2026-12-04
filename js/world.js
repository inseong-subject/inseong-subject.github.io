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
    const lw = cv.__lw || cv.width, lh = cv.__lh || cv.height;   // 매끄럽게 다듬은 캔버스(HiView)는 원래 크기로 계산
    const dpr = devicePixelRatio || 1, s = Math.max(1, Math.floor(Math.min(maxW / lw, maxH / lh) * dpr));
    cv.style.width = lw * s / dpr + 'px'; cv.style.height = lh * s / dpr + 'px';
    if (cv.__lw) cv.style.imageRendering = s % HI === 0 ? '' : 'auto';   // 다듬은 점 하나가 화면 점 몇 개로 딱 나뉘지 않으면 부드럽게 늘림
    return s / dpr;
  }
  /* 도트 점 1/4(선생님이 고른 ③): 그림은 지금처럼 작은 캔버스에 그리고, 화면에 낼 때만 Scale2x를 두 번 해서
   * 점을 4배 잘게 나누며 계단 같은 가장자리를 매끄럽게 잇는다. 그림 코드는 그대로 둔다. */
  const HI = 4;
  function scale2x(s, w, h, o) {
    const W2 = w * 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, E = s[i], B = y ? s[i - w] : E, H = y < h - 1 ? s[i + w] : E, D = x ? s[i - 1] : E, F = x < w - 1 ? s[i + 1] : E;
      let e0 = E, e1 = E, e2 = E, e3 = E;
      if (B !== H && D !== F) { if (D === B) e0 = D; if (B === F) e1 = F; if (D === H) e2 = D; if (H === F) e3 = F; }
      const j = y * 2 * W2 + x * 2; o[j] = e0; o[j + 1] = e1; o[j + W2] = e2; o[j + W2 + 1] = e3;
    }
    return o;
  }
  // cv: 화면에 보이는 캔버스(처음 width·height = 그림 크기). 돌려주는 g에 그리고 present()로 내보낸다.
  function HiView(cv) {
    const lw = cv.width, lh = cv.height, lc = document.createElement('canvas'); lc.width = lw; lc.height = lh;
    cv.width = lw * HI; cv.height = lh * HI; cv.__lw = lw; cv.__lh = lh;
    const g = lc.getContext('2d', { willReadFrequently: true }), vg = cv.getContext('2d'), img = vg.createImageData(lw * HI, lh * HI), out = new Uint32Array(img.data.buffer);
    const mid = new Uint32Array(lw * lh * 4), prev = new Uint32Array(lw * lh); let first = true;
    g.imageSmoothingEnabled = false;
    return { g, present() {
      const cur = new Uint32Array(g.getImageData(0, 0, lw, lh).data.buffer);
      if (!first) { let same = true; for (let i = 0; i < cur.length; i++) if (cur[i] !== prev[i]) { same = false; break; } if (same) return; }   // 그림이 그대로면 다시 다듬지 않음
      first = false; prev.set(cur); scale2x(scale2x(cur, lw, lh, mid), lw * 2, lh * 2, out); vg.putImageData(img, 0, 0);
    } };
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
    for (let x = 8; x <= 151; x++) for (let y = 0; y < 16; y++) p.put(x, y, brick(x, y + n * 16));
    // 흰 창틀 가로 창(가운데 칸도 창)
    for (const b of LB.concat(RB, [70, 80])) {
      const w = b >= 70 && b <= 80 ? 8 : 9;
      p.rect(b + 1, 4, b + w - 1, 9, '#eef0ee'); p.rect(b + 2, 5, b + w - 2, 8, '#7f9db6');
      p.rect(b + Math.floor(w / 2), 5, b + Math.floor(w / 2), 8, '#eef0ee'); p.rect(b + 2, 6, b + w - 2, 6, '#eef0ee');
      p.rect(b, 10, b + w, 10, '#f4f2ea'); p.put(b + 3, 7, '#b7cde0');
    }
    // 진한 벽돌 기둥 + 층마다 흰 띠
    for (const x of PIL) { p.rect(x, 0, x, 15, '#5b2a20'); p.rect(x + 1, 0, x + 1, 15, '#4a2219'); p.rect(x - 1, 0, x + 2, 0, '#efede4'); p.rect(x - 1, 1, x + 2, 1, '#cfcac0'); }
    if (n === 1) {
      // 돌로 쌓은 성문 같은 중앙 현관: 위 성벽 + 뾰족 아치 2개 + 종려나무 + 사자
      for (let x = 61; x <= 98; x++) for (let y = 3; y <= 15; y++) { const row = (y - 3) >> 1, mort = (y & 1) && ((x + row * 3) % 6 === 0); p.put(x, y, mort ? '#b5b3aa' : stoneC(x, y)); }
      for (let x = 60; x <= 99; x++) { p.put(x, 3, '#e2e0d8'); if ((x - 60) % 4 < 2) { p.put(x, 1, '#e8e6de'); p.put(x, 2, '#d0cec5'); } }
      for (const c of [71, 88]) for (let x = c - 5; x <= c + 5; x++) { const t = 7 + Math.round(Math.abs(x - c) * 0.6); for (let y = t; y <= 15; y++) p.put(x, y, Math.abs(x - c) >= 5 || y === t ? '#e6e4dc' : y === t + 1 ? '#2e343a' : '#3b4249'); }
      for (const x of [57, 101]) { p.rect(x, 6, x, 15, '#6b4a2e'); [[-2, -1], [-1, -2], [0, -2], [1, -2], [2, -1], [-3, 0], [3, 0]].forEach(([dx, dy]) => p.put(x + dx, 6 + dy, '#3f7a3a')); }
      for (const [x, r] of [[52, false], [103, true]]) { p.rect(x, 13, x + 4, 15, '#c6c4bb'); p.rect(x, 11, x + 4, 12, '#ebe6d8'); p.put(r ? x + 4 : x, 10, '#d8d0bc'); p.put(r ? x + 3 : x + 1, 10, '#d8d0bc'); }
    }
    return p.done();
  }
  function interior(n) {
    const p = painter(BW, 16);
    // 흰 벽 + 아래 연회색, 짙은 회색 복도 바닥
    p.rect(8, 0, 151, 1, '#f0efea'); p.rect(8, 2, 151, 7, '#f4f3ef'); p.rect(8, 8, 151, 12, '#d9d9d5'); p.rect(8, 8, 151, 8, '#c9c9c4');
    p.rect(8, 13, 151, 15, '#5c6067'); p.rect(8, 13, 151, 13, '#1d1f22');
    for (let x = 12; x < 150; x += 8) p.put(x, 1, '#fffbe6');
    for (const b of LB.concat(RB)) {
      p.rect(b + 2, 4, b + 4, 12, '#c47a3a'); p.rect(b + 2, 4, b + 4, 4, '#a8632c'); p.put(b + 3, 6, '#e6f2f8'); p.put(b + 3, 7, '#e6f2f8'); p.put(b + 4, 9, '#5a4a40');   // 주황 나무 문 + 작은 창
      p.rect(b + 6, 3, b + 8, 6, '#b8742f'); p.rect(b + 7, 4, b + 7, 5, '#dff0f6'); p.rect(b + 6, 4, b + 6, 5, '#dff0f6');                 // 나무틀 창
      p.rect(b + 1, 2, b + 4, 2, n === 5 ? '#6fb3d9' : '#3c9a4a');                                                         // 초록 반 팻말
    }
    // 가운데: 계단 앞 나무 바닥 + 테라조 계단 + 손잡이
    p.rect(68, 13, 91, 15, '#9a7a58'); for (let x = 69; x < 91; x += 3) p.put(x, 14, '#b08f68');
    p.rect(70, 2, 89, 12, '#eeede8');
    for (let i = 0; i < 8; i++) { p.rect(71 + i * 2, 12 - i, 72 + i * 2, 12 - i, '#cfcdc6'); p.rect(71 + i * 2, 13 - i, 72 + i * 2, 12, '#b9b7b0'); }
    for (let i = 0; i < 9; i++) p.put(71 + i * 2, 9 - i, '#a7adb3');
    p.rect(84, 2, 88, 5, '#7a6a4a'); p.rect(85, 3, 87, 4, '#5f7a5a');                                                     // 층참 액자
    return p.done();
  }
  function shell() {
    const p = painter(BW, BH);
    sky(p, BW, BH, ['#3d8fe0', '#55a3eb', '#71b9f2', '#8fcdf6', '#b3e0fa'], 22);
    cloud(p, 14, 6, 22); cloud(p, 118, 3, 28); cloud(p, 96, 12, 14);
    // 지붕: 흰 성벽 난간 + 가운데 높은 부분 + 기둥 위 작은 탑
    p.rect(60, 12, 99, 19, '#7b3a2c'); for (let x = 60; x <= 99; x++) { p.put(x, 12, '#efede4'); p.put(x, 13, '#cfcac0'); if (x % 3 === 0) p.put(x, 11, '#efede4'); }
    for (let x = 8; x <= 151; x++) { p.put(x, 17, '#efede4'); p.put(x, 18, '#efede4'); p.put(x, 19, '#cfcac0'); if (x % 3 === 0) p.put(x, 16, '#efede4'); }
    for (const x of PIL) { p.rect(x - 1, 11, x + 1, 19, '#5b2a20'); p.rect(x + 2, 11, x + 2, 19, '#4a2219'); p.rect(x - 2, 9, x + 3, 10, '#efede4'); p.rect(x - 2, 10, x + 3, 10, '#cfcac0'); p.put(x - 2, 8, '#efede4'); p.put(x, 8, '#efede4'); p.put(x + 1, 8, '#efede4'); p.put(x + 3, 8, '#efede4'); }
    // 땅: 길 + 잔디 + 다듬은 소나무
    ['#a7acb4', '#c2c6cc', '#d4d7dc', '#c2c6cc', '#b5bac1'].forEach((c, j) => p.rect(0, 100 + j, BW - 1, 100 + j, c));
    for (let y = 105; y < BH; y++) for (let x = 0; x < BW; x++) p.put(x, y, (hash(x * 13 + y * 7) % 9 === 0) ? '#5aa440' : (((x >> 3) + (y >> 1)) & 1 ? '#7cc753' : '#86cd5c'));
    p.rect(66, 100, 93, 101, '#e1e2df'); p.rect(64, 102, 95, 103, '#c9cbc8'); for (let x = 70; x <= 89; x += 2) p.put(x, 100, '#e2b93b');
    for (const [cx, b] of [[3, 104], [154, 104], [158, 106]]) {
      p.rect(cx, b - 7, cx, b, '#5a4030');
      for (let i = 0; i < 2; i++) for (let dx = -3 + i; dx <= 3 - i; dx++) { p.put(cx + dx, b - 3 - i * 4, '#4b8a3c'); p.put(cx + dx, b - 4 - i * 4, dx % 2 ? '#7fb35a' : '#4b8a3c'); }
    }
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
    const HV = HiView(cv), g = HV.g;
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
      HV.present();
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

  /* ═════════ 2. 중앙 현관 장면 160×100 (사진 참고: docs/학교_모습_정리.md) ═════════ */
  // 작은 그림 조각들
  const stoneC = (x, y) => { const h = hash(x * 17 + y * 59); return h % 5 === 0 ? '#c4c2b9' : h % 11 === 0 ? '#dcdad2' : '#d0cec5'; };
  function stoneWall(p, x0, y0, x1, y1) {   // 밝은 회색 돌 쌓기(엇갈린 줄눈)
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const row = Math.floor((y - y0) / 4), mortar = (y - y0) % 4 === 3 || (x + (row & 1) * 5) % 10 === 0;
      p.put(x, y, mortar ? '#b5b3aa' : stoneC(x, y));
    }
  }
  function topiary(p, cx, base, w, layers) {  // 층층이 다듬은 소나무
    p.rect(cx, base - layers * 6, cx + 1, base, '#5a4030');
    for (let i = 0; i < layers; i++) {
      const yc = base - 4 - i * 6, rw = Math.max(3, w - i * 2) + (i === 0 ? 1 : 0), ox = (i % 2 ? 2 : -2);
      for (let y = -3; y <= 2; y++) for (let x = -rw; x <= rw; x++) {
        if ((x * x) / (rw * rw) + (y * y) / 9 > 1) continue;
        let c = y <= -2 ? '#7fb35a' : y >= 1 ? '#2f5e2c' : '#4b8a3c';
        if (hash(x * 13 + y * 7 + cx * 3 + i) % 6 === 0) c = '#3c7333';
        p.put(cx + ox + x, yc + y, c);
      }
    }
  }
  function palm(p, x, top, base) {          // 종려나무: 가는 줄기 + 부채 잎
    for (let y = top; y <= base; y++) { p.put(x, y, (y & 1) ? '#6b4a2e' : '#7d5a3a'); p.put(x + 1, y, '#5a3d26'); }
    const fr = [[-6, -2], [-5, -4], [-3, -5], [0, -6], [3, -5], [5, -4], [6, -2], [-6, 1], [6, 1], [-4, 2], [4, 2]];
    for (const [dx, dy] of fr) { const n = Math.max(Math.abs(dx), Math.abs(dy)); for (let k = 1; k <= n; k++) p.put(x + Math.round(dx * k / n), top + Math.round(dy * k / n), k > n - 2 ? '#5e9a46' : '#3f7a3a'); }
  }
  function cycad(p, cx, base, white, sm) {    // 소철 화분: 갈색 큰 화분, 또는 푸른 무늬 흰 도자기 작은 화분
    const s = sm ? 0.6 : 1, pw = sm ? 2 : 3, ph = sm ? 4 : 5;
    p.rect(cx - pw, base - ph, cx + pw, base, white ? '#e8edf0' : '#8a4a2e'); p.rect(cx - pw - 1, base - ph - 1, cx + pw + 1, base - ph - 1, white ? '#f6f8f9' : '#a35e3a');
    if (white) { p.put(cx - 1, base - ph + 2, '#3f63a8'); p.put(cx, base - ph + 1, '#3f63a8'); p.put(cx + 1, base - ph + 2, '#3f63a8'); p.put(cx, base - 1, '#6f8fc8'); }
    p.rect(cx - pw, base, cx + pw, base, '#5a4a40');
    const fr = [[-6, -4], [-5, -8], [-2, -10], [2, -10], [5, -8], [6, -4], [0, -11]];
    for (const [dx, dy] of fr) for (let k = 1; k <= 6; k++) { const x = cx + Math.round(dx * s * k / 6), y = base - ph - 2 + Math.round(dy * s * k / 6); p.put(x, y, '#3f7a3a'); if (k > 2) p.put(x + (dx > 0 ? 1 : -1), y + 1, '#5e9a46'); }
  }
  // 돌 사자(해태): 받침대 위에 엎드려 얼굴은 앞을 봄. 곱슬 갈기 + 부릅뜬 눈 + 송곳니 보이는 벌린 입. 20×15칸
  function lion(p, x, y, headRight) {
    const C = { O: '#6e685c', M: '#d2c9b2', m: '#a59c86', k: '#7f7868', L: '#efebdf', S: '#c4bcaa', E: '#2f2822', N: '#7a7264', T: '#7a3a30', W: '#fffbea' };
    const P = (dx, dy, c) => p.put(headRight ? x + dx : x + 19 - dx, y + dy, C[c]);
    // 몸통(엎드림) + 꼬리
    for (let dy = 6; dy <= 13; dy++) for (let dx = 1; dx <= 12; dx++) { const ex = (dx - 6.5) / 6, ey = (dy - 10) / 4; if (ex * ex + ey * ey <= 1) P(dx, dy, dy >= 12 ? 'S' : dy === 6 || dx === 1 ? 'O' : 'L'); }
    P(0, 6, 'k'); P(0, 7, 'k'); P(1, 5, 'k'); P(2, 4, 'm'); P(3, 4, 'm');   // 말린 꼬리 끝(털)
    for (let dx = 3; dx <= 10; dx += 3) P(dx, 12, 'm');                 // 뒷다리 주름
    // 앞발 두 개(앞으로 뻗음)
    for (const fx of [10, 15]) { for (let dx = fx; dx <= fx + 3; dx++) { P(dx, 13, 'L'); P(dx, 14, 'O'); } P(fx + 1, 13, 'S'); P(fx + 3, 13, 'S'); }
    // 갈기(둥근 곱슬)
    const cx = 13.5, cy = 6.2;
    for (let dy = -1; dy <= 13; dy++) for (let dx = 6; dx <= 20; dx++) {
      const d = Math.hypot(dx - cx, dy - cy); if (d > 6.6) continue;
      const curl = d > 5.4 ? ((dx + dy) % 2 ? 'k' : 'm') : (hash(dx * 5 + dy * 11) % 4 === 0 ? 'm' : 'M');
      if (dx <= 19) P(dx, dy, curl);
    }
    // 얼굴
    for (let dy = 2; dy <= 11; dy++) for (let dx = 9; dx <= 18; dx++) { const ex = (dx - cx) / 3.9, ey = (dy - 6.8) / 4.2; if (ex * ex + ey * ey <= 1) P(dx, dy, 'L'); }
    P(11, 4, 'S'); P(12, 4, 'S'); P(15, 4, 'S'); P(16, 4, 'S');          // 찡그린 눈썹
    P(12, 5, 'E'); P(15, 5, 'E'); P(11, 5, 'W'); P(16, 5, 'W');          // 부릅뜬 눈
    P(13, 7, 'N'); P(14, 7, 'N'); P(13, 6, 'S'); P(14, 6, 'S');          // 코
    P(12, 8, 'W'); P(15, 8, 'W'); for (let dx = 12; dx <= 15; dx++) P(dx, 9, 'T'); P(13, 8, 'T'); P(14, 8, 'T'); P(12, 10, 'W'); P(15, 10, 'W'); P(13, 10, 'O'); P(14, 10, 'O');   // 송곳니 + 벌린 입
    P(10, 7, 'S'); P(17, 7, 'S');                                       // 볼 그늘
  }
  function gateBG() {
    const p = painter(160, 100);
    p.rect(0, 0, 159, 99, '#55585d');   // 빈 칸이 없게 먼저 칠함(장면을 바꿀 때 앞 그림이 비치지 않게)
    sky(p, 160, 20, ['#8cc8f0', '#a7d6f4', '#c3e4f8'], 6);
    // 본관 벽돌 + 기둥(흰 띠) + 지붕 성벽 + 작은 탑
    for (let x = 0; x < 160; x++) for (let y = 10; y <= 62; y++) p.put(x, y, brick(x, y));
    for (let x = 0; x < 160; x++) { p.put(x, 10, '#efede4'); p.put(x, 11, '#cfcac0'); if (x % 3 === 0) p.put(x, 9, '#efede4'); }
    const GP = [2, 24, 46, 114, 136, 158];
    for (let f = 0; f < 4; f++) {
      const wy = 14 + f * 12;
      for (let b = 0; b < GP.length - 1; b++) {
        const x0 = GP[b] + 4, x1 = GP[b + 1] - 3; if (x1 - x0 < 6) continue;
        p.rect(x0, wy, x1, wy + 6, '#eef0ee'); p.rect(x0 + 1, wy + 1, x1 - 1, wy + 5, '#7f9db6');
        for (let x = x0 + 4; x < x1; x += 4) p.rect(x, wy + 1, x, wy + 5, '#eef0ee');
        p.rect(x0 + 1, wy + 3, x1 - 1, wy + 3, '#eef0ee'); p.rect(x0 - 1, wy + 7, x1 + 1, wy + 7, '#f4f2ea');
        p.put(x0 + 2, wy + 2, '#b7cde0'); p.put(x0 + 6, wy + 4, '#b7cde0');
      }
    }
    for (const x of GP) {
      p.rect(x - 2, 4, x + 1, 62, '#5b2a20'); p.rect(x + 1, 4, x + 1, 62, '#4a2219');
      for (let y = 21; y < 62; y += 12) { p.rect(x - 3, y, x + 2, y, '#efede4'); p.rect(x - 3, y + 1, x + 2, y + 1, '#cfcac0'); }
      p.rect(x - 3, 3, x + 2, 4, '#efede4'); p.put(x - 3, 2, '#efede4'); p.put(x, 2, '#efede4'); p.put(x + 2, 2, '#efede4');
    }
    // 종려나무(현관 양옆, 뒤쪽)
    palm(p, 26, 30, 62); palm(p, 133, 28, 62);
    // 돌 현관: 성벽 + 받침 돌 + 돌 벽 + 뾰족 아치 2개
    stoneWall(p, 34, 31, 125, 64);
    for (let x = 32; x <= 127; x++) { p.put(x, 30, '#e2e0d8'); p.put(x, 31, '#c4c2b9'); }
    for (let x = 32; x <= 127; x++) { const m = (x - 32) % 9; if (m < 6) { p.rect(x, 22, x, 29, m === 0 ? '#e8e6de' : m === 5 ? '#b9b7ae' : stoneC(x, 22)); } else p.rect(x, 26, x, 29, '#c9c7be'); }
    for (let x = 32; x <= 127; x++) p.put(x, 22, '#eceae2');
    for (let x = 35; x < 125; x += 4) { p.rect(x, 32, x + 1, 34, '#e2e0d8'); p.put(x + 1, 34, '#a9a79e'); }
    for (const c of [58, 102]) {
      for (let x = c - 13; x <= c + 13; x++) {
        const tOut = 38 + Math.round(Math.abs(x - c) * 0.55), tIn = tOut + 2;
        for (let y = tOut; y <= 62; y++) {
          const edge = Math.abs(x - c) >= 12 || y < tIn;
          if (edge) p.put(x, y, '#e6e4dc');
          else { const gl = (x - c + 13) % 9; p.put(x, y, y < tIn + 3 ? ((x & 1) ? '#9a7550' : '#7f5e3e') : gl === 0 ? '#9aa3ab' : (x + y) % 7 === 0 ? '#5d6a75' : '#3b4249'); }
        }
      }
      p.rect(c - 10, 52, c + 10, 52, '#9aa3ab'); p.put(c - 1, 55, '#cfd5da'); p.put(c + 1, 55, '#cfd5da');
    }
    // 현관 바닥 + 화분(소철)
    p.rect(30, 63, 129, 64, '#8d9096'); for (let x = 44; x <= 116; x += 2) p.put(x, 63, '#e2b93b');
    cycad(p, 38, 63); cycad(p, 44, 63, true, true); cycad(p, 77, 63); cycad(p, 84, 63, true, true); cycad(p, 116, 63, true, true); cycad(p, 122, 63);
    // 돌계단 3단
    [['#e1e2df', '#c9cbc8'], ['#d6d7d4', '#bcbebb'], ['#cbccc9', '#aeb0ad']].forEach(([t, r], i) => {
      const y = 65 + i * 3, x0 = 30 - i * 3, x1 = 129 + i * 3; p.rect(x0, y, x1, y, t); p.rect(x0, y + 1, x1, y + 2, r);
    });
    for (let x = 30; x <= 129; x++) p.put(x, 65, (x >> 1) % 2 ? '#e2b93b' : '#2b2b2b');   // 맨 위 계단 끝 노랑·검정 미끄럼 방지 줄
    // 사자 받침대 + 돌 사자
    for (const [x0, right] of [[10, false], [134, true]]) {
      stoneWall(p, x0, 52, x0 + 16, 73); p.rect(x0 - 1, 51, x0 + 17, 52, '#e2e0d8');
      lion(p, x0 - 2, 37, right);
    }
    // 아스팔트 + 흰 가장자리 선 + 노란 점자 블록(ㄱ자)
    for (let y = 74; y < 100; y++) for (let x = 0; x < 160; x++) { const h = hash(x * 3 + y * 101); p.put(x, y, h % 9 === 0 ? '#63666b' : h % 13 === 0 ? '#4a4d52' : '#55585d'); }
    for (let x = 0; x < 160; x++) { p.put(x, 74, '#6e7176'); if (x % 8 < 5) p.put(x, 76, '#e8e8e4'); }
    for (let y = 77; y <= 92; y++) for (let x = 64; x <= 69; x++) p.put(x, y, (x + y) % 2 ? '#e2b93b' : '#c99f2a');
    for (let y = 87; y <= 92; y++) for (let x = 0; x <= 63; x++) p.put(x, y, (x + y) % 2 ? '#e2b93b' : '#c99f2a');
    // 앞쪽 다듬은 소나무(양 끝)
    topiary(p, 3, 86, 7, 4); topiary(p, 155, 88, 7, 4);
    for (const bx of [16, 143]) { p.rect(bx, 80, bx + 1, 86, '#26375e'); p.rect(bx, 82, bx + 1, 82, '#e8e8e4'); p.put(bx, 80, '#3a4f80'); p.rect(bx, 87, bx + 1, 87, '#3a3d42'); }   // 남색 차량 막이 기둥(흰 띠)
    return p.done();
  }
  // 현관 안(로비): 테라조 바닥, 둥근 돌기둥, 금색 격자 벽과 큰 화면, 왼쪽 안쪽 계단
  function lobbyBG() {
    const p = painter(160, 100);
    p.rect(0, 0, 159, 99, '#f0efea');
    // 천장(움푹한 사각 + 작은 조명)
    p.rect(0, 0, 159, 20, '#eeeeea');
    for (const [a, b] of [[30, 70], [92, 140]]) { p.rect(a, 3, b, 12, '#f8f8f5'); p.rect(a, 12, b, 13, '#d6d6d0'); p.rect(a + 6, 5, b - 6, 9, '#ffffff'); }
    for (let x = 12; x < 160; x += 22) { p.rect(x, 16, x + 2, 16, '#cfcfc8'); p.put(x + 1, 17, '#fff8d8'); }
    // 왼쪽 벽: 나무 벽 + 산수화
    p.rect(0, 20, 30, 70, '#a08466'); for (let x = 3; x < 30; x += 6) p.rect(x, 20, x, 70, '#8c7055');
    p.rect(2, 30, 24, 52, '#f2efe6'); p.rect(2, 30, 24, 30, '#8a4a2e'); p.rect(2, 52, 24, 52, '#8a4a2e');
    for (let x = 4; x <= 22; x++) { const h = 44 - Math.round(7 * Math.abs(Math.sin(x / 3.2)) + (x % 5 === 0 ? 3 : 0)); for (let y = h; y <= 50; y++) p.put(x, y, y === h ? '#3c3c3c' : (x + y) % 3 ? '#8a8a86' : '#6a6a66'); }
    // 왼쪽 안쪽: 계단 4단 + 밝은 창
    p.rect(31, 20, 56, 58, '#f4f4f0'); p.rect(36, 24, 52, 44, '#dff0f6'); p.rect(36, 24, 52, 24, '#9aa3ab'); p.rect(44, 24, 44, 44, '#9aa3ab');
    p.rect(36, 40, 52, 44, '#7fa86a');
    for (let i = 0; i < 4; i++) { const y = 46 + i * 3; p.rect(31, y, 56, y, '#e0deda'); p.rect(31, y + 1, 56, y + 2, '#c4c2bb'); }
    p.rect(56, 20, 57, 60, '#b0a690');
    // 정면 벽: 금색 격자 + 큰 화면 두 개 + 나무 문
    p.rect(58, 26, 136, 60, '#26282c'); p.rect(58, 24, 136, 25, '#c9a55a');
    const lattice = (x0, x1) => { p.rect(x0, 30, x1, 58, '#1d1f22'); for (let y = 31; y < 58; y += 3) p.rect(x0 + 1, y, x1 - 1, y, '#b08d4a'); for (let x = x0 + 2; x < x1; x += 4) p.rect(x, 31, x, 57, '#8f6f36'); };
    lattice(60, 74); lattice(118, 130);
    p.rect(77, 30, 94, 54, '#111316'); p.rect(78, 31, 93, 53, '#1f2a44'); p.rect(80, 34, 91, 37, '#e9ecf2'); p.rect(80, 40, 88, 41, '#9aa6c0'); p.rect(80, 44, 90, 45, '#9aa6c0');
    p.rect(97, 30, 115, 54, '#111316'); p.rect(98, 31, 114, 53, '#2b5fd6'); for (let y = 36; y <= 48; y++) for (let x = 102; x <= 110; x++) if ((x - 106) ** 2 + (y - 42) ** 2 <= 20) p.put(x, y, '#e9ecf2'); p.rect(104, 39, 108, 45, '#4a8cf0');
    p.rect(137, 30, 148, 60, '#c98a4b'); p.rect(138, 31, 147, 59, '#d39558'); p.put(146, 46, '#6a5a50'); p.rect(140, 34, 145, 36, '#e8f4e8');
    p.rect(149, 20, 159, 60, '#f0efea'); p.rect(150, 30, 158, 44, '#3a3f4a'); p.rect(151, 31, 157, 43, '#2c3340');
    // 테라조 바닥(큰 판 + 반짝임)
    const ROWS = [1, 5, 11, 19, 30];
    for (let y = 60; y < 100; y++) for (let x = 0; x < 160; x++) {
      const h = hash(x * 7 + y * 131), ty = y - 60; let c = h % 9 === 0 ? '#bdbaae' : h % 23 === 0 ? '#a6a397' : '#cdcabe';
      if (ROWS.includes(ty)) c = '#aeab9f';
      const vx = 80 + (x - 80) * 30 / (ty + 30); if (Math.abs(((vx + 13) % 26) - 13) > 12.4) c = '#aeab9f';
      p.put(x, y, c);
    }
    for (let y = 61; y < 74; y++) for (let x = 80; x < 112; x++) if (hash(x + y * 9) % 4 === 0) p.put(x, y, '#dcdad0');   // 화면 빛 반사
    // 둥근 돌기둥(작은 돌 타일)
    for (let y = 18; y <= 72; y++) for (let x = 112; x <= 122; x++) { const sh = x < 114 ? '#e6dfcf' : x > 120 ? '#b9b0a0' : ((x + Math.floor(y / 2)) % 2 ? '#d9d0bf' : '#cfc5b3'); p.put(x, y, y >= 69 ? '#1d1f22' : (y % 2 === 0 && x % 2 === 0) ? '#c4baa8' : sh); }
    return p.done();
  }
  function roofBG() {
    const p = painter(160, 100);
    // 밝은 미래: 맑은 파란 하늘 + 해 + 흰 구름
    sky(p, 160, 66, ['#3f95dc', '#5aa8e6', '#7cbcef', '#a7d6f4', '#cbe8fa'], 13);
    for (let y = 0; y < 30; y++) for (let x = 104; x < 150; x++) { const d = Math.hypot(x - 128, y - 14); if (d < 7) p.put(x, y, d < 5 ? '#fff6c8' : '#ffe08a'); else if (d < 12 && BAYER[y & 3][x & 3] > (d - 7) * 3) p.put(x, y, '#e8f4fc'); }
    for (let a = 0; a < 8; a++) { const t = a / 8 * Math.PI * 2; for (let r = 9; r <= 10; r++) p.put(128 + Math.round(Math.cos(t) * r), 14 + Math.round(Math.sin(t) * r), '#fff1a8'); }
    cloud(p, 8, 8, 26); cloud(p, 40, 18, 18); cloud(p, 70, 6, 30); cloud(p, 146, 26, 16); cloud(p, 92, 30, 20);
    for (const [bx, by] of [[52, 10], [58, 13], [62, 9]]) { p.put(bx, by, '#33557a'); p.put(bx - 1, by - 1, '#33557a'); p.put(bx + 1, by - 1, '#33557a'); }   // 새
    // 먼 산(연두) + 도시(하늘빛)
    for (let x = 0; x < 160; x++) { const h = 50 + Math.round(6 * Math.sin(x / 19) + 3 * Math.sin(x / 6)); for (let y = h; y < 66; y++) p.put(x, y, y < h + 2 ? '#9fd08a' : '#7fbf73'); }
    for (let i = 0; i < 16; i++) { const x0 = i * 10 + (hash(i) % 4), w = 5 + hash(i * 3) % 5, h = 6 + hash(i * 5) % 12; p.rect(x0, 66 - h, x0 + w, 65, i % 2 ? '#c9dceb' : '#b5cde0'); p.rect(x0, 66 - h, x0 + w, 66 - h, '#eef5fa'); for (let y = 66 - h + 2; y < 64; y += 3) for (let x = x0 + 1; x < x0 + w; x += 2) if (hash(x * y) % 3 === 0) p.put(x, y, '#7f9db6'); }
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
    const HV = HiView(cv), g = HV.g; let BG = bgFn();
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
          Sprites.draw(g, a.mini ? Sprites.hatMini(a.face) : Pixel.makeHat(Pixel.FACE[a.face] || Pixel.FACE.idle), a.x, a.y + (RM ? 0 : [0, -1, -2, -1][Math.floor(now / 260) % 4]));
          g.globalAlpha = 1; return;
        }
        const img = a.kind === 'principal' ? Sprites.principal(a.pose, fr) : Sprites.student(Object.assign({}, a.me, { dir: a.dir, pose: a.walking ? 'walk' : a.pose, f: fr }));
        g.globalAlpha = a.alpha == null ? 1 : a.alpha;
        Sprites.draw(g, img, a.x, a.y + bob, 1, a.flip);
        g.globalAlpha = 1;
        if (a.say) { g.fillStyle = '#fdf8ea'; g.fillRect(a.x + 4, a.y - 9, 9, 7); g.fillStyle = '#1a1230'; g.fillRect(a.x + 6, a.y - 6, 1, 1); g.fillRect(a.x + 8, a.y - 6, 1, 1); g.fillRect(a.x + 10, a.y - 6, 1, 1); g.fillRect(a.x + 6, a.y - 2, 2, 1); }
      });
      fx = fx.filter(p => { p.t++; p.x += p.vx; p.y += p.vy; p.vy += 0.08; g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); return p.t < p.life; });
      HV.present();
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
    return { cv, add, walk, sparkle, setBG: fn => { BG = fn(); }, fit: (w, h) => fitInt(cv, w, h) };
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
    const cv = plan.querySelector('.walker'), HV = cv.__lw ? cv.__hv : (cv.__hv = HiView(cv)), g = HV.g;
    { const k = (devicePixelRatio || 1) * 32 / 64; cv.style.imageRendering = k >= 1 && k % 1 === 0 ? '' : 'auto'; }
    let pos = null, dir = 'front', flip = false, walking = false, raf = 0;
    const vertical = () => getComputedStyle(plan).getPropertyValue('--vert').trim() === '1';
    function draw(now) {
      g.clearRect(0, 0, 16, 24);
      const fr = walking ? Math.floor(now / 130) % 4 : 0;
      Sprites.draw(g, Sprites.student(Object.assign({}, me, { dir, pose: walking ? 'walk' : 'idle', f: fr })), 0, 0, 1, flip);
      HV.present();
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
      // 걸어가는 모습이 보여야 어디로 가는지 알 수 있어서, '애니메이션 줄이기' 설정이어도 걷는다(작게 옆으로 움직일 뿐)
      const from = pos || to, d = Math.hypot(to.x - from.x, to.y - from.y), dur = d < 2 ? 0 : Math.min(2000, Math.max(450, d * (ms || 6)));
      cv.style.transition = `transform ${dur}ms linear`; put(to.x, to.y);
      await new Promise(r => setTimeout(r, dur)); walking = false; cv.style.transition = ''; requestAnimationFrame(draw);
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
        await new Promise(r => setTimeout(r, 280));   // 문 앞에서 잠깐 문을 바라본 뒤 들어감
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

  window.World = { HiView, Building, Scene, gateBG, lobbyBG, roofBG, FLOORS, floorHTML, Walker, scrollArt, unroll, burst, skillFx, banner, sfx, setSound, get sound() { return SFX.on; }, radar, fitInt, sleep, RM };
})();
