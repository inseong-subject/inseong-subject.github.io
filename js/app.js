/* 학생 화면: 로그인(모자) → 캐릭터(계열=직업) → 정문 → 학교(층=학년, 교실=스킬 블록) → 옥상(전직) → 엔딩·제출
 * 과목 = 스킬, 계열 = 직업, 학과 = 전직, 학년 = 층(2층 1학년 · 3층 2학년 · 4층 3학년)
 * 계산은 core.js, 그림은 pixel.js, 서버는 api.js. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = (n, col, cls) => Pixel.iconHTML(n, col, cls);
  const RM = Pixel.RM;
  const ICON_EXTRA = ['lock', 'check', 'flag', 'route', 'trophy', 'star', 'alert-triangle', 'info-circle', 'map-2', 'sword', 'school', 'book', 'target', 'device-floppy', 'arrow-right', 'arrow-left', 'list-check', 'users', 'printer', 'upload', 'settings', 'key', 'history', 'circle-check', 'id-badge-2', 'building', 'microscope', 'building-bank'];
  const batchim = w => { const c = String(w).trim().slice(-1).charCodeAt(0); if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 !== 0; return /[136780LMNR]$/i.test(String(w)); };
  const jo = (w, a, b) => w + (batchim(w) ? a : b);
  const joRo = w => { const c = String(w).trim().slice(-1).charCodeAt(0); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 === 8 ? '로' : batchim(w) ? '으로' : '로'); };
  const fmtTime = iso => { if (!iso) return ''; const d = new Date(iso); if (isNaN(d)) return String(iso); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const App = window.App = { esc, ic, jo, fmtTime, toast, sheet, closeSheet, $ };
  // 학년도 표시(해마다 저절로 바뀜: core.js schoolYear)
  const YEAR = Core.schoolYear();
  document.querySelectorAll('[data-yr]').forEach(e => { e.textContent = `${YEAR}학년도`; });
  document.title = `인성 과목선택 가이드 · ${YEAR}학년도`;

  /* ───────── 공통: 알림·창 ───────── */
  let toastTO = 0;
  function toast(t, ms = 2800) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastTO); toastTO = setTimeout(() => el.hidden = true, ms); }
  let sheetBack = null;
  function sheet(html, onClose, cls) {
    const was = !$('#sheet').hidden;
    $('#sheetBody').innerHTML = html; $('#sheet').hidden = false; if (!was) sheetBack = document.activeElement; App.onSheetClose = onClose || null;
    const box = $('#sheet .sheet'); box.className = 'sheet pxbox scroll' + (cls ? ' ' + cls : ''); $('#sheetBody').scrollTop = 0;
    if (window.World) World.unroll(box);
    setTimeout(() => { const f = $('#sheetBody').querySelector('button,a,input,select'); (f || $('#sheetClose')).focus({ preventScroll: true }); }, 30);
  }
  function closeSheet() { if ($('#sheet').hidden) return; $('#sheet').hidden = true; const f = App.onSheetClose; App.onSheetClose = null; if (f) f(); if (sheetBack && sheetBack.focus) sheetBack.focus({ preventScroll: true }); }
  $('#sheetClose').onclick = closeSheet;
  $('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

  /* ───────── 상태 ───────── */
  let BOOT = null, M = null, S = null, ME = null;
  const G = { target: null, ri: 0, stage: '2-1', saving: false, dirty: false, savedAt: '', goalSel: null, goalRi: null, q: '', char: null, joint: {}, floor: 0, at: null, move: null, walking: false, ret: null };
  App.state = () => ({ M, S, ME, G, BOOT });

  /* ───────── 모자 화면(로그인·엔딩) ───────── */
  const scene = Pixel.Scene($('#scene'));
  const sayEl = $('#say'), moreEl = $('#more'), whoEl = $('#who'), formEl = $('#form'), inEl = $('#inp'), labEl = $('#flabel'), choicesEl = $('#choices');
  const ABORT = Symbol('abort');
  let GEN = 0, waiter = null, formWaiter = null, choiceWaiter = null, skip = false, typeTO = 0;
  const setMode = m => scene.setMode(m);
  // 말 사이 틈·한 글자씩 나오기는 움직임 줄이기여도 그대로(너무 빠르다는 선생님 말씀, 2026-12-08). 누르면 바로 다 보임
  const wait = (ms, g) => new Promise((res, rej) => setTimeout(() => g === GEN ? res() : rej(ABORT), ms));
  function type(text, g) {
    return new Promise((res, rej) => {
      clearTimeout(typeTO); const cs = [...text]; let i = 0;
      sayEl.textContent = ''; moreEl.hidden = true; scene.typing = true; skip = false;
      const step = () => {
        if (g !== GEN) { scene.typing = false; rej(ABORT); return; }
        if (skip) { sayEl.textContent = text; i = cs.length; } else sayEl.textContent += cs[i++];
        if (i >= cs.length) { scene.typing = false; res(); return; }
        typeTO = setTimeout(step, /[,.!?…]/.test(cs[i - 1]) ? 150 : 32);
      };
      step();
    });
  }
  const advance = g => new Promise((res, rej) => { moreEl.hidden = false; waiter = { res: () => { moreEl.hidden = true; res(); }, rej }; });
  async function line(text, { g, mode, wait: w = true } = {}) { if (mode) setMode(mode); await type(text, g); if (w) await advance(g); }
  function poke() { if (scene.typing) { skip = true; return; } if (waiter) { const w = waiter; waiter = null; w.res(); } }
  function ask(label, { max, secret, ph }, g) {
    return new Promise((res, rej) => {
      labEl.textContent = label; inEl.value = ''; inEl.maxLength = max; inEl.type = secret ? 'password' : 'text'; inEl.placeholder = ph || '';
      formEl.hidden = false; moreEl.hidden = true; setTimeout(() => inEl.focus({ preventScroll: true }), 30);
      formWaiter = { res, rej };
    });
  }
  function choose(opts, g) {
    return new Promise((res, rej) => {
      choicesEl.innerHTML = ''; moreEl.hidden = true;
      opts.forEach((t, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'pxbtn' + (i ? ' alt' : ''); b.textContent = t;
        b.onclick = e => { e.stopPropagation(); choicesEl.innerHTML = ''; choiceWaiter = null; res(i); };
        choicesEl.appendChild(b);
      });
      choiceWaiter = { rej };
      const f = choicesEl.querySelector('button'); if (f) f.focus({ preventScroll: true });
      // 작은 휴대폰(360×640)에서 단추가 여럿이면 화면 아래로 내려감 → 마지막 단추까지 보이게 살짝 내림
      const l = choicesEl.lastElementChild; if (l && l.getBoundingClientRect().bottom > innerHeight) l.scrollIntoView({ block: 'end', behavior: RM ? 'auto' : 'smooth' });
    });
  }
  function abort() {
    GEN++; clearTimeout(typeTO); scene.typing = false;
    for (const w of [waiter, formWaiter, choiceWaiter]) if (w) w.rej(ABORT);
    waiter = formWaiter = choiceWaiter = null;
    formEl.hidden = true; choicesEl.innerHTML = ''; moreEl.hidden = true; scene.hat.shake = 0;
  }
  // 생각 못 한 문제가 생겨도 멈춘 화면으로 두지 않고, 돌아갈 단추를 준다
  function begin(fn) {
    abort(); const g = GEN;
    fn(g).catch(e => {
      if (e === ABORT) return;
      console.error(e); formEl.hidden = true; moreEl.hidden = true; scene.typing = false;
      sayEl.textContent = '앗, 문제가 생겼어요: ' + (e.message || e);
      choose([ME && M && S ? '학교 지도로' : '처음으로 ↺'], g).then(() => { if (ME && M && S) enterGame('#/map'); else { ME = null; begin(g2 => loginFlow(g2, { fast: true })); } }).catch(() => {});
    });
  }
  if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (document.activeElement === inEl) inEl.scrollIntoView({ block: 'center' }); });
  formEl.addEventListener('submit', e => { e.preventDefault(); e.stopPropagation(); if (!formWaiter) return; const w = formWaiter; formWaiter = null; formEl.hidden = true; w.res(inEl.value.trim()); });
  inEl.addEventListener('input', () => { inEl.value = inEl.value.replace(/\D/g, '').slice(0, inEl.maxLength); });
  $('#dlg').addEventListener('click', e => { if (e.target.closest('button,input,form')) return; poke(); });
  $('#scene').addEventListener('click', () => { const b = choicesEl.querySelector('button'); if (scene.hat.mode === 'sleep' && b) b.click(); else poke(); });
  document.addEventListener('keydown', e => {
    if ($('#hatScreen').hidden || !$('#sheet').hidden || e.target.closest('input,button,select,textarea,a')) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const b = choicesEl.querySelector('button'); if (scene.hat.mode === 'sleep' && b) b.click(); else poke(); }
  });

  /* 모자 화면 크기 맞춤: 장면은 기기 화소 정수배, 제목은 글자 점 정수배 */
  const SIDE = matchMedia('(orientation: landscape) and (max-height: 860px) and (min-width: 640px)');
  const COARSE = matchMedia('(pointer: coarse)');
  let fitW = 0;
  function fitHat() {
    const stageEl = $('#hatScreen'); if (stageEl.hidden) return;
    if (COARSE.matches && document.activeElement === inEl && innerWidth === fitW) return;
    fitW = innerWidth;
    const dpr = devicePixelRatio || 1, st = getComputedStyle(stageEl), n = v => parseFloat(v) || 0;
    const h1 = $('#title'), cr = $('#crest'), headEl = $('.hhead'), wrapEl = $('.scene-wrap'), dlgBox = $('#dlg'), cv = $('#scene');
    Pixel.crisp(stageEl, h1);
    h1.style.fontSize = h1.style.letterSpacing = '';
    let m = Math.max(1, Math.round(n(getComputedStyle(h1).fontSize) * dpr / 15)), tight = false;
    const setH1 = () => {
      const fp = m / dpr, k = Math.max(1, Math.round(15 * m * 1.5 / 31));
      h1.style.fontSize = 15 * fp + 'px'; h1.style.letterSpacing = tight ? '0px' : fp + 'px'; h1.style.setProperty('--fp', fp + 'px');
      cr.style.width = (33 * k / dpr) + 'px'; cr.style.height = (31 * k / dpr) + 'px';
    };
    setH1();
    const room = headEl.clientWidth, gapB = n(getComputedStyle($('.brand')).columnGap);
    while ((m > 1 || !tight) && cr.offsetWidth + gapB + h1.offsetWidth > room) { if (!tight) tight = true; else { tight = false; m--; } setH1(); }
    const sub = $('.sub'), subLH = n(getComputedStyle(sub).fontSize) * 1.6;
    if (sub.offsetHeight > subLH) sub.style.letterSpacing = '0px';
    const vh = innerHeight, padTop = n(st.paddingTop);
    let aw, ah;
    if (SIDE.matches) { const col2 = dlgBox.offsetWidth + 16; aw = document.documentElement.clientWidth - n(st.paddingLeft) - n(st.paddingRight) - n(st.columnGap) - col2 - 16; ah = vh - padTop - 32; }
    else { aw = wrapEl.clientWidth - 16; ah = vh - padTop - headEl.offsetHeight - n(st.rowGap) * 2 - n(getComputedStyle(dlgBox).minHeight) - 64; }
    ah = Math.max(ah, 140);
    const s = Math.max(1, Math.floor(Math.min(aw, ah * scene.W / scene.H) * dpr / scene.W));
    const cw = scene.W * s / dpr, ch = scene.H * s / dpr;
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    stageEl.style.setProperty('--sceneW', cw + 'px');
    stageEl.style.setProperty('--col1', (cw + 16) + 'px');
    Pixel.crisp($('#banner'));
  }
  addEventListener('resize', () => { fitHat(); });
  SIDE.addEventListener('change', fitHat);
  if (document.fonts) document.fonts.ready.then(fitHat);

  function showScreen(which) {
    $('#hatScreen').hidden = which !== 'hat'; $('#game').hidden = which !== 'game'; $('#staff').hidden = which !== 'staff';
    if (which === 'hat') { fitHat(); requestAnimationFrame(fitHat); }
  }
  App.showScreen = showScreen;

  /* ───────── 로그인 ───────── */
  async function loginFlow(g, { fast = false } = {}) {
    showScreen('hat'); $('#banner').hidden = true; scene.clear();
    $('#hatFoot').innerHTML = `<span>${API.DEMO ? '체험 모드(들어올 때마다 처음부터) — 학번 <b>10101</b> · 코드 <b>123456</b> (2학년 2학기 변경 체험: <b>20101</b>)' : '학번과 비밀 코드로 들어와요'}</span>${API.DEMO && API.MAILBOX ? `<button class="link" type="button" data-mail>${ic('mailbox', '#24407a', 'sm')} 우편함 · 바뀐 점</button>` : ''}<button class="link" type="button" id="toStaff">선생님이신가요? 교사 코드로 들어가기</button>`;
    $('#toStaff').onclick = () => { location.hash = '#/staff'; };
    setMode('sleep');
    if (!BOOT) {
      whoEl.hidden = true; sayEl.textContent = '( 자료를 불러오는 중… )';
      try { await loadBoot(); } catch (e) { sayEl.textContent = '자료를 불러오지 못했어요. 인터넷 연결을 확인해 주세요. (' + e.message + ')'; await choose(['다시 시도 ↺'], g); return begin(g2 => loginFlow(g2, { fast })); }
    }
    if (!fast) {
      whoEl.hidden = true;
      sayEl.textContent = '( 운동장 책 더미 위에서 낡은 모자 하나가 드르렁 코를 골고 있다… )';
      await choose(['▶ 모자 깨우기'], g);
    }
    whoEl.hidden = false;
    setMode('wake'); await wait(650, g); setMode('idle');
    if (!fast) {
      await line('…으음, 누구야? 한창 잘 자고 있었는데.', { g });
      await line('아, 과목 고르러 왔구나! 난 길잡이 모자. 벌써 몇 년째 이 학교에서 교과 선택을 돕고 있어.', { g });
    }
    await line('네가 고른 과목으로 어떤 학과에 갈 수 있는지 같이 보자. 먼저 학번 다섯 자리를 적어 줘.', { g, wait: false });
    let id;
    for (;;) {
      id = await ask('학번 5자리', { max: 5, ph: '10101' }, g);
      if (/^[123]\d{4}$/.test(id) && +id.slice(1, 3) >= 1 && +id.slice(3) >= 1) break;
      await line('음, 그건 학번이 아닌데? 학번은 1·2·3으로 시작하는 다섯 자리 숫자야. 다시 적어 줘.', { g, mode: 'puzzled', wait: false });
    }
    const gr = +id[0], cl = +id.slice(1, 3), no = +id.slice(3);
    await line(`흠, ${gr}학년 ${cl}반 ${no}번이구나.`, { g, mode: 'think', wait: false });
    await wait(700, g);
    await line('이제 담임 선생님께 받은 비밀 코드 여섯 자리를 적어 줘. 옆 사람한테는 보여 주지 말고.', { g, mode: 'idle', wait: false });
    let r;
    for (;;) {
      const code = await ask('비밀 코드 6자리', { max: 6, secret: true, ph: '••••••' }, g);
      setMode('think'); sayEl.textContent = '( 모자가 코드를 곰곰이 살핀다… )';
      try { [r] = await Promise.all([API.login(id, code), wait(900, g)]); break; }
      catch (e) {
        if (e === ABORT) throw e;
        if (e.code === 'nouser') { await line('어? 그 학번은 명단에 없어. 학번을 잘못 적었는지 다시 확인해 줘.', { g, mode: 'puzzled', wait: false }); await choose(['학번 다시 넣기'], g); return begin(g2 => loginFlow(g2, { fast: true })); }
        if (e.code === 'locked') { await line(`코드를 너무 많이 틀려서 잠깐 잠갔어. ${e.minutes || 1}분 뒤에 다시 적어 보거나, 담임 선생님께 비밀 코드를 다시 여쭤봐.`, { g, mode: 'puzzled', wait: false }); await choose(['처음으로'], g); return begin(g2 => loginFlow(g2, { fast: true })); }
        if (e.code === 'badcode') { await line(`그 코드 아닌데? 비밀 코드 여섯 자리를 다시 확인해 줘.${e.left != null ? ` (남은 기회 ${e.left}번)` : ''}`, { g, mode: 'puzzled', wait: false }); continue; }
        await line('인터넷이 잠깐 끊긴 것 같아. 조금 있다가 코드를 다시 적어 줘. (' + e.message + ')', { g, mode: 'puzzled', wait: false });
      }
    }
    let resumed;
    try { resumed = setupStudent(r); }
    catch (e) {                                 // 예: 그 입학년도 편성표가 아직 없음
      ME = null; M = S = null; API.logout();
      await line(`흠… ${e.message}`, { g, mode: 'puzzled', wait: false });
      await choose(['처음으로 ↺'], g); return begin(g2 => loginFlow(g2, { fast: true }));
    }
    setMode('happy'); scene.burst(14);
    await line(`맞았어! 어서 와, ${r.me.이름}.`, { g });
    if (ME.change) {
      await line(`이번은 '${ME.round}' 회차야. ${Core.semName(prevSem(ME.openFrom))}까지는 실제로 들은 과목이라 잠가 뒀어.`, { g, mode: 'idle' });
      await line(`${Core.semName(ME.openFrom)}부터 다시 고르면 돼. 지난번에 낸 과목을 미리 넣어 뒀으니까, 바꾸고 싶은 과목만 바꿔.`, { g });
    }
    let again = false;   // '처음부터 다시 하기' → 진로 캠프에서 계열부터 다시(캐릭터 창과 같게, 2026-12-08)
    if (resumed) {
      await line(`또 왔네. 지난번엔 ${floorOf(G.stage)}층 ${Core.semName(G.stage)} 교실에 있었어. 거기서 이어서 할래?`, { g, mode: 'idle', wait: false });
      const keepNote = ME.last ? ' 전에 낸 제출서는 새로 내기 전까지 그대로 남아 있어.' : '';
      for (;;) {
        const c = await choose(['이어서 하기 ▶', '특정 학기부터 다시 하기', '처음부터 다시 하기'], g);
        if (c === 0) return enterSchool(true);
        if (c === 1) {
          const sems = M.stages.filter(s => Core.isOpen(S, s.key) && s.blocks.length);
          await line('어느 학기부터 다시 고를래? 고른 학기부터 마지막 학기까지 익힌 스킬을 전부 지울 거야.', { g, mode: 'think', wait: false });
          const k = await choose([...sems.map(s => `${s.name}부터`), '돌아가기'], g);
          if (k < sems.length) {
            const from = sems[k].key, n = resetFrom(from);
            G.stage = from; markDirty(); setMode('happy');
            await line(`${n ? `${Core.semName(from)}부터 스킬 ${n}개를 지웠어.` : `${Core.semName(from)}부터는 원래 비어 있었어.`} ${floorOf(from)}층 교실에서 다시 골라 봐.${keepNote}`, { g });
            return enterSchool(true);
          }
        } else {
          await line(`처음부터 하면 익힌 스킬, 전직 목표, 전직까지 전부 지우고 진로 캠프에서 계열부터 다시 골라. 진짜 처음부터 할래?${keepNote}`, { g, mode: 'puzzled', wait: false });
          if (await choose(['응, 처음부터', '아니, 돌아가기'], g) === 0) {
            resetAll(); again = true;
            await line('다 비웠어. 진로 캠프에서 계열부터 다시 골라 보자.', { g, mode: 'idle' });
            break;
          }
        }
        await line('그래, 그럼 어떻게 할래?', { g, mode: 'idle', wait: false });
      }
    }
    await line('규칙은 간단해. 계열은 네 직업, 과목은 스킬, 학교 층은 학년이야. 2층은 1학년, 3층은 2학년, 4층은 3학년.', { g, mode: 'idle' });
    await line('교실마다 정해진 칸 수만큼 스킬을 익혀. 어떤 스킬은 앞 학기에 다른 스킬을 먼저 익혀야 열려.', { g });
    await line('빈 칸을 다 채우면 5층 계단 위 옥상 문이 열려. 옥상에선 네 스킬로 갈 수 있는 학과를 전부 보여 줄게. 하나로 정해 주진 않아. 고르는 건 너야. 준비됐어?', { g, wait: false });
    await choose(['모험 시작 ▶'], g);
    setMode('happy'); scene.burst(10);
    if (again) { G.at = null; G.cdraft = null; G.rechoose = true; return enterGame('#/char/new'); }
    enterSchool(true);
  }
  const prevSem = k => Core.SEMS[Math.max(0, Core.semIdx(k) - 1)];
  // from 학기부터 뒤 학기까지 고른 과목 빼기 → 뺀 개수
  function resetFrom(from) {
    const i = Core.semIdx(from), n = S.picks.size;
    S.picks = new Set([...S.picks].filter(k => Core.semIdx(k.slice(0, 3)) < i)); Core.prune(M, S);
    return n - S.picks.size;
  }

  // 처음으로: 끼운 장비를 모두 빼고 목표 학과도 지움 → 뺀 개수
  function resetAll() {
    const n = resetFrom(S.openFrom);
    G.target = null; G.ri = 0; G.goalSel = null; G.goalRi = null; G.stage = firstOpenStage();
    if (G.char && G.char.j) { G.char = Object.assign({}, G.char); delete G.char.j; }   // 스킬을 다 지우면 전직도 풀림
    markDirty();
    return n;
  }

  async function loadBoot() {
    BOOT = await API.boot();
    const names = new Set(ICON_EXTRA);
    (BOOT.data.courses || []).forEach(r => r['아이콘'] && names.add(r['아이콘']));
    (BOOT.data.majors || []).forEach(r => r['아이콘'] && names.add(r['아이콘']));
    Pixel.preload([...names], ['#1a1230', '#fdf8ea', '#f0b429']);
  }

  // 로그인 결과로 모델·상태 만들기. 이어하기면 true
  function setupStudent(r) {
    const st = r.settings || {};
    ME = Object.assign({}, r, { change: (r.openFrom || '2-1') !== '2-1' });
    M = Core.buildModel(BOOT.data, { year: r.me.입학년도, std: { subjectTotal: +st.교과기준 || 174, basicMax: +st.기초상한 || 81, activity: +st.창체 || 18 } });
    if (!M.stages.some(s => s.fixed.length || s.blocks.length)) throw new Error(`${r.me.입학년도} 입학생 편성표가 아직 없어요. 담임 선생님께 알려 주세요.`);
    const local = API.LS.get(localKey(), null);
    // 이 기기에만 남은 선택(저장하지 못한 것)이 서버 것보다 새것이면 그것을 쓴다.
    // 기기 시각은 세계 표준시(…Z), 서버 시각은 한국 시각(+09:00)이라 글자로 비교하면 9시간 어긋난다 → 시각으로 비교
    const when = p => (p && Date.parse(p.at)) || 0;
    let prog = r.progress, fromLocal = false;
    if (local && (!prog || when(local) > when(prog))) { prog = local; fromLocal = true; }
    let picks;
    if (prog && prog.sems) picks = Core.fromSems(prog.sems);
    else if (r.last && r.last.sems) picks = Core.fromSems(r.last.sems);
    else if (r.prev && r.prev.sems) picks = Core.fromSems(r.prev.sems);
    else picks = [];
    S = Core.makeState(M, { openFrom: r.openFrom || '2-1', taken: r.taken || {}, picks });
    const lost = picks.filter(k => Core.isOpen(S, k.slice(0, 3)) && !S.picks.has(k)).map(k => k.slice(4));
    if (lost.length) setTimeout(() => toast(`편성표가 바뀌어 빠진 과목: ${lost.join(', ')}`, 5000), 1200);
    G.target = prog && prog.target ? prog.target.id : null; G.ri = prog && prog.target ? prog.target.ri || 0 : 0;
    G.stage = prog && prog.stage && Core.semKey(prog.stage) && Core.isOpen(S, prog.stage) ? prog.stage : firstOpenStage();
    G.dirty = false; G.savedAt = prog ? prog.at : '';
    const src = prog || r.last || r.prev || {};
    G.char = src.char && typeof src.char === 'object' ? Object.assign({ c: Sprites.CLASSES[src.char.c] ? src.char.c : '', l: +src.char.l || 0, g: +src.char.g || 0 }, src.char.j && M.byId[src.char.j] ? { j: String(src.char.j) } : {}) : null;
    G.joint = Core.cleanJoint(src.joint); G.floor = 0; G.at = null; G.move = null; G.cdraft = null;
    $('#me').textContent = `${r.me.학년}학년 ${r.me.반}반 ${r.me.번호}번 ${r.me.이름}`;
    setSave(prog ? `저장됨 ${fmtTime(prog.at)}` : '');
    if (fromLocal) { G.dirty = true; setSave('이 기기에 둔 것 · 곧 저장'); clearTimeout(saveTO); saveTO = setTimeout(saveNow, 2000); }   // 서버에도 올려 둔다
    return !!(prog && (prog.sems && Object.values(prog.sems).some(v => v && v.length)));
  }
  const firstOpenStage = () => (M.stages.find(s => Core.isOpen(S, s.key) && s.blocks.length) || M.stages.find(s => Core.isOpen(S, s.key)) || M.stages[2]).key;
  const localKey = () => `iq-prog-${ME.me.학번}-${ME.round || ''}`;

  function enterGame(hash) { showScreen('game'); if (location.hash === hash) route(); else location.hash = hash; }
  // 학교로 들어가기: 캐릭터가 없으면 캐릭터 만들기 → 정문(교장선생님) → 층.
  // 로그인해서 들어올 때(fromLogin)는 언제나 정문으로 — 다시 온 학생은 교장선생님이 짧게 맞아 주고 지난번 층으로 올라간다.
  // 학교 안에서 부를 때(옥상에서 '스킬 바꾸러 가기' 등)는 현관에서 바로 걸어 올라감.
  function enterSchool(fromLogin) {
    if (!G.char) return enterGame('#/char/new');
    if (!G.char.g || fromLogin) return enterGame('#/gate');
    G.move = { from: 0 }; G.at = null; enterGame('#/floor/' + floorOf(G.stage));
  }

  /* ───────── 저장(이어하기) ───────── */
  let saveTO = 0;
  function setSave(t, err) { const el = $('#saveState'); el.textContent = t; el.classList.toggle('err', !!err); }
  function progress() { return { round: ME.round || '', stage: G.stage, target: G.target ? { id: G.target, ri: G.ri } : null, sems: Core.toSems(M, S), char: G.char, joint: G.joint || {}, ver: BOOT.ver }; }
  function markDirty() {
    G.dirty = true; API.LS.set(localKey(), Object.assign(progress(), { at: new Date().toISOString() }));
    setSave('바뀜 · 곧 저장');
    clearTimeout(saveTO); saveTO = setTimeout(saveNow, 4000);
  }
  async function saveNow(keep) {
    clearTimeout(saveTO);
    if (!G.dirty || !ME) return;
    if (G.saving) { saveTO = setTimeout(saveNow, 1500); return; }
    G.saving = true; G.dirty = false; setSave('저장 중…');
    try { const r = await API.save(progress(), keep); G.savedAt = r.at; setSave(`저장됨 ${fmtTime(r.at)}`); }
    catch (e) { G.dirty = true; setSave(e.code === 'token' ? '다시 들어와야 저장돼요' : '저장 못 함 · 이 기기에 보관', true); if (e.code !== 'token') saveTO = setTimeout(saveNow, 15000); }
    finally { G.saving = false; }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });
  addEventListener('pagehide', () => saveNow(true));

  /* ───────── 길잡이: 라우터 ───────── */
  // keep=true: 다시 그려도 보던 위치 그대로(장비 끼우기·빼기)
  function route(keep) {
    const h = location.hash || '#/', y = scrollY;
    if (h.startsWith('#/staff')) { if (window.Staff) Staff.start(); return; }
    if (!ME) { if (!$('#hatScreen').hidden && GEN > 0 && h === '#/') return; return begin(g => loginFlow(g)); }
    const [, tab, arg] = h.split('/');
    if (!G.char && tab !== 'char') { location.replace('#/char/new'); return; }
    // 계열은 캠프에서만 고른다(처음 · '처음부터 다시 하기'). 캐릭터가 이미 있으면 캐릭터 창(모습만)으로
    if (tab === 'char' && arg === 'new' && G.char && !G.rechoose) { location.replace('#/char'); return; }
    if (!(tab === 'char' && arg === 'new')) G.rechoose = false;
    // 옥상(전직·제출서)은 5층 가운데 계단으로만 올라간다(2026-12-07 선생님: 한 번에 올라가면 안 됨). 주소를 바로 쳐도 지금 층으로
    if ((tab === 'roof' || tab === 'ending') && G.floor !== 6) { toast('옥상은 5층 가운데 계단으로 올라가요'); location.replace('#/floor/' + (G.floor >= 2 && G.floor <= 5 ? G.floor : floorOf(G.stage))); return; }
    if (!$('#hatScreen').hidden) abort();
    showScreen('game'); topbarH(); if (keep !== true) closeSheet();
    const cur = { floor: 'map', gate: 'map', roof: 'map', ending: 'map' }[tab] || tab || 'map';
    document.querySelectorAll('#tabs a').forEach(a => { if (a.dataset.tab === cur) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    // 층의 교실(진로교실·진학 상담실·도서실 등)에서 들어온 화면이면 그 교실로 돌아가는 단추
    if (!RET_TABS.includes(tab)) G.ret = null;
    // 교실에서 오지 않았어도(위쪽 단추로 왔어도) 지금 층 배치도로 돌아가는 단추
    const mapBack = !G.ret && G.char && G.char.g && (['goal', 'credits', 'stage'].includes(tab) || (tab === 'char' && arg !== 'new'));
    const rb = $('#retbar'); rb.hidden = !G.ret && !mapBack;
    const bf = G.floor || floorOf(G.stage);
    rb.innerHTML = G.ret ? `<button class="pxbtn sm plain" type="button" id="retBtn">◀ ${G.ret.floor}층 ${esc(G.ret.label)}로 돌아가기</button>`
      : mapBack ? `<button class="pxbtn sm plain" type="button" id="retBtn">◀ ${bf === 6 ? '옥상으로' : `학교 지도 ${bf}층으로`} 돌아가기</button>` : '';
    const v = $('#view');
    v.dataset.tab = tab || 'map';
    if (tab === 'stage') { if (arg && Core.semKey(arg)) G.stage = arg; v.innerHTML = vStage(G.stage); }
    else if (tab === 'goal') { if (arg) { const id = decodeURIComponent(arg); if (id !== G.goalSel) G.goalRi = null; G.goalSel = id; const sm = M.byId[G.goalSel]; if (sm) G.gOpen = sm.f; } v.innerHTML = vGoal(); }
    else if (tab === 'credits') v.innerHTML = vCredits();
    else if (tab === 'char') v.innerHTML = vChar(arg === 'new');
    else if (tab === 'gate') v.innerHTML = vGate();
    else if (tab === 'floor') { const n = Math.min(5, Math.max(2, +arg || floorOf(G.stage))); v.innerHTML = vFloor(n); }
    else if (tab === 'roof') v.innerHTML = vRoof();
    else if (tab === 'ending') v.innerHTML = vSubmit();
    else { v.dataset.tab = 'map'; v.innerHTML = vSchool(); }
    if (keep === true) holdY(y);
    else if (tab !== 'goal' || !arg) scrollTo({ top: 0 });
    mount(tab, arg);
  }
  // 다시 그린 뒤 보던 위치로. 도트 글자 크기 맞춤(pixel.js crisp)이 바로 뒤 마이크로태스크에서 높이를 바꾸므로 그 뒤에 한 번 더
  function holdY(y, then) { scrollTo(0, y); queueMicrotask(() => { scrollTo(0, y); if (then) then(); }); }
  addEventListener('hashchange', () => route());
  const RET_TABS = ['goal', 'credits', 'char'];
  $('#retbar').addEventListener('click', e => {
    if (!e.target.closest('#retBtn')) return;
    if (!G.ret) { const f = G.floor || floorOf(G.stage); location.hash = f === 6 ? '#/roof' : '#/floor/' + f; return; }
    const r = G.ret; G.ret = null; G.at = r.at; location.hash = '#/floor/' + r.floor;
  });
  $('#tabs').addEventListener('click', e => { const a = e.target.closest('a'); if (a && a.getAttribute('href') === location.hash) route(); });
  $('#logout').onclick = async () => { await saveNow(); ME = null; G.ret = null; M = S = null; API.logout(); location.hash = '#/'; begin(g => loginFlow(g, { fast: true })); };

  /* ───────── 월드맵 ───────── */
  function stageLabel(k) {
    const st = Core.stageState(M, S, k);
    return { done: '완료', part: '고르는 중', none: '시작 전', locked: '잠김(들은 학기)', fixed: '지정 과목만' }[st] || st;
  }
  function hatHint() {
    const empty = Core.emptySlots(M, S), cr = Core.credits(M, S);
    if (cr.basic.over) return `잠깐! 국어·수학·영어가 ${cr.basic.got}학점이야. ${cr.basic.max}학점까지만 돼. 교실에 가서 국·수·영 스킬 하나를 다른 교과 스킬로 바꿔 줘.`;
    if (!S.picks.size) return `${floorOf(firstOpenStage())}층 교실로 가서 ${Core.semName(firstOpenStage())} 스킬부터 익혀 봐. 가고 싶은 학과가 있으면 위쪽 '전직 안내'에서 어떤 스킬이 필요한지 먼저 봐도 좋아.`;
    if (empty) return `빈 칸이 아직 ${empty}개 남았어. 다 채워야 옥상 문이 열려. 올라가면 네 스킬로 갈 수 있는 학과를 세어 줄게.`;
    return '빈 칸 다 채웠네! 수고했어. 이제 5층 가운데 계단으로 옥상에 올라가. 마음에 드는 학과로 전직하고 제출서를 내면 끝이야.';
  }
  // 학교 지도 위 모자 한마디(그림은 캔버스라 그린 뒤 붙임)
  function mountHint() {
    const row = $('.hint-row'); if (!row) return;
    row.innerHTML = '';
    const c = Pixel.hatCanvas(Core.credits(M, S).basic.over ? 'puzzled' : S.picks.size && !Core.emptySlots(M, S) ? 'happy' : 'idle');
    const b = document.createElement('p'); b.className = 'bub pxbox'; b.textContent = hatHint();
    row.append(c, b);
  }
  function creditSummary(cr) {
    const rows = [1, 2, 3].map(g => `<tr><td>${g}학년</td><td class="n">${cr.grades[g].got} / ${cr.grades[g].planned}학점</td><td>${bar(cr.grades[g].got, cr.grades[g].planned)}</td></tr>`).join('');
    return `<table class="ctable"><tbody>${rows}<tr class="sum"><td>합계</td><td class="n">${cr.total.got} / ${cr.total.planned}학점</td><td></td></tr></tbody></table>${basicBox(cr)}`;
  }
  const bar = (v, max, cls = '') => `<span class="bar ${v >= max && max ? 'ok' : ''} ${cls}" aria-hidden="true"><i style="width:${max ? Math.min(100, v / max * 100) : 0}%"></i></span>`;
  function basicBox(cr) {
    const b = cr.basic;
    if (b.over) return `<div class="box warn">${ic('alert-triangle', '#5c2a0c')} 국어·수학·영어 합이 <b>${b.got}학점</b>이에요. 교육과정 기준은 <b>${b.max}학점 이하</b> — 국·수·영 과목 하나를 다른 교과로 바꿔 주세요.</div>`;
    if (b.canReach > b.max) return `<p class="note">국어·수학·영어 ${b.got}학점 (기준 ${b.max}학점 이하). 빈 칸을 국·수·영으로 다 채우면 넘을 수 있어요.</p>`;
    return `<p class="note">국어·수학·영어 ${b.got}학점 (기준 ${b.max}학점 이하)</p>`;
  }
  function targetCard(m) {
    const f = Core.fit(M, S, m, G.ri);
    return `<div class="row">${ic(m.ic, '#fdf8ea', 'x2')}<div><b style="font-size:18px">${esc(m.n)}</b><br><span class="note">${esc(ruleName(f.r))}${f.free ? ' · 꼭 익힐 스킬 조건 없음' : ` 기준 · ${f.missing ? `스킬 ${f.missing}개 더 필요` : '필요한 스킬을 다 익혔어요!'}`}</span></div></div>
      ${f.missing ? `<p><span class="slots">${Array.from({ length: Math.min(f.missing, 8) }, () => '<i></i>').join('')}</span> <span class="need">${esc(f.missCore.map(x => x.c).concat(f.nof.filter(g => g.short).map(g => g.label)).slice(0, 4).join(', '))}</span></p>` : ''}
      <div class="row"><a class="pxbtn sm" href="#/goal/${encodeURIComponent(m.id)}">${ic('route', '#1a1230')} 노선도 보기</a></div>`;
  }
  // 고를 칸 없이 지정 과목만 있는 학기면 그 과목들
  const fixedOnly = k => { const s = M.st[k]; return s && !s.blocks.length ? s.fixed.map(x => x.c) : []; };
  const ruleName = r => r.ex ? (/예시/.test(r.u) ? r.u : '연계 추천(예시)') : `${r.u}${r.y ? ' ' + r.y : ''}`;

  /* ───────── 장비창(학기 스테이지) ───────── */
  function vStage(k) {
    const s = M.st[k]; if (!s) return '';
    const cr = Core.credits(M, S), c = cr.sems[k], open = Core.isOpen(S, k);
    const idx = Core.semIdx(k), prevK = Core.SEMS[idx - 1], nextK = Core.SEMS[idx + 1];
    const tgt = G.target && M.byId[G.target], tf = tgt ? Core.fit(M, S, tgt, G.ri) : null;
    const goalSet = new Set(tf ? tf.core.concat(tf.rec).map(x => x.c).concat(tf.nof.flatMap(g => g.from)) : []);
    const fset = new Set(G.char && G.char.c ? fieldCourses(G.char.c) : []);
    let body = '';
    if (!open) {
      const sc = Core.semCourses(M, S, k);
      body += `<section class="win"><h2>${ic('lock', '#ffe08a')} ${sc.record ? '이미 들은 과목' : '이 학기 지정 과목'}</h2>
        <p class="note">${sc.record ? '실제로 들은 과목이라 바꿀 수 없어요.' : k[0] === '1' ? '1학년은 학교가 정한 기본 스킬(공통과목)을 익혀요. 1학년 교양 선택은 들은 것으로 학점을 셉니다.' : '이 학기는 잠겨 있어요.'}</p>
        <div class="fixedrow">${[...sc.fixed, ...sc.chosen].map(x => fxChip(k, x)).join('')}</div>
        ${!sc.record && s.blocks.length ? `<p class="note">선택(${s.blocks.map(b => `블록 ${esc(b.id)}: ${b.items.map(esc).join('·')} 중 ${b.pick}`).join(' / ')})</p>` : ''}</section>`;
    } else {
      body += `<section class="win"><h2>${ic('school', '#ffe08a')} 기본 스킬 · 학교 지정</h2><div class="fixedrow">${s.fixed.map(x => fxChip(k, x.c)).join('') || '<span class="note">없음</span>'}</div></section>`;
      if (!s.blocks.length) body += `<section class="win"><p class="note" style="margin:0">이 학기는 고를 과목이 없어요. 지정 과목만 들어요.</p></section>`;
      s.blocks.forEach(b => {
        const on = Core.picksOfBlock(S, b);
        body += `<section class="win"><div class="blk-h"><span class="nm">블록 ${esc(b.id)}</span><span class="rule">${b.items.length}과목 중 <b>${b.pick}</b>과목 고르기</span><span class="spacer"></span>
          <span class="slots" aria-label="${on.length}/${b.pick}칸">${Array.from({ length: b.pick }, (_, j) => `<i class="${j < on.length ? 'f' : ''}"></i>`).join('')}</span></div>
          <div class="skills">${b.items.map(x => skillSlot(k, b, x, goalSet.has(x), fset)).join('')}</div></section>`;
      });
    }
    const nav = `<div class="navrow">${prevK ? `<a class="pxbtn plain" href="#/stage/${prevK}">◀ ${Core.semName(prevK)}</a>` : '<span></span>'}
      ${nextK ? `<a class="pxbtn" href="#/stage/${nextK}">${Core.semName(nextK)} ▶</a>` : '<span></span>'}</div>`;
    const rk = Core.ranking(M, S).slice(0, 6);
    return `<div class="stage-h"><h2>${ic('book', '#ffe08a', 'x2')} 스킬북 · ${s.name} <small>${floorOf(k)}층</small></h2>
      <span class="meter">이 학기 <b>${c.got}</b>/${c.planned}학점 ${bar(c.got, c.planned)}${c.empty ? ` · 빈 칸 ${c.empty}` : ''}</span>
      <a class="pxbtn sm" href="#/floor/${floorOf(k)}">${floorOf(k)}층으로 가기</a><button class="pxbtn plain sm" type="button" data-act="restart">처음으로 ↺</button></div>
      <div class="semtabs">${Core.SEMS.map(q => `<a href="#/stage/${q}" ${q === k ? 'aria-current="page"' : ''}>${Core.semName(q)}</a>`).join('')}</div>
      ${open && semWait(k) ? `<div class="box warn">${ic('lock', '#5c2a0c')} ${waitMsg(semWait(k))} <a href="#/stage/${semWait(k).k}">${Core.semName(semWait(k).k)}로 가기</a></div>` : ''}
      ${open ? `<div class="box info">${ic('book', '#24407a', 'sm')} 스킬북은 내 스킬을 보는 책이에요. 스킬을 누르면 설명과 그 스킬을 익히는 교실이 나와요. 익히기·지우기는 ${floorOf(k)}층 교실에 가서 해요.</div>` : ''}
      <div class="cols"><div>${body}${nav}</div>
      <aside>
        <section class="win"><h2>${ic('target', '#ffe08a')} 전직 목표</h2>${tgt ? targetCard(tgt) : `<p class="note">전직 목표 학과를 정하면 필요한 스킬에 '목표' 표시가 붙어요.</p><a class="pxbtn sm" href="#/goal">학과 고르기</a>`}</section>
        <section class="win"><h2>${ic('star', '#ffe08a')} 스킬이 맞는 학과</h2>
          <ol class="gauges">${rk.map(x => `<li><button type="button" data-major="${esc(x.m.id)}">${ic(x.m.ic, '#fdf8ea')}<span class="nm">${esc(x.m.n)}</span><span class="lbl ${!x.f.missing && x.f.tot ? 'ok' : ''}">${x.f.free ? '조건 없음' : !x.f.tot ? '' : x.f.missing ? `${x.f.missing}과목 더` : '열림!'}</span></button></li>`).join('')}</ol>
          <p class="note">익힌 스킬이 많이 맞는 순서예요. 누르면 학과 소개를 봐요.</p></section>
        <section class="win"><h2>${ic('list-check', '#ffe08a')} 학점</h2>${creditSummary(cr)}</section>
      </aside></div>`;
  }
  // 학기 순서(2026-12-04 선생님 요청): 앞 학기(이번 회차에 고르는 학기) 빈 칸을 다 채워야 다음 학기 스킬을 새로 익힌다.
  // 보기·지우기는 언제나 된다. 더 고를 수 있는 스킬이 없는 블록(선수 과목·중복으로 막힘)은 채운 것으로 본다.
  function blockLeft(k, b) { const on = Core.picksOfBlock(S, b).length; if (on >= b.pick) return 0; return b.items.some(c => Core.canPick(M, S, k, c).ok) ? b.pick - on : 0; }
  function semLeft(k) { const s = M.st[k]; return s && Core.isOpen(S, k) ? s.blocks.reduce((a, b) => a + blockLeft(k, b), 0) : 0; }
  function semWait(k) { const i = Core.semIdx(k); for (const q of Core.SEMS.slice(0, i)) { const n = semLeft(q); if (n) return { k: q, n }; } return null; }
  function pickCheck(k, c) { const cp = Core.canPick(M, S, k, c); if (cp.ok && !cp.on) { const w = semWait(k); if (w) return { ok: false, why: 'order', wait: w }; } return cp; }
  const waitMsg = w => `${Core.semName(w.k)} 빈 칸 ${w.n}개를 먼저 채워야 익힐 수 있어요.`;
  const fxChip = (k, c) => `<button type="button" class="fx" data-course="${esc(c)}" data-sem="${k}">${ic((M.C[c] || {}).ic || 'book', '#fdf8ea', 'sm')}${esc(c)} <small>${Core.creditOf(M, k, c)}학점</small></button>`;
  // 과목 카드(창)
  // 이수 학점 한눈에: 국·수·영 · 공통 · 일반 · 진로 · 융합 · 전체(2026-12-08 선생님: 스킬을 고를 때마다 학점 변화가 보이게)
  const CR_T = ['공통', '일반', '진로', '융합'];
  const crItems = cr => [['국·수·영', cr.basic.got, `/${cr.basic.max} 이하`, cr.basic.over], ...CR_T.map(t => [t, cr.byType[t] || 0]), ['전체', cr.total.got, `/${cr.total.planned}`]];
  // prev: 바로 전 학점 → 바뀐 칸에 +/− 표시
  function creditBar(cr, prev) {
    const P = prev ? crItems(prev) : null;
    return `<div class="crbar" role="group" aria-label="이수 학점(1~3학년 합)"><span class="cr-cap">이수 학점 <small>1~3학년 합</small></span>${crItems(cr).map(([l, n, of, bad], i) => { const d = P ? n - P[i][1] : 0;
      return `<span class="cr-i${bad ? ' bad' : ''}${d ? ' chg' : ''}"><small>${l}</small><b>${n}</b>${of ? `<i>${of}</i>` : ''}${d ? `<em class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : '−'}${Math.abs(d)}</em>` : ''}</span>`; }).join('')}</div>`;
  }
  // 스킬 두루마리: 익히면(지우면) 어느 학점이 얼마나 바뀌는지 미리
  function crPreview(k, c, add) {
    const S2 = Object.assign({}, S, { picks: new Set(S.picks) }); S2.picks[add ? 'add' : 'delete'](`${k}|${c}`);
    const a = Core.credits(M, S2), A = crItems(a), B = crItems(Core.credits(M, S));
    const ch = A.map((x, i) => [x[0], x[1] - B[i][1], x[1]]).filter(x => x[1]);
    return ch.length ? `<p class="crprev">${add ? '익히면' : '지우면'} 학점: ${ch.map(([l, d, n]) => `${l} <b class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : '−'}${Math.abs(d)}</b>${l === '국·수·영' ? ` <small>(${n}/${a.basic.max}${a.basic.over ? ', 넘어요!' : ''})</small>` : l === '전체' ? ` <small>(${n}/${a.total.planned})</small>` : ''}`).join(' · ')}</p>` : '';
  }
  function openCourse(k, c, fromBlock) {
    const x = M.C[c] || { n: c, k: [] }, b = Core.blockOf(M, k, c), on = S.picks.has(`${k}|${c}`);
    const where = [];
    if (M.fixedAt[c]) where.push(`${Core.semName(M.fixedAt[c])} 학교 지정`);
    (M.offer[c] || []).forEach(o => where.push(`${Core.semName(o.sem)} 블록 ${o.b.id}`));
    const rel = M.majors.filter(m => m.rules.some(r => r.core.includes(c) || r.rec.includes(c) || r.nof.some(g => g.from.includes(c))));
    const pre = M.PRE[c] || [], next = M.NEXT[c] || [];
    let act = '';
    // 스킬은 층의 교실(블록)에서만 익히고 지운다(2026-12-07 선생님: 스킬북·전직 안내에서 바로 익히면 모험을 안 함).
    // 다른 곳(스킬북·노선도·캐릭터·모험 기록)에서 연 두루마리는 보기 + 그 교실로 가는 단추만.
    const rm = b && !fromBlock && Core.isOpen(S, k) ? roomOf(k, b.id) : null;
    if (b && !fromBlock && Core.isOpen(S, k)) {
      act = `<div class="box info">${ic('map-2', '#24407a', 'sm')} ${on ? '익힌 스킬이에요. 지우거나 바꾸려면' : '이 스킬은'} <b>${rm ? `${rm.n}층 ${esc(rm.label)}` : `${floorOf(k)}층 교실`}</b>${on ? '로 가요.' : '에서 익혀요.'} 계단을 오르내리며 교실을 찾아가요.</div>
        <button class="pxbtn" type="button" data-act="goroom">${ic('route', '#1a1230')} ${rm ? rm.n : floorOf(k)}층으로 가기 ▶</button>`;
    } else if (b && Core.isOpen(S, k)) {
      if (on) act = `<button class="pxbtn plain" type="button" data-act="toggle">스킬 지우기</button>`;
      else {
        const cp = pickCheck(k, c);
        if (cp.ok) act = `<button class="pxbtn" type="button" data-act="toggle">${ic('sword', '#1a1230')} 스킬 익히기</button>`;
        else if (cp.why === 'full') act = `<div class="box warn">블록 ${esc(b.id)}는 ${b.pick}개까지예요. 다른 스킬을 먼저 지워 주세요.</div>`;
        else if (cp.why === 'pre') act = `<div class="box warn">${ic('lock', '#5c2a0c')} 앞 학기에 ${cp.need.map(n => esc(n)).join(', ')}${batchim(cp.need[cp.need.length - 1]) ? '을' : '를'} 먼저 익혀야 열려요.</div>`;
        else if (cp.why === 'dup') act = `<div class="box info">${Core.semName(cp.at)}에 이미 있는 과목이라 또 고를 수 없어요.</div>`;
        else if (cp.why === 'order') act = `<div class="box warn">${ic('lock', '#5c2a0c')} ${waitMsg(cp.wait)} 학기 순서대로 익혀요.</div>`;
      }
    }
    sheet(`<h2>${ic(x.ic || 'book', '#24407a', 'x2')} ${esc(c)}</h2>
      <div class="chips"><span class="chip">${esc(x.g)} ${esc(x.t)}</span>${where.map(w => `<span class="chip">${esc(w)}</span>`).join('')}<span class="chip">${Core.creditOf(M, k, c)}학점</span></div>
      <p>${esc(x.d || '과목 소개 준비 중이에요.')}</p>
      <dl>${x.k && x.k.length ? `<dt>배우는 것</dt><dd>${x.k.map(esc).join(' · ')}</dd>` : ''}${x.a ? `<dt>키우는 능력</dt><dd>${esc(x.a)}</dd>` : ''}
      ${pre.length || next.length ? `<dt>익히는 조건</dt><dd>${pre.length ? `${pre.map(esc).join(', ')} 먼저(앞 학기)` : '조건 없음'}${next.length ? ` → 다음 스킬: ${next.map(esc).join(', ')}` : ''}</dd>` : ''}
      ${rel.length ? `<dt>연계 학과</dt><dd><div class="chips">${rel.map(m => `<button type="button" class="chip" data-major="${esc(m.id)}">${esc(m.n)}</button>`).join('')}</div></dd>` : ''}
      ${x.tip ? `<dt>선생님 한마디</dt><dd>${esc(x.tip)}</dd>` : ''}</dl>
      ${fromBlock && b && Core.isOpen(S, k) && !semWait(k) && (on || pickCheck(k, c).ok) ? crPreview(k, c, !on) : ''}
      <div class="acts">${act}${fromBlock && G.back ? `<button class="pxbtn plain" type="button" data-act="back">◀ ${esc(G.back.roomLabel || '교실')}로</button>` : ''}</div>
      <p class="src">과목 소개: ${esc(x.src || '2022 개정 교육과정 기준 초안')}</p>`, null, 'card');
    $('#sheetBody').onclick = e => {
      const t = e.target.closest('[data-act="toggle"]');
      if (t) { const bk = fromBlock && G.back, before = Core.credits(M, S); closeSheet(); doToggle(k, c, !!bk); if (bk) openBlock(bk.k, bk.bid, bk.roomLabel, { y: bk.y, c, prev: before }); return; }
      if (e.target.closest('[data-act="back"]')) { const bk = G.back; openBlock(bk.k, bk.bid, bk.roomLabel, { y: bk.y, c }); return; }
      if (e.target.closest('[data-act="goroom"]')) { closeSheet(); goRoom(rm ? rm.n : floorOf(k), rm && rm.room); return; }
      // 연계 학과 두루마리에서 돌아올 곳: 교실에서 열었으면 그 교실(스킬 고르는 창), 아니면 이 스킬 설명(2026-12-08 선생님)
      const mj = e.target.closest('[data-major]');
      if (mj) { const bk = fromBlock && G.back; openMajor(mj.dataset.major, bk ? { label: `◀ ${joRo(bk.roomLabel || '교실')} 돌아가기`, room: true, go: () => openBlock(bk.k, bk.bid, bk.roomLabel, { y: bk.y, c }) } : { label: `◀ ${c} 설명으로`, go: () => openCourse(k, c, fromBlock) }); }
    };
  }
  function doToggle(k, c, quiet) {
    if (!S.picks.has(`${k}|${c}`)) { const w = Core.canPick(M, S, k, c).ok && semWait(k); if (w) return toast(waitMsg(w)); }
    const nextK = Core.SEMS[Core.semIdx(k) + 1], waited = nextK && Core.isOpen(S, nextK) && !!semWait(nextK);
    const r = Core.toggle(M, S, k, c);
    if (!r.ok) {
      if (r.why === 'full') toast(`블록 ${r.b.id}는 ${r.b.pick}개까지예요. 다른 스킬을 먼저 지워 주세요`);
      else if (r.why === 'pre') toast(`먼저 ${r.need.join(', ')}${batchim(r.need[r.need.length - 1]) ? '을' : '를'} 앞 학기에 익혀야 열려요`);
      else if (r.why === 'dup') toast(`${Core.semName(r.at)}에 이미 있는 과목이에요`);
      return;
    }
    const x = M.C[c] || {};
    if (r.on) World.skillFx(ic(x.ic || 'book', '#1a1230', 'x2'), c, r.unlocked && r.unlocked.length ? `잠금 해제: ${r.unlocked.join(', ')}` : `${Core.semName(k)} · ${x.t ? x.t + ' ' : ''}${Core.creditOf(M, k, c)}학점`, 'learn');
    else World.skillFx(ic(x.ic || 'book', '#fdf8ea', 'x2'), c, r.gone && r.gone.length ? `${r.gone.join(', ')}도 함께 지워졌어요` : '', 'unlearn');
    const cr = Core.credits(M, S);
    if (r.on && waited && !semWait(nextK)) setTimeout(() => { World.banner(`${Core.semName(nextK)} 열림!`, `${Core.semName(k)} 스킬을 다 익혔어요`); sfx('levelup'); }, 1300 / World.SPD);
    if (r.on && cr.basic.over) setTimeout(() => toast(`국어·수학·영어가 ${cr.basic.got}학점이에요. 기준 ${cr.basic.max}학점을 넘어요!`, 4200), 1500);
    markDirty(); route(true);
    const el = document.querySelector(`.sk[data-sem="${k}"][data-course="${CSS.escape(c)}"]`); if (el) { el.classList.add('pop'); if (!quiet) el.focus({ preventScroll: true }); }
  }
  $('#view').addEventListener('click', e => {
    const t = e.target.closest('.tile,.fx,.sk'); if (t && !t.closest('.charx')) { openCourse(t.dataset.sem, t.dataset.course); return; }
    const mj = e.target.closest('[data-major]'); if (mj && !mj.closest('.mgrid')) { openMajor(mj.dataset.major); return; }
    if (e.target.closest('[data-act="restart"]')) confirmRestart();
    if (e.target.closest('[data-joint]')) openJoint(Core.SEMS.filter(k => +k[0] >= 2 && Core.isOpen(S, k)), '모험 기록');
  });
  function confirmRestart() {
    const n = S.picks.size, tgt = G.target && M.byId[G.target], jm = jobOf();
    sheet(`<h2>${ic('history', '#24407a')} 처음으로 돌아갈까요?</h2>
      <p>${n ? `익힌 스킬 <b>${n}개</b>를 모두 지워요.` : '익힌 스킬은 없어요.'}${tgt ? ` 전직 목표(${esc(tgt.n)})도 지워요.` : ''}${jm ? ` 전직(${esc(jobTitle(jm))})도 풀려요.` : ''} 진로 캠프로 돌아가 <b>계열(직업)을 다시 고르고</b>, ${floorOf(firstOpenStage())}층 ${esc(Core.semName(firstOpenStage()))}부터 다시 익혀요. 모습과 공동 교육과정은 그대로예요.</p>
      ${ME.change ? `<p class="note">${esc(Core.semName(prevSem(ME.openFrom)))}까지 실제로 들은 과목은 그대로예요.</p>` : ''}
      ${ME.last ? '<p class="note">이미 낸 결과는 다시 내기 전까지 그대로 남아요.</p>' : ''}
      <div class="acts"><button class="pxbtn red" type="button" data-ok>응, 처음부터</button><button class="pxbtn plain" type="button" data-no>그만두기</button></div>`);
    $('#sheetBody').onclick = e => {
      if (e.target.closest('[data-no]')) return closeSheet();
      if (!e.target.closest('[data-ok]')) return;
      const k = resetAll(); closeSheet();
      toast(k ? `스킬 ${k}개를 모두 지웠어요. 계열을 다시 골라요` : '계열을 다시 골라요');
      // 계열은 여기서만 다시 고른다(2026-12-07 선생님) → 캠프(캐릭터 만들기)로. 지금 계열이 골라져 있어 그대로 시작해도 된다.
      G.at = null; G.cdraft = null; G.rechoose = true; location.hash = '#/char/new';
    };
  }

  /* ───────── 학과 카드 ───────── */
  // back: { label, go, room } — 스킬 두루마리에서 열었을 때 돌아가는 단추(room: 교실 창으로 돌아감)
  function openMajor(id, back) {
    const m = M.byId[id]; if (!m) return;
    const f = Core.best(M, S, m, null, 'miss');
    // 옥상(전직의 장소)에서만: 조건을 채운 학과는 '이 학과로 전직하기', 모자라면 몇 개 더 필요한지(2026-12-05 선생님 요청)
    const onRoof = /^#\/(roof|ending)/.test(location.hash), canJob = !!((f.tot || f.free) && !f.missing), isJob = !!(G.char && G.char.j === m.id);
    const jobRow = !onRoof ? '' : isJob ? `<p class="jc-here">${ic('crown', '#b87d12')} 지금 이 학과로 전직해 있어요 · <b>${esc(jobTitle(m))}</b></p>`
      : canJob ? `<button class="pxbtn jc-go" type="button" data-act="jobchange">${ic('sparkles', '#1a1230')} 이 학과로 전직하기!</button>`
      : `<p class="note">${f.tot ? `스킬 ${f.missing}개를 더 익히면 이 학과로 전직할 수 있어요. 지금은 전직 목표로 정해 둘 수 있어요.` : '이 학과는 아직 전직 조건(권장과목 안내)이 없어요.'}</p>`;
    sheet(`<h2>${ic(m.ic, '#24407a', 'x2')} ${esc(m.n)}</h2>
      <div class="chips"><span class="chip tag f-${esc(m.f)}">${esc(FIELD[m.f] || m.f)}</span><span class="chip">${f.missing ? `스킬 ${f.missing}개 더 필요` : f.free ? '스킬 조건 없음' : f.tot ? '지금 스킬로 전직 가능' : ''}</span></div>
      <p>${esc(m.d || '학과 소개 준비 중이에요.')}</p>
      ${f.free && f.r.note ? `<p class="note">${ic('info-circle', '#24407a', 'sm')} ${esc(f.r.note)}</p>` : ''}
      ${careerHTML(m, 5, '#5c2a0c', false)}
      ${jobRow}
      <div class="acts"><a class="pxbtn${onRoof && canJob && !isJob ? ' plain' : ''}" href="#/goal/${encodeURIComponent(m.id)}">${ic('route', '#1a1230')} 노선도·진로 보기</a><button class="pxbtn ${G.target === m.id ? 'green' : 'plain'}" type="button" data-act="settarget">${G.target === m.id ? '★ 전직 목표' : '전직 목표로 정하기'}</button>${back ? `<button class="pxbtn plain" type="button" data-act="mback">${esc(back.label)}</button>` : ''}</div>
      <p class="src">${srcLine(m)}<br>권장과목은 지원 자격이 아니라 평가 참고예요.</p>`);
    $('#sheetBody').onclick = e => {
      if (e.target.closest('[data-act="jobchange"]')) { askJob(m, f); return; }
      if (back && e.target.closest('[data-act="mback"]')) { back.go(); return; }
      if (e.target.closest('a[href^="#/goal"]')) closeSheet();
      if (e.target.closest('[data-act="settarget"]')) {
        if (G.target === m.id) { G.target = null; toast('전직 목표를 지웠어요'); } else { G.target = m.id; G.ri = f.ri || 0; toast(`${jo(m.n, '을', '를')} 전직 목표로 정했어요`); sfx('levelup'); }
        markDirty(); if (back && back.room) { back.go(); return; }   // 교실에서 왔으면 교실 창으로(목표 표시가 바로 보임)
        closeSheet(); if (/^#\/(roof|goal|stage|map)/.test(location.hash)) route(true);
      }
    };
  }

  /* ───────── 전직(옥상): 확인 → 의식(마법진·빛기둥·번쩍·팡파르) → 망토 단 새 모습 ─────────
   * 전직한 학과는 G.char.j(시트 '캐릭터' 칸 끝 '…:chem')에 저장, 전직 목표도 그 학과로. 진로는 바뀔 수 있으니 언제든 다시 전직. */
  function askJob(m, f) {
    const cur = jobOf(), t = jobTitle(m);
    sheet(`<h2>${ic(m.ic, '#24407a', 'x2')} ${esc(joRo(m.n))} 전직할까요?</h2>
      <p>${cur ? `지금은 <b>${esc(jobTitle(cur))}</b>${batchim(jobTitle(cur)) ? '이에요' : '예요'}. ` : ''}전직하면 <b>${esc(jo(t, '이', '가'))}</b> 되고, 망토와 배지가 생겨요. ${esc(jo(m.n, '은', '는'))} 전직 목표로도 정해져요.</p>
      <p class="note">진로는 나중에 바뀌어도 괜찮아요. 언제든 옥상에서 다시 전직할 수 있어요.</p>
      <div class="acts"><button class="pxbtn jc-go" type="button" data-ok>${ic('sparkles', '#1a1230')} 전직하기!</button><button class="pxbtn plain" type="button" data-no>조금 더 둘러볼게요</button></div>`);
    $('#sheetBody').onclick = e => {
      if (e.target.closest('[data-no]')) return openMajor(m.id);
      if (e.target.closest('[data-ok]')) doJob(m, f);
    };
  }
  async function doJob(m, f) {
    if (G.jcBusy) return;
    G.jcBusy = true; closeSheet();
    const from = meSprite(), to = Object.assign({}, from, { cape: capeOf(m) });
    G.char = Object.assign({ c: '', l: 0, g: 1 }, G.char || {}, { j: m.id });
    G.target = m.id; G.ri = f.ri || 0; markDirty(); hud();
    try { await World.jobChange({ from, to, col: Sprites.CLASSES[capeOf(m)].t, sub: jobTitle(m), iconHTML: ic(m.ic, '#ffe08a', 'x2') }); }
    finally { G.jcBusy = false; }
    G.jcJust = m.id; G.move = null;
    if (/^#\/(roof|ending)/.test(location.hash)) route(true); else location.hash = '#/roof';   // 제출서 아래 '열린 다른 길'에서 전직하면 제출서로 돌아옴
  }

  /* ───────── 학과·노선도 ───────── */
  // 학과 고르기(2026-12-04 선생님 요청): 방사형 나무가 기본. 가운데 '나의 진로'에서 계열 6개가 뻗고,
  // 계열을 누르면 그 계열이 가운데로 와서 학과가 촤라락 펼쳐진다. 가운데를 누르면 다시 계열 모두.
  // '목록으로 보기'는 예전처럼 계열별로 접은 목록(한 번에 하나만 펼침). 이름을 찾는 중에는 목록으로 보여 준다.
  const FORDER = ['인문', '사회', '자연', '공학', '의약', '교육'];
  const FCOL = { 인문: '#d7b4ff', 사회: '#ffd27a', 자연: '#8fcdf6', 공학: '#7be0a1', 의약: '#ff9ec7', 교육: '#ffb48a' }; // style.css .f-* 와 같은 색
  const fieldsOfMajors = () => [...new Set(M.majors.map(m => m.f))].sort((a, b) => (FORDER.indexOf(a) + 1 || 99) - (FORDER.indexOf(b) + 1 || 99));
  const qHit = m => !!G.q && m.n.includes(G.q);
  // 나무 칸 자리: 판 크기에 대한 %(가운데 50,50). 넓은 화면(w)·좁은 화면(n, 700px 이하) 두 벌을 CSS 변수로 넣고 CSS가 고른다.
  // 고리(타원) 자리에서 시작해 겹치는 칸끼리 조금씩 밀어낸다(가운데 칸은 그대로). 판은 그 화면에서 가장 작은 크기
  // (넓은 600px, 좁은 300px)로 계산하므로 더 큰 화면에서는 칸 사이가 더 넉넉하다. 칸 크기(테두리 포함)는 style.css .rn 과 맞춘다.
  // 학과가 많으면(넓은 11개+, 좁은 7개+) 안쪽·바깥 두 겹에 번갈아 놓고 시작한다. 두 겹에 홀수면 맨 오른쪽에서 시작(이웃한 바깥 칸 둘이 옆쪽에 오게).
  const BOARD = {
    f: { w: { W: 600, H: 300, rx: 34, ry: 33, bw: 150, bh: 86, cw: 122, ch: 76 }, n: { W: 300, H: 400, rx: 31, ry: 40, bw: 114, bh: 80, cw: 88, ch: 68 } },
    m: { w: { W: 600, h1: .56, h2: .56, h3: .75, two: 11, inner: .62, rx: 42, ry: 42, bw: 134, bh: 86, lh: 16, cw: 122, ch: 76 }, n: { W: 300, h1: 1.12, h2: 1.5, h3: 1.95, two: 7, inner: .6, rx: 36, ry: 42, bw: 88, bh: 56, lh: 10, cw: 88, ch: 68 } },
  };
  // 두 줄 이름 칸(키가 큼): 넓은 화면 9자+, 좁은 화면 7자+ 또는 '·'가 든 6자+. style.css .rn.mj.l2w / .l2n 높이와 맞춤
  const twoLine = (nm, v) => v === 'w' ? nm.length > 8 : nm.length > 6 || (nm.length > 5 && nm.includes('·'));
  // 긴 학과 이름은 '공학과'·'학과' 앞이나 '·' 뒤에서 줄을 바꿀 수 있게(단어 안에서 끊지 않는 keep-all이라 칸을 넘치지 않게)
  const wbrName = n => { if (n.includes('·')) return esc(n).replace(/·/g, '·<wbr>'); if (n.length < 7) return esc(n); const i = n.lastIndexOf('공학과') >= 2 ? n.lastIndexOf('공학과') : n.lastIndexOf('학과'); return i >= 2 ? esc(n.slice(0, i)) + '<wbr>' + esc(n.slice(i)) : esc(n); };
  const LAYOUT = new Map();
  function treeLayout(kind, v, names) {
    const key = kind + v + names.join(','); if (LAYOUT.has(key)) return LAYOUT.get(key);
    const B = BOARD[kind][v], n = names.length;
    const W = B.W, H = B.H || Math.round(W * (n >= 11 ? B.h3 : n >= 7 ? B.h2 : B.h1));
    const two = B.two && n >= B.two, a0 = two && n % 2 ? 0 : -Math.PI / 2;
    const P = names.map((nm, i) => {
      const a = a0 + i * 2 * Math.PI / n, k = two && i % 2 ? B.inner : 1, lines = kind === 'm' && twoLine(nm, v) ? 2 : 1;
      return { x: W / 2 + B.rx / 100 * W * k * Math.cos(a), y: H / 2 + B.ry / 100 * H * k * Math.sin(a), w: B.bw, h: B.bh + (lines - 1) * (B.lh || 0) };
    });
    const all = [{ x: W / 2, y: H / 2, w: B.cw, h: B.ch, fixed: true }].concat(P), gap = 8;
    // 덜 겹친 쪽으로 밀고, 다른 쪽으로도 조금(1/4) 밀어 벽·가운데 사이에 끼었을 때 빠져나오게 한다
    for (let it = 0; it < 800; it++) {
      let moved = false;
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j], ox = (a.w + b.w) / 2 + gap - Math.abs(a.x - b.x), oy = (a.h + b.h) / 2 + gap - Math.abs(a.y - b.y);
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        const half = a.fixed ? 1 : .5, sx = a.x < b.x || (a.x === b.x && j % 2) ? 1 : -1, sy = a.y < b.y || (a.y === b.y && j % 2) ? 1 : -1;
        const hx = ox / (a.w + b.w) < oy / (a.h + b.h), dx = sx * Math.min(ox, 4) * half * (hx ? 1 : .25), dy = sy * Math.min(oy, 4) * half * (hx ? .25 : 1);
        if (!a.fixed) { a.x -= dx; a.y -= dy; } b.x += dx; b.y += dy;
      }
      P.forEach(p => { p.x = Math.min(W - p.w / 2, Math.max(p.w / 2, p.x)); p.y = Math.min(H - p.h / 2, Math.max(p.h / 2, p.y)); });
      if (!moved) break;
    }
    const r = { W, H, pts: P.map(p => [+(p.x / W * 100).toFixed(2), +(p.y / H * 100).toFixed(2)]) };
    LAYOUT.set(key, r); return r;
  }
  const treeLines = (Lw, Ln, d0, dd) => [['w', Lw], ['n', Ln]].map(([k, L]) => `<g class="ln-${k}">${L.pts.map((p, i) => `<line x1="50" y1="50" x2="${p[0]}" y2="${p[1]}" style="--d:${d0 + i * dd}ms"/>`).join('')}</g>`).join('');
  const posVars = (Lw, Ln, i) => `--xw:${Lw.pts[i][0]}%;--yw:${Lw.pts[i][1]}%;--xn:${Ln.pts[i][0]}%;--yn:${Ln.pts[i][1]}%`;
  const isOpenFit = f => !f.missing && f.tot;
  function vTree(H, sel, my, tgt) {
    const fds = fieldsOfMajors(), fo = G.gOpen && fds.includes(G.gOpen) ? G.gOpen : null;
    const anim = G.rAnim && !RM ? ' pre go' : ''; G.rAnim = false;
    const svg = inner => `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${inner}</svg>`;
    const tabs = `<div class="rtabs rfld" role="group" aria-label="계열 고르기">${[['', '계열 모두']].concat(fds.map(f => [f, f])).map(([f, l]) =>
      `<button type="button" data-fld="${esc(f)}" aria-pressed="${(fo || '') === f}">${esc(l)}${f && my === f ? ' <i class="tg me">내 계열</i>' : ''}</button>`).join('')}</div>`;
    const Fw = treeLayout('f', 'w', fds), Fn = treeLayout('f', 'n', fds);
    if (!fo) {
      const nodes = fds.map((fd, i) => {
        const ms = M.majors.filter(m => m.f === fd), openN = ms.filter(m => isOpenFit(Core.best(M, S, m, H, 'miss'))).length;
        return `<button type="button" class="rn fd" data-fld="${esc(fd)}" style="${posVars(Fw, Fn, i)};--fc:${FCOL[fd] || '#ffe08a'};--d:${i * 60}ms">
          <span class="rn-n">${esc(FIELD[fd] || fd)}</span><small>학과 ${ms.length}개${openN ? ` · <b>열림 ${openN}</b>` : ''}</small>${my === fd ? '<i class="tg me">내 계열</i>' : tgt && tgt.f === fd ? '<i class="tg">★ 목표</i>' : ''}</button>`;
      }).join('');
      return `${tabs}<div class="radial lv-f${anim}" id="rtree" style="--arw:${Fw.W}/${Fw.H};--arn:${Fn.W}/${Fn.H}">${svg(treeLines(Fw, Fn, 0, 60))}
        <div class="rn c0"><span class="rn-n">나의 진로</span><small>계열을 눌러요</small></div>${nodes}</div>`;
    }
    const ms = M.majors.filter(m => m.f === fo), fi = fds.indexOf(fo), Lw = treeLayout('m', 'w', ms.map(m => m.n)), Ln = treeLayout('m', 'n', ms.map(m => m.n));
    const nodes = ms.map((m, i) => {
      const f = Core.best(M, S, m, H, 'miss');
      return `<button type="button" class="rn mj ${isOpenFit(f) ? 'open' : ''} ${twoLine(m.n, 'w') ? 'l2w' : ''} ${twoLine(m.n, 'n') ? 'l2n' : ''}" data-pick="${esc(m.id)}" aria-pressed="${sel === m}" style="${posVars(Lw, Ln, i)};--d:${150 + i * 45}ms">
        ${ic(m.ic, '#1a1230', 'sm')}<span class="rn-n">${wbrName(m.n)}</span><small>${G.target === m.id ? '★ 목표' : f.free ? '조건 없음' : !f.tot ? '' : f.missing ? `${f.missing}과목 더` : '열림!'}</small></button>`;
    }).join('');
    return `${tabs}<div class="radial lv-m${anim}" id="rtree" style="--arw:${Lw.W}/${Lw.H};--arn:${Ln.W}/${Ln.H};--fxw:${Fw.pts[fi][0]}%;--fyw:${Fw.pts[fi][1]}%;--fxn:${Fn.pts[fi][0]}%;--fyn:${Fn.pts[fi][1]}%">${svg(treeLines(Lw, Ln, 150, 45))}
      <button type="button" class="rn c" data-fld="" style="--fc:${FCOL[fo] || '#ffe08a'}" aria-label="${esc(FIELD[fo] || fo)} · 계열 모두 보기로 돌아가기"><span class="rn-n">${esc(FIELD[fo] || fo)}</span><small>◀ 계열 모두</small></button>${nodes}</div>`;
  }
  // 나무를 그린 뒤: 가운데에 모여 있던 칸이 제자리로 펼쳐짐(움직임 줄이기 설정이면 바로 제자리)
  function treeGo() {
    const t = $('#rtree'); if (!t || !t.classList.contains('pre')) return;
    void t.offsetWidth;
    requestAnimationFrame(() => requestAnimationFrame(() => { t.classList.remove('pre'); setTimeout(() => t.classList.remove('go'), 1600 / World.SPD); }));
  }
  // 학과 소개(옥상 두루마리 · 노선도 옆 칸) — 2026-12-07 선생님: 대학에서 배우는 과목에 힘이 과하게 들어감 → 졸업 후 하는 일·진로가 먼저, 직업마다 한 줄 설명.
  // 순서: 졸업 후 하는 일(앞 n개 + 더 보기) → 이런 곳에서 일해요(기업·연구·공공) → 관련 자격 → 이런 학생에게 → 대학에서 배우는 과목(접힘)
  const jobLi = j => `<li><b>${esc(j)}</b>${M.jobDesc && M.jobDesc[j] ? `<span>${esc(M.jobDesc[j])}</span>` : ''}</li>`;
  function careerHTML(m, JN, col, full) {
    const jobs = m.jobs.length ? m.jobs : m.j, more = jobs.slice(JN);
    const P = [['기업', 'building', '기업·산업체'], ['연구', 'microscope', '연구기관'], ['공공', 'building-bank', '공공기관']].filter(p => m.paths[p[0]]);
    const learn = m.cs.length ? (full ? `<ul class="mcs">${m.cs.map(c => `<li><b>${esc(c.n)}</b>${c.d ? `<span>${esc(c.d)}</span>` : ''}</li>`).join('')}</ul>` : `<p>${m.cs.map(c => esc(c.n)).join(' · ')}</p>`)
      : m.s.length ? `<p>${m.s.map(esc).join(' · ')}</p>` : '';
    const nLearn = m.cs.length || m.s.length;
    return `<h3 class="mh">${ic('briefcase', col, 'sm')} 졸업 후 하는 일</h3>
      ${jobs.length ? `<p class="mlead">${esc(jo(m.n, '을', '를'))} 나오면 이런 일을 할 수 있어요.</p><ul class="jdesc">${jobs.slice(0, JN).map(jobLi).join('')}</ul>
        ${more.length ? `<details class="mfold"><summary>다른 직업 ${more.length}개 더 보기</summary><ul class="jdesc">${more.map(jobLi).join('')}</ul></details>` : ''}` : '<p class="note">준비 중이에요.</p>'}
      ${P.length ? `<h3 class="mh">${ic('route', col, 'sm')} 이런 곳에서 일해요</h3><dl class="paths">${P.map(p => `<dt>${ic(p[1], col, 'sm')} ${p[2]}</dt><dd>${esc(m.paths[p[0]])}</dd>`).join('')}</dl>` : ''}
      ${full && m.certs.length ? `<h3 class="mh">${ic('certificate', col, 'sm')} 관련 자격</h3><div class="chips">${m.certs.map(c => `<span class="chip">${esc(c)}</span>`).join('')}</div>` : ''}
      ${m.fit ? `<p class="mfit">${ic('user-check', col, 'sm')} <b>이런 학생에게</b> ${esc(m.fit)}</p>` : ''}
      ${nLearn ? `<details class="mfold mlearn"><summary>${ic('book-2', col, 'sm')} 대학에서 배우는 과목 ${nLearn}개 보기</summary>${learn}</details>` : ''}`;
  }
  function vInfo(m) {
    return `<h2>${ic('books', '#24407a', 'x2')} ${esc(m.n)} 알아보기</h2>
      ${m.d ? `<p class="mlead">${esc(m.d)}</p>` : ''}
      ${careerHTML(m, 8, '#24407a', true)}
      <p class="src">${srcLine(m)}<br>과목 이름과 진로는 대학마다 조금씩 달라요.</p>`;
  }
  // 학과 정보 출처 한 줄(2026-12-10 대학 공식 자료로 바꿈): '대학 공식 학과정보(어디가) · 전남대학교 전기공학과/조선대학교 전기공학과 · 확인 2026-12-10'
  // → 읽기 쉬운 말로(바로가기 링크는 넣지 않음)
  function srcLine(m) {
    const ad = /^대학 공식 학과정보\(어디가\) · (.+) · 확인 (\d{4}-\d{2}-\d{2})$/.exec(String(m.src || '').trim());
    return (ad ? `출처: 대학이 대입정보포털 ‘어디가’에 올린 학과정보(${esc(ad[1].split('/').join(', '))})의 교육목표·교육과정·졸업 후 진로를 바탕으로 쉬운 말로 다시 썼어요 · 확인 ${ad[2]}` : `학과 정보: ${esc(m.src || '초안')}`)
      + (M.jobDesc && Object.keys(M.jobDesc).length ? '<br>직업마다 붙은 한 줄 설명은 이해를 돕는 짧은 안내(초안)예요.' : '');
  }
  // 자료 출처 모음 두루마리(2026-12-10 선생님: 공식 출처를 게임에, 링크 없이 모음 화면만).
  // 내용은 시트 자료의 출처 칸에서 모은다(Core.sources) → 시트를 고치면 따라 바뀐다.
  const SRCBTN = () => `<button class="link srcs-btn" type="button" data-srcs>${ic('file-certificate', '#24407a', 'sm')} 자료 출처 모두 보기</button>`;
  function vSources() {
    const X = Core.sources(M), col = '#24407a';
    const li = (b, ...sp) => `<li><b>${b}</b>${sp.filter(Boolean).map(t => `<span>${t}</span>`).join('')}</li>`;
    return `<h2>${ic('file-certificate', col, 'x2')} 자료 출처</h2>
      <p class="mlead">이 게임의 과목·학과·전직 조건은 아래 공식 자료를 바탕으로 만들었어요.</p>
      <h3 class="mh">${ic('school', col, 'sm')} 우리 학교 과목과 학기</h3>
      <ul class="jdesc srcs">${li(`광주인성고등학교 ${esc(X.year || YEAR)}학년도 입학생 교육과정 편성표`, '층·교실에서 고르는 과목, 학기, 학점')}${li('2026학년도 교실 및 특별실 배치도', '학교 교육과정운영계획서 · 학교 지도')}</ul>
      <h3 class="mh">${ic('books', col, 'sm')} 과목 소개(스킬북)</h3>
      <ul class="jdesc srcs">${li('교육부 「2022 개정 교육과정」(교육부 고시 제2022-33호)', '과목의 성격과 배우는 내용을 바탕으로 쉬운 말로 썼어요', X.courses.map(([t, n]) => `${esc(t)} · ${n}과목`).join(' / '))}</ul>
      <h3 class="mh">${ic('building-bank', col, 'sm')} 학과 소개</h3>
      <ul class="jdesc srcs">${X.adiga.n ? li('대입정보포털 ‘어디가’(한국대학교육협의회) 대학 학과정보', `대학이 직접 올린 교육목표·교육과정·졸업 후 진로를 쉬운 말로 다시 썼어요 · 학과 ${X.adiga.n}개 · 확인 ${esc(X.adiga.date)}`,
        `참고한 대학 ${X.adiga.unis.length}곳: ${X.adiga.unis.map(([u, n]) => `${esc(u)}(${n})`).join(', ')}`) : ''}${X.majorOther.length ? li('그 밖의 학과 정보', `${X.majorOther.map(esc).join(', ')} — 학과 소개 아래 출처 참고`) : ''}${X.jobs ? li('직업 한 줄 설명', '학과 정보를 바탕으로 만든 짧은 안내(초안)') : ''}</ul>
      <h3 class="mh">${ic('route', col, 'sm')} 전직 조건(대학 권장과목)</h3>
      <p class="note">대학 입학처가 발표한 2028학년도 원문을 확인해 옮겼어요.</p>
      <ul class="jdesc srcs">${X.docs.map(d => li(`${esc(d.org)} 「${esc(d.title)}」`, `${esc(d.pub)} · 이 게임의 ${d.majors.length}개 학과`)).join('')}${X.ruleOther.map(o => li(esc(o.src), `${o.majors.map(esc).join(', ')}`)).join('')}</ul>
      ${X.none.length ? `<p class="note">아직 2028학년도 발표 자료를 찾지 못한 학과 ${X.none.length}개(‘조건 없음’으로 보여요): ${X.none.map(esc).join(', ')}</p>` : ''}
      <p class="src">권장과목은 지원 자격이 아니라 평가 참고예요. 대학 발표는 해마다 바뀔 수 있으니, 지원하기 전에 꼭 대학 입학처 안내를 확인해요.</p>`;
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-srcs]'); if (!b || !M) return; e.preventDefault(); e.stopPropagation(); sheet(vSources(), null, 'srcs-sheet'); }, true);

  /* ───────── 우편함(2026-12-10 선생님: 체험판을 담임 선생님들께 보내 의견을 모아 패치) ─────────
   * 편지 쓰기 → 우편함 창구 mail / 바뀐 점 → 우편함 창구 notes. 우편함 창구는 선생님 개인 계정의 '인성 과목선택 가이드 우편함' 시트(선생님만 엶, gas-mail/)
   * 보이는 곳: 체험판은 첫 화면·학생 화면·교사 화면, 학생 사이트는 교사 화면에만(학생에게는 안 보임) */
  const MAIL_KIND = () => [['바꿔 주세요', ic('bulb', '#24407a', 'sm'), '이렇게 바뀌면 좋겠어요'], ['이상해요(오류)', ic('bug', '#24407a', 'sm'), '안 되거나 이상하게 돼요'],
    ['좋았어요', ic('heart', '#24407a', 'sm'), '좋았던 점'], ['그 밖에', ic('message-circle', '#24407a', 'sm'), '하고 싶은 말']];
  const MAIL_MAX = 1500;
  let mailTab = 'write', notesCache = null, mailWhereNow = '';
  const mailDraft = () => API.LS.get('iq-mail', {});
  function mailCid() { let c = API.LS.get('iq-mail-cid', ''); if (!c) { c = Math.random().toString(36).slice(2, 12); API.LS.set('iq-mail-cid', c); } return c; }
  function mailWhere() {
    let w;
    if (!$('#staff').hidden) { const t = document.querySelector('#staffTabs [aria-current]'); w = '교사 화면 · ' + (t ? t.textContent.trim() : '들어가기'); }
    else if (!$('#game').hidden) {
      const k = (location.hash.match(/^#\/(\w+)(?:\/(\d+))?/) || []);
      const N = { map: '학교 지도', stage: '스킬북', char: '캐릭터', goal: '전직 안내', credits: '모험 기록', floor: `학교 ${k[2] || ''}층`, roof: '옥상', ending: '제출서', gate: '정문' };
      w = '학생 화면 · ' + (N[k[1]] || k[1] || '처음');
    } else w = '첫 화면';
    const h = !$('#sheet').hidden && !$('#sheetBody .mailbox') && $('#sheetBody h2');
    if (h) w += ' › ' + h.textContent.replace(/\s+/g, ' ').trim().slice(0, 30);
    return w;
  }
  const mailDevice = () => Core.deviceText(navigator.userAgent, innerWidth, innerHeight, matchMedia('(pointer:coarse)').matches);
  function mailHTML() {
    const col = '#24407a', d = mailDraft();
    const seg = `<div class="mail-seg" role="tablist" aria-label="우편함"><button type="button" role="tab" data-mtab="write" aria-selected="${mailTab === 'write'}">${ic('mail', mailTab === 'write' ? '#ffffff' : col, 'sm')} 편지 쓰기</button><button type="button" role="tab" data-mtab="notes" aria-selected="${mailTab === 'notes'}">${ic('clipboard-list', mailTab === 'notes' ? '#ffffff' : col, 'sm')} 바뀐 점(패치노트)</button></div>`;
    const head = `<h2>${ic('mailbox', col, 'x2')} 우편함 <small>만든 사람에게 보내는 편지</small></h2>${seg}`;
    if (mailTab === 'notes') return `<div class="mailbox">${head}<p class="mlead">보내 주신 의견으로 바뀐 점이에요. ‘우편 ○번’은 그 번호 편지의 의견으로 고쳤다는 뜻이에요.</p><div id="notesBox"></div></div>`;
    if (mailTab === 'done') {
      const no = API.LS.get('iq-mail-sent', []).slice(-1)[0];
      return `<div class="mailbox">${head}<div class="mail-done"><p class="big">${ic('mailbox', '#5c2a0c', 'x2')} 우체통에 넣었어요!</p><p>우편 번호 <b>${esc(no)}번</b></p>
        <p class="note">고마워요. ‘바뀐 점’에 <b>우편 ${esc(no)}번</b>이 보이면 이 편지의 의견으로 고친 거예요.</p>
        <div class="acts"><button class="pxbtn plain" type="button" data-mtab="write">편지 더 쓰기</button><button class="pxbtn plain" type="button" data-mtab="notes">바뀐 점 보기</button></div></div></div>`;
    }
    const body = String(d.body || '');
    return `<div class="mailbox">${head}
      <p class="mlead">써 보니 불편한 점, 바뀌면 좋을 점, 좋았던 점을 보내 주세요. 모아서 고친 뒤 ‘바뀐 점’에 알려 드려요.</p>
      <form id="mailForm" class="mailf" novalidate>
        <fieldset class="mkinds"><legend>무엇에 대한 편지인가요?</legend><div class="opts">${MAIL_KIND().map(([k, icon, sub]) => `<button type="button" data-kind="${esc(k)}" aria-pressed="${(d.kind || '바꿔 주세요') === k}">${icon}<b>${esc(k)}</b><small>${esc(sub)}</small></button>`).join('')}</div></fieldset>
        <fieldset class="mstars"><legend>이 게임은 별 몇 개? <small>(골라도 되고 안 골라도 돼요)</small></legend><div class="opts">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-star="${n}" aria-label="별 ${n}개" aria-pressed="${+d.star === n}" class="${n <= (+d.star || 0) ? 'on' : ''}">★</button>`).join('')}<span class="mstar-t" id="mailStarT">${d.star ? `별 ${d.star}개` : ''}</span></div></fieldset>
        <label class="mlabel" for="mailBody">하고 싶은 말</label>
        <textarea id="mailBody" maxlength="${MAIL_MAX}" rows="6" placeholder="예) 휴대폰에서 3층 교실 이름이 겹쳐 보여요. / 전직 안내에 ○○학과도 있으면 좋겠어요.">${esc(body)}</textarea>
        <div class="mcount"><span id="mailN">${body.length}</span>/${MAIL_MAX}</div>
        <label class="mlabel" for="mailFrom">보낸 사람 <small>(써도 되고 안 써도 돼요)</small></label>
        <input id="mailFrom" class="mtxt" maxlength="40" autocomplete="off" placeholder="예) 2학년 3반 담임" value="${esc(d.from || '')}">
        <p class="note">학생 이름·학번 같은 개인정보는 적지 말아 주세요.<br>함께 가는 것: 지금 보던 화면(<b>${esc(mailWhereNow)}</b>), 기기(<b>${esc(mailDevice())}</b>)</p>
        <p class="merr" id="mailErr" role="alert" hidden></p>
        <div class="acts"><button class="pxbtn" type="submit" id="mailSend">${ic('send', '#1a1230')} 우체통에 넣기</button></div>
      </form></div>`;
  }
  function openMail(tab) {
    if (tab) mailTab = tab;
    if (!$('#sheetBody .mailbox') || $('#sheet').hidden) mailWhereNow = mailWhere();
    sheet(mailHTML(), null, 'mail-sheet');
    if (mailTab === 'notes') loadNotes();
  }
  async function loadNotes() {
    const box = () => $('#notesBox'), col = '#24407a';
    if (!box()) return;
    if (!notesCache) {
      box().innerHTML = '<p class="note">바뀐 점을 불러오는 중…</p>';
      try { notesCache = (await API.notes()).notes || []; }
      catch (e) { if (box()) box().innerHTML = `<p class="note">바뀐 점을 불러오지 못했어요. 인터넷 연결을 확인해 주세요. (${esc(e.message)})</p><button class="pxbtn plain sm" type="button" data-mtab="notes">다시 불러오기</button>`; return; }
    }
    if (!box()) return;
    const mine = new Set(API.LS.get('iq-mail-sent', []).map(Number)), G = Core.noteGroups(notesCache);
    box().innerHTML = G.length ? G.map(g => `<h3 class="mh">${ic('calendar', col, 'sm')} ${esc(g.d)}</h3><ul class="jdesc notes">${g.items.map(n => `<li><b>${esc(n.t)}</b>${n.m.length
      ? `<span>${n.m.some(x => mine.has(x)) ? '<em class="mine">★ 내 편지</em> ' : ''}우편 ${n.m.join('·')}번 의견으로 고쳤어요</span>` : n.raw ? `<span>${esc(n.raw)}</span>` : ''}</li>`).join('')}</ul>`).join('')
      : '<p class="note">아직 적힌 바뀐 점이 없어요.</p>';
  }
  function mailSave() {
    const f = $('#mailForm'); if (!f) return;
    const d = mailDraft(), k = f.querySelector('[data-kind][aria-pressed="true"]'), s = f.querySelector('[data-star][aria-pressed="true"]');
    API.LS.set('iq-mail', { kind: k ? k.dataset.kind : d.kind, star: s ? +s.dataset.star : 0, body: $('#mailBody').value, from: $('#mailFrom').value });
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-mail]')) { e.preventDefault(); e.stopPropagation(); notesCache = null; openMail('write'); return; }
    if (!e.target.closest('#sheetBody .mailbox')) return;
    const t = e.target.closest('[data-mtab]');
    if (t) { e.preventDefault(); e.stopPropagation(); mailSave(); if (t.dataset.mtab === 'notes' && t.closest('#notesBox')) notesCache = null; openMail(t.dataset.mtab); return; }
    const k = e.target.closest('[data-kind]');
    if (k) { e.preventDefault(); k.parentNode.querySelectorAll('[data-kind]').forEach(b => b.setAttribute('aria-pressed', b === k)); mailSave(); return; }
    const s = e.target.closest('[data-star]');
    if (s) {
      e.preventDefault(); const was = s.getAttribute('aria-pressed') === 'true', n = was ? 0 : +s.dataset.star;
      s.parentNode.querySelectorAll('[data-star]').forEach(b => { b.setAttribute('aria-pressed', +b.dataset.star === n); b.classList.toggle('on', +b.dataset.star <= n); });
      $('#mailStarT').textContent = n ? `별 ${n}개` : ''; mailSave();
    }
  }, true);
  document.addEventListener('input', e => { if (!e.target.closest('#mailForm')) return; if (e.target.id === 'mailBody') $('#mailN').textContent = e.target.value.length; mailSave(); });
  document.addEventListener('submit', async e => {
    if (e.target.id !== 'mailForm') return;
    e.preventDefault(); mailSave();
    const d = mailDraft(), err = $('#mailErr'), btn = $('#mailSend');
    if (String(d.body || '').replace(/\s/g, '').length < 2) { err.textContent = '하고 싶은 말을 적어 주세요.'; err.hidden = false; $('#mailBody').focus(); return; }
    btn.disabled = true; err.hidden = true; btn.lastChild.textContent = ' 보내는 중…';
    try {
      const r = await API.mail({ kind: d.kind || '바꿔 주세요', star: d.star || '', body: d.body, from: d.from || '', site: API.DEMO ? '체험판' : '학생 사이트', where: mailWhereNow, device: mailDevice(), cid: mailCid() });
      API.LS.set('iq-mail-sent', API.LS.get('iq-mail-sent', []).concat(r.no).slice(-50));
      API.LS.set('iq-mail', { kind: d.kind, from: d.from });   // 보낸 사람은 다음 편지에도 남김
      if ($('#mailForm')) openMail('done');
      toast(`우체통에 넣었어요 · 우편 ${r.no}번`);
    } catch (x) {
      if (!$('#mailForm')) return;
      err.textContent = x.message || '보내지 못했어요. 조금 뒤에 다시 해 주세요.'; err.hidden = false;
      btn.disabled = false; btn.lastChild.textContent = ' 우체통에 넣기';
    }
  });
  // 우편함 단추 보이기: 체험판은 어디서나, 학생 사이트는 교사 화면에서만
  document.querySelectorAll('.tb-mail').forEach(b => { b.hidden = !(API.MAILBOX && (API.DEMO || b.closest('#staff'))); b.innerHTML = `${ic('mail', '#ffe08a', 'sm')}<span>우편함</span>`; Pixel.hydrate(b); });
  function vGoal() {
    const H = Core.hadMap(M, S);
    const sel = G.goalSel && M.byId[G.goalSel] ? M.byId[G.goalSel] : null;
    const my = G.char && G.char.c, tgt = G.target && M.byId[G.target];
    if (G.gOpen === undefined) G.gOpen = sel ? sel.f : null;
    const asList = G.gView === 'list' || !!G.q;
    const groups = fieldsOfMajors().map(fd => {
      const ms = M.majors.filter(m => m.f === fd), fits = ms.map(m => Core.best(M, S, m, H, 'miss'));
      const openN = fits.filter(f => !f.missing && f.tot).length, hits = ms.filter(qHit).length;
      const isOpen = G.q ? hits > 0 : G.gOpen === fd;
      return `<details class="fgrp" data-fgrp="${esc(fd)}" ${isOpen ? 'open' : ''} ${G.q && !hits ? 'hidden' : ''}>
        <summary><span class="fg-n">${esc(FIELD[fd] || fd)}</span><span class="fg-tags">${my === fd ? '<i class="tg me">내 계열</i>' : ''}${tgt && tgt.f === fd ? '<i class="tg tg-t">★ 목표</i>' : ''}<small>학과 ${ms.length}개${openN ? ` · <b>열림 ${openN}</b>` : ''}</small></span></summary>
        <div class="mgrid">${ms.map((m, i) => { const f = fits[i]; return `<button type="button" class="mt ${!f.missing && f.tot ? 'open' : ''}" data-pick="${esc(m.id)}" aria-pressed="${sel === m}" ${G.q && !qHit(m) ? 'hidden' : ''}><span class="top">${ic(m.ic, '#1a1230')}${esc(m.n)}</span><small>${G.target === m.id ? '★ 목표 · ' : ''}${f.free ? '조건 없음' : !f.tot ? '' : f.missing ? `${f.missing}과목 더` : '열림!'}</small></button>`; }).join('')}</div></details>`;
    }).join('');
    return `<section class="win" id="treeWin"><div class="tw-h"><h2>${ic('target', '#ffe08a')} 학과 고르기</h2>
        <div class="rtabs vtog" role="group" aria-label="보기 방식"><button type="button" data-gview="tree" aria-pressed="${G.gView !== 'list'}">${ic('sitemap', '#fdf8ea', 'sm')} 나무로 보기</button><button type="button" data-gview="list" aria-pressed="${G.gView === 'list'}">${ic('list', '#fdf8ea', 'sm')} 목록으로 보기</button></div></div>
      <input class="txt" type="search" id="mq" placeholder="학과 이름 찾기" value="${esc(G.q)}" aria-label="학과 이름 찾기" style="width:calc(100% - 8px)">
      <div id="treeBox" ${asList ? 'hidden' : ''}><p class="note">계열을 누르면 그 계열 학과가 펼쳐져요. 가운데를 누르면 다시 계열 모두.</p>${vTree(H, sel, my, tgt)}</div>
      <div id="listBox" ${asList ? '' : 'hidden'}><p class="note">계열을 누르면 그 계열 학과가 펼쳐져요.</p><div class="fgrps">${groups}</div><p class="note" id="mqNone" ${G.q && !M.majors.some(qHit) ? '' : 'hidden'}>찾는 학과가 없어요.</p></div>
      <p class="note">학과 목록은 계속 늘려 가요. 권장과목은 지원 자격이 아니라 평가 참고예요.</p>${SRCBTN()}</section>
      <div class="gcols ${sel ? '' : 'one'}"><section class="win light pxbox" id="routeBox" style="--b1:#cfc4a4">${sel ? vRoute(sel) : `<h2>${ic('route', '#24407a')} 노선도</h2><p>가고 싶은 학과를 고르면, 우리 학교 편성표에서 어떤 과목을 언제 들으면 되는지 노선도로 보여 줘요. 그 학과에서 배우는 것과 졸업 후 진로도 옆에 함께 펼쳐져요.</p>`}</section>
      ${sel ? `<section class="win light pxbox" id="infoBox" style="--b1:#cfc4a4">${vInfo(sel)}</section>` : ''}</div>`;
  }
  function vRoute(m) {
    let ri = G.goalRi != null && G.goalSel === m.id ? G.goalRi : (G.target === m.id ? G.ri : Core.best(M, S, m, null, 'miss').ri);
    if (!m.rules[ri]) ri = 0;
    const f = Core.fit(M, S, m, ri), H = Core.hadMap(M, S);
    const kind = new Map(); f.core.forEach(x => kind.set(x.c, f.r.ex ? 'ex' : 'core')); f.rec.forEach(x => { if (!kind.has(x.c)) kind.set(x.c, 'rec'); });
    f.nof.forEach(g => g.from.forEach(c => { if (!kind.has(c)) kind.set(c, 'nof'); }));
    const KN = { core: '핵심', ex: '추천', rec: '권장', nof: '택' };
    const stops = M.stages.filter(s => s.grade > 1 || !Core.isOpen(S, s.key)).map(s => {
      const open = Core.isOpen(S, s.key);
      const here = s.blocks.flatMap(b => b.items.filter(c => kind.has(c)));
      const takenHere = !open ? Core.semCourses(M, S, s.key).chosen.filter(c => kind.has(c)) : [];
      const items = [...new Set(open ? here : takenHere)];
      if (!items.length && !open) return '';
      const fx = open && !items.length ? fixedOnly(s.key) : [];
      return `<li class="${open ? (Core.stageState(M, S, s.key) === 'done' ? 'done' : '') : 'lockd'}"><b>${s.name}</b>${open ? '' : ' <span class="badge lock">들은 학기</span>'}
        <div class="stops">${items.map(c => { const have = H.get(c) === s.key || (!open); const cp = open && !S.picks.has(`${s.key}|${c}`) ? Core.canPick(M, S, s.key, c) : { ok: true };
          return `<button type="button" class="stop ${kind.get(c)} ${have && H.has(c) ? 'have' : ''} ${!cp.ok && cp.why !== 'full' ? 'no' : ''}" data-course="${esc(c)}" data-sem="${s.key}"><span class="k">${KN[kind.get(c)]}</span>${esc(c)}${H.get(c) === s.key ? ' ✔' : ''}</button>`; }).join('') || fx.map(c => `<button type="button" class="stop fix" data-course="${esc(c)}" data-sem="${s.key}"><span class="k">지정</span>${esc(c)}</button>`).join('') + (fx.length ? '<span class="note">학교 지정 과목만 들어요</span>' : '') || '<span class="note">이 학기엔 필요한 스킬 없음</span>'}</div></li>`;
    }).join('');
    const warns = Core.routeWarnings(M, S, m, ri);
    return `<div class="rt-h"><h2>${ic(m.ic, '#24407a', 'x2')} ${esc(m.n)} 노선도</h2><button class="pxbtn plain sm" type="button" data-act="up">▲ 학과 다시 고르기</button></div>
      <p class="note" style="margin-top:0">${esc(m.d)}</p>
      ${m.rules.length > 1 ? `<div class="rtabs">${m.rules.map((r, i) => `<button type="button" data-ri="${i}" aria-pressed="${i === ri}">${esc(ruleName(r))}</button>`).join('')}</div>` : ''}
      ${f.free ? `<div class="box info">${ic('info-circle', '#24407a', 'sm')} ${esc(f.r.note || '이 기준에는 꼭 익혀야 할 스킬이 없어요.')} 어떤 스킬을 익혀도 이 학과로 전직할 수 있어요.</div>` : `<ol class="line">${stops}</ol>`}
      ${f.fixedOk.length ? `<div class="box ok">${ic('circle-check', '#0e4a2a', 'sm')} 학교 지정 과목으로 이미 충족: ${f.fixedOk.map(esc).join(', ')}</div>` : ''}
      ${f.nof.map(g => `<div class="box ${g.got >= g.n ? 'ok' : 'warn'}">조건: ${esc(g.label)} · 지금 ${Math.min(g.got, g.n)}/${g.n}</div>`).join('')}
      ${f.off.length ? `<div class="box warn">우리 학교에 없는 과목: ${f.off.map(esc).join(', ')} → 공동 교육과정·온라인학교를 담임 선생님과 알아봐요(3·4층 소강의실에 적어 둘 수 있어요).</div>` : ''}
      ${f.missCore.some(x => x.late) ? `<div class="box warn">지난 학기에만 열렸던 과목: ${f.missCore.filter(x => x.late).map(x => esc(x.c)).join(', ')}</div>` : ''}
      ${warns.map(w => `<div class="box warn">${w.kind === 'core' ? `블록 ${esc(w.b.id)}(${w.s.name})에 필요한 과목이 ${w.n}개인데 ${w.b.pick}개만 고를 수 있어요. 담임 선생님과 우선순위를 정해요.` : `블록 ${esc(w.b.id)}(${w.s.name})는 ${w.b.pick}칸이라 권장 과목까지 다 담을 수 없어요. 핵심부터 담아요.`}</div>`).join('')}
      ${f.r.ex ? '<div class="box info">이 학과는 공식 권장과목이 없어 연계 추천 예시로 보여 줘요.</div>' : ''}
      <div class="box info">${ic('map-2', '#24407a', 'sm')} 노선도는 길 안내예요. 스킬은 층마다 교실을 찾아가 직접 익혀요. 과목을 누르면 그 스킬을 익히는 교실이 나와요.${G.target === m.id ? '' : ' 전직 목표로 정하면 교실에서 필요한 스킬에 ‘목표’ 표시가 붙어요.'}</div>
      <div class="row" style="margin-top:14px">
        <button class="pxbtn ${G.target === m.id && G.ri === ri ? 'green' : 'plain'}" type="button" data-act="target">${G.target === m.id && G.ri === ri ? '★ 전직 목표' : '전직 목표로 정하기'}</button>
        <button class="pxbtn plain" type="button" data-major="${esc(m.id)}">학과 소개</button></div>
      <p class="src">기준: ${esc(f.r.src)}<br>권장과목은 지원 자격이 아니라 평가 참고예요. 대학마다 다르니 꼭 대학 안내를 확인해요.<br>${SRCBTN()}</p>`;
  }
  $('#view').addEventListener('click', e => {
    const v = $('#view');
    // 나무: 계열 펼치기·접기
    const fl = e.target.closest('[data-fld]'); if (fl && fl.closest('#treeWin')) {
      const fd = fl.dataset.fld || null, from = G.gOpen; G.gOpen = fd; G.rAnim = true;
      const y = scrollY; v.innerHTML = vGoal(); treeGo(); sfx('select');
      const nb = fd ? v.querySelector('#rtree .rn.c') : v.querySelector(`#rtree .rn.fd[data-fld="${CSS.escape(from || '')}"]`) || v.querySelector('#rtree .rn.fd');
      if (nb && !fl.closest('.rfld')) nb.focus({ preventScroll: true });
      holdY(y); return;
    }
    const gv = e.target.closest('[data-gview]'); if (gv) { G.gView = gv.dataset.gview; const y = scrollY; v.innerHTML = vGoal(); holdY(y); const b = v.querySelector(`[data-gview="${G.gView}"]`); if (b) b.focus({ preventScroll: true }); return; }
    const pk = e.target.closest('[data-pick]'); if (pk) {
      G.goalSel = pk.dataset.pick; G.goalRi = null; history.replaceState(null, '', '#/goal/' + encodeURIComponent(G.goalSel));
      const y = scrollY; v.innerHTML = vGoal();
      const b = v.querySelector(`[data-pick="${CSS.escape(G.goalSel)}"]`); if (b) b.focus({ preventScroll: true });
      holdY(y, showRoute); return;
    }
    const rt = e.target.closest('[data-ri]'); if (rt) { G.goalRi = +rt.dataset.ri; $('#routeBox').innerHTML = vRoute(M.byId[G.goalSel]); return; }
    const st = e.target.closest('.stop'); if (st) { openCourse(st.dataset.sem, st.dataset.course); return; }
    const act = e.target.closest('[data-act]'); if (!act || !G.goalSel) return;
    if (act.dataset.act === 'up') { const tw = $('#treeWin'); if (tw) tw.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); return; }
    const m = M.byId[G.goalSel], ri = G.goalRi != null ? G.goalRi : (G.target === m.id ? G.ri : Core.best(M, S, m, null, 'miss').ri);
    if (act.dataset.act === 'target') {
      if (G.target === m.id && G.ri === ri) { G.target = null; toast('전직 목표를 지웠어요'); }
      else { G.target = m.id; G.ri = ri; toast(`${jo(m.n, '을', '를')} 전직 목표로 정했어요`); }
      markDirty(); $('#routeBox').innerHTML = vRoute(m); return;
    }
  });
  // 노선도 창이 화면 위쪽에 안 보이면 그리로 내려가기(넓은 화면은 노선도가 오른쪽에 붙어 따라와서 그대로)
  function showRoute() {
    const rb = $('#routeBox'); if (!rb) return;
    const top = rb.getBoundingClientRect().top, bar = topbarH();
    if (top < bar || top > bar + innerHeight * 0.25) rb.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
  }
  // 위에 붙는 머리줄 높이 → --tbh (노선도 붙는 위치·스크롤 여백)
  function topbarH() {
    const tb = $('#game .topbar'); if (!tb) return 0;
    const h = getComputedStyle(tb).position === 'sticky' ? tb.offsetHeight : 0;
    document.documentElement.style.setProperty('--tbh', h + 'px'); return h;
  }
  addEventListener('resize', topbarH);
  // 학과 찾기: 다시 그리지 않고 숨기기만(한글 입력 중에 다시 그리면 글자가 깨짐)
  $('#view').addEventListener('input', e => {
    if (e.target.id !== 'mq') return;
    G.q = e.target.value.trim();
    document.querySelectorAll('.fgrp').forEach(d => {
      let hits = 0;
      d.querySelectorAll('.mt').forEach(b => { const hit = qHit(M.byId[b.dataset.pick] || { n: '' }); if (hit) hits++; b.hidden = !!G.q && !hit; });
      d.hidden = !!G.q && !hits; d.open = G.q ? hits > 0 : G.gOpen === d.dataset.fgrp;
    });
    const tb = $('#treeBox'), lb = $('#listBox'), asList = G.gView === 'list' || !!G.q; if (tb && lb) { tb.hidden = asList; lb.hidden = !asList; }
    const no = $('#mqNone'); if (no) no.hidden = !G.q || M.majors.some(qHit);
  });
  // 계열 펼치기: 하나를 펼치면 나머지는 접는다(찾는 중에는 그대로)
  $('#view').addEventListener('toggle', e => {
    const d = e.target; if (!d.classList || !d.classList.contains('fgrp') || G.q) return;
    if (d.open) { G.gOpen = d.dataset.fgrp; document.querySelectorAll('.fgrp[open]').forEach(o => { if (o !== d) o.open = false; }); }
    else if (G.gOpen === d.dataset.fgrp) G.gOpen = null;
  }, true);

  /* ───────── 학점표 ───────── */
  function vCredits() {
    const cr = Core.credits(M, S);
    const rows = Core.SEMS.map(k => { const c = cr.sems[k]; return `<tr><td>${c.name}${!c.open ? (c.record ? ' <span class="badge lock">들은 과목</span>' : ' <span class="badge lock">잠김</span>') : ''}</td><td class="n">${c.got} / ${c.planned}</td><td>${bar(c.got, c.planned)}</td><td>${c.empty ? `빈 칸 ${c.empty}` : c.assumed ? '선택은 들은 것으로 셈' : fixedOnly(k).length ? `지정: ${fixedOnly(k).map(esc).join(', ')}` : ''}</td></tr>`; });
    const grades = [1, 2, 3].map(g => `<tr class="sum"><td>${g}학년 합</td><td class="n">${cr.grades[g].got} / ${cr.grades[g].planned}</td><td>${bar(cr.grades[g].got, cr.grades[g].planned)}</td><td></td></tr>`);
    const body = [rows[0], rows[1], grades[0], rows[2], rows[3], grades[1], rows[4], rows[5], grades[2]].join('');
    const gs = Object.entries(cr.byGroup).sort((a, b) => b[1] - a[1]);
    const gmax = Math.max(1, ...gs.map(x => x[1]));
    const std = cr.std;
    const jr = Core.SEMS.filter(k => jointOf(k).length).map(k => jointOf(k).map(x => `<tr><td>${Core.semName(k)}</td><td>${esc(x.n)}</td><td class="n">${x.cr}학점</td></tr>`).join('')).join('');
    const jopen = Core.SEMS.filter(k => +k[0] >= 2 && Core.isOpen(S, k));
    return `<section class="win"><h2>${ic('list-check', '#ffe08a')} 모험 기록 · 학기·학년별 이수학점</h2>
      <div class="scroll"><table class="ctable"><thead><tr><th>학기</th><th class="n">학점(지금/편성)</th><th></th><th></th></tr></thead><tbody>${body}
      <tr class="sum"><td>3년 합계(교과)</td><td class="n">${cr.total.got} / ${cr.total.planned}</td><td>${bar(cr.total.got, cr.total.planned)}</td><td></td></tr></tbody></table></div>
      <p class="note">'지금'은 익힌 스킬(지정 과목 포함) 학점, '편성'은 칸을 다 채웠을 때 학점이에요. 공동 교육과정 학점은 아래에 따로 더해요. 졸업 기준: 교과 ${std.subjectTotal}학점 + 창의적 체험활동 ${std.activity}학점 = ${std.subjectTotal + std.activity}학점.
      ${cr.total.planned !== std.subjectTotal ? `<br>지금 편성표의 교과 합계는 ${cr.total.planned}학점이에요(편성표를 다시 받으면 맞춰져요).` : ''}</p></section>
      <section class="win"><h2>${ic('users', '#ffe08a')} 공동 교육과정 <small>${jointTotal() ? `+${jointTotal()}학점` : ''}</small></h2>
        ${jr ? `<div class="scroll"><table class="ctable"><thead><tr><th>학기</th><th>과목</th><th class="n">학점</th></tr></thead><tbody>${jr}</tbody></table></div>` : '<p class="note">적어 둔 공동 교육과정이 없어요.</p>'}
        <p class="note">다른 학교·온라인에서 함께 듣는 수업이에요. 다 들으면 이수 학점으로 인정되고 학교생활기록부에 기록돼요. 실제 수강 신청은 담임 선생님 안내를 따라요.</p>
        ${jopen.length ? `<button class="pxbtn sm" type="button" data-joint>공동 교육과정 적기</button>` : ''}</section>
      <div class="cols"><section class="win"><h2>${ic('book', '#ffe08a')} 교과별 학점</h2><div class="groups">${gs.map(([g, v]) => `<div><span>${esc(g)}</span>${bar(v, gmax)}<span>${v}</span></div>`).join('')}</div></section>
      <section class="win"><h2>${ic('alert-triangle', '#ffe08a')} 기초 교과(국어·수학·영어)</h2>
        <p class="meter" style="font-size:16px">${cr.basic.got} / ${cr.basic.max}학점 이하 <span class="bar ${cr.basic.over ? 'over' : ''}" style="width:180px"><i style="width:${Math.min(100, cr.basic.got / Math.max(cr.basic.max, cr.basic.got) * 100)}%"></i></span></p>
        ${basicBox(cr)}<p class="note">2022 개정 교육과정: 국어·수학·영어 교과의 이수학점은 ${cr.basic.max}학점을 넘지 않아야 해요.</p></section></div>`;
  }

  /* ───────── 제출(옥상): 담임 선생님께 낼 제출서 확인 → 이대로 내기 → '제출 완료' 도장 ─────────
   * 2026-12-07 선생님: 옥상 '결과 내기(제출)'를 누르면 운동장 모자 화면으로 바뀌어 '열린 길 N갈래'를 또 외치고 다시 '내겠느냐'고 물어 흐름이 어색함
   * → 장소는 옥상 그대로(내 캐릭터·교장선생님·모자), 무엇을 내는지(전직·학기별 과목·학점) 보여 주는 제출서가 가운데. 열린 길은 아래 접힌 칸. */
  let SUB = null;
  function subInfo() {
    const e = Core.ending(M, S), cr = Core.credits(M, S), empty = Core.emptySlots(M, S), sems = Core.toSems(M, S), last = ME.last;
    const lastJ = (last && last.char && last.char.j) || '', nowJ = (G.char && G.char.j) || '';
    const same = !!(last && last.sems && !Object.keys(Core.diffSems(last.sems, sems)).length && lastJ === nowJ);
    return { e, cr, empty, sems, last, same };
  }
  function subPaper(I) {
    const jm = jobOf(), tg = !jm && G.target && M.byId[G.target], my = G.char && G.char.c, cr = I.cr;
    const rows = Core.SEMS.filter(k => +k[0] >= 2).map(k => {
      const c = cr.sems[k], list = I.sems[k] || [], rec = !Core.isOpen(S, k);
      const body = list.map(x => `<span class="sp-c">${esc(x)}</span>`).join('') || `<span class="sp-n">${fixedOnly(k).length ? '학교 지정 과목' : '-'}</span>`;
      return `<tr${c.empty ? ' class="emp"' : ''}><th>${esc(Core.semName(k))}</th><td>${body}${rec ? '<span class="sp-n">들은 과목</span>' : ''}${c.empty ? `<span class="sp-e">빈 칸 ${c.empty}</span>` : ''}</td><td class="n">${c.got}<small>/${c.planned}</small></td></tr>`;
    }).join('');
    return `<div class="sp-body"><h2>${ic('clipboard-check', '#5c2a0c', 'x2')} 선택과목 제출서 <small>${Core.schoolYear()}학년도${ME.round ? ' · ' + esc(ME.round) : ''}</small></h2>
      <dl class="sp-me"><div><dt>학번</dt><dd>${esc(ME.me.학번 || '')}</dd></div><div><dt>이름</dt><dd>${esc(ME.me.이름 || '')}</dd></div><div><dt>계열</dt><dd>${esc(FIELD[my || ''] || '-')}</dd></div>
        <div class="sp-job"><dt>전직(희망 학과)</dt><dd>${jm ? `${ic('crown', '#b87d12', 'sm')} <b>${esc(jobTitle(jm))}</b>` : tg ? `아직 안 함 <small>(전직 목표: ${esc(tg.n)})</small>` : '아직 안 함'}</dd></div></dl>
      <table class="sp-t"><thead><tr><th>학기</th><th>고른 과목</th><th class="n">학점</th></tr></thead><tbody>${rows}</tbody></table>
      ${jointTotal() ? `<p class="sp-j">공동 교육과정 +${jointTotal()}학점</p>` : ''}
      <ul class="sp-chk"><li class="${I.empty ? 'bad' : 'ok'}">${I.empty ? `빈 칸 ${I.empty}개` : '빈 칸 없음'}</li><li class="${cr.basic.over ? 'bad' : 'ok'}">국어·수학·영어 <b>${cr.basic.got}학점</b> <small>(${cr.basic.max}학점 이하)</small></li><li>교과 이수학점 <b>${cr.total.got}/${cr.total.planned}</b></li></ul>
      <ul class="sp-chk sp-ty" aria-label="과목 유형별 학점">${CR_T.map(t => `<li>${t} <b>${cr.byType[t] || 0}학점</b></li>`).join('')}</ul>
      <div class="sp-sign"><p>위와 같이 선택과목을 담임 선생님께 냅니다.</p><span class="sp-who">이름 <b>${esc(ME.me.이름 || '')}</b>
        <span class="stamp" id="subStamp"${I.same ? '' : ' hidden'}><b>제출 완료</b><small>${I.same ? esc(fmtTime(I.last.at)) : ''}</small></span></span></div></div>`;
  }
  function subActs(I, done) {
    const back = `<a class="pxbtn plain" href="#/roof">◀ 옥상으로</a>`, map = cls => `<a class="pxbtn${cls}" href="#/map">학교 지도로</a>`;
    if (!S.picks.size) return `<button class="pxbtn" type="button" data-sub="fix">${floorOf(firstOpenStage())}층 교실로</button>${map(' plain')}`;
    if (done || I.same) return map('') + back;
    return `<button class="pxbtn sp-go" type="button" data-sub="go">${ic('send', '#1a1230')} ${I.last ? '이대로 다시 낼게요' : '이대로 낼게요'}</button><button class="pxbtn plain" type="button" data-sub="fix">스킬 바꾸러 가기</button>${back}`;
  }
  function vSubmit() {
    G.floor = 6;
    const I = subInfo(), n = I.e.open.length, my = G.char && G.char.c;
    const groups = I.e.fields.slice().sort((a, b) => (b.f === my) - (a.f === my));
    return `<section class="roof roof-sub"><div class="roof-stage pxbox" id="roofStage"></div>
      <div class="cut-dlg pxbox roof-dlg" id="roofDlg" role="button" tabindex="0" aria-label="다음 말 보기"><span class="who pxbox" id="roofWho">교장선생님</span><p id="roofSay" aria-live="polite"></p><i class="nx" id="roofNx" hidden>▼</i></div>
      <section class="subpaper" id="subPaper">${subPaper(I)}<div class="acts" id="subActs">${subActs(I)}</div></section>
      ${n ? `<details class="win other-win"><summary>${ic('trophy', '#ffe08a')} 같은 스킬로 열린 다른 길 <b>${n}갈래</b><small>펼쳐 보기</small></summary>
        <p class="note">지금 스킬로 갈 수 있는 학과예요. 하나로 정해진 게 아니에요. 학과를 누르면 두루마리가 펼쳐지고, 여기서도 전직할 수 있어요.</p>
        ${groups.map(gr => `<div class="jgrp"><span class="tag f-${esc(gr.f)}">${esc(FIELD[gr.f] || gr.f)}${gr.f === my ? ' ★ 내 계열' : ''}</span><div class="jobs">${gr.list.map(x => jobCard(x.m)).join('')}</div></div>`).join('')}
        <p class="src">권장과목은 지원 자격이 아니라 평가 참고예요. 어느 길로 갈지는 내가 정해요.<br>${SRCBTN()}</p></details>` : ''}
      <p class="note subm-note">이 프로그램은 계획과 수요 파악용이에요. 실제 수강 신청은 학교 안내를 따라요.</p></section>`;
  }
  // 고치러 가기: 빈 칸이 있는 학기 층으로(없으면 첫 학기 층) 옥상에서 걸어 내려감
  function subFix() { const cr = Core.credits(M, S), k = Core.SEMS.find(q => Core.isOpen(S, q) && cr.sems[q].empty) || firstOpenStage(); G.stage = k; goFloor(floorOf(k), 6); }
  function mountSubmit() {
    const st = $('#roofStage'), sc = World.Scene(st, World.roofBG);
    sc.fit(Math.min($('.roof').clientWidth - 16, 960), Math.max(170, innerHeight * 0.32));
    G.move = null;
    const me = sc.add({ kind: 'student', me: meSprite(), x: 92, y: 62, dir: 'front' });
    const pr = sc.add({ kind: 'principal', x: 54, y: 60, pose: 'idle' });
    const hat = sc.add({ kind: 'hat', mini: true, x: 70, y: 44, face: 'idle' });
    const A = [me, pr, hat], I = subInfo(), cr = I.cr, nm = ME.me.이름, n = I.e.open.length;
    const jm = jobOf(), jf = jm && Core.best(M, S, jm, null, 'miss'), jShort = !!(jf && jf.tot && jf.missing);
    SUB = { sc, A };
    $('#subPaper').onclick = e => { const b = e.target.closest('[data-sub]'); if (!b || G.subBusy) return; if (b.dataset.sub === 'fix') subFix(); else if (b.dataset.sub === 'go') askSubmit(); };
    if (!S.picks.size) return roofTalk(sc, A, [['길잡이 모자', '어라, 익힌 스킬이 하나도 없어서 제출서가 텅 비었어! 교실에 가서 스킬부터 익혀 와.', () => { hat.face = 'think'; }]]);
    if (G.dirty) saveNow();
    const L = [], just = jm && G.jcJust === jm.id;
    if (just) {   // 아래 '열린 다른 길'에서 막 전직하고 돌아옴
      G.jcJust = null; me.pose = 'cheer'; sc.sparkle(92, 62, 30);
      L.push(['교장선생님', `축하해요! 이제 ${nm} 학생은 ${jo(jobTitle(jm), '이에요', '예요')}. 제출서의 전직 칸도 바꿔 뒀어요.`, () => { pr.pose = 'wave'; hat.face = 'announce'; }]);
    } else L.push(['교장선생님', `${nm} 학생, 담임 선생님께 낼 제출서예요. 내기 전에 같이 살펴봐요.`, () => { pr.pose = 'wave'; }]);
    if (jm) L.push(['길잡이 모자', `${just ? '망토 잘 어울리네!' : `전직 칸에 ${jobTitle(jm)}, 확인했어.`}${jShort ? ` 근데 지금 스킬로는 ${jm.n}에 필요한 스킬이 ${jf.missing}개 모자라. '스킬 바꾸러 가기'로 교실에 가서 스킬을 바꾸${n ? '거나, 아래 \'열린 다른 길\'에서 다른 학과로 전직해도 돼.' : '면 돼.'}` : ''}`, () => { pr.pose = 'idle'; me.pose = 'idle'; hat.face = jShort ? 'think' : 'happy'; }]);
    else L.push(['길잡이 모자', n ? '전직 칸이 비어 있네. 전직 안 해도 낼 수는 있어. 끌리는 학과가 있으면 아래 \'열린 다른 길\'에서 학과 카드를 눌러 전직해 봐.' : '아직 갈 수 있는 학과는 없지만 제출은 할 수 있어. \'스킬 바꾸러 가기\'로 교실에 가서 스킬을 바꾸면 열리는 학과가 생길 수도 있어.', () => { pr.pose = 'idle'; hat.face = 'idle'; }]);
    if (I.empty) L.push(['길잡이 모자', `그리고 빈 칸이 ${I.empty}개 남아 있어. 교실에 가서 빈 칸을 다 채우고 내자.`, () => { hat.face = 'think'; }]);
    if (cr.basic.over) L.push(['교장선생님', `잠깐만요! 국어·수학·영어가 ${cr.basic.got}학점이라 기준(${cr.basic.max}학점 이하)을 넘어요. 담임 선생님과 상의해서 국·수·영 스킬 하나를 다른 교과 스킬로 바꿔요.`, () => { pr.pose = 'wave'; hat.face = 'think'; }]);
    if (I.same) L.push(['교장선생님', `이 제출서는 ${fmtTime(I.last.at)}에 이미 받아 두었어요. 스킬을 바꾸면 다시 낼 수 있어요.`, () => { pr.pose = 'wave'; hat.face = 'happy'; }]);
    else L.push(['길잡이 모자', `${I.last ? '지난번에 낸 거랑 달라진 게 있네. 다시 내면 마지막에 낸 것만 남아. ' : ''}다 확인했으면 제출서 아래 '${I.last ? '이대로 다시 낼게요' : '이대로 낼게요'}'를 눌러. 내고 나서도 몇 번이든 다시 낼 수 있어.`, () => { pr.pose = 'idle'; hat.face = 'happy'; }]);
    roofTalk(sc, A, L);
  }
  function askSubmit() {
    const I = subInfo();
    if (!I.empty && !I.cr.basic.over) return doSubmit();
    sheet(`<h2>${ic('alert-triangle', '#24407a')} 그래도 낼까요?</h2>
      <p>${I.empty ? `빈 칸이 ${I.empty}개 남았어요. 담임 선생님이 보시면 빈 칸이 보여요.` : ''}${I.cr.basic.over ? ` 국어·수학·영어가 ${I.cr.basic.got}학점으로 기준(${I.cr.basic.max}학점 이하)을 넘어요.` : ''}</p>
      <div class="acts"><button class="pxbtn" type="button" data-ok>그래도 낼게요</button><button class="pxbtn plain" type="button" data-no>돌아가서 고칠게요</button></div>`);
    $('#sheetBody').onclick = e => { if (e.target.closest('[data-no]')) { closeSheet(); subFix(); } else if (e.target.closest('[data-ok]')) { closeSheet(); doSubmit(); } };
  }
  async function doSubmit() {
    if (G.subBusy || !SUB) return;
    const { sc, A } = SUB, [me, pr, hat] = A, acts = $('#subActs'), I = subInfo(), e = I.e, cr = I.cr;
    G.subBusy = true; acts.classList.add('busy');
    roofTalk(sc, A, [['교장선생님', '( 교장선생님이 제출서를 받아 든다… )', () => { pr.pose = 'idle'; hat.face = 'think'; }]]);
    try {
      const body = { round: ME.round || '', sems: I.sems, top: e.open.slice(0, 5).map(x => x.m.n).join('/'), openN: e.open.length, empty: I.empty, basic: cr.basic.got, char: G.char, joint: G.joint || {}, ver: BOOT.ver };
      const r = await API.submit(body);
      ME.last = { 회차: ME.round, at: r.at, sems: body.sems, char: Object.assign({}, G.char) };
      if (SUB.sc !== sc || !acts.isConnected) return;
      const stp = $('#subStamp'); stp.querySelector('small').textContent = fmtTime(r.at); stp.hidden = false; stp.classList.remove('go'); void stp.offsetWidth; stp.classList.add('go');
      const pp = $('#subPaper'); pp.classList.remove('thud'); void pp.offsetWidth; pp.classList.add('thud');
      sfx('stamp'); setTimeout(() => sfx('levelup'), 420 / World.SPD);
      me.pose = 'cheer'; pr.pose = 'wave'; hat.face = 'announce'; sc.sparkle(92, 60, 34);
      acts.innerHTML = subActs(I, true);
      let diffTxt = '';
      if (ME.prev && ME.prev.sems) { const d = Core.diffSems(ME.prev.sems, body.sems), parts = Object.entries(d).map(([k, v]) => `${Core.semName(k)}: ${v.minus.map(x => '−' + x).concat(v.plus.map(x => '+' + x)).join(' ')}`); if (parts.length) diffTxt = ' 지난 회차와 바뀐 과목 — ' + parts.join(' / '); }
      roofTalk(sc, A, [
        ['교장선생님', `잘 받았어요! ${fmtTime(r.at)}에 낸 제출서로 담임 선생님께 전할게요.${diffTxt}`, null],
        ['길잡이 모자', '끝! 수고했어. 마음이 바뀌면 교실에서 스킬을 바꾸고 옥상에 와서 다시 내면 돼. 마지막에 낸 것만 남아.', () => { me.pose = 'idle'; pr.pose = 'idle'; hat.face = 'happy'; }],
      ]);
    } catch (err) {
      if (acts.isConnected) roofTalk(sc, A, [['교장선생님', err.code === 'token' ? '오래 있어서 다시 들어와야 해요. 고른 것은 이 기기에 남아 있어요.' : `제출이 안 됐어요(${err.message}). 잠시 뒤 다시 해 봐요.`, () => { pr.pose = 'idle'; hat.face = 'think'; }]]);
    } finally { G.subBusy = false; acts.classList.remove('busy'); }
  }

  /* ═════════════════ 게임 세계: 캐릭터 · 정문 · 학교 지도 · 층 · 스킬 · 공동 교육과정 · 옥상 ═════════════════ */
  const FIELD = { 인문: '인문계열', 사회: '사회·경상계열', 자연: '자연계열', 공학: '공학계열', 의약: '의약계열', 교육: '교육계열', '': '아직 안 정함' };
  const FIELD_DESC = {
    인문: '말과 글, 역사와 생각을 깊이 읽는 계열이에요. 국어국문·사학·영어영문 같은 학과로 이어져요.',
    사회: '사람과 사회, 돈과 제도가 움직이는 원리를 다루는 계열이에요(경영·경제 같은 경상계열 포함). 경영·경제·법·행정·미디어 같은 학과로 이어져요.',
    자연: '자연 현상을 관찰하고 수와 실험으로 밝히는 계열이에요. 수학·물리·화학·생명과학 같은 학과로 이어져요.',
    공학: '과학과 수학으로 무언가를 설계하고 만드는 계열이에요. 컴퓨터·기계·전자·건축 같은 학과로 이어져요.',
    의약: '사람과 생명의 건강을 지키는 계열이에요. 의예·약학·간호 같은 학과로 이어져요.',
    교육: '배우고 가르치는 일을 탐구하는 계열이에요. 교육학·초등교육 같은 학과로 이어져요.',
    '': '아직 정하지 않아도 괜찮아요. 스킬을 익히다 보면 옥상에서 갈 수 있는 길이 보여요.',
  };
  const AXES = ['국어', '수학', '영어', '사회', '과학', '예체능·교양'];
  const axisOf = g => AXES.includes(g) ? g : /역사|도덕/.test(g || '') ? '사회' : '예체능·교양';
  const AX_DESC = {
    국어: '말하고 듣고 읽고 쓰는 힘이에요. 모든 과목의 바탕이 되는 기본 스킬이에요.',
    수학: '수와 식, 도형과 변화를 논리로 다루는 힘이에요. 자연·공학·경상 계열의 기본기예요.',
    영어: '영어로 읽고 듣고 표현하는 힘이에요. 어느 학과에서나 자료를 넓게 읽게 해 줘요.',
    사회: '사회와 역사, 사람과 제도를 이해하는 힘이에요. 2학년 사회 선택 스킬의 바탕이에요.',
    과학: '자연을 관찰하고 실험으로 확인하는 힘이에요. 2학년 물리학·화학·생명과학·지구과학으로 이어져요.',
    '예체능·교양': '몸과 마음, 감성과 진로를 가꾸는 스킬이에요.',
  };
  const FLOOR_T = { 1: '중앙 현관', 2: '1학년 · 기본 스킬', 3: '2학년 · 선택 스킬', 4: '3학년 · 선택 스킬', 5: '특별실 · 모험 기록', 6: '옥상 · 전직의 장소' };
  const floorOf = k => Math.min(4, Math.max(2, +String(k || '2')[0] + 1));
  // 전직한 학과(옥상에서 고름): 망토 색은 그 학과 계열, 칭호는 '화학과 탐구자'
  const jobOf = () => { const j = G.char && G.char.j; return j && M && M.byId[j] ? M.byId[j] : null; };
  const capeOf = m => Sprites.CLASSES[m.f] ? m.f : '';
  const jobTitle = m => `${m.n} ${Sprites.CLASSES[capeOf(m)].job}`;
  const meSprite = () => { const jm = jobOf(); return Object.assign({ look: G.char ? G.char.l : 0, cls: G.char ? G.char.c : '' }, jm ? { cape: capeOf(jm) } : {}); };
  const sfx = n => World.sfx(n);
  const gameHome = () => G.char ? '#/floor/' + floorOf(G.stage) : '#/char/new';
  const jointOf = k => (G.joint && G.joint[k]) || [];
  const jointTotal = () => Core.jointCredits(G.joint);
  // 계열 추천 스킬: 그 계열 학과 기준에 나오는 과목(학교 지정 제외)
  function fieldCourses(f) {
    const cnt = new Map();
    M.majors.filter(m => m.f === f).forEach(m => { const r = m.rules[0]; if (!r) return; [...r.core, ...r.rec, ...r.nof.flatMap(g => g.from)].forEach(c => { if (!M.fixedAt[c] && M.offer[c]) cnt.set(c, (cnt.get(c) || 0) + 1); }); });
    return [...cnt.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]);
  }
  function hud() {
    const box = $('#me'); if (!box || !ME || !M) return;
    const cr = Core.credits(M, S), ch = G.char || { c: '', l: 0 }, C = Sprites.CLASSES[ch.c] || Sprites.CLASSES[''], jc = jointTotal();
    box.innerHTML = `<canvas class="hud-face" width="16" height="13" aria-hidden="true"></canvas><span class="hud-t"><b>${esc(ME.me.이름)}</b><small>${jobOf() ? `★ ${esc(jobTitle(jobOf()))}` : `${esc(FIELD[ch.c] || '')} · ${esc(C.job)}`}</small></span>
      <span class="hud-exp" aria-label="이수 학점 ${cr.total.got}/${cr.total.planned}"><small>EXP</small>${bar(cr.total.got, cr.total.planned)}<small>${cr.total.got}${jc ? `+${jc}` : ''}/${cr.total.planned}</small></span>`;
    const g = box.querySelector('canvas').getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(Sprites.student(meSprite()), 0, 0, 16, 13, 0, 0, 16, 13);
  }
  $('#snd').onclick = () => { World.setSound(!World.sound); $('#snd').textContent = World.sound ? '소리 켬' : '소리 끔'; $('#snd').setAttribute('aria-pressed', World.sound); };
  $('#snd').textContent = World.sound ? '소리 켬' : '소리 끔';

  /* ───── 캐릭터(계열 = 직업): 해 질 녘 운동장 진로 캠프 ─────
   * 모닥불 둘레에 계열마다 한 명씩 일곱 명이 서 있고, 누르면 그 친구가 앞으로 뚜벅뚜벅 걸어 나온다(2026-12-04 선생님 요청).
   * 장면 아래 계열 단추 줄로도 고를 수 있다(그림을 누르기 어렵거나 키보드로 고르는 학생). */
  const CAMP = Object.keys(FIELD);                 // 왼쪽부터 인문 · 사회 · 자연 · 공학 · 의약 · 교육 · 나중에 정하기
  const CAMP_LOOK = [1, 4, 2, 3, 5, 0, 7];          // 줄 선 친구들의 처음 모습(머리·바지가 서로 다르게)
  const CAMP_SHORT = { 인문: '인문', 사회: '사회·경상', 자연: '자연', 공학: '공학', 의약: '의약', 교육: '교육', '': '나중에' };
  function vChar(isNew) {
    // 계열(직업)은 모험을 시작할 때와 '처음부터 다시 하기' 때만 고른다(2026-12-07 선생님: 캐릭터 창에서 직업이 바뀌면 안 됨).
    // 캐릭터 창에서는 모습만 바꾼다. 처음에 '나중에 정하기'(견습생)를 골랐으면 여기서 한 번 정할 수 있다.
    const fixed = !isNew && !!(G.char && G.char.c);
    G.cdraft = G.cdraft && G.cdraft.keep && G.cdraft.isNew === isNew ? G.cdraft : { c: G.char ? G.char.c : '', l: G.char ? G.char.l : 0, isNew, fixed, keep: true, pick: !!G.char, lset: !!G.char };
    const tail = fixed ? `계열(직업)은 모험 중에는 바꿀 수 없어요. 바꾸고 싶으면 ‘처음부터 다시 하기’로 익힌 스킬을 모두 지우고 캠프에서 다시 골라요.`
      : isNew ? `모험을 시작하면 계열은 바꿀 수 없어요(바꾸려면 ‘처음부터 다시 하기’). 학과를 정해 주는 게 아니라, 계열에 맞는 스킬에 표시를 붙이고 옥상에서 그 계열 학과를 먼저 보여 줘요. 아직 모르겠으면 ‘나중에 정하기’를 골라도 돼요.`
      : `아직 계열을 정하지 않았어요. 여기서 한 번 정할 수 있고, 정한 뒤에는 ‘처음부터 다시 하기’로만 바꿀 수 있어요.`;
    return `<div class="charx${fixed ? ' fixed' : ''}">
      <div class="lu pxbox" id="luBox"><h2 class="lu-t">${ic('users', '#ffe08a')} ${fixed ? '내 계열' : '계열 고르기'} <small>= 내 직업</small></h2><canvas id="luCv" width="192" height="108" aria-hidden="true"></canvas></div>
      ${fixed ? '' : `<div class="lu-pick" role="group" aria-label="계열 고르기">${CAMP.map(c => `<button type="button" class="cbtn" data-cls="${esc(c)}" aria-pressed="false"><canvas width="8" height="12" aria-hidden="true"></canvas><span><b><i class="ln">${esc(c ? FIELD[c] : '나중에 정하기')}</i><i class="sn">${esc(CAMP_SHORT[c])}</i></b><small>${esc((Sprites.CLASSES[c] || {}).job)}</small></span></button>`).join('')}</div>`}
      <section class="win c-me"><div class="c-name"><b>${esc(ME.me.이름)}</b><span id="cJob"></span></div>
        ${isNew ? '' : `<div class="box info c-lock">${ic('lock', '#1d3577', 'sm')} ${tail}<br><button class="pxbtn plain sm" type="button" data-act="restart">처음부터 다시 하기 ↺</button></div>`}
        <div id="cLook"><h3>${ic('mood-smile', '#ffe08a')} 모습</h3><div class="looks">${Sprites.LOOKS.map((l, i) => `<button type="button" class="lbtn" data-look="${i}" aria-pressed="false" aria-label="${esc(l.name)}"><canvas width="16" height="24" aria-hidden="true"></canvas><small>${esc(l.name)}</small></button>`).join('')}</div>
        <div class="looks pants" role="group" aria-label="교복 바지 색">${Sprites.PANTS.map((p, i) => `<button type="button" class="lbtn pbtn" data-pants="${i}" aria-pressed="false"><i style="background:${p.c}" aria-hidden="true"></i><small>${esc(p.name)}</small></button>`).join('')}</div>
        <p class="note">광주인성고 교복: 갈색 마이 · 흰 와이셔츠 · 곤색 조끼. 넥타이 색은 계열마다 달라요.</p></div></section>
      <section class="win c-info" id="cInfo"></section>
      <div class="c-go"><button class="pxbtn" type="button" id="cGo"></button>
        ${isNew ? `<p class="note">${tail}</p>` : ''}</div></div>`;
  }
  const campIntro = () => `<h2>${ic('compass', '#ffe08a')} 진로 캠프에 온 걸 환영해요</h2>
    <p>모닥불 둘레의 일곱 친구는 계열(직업)마다 한 명씩이에요. 눌러 보면 그 친구가 앞으로 걸어 나오고, 그 계열 이야기가 여기에 나와요.</p>
    <p class="note">아직 잘 모르겠으면 맨 오른쪽 ‘나중에 정하기’(견습생)를 골라도 돼요.</p>`;
  let charFit = null, charNarrow = null;
  addEventListener('resize', () => { if (charFit) charFit(); });
  function mountChar() {
    const d = G.cdraft, cv = $('#luCv'), box = $('#luBox');
    const narrowNow = () => innerWidth < 640 && innerHeight > innerWidth;
    // 휴대폰(세로): 장면을 조금 더 세로로 길게, 폭은 화면에 꽉 차게(작은 그림 폭을 화면 폭에 맞춤)
    const narrow = charNarrow = narrowNow(), W = narrow ? Math.max(136, Math.min(176, Math.round((box.clientWidth - 12) / 2.4))) : 192, H = narrow ? Math.round(W * 0.76) : 108;
    const camp = World.Camp(cv, { W, H, slots: CAMP.map((c, i) => ({ cls: c, look: CAMP_LOOK[i] })), sel: d.pick ? CAMP.indexOf(d.c) : -1, onPick: i => pick(CAMP[i]) });
    if (d.pick) camp.setLook(CAMP.indexOf(d.c), d.l);
    // 가로로 긴 휴대폰: 머리줄 아래 남은 높이에 장면이 다 들어가게
    const fit = () => camp.fit(Math.min(box.clientWidth - 12, 1100), innerHeight < 500 ? Math.max(150, innerHeight - (box.getBoundingClientRect().top + scrollY) - 20) : Math.min(innerHeight * (narrow ? 0.5 : 0.62), 640));
    fit();
    charFit = () => { if (!cv.isConnected) { charFit = null; return; } if (narrowNow() !== charNarrow) route(true); else fit(); };
    const paint = () => {
      document.querySelectorAll('.cbtn').forEach(b => {
        const on = d.pick && b.dataset.cls === d.c; b.setAttribute('aria-pressed', on);
        const x = b.querySelector('canvas').getContext('2d'); x.clearRect(0, 0, 8, 12); x.drawImage(Sprites.mini({ look: on ? d.l : CAMP_LOOK[CAMP.indexOf(b.dataset.cls)], cls: b.dataset.cls }), 0, 0);
      });
      $('#cLook').hidden = !d.pick;
      const pz = d.l >= 4 ? 4 : 0;
      document.querySelectorAll('.lbtn[data-look]').forEach(b => { b.setAttribute('aria-pressed', +b.dataset.look === d.l % 4); const x = b.querySelector('canvas').getContext('2d'); x.clearRect(0, 0, 16, 24); x.drawImage(Sprites.student({ look: +b.dataset.look + pz, cls: d.c }), 0, 0); });
      document.querySelectorAll('.pbtn').forEach(b => b.setAttribute('aria-pressed', +b.dataset.pants * 4 === pz));
      $('#cJob').textContent = d.pick ? `${FIELD[d.c]} · ${(Sprites.CLASSES[d.c] || {}).job}` : '아직 계열을 고르지 않았어요';
      $('#cInfo').innerHTML = d.pick ? charInfo(d.c) : campIntro();
      const rc = $('#cRadar'); if (rc) World.radar(rc, fieldProfile(d.c), myProfile());
      Pixel.hydrate($('#cInfo'));
      const go = $('#cGo'); go.disabled = !d.pick; go.textContent = d.fixed ? '모습 저장하기' : !d.pick ? '먼저 계열을 골라요' : d.isNew ? '이 계열로 모험 시작 ▶' : d.c ? '이 계열로 정하기' : '이대로 저장하기';
    };
    // 고르기: 앞에 나온 친구가 내 캐릭터. 모습을 아직 안 바꿨으면 그 친구 모습이 그대로 내 모습
    const going = () => { const b = $('#cGo'); return !!(b && b.dataset.going); };   // 모험 시작을 누른 뒤 정문으로 넘어가는 동안엔 못 바꿈
    const pick = c => {
      const i = CAMP.indexOf(c); if (i < 0 || going()) return;
      if (d.fixed && c !== d.c) { toast('계열(직업)은 ‘처음부터 다시 하기’에서만 다시 고를 수 있어요'); return; }
      if (!d.lset && !(d.pick && d.c === c)) d.l = CAMP_LOOK[i];
      d.c = c; d.pick = true; sfx('select'); camp.select(i, d.l); paint();
    };
    const setLook = l => { if (going()) return; d.l = l; d.lset = true; sfx('select'); camp.setLook(CAMP.indexOf(d.c), d.l); paint(); };
    paint(); Pixel.hydrate($('.charx'));
    $('.charx').onclick = e => {
      const cb = e.target.closest('[data-cls]'), lb = e.target.closest('[data-look]'), pb = e.target.closest('[data-pants]');
      if (cb) { pick(cb.dataset.cls); return; }
      if (lb && d.pick) { setLook(+lb.dataset.look + (d.l >= 4 ? 4 : 0)); return; }
      if (pb && d.pick) { setLook(d.l % 4 + +pb.dataset.pants * 4); return; }
      const sk = e.target.closest('[data-course]'); if (sk) { openCourse(sk.dataset.sem, sk.dataset.course); return; }
      if (e.target.closest('#cGo') && d.pick) {
        const first = !G.char || !G.char.g, again = !first && !!G.rechoose;   // again: '처음부터 다시 하기'로 계열을 다시 고름
        const go = $('#cGo'); if (go.dataset.going) return; go.dataset.going = '1'; go.disabled = true;
        G.char = Object.assign({}, G.char || {}, { c: d.c, l: d.l, g: again ? 0 : G.char ? G.char.g || 0 : 0 }); G.cdraft = null;   // 다른 표시(안내를 봤는지 등)는 그대로
        markDirty(); hud(); sfx('levelup');
        // 처음 시작: 고른 친구가 한 번 더 기뻐하는 걸 잠깐 보고 정문으로(바로 넘어가 너무 빠르다는 선생님 말씀, 2026-12-07)
        if (first || again) camp.select(CAMP.indexOf(d.c), d.l);
        // 처음부터 다시: 첫 시작과 똑같이 정문 인사 → 중앙 현관 → 계단으로(곧장 층으로 가 너무 빠르다는 선생님 말씀, 2026-12-08)
        if (again) { G.rechoose = false; G.at = null; }
        setTimeout(() => { if (!go.isConnected) return; charFit = null; location.hash = first || again ? '#/gate' : '#/floor/' + (G.floor || floorOf(G.stage)); }, first || again ? 1400 / World.SPD : 0);
      }
    };
  }
  function fieldProfile(f) {
    const v = Object.fromEntries(AXES.map(a => [a, 0]));
    const list = f ? fieldCourses(f) : [];
    list.forEach((c, i) => { v[axisOf((M.C[c] || {}).g)] += Math.max(1, 6 - i * 0.2); });
    const mx = Math.max(1, ...Object.values(v));
    return AXES.map(a => ({ k: a, v: f ? v[a] / mx : 0.15 }));
  }
  function myProfile() {
    const v = Object.fromEntries(AXES.map(a => [a, 0]));
    [...S.picks].forEach(k => { const c = k.slice(4); v[axisOf((M.C[c] || {}).g)] += Core.creditOf(M, k.slice(0, 3), c) || 3; });
    const mx = Math.max(...Object.values(v)); if (!mx) return null;
    return AXES.map(a => ({ k: a, v: v[a] / mx }));
  }
  function charInfo(c) {
    const majors = M.majors.filter(m => m.f === c), top = c ? fieldCourses(c).slice(0, 6) : [];
    const k0 = c => (M.offer[c] || [])[0];
    return `<h2>${ic((Sprites.CLASSES[c] || Sprites.CLASSES['']).ic, '#ffe08a')} ${esc(FIELD[c])} <small>${esc((Sprites.CLASSES[c] || {}).job)}</small></h2>
      <p>${esc(FIELD_DESC[c])}</p>
      <div class="c-radar"><canvas id="cRadar" width="64" height="64" aria-label="능력치 그림"></canvas>
        <ul class="axes">${AXES.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>
      <p class="note"><span class="lg1">■</span> 이 계열 학과들이 많이 권하는 교과 ${myProfile() ? '<span class="lg2">□</span> 지금 내가 익힌 스킬' : ''}</p>
      ${c ? `<h3>이 계열 학과 ${majors.length}개</h3><p class="note">${majors.slice(0, 8).map(m => esc(m.n)).join(' · ')}${majors.length > 8 ? ' …' : ''}</p>
      <h3>계열 추천 스킬</h3><div class="chips">${top.map(x => k0(x) ? `<button type="button" class="chip" data-course="${esc(x)}" data-sem="${k0(x).sem}">${esc(x)}</button>` : '').join('')}</div>` : ''}`;
  }

  /* ───── 정문: 교장선생님께 인사하고 들어가기 ───── */
  function vGate() {
    return `<section class="cut"><div class="cut-stage pxbox" id="cutStage"><button class="skip" type="button" id="cutSkip">건너뛰기 ▶▶</button></div>
      <div class="cut-dlg pxbox"><span class="who pxbox" id="cutWho">교장선생님</span><p id="cutSay" aria-live="polite"></p><div class="choices" id="cutCh"></div></div>
      </section>`;
  }
  let CUT = 0;
  async function runGate() {
    const gen = ++CUT, alive = () => gen === CUT && location.hash === '#/gate';
    const sc = World.Scene($('#cutStage'), World.gateBG);
    sc.fit(Math.min($('.cut').clientWidth - 16, 960), Math.max(180, innerHeight * 0.5));
    const me = sc.add({ kind: 'student', me: meSprite(), x: -18, y: 70, dir: 'side' });
    const pr = sc.add({ kind: 'principal', x: 92, y: 68, pose: 'idle' });
    const sayEl2 = $('#cutSay'), who = $('#cutWho'), ch = $('#cutCh');
    // 읽고 보는 틈·걷기·글자 나오기: 움직임 줄이기 설정이어도 줄이지 않는다(줄이면 순간이동처럼 보임, 2026-12-08)
    const pause = ms => new Promise(r => setTimeout(r, ms));
    const say = (w, t) => new Promise(res => {
      who.textContent = w; sayEl2.textContent = ''; let i = 0; const ln = [...t];
      const done = () => { clearInterval(iv); sayEl2.textContent = t; $('.cut-dlg').onclick = null; res(); };
      const iv = setInterval(() => { if (!alive()) { clearInterval(iv); return; } sayEl2.textContent += ln[i++] || ''; if (i >= ln.length) done(); }, 50);
      $('.cut-dlg').onclick = done;
    });
    const ask = opts => new Promise(res => { ch.innerHTML = opts.map((o, i) => `<button type="button" class="pxbtn ${i ? 'alt' : ''}" data-i="${i}">${esc(o)}</button>`).join(''); ch.onclick = e => { const b = e.target.closest('[data-i]'); if (b) { e.stopPropagation(); ch.innerHTML = ''; res(+b.dataset.i); } }; const f = ch.querySelector('button'); if (f) f.focus({ preventScroll: true }); });
    const back = !!(G.char && G.char.g), to = back ? floorOf(G.stage) : 2;   // 다시 온 학생: 짧은 인사 → 지난번 층으로
    const finish = () => { if (gen !== CUT) return; CUT++; G.char = Object.assign({}, G.char || { c: '', l: 0 }, { g: 1 }); if (!back) markDirty(); G.move = { from: 0 }; G.at = null; location.hash = '#/floor/' + to; };
    $('#cutSkip').onclick = finish;
    const nm = ME.me.이름, c = G.char ? G.char.c : '', job = (Sprites.CLASSES[c] || Sprites.CLASSES['']).job;
    await sc.walk(me, 56, 70, back ? 2000 : 2600, 'side'); if (!alive()) return;
    await pause(300); if (!alive()) return;
    pr.pose = 'wave';
    if (back) {
      await say('교장선생님', `${nm} 학생, 다시 왔네요! 반가워요.`); if (!alive()) return;
      me.dir = 'front'; me.pose = 'bow'; sfx('bow'); sc.sparkle(64, 70, 10); await pause(1000); if (!alive()) return;
      me.pose = 'idle'; pr.pose = 'idle';
      await say('교장선생님', `지난번에 하던 ${to}층 ${Core.semName(G.stage)} 교실부터 이어서 해요.`); if (!alive()) return;
    } else {
      await say('교장선생님', '어서 와요! 광주인성고등학교에 온 걸 환영해요.'); if (!alive()) return;
      await ask(['꾸벅, 인사하기']); if (!alive()) return;
      me.dir = 'front'; me.pose = 'bow'; sfx('bow'); sc.sparkle(64, 70, 12);
      await say(nm, '안녕하세요!'); await pause(1000); if (!alive()) return;
      me.pose = 'idle'; pr.pose = 'bow'; await pause(1100); if (!alive()) return; pr.pose = 'idle'; await pause(300); if (!alive()) return;
      await say('교장선생님', c ? `${nm} 학생은 ${FIELD[c]} ${jo(job, '으로', '로')} 시작하네요. 2층부터 한 층씩 올라가며 스킬을 익히고, 빈 칸을 다 채우면 5층 계단으로 옥상에 올라와요. 거기서 다시 봐요.` : `${nm} 학생은 아직 계열을 안 정했네요. 괜찮아요. 스킬을 익히다 보면 끌리는 쪽이 보일 거예요. 2층부터 한 층씩 올라가 봐요.`); if (!alive()) return;
    }
    await ask(['학교로 들어가기 ▶']); if (!alive()) return;
    pr.pose = 'wave'; me.dir = 'back';
    // 왼쪽 뾰족 아치(중앙 현관)로 들어가기
    await pause(400); if (!alive()) return;
    await sc.walk(me, 50, 52, 2000, 'back'); if (!alive()) return;
    let fade = setInterval(() => { me.alpha = Math.max(0, (me.alpha == null ? 1 : me.alpha) - 0.05 * World.SPD); }, 50);
    await sc.walk(me, 50, 40, 1000, 'back'); clearInterval(fade); sfx('door'); if (!alive()) return;
    await pause(400); if (!alive()) return;
    // 현관 안(로비) → 왼쪽 안쪽 계단으로
    sc.setBG(World.lobbyBG); pr.hidden = true; Object.assign(me, { x: 72, y: 74, alpha: 1, dir: 'back', pose: 'idle' });
    // 안내 글은 걸어가는 동안 나오고, 다 나온 뒤에도 1.5초는 읽을 틈을 두고 계단으로 사라진다
    let shown = 0; const said = say('안내', back ? `중앙 현관이에요. 안쪽 계단으로 ${to}층까지 올라가요.` : '중앙 현관이에요. 안쪽 계단으로 올라가면 2층, 1학년 교실이 나와요.').then(() => { shown = Date.now(); });
    await pause(800); if (!alive()) return;
    await sc.walk(me, 38, 38, 2800, 'back'); if (!alive()) return;
    await said; await pause(Math.max(0, shown + 1500 - Date.now())); if (!alive()) return;
    fade = setInterval(() => { me.alpha = Math.max(0, (me.alpha == null ? 1 : me.alpha) - 0.05 * World.SPD); }, 50);
    await sc.walk(me, 38, 30, 1000, 'back'); clearInterval(fade); sfx('step');
    await pause(300); if (!alive()) return;
    finish();
  }

  /* ───── 학교 지도(본관) ───── */
  function floorEmpty(g) { const cr = Core.credits(M, S); return Core.SEMS.filter(k => +k[0] === g && Core.isOpen(S, k)).reduce((a, k) => a + (cr.sems[k].empty || 0), 0); }
  // 옥상 문: 스킬 빈 칸을 다 채워야 열림(2026-12-08 선생님)
  const roofLock = () => Core.emptySlots(M, S);
  // 빈 칸 채우러: 가장 앞 학기의 덜 찬 교실(학기 순서대로 채우니 앞 학기부터)
  function firstGap() {
    const cr = Core.credits(M, S), k = Core.SEMS.find(q => Core.isOpen(S, q) && cr.sems[q].empty); if (!k) return null;
    const n = floorOf(k), R = floorRoles(n), room = Object.keys(R).find(x => R[x].kind === 'skill' && R[x].k === k && R[x].state !== 'done');
    return { k, n, room, label: room ? R[room].label : '교실' };
  }
  function openRoofLock(from) {
    const cr = Core.credits(M, S), gaps = Core.SEMS.filter(k => Core.isOpen(S, k) && cr.sems[k].empty), f = firstGap(), st = from === 5;
    sheet(`<h2>${ic(st ? 'route' : 'lock', '#24407a', 'x2')} ${st ? '가운데 계단 <small>5층</small>' : '옥상 문이 잠겨 있어요'}</h2>
      <p>${st ? '계단을 올라가 보니 옥상 문이 잠겨 있다… ' : ''}스킬 빈 칸을 모두 채워야 옥상 문이 열려요. 옥상에서 전직하고 제출서를 내요.</p>
      <div class="box warn">${ic('lock', '#7a4a00')} 남은 빈 칸 <b>${roofLock()}개</b> · ${gaps.map(k => `${esc(Core.semName(k))} ${cr.sems[k].empty}칸`).join(' · ')}</div>
      <div class="acts col">${f ? `<button class="pxbtn" type="button" data-fill>▶ 빈 칸 채우러 가기 · ${f.n}층 ${esc(f.label)}</button>` : ''}${st && (!f || f.n !== 4) ? '<button class="pxbtn plain" type="button" data-go="4">▼ 4층으로 내려가기</button>' : ''}<button class="pxbtn plain" type="button" data-no>${st ? '계단에서 내려와 머무르기' : '닫기'}</button></div>`);
    $('#sheetBody').onclick = e => {
      if (e.target.closest('[data-no]')) return closeSheet();
      if (e.target.closest('[data-fill]') && f) { closeSheet(); sfx('step'); G.stage = f.k; goRoom(f.n, f.room); return; }
      const b = e.target.closest('[data-go]'); if (b) { closeSheet(); sfx('step'); goFloor(+b.dataset.go, from); }
    };
  }
  function floorBadge(n) {
    if (n === 6) { const lk = roofLock(); if (lk) return `잠김 · 빈 칸 ${lk}`; const e = Core.ending(M, S); return `열린 길 ${e.open.length}갈래`; }
    if (n === 1) return '나가기';
    if (n === 5) return '';
    const g = n - 1, ks = Core.SEMS.filter(k => +k[0] === g);
    if (g === 1 || ks.every(k => !Core.isOpen(S, k))) return '<span class="ok">✔ 익힘</span>';
    const e = floorEmpty(g); return e ? `빈 칸 ${e}` : '<span class="ok">★ 완료</span>';
  }
  function vSchool() {
    const cur = G.floor || floorOf(G.stage);
    return `<div class="hint-row"></div>
      <div class="school">
        <section class="win bld-win"><h2>${ic('school', '#ffe08a')} 광주인성고 본관 <small>층을 누르면 계단으로 가요</small></h2><div class="bld" id="bld"></div></section>
        <section class="win dir"><h2>${ic('list-check', '#ffe08a')} 층별 안내</h2>
          <ol class="dirlist">${[6, 5, 4, 3, 2, 1].map(n => `<li><button type="button" class="dirbtn ${cur === n ? 'cur' : ''}" data-go="${n}"><span class="fl">${n === 6 ? '옥상' : n + '층'}</span><span class="ft">${FLOOR_T[n]}</span><span class="fs">${floorBadge(n)}</span></button></li>`).join('')}</ol>
          <p class="note">${cur === 6 ? '지금 옥상에 있어요.' : `지금 ${cur}층에 있어요.`} 위층에 먼저 가 봐도 되고, 언제든 내려올 수 있어요.</p></section>
      </div>`;
  }
  let BLD = null;
  function mountSchool() {
    const holder = $('#bld'); BLD = World.Building(holder);
    BLD.fit(holder.clientWidth, Math.max(240, innerHeight - 260));
    BLD.set({ me: meSprite() }); const cur = G.floor || floorOf(G.stage); BLD.place(cur === 6 ? 5 : cur); BLD.focus(0);
    [2, 3, 4].forEach(n => { const b = floorBadge(n); if (/완료|익힘/.test(b)) BLD.mark(n, '#f0b429'); else if (/빈 칸/.test(b)) BLD.mark(n, '#e0505a'); });
    BLD.cv.onclick = e => { const r = BLD.cv.getBoundingClientRect(), y = (e.clientY - r.top) / r.height * BLD.size.h; const n = y < 20 ? 6 : Math.max(1, Math.min(5, Math.floor((100 - y) / 16) + 1)); goFloor(n, cur); };
  }
  async function goFloor(to, from) {
    if (G.walking) return;
    if (to === 1) return confirmExit();
    from = from || G.floor || floorOf(G.stage);
    if (to === 6 && from !== 6 && roofLock()) return openRoofLock(from);   // 옥상 문: 빈 칸을 다 채워야 열림(2026-12-08 선생님)
    if (to === 6 && from !== 5 && from !== 6) { to = 5; G.hint = '__stair'; }   // 옥상은 5층 가운데 계단으로만(학교 지도에서 바로 못 감)
    if (BLD && BLD.cv.isConnected && $('#bld') && to !== from) { G.walking = true; try { BLD.focus(to); await BLD.climb(from === 6 ? 5 : from, to === 6 ? 5 : to); } finally { G.walking = false; } G.move = null; }
    else G.move = to !== from ? { from } : null;
    G.at = null; G.floor = to;
    location.hash = to === 6 ? '#/roof' : '#/floor/' + to;
  }
  function confirmExit() {
    sheet(`<h2>${ic('arrow-left', '#24407a')} 1층 · 중앙 현관</h2><p>학교 밖으로 나갈까요? 익힌 스킬은 저장하고 나가요. 다음에 들어오면 이어서 할 수 있어요.</p>
      <div class="acts"><button class="pxbtn" type="button" data-ok>나가기</button><button class="pxbtn plain" type="button" data-no>머무르기</button></div>`);
    $('#sheetBody').onclick = e => { if (e.target.closest('[data-no]')) return closeSheet(); if (e.target.closest('[data-ok]')) { closeSheet(); $('#logout').click(); } };
  }

  /* ───── 층(배치도) ───── */
  const HOME = { 1: '한별', 2: '가온누리', 3: '아람' };
  function floorRoles(n) {
    const R = {}, g = n - 1;
    R.__stair = { kind: 'stairs', label: '가운데 계단', sub: n === 5 ? (roofLock() ? '▲옥상(잠김) ▼4층' : '▲옥상 ▼4층') : `▲${n + 1}층 ▼${n - 1}층` };
    if (n === 2) {
      const by = new Map(), add = (key, c, k) => { if (!by.has(key)) by.set(key, []); if (!by.get(key).some(x => x.c === c)) by.get(key).push({ c, k }); };
      ['1-1', '1-2'].forEach(k => {
        const sc = Core.semCourses(M, S, k); [...sc.fixed, ...sc.chosen].forEach(c => add(axisOf((M.C[c] || {}).g), c, k));
        (M.st[k] ? M.st[k].blocks : []).forEach(b => b.items.forEach(c => add('1학년 선택', c, k)));
      });
      const ROOM = { 국어: '국어교실 2', 수학: '수학교실 2', 영어: '외국어교실 2', 사회: '1-1', 과학: '1-2', '예체능·교양': '1-3', '1학년 선택': '1-4' };
      let no = 0;
      [...AXES, '1학년 선택'].forEach(a => { if (!by.has(a)) return; R[ROOM[a]] = { kind: 'info', ax: a, list: by.get(a), no: ++no, label: ROOM[a].includes('교실') ? ROOM[a].replace(' 2', '') : `${ROOM[a]} 교실`, sub: a, badge: '✔', state: 'done' }; });
    }
    if (n === 3 || n === 4) {
      let no = 0;
      Core.SEMS.filter(k => +k[0] === g).forEach((k, si) => {
        const s = M.st[k]; if (!s) return;
        const rooms = (si === 0 ? [1, 2, 3, 4, 9] : [5, 6, 7, 8, 9]).map(x => `${g}-${x}`);
        if (!Core.isOpen(S, k)) { R[rooms[0]] = { kind: 'record', k, label: `${rooms[0]} 교실`, sub: `${s.name} · 들은 과목`, badge: '잠금', state: 'lock' }; return; }   // 변경 회차: 이미 들은 학기는 잠금(볼 수만 있음)
        if (!s.blocks.length) { R[rooms[0]] = { kind: 'record', k, label: `${rooms[0]} 교실`, sub: `${s.name} · 지정 과목`, badge: '지정', state: 'done' }; return; }
        s.blocks.forEach((b, bi) => {
          const room = rooms[bi]; if (!room || R[room]) return;
          const on = Core.picksOfBlock(S, b).length, full = on >= b.pick;
          const wt = !full && semWait(k);
          R[room] = { kind: 'skill', k, b: b.id, no: ++no, label: `${room} 교실`, sub: `${k[0]}-${k[2]} 블록 ${esc(b.id)}`, badge: full ? '★' : wt ? '잠김' : `${on}/${b.pick}`, state: full ? 'done' : wt ? 'wait' : on ? 'part' : 'new' };
        });
      });
      const js = Core.SEMS.filter(k => +k[0] === g && Core.isOpen(S, k)), jn = js.reduce((a, k) => a + jointOf(k).length, 0);
      if (js.length) R[`소강의실 ${n}`] = { kind: 'joint', sems: js, label: '공동 교육과정', sub: `소강의실 ${n}`, badge: jn ? `${jn}과목` : '' };
      R[n === 3 ? '진로교실' : '진학 상담실'] = { kind: 'link', href: '#/goal', label: n === 3 ? '진로교실' : '진학 상담실', sub: '전직 안내 · 노선도' };
    }
    if (n >= 2 && n <= 4) R[`${g}학년 홈베이스(${HOME[g]})`] = { kind: 'save', g, label: `${g}학년 홈베이스`, sub: '쉼터 · 학점 점검' };
    if (n === 5) {
      R['도서실'] = { kind: 'link', href: '#/credits', label: '도서실', sub: '모험 기록 · 학점표' };
      R['다목적교실'] = { kind: 'link', href: '#/goal', label: '다목적교실', sub: '전직 준비 · 노선도' };
    }
    return R;
  }
  function vFloor(n) {
    G.floor = n; G.roles = floorRoles(n);
    const g = n - 1, cr = Core.credits(M, S), ks = Core.SEMS.filter(k => +k[0] === g);
    const tip = n === 2 ? '1학년 과목은 학교가 정한 기본 스킬이라 이미 익혔어요. 교실을 눌러 교과 설명을 보세요.'
      : n === 5 ? `특별실 층이에요. 도서실에서 모험 기록(학점표)을 보고, 계단으로 옥상에 올라가 전직할 학과를 확인해요.${roofLock() ? ` 옥상 문은 스킬 빈 칸을 다 채워야 열려요(남은 빈 칸 ${roofLock()}개).` : ''}`
      : `번호가 붙은 교실이 스킬 수련장이에요. 교실마다 정해진 칸만큼 스킬을 익혀요. 학기 순서대로: 앞 학기 교실을 다 채우면 다음 학기 교실이 열려요. ${ks.filter(k => Core.isOpen(S, k)).length ? '' : '(이 층 학기는 이미 들은 기록이에요)'}`;
    const sums = ks.length && n <= 4 ? `<div class="fsum">${ks.map(k => { const c = cr.sems[k]; const j = jointOf(k).reduce((a, x) => a + (+x.cr || 0), 0); return `<span><b>${Core.semName(k)}</b> ${c.got}/${c.planned}학점 ${bar(c.got, c.planned)}${c.empty ? ` 빈 칸 ${c.empty}` : ''}${j ? ` · 공동 +${j}` : ''}</span>`; }).join('')}</div>` : '';
    return `<div class="fhead"><div class="bstrip pxbox" id="bstrip"></div>
        <div class="fhead-t"><h2>${n}층 <small>${esc(FLOOR_T[n])}</small></h2><p>${esc(tip)}</p>${sums}</div></div>
      <section class="win fwin"><h2>${ic('map-2', '#ffe08a')} ${n}층 배치도 <small>빛나는 곳을 눌러요</small></h2>
        <div class="fscroll">${World.floorHTML(n, G.roles)}</div>
        <p class="legend"><span><i class="lg lg-skill"></i>스킬 교실</span><span><i class="lg lg-info"></i>교과 설명·익힘</span><span><i class="lg lg-joint"></i>공동 교육과정</span><span><i class="lg lg-save"></i>쉼터</span><span><i class="lg lg-link"></i>안내</span><span><i class="lg lg-stairs"></i>계단</span></p>
        <p class="src">배치도: 2026학년도 교실 및 특별실 배치도(교육과정운영계획서)</p></section>`;
  }
  let FB = null;
  async function mountFloor(n) {
    const strip = $('#bstrip'), plan = $('.fplan');
    FB = World.Building(strip); const s = FB.fit(strip.clientWidth, 9999), H = strip.clientHeight;
    FB.cv.style.left = Math.max(0, Math.round((strip.clientWidth - FB.size.w * s) / 2)) + 'px';
    FB.set({ me: meSprite() });
    const pan = (k, ms) => { const r = FB.floorRect(k), y = Math.min(0, Math.max(H - FB.size.h * s, H / 2 - (r.y + r.h / 2) * s)); FB.cv.style.transition = ms ? `transform ${ms}ms linear` : ''; FB.cv.style.transform = `translateY(${Math.round(y)}px)`; };
    G.walker = World.Walker(plan, meSprite());
    const at = G.at && plan.querySelector(`[data-room="${CSS.escape(G.at)}"]`);
    if (at) G.walker.placeAt(at); else G.walker.home();
    const mv = G.move, hint = G.hint; G.move = null; G.hint = null;
    if (mv) {   // 움직임 줄이기여도 걸어 들어오고 계단으로 오른다(순간이동처럼 보인다는 선생님 말씀, 2026-12-08)
      const from = mv.from;
      if (from === 0) { FB.place(1, 30); pan(1, 0); FB.focus(0); G.walking = true; await FB.enterFrom(30, 1.5); if (n > 1) { pan(n, (800 * (n - 1) + 300) / World.SPD); await FB.climb(1, n, 800); } G.walking = false; }
      else { FB.place(from === 6 ? 5 : from); pan(from, 0); FB.focus(0); G.walking = true; pan(n, 520 * Math.abs(n - from) / World.SPD); await FB.climb(from === 6 ? 5 : from, n); G.walking = false; }
      if (!strip.isConnected) return;
      FB.focus(n); World.banner(`${n}층`, FLOOR_T[n]); sfx('levelup');
    } else { FB.place(n); pan(n, 0); FB.focus(n); }
    // 1학년 층에 처음 오면 안내
    if (mv && n === 2 && !G.char.seen2) { G.char.seen2 = 1; setTimeout(() => toast('교실을 눌러 교과 설명을 보고, 가운데 계단으로 3층에 올라가요', 4200), 900); }
    // 스킬북·노선도의 'N층으로 가기', 학교 지도의 옥상: 가야 할 교실(계단)을 반짝여 알려 줌. 걸어가는 건 학생이
    if (hint && plan.isConnected) {
      const el = plan.querySelector(`[data-room="${CSS.escape(hint)}"]`), r = G.roles && G.roles[hint];
      if (el) { el.classList.add('hint'); el.scrollIntoView({ block: 'center', inline: 'center' }); }   // 가운데로(아래 알림 글에 가리지 않게)
      toast(hint === '__stair' ? '가운데 계단을 눌러 옥상으로 올라가요' : `${r ? r.label : '교실'}을 눌러 스킬을 익혀요`, 4200);
    }
  }
  // 스킬이 있는 교실: { n: 층, room: 배치도 칸 이름, label: '2-3 교실' }
  function roomOf(k, bid) {
    const n = floorOf(k), R = floorRoles(n), key = Object.keys(R).find(x => R[x].kind === 'skill' && R[x].k === k && R[x].b === bid);
    return key ? { n, room: key, label: R[key].label } : null;
  }
  // 그 층으로(지금 층에서 계단으로 오르내리는 모습) → 교실을 반짝여 알려 줌
  function goRoom(n, room) {
    const from = G.floor >= 2 && G.floor <= 6 ? G.floor : 0;
    G.at = null; G.hint = room || null; G.move = from && from !== n ? { from } : null;
    const h = '#/floor/' + n; if (location.hash === h) route(); else location.hash = h;
  }
  async function handleRoom(btn) {
    const r = G.roles && G.roles[btn.dataset.room]; if (!r || G.walking) return;
    G.walking = true; sfx('step');
    try { await G.walker.walkTo(btn); } finally { G.walking = false; }
    G.at = btn.dataset.room;
    if (r.kind === 'skill') { G.stage = r.k; openBlock(r.k, r.b, r.label); }
    else if (r.kind === 'info') openSubject(r);
    else if (r.kind === 'joint') openJoint(r.sems, r.sub);
    else if (r.kind === 'save') openHome(r.g, r.label);
    else if (r.kind === 'stairs') openStairs(G.floor);
    else if (r.kind === 'record') openRecord(r.k, r.label);
    else if (r.href) { G.ret = { floor: G.floor, at: G.at, label: r.label }; location.hash = r.href; }
  }
  $('#view').addEventListener('click', e => {
    const room = e.target.closest('.fp-room.on'); if (room) { handleRoom(room); return; }
    const go = e.target.closest('[data-go]'); if (go && !go.closest('#sheet')) { goFloor(+go.dataset.go, G.floor); }
  });

  // 스킬 교실: 블록 하나
  function skillSlot(k, b, c, goal, fset) {
    const on = S.picks.has(`${k}|${c}`), cp = on ? { ok: true } : pickCheck(k, c), x = M.C[c] || {};
    let cls = on ? 'on' : '', why = '';
    if (!on && !cp.ok) {
      if (cp.why === 'pre') { cls = 'lock'; why = `${cp.need.map(esc).join('·')} 먼저`; }
      else if (cp.why === 'dup') { cls = 'lock'; why = `${Core.semName(cp.at)}에 ${S.picks.has(`${cp.at}|${c}`) ? '익힘' : '들음'}`; }
      else if (cp.why === 'full') cls = 'dim';
      else if (cp.why === 'order') { cls = 'lock'; why = `${Core.semName(cp.wait.k)} 먼저`; }
    }
    const tier = /진로/.test(x.t) ? '★★' : /융합/.test(x.t) ? '◆' : '★';
    return `<button type="button" class="sk ${cls} ax-${AXES.indexOf(axisOf(x.g))}" data-course="${esc(c)}" data-sem="${k}" aria-pressed="${on}">
      <span class="fr">${ic(x.ic || 'book', on ? '#1a1230' : '#fdf8ea', 'x2')}${cls === 'lock' ? `<i class="lk">${ic('lock', '#fdf8ea', 'sm')}</i>` : ''}${on ? '<i class="ck">✔</i>' : ''}</span>
      <span class="nm">${esc(c)}</span><small>${why || `${esc(x.g)} · ${tier} ${esc(x.t)}`}</small><span class="skcr">${Core.creditOf(M, k, c)}학점</span>
      ${goal ? '<i class="tg goal">목표</i>' : fset.has(c) ? '<i class="tg fld">계열</i>' : ''}</button>`;
  }
  // ret: 스킬 설명에서 돌아올 때 { y: 보던 스크롤 자리, c: 방금 본 스킬 } → 목록 맨 위로 튀지 않고 그 자리 그대로
  function openBlock(k, bid, roomLabel, ret) {
    const s = M.st[k], b = s && s.blocks.find(x => x.id === bid); if (!b) return;
    const on = Core.picksOfBlock(S, b), tgt = G.target && M.byId[G.target], tf = tgt ? Core.fit(M, S, tgt, G.ri) : null;
    const goalSet = new Set(tf ? tf.core.concat(tf.rec).map(x => x.c).concat(tf.nof.flatMap(gg => gg.from)) : []);
    const fset = new Set(G.char && G.char.c ? fieldCourses(G.char.c) : []);
    G.back = { k, bid, roomLabel };
    const w = semWait(k);
    sheet(`<h2>${ic('sword', '#24407a', 'x2')} ${esc(roomLabel || '')} <small>${esc(s.name)} 블록 ${esc(b.id)}</small></h2>
      ${w ? `<div class="box warn">${ic('lock', '#5c2a0c')} 아직 잠긴 교실이에요. ${waitMsg(w)} 스킬 설명은 지금도 볼 수 있어요.</div>` : ''}
      <p class="rule">${b.items.length}개 스킬 중 <b>${b.pick}개</b> 익히기 <span class="slots dk" aria-label="${on.length}/${b.pick}칸">${Array.from({ length: b.pick }, (_, j) => `<i class="${j < on.length ? 'f' : ''}"></i>`).join('')}</span></p>
      ${creditBar(Core.credits(M, S), ret && ret.prev)}
      <div class="skills">${b.items.map(c => skillSlot(k, b, c, goalSet.has(c), fset)).join('')}</div>
      <p class="note">스킬을 누르면 설명 두루마리가 펼쳐져요. ★ 일반 · ★★ 진로 · ◆ 융합 선택${fset.size ? ' · ‘계열’ = 내 계열 학과들이 권하는 스킬' : ''}${tgt ? ' · ‘목표’ = 목표 학과에 필요한 스킬' : ''}</p>`, () => { G.back = null; }, 'wide');
    const body = $('#sheetBody');
    if (ret) {
      body.scrollTop = ret.y || 0;
      const el = ret.c && body.querySelector(`.sk[data-course="${CSS.escape(ret.c)}"]`);
      if (el) {
        const r = el.getBoundingClientRect(), v = body.getBoundingClientRect();
        if (r.top < v.top || r.bottom > v.bottom) body.scrollTop += r.top < v.top ? r.top - v.top - 12 : r.bottom - v.bottom + 12;
        setTimeout(() => { if (el.isConnected) el.focus({ preventScroll: true }); }, 40);
      }
    }
    body.onclick = e => { const t = e.target.closest('.sk'); if (t) { if (G.back) G.back.y = body.scrollTop; openCourse(k, t.dataset.course, true); } };
  }
  function openRecord(k, label) {
    const sc = Core.semCourses(M, S, k);
    sheet(`<h2>${ic('lock', '#24407a', 'x2')} ${esc(label)} <small>${esc(Core.semName(k))}</small></h2>
      <p>${sc.record ? '실제로 들은 과목이라 바꿀 수 없어요.' : '이 학기는 학교 지정 과목만 들어요.'}</p>
      <div class="fixedrow light">${[...sc.fixed, ...sc.chosen].map(c => fxChip(k, c)).join('')}</div>`);
    $('#sheetBody').onclick = e => { const t = e.target.closest('.fx'); if (t) openCourse(t.dataset.sem, t.dataset.course); };
  }
  // 2층: 교과 설명(1학년 기본 스킬)
  function openSubject(r) {
    const sel = r.ax === '1학년 선택';
    sheet(`<h2>${ic('book', '#24407a', 'x2')} ${esc(r.label)} <small>${esc(r.ax)}${sel ? '' : ' 교과'}</small></h2>
      <p>${esc(sel ? '1학년 때 고르는 교양·예술 선택이에요. 무엇을 골랐든 학점은 들은 것으로 셈해요.' : AX_DESC[r.ax] || '')}</p>
      <h3>1학년 기본 스킬(학교 지정, 자동으로 익힘)</h3>
      <div class="fixedrow light">${r.list.map(x => fxChip(x.k, x.c)).join('')}</div>
      <p class="note">과목을 누르면 설명 두루마리를 볼 수 있어요. 2학년부터는 3층에서 스킬을 직접 골라요.</p>`);
    $('#sheetBody').onclick = e => { const t = e.target.closest('.fx'); if (t) openCourse(t.dataset.sem, t.dataset.course); };
  }
  // 홈베이스: 쉼터(학점 점검 · 저장 · 처음으로)
  function openHome(g, label) {
    const cr = Core.credits(M, S), ks = Core.SEMS.filter(k => +k[0] === g), j = ks.reduce((a, k) => a + jointOf(k).reduce((b, x) => b + (+x.cr || 0), 0), 0);
    sheet(`<h2>${ic('device-floppy', '#24407a', 'x2')} ${esc(label)} <small>쉼터</small></h2>
      <p>잠깐 쉬어 가요. 여기까지 익힌 스킬을 점검해요.</p>
      <table class="ctable light"><tbody>${ks.map(k => { const c = cr.sems[k]; return `<tr><td>${c.name}</td><td class="n">${c.got} / ${c.planned}</td><td>${bar(c.got, c.planned)}</td><td>${c.empty ? `빈 칸 ${c.empty}` : '✔'}</td></tr>`; }).join('')}
        ${j ? `<tr><td>공동 교육과정</td><td class="n">+${j}</td><td></td><td></td></tr>` : ''}
        <tr class="sum"><td>3년 합계</td><td class="n">${cr.total.got} / ${cr.total.planned}</td><td>${bar(cr.total.got, cr.total.planned)}</td><td></td></tr></tbody></table>
      ${basicBox(cr)}
      <div class="acts"><button class="pxbtn" type="button" data-save>지금 저장하기</button><a class="pxbtn plain" href="#/credits">모험 기록 전체</a><button class="pxbtn plain" type="button" data-act="restart">처음으로 ↺</button></div>
      <p class="note" id="homeSave">${esc($('#saveState').textContent)}</p>`);
    $('#sheetBody').onclick = async e => {
      if (e.target.closest('[data-save]')) { G.dirty = true; await saveNow(); $('#homeSave').textContent = $('#saveState').textContent; sfx('levelup'); return; }
      if (e.target.closest('[data-act="restart"]')) { closeSheet(); confirmRestart(); return; }
      if (e.target.closest('a')) closeSheet();
    };
  }
  // 계단: 오르기·내리기
  function openStairs(n) {
    if (n === 5 && roofLock()) return openRoofLock(5);
    const up = n === 5 ? { to: 6, t: '옥상으로 올라가기 · 전직' } : { to: n + 1, t: `${n + 1}층으로 올라가기 · ${FLOOR_T[n + 1]}` };
    const down = n === 2 ? { to: 1, t: '1층으로 내려가기 · 학교 밖으로' } : { to: n - 1, t: `${n - 1}층으로 내려가기` };
    const empty = n >= 3 && n <= 4 ? floorEmpty(n - 1) : 0;
    sheet(`<h2>${ic('route', '#24407a', 'x2')} 가운데 계단 <small>${n}층</small></h2>
      <p>계단 앞에서 잠시 숨을 고른다… 어디로 갈까?</p>
      ${empty ? `<div class="box warn">이 층에 빈 칸이 ${empty}개 남았어요. 올라갔다가 언제든 다시 내려와도 돼요.</div>` : ''}
      <div class="acts col"><button class="pxbtn" type="button" data-go="${up.to}">▲ ${esc(up.t)}</button><button class="pxbtn plain" type="button" data-go="${down.to}">▼ ${esc(down.t)}</button><button class="pxbtn plain" type="button" data-no>계단에서 내려와 머무르기</button></div>`);
    $('#sheetBody').onclick = e => { if (e.target.closest('[data-no]')) return closeSheet(); const b = e.target.closest('[data-go]'); if (b) { closeSheet(); sfx('step'); goFloor(+b.dataset.go, n); } };
  }
  // 공동 교육과정: 과목·학점 직접 적기(교육청 편성표를 올리면 고르게 바꿀 예정)
  function openJoint(sems, where) {
    const row = (k, x, i) => `<div class="jrow" data-k="${k}"><input class="txt" type="text" maxlength="30" placeholder="과목 이름" value="${esc(x.n || '')}" aria-label="${Core.semName(k)} 공동 교육과정 과목 ${i + 1}">
      <select class="txt" aria-label="학점">${[1, 2, 3, 4, 5, 6].map(v => `<option ${+x.cr === v || (!x.cr && v === 3) ? 'selected' : ''}>${v}</option>`).join('')}</select><span>학점</span>
      <button class="pxbtn plain sm" type="button" data-del aria-label="지우기">✕</button></div>`;
    const body = () => sems.map(k => `<div class="jsem" data-k="${k}"><h3>${Core.semName(k)}</h3>${jointOf(k).map((x, i) => row(k, x, i)).join('') || '<p class="note jnone">아직 없어요.</p>'}
      <button class="pxbtn plain sm" type="button" data-add="${k}">+ 과목 추가</button></div>`).join('');
    sheet(`<h2>${ic('users', '#24407a', 'x2')} 공동 교육과정 <small>${esc(where || '')}</small></h2>
      <p>우리 학교에 없는 과목을 다른 학교나 온라인에서 함께 듣는 수업이에요. 다 들으면 <b>이수 학점으로 인정</b>되고 학교생활기록부에도 기록돼요.</p>
      <p class="note">교육청 공동 교육과정 편성표가 오면 여기서 과목을 고를 수 있게 바뀔 거예요. 지금은 듣고 싶은 과목과 학점을 직접 적어 두세요. 실제 수강 신청은 담임 선생님 안내를 따라요.</p>
      <div id="jbody">${body()}</div>
      <div class="acts"><button class="pxbtn" type="button" data-ok>적어 두기</button><button class="pxbtn plain" type="button" data-no>닫기</button></div>`);
    const read = () => { const o = Object.assign({}, G.joint || {}); sems.forEach(k => { o[k] = [...document.querySelectorAll(`.jsem[data-k="${k}"] .jrow`)].map(r => ({ n: r.querySelector('input').value.trim().slice(0, 30), cr: +r.querySelector('select').value || 0 })).filter(x => x.n); if (!o[k].length) delete o[k]; }); return o; };
    $('#sheetBody').onclick = e => {
      const add = e.target.closest('[data-add]');
      if (add) { const k = add.dataset.add, box = add.parentElement, n = box.querySelectorAll('.jrow').length; if (n >= 3) { toast('한 학기에 세 과목까지 적을 수 있어요'); return; } const nn = box.querySelector('.jnone'); if (nn) nn.remove(); add.insertAdjacentHTML('beforebegin', row(k, {}, n)); add.previousElementSibling.querySelector('input').focus(); return; }
      const del = e.target.closest('[data-del]'); if (del) { del.closest('.jrow').remove(); return; }
      if (e.target.closest('[data-no]')) return closeSheet();
      if (e.target.closest('[data-ok]')) { G.joint = Core.cleanJoint(read()); markDirty(); closeSheet(); const t = sems.reduce((a, k) => a + jointOf(k).reduce((b, x) => b + x.cr, 0), 0); toast(t ? `공동 교육과정 ${t}학점을 적어 두었어요` : '공동 교육과정을 비웠어요'); sfx('select'); route(true); }
    };
  }

  /* ───── 옥상: 전직 ───── */
  function jobCard(m, miss, need) {
    const isJob = !!(G.char && G.char.j === m.id);
    return `<button type="button" class="job ${G.target === m.id ? 'me' : ''} ${isJob ? 'jc' : ''} ${miss ? 'near' : ''}" data-major="${esc(m.id)}">${ic(m.ic, '#1a1230', 'x2')}<b>${esc(m.n)}</b><small>${miss ? `+ ${need.map(esc).join(', ')}` : isJob ? '♛ 전직함' : G.target === m.id ? '★ 전직 목표' : esc(FIELD[m.f] || m.f)}</small></button>`;
  }
  function vRoof() {
    G.floor = 6;
    const e = Core.ending(M, S), my = G.char && G.char.c, jm = jobOf(), jf = jm && Core.best(M, S, jm, null, 'miss');
    const groups = e.fields.slice().sort((a, b) => (b.f === my) - (a.f === my));
    const now = jm ? `<div class="jc-now">${ic(jm.ic, '#ffe08a', 'x2')}<span>지금 전직: <b>${esc(jobTitle(jm))}</b>${jf && jf.tot && jf.missing ? `<small>지금 스킬로는 ${esc(jm.n)}에 스킬 ${jf.missing}개가 모자라요. 스킬을 다시 익히거나 다른 학과로 다시 전직할 수 있어요.</small>` : '<small>다른 학과가 끌리면 언제든 다시 전직할 수 있어요.</small>'}</span></div>` : '';
    return `<section class="roof"><div class="roof-stage pxbox" id="roofStage"></div>
      <div class="cut-dlg pxbox roof-dlg" id="roofDlg" role="button" tabindex="0" aria-label="다음 말 보기"><span class="who pxbox" id="roofWho">교장선생님</span><p id="roofSay" aria-live="polite"></p><i class="nx" id="roofNx" hidden>▼</i></div>
      ${jm ? `<div class="acts roof-go" id="roofGo" hidden><a class="pxbtn" href="#/ending">${ic('clipboard-check', '#1a1230')} 제출서 확인하기 ▶</a></div>` : ''}
      <section class="win jobs-win"><h2>${ic('trophy', '#ffe08a')} 전직할 수 있는 학과 <small class="roof-n">${e.open.length ? `열린 길 ${e.open.length}갈래!` : '아직 열린 길이 없어요'}</small></h2>
        ${now}<p class="note">같은 스킬로 여러 학과에 갈 수 있어요. 하나로 정해진 게 아니에요. 학과를 누르면 두루마리가 펼쳐지고, 열린 학과는 <b>'이 학과로 전직하기'</b>로 전직할 수 있어요.</p>
        ${groups.map(gr => `<div class="jgrp"><span class="tag f-${esc(gr.f)}">${esc(FIELD[gr.f] || gr.f)}${gr.f === my ? ' ★ 내 계열' : ''}</span><div class="jobs">${gr.list.map(x => jobCard(x.m)).join('')}</div></div>`).join('') || '<p>스킬을 더 익히면 열리는 학과가 나타나요.</p>'}
        <h3>한두 스킬만 더 익히면 열리는 길</h3><div class="jobs">${e.near.slice(0, 10).map(x => jobCard(x.m, x.f.missing, x.need)).join('') || '<p class="note">없음</p>'}</div>
        <div class="acts"><a class="pxbtn" href="#/ending">${ic('clipboard-check', '#1a1230')} 제출서 확인하기 ▶</a><button class="pxbtn plain" type="button" data-go="5">▼ 5층으로 내려가기</button></div>
        <p class="src">권장과목은 지원 자격이 아니라 평가 참고예요. 어느 길로 갈지는 내가 정해요.<br>${SRCBTN()}</p></section></section>`;
  }
  function mountRoof() {
    const st = $('#roofStage'), sc = World.Scene(st, World.roofBG);
    sc.fit(Math.min($('.roof').clientWidth - 16, 960), Math.max(200, innerHeight * 0.45));
    const e = Core.ending(M, S), mv = G.move; G.move = null;
    const me = sc.add({ kind: 'student', me: meSprite(), x: mv ? 8 : 72, y: 62, dir: 'side' });
    const pr = sc.add({ kind: 'principal', x: 26, y: 60, pose: 'idle' });
    const hat = sc.add({ kind: 'hat', mini: true, x: 42, y: 45, face: 'idle' });   // 작은 모자가 교장선생님 어깨 옆에 둥둥
    const cheer = async () => { me.dir = 'front'; me.pose = e.open.length ? 'cheer' : 'idle'; if (e.open.length) { sc.sparkle(80, 66, 30); sfx('levelup'); World.banner(`열린 길 ${e.open.length}갈래!`, '옥상 · 전직의 장소'); } };
    const nm = ME.me.이름, n = e.open.length, my = G.char && G.char.c, myOpen = my && e.fields.some(x => x.f === my);
    const jm = jobOf(), jf = jm && Core.best(M, S, jm, null, 'miss'), jShort = jf && jf.tot && jf.missing;
    // 전직한 뒤: 제출서 이야기가 나올 때 대화창 바로 밑에 '제출서 확인하기'가 나타남(맨 아래까지 내려가야 해서 멀다는 선생님 말씀, 2026-12-08)
    const showGo = () => { const g = $('#roofGo'); if (g && g.hidden) { g.hidden = false; g.classList.add('pop'); } };
    let just = null;
    if (jm && G.jcJust === jm.id) {   // 막 전직하고 돌아옴: 망토 단 모습으로 만세
      G.jcJust = null;
      me.dir = 'front'; me.pose = 'cheer'; sc.sparkle(80, 66, 30);
      just = [
        ['교장선생님', `축하해요! 이제 ${nm} 학생은 ${jo(jobTitle(jm), '이에요', '예요')}.`, () => { pr.pose = 'wave'; hat.face = 'announce'; }],
        ['길잡이 모자', '오, 망토 잘 어울리는데? 진로는 나중에 바뀌어도 괜찮아. 다른 학과가 끌리면 옥상에서 그 학과 카드를 눌러 언제든 다시 전직하면 돼.', () => { pr.pose = 'idle'; hat.face = 'happy'; me.pose = 'idle'; }],
        ['교장선생님', `다 됐으면 아래 '제출서 확인하기'를 눌러 담임 선생님께 낼 제출서를 확인해요.`, () => { pr.pose = 'wave'; hat.face = 'idle'; showGo(); }],
      ];
    }
    const talk = [
      ['교장선생님', `${nm} 학생, 옥상까지 왔네요! 여기서 학과를 골라 전직할 수 있어요.`, () => { pr.pose = 'wave'; }],
      ['길잡이 모자', n ? `오, 네 스킬로 갈 수 있는 학과가 ${n > 1 ? `${n}개나 돼!` : '하나 있어!'}${myOpen ? ` ${FIELD[my]} 학과를 맨 앞에 뒀어.` : ''} 아래 학과 카드를 눌러서 하나씩 살펴봐.`
        : `아직 갈 수 있는 학과가 안 보여. 그래도 괜찮아. 위쪽 '전직 안내'에서 가고 싶은 학과를 고르면 필요한 스킬이 다 나와. 그걸 보고 교실에 가서 스킬을 바꿔 보자.`, () => { pr.pose = 'idle'; hat.face = n ? 'announce' : 'think'; }],
      jm ? ['교장선생님', `지금 ${nm} 학생은 ${jo(jobTitle(jm), '이에요', '예요')}.${jShort ? ` 그런데 지금 스킬로는 ${jm.n}에 필요한 스킬이 ${jf.missing}개 모자라요.` : ''} 다른 학과가 끌리면 그 학과 카드를 눌러 다시 전직해도 돼요.`, () => { hat.face = jShort ? 'think' : 'idle'; pr.pose = 'wave'; }]
        : ['교장선생님', `어느 학과로 갈지는 ${nm} 학생이 정해요. 마음에 드는 학과 카드를 누르고 '이 학과로 전직하기'를 눌러 봐요.`, () => { hat.face = 'idle'; pr.pose = 'wave'; }],
      ['길잡이 모자', `다 봤으면 '제출서 확인하기'를 눌러. 담임 선생님께 낼 제출서를 같이 확인하자.`, () => { pr.pose = 'idle'; hat.face = 'happy'; if (jm) showGo(); }],
    ];
    if (just) roofTalk(sc, [me, pr, hat], just);
    else (mv ? sc.walk(me, 72, 62, 1300, 'side') : Promise.resolve()).then(cheer).then(() => roofTalk(sc, [me, pr, hat], talk));
    // 학과 카드가 캐릭터에서 날아 나옴
    const r0 = st.getBoundingClientRect(), ox = r0.left + r0.width / 2, oy = r0.top + r0.height * 0.7;
    document.querySelectorAll('.roof .job').forEach((j, i) => { const r = j.getBoundingClientRect(); j.style.setProperty('--fx', Math.round(ox - r.left - r.width / 2) + 'px'); j.style.setProperty('--fy', Math.round(oy - r.top - r.height / 2) + 'px'); j.style.animationDelay = (RM ? 0 : 300 + i * 70) + 'ms'; j.classList.add('fly'); });
  }

  // 옥상 대화: 한 글자씩 → 누르면 바로 다 보이고, 한 번 더 누르거나 잠시 뒤 다음 말
  let ROOF = 0;
  async function roofTalk(sc, actors, lines) {
    const gen = ++ROOF, box = $('#roofDlg'), who = $('#roofWho'), say = $('#roofSay'), nx = $('#roofNx');
    const alive = () => gen === ROOF && box && box.isConnected;
    const byWho = { '교장선생님': actors[1], '길잡이 모자': actors[2] };
    // 작은 휴대폰(360×640)·휴대폰 가로(844×390)에서는 대화창 아래가(가로는 대화창 전체가) 화면 밖 → 말이 다 나오면 대화창 끝까지 보이게 내림.
    // 카드를 보려고 대화창보다 아래로 내려간 뒤(대화창 위가 화면 위로 나감)에는 건드리지 않는다
    // 대화창 밑에 '제출서 확인하기'가 나타났으면 그 단추 끝까지
    const peek = () => { const r = box.getBoundingClientRect(), g = $('#roofGo'), b = g && !g.hidden ? g.getBoundingClientRect().bottom : r.bottom; if (r.top >= 0 && b > innerHeight) scrollBy({ top: Math.min(r.top, b - innerHeight + 8), behavior: RM ? 'auto' : 'smooth' }); };
    for (const [w, t, act] of lines) {
      if (!alive()) return;
      if (act) act();
      actors.forEach(a => { a.say = false; }); if (byWho[w] && byWho[w].kind === 'principal') byWho[w].say = true;
      who.textContent = w; say.textContent = ''; nx.hidden = true;
      await new Promise(res => {
        const ln = [...t]; let i = 0, done = false, to = 0;
        const next = () => { clearTimeout(to); box.onclick = box.onkeydown = null; res(); };
        const fin = () => { if (done) return; done = true; clearInterval(iv); say.textContent = t; nx.hidden = false; peek(); box.onclick = next; box.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); next(); } }; to = setTimeout(next, 2600 + ln.length * 30); };
        const iv = setInterval(() => { if (!alive()) { clearInterval(iv); clearTimeout(to); return; } say.textContent += ln[i++] || ''; if (i >= ln.length) fin(); }, 32);
        box.onclick = fin; box.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); fin(); } };
      });
    }
    if (alive()) { actors.forEach(a => { a.say = false; }); nx.hidden = true; box.onclick = box.onkeydown = null; }
  }

  /* ───── 화면을 그린 뒤 붙일 것 ───── */
  function mount(tab, arg) {
    hud();
    document.body.classList.toggle('cine', tab === 'gate' || (tab === 'char' && arg === 'new'));
    if (tab === 'char') mountChar();
    else if (tab === 'gate') runGate();
    else if (tab === 'floor') mountFloor(G.floor);
    else if (tab === 'roof') mountRoof();
    else if (tab === 'ending') mountSubmit();
    else if (!tab || tab === 'map') mountSchool();
  }

  // 화면을 다시 그린 뒤 할 일
  new MutationObserver(() => { if (!$('#game').hidden) mountHint(); }).observe($('#view'), { childList: true });

  /* ───────── 시작 ───────── */
  Pixel.favicon(); World.scrollArt();
  ['#crest', '#crest2', '#crest3'].forEach(s => Pixel.drawCrest($(s)));
  Pixel.autoCrisp();
  Pixel.crisp(document.body);
  App.loadBoot = loadBoot; App.route = route; App.begin = begin;
  App.getBoot = () => BOOT;
  // staff.js까지 다 읽은 뒤 시작
  addEventListener('DOMContentLoaded', () => {
    if ((location.hash || '').startsWith('#/staff')) route();
    else { location.hash = '#/'; begin(g => loginFlow(g)); }
  });
})();
