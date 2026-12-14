/* 학교 세계(코드로 그린 도트): 본관 단면(5층+옥상, 층마다 겉벽/안쪽), 정문 장면(교장선생님), 옥상 장면,
 * 층 배치도(2026 교육과정운영계획서 부록 '교실 및 특별실 배치도'), 두루마리, 효과, 소리.
 * 그림 파일 없이 캔버스에 칸을 찍어 그린다. 기기의 '움직임 줄이기' 설정은 따르지 않는다: 줄이면 순간이동처럼 보이고
 * 효과도 밋밋해져서, 모든 기기에서 똑같이 보여 주기로 함(선생님, 2026-12-08). */
(function () {
  'use strict';
  // 기기의 '움직임 줄이기' 설정과 상관없이 모든 움직임·효과를 똑같이 보여 준다(선생님, 2026-12-08: 줄이지 않게 고정)
  const RM = false;
  // 이동·효과 빠르기: 2026-12-08 그 전 속도의 1.5배(선생님). 걷기·계단·캠프 걸음·층 이동, 스킬·층 띠, 전직 의식, CSS 효과에 씀.
  // 글자가 한 자씩 나오는 속도와 읽고 보는 틈(정문 인사 뒤 쉬기 등)은 그대로
  const SPD = 1.5;
  // CSS 효과(한 번 나오고 끝나는 것: 튀어나옴·펼침·날아옴·도장·띠)도 1.5배 빠르게. 계속 도는 꾸밈(둥실·반짝 테두리)은 그대로
  document.addEventListener('animationstart', e => { (e.target.getAnimations ? e.target.getAnimations() : []).forEach(a => { if (a.animationName === e.animationName && a.playbackRate === 1 && a.effect && a.effect.getTiming().iterations !== Infinity) a.playbackRate = SPD; }); }, true);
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
  const sleep = ms => new Promise(r => setTimeout(r, ms));   // 장면 사이 쉬는 틈: 움직임 줄이기여도 그대로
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
      for (let n = 1; n <= 5; n++) { const a = st.alpha[n], t = tgt(n); if (Math.abs(a - t) > 0.01) { st.alpha[n] = a + (t - a) * (RM ? 1 : 0.26); moving = true; } else st.alpha[n] = t; }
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
        const step = now => { const k = ms > 0 ? Math.min(1, (now - t0) * SPD / ms) : 1; st.x = Math.round(x0 + (x1 - x0) * k); st.y = Math.round(y0 + (y1 - y0) * k); if (k < 1 && cv.isConnected) requestAnimationFrame(step); else { st.walking = false; kick(); res(); } };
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
      // per: 한 층 오르는 데 걸리는 시간(정문에서 처음 들어올 때는 느긋하게 800)
      async climb(n, m, per = 520) {
        await tween(76, st.y, per > 520 ? 300 : 200, 'back');
        const dir = m > n ? 'back' : 'front';
        for (let k = n; k !== m; k += m > n ? 1 : -1) { const nx = k + (m > n ? 1 : -1); await tween(76, floorY(nx), per, dir); if (SFX.on) sfx('step'); }
        st.dir = 'front'; kick();
      },
      async enterFrom(outsideX = 30, slow = 1) { st.x = outsideX; st.y = 92; st.dir = 'side'; kick(); await tween(76, 92, 900 * slow, 'side'); await tween(76, floorY(1), 400 * slow, 'back'); st.dir = 'front'; kick(); },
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
      fx = fx.filter(p => { p.t += SPD; p.x += p.vx * SPD; p.y += p.vy * SPD; p.vy += 0.08 * SPD; g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); return p.t < p.life; });
      HV.present();
    }
    function loop(now) { if (!cv.isConnected) { raf = 0; return; } raf = requestAnimationFrame(loop); render(now); }
    raf = requestAnimationFrame(loop);
    function add(a) { const o = Object.assign({ x: 0, y: 0, dir: 'front', pose: 'idle', walking: false }, a); actors.push(o); return o; }
    function walk(a, x1, y1, ms, dir) {
      return new Promise(res => {
        const x0 = a.x, y0 = a.y, t0 = performance.now(); a.walking = true; if (dir) a.dir = dir; a.flip = dir === 'side' && x1 < x0;
        const step = now => { const k = ms > 0 ? Math.min(1, (now - t0) * SPD / ms) : 1; a.x = x0 + (x1 - x0) * k; a.y = y0 + (y1 - y0) * k; if (k < 1 && cv.isConnected) requestAnimationFrame(step); else { a.walking = false; res(); } };
        requestAnimationFrame(step);
      });
    }
    function sparkle(x, y, n = 18, cols = ['#ffe08a', '#f0b429', '#fdf8ea']) { if (RM) return; for (let i = 0; i < n; i++) fx.push({ x, y, vx: (Math.random() - .5) * 1.6, vy: -Math.random() * 1.8, c: cols[i % cols.length], t: 0, life: 24 + Math.random() * 16 }); }
    return { cv, add, walk, sparkle, setBG: fn => { BG = fn(); }, fit: (w, h) => fitInt(cv, w, h) };
  }

  /* ═════════ 2-1. 계열 고르기: 해 질 녘 운동장 진로 캠프(2026-12-04 선생님 요청) ═════════
   * 모닥불 뒤에 계열마다 한 명씩 일곱 명이 반원으로 서 있고, 고른 친구가 모닥불 앞으로 뚜벅뚜벅 걸어 나온다.
   * 가까이 올수록 조금씩 커지게, 배경·인물은 작은 캔버스에 그린 뒤 Scale2x 두 번으로 점을 4배 잘게 나눈 그림을
   * 큰 캔버스에 크기만 바꿔 놓는다(그림 코드는 그대로). */
  function hiCopy(src) {
    const w = src.width, h = src.height, s = new Uint32Array(src.getContext('2d').getImageData(0, 0, w, h).data.buffer);
    const c = document.createElement('canvas'); c.width = w * HI; c.height = h * HI;
    const cg = c.getContext('2d'), img = cg.createImageData(w * HI, h * HI);
    scale2x(scale2x(s, w, h, new Uint32Array(w * h * 4)), w * 2, h * 2, new Uint32Array(img.data.buffer)); cg.putImageData(img, 0, 0);
    return c;
  }
  // 뒤에 서 있는 친구: 노을 그늘색(보라)으로 어둡게
  function dimCopy(src) {
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const d = src.getContext('2d').getImageData(0, 0, c.width, c.height), a = d.data;
    for (let i = 0; i < a.length; i += 4) if (a[i + 3]) { a[i] = a[i] * .58 + 58 * .42; a[i + 1] = a[i + 1] * .58 + 46 * .42; a[i + 2] = a[i + 2] * .58 + 102 * .42; }
    c.getContext('2d').putImageData(d, 0, 0); return c;
  }
  const HIC = new WeakMap();
  function hiOf(src, dim) {
    let e = HIC.get(src); if (!e) HIC.set(src, e = {});
    const k = dim ? 'd' : 'n'; return e[k] || (e[k] = hiCopy(dim ? dimCopy(src) : src));
  }
  function campLayout(W, H) {
    const hz = Math.round(H * 0.46), fx = W >> 1, fy = Math.round(H * 0.87), yb = Math.round(H * 0.57), ty = Math.round(H * 0.75);
    const sp = Math.min(25, Math.floor((W - 24) / 6));
    const slots = [0, 1, 2, 3, 4, 5, 6].map(i => ({ x: fx + (i - 3) * sp, y: yb + Math.round(7 * ((i - 3) / 3) ** 2) }));
    return { W, H, hz, fx, fy, yb, ty, slots };
  }
  function campBG(L) {
    const { W, H, hz, fx, fy } = L, p = painter(W, H);
    // 노을 하늘(위는 보라, 지평선 가까이는 복숭아빛) + 별 + 초승달 + 분홍 구름
    sky(p, W, hz + 1, ['#3d3478', '#4f3b86', '#6c4790', '#965596', '#c26892', '#e88a86', '#f8ab80'], (hz + 1) / 7);
    const bt = Math.round(H * 0.2);
    for (let i = 0; i < W / 5; i++) { const x = hash(i * 31 + 7) % W, y = hash(i * 17 + 3) % Math.max(4, Math.round(bt * 0.9)); p.put(x, y, i % 4 ? '#c9c2ec' : '#fdf8ea'); }
    const mx = Math.round(W * 0.86), my = Math.round(H * 0.09);
    for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (x * x + y * y <= 17 && (x - 2) ** 2 + (y + 1) ** 2 > 11) p.put(mx + x, my + y, '#fff1c8');
    for (const [cx, cy, w] of [[W * .18, bt * .55, 26], [W * .55, bt * .3, 34], [W * .7, bt * .8, 20]]) for (let x = 0; x < w; x++) { const X = Math.round(cx - w / 2 + x), Y = Math.round(cy); p.put(X, Y, '#f6b8b0'); if (x > 3 && x < w - 4) p.put(X, Y + 1, '#c97a9c'); }
    // 본관(멀리): 붉은 벽돌 + 흰 띠 + 기둥 + 불 켜진 창 + 가운데 돌 현관(뾰족 아치 둘) + 지붕 성벽
    const bx0 = Math.round(W * 0.1), bx1 = W - 1 - bx0, bw = bx1 - bx0, fh = Math.max(5, Math.floor((hz - bt - 3) / 4));
    const bk = (x, y) => { const h = hash(x * 7 + y * 131); return h % 6 === 0 ? '#5f322c' : h % 13 === 0 ? '#86493f' : '#713d35'; };
    for (let y = bt; y < hz; y++) for (let x = bx0; x <= bx1; x++) p.put(x, y, bk(x, y));
    for (let x = bx0 - 1; x <= bx1 + 1; x++) { p.put(x, bt, '#d9cdd0'); p.put(x, bt + 1, '#b3a4b0'); if ((x - bx0) % 3 === 0) p.put(x, bt - 1, '#d9cdd0'); }
    const pw = Math.max(8, Math.round(bw / 9)), cx0 = fx - Math.round(bw * 0.17), cx1 = fx + Math.round(bw * 0.17);
    for (let f = 0; f < 4; f++) {
      const wy = bt + 3 + f * fh;
      if (wy + 3 >= hz) break;
      for (let x = bx0 + 2; x <= bx1 - 2; x++) {
        const m = (x - bx0) % pw, half = pw >> 1; if (m < 2 || m > pw - 2 || m === half) continue;
        const wi = Math.floor((x - bx0) / pw) * 2 + (m > half ? 1 : 0), lit = hash(wi * 13 + f * 71) % 10 < 5, edge = m === 2 || m === half + 1;
        for (let y = wy; y < wy + 3; y++) p.put(x, y, y === wy ? '#d9cdd0' : lit ? (edge && y === wy + 1 ? '#fff3c4' : '#ffd98a') : (edge ? '#6a6aa0' : '#4b4a80'));
      }
      for (let x = bx0; x <= bx1; x++) p.put(x, wy + 3, '#cbbcc4');
    }
    for (let x = bx0; x <= bx1; x += pw) for (let y = bt; y < hz; y++) { p.put(x, y, '#4c2723'); p.put(x + 1, y, '#5a2e28'); }
    const pt = hz - Math.max(9, Math.round(fh * 1.7));
    for (let y = pt; y < hz; y++) for (let x = cx0; x <= cx1; x++) { const h = hash(x * 17 + y * 59); p.put(x, y, h % 5 === 0 ? '#a69eb0' : h % 11 === 0 ? '#c8c0cc' : '#b8b0c0'); }
    for (let x = cx0 - 1; x <= cx1 + 1; x++) { p.put(x, pt, '#ddd5e0'); if ((x - cx0) % 3 === 0) p.put(x, pt - 1, '#ddd5e0'); }
    for (const ac of [fx - Math.round(bw * 0.08), fx + Math.round(bw * 0.08)]) for (let x = ac - 3; x <= ac + 3; x++) { const dx = Math.abs(x - ac), top = pt + 3 + (dx === 3 ? 2 : dx === 2 ? 1 : 0); for (let y = top; y < hz; y++) p.put(x, y, dx === 3 || y === top ? '#e6dee8' : y > top + 2 ? '#ffcf86' : '#ffe6b0'); }
    // 양옆 큰 나무(그림자) + 지평선 낮은 덤불
    const blob = (cx, cy, r, c, hl) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { if (x * x + y * y * 1.3 > r * r) continue; p.put(cx + x, cy + y, (x + y < -r * .7 && hash(x * 5 + y * 9 + cx) % 3) ? hl : c); } };
    for (const [cx, r] of [[2, 8], [W - 3, 8]]) { for (let y = hz - 8; y <= hz + 1; y++) { p.put(cx, y, '#2a2440'); p.put(cx + 1, y, '#2a2440'); } blob(cx, hz - 8 - r, r, '#3c3560', '#4d4574'); }
    for (let x = 0; x < W; x++) { const h = 1 + (hash(x * 3) % 3 === 0 ? 1 : 0); for (let y = hz - h; y <= hz; y++) p.put(x, y, '#3f3a62'); }
    // 운동장 흙(멀리는 보랏빛, 모닥불 가까이는 따뜻하게) + 흰 줄
    const GC = ['#7d5f7d', '#8a6678', '#987074', '#a77a6e', '#b38369'];
    for (let y = hz + 1; y < H; y++) for (let x = 0; x < W; x++) {
      const v = (y - hz) / (H - hz) * (GC.length - 1) + Math.max(0, 1 - Math.hypot((x - fx) / (W * .45), (y - fy) / (H * .3))) * 1.2;
      let i = Math.floor(v); if (v - i > BAYER[y & 3][x & 3] / 16) i++;
      const h = hash(x * 3 + y * 101); p.put(x, y, h % 31 === 0 ? '#6e5270' : h % 43 === 0 ? '#c09478' : GC[Math.max(0, Math.min(GC.length - 1, i))]);
    }
    for (let x = 0; x < W; x++) if (x % 5 < 3) p.put(x, hz + 3, '#c7b3c4');
    // 모닥불 자리: 재(어둡게) + 둘레 돌
    for (let y = -2; y <= 2; y++) for (let x = -8; x <= 8; x++) if ((x / 8) ** 2 + (y / 2.4) ** 2 <= 1) p.put(fx + x, fy + 1 + y, (x + y) % 3 ? '#5a4458' : '#4a3a4c');
    for (let a = 0; a < 12; a++) { const t = a / 12 * Math.PI * 2, sx = fx + Math.round(Math.cos(t) * 9), sy = fy + 1 + Math.round(Math.sin(t) * 2.6); p.rect(sx, sy, sx + 1, sy, '#7a7488'); p.put(sx, sy, '#a29cb2'); p.put(sx, sy + 1, '#4a4458'); p.put(sx + 1, sy + 1, '#4a4458'); }
    // 통나무 의자 둘
    for (const lx of [fx - Math.round(W * 0.3), fx + Math.round(W * 0.3)]) {
      const y = Math.min(H - 4, fy + 3);
      p.rect(lx - 8, y, lx + 8, y, '#9a6a44'); p.rect(lx - 8, y + 1, lx + 8, y + 1, '#7a4f36'); p.rect(lx - 8, y + 2, lx + 8, y + 2, '#55361f');
      p.rect(lx + 8, y, lx + 9, y + 2, '#d9b07a'); p.put(lx + 9, y + 1, '#a87850'); p.rect(lx - 7, y + 3, lx + 7, y + 3, '#3e2c3e');
    }
    return p.done();
  }
  // 말풍선(? 또는 !): 9×10
  function bubble(ch) {
    const p = painter(9, 10); p.rect(1, 0, 7, 0, '#1a1230'); p.rect(0, 1, 0, 6, '#1a1230'); p.rect(8, 1, 8, 6, '#1a1230'); p.rect(1, 7, 7, 7, '#1a1230'); p.rect(1, 1, 7, 6, '#fdf8ea');
    p.put(3, 8, '#1a1230'); p.put(4, 8, '#fdf8ea'); p.put(4, 7, '#fdf8ea'); p.put(5, 8, '#1a1230'); p.put(4, 9, '#1a1230');
    const G = ch === '?' ? ['###', '..#', '.##', '...', '.#.'] : ['.#.', '.#.', '.#.', '...', '.#.'];
    G.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') p.put(3 + x, 1 + y, '#1a1230'); })); return p.done();
  }
  // 고른 친구가 앞에 나와 하는 짧은 동작(계열마다 반짝임이 다름)
  const CAMP_FX = {
    인문: { c: ['#c3a6ff', '#f0c04a', '#fdf8ea'], k: 'rise', n: 16 },
    사회: { c: ['#f0c04a', '#fdf8ea', '#d9534a'], k: 'burst', n: 18 },
    자연: { c: ['#b6ec8a', '#9be06e', '#dff0fa'], k: 'bubble', n: 12 },
    공학: { c: ['#ffd166', '#e07a2e', '#fff6c8'], k: 'spark', n: 22 },
    의약: { c: ['#7fe0d6', '#2fa39a', '#f2f4f7'], k: 'rise', n: 18 },
    교육: { c: ['#ffe08a', '#fdf8ea', '#d9a83a'], k: 'ring', n: 10 },
    '': { c: ['#fdf8ea', '#c9d6ff', '#ffe08a'], k: 'burst', n: 10 },
  };
  // cv: 화면 캔버스. o: { W, H, slots: [{ cls, look }] 7개, sel: 처음부터 앞에 나와 있을 번호(-1 = 없음), onPick(i), onHover(i) }
  function Camp(cv, o) {
    const L = campLayout(o.W, o.H), W = L.W, H = L.H, Z = HI;
    cv.width = W * Z; cv.height = H * Z; cv.__lw = W; cv.__lh = H;
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    const BGH = hiCopy(campBG(L)), BQ = hiCopy(bubble('?')), BX = hiCopy(bubble('!'));
    const kOf = y => 1 + Math.max(0, (y - L.yb) / (L.ty - L.yb)) * 0.5;
    const A = o.slots.map((s, i) => { const sl = L.slots[i]; return { i, cls: s.cls, look0: s.look, look: s.look, sx: sl.x, sy: sl.y, tx: Math.round(sl.x + (L.fx - sl.x) * 0.35), x: sl.x, y: sl.y, dir: 'front', pose: 'idle', mv: null, hover: false, bang: 0 }; });
    const FULL = Math.hypot(A[0].tx - A[0].sx, L.ty - A[0].sy);
    let sel = -1, parts = [], fireHi = null, fireAt = -1;
    const fc = document.createElement('canvas'); fc.width = 16; fc.height = 16; const fg = fc.getContext('2d', { willReadFrequently: true });
    function move(a, x1, y1, dir, then) {
      const ms = 2500 / SPD * Math.hypot(x1 - a.x, y1 - a.y) / Math.max(1, FULL);   // 앞까지 2.5초(빠르다는 말씀에 1.8초에서 늦춤)
      a.mv = { x0: a.x, y0: a.y, x1, y1, t0: performance.now(), ms, then }; a.dir = dir; a.pose = 'idle';
    }
    function arrive(a, look) {
      a.dir = 'front';
      if (look != null && look !== a.look) { a.look = look; burst(a.x, a.y - 14 * kOf(a.y), ['#fdf8ea', '#ffe08a'], 'burst', 10); }
      a.pose = 'cheer'; a.until = performance.now() + 850; if (a.cls === '') a.bang = performance.now() + 1400;
      const f = CAMP_FX[a.cls] || CAMP_FX[''], k = kOf(a.y); burst(a.x, a.y - 24 * k, f.c, f.k, f.n, k); sfx('bow');
    }
    function select(i, look) {
      const a = A[i]; if (!a) return;
      if (i === sel) { if (look != null) a.look = look; if (!a.mv) arrive(a); return; }   // 같은 친구를 또 누르면 동작만 한 번 더
      if (sel >= 0) { const b = A[sel]; move(b, b.sx, b.sy, 'back', () => { b.dir = 'front'; b.look = b.look0; }); }
      sel = i; move(a, a.tx, L.ty, 'front', () => arrive(a, look));
    }
    function place(i, look) {   // 걷지 않고 바로 앞에(이미 고른 학생이 다시 들어왔을 때)
      const a = A[i]; if (!a) return; sel = i; Object.assign(a, { x: a.tx, y: L.ty, mv: null, dir: 'front', pose: 'idle' }); if (look != null) a.look = look;
    }
    function burst(x, y, cols, kind, n, k = 1) {
      if (RM) return;
      for (let j = 0; j < n; j++) {
        const q = { x, y, vx: 0, vy: 0, gv: 0, t: 0, life: 40, c: cols[j % cols.length], s: 1, sw: 0 };
        if (kind === 'rise') Object.assign(q, { x: x + (Math.random() - .5) * 12 * k, y: y + Math.random() * 10 * k, vx: (Math.random() - .5) * .2, vy: -.25 - Math.random() * .3, life: 40 + Math.random() * 25, sw: .25 });
        else if (kind === 'bubble') Object.assign(q, { x: x + (Math.random() - .5) * 10 * k, y: y + 4 + Math.random() * 8 * k, vy: -.18 - Math.random() * .2, life: 55 + Math.random() * 25, s: j % 3 ? 1 : 2, sw: .45 });
        else if (kind === 'spark') Object.assign(q, { y: y + 4, vx: (Math.random() - .5) * 3, vy: -.4 - Math.random() * 1.2, gv: .1, life: 22 + Math.random() * 12 });
        else if (kind === 'ring') Object.assign(q, { ring: { cx: x, cy: y - 2, r: 9 * k, a: j / n * Math.PI * 2 }, life: 55 });
        else Object.assign(q, { vx: (Math.random() - .5) * 2, vy: -.6 - Math.random() * 1.1, gv: .07, life: 30 + Math.random() * 12 });
        parts.push(q);
      }
    }
    function drawFire(now) {
      const T = RM ? 0 : Math.floor(now / 85); if (T === fireAt && fireHi) return; fireAt = T;
      const img = fg.createImageData(16, 16), D = new Uint32Array(img.data.buffer), t = T * 85;
      const put = (x, y, h) => { if (x < 0 || y < 0 || x > 15 || y > 15) return; const n = parseInt(h.slice(1), 16); D[y * 16 + x] = 0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16); };
      for (let y = 0; y < 13; y++) {
        const u = (12 - y) / 12, cx = 7.5 + Math.sin(t * .004 + y * .6) * u * 1.6, hw = Math.pow(1 - u, .7) * 6 * (.85 + .15 * Math.sin(t * .011 + y));
        for (let x = 0; x < 16; x++) {
          const dd = Math.abs(x - cx) / Math.max(hw, .01); if (dd > 1) continue;
          put(x, y, dd < .35 && u < .6 ? '#fff6c8' : dd < .7 && u < .8 ? '#ffd166' : u > .72 ? '#d9534a' : '#f08a2e');
        }
      }
      for (let j = 0; j < 3; j++) { const h = hash(T * 7 + j), x = 4 + h % 8, y = h % 5; put(x, y, h % 2 ? '#ffd166' : '#f08a2e'); }   // 튀는 불꽃 끝
      [[2, 13, 13, '#7a4f36'], [3, 14, 12, '#5c3a26'], [1, 15, 14, '#4a3220']].forEach(([a, y, b, c]) => { for (let x = a; x <= b; x++) put(x, y, c); });
      put(1, 13, '#d9b07a'); put(14, 13, '#d9b07a'); put(0, 15, '#c9a46a'); put(15, 15, '#c9a46a');
      fg.putImageData(img, 0, 0); fireHi = hiCopy(fc);
    }
    function drawActor(a, now) {
      const k = kOf(a.y), walking = !!a.mv && a.mv.ms > 0;
      if (a.pose === 'cheer' && now > a.until) a.pose = 'idle';
      const pose = walking ? 'walk' : a.pose, f = walking ? Math.floor(now / 150) % 4 : 0;
      const lit = sel < 0 || a.i === sel || a.hover, img = hiOf(Sprites.student({ look: a.look, cls: a.cls, dir: a.dir, pose, f }), !lit);
      const dw = Math.round(64 * k), dh = Math.round(96 * k), breathe = !walking && pose === 'idle' && !RM && Math.floor((now + a.i * 230) / 700) % 2 ? 2 : 0;
      const X = Math.round(a.x * Z - dw / 2), Y = Math.round(a.y * Z - dh) + breathe;
      g.fillStyle = 'rgba(30,20,52,.38)'; g.beginPath(); g.ellipse(a.x * Z, a.y * Z - 2, 7 * k * Z, 1.8 * k * Z, 0, 0, Math.PI * 2); g.fill();
      g.drawImage(img, X, Y, dw, dh);
      if (a.cls === '' && (a.i !== sel || now < a.bang) && !walking) { const bx = X + dw - 10 + 36 > W * Z ? X - 26 : X + dw - 10; g.drawImage(now < a.bang ? BX : BQ, bx, Y - 30, 36, 40); }   // 견습생: 아직 고민 중(?) → 나오면 잠깐 !
      if (a.hover && a.i !== sel) { const ax = Math.round(a.x) * Z, ay = Y - (RM ? 14 : 14 + (Math.floor(now / 250) % 2) * 4); g.fillStyle = '#ffe08a'; g.fillRect(ax - 8, ay, 16, 4); g.fillRect(ax - 4, ay + 4, 8, 4); g.fillStyle = '#1a1230'; g.fillRect(ax - 12, ay - 4, 24, 4); }
    }
    function frame(now) {
      if (!cv.isConnected) return; requestAnimationFrame(frame);
      for (const a of A) if (a.mv) {
        const m = a.mv, k = m.ms ? Math.min(1, (now - m.t0) / m.ms) : 1;
        a.x = m.x0 + (m.x1 - m.x0) * k; a.y = m.y0 + (m.y1 - m.y0) * k;
        if (a.i === sel && k < 1) { const fr = Math.floor(now / 150) % 4; if (fr !== a.fr && fr % 2 === 0) sfx('step'); a.fr = fr; }
        if (k >= 1) { a.mv = null; if (m.then) m.then(); }
      }
      g.imageSmoothingEnabled = false; g.drawImage(BGH, 0, 0);
      // 모닥불 빛(살랑살랑)
      const fl = RM ? .24 : .22 + .03 * Math.sin(now / 90) + .02 * Math.sin(now / 37), gx = L.fx * Z, gy = (L.fy - 3) * Z;
      const gr = g.createRadialGradient(gx, gy, 4, gx, gy, W * Z * .42);
      gr.addColorStop(0, `rgba(255,190,110,${fl})`); gr.addColorStop(.5, `rgba(255,140,80,${fl * .45})`); gr.addColorStop(1, 'rgba(255,120,60,0)');
      g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(0, 0, W * Z, H * Z); g.globalCompositeOperation = 'source-over';
      drawFire(now);
      const list = A.map(a => ({ y: a.y, a })).concat([{ y: L.fy, fire: true }]).sort((p, q) => p.y - q.y);
      for (const it of list) { if (it.fire) g.drawImage(fireHi, (L.fx - 8) * Z, (L.fy + 2 - 16) * Z); else drawActor(it.a, now); }
      // 불티 + 반짝임
      if (!RM && Math.random() < .35) parts.push({ x: L.fx + (Math.random() - .5) * 6, y: L.fy - 8, vx: (Math.random() - .5) * .3, vy: -.35 - Math.random() * .3, gv: 0, t: 0, life: 30 + Math.random() * 20, c: ['#ffd166', '#f08a2e', '#fff6c8'][Math.floor(Math.random() * 3)], s: 1, sw: .2 });
      parts = parts.filter(q => {
        q.t++;
        if (q.ring) { const r = q.ring; r.a += .09; q.x = r.cx + Math.cos(r.a) * r.r; q.y = r.cy + Math.sin(r.a) * r.r * .45 - q.t * .08; }
        else { q.vy += q.gv; q.x += q.vx + (q.sw ? Math.sin((q.t + q.life) / 6) * q.sw : 0); q.y += q.vy; }
        if (q.t > q.life * .7 && q.t % 4 < 2) return q.t < q.life;   // 사라지기 전에 깜빡
        g.fillStyle = q.c; g.fillRect(Math.round(q.x) * Z, Math.round(q.y) * Z, q.s * Z, q.s * Z);
        return q.t < q.life;
      });
    }
    requestAnimationFrame(frame);
    // 누르기·가리키기: 앞에 있는 친구부터
    const hit = e => {
      const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
      return A.slice().sort((p, q) => q.y - p.y).find(a => { const k = kOf(a.y); return Math.abs(x - a.x) <= 8 * k + 1 && y >= a.y - 25 * k && y <= a.y + 2; }) || null;
    };
    cv.addEventListener('click', e => { const a = hit(e); if (a && o.onPick) o.onPick(a.i); });
    cv.addEventListener('pointermove', e => { const a = e.pointerType === 'mouse' ? hit(e) : null; A.forEach(b => { b.hover = b === a; }); cv.style.cursor = a ? 'pointer' : ''; if (o.onHover) o.onHover(a ? a.i : -1); });
    cv.addEventListener('pointerleave', () => { A.forEach(b => { b.hover = false; }); if (o.onHover) o.onHover(-1); });
    if (o.sel >= 0) place(o.sel);
    return { select, place, setLook: (i, l) => { if (A[i]) A[i].look = l; }, get sel() { return sel; }, fit: (w, h) => fitInt(cv, w, h) };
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
        ${r.no ? `<i class="no">${r.no}</i>` : ''}<span class="fp-rn">${esc(r.label || nm)}</span>${r.sub ? `<small>${r.sub}</small>` : ''}${r.badge ? `<b class="bd">${r.badge}</b>` : ''}</button>`;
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
      const from = pos || to, d = Math.hypot(to.x - from.x, to.y - from.y), dur = d < 2 ? 0 : Math.round(Math.min(2000, Math.max(450, d * (ms || 6))) / SPD);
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
        await new Promise(r => setTimeout(r, 280 / SPD));   // 문 앞에서 잠깐 문을 바라본 뒤 들어감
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
    setTimeout(() => el.classList.add('out'), 1000 / SPD); setTimeout(() => el.remove(), 1400 / SPD);
  }
  // 층 이름 띠(예: '3층 · 2학년 스킬 수련장')
  function banner(text, sub) {
    const el = document.createElement('div'); el.className = 'fx-banner'; el.innerHTML = `<b>${esc(text)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`;
    document.body.appendChild(el); setTimeout(() => el.classList.add('out'), 1500 / SPD); setTimeout(() => el.remove(), 2000 / SPD);
  }

  /* ═════════ 전직 의식(옥상, 2026-12-05 선생님 요청 '전직하니까 빠바밤'): 마법진 → 빛기둥 → 한 번 번쩍 → 새 모습 + 팡파르 + '전직 완료!' ═════════
   * o: { from: 지금 모습(Sprites.student 옵션), to: 전직한 모습(cape 포함), col: 계열 색, sub: '화학과 탐구자', iconHTML }
   * 쌓이는 중에 누르면(Enter·Space·Esc도) 바로 끝 장면으로, 끝 장면에서 누르면 닫힌다. 움직임 줄이기면 끝 장면부터(번쩍임·흩날림 없음).
   * 번쩍임은 한 번만, 0.5초 동안 옅어지게(빛에 민감한 학생 배려). 닫히면 Promise가 끝난다. */
  function whiteOf(src) {
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const x = c.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); return c;
  }
  const mixHex = (a, b, t) => { const p = rgbOf(a), q = rgbOf(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  function jobChange(o) {
    return new Promise(done => {
      const W = 112, H = 84, cx = 56, fy = 66, T1 = 2400;   // 발 디딤 자리 · 번쩍이는 때
      const el = document.createElement('div'); el.className = 'fx-job'; el.tabIndex = -1;
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', `전직: ${o.sub}`);
      el.innerHTML = `<div class="jc-stage"><div class="jc-rays" aria-hidden="true"></div><canvas width="${W}" height="${H}" aria-hidden="true"></canvas></div>
        <div class="jc-txt" aria-live="assertive"><b>전직 완료!</b><span>${o.iconHTML || ''}<em>${esc(o.sub)}</em></span></div>
        <p class="jc-skip">화면을 누르면 넘어가요</p><div class="jc-flash" aria-hidden="true"></div>`;
      document.body.appendChild(el);
      // 배경·마법진·알갱이는 작은 캔버스에 찍어 매 장면 Scale2x 두 번으로 다듬고(HiView와 같음, 다만 늘 다시 그림),
      // 주인공은 다듬은 그림(hiOf)을 두 배로 큰 캔버스에 바로 올려 또렷하게
      const cv = el.querySelector('canvas'), lc = document.createElement('canvas'); lc.width = W; lc.height = H;
      cv.width = W * HI; cv.height = H * HI; cv.__lw = W; cv.__lh = H;
      const g = lc.getContext('2d', { willReadFrequently: true }), vg = cv.getContext('2d'), img = vg.createImageData(W * HI, H * HI), out = new Uint32Array(img.data.buffer), mid = new Uint32Array(W * H * 4);
      g.imageSmoothingEnabled = false;
      let HQ = [];
      const present = () => {
        scale2x(scale2x(new Uint32Array(g.getImageData(0, 0, W, H).data.buffer), W, H, mid), W * 2, H * 2, out); vg.putImageData(img, 0, 0);
        vg.imageSmoothingEnabled = false;
        HQ.forEach(([im, l, a]) => { vg.globalAlpha = a; vg.drawImage(hiOf(im), (cx - 16) * HI, Math.round((fy - 47 - l) * HI), 32 * HI, 48 * HI); });
        vg.globalAlpha = 1; HQ = [];
      };
      const fit = () => fitInt(cv, Math.min(innerWidth - 16, 720), Math.max(160, Math.min(innerHeight * 0.58, 520)));
      fit(); addEventListener('resize', fit);
      const st = (p, x) => Sprites.student(Object.assign({}, x, { dir: 'front', pose: p }));
      const A = st('idle', o.from), Aw = whiteOf(A), Bc = st('cheer', o.to), Bi = st('idle', o.to);
      const col = o.col || '#f0b429', lite = mixHex(col, '#ffffff', .55), GD = '#f0b429', GL = '#ffe08a';
      // 배경: 짙은 밤하늘(디더링) + 별 + 옥상 바닥
      const bg = (() => {
        const p = painter(W, H), top = ['#0d0a1e', '#151034', '#1e1748', '#2a2160'];
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = Math.min(3, y / 20); let i = Math.floor(v); if (v - i > BAYER[y & 3][x & 3] / 16) i++; p.put(x, y, top[Math.min(3, i)]); }
        for (let i = 0; i < 26; i++) { const h = hash(i * 977 + 13); p.put(h % W, (h >> 8) % 44, i % 5 ? '#6a5fb0' : '#fdf8ea'); }
        p.rect(0, 58, W - 1, H - 1, '#2b2450'); for (let x = 0; x < W; x += 2) p.put(x, 58, '#3b3270'); for (let y = 62; y < H; y += 5) p.rect(0, y, W - 1, y, '#241e44');
        return p.done();
      })();
      const px = (x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
      const hero = (im, lift, a = 1) => HQ.push([im, lift, a]);   // 주인공은 두 배로 크게(맨 위에)
      const line = (x0, y0, x1, y1, c) => { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; for (;;) { px(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } };
      const ring = (rx, ry, upto, c, step = 1) => { const n = Math.ceil(rx * 7); for (let i = 0; i <= n * upto; i += step) { const a = i / n * Math.PI * 2; px(cx + Math.cos(a) * rx, fy + Math.sin(a) * ry, c); } };
      // 마법진: 바깥 고리(계열 색) · 안 고리(금) · 돌아가는 글자 점 · 두 삼각형(별)
      function circle(t, upto, glow) {
        g.globalAlpha = .22 * glow; g.fillStyle = col; g.beginPath(); g.ellipse(cx, fy, 31, 9, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
        ring(31, 9, upto, col); ring(30, 8.5, upto, lite, 3); ring(23, 6.5, upto, GD);
        const rot = t / 1100;
        for (let i = 0; i < 12; i++) { if (i / 12 > upto) break; const a = rot + i / 12 * Math.PI * 2, x = cx + Math.cos(a) * 27, y = fy + Math.sin(a) * 7.6; px(x, y, i % 2 ? GL : lite); if (i % 3 === 0) px(x + 1, y, GL); }
        if (upto >= 1) { for (const k of [0, 1]) { const pts = [0, 1, 2].map(j => { const a = -rot * 1.4 + k * Math.PI / 3 + j * Math.PI * 2 / 3; return [cx + Math.cos(a) * 20, fy + Math.sin(a) * 5.6]; }); pts.forEach((p, j) => line(p[0], p[1], pts[(j + 1) % 3][0], pts[(j + 1) % 3][1], k ? lite : GL)); } }
      }
      const rays = (rot, al) => {   // 주인공 뒤로 도는 빛살
        g.globalAlpha = al; g.fillStyle = GL;
        for (let i = 0; i < 12; i++) { const a0 = rot + i / 12 * Math.PI * 2, a1 = a0 + .14; g.beginPath(); g.moveTo(cx, fy - 22); g.lineTo(cx + Math.cos(a0) * 130, fy - 22 + Math.sin(a0) * 130); g.lineTo(cx + Math.cos(a1) * 130, fy - 22 + Math.sin(a1) * 130); g.closePath(); g.fill(); }
        g.globalAlpha = 1;
      };
      const parts = [], conf = [], twinkles = [];
      let t0 = performance.now(), phase = 1, t2 = 0, raf = 0, closing = false;
      const CONF = [GL, GD, col, lite, '#e0507a', '#7fd3f0', '#fdf8ea'];
      function toResult(flash) {
        if (phase === 2) return; phase = 2; t2 = performance.now();
        sfx('fanfare');
        el.classList.add('on');
        if (flash && !RM) { const f = el.querySelector('.jc-flash'); f.classList.add('go'); }
        if (!RM) {
          for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2, v = .9 + Math.random() * 1.4; parts.push({ x: cx, y: fy - 22, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .8 - .3, gv: .04, life: 34 + Math.random() * 16, c: i % 3 ? GL : lite, out: true }); }
          for (let i = 0; i < 70; i++) conf.push({ x: Math.random() * W, y: -Math.random() * 50, vy: .35 + Math.random() * .5, ph: Math.random() * 6, c: CONF[i % CONF.length], w: i % 4 ? 1 : 2 });
        }
        setTimeout(() => el.classList.add('hint'), 1100 / SPD);
      }
      function frame(now) {
        const t = (now - t0) * SPD;
        if (phase === 1 && t >= T1) toResult(true);
        g.drawImage(bg, 0, 0);
        if (phase === 1) {
          const up = Math.min(1, t / 800), glow = Math.min(1, t / 1600);
          circle(t, up, glow);
          // 빛 알갱이가 사방에서 모여듦
          if (t > 400 && t < T1 - 200) for (let k = 0; k < 2; k++) { const a = Math.random() * Math.PI * 2; parts.push({ x: cx + Math.cos(a) * 64, y: fy - 22 + Math.sin(a) * 46, tx: cx, ty: fy - 22, life: 90, c: [col, GL, lite, '#ffffff'][k + (Math.random() * 2 | 0)] }); }
          // 빛기둥: 가운데부터 넓어지고, 줄무늬가 위로 흐름
          if (t > 700) {
            const w = Math.round(Math.min(1, (t - 700) / 1100) * 24);
            g.globalAlpha = .38; g.fillStyle = col; g.fillRect(cx - w / 2, 0, w, fy); g.globalAlpha = .55; g.fillStyle = lite; g.fillRect(cx - w / 4, 0, Math.max(1, w / 2), fy);
            g.globalAlpha = .7; g.fillStyle = '#ffffff'; for (let y = (Math.floor(-t / 40) % 7 + 7) % 7; y < fy; y += 7) g.fillRect(cx - w / 4, y, Math.max(1, w / 2), 1);
            g.globalAlpha = 1;
          }
          const lift = t > 900 ? Math.min(4, (t - 900) / 260) : 0, wh = Math.max(0, Math.min(1, (t - 1300) / 1000));
          hero(A, lift);
          if (wh) hero(Aw, lift, wh);
        } else {
          const u = (now - t2) * SPD, fade = Math.max(0, 1 - u / 700), down = RM ? 0 : Math.max(0, 4 - u / 80);
          rays(RM ? 0 : u / 2600, .17);
          circle(t, 1, .5 + .5 * fade);
          if (fade > 0) { const w = Math.round(24 * fade); g.globalAlpha = .4 * fade; g.fillStyle = lite; g.fillRect(cx - w / 2, 0, w, fy); g.globalAlpha = 1; }
          const bob = RM ? 0 : (Math.floor(u / 320) % 2), img = RM || (Math.floor(u / 1400) % 2 === 0) ? Bc : Bi;
          hero(img, down + bob);
          if (!RM && Math.random() < .25) twinkles.push({ x: cx - 26 + Math.random() * 52, y: fy - 54 + Math.random() * 50, life: 14 });
          for (let i = twinkles.length - 1; i >= 0; i--) { const s = twinkles[i], c = s.life > 7 ? '#ffffff' : GL; px(s.x, s.y, c); if (s.life > 4) { px(s.x - 1, s.y, GL); px(s.x + 1, s.y, GL); px(s.x, s.y - 1, GL); px(s.x, s.y + 1, GL); } if (--s.life <= 0) twinkles.splice(i, 1); }
          for (let i = conf.length - 1; i >= 0; i--) { const c = conf[i]; c.y += c.vy; c.ph += .08; px(c.x + Math.sin(c.ph) * 1.5, c.y, c.c, c.w, 1 + (Math.floor(c.ph) % 2)); if (c.y > H) conf.splice(i, 1); }
        }
        for (let i = parts.length - 1; i >= 0; i--) {
          const q = parts[i];
          if (q.out) { q.x += q.vx; q.y += q.vy; q.vy += q.gv; q.life--; }
          else { const dx = q.tx - q.x, dy = q.ty - q.y, d = Math.hypot(dx, dy) || 1, sp = Math.min(d, 1.2 + (90 - q.life) * .05); q.x += dx / d * sp; q.y += dy / d * sp; q.life--; if (d < 2 || phase === 2) q.life = 0; }
          px(q.x, q.y, q.c); if (q.life <= 0) parts.splice(i, 1);
        }
        present();
        if (!closing) raf = requestAnimationFrame(frame);
      }
      function close() {
        if (closing) return; closing = true; cancelAnimationFrame(raf); removeEventListener('resize', fit);
        el.classList.add('out'); setTimeout(() => { el.remove(); done(); }, 380 / SPD);
      }
      const act = () => { if (phase === 1) toResult(false); else if (performance.now() - t2 > 500 / SPD) close(); };
      el.addEventListener('click', act);
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); act(); } });
      if (RM) toResult(false); else sfx('charge');
      el.focus({ preventScroll: true });
      raf = requestAnimationFrame(frame);
      setTimeout(() => { if (!closing && phase === 2 && performance.now() - t2 > 6500) close(); }, T1 / SPD + 7000);
    });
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
    stamp: [['noise', [[0, .08]], .16], ['triangle', [[110, .05], [62, .14]], .16]],   // 제출서에 도장 '쾅'
    levelup: [['square', [[392, .08], [523, .08], [659, .08], [784, .08], [1047, .25]], .07], ['triangle', [[196, .5]], .08]],
    bow: [['triangle', [[440, .08], [660, .12]], .06]],
    // 전직: 모이는 소리(올라가는 음) → '빠-바-밤!'(짧게 둘, 길게 하나, 세 겹 화음 + 북)
    charge: [['triangle', [[220, .14], [262, .14], [330, .14], [392, .14], [440, .14], [523, .14], [659, .14], [784, .14], [880, .14], [1047, .3]], .05], ['noise', [[0, .9], [0, .6]], .015]],
    fanfare: [['square', [[523, .12], [523, .12], [784, .7]], .07], ['square', [[392, .12], [392, .12], [659, .7]], .045], ['triangle', [[131, .12], [131, .12], [196, .7]], .12], ['noise', [[0, .06], [0, .18], [0, .35]], .05]],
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

  window.World = { SPD, HiView, Building, Scene, Camp, gateBG, lobbyBG, roofBG, FLOORS, floorHTML, Walker, scrollArt, unroll, burst, skillFx, banner, jobChange, sfx, setSound, get sound() { return SFX.on; }, radar, fitInt, sleep, RM };
})();
