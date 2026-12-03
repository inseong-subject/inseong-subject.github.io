/* 학생 화면: 로그인(모자) → 월드맵 → 장비창(학기 스테이지) → 학과·노선도 → 학점표 → 엔딩·제출
 * 계산은 core.js, 그림은 pixel.js, 서버는 api.js. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = (n, col, cls) => Pixel.iconHTML(n, col, cls);
  const RM = Pixel.RM;
  const ICON_EXTRA = ['lock', 'check', 'flag', 'route', 'trophy', 'star', 'alert-triangle', 'info-circle', 'map-2', 'sword', 'school', 'book', 'target', 'device-floppy', 'arrow-right', 'arrow-left', 'list-check', 'users', 'printer', 'upload', 'settings', 'key', 'history', 'circle-check', 'id-badge-2'];
  const batchim = w => { const c = String(w).trim().slice(-1).charCodeAt(0); if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 !== 0; return /[136780LMNR]$/i.test(String(w)); };
  const jo = (w, a, b) => w + (batchim(w) ? a : b);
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
  function sheet(html, onClose) {
    $('#sheetBody').innerHTML = html; $('#sheet').hidden = false; sheetBack = document.activeElement; App.onSheetClose = onClose || null;
    setTimeout(() => { const f = $('#sheetBody').querySelector('button,a,input,select'); (f || $('#sheetClose')).focus({ preventScroll: true }); }, 30);
  }
  function closeSheet() { if ($('#sheet').hidden) return; $('#sheet').hidden = true; const f = App.onSheetClose; App.onSheetClose = null; if (f) f(); if (sheetBack && sheetBack.focus) sheetBack.focus({ preventScroll: true }); }
  $('#sheetClose').onclick = closeSheet;
  $('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

  /* ───────── 상태 ───────── */
  let BOOT = null, M = null, S = null, ME = null;
  const G = { target: null, ri: 0, stage: '2-1', readonly: false, saving: false, dirty: false, savedAt: '', goalSel: null, goalRi: null, field: '전체', q: '' };
  App.state = () => ({ M, S, ME, G, BOOT });

  /* ───────── 모자 화면(로그인·엔딩) ───────── */
  const scene = Pixel.Scene($('#scene'));
  const sayEl = $('#say'), moreEl = $('#more'), whoEl = $('#who'), formEl = $('#form'), inEl = $('#inp'), labEl = $('#flabel'), choicesEl = $('#choices');
  const ABORT = Symbol('abort');
  let GEN = 0, waiter = null, formWaiter = null, choiceWaiter = null, skip = false, typeTO = 0;
  const setMode = m => scene.setMode(m);
  const wait = (ms, g) => new Promise((res, rej) => setTimeout(() => g === GEN ? res() : rej(ABORT), RM ? Math.min(ms, 400) : ms));
  function type(text, g) {
    return new Promise((res, rej) => {
      clearTimeout(typeTO); const cs = [...text]; let i = 0;
      sayEl.textContent = ''; moreEl.hidden = true; scene.typing = true; skip = false;
      const step = () => {
        if (g !== GEN) { scene.typing = false; rej(ABORT); return; }
        if (skip || RM) { sayEl.textContent = text; i = cs.length; } else sayEl.textContent += cs[i++];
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
      choose([ME && M && S ? '월드맵으로' : '처음으로 ↺'], g).then(() => { if (ME && M && S) enterGame('#/map'); else { ME = null; begin(g2 => loginFlow(g2, { fast: true })); } }).catch(() => {});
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
    showScreen('hat'); $('#banner').hidden = true; $('#result').hidden = true; scene.clear();
    $('#hatFoot').innerHTML = `<span>${API.DEMO ? '체험 모드 — 학번 <b>10101</b> · 코드 <b>123456</b> (2학년 2학기 변경 체험: <b>20101</b>)' : '학번과 쪽지의 비밀 코드로 들어와요'}</span><button class="link" type="button" id="toStaff">선생님이신가요? 교사 코드로 들어가기</button>`;
    $('#toStaff').onclick = () => { location.hash = '#/staff'; };
    setMode('sleep');
    if (!BOOT) {
      whoEl.hidden = true; sayEl.textContent = '( 자료를 불러오는 중… )';
      try { await loadBoot(); } catch (e) { sayEl.textContent = '자료를 불러오지 못했어요. 인터넷 연결을 확인해 주세요. (' + e.message + ')'; await choose(['다시 시도 ↺'], g); return begin(g2 => loginFlow(g2, { fast })); }
    }
    if (!fast) {
      whoEl.hidden = true;
      sayEl.textContent = '( 운동장 책 더미 위에서 늙은 모자가 드르렁 코를 골고 있다… )';
      await choose(['▶ 모자 깨우기'], g);
    }
    whoEl.hidden = false;
    setMode('wake'); await wait(650, g); setMode('idle');
    if (!fast) {
      await line('으음… 누가 내 낮잠을 깨우는 게냐? 흥.', { g });
      await line('…신입 모험가로군. 나는 이 학교에서 수십 년째 진로 고민을 들어 온 길잡이 모자다.', { g });
    }
    await line('어디, 네가 어떤 학과로 갈 수 있을지 한번 봐 보자꾸나. 먼저 학번부터 대 보거라.', { g, wait: false });
    let id;
    for (;;) {
      id = await ask('학번 5자리', { max: 5, ph: '10101' }, g);
      if (/^[123]\d{4}$/.test(id) && +id.slice(1, 3) >= 1 && +id.slice(3) >= 1) break;
      await line('어허, 학번은 1·2·3으로 시작하는 다섯 자리 숫자다. 다시!', { g, mode: 'puzzled', wait: false });
    }
    const gr = +id[0], cl = +id.slice(1, 3), no = +id.slice(3);
    await line(`흠… ${gr}학년 ${cl}반 ${no}번이라…`, { g, mode: 'think', wait: false });
    await wait(700, g);
    await line('좋다. 담임 선생님께 받은 쪽지의 비밀 코드 여섯 자리를 속삭여 보거라.', { g, mode: 'idle', wait: false });
    let r;
    for (;;) {
      const code = await ask('비밀 코드 6자리', { max: 6, secret: true, ph: '••••••' }, g);
      setMode('think'); sayEl.textContent = '( 모자가 코드를 곰곰이 살핀다… )';
      try { [r] = await Promise.all([API.login(id, code), wait(900, g)]); break; }
      catch (e) {
        if (e === ABORT) throw e;
        if (e.code === 'nouser') { await line('그런 학번은 명렬표에 없구나. 학번을 다시 확인해 보거라.', { g, mode: 'puzzled', wait: false }); await choose(['학번 다시 넣기'], g); return begin(g2 => loginFlow(g2, { fast: true })); }
        if (e.code === 'locked') { await line(`오늘은 여기까지다. 너무 많이 틀렸어. ${e.minutes || 10}분 뒤에 다시 오거나 담임 선생님께 여쭤보거라.`, { g, mode: 'puzzled', wait: false }); await choose(['처음으로'], g); return begin(g2 => loginFlow(g2, { fast: true })); }
        if (e.code === 'badcode') { await line(`틀렸다! 쪽지를 다시 확인해 보거라.${e.left != null ? ` (남은 기회 ${e.left}번)` : ''}`, { g, mode: 'puzzled', wait: false }); continue; }
        await line('흠, 연결이 잘 안 되는구나. 잠시 뒤에 다시 해 보거라. (' + e.message + ')', { g, mode: 'puzzled', wait: false });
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
    await line(`…맞았군. 들어오너라, ${r.me.이름}.`, { g });
    if (!r.open) {
      await line(`지금은 과목을 고르는 기간이 아니다${r.settings && r.settings.마감 ? `(마감 ${fmtTime(r.settings.마감)})` : ''}. 둘러보기만 할 수 있지. 낸 결과는 엔딩에서 볼 수 있다.`, { g, mode: 'idle' });
    }
    if (ME.change) {
      await line(`이번은 '${ME.round}' 회차다. ${Core.semName(prevSem(ME.openFrom))}까지는 실제로 들은 과목으로 잠가 두었다.`, { g, mode: 'idle' });
      await line(`${Core.semName(ME.openFrom)} 스테이지부터 다시 고르거라. 지난번에 낸 것을 미리 끼워 두었으니 바꿀 것만 바꾸면 된다.`, { g });
    }
    if (resumed && G.readonly) {
      await line(`흥, 또 왔군. 지난번엔 ${Core.semName(G.stage)} 스테이지에 있었지. 이어서 보겠느냐?`, { g, mode: 'idle', wait: false });
      if (await choose(['이어서 보기 ▶', '처음부터 보기'], g) === 0) return enterGame('#/stage/' + G.stage);
    } else if (resumed) {
      await line(`흥, 또 왔군. 지난번엔 ${Core.semName(G.stage)} 스테이지에 있었지. 이어서 하겠느냐?`, { g, mode: 'idle', wait: false });
      const keepNote = ME.last ? ' 이미 낸 결과는 다시 내기 전까지 그대로 남는다.' : '';
      for (;;) {
        const c = await choose(['이어서 하기 ▶', '특정 학기부터 다시 하기', '처음부터 다시 하기'], g);
        if (c === 0) return enterGame('#/stage/' + G.stage);
        if (c === 1) {
          const sems = M.stages.filter(s => Core.isOpen(S, s.key) && s.blocks.length);
          await line('어느 학기부터 다시 고르겠느냐? 그 학기부터 뒤 학기까지 끼운 장비를 모두 뺀다.', { g, mode: 'think', wait: false });
          const k = await choose([...sems.map(s => `${s.name}부터`), '돌아가기'], g);
          if (k < sems.length) {
            const from = sems[k].key, n = resetFrom(from);
            G.stage = from; markDirty(); setMode('happy');
            await line(`${n ? `좋다. ${Core.semName(from)}부터 장비 ${n}개를 뺐다.` : `${Core.semName(from)}부터는 원래 비어 있었다.`} 거기서부터 다시 골라 보거라.${keepNote}`, { g });
            return enterGame('#/stage/' + from);
          }
        } else {
          await line(`처음부터 하면 끼운 장비를 모두 빼고 목표 학과도 지운다. 정말 처음부터 하겠느냐?${keepNote}`, { g, mode: 'puzzled', wait: false });
          if (await choose(['응, 처음부터', '아니, 돌아가기'], g) === 0) {
            resetAll();
            await line('좋다, 다 비웠다. 처음부터 다시 가 보자.', { g, mode: 'idle' });
            break;
          }
        }
        await line('그래, 그럼 어떻게 하겠느냐?', { g, mode: 'idle', wait: false });
      }
    }
    await line('규칙은 간단하다. 과목은 장비, 학기는 스테이지. 블록마다 정해진 칸만큼 장비를 끼울 수 있지.', { g, mode: 'idle' });
    await line('어떤 과목은 앞 학기에 다른 과목을 먼저 끼워야 열린다. 학점도 학기마다 쌓이니 학점표도 보거라.', { g });
    await line('미리 말해 두마. 나는 학과를 하나로 정해 주지 않는다. 갈 수 있는 학과들을 같이 볼 뿐이지. 준비됐느냐?', { g, wait: false });
    await choose(['모험 시작 ▶'], g);
    setMode('happy'); scene.burst(10);
    enterGame('#/map');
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
    G.target = null; G.ri = 0; G.goalSel = null; G.goalRi = null; G.stage = firstOpenStage(); markDirty();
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
    G.readonly = !r.open; G.dirty = false; G.savedAt = prog ? prog.at : '';
    $('#me').textContent = `${r.me.학년}학년 ${r.me.반}반 ${r.me.번호}번 ${r.me.이름}`;
    setSave(G.readonly ? '둘러보기(고르는 기간 아님)' : prog ? `저장됨 ${fmtTime(prog.at)}` : '');
    if (fromLocal && !G.readonly) { G.dirty = true; setSave('이 기기에 둔 것 · 곧 저장'); clearTimeout(saveTO); saveTO = setTimeout(saveNow, 2000); }   // 서버에도 올려 둔다
    return !!(prog && (prog.sems && Object.values(prog.sems).some(v => v && v.length)));
  }
  const firstOpenStage = () => (M.stages.find(s => Core.isOpen(S, s.key) && s.blocks.length) || M.stages.find(s => Core.isOpen(S, s.key)) || M.stages[2]).key;
  const localKey = () => `iq-prog-${ME.me.학번}-${ME.round || ''}`;

  function enterGame(hash) { showScreen('game'); location.hash = hash; route(); }

  /* ───────── 저장(이어하기) ───────── */
  let saveTO = 0;
  function setSave(t, err) { const el = $('#saveState'); el.textContent = t; el.classList.toggle('err', !!err); }
  function progress() { return { round: ME.round || '', stage: G.stage, target: G.target ? { id: G.target, ri: G.ri } : null, sems: Core.toSems(M, S), ver: BOOT.ver }; }
  function markDirty() {
    if (G.readonly) return;
    G.dirty = true; API.LS.set(localKey(), Object.assign(progress(), { at: new Date().toISOString() }));
    setSave('바뀜 · 곧 저장');
    clearTimeout(saveTO); saveTO = setTimeout(saveNow, 4000);
  }
  async function saveNow(keep) {
    clearTimeout(saveTO);
    if (!G.dirty || G.readonly || !ME) return;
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
    if (tab === 'ending') { begin(endingFlow); return; }
    showScreen('game'); topbarH();
    document.querySelectorAll('#tabs a').forEach(a => { if (a.dataset.tab === (tab || 'map')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const v = $('#view');
    if (tab === 'stage') { if (arg && Core.semKey(arg)) G.stage = arg; v.innerHTML = vStage(G.stage); }
    else if (tab === 'goal') { if (arg) { G.goalSel = decodeURIComponent(arg); } v.innerHTML = vGoal(); }
    else if (tab === 'credits') v.innerHTML = vCredits();
    else v.innerHTML = vMap();
    if (keep === true) holdY(y);
    else if (tab !== 'goal' || !arg) scrollTo({ top: 0 });
  }
  // 다시 그린 뒤 보던 위치로. 도트 글자 크기 맞춤(pixel.js crisp)이 바로 뒤 마이크로태스크에서 높이를 바꾸므로 그 뒤에 한 번 더
  function holdY(y, then) { scrollTo(0, y); queueMicrotask(() => { scrollTo(0, y); if (then) then(); }); }
  addEventListener('hashchange', () => route());
  $('#tabs').addEventListener('click', e => { const a = e.target.closest('a'); if (a && a.getAttribute('href') === location.hash) route(); });
  $('#logout').onclick = async () => { await saveNow(); ME = null; M = S = null; API.logout(); location.hash = '#/'; begin(g => loginFlow(g, { fast: true })); };

  /* ───────── 월드맵 ───────── */
  function stageLabel(k) {
    const st = Core.stageState(M, S, k);
    return { done: '완료', part: '고르는 중', none: '시작 전', locked: '잠김(들은 학기)', fixed: '지정 과목만' }[st] || st;
  }
  function hatHint() {
    const empty = Core.emptySlots(M, S), cr = Core.credits(M, S);
    if (G.readonly) return '지금은 고르는 기간이 아니다. 둘러보기만 하거라.';
    if (cr.basic.over) return `국어·수학·영어가 ${cr.basic.got}학점이다! ${cr.basic.max}학점을 넘으면 안 된다. 하나를 다른 과목으로 바꾸거라.`;
    if (!S.picks.size) return `${Core.semName(firstOpenStage())} 스테이지부터 장비를 골라 보거라. 목표 학과가 있으면 '학과·노선도'에서 길을 먼저 봐도 좋다.`;
    if (empty) return `아직 빈 칸이 ${empty}개 남았다. 다 채우면 엔딩에서 열린 길을 세어 주마.`;
    return '칸을 다 채웠구나! 엔딩으로 가서 열린 길을 보고, 마음에 들면 내거라.';
  }
  function vMap() {
    const cr = Core.credits(M, S), gr1 = M.stages.filter(s => s.grade === 1);
    const node = (s, i) => {
      const st = Core.stageState(M, S, s.key), c = cr.sems[s.key];
      const filled = s.blocks.reduce((a, b) => a + Core.picksOfBlock(S, b).length, 0);
      return `<li><a class="node ${st} ${G.stage === s.key ? 'cur' : ''}" href="#/stage/${s.key}"><span class="no">${i}</span><span class="nm">${s.name}</span>
        ${fixedOnly(s.key).length ? `<span class="fxn">${fixedOnly(s.key).map(esc).join(' · ')}</span>` : ''}
        ${s.slots && Core.isOpen(S, s.key) ? `<span class="slots dk" aria-label="칸 ${filled}/${s.slots}">${Array.from({ length: s.slots }, (_, j) => `<i class="${j < filled ? 'f' : ''}"></i>`).join('')}</span>` : ''}
        <span class="st">${stageLabel(s.key)} · ${c.got}/${c.planned}학점</span></a></li>`;
    };
    const one = gr1.reduce((a, s) => a + cr.sems[s.key].got, 0), onep = gr1.reduce((a, s) => a + s.planned, 0);
    const e = Core.ending(M, S), tgt = G.target && M.byId[G.target];
    return `<div class="hint-row"></div>
    <section class="win"><h2>${ic('map-2', '#ffe08a')} 월드맵 · 학기 스테이지</h2>
      <ol class="map">
        <li><a class="node ${Core.isOpen(S, '1-1') ? Core.stageState(M, S, '1-1') : 'done'}" href="#/stage/1-1"><span class="no">1</span><span class="nm">1학년</span><span class="st">공통과목 · ${one}/${onep}학점</span></a></li>
        ${M.stages.filter(s => s.grade > 1).map((s, i) => node(s, i + 2)).join('')}
        <li><a class="node end" href="#/ending"><span class="no">${ic('trophy', '#f0b429', 'x2')}</span><span class="nm">엔딩</span><span class="st">열린 길 ${e.open.length}갈래</span></a></li>
      </ol>
    </section>
    <div class="cols">
      <section class="win"><h2>${ic('list-check', '#ffe08a')} 학년별 이수학점</h2>${creditSummary(cr)}
        <p><a class="pxbtn sm plain" href="#/credits">학점표 자세히</a></p></section>
      <section class="win"><h2>${ic('target', '#ffe08a')} 목표 학과</h2>${tgt ? targetCard(tgt) : `<p class="note">목표 학과를 정하면 장비창에 '목표' 표시가 붙고, 노선도로 언제 무엇을 들을지 보여 줘요.</p><a class="pxbtn sm" href="#/goal">학과 고르러 가기</a>`}</section>
    </div>`;
  }
  // 월드맵 위 모자 한마디(그림은 캔버스라 그린 뒤 붙임)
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
    return `<div class="row">${ic(m.ic, '#fdf8ea', 'x2')}<div><b style="font-size:18px">${esc(m.n)}</b><br><span class="note">${esc(ruleName(f.r))} 기준 · ${f.missing ? `${f.missing}과목 더 필요` : '필요한 장비를 다 갖췄어요!'}</span></div></div>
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
    let body = '';
    if (!open) {
      const sc = Core.semCourses(M, S, k);
      body += `<section class="win"><h2>${ic('lock', '#ffe08a')} ${sc.record ? '이미 들은 과목' : '이 학기 지정 과목'}</h2>
        <p class="note">${sc.record ? '실제로 들은 과목이라 바꿀 수 없어요.' : k[0] === '1' ? '1학년은 공통과목을 들어요. 1학년 교양 선택은 들은 것으로 학점을 셉니다.' : '이 학기는 잠겨 있어요.'}</p>
        <div class="fixedrow">${[...sc.fixed, ...sc.chosen].map(x => fxChip(k, x)).join('')}</div>
        ${!sc.record && s.blocks.length ? `<p class="note">선택(${s.blocks.map(b => `블록 ${esc(b.id)}: ${b.items.map(esc).join('·')} 중 ${b.pick}`).join(' / ')})</p>` : ''}</section>`;
    } else {
      body += `<section class="win"><h2>${ic('school', '#ffe08a')} 기본 장비 · 학교 지정</h2><div class="fixedrow">${s.fixed.map(x => fxChip(k, x.c)).join('') || '<span class="note">없음</span>'}</div></section>`;
      if (!s.blocks.length) body += `<section class="win"><p class="note" style="margin:0">이 학기는 고를 과목이 없어요. 지정 과목만 들어요.</p></section>`;
      s.blocks.forEach(b => {
        const on = Core.picksOfBlock(S, b);
        body += `<section class="win"><div class="blk-h"><span class="nm">블록 ${esc(b.id)}</span><span class="rule">${b.items.length}과목 중 <b>${b.pick}</b>과목 고르기 · 과목당 ${b.cr}학점</span><span class="spacer"></span>
          <span class="slots" aria-label="${on.length}/${b.pick}칸">${Array.from({ length: b.pick }, (_, j) => `<i class="${j < on.length ? 'f' : ''}"></i>`).join('')}</span></div>
          <div class="tiles">${b.items.map(x => tile(k, b, x, goalSet.has(x))).join('')}</div></section>`;
      });
    }
    const nav = `<div class="navrow">${prevK ? `<a class="pxbtn plain" href="#/stage/${prevK}">◀ ${Core.semName(prevK)}</a>` : '<span></span>'}
      ${nextK ? `<a class="pxbtn" href="#/stage/${nextK}">${Core.semName(nextK)} ▶</a>` : `<a class="pxbtn" href="#/ending">${ic('trophy', '#1a1230')} 엔딩 보기 ▶</a>`}</div>`;
    const rk = Core.ranking(M, S).slice(0, 6);
    return `<div class="stage-h"><h2>${s.name} 스테이지</h2>
      <span class="meter">이 학기 <b>${c.got}</b>/${c.planned}학점 ${bar(c.got, c.planned)}${c.empty ? ` · 빈 칸 ${c.empty}` : ''}</span>
      ${G.readonly ? '' : `<button class="pxbtn plain sm" type="button" data-act="restart">처음으로 ↺</button>`}</div>
      ${G.readonly ? '<div class="box info">지금은 고르는 기간이 아니라 둘러보기만 할 수 있어요.</div>' : ''}
      <div class="cols"><div>${body}${nav}</div>
      <aside>
        <section class="win"><h2>${ic('target', '#ffe08a')} 목표 학과</h2>${tgt ? targetCard(tgt) : `<p class="note">목표 학과를 정하면 필요한 과목에 '목표' 표시가 붙어요.</p><a class="pxbtn sm" href="#/goal">학과 고르기</a>`}</section>
        <section class="win"><h2>${ic('star', '#ffe08a')} 장비가 맞는 학과</h2>
          <ol class="gauges">${rk.map(x => `<li><button type="button" data-major="${esc(x.m.id)}">${ic(x.m.ic, '#fdf8ea')}<span class="nm">${esc(x.m.n)}</span><span class="lbl ${!x.f.missing && x.f.tot ? 'ok' : ''}">${!x.f.tot ? '' : x.f.missing ? `${x.f.missing}과목 더` : '열림!'}</span></button></li>`).join('')}</ol>
          <p class="note">고른 장비가 많이 맞는 순서예요. 누르면 학과 소개를 봐요.</p></section>
        <section class="win"><h2>${ic('list-check', '#ffe08a')} 학점</h2>${creditSummary(cr)}</section>
      </aside></div>`;
  }
  const fxChip = (k, c) => `<button type="button" class="fx" data-course="${esc(c)}" data-sem="${k}">${ic((M.C[c] || {}).ic || 'book', '#fdf8ea', 'sm')}${esc(c)} <small>${Core.creditOf(M, k, c)}학점</small></button>`;
  function tile(k, b, c, goal) {
    const on = S.picks.has(`${k}|${c}`), cp = on ? { ok: true } : Core.canPick(M, S, k, c), x = M.C[c] || {};
    let cls = on ? 'on' : '', why = '';
    if (!on && !cp.ok) {
      if (cp.why === 'pre') { cls = 'lock'; why = `${ic('lock', '#6b2a1a', 'sm')} ${cp.need.map(esc).join('·')} 먼저`; }
      else if (cp.why === 'dup') { cls = 'lock'; why = `${Core.semName(cp.at)}에 ${S.picks.has(`${cp.at}|${c}`) ? '고름' : '들음'}`; }
      else if (cp.why === 'full') cls = 'dim';
    }
    return `<button type="button" class="tile ${cls} ${goal ? 'goal' : ''}" data-course="${esc(c)}" data-sem="${k}" aria-pressed="${on}">${ic(x.ic || 'book', '#1a1230')}<span><span class="tn">${esc(c)}</span><small>${why || `${esc(x.g)} · ${esc(x.t)}`}</small></span></button>`;
  }

  // 과목 카드(창)
  function openCourse(k, c) {
    const x = M.C[c] || { n: c, k: [] }, b = Core.blockOf(M, k, c), on = S.picks.has(`${k}|${c}`);
    const where = [];
    if (M.fixedAt[c]) where.push(`${Core.semName(M.fixedAt[c])} 학교 지정`);
    (M.offer[c] || []).forEach(o => where.push(`${Core.semName(o.sem)} 블록 ${o.b.id}`));
    const rel = M.majors.filter(m => m.rules.some(r => r.core.includes(c) || r.rec.includes(c) || r.nof.some(g => g.from.includes(c))));
    const pre = M.PRE[c] || [], next = M.NEXT[c] || [];
    let act = '';
    if (b && Core.isOpen(S, k) && !G.readonly) {
      if (on) act = `<button class="pxbtn plain" type="button" data-act="toggle">장착 해제</button>`;
      else {
        const cp = Core.canPick(M, S, k, c);
        if (cp.ok) act = `<button class="pxbtn" type="button" data-act="toggle">${ic('sword', '#1a1230')} 장착하기</button>`;
        else if (cp.why === 'full') act = `<div class="box warn">블록 ${esc(b.id)}는 ${b.pick}과목까지예요. 다른 장비를 먼저 빼 주세요.</div>`;
        else if (cp.why === 'pre') act = `<div class="box warn">${ic('lock', '#5c2a0c')} 앞 학기에 ${cp.need.map(n => esc(n)).join(', ')}${batchim(cp.need[cp.need.length - 1]) ? '을' : '를'} 먼저 장착해야 열려요.</div>`;
        else if (cp.why === 'dup') act = `<div class="box info">${Core.semName(cp.at)}에 이미 있는 과목이라 또 고를 수 없어요.</div>`;
      }
    }
    sheet(`<h2>${ic(x.ic || 'book', '#24407a', 'x2')} ${esc(c)}</h2>
      <div class="chips"><span class="chip">${esc(x.g)} ${esc(x.t)}</span>${where.map(w => `<span class="chip">${esc(w)}</span>`).join('')}<span class="chip">${Core.creditOf(M, k, c)}학점</span></div>
      <p>${esc(x.d || '과목 소개 준비 중이에요.')}</p>
      <dl>${x.k && x.k.length ? `<dt>배우는 것</dt><dd>${x.k.map(esc).join(' · ')}</dd>` : ''}${x.a ? `<dt>키우는 능력</dt><dd>${esc(x.a)}</dd>` : ''}
      ${pre.length || next.length ? `<dt>장착 조건</dt><dd>${pre.length ? `${pre.map(esc).join(', ')} 먼저(앞 학기)` : '조건 없음'}${next.length ? ` → 다음 장비: ${next.map(esc).join(', ')}` : ''}</dd>` : ''}
      ${rel.length ? `<dt>연계 학과</dt><dd><div class="chips">${rel.map(m => `<button type="button" class="chip" data-major="${esc(m.id)}">${esc(m.n)}</button>`).join('')}</div></dd>` : ''}
      ${x.tip ? `<dt>선생님 한마디</dt><dd>${esc(x.tip)}</dd>` : ''}</dl>
      <div class="acts">${act}</div>
      <p class="src">과목 소개: ${esc(x.src || '2022 개정 교육과정 기준 초안')}</p>`);
    $('#sheetBody').onclick = e => {
      const t = e.target.closest('[data-act="toggle"]');
      if (t) { closeSheet(); doToggle(k, c); return; }
      const mj = e.target.closest('[data-major]'); if (mj) openMajor(mj.dataset.major);
    };
  }
  function doToggle(k, c) {
    if (G.readonly) return toast('지금은 고르는 기간이 아니에요');
    const r = Core.toggle(M, S, k, c);
    if (!r.ok) {
      if (r.why === 'full') toast(`블록 ${r.b.id}는 ${r.b.pick}과목까지예요. 다른 장비를 먼저 빼 주세요`);
      else if (r.why === 'pre') toast(`먼저 ${r.need.join(', ')}${batchim(r.need[r.need.length - 1]) ? '을' : '를'} 앞 학기에 장착해야 열려요`);
      else if (r.why === 'dup') toast(`${Core.semName(r.at)}에 이미 있는 과목이에요`);
      return;
    }
    if (r.on) toast(r.unlocked && r.unlocked.length ? `${c} 장착! 잠금 해제: ${r.unlocked.join(', ')}` : `${c} 장착!`);
    else toast(r.gone && r.gone.length ? `${jo(c, '을', '를')} 빼서 ${r.gone.join(', ')}도 함께 빠졌어요` : `${c} 장착 해제`);
    const cr = Core.credits(M, S);
    if (r.on && cr.basic.over) setTimeout(() => toast(`국어·수학·영어가 ${cr.basic.got}학점이에요. 기준 ${cr.basic.max}학점을 넘어요!`, 4200), 1500);
    markDirty(); route(true);
    const el = document.querySelector(`.tile[data-sem="${k}"][data-course="${CSS.escape(c)}"]`); if (el) { el.classList.add('pop'); el.focus({ preventScroll: true }); }
  }
  $('#view').addEventListener('click', e => {
    const t = e.target.closest('.tile,.fx'); if (t) { openCourse(t.dataset.sem, t.dataset.course); return; }
    const mj = e.target.closest('[data-major]'); if (mj && !mj.closest('.mgrid')) { openMajor(mj.dataset.major); return; }
    if (e.target.closest('[data-act="restart"]')) confirmRestart();
  });
  function confirmRestart() {
    if (G.readonly) return toast('지금은 고르는 기간이 아니에요');
    const n = S.picks.size, tgt = G.target && M.byId[G.target];
    sheet(`<h2>${ic('history', '#24407a')} 처음으로 돌아갈까요?</h2>
      <p>${n ? `끼운 장비 <b>${n}개</b>를 모두 빼고` : '끼운 장비는 없어요.'}${tgt ? ` 목표 학과(${esc(tgt.n)})도 지워요.` : n ? '요.' : ''} ${esc(Core.semName(firstOpenStage()))} 스테이지부터 다시 골라요.</p>
      ${ME.change ? `<p class="note">${esc(Core.semName(prevSem(ME.openFrom)))}까지 실제로 들은 과목은 그대로예요.</p>` : ''}
      ${ME.last ? '<p class="note">이미 낸 결과는 다시 내기 전까지 그대로 남아요.</p>' : ''}
      <div class="acts"><button class="pxbtn red" type="button" data-ok>응, 처음부터</button><button class="pxbtn plain" type="button" data-no>그만두기</button></div>`);
    $('#sheetBody').onclick = e => {
      if (e.target.closest('[data-no]')) return closeSheet();
      if (!e.target.closest('[data-ok]')) return;
      const k = resetAll(); closeSheet();
      toast(k ? `장비 ${k}개를 모두 뺐어요. 처음부터 다시 골라 보세요` : '처음부터 다시 골라 보세요');
      const h = '#/stage/' + G.stage; if (location.hash === h) route(); else location.hash = h;
    };
  }

  /* ───────── 학과 카드 ───────── */
  function openMajor(id) {
    const m = M.byId[id]; if (!m) return;
    const f = Core.best(M, S, m, null, 'miss');
    sheet(`<h2>${ic(m.ic, '#24407a', 'x2')} ${esc(m.n)}</h2>
      <div class="chips"><span class="chip tag f-${esc(m.f)}">${esc(m.f)}</span><span class="chip">${f.missing ? `${f.missing}과목 더 필요` : f.tot ? '지금 장비로 열림' : ''}</span></div>
      <p>${esc(m.d || '학과 소개 준비 중이에요.')}</p>
      <dl>${m.s.length ? `<dt>대학에서 배우는 것</dt><dd>${m.s.map(esc).join(' · ')}</dd>` : ''}${m.j.length ? `<dt>졸업 후</dt><dd>${m.j.map(esc).join(' · ')}</dd>` : ''}${m.fit ? `<dt>이런 학생에게</dt><dd>${esc(m.fit)}</dd>` : ''}</dl>
      <div class="acts"><a class="pxbtn" href="#/goal/${encodeURIComponent(m.id)}">${ic('route', '#1a1230')} 노선도 보기</a></div>
      <p class="src">학과 정보: ${esc(m.src || '초안')}${m.cn ? ` · <a href="https://www.career.go.kr/cloud/w/major/uView?seq=${encodeURIComponent(m.cn)}" target="_blank" rel="noopener">커리어넷 학과정보</a>` : ''}<br>권장과목은 지원 자격이 아니라 평가 참고예요.</p>`);
    $('#sheetBody').onclick = e => { if (e.target.closest('a[href^="#/goal"]')) closeSheet(); };
  }

  /* ───────── 학과·노선도 ───────── */
  function vGoal() {
    const fields = ['전체', ...new Set(M.majors.map(m => m.f))];
    const H = Core.hadMap(M, S);
    const list = M.majors.filter(m => G.field === '전체' || m.f === G.field);
    const sel = G.goalSel && M.byId[G.goalSel] ? M.byId[G.goalSel] : null;
    return `<div class="cols"><section class="win"><h2>${ic('target', '#ffe08a')} 학과 고르기</h2>
      <div class="filters">${fields.map(f => `<button type="button" data-field="${esc(f)}" aria-pressed="${G.field === f}">${esc(f)}</button>`).join('')}</div>
      <input class="txt" type="search" id="mq" placeholder="학과 이름 찾기" value="${esc(G.q)}" aria-label="학과 이름 찾기" style="width:calc(100% - 8px)">
      <div class="mgrid" style="margin-top:14px">${list.map(m => { const f = Core.best(M, S, m, H, 'miss'); return `<button type="button" class="mt ${!f.missing && f.tot ? 'open' : ''}" data-pick="${esc(m.id)}" aria-pressed="${sel === m}" ${G.q && !m.n.includes(G.q) ? 'hidden' : ''}><span class="top">${ic(m.ic, '#1a1230')}${esc(m.n)}</span><small>${G.target === m.id ? '★ 목표 · ' : ''}${!f.tot ? '' : f.missing ? `${f.missing}과목 더` : '열림!'}</small></button>`; }).join('') || '<p class="note">찾는 학과가 없어요.</p>'}</div>
      <p class="note">학과 목록은 계속 늘려 가요. 권장과목은 지원 자격이 아니라 평가 참고예요.</p></section>
      <section class="win light pxbox" id="routeBox" style="--b1:#cfc4a4">${sel ? vRoute(sel) : `<h2>${ic('route', '#24407a')} 노선도</h2><p>왼쪽에서 가고 싶은 학과를 고르면, 우리 학교 편성표에서 어떤 과목을 언제 들으면 되는지 노선도로 보여 줘요.</p>`}</section></div>`;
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
          return `<button type="button" class="stop ${kind.get(c)} ${have && H.has(c) ? 'have' : ''} ${!cp.ok && cp.why !== 'full' ? 'no' : ''}" data-course="${esc(c)}" data-sem="${s.key}"><span class="k">${KN[kind.get(c)]}</span>${esc(c)}${H.get(c) === s.key ? ' ✔' : ''}</button>`; }).join('') || fx.map(c => `<button type="button" class="stop fix" data-course="${esc(c)}" data-sem="${s.key}"><span class="k">지정</span>${esc(c)}</button>`).join('') + (fx.length ? '<span class="note">학교 지정 과목만 들어요</span>' : '') || '<span class="note">이 학기엔 필요한 장비 없음</span>'}</div></li>`;
    }).join('');
    const warns = Core.routeWarnings(M, S, m, ri);
    return `<h2>${ic(m.ic, '#24407a', 'x2')} ${esc(m.n)} 노선도</h2>
      <p class="note" style="margin-top:0">${esc(m.d)}</p>
      ${m.rules.length > 1 ? `<div class="rtabs">${m.rules.map((r, i) => `<button type="button" data-ri="${i}" aria-pressed="${i === ri}">${esc(ruleName(r))}</button>`).join('')}</div>` : ''}
      <ol class="line">${stops}</ol>
      ${f.fixedOk.length ? `<div class="box ok">${ic('circle-check', '#0e4a2a', 'sm')} 학교 지정 과목으로 이미 충족: ${f.fixedOk.map(esc).join(', ')}</div>` : ''}
      ${f.nof.map(g => `<div class="box ${g.got >= g.n ? 'ok' : 'warn'}">조건: ${esc(g.label)} · 지금 ${Math.min(g.got, g.n)}/${g.n}</div>`).join('')}
      ${f.off.length ? `<div class="box warn">우리 학교에 없는 과목: ${f.off.map(esc).join(', ')} → 공동교육과정·온라인학교를 담임 선생님과 알아봐요.</div>` : ''}
      ${f.missCore.some(x => x.late) ? `<div class="box warn">지난 학기에만 열렸던 과목: ${f.missCore.filter(x => x.late).map(x => esc(x.c)).join(', ')}</div>` : ''}
      ${warns.map(w => `<div class="box warn">${w.kind === 'core' ? `블록 ${esc(w.b.id)}(${w.s.name})에 필요한 과목이 ${w.n}개인데 ${w.b.pick}개만 고를 수 있어요. 담임 선생님과 우선순위를 정해요.` : `블록 ${esc(w.b.id)}(${w.s.name})는 ${w.b.pick}칸이라 권장 과목까지 다 담을 수 없어요. 핵심부터 담아요.`}</div>`).join('')}
      ${f.r.ex ? `<div class="box info">${/커리어넷/.test(f.r.u) ? '이 학과는 대학 공식 권장과목 자료가 아직 없어 커리어넷의 관련 선택 과목(2022 개정, 우리 학교에 있는 과목만)을 예시로 보여 줘요. ‘3과목 이상’은 길을 보여 주려고 정한 게임 기준이고, 대학이 정한 기준이 아니에요.' : '이 학과는 공식 권장과목이 없어 연계 추천 예시로 보여 줘요.'}</div>` : ''}
      <div class="row" style="margin-top:14px">
        ${G.readonly ? '' : `<button class="pxbtn" type="button" data-act="equip">${ic('sword', '#1a1230')} 이 경로로 장착하기</button>`}
        <button class="pxbtn ${G.target === m.id && G.ri === ri ? 'green' : 'plain'}" type="button" data-act="target">${G.target === m.id && G.ri === ri ? '★ 목표 학과' : '목표로 정하기'}</button>
        <button class="pxbtn plain" type="button" data-major="${esc(m.id)}">학과 소개</button></div>
      <p class="src">기준: ${esc(f.r.src)}<br>권장과목은 지원 자격이 아니라 평가 참고예요. 대학마다 다르니 꼭 대학 안내를 확인해요.</p>`;
  }
  $('#view').addEventListener('click', e => {
    const v = $('#view');
    const fb = e.target.closest('[data-field]'); if (fb) { G.field = fb.dataset.field; v.innerHTML = vGoal(); return; }
    const pk = e.target.closest('[data-pick]'); if (pk) {
      G.goalSel = pk.dataset.pick; G.goalRi = null; history.replaceState(null, '', '#/goal/' + encodeURIComponent(G.goalSel));
      const y = scrollY; v.innerHTML = vGoal();
      const b = v.querySelector(`[data-pick="${CSS.escape(G.goalSel)}"]`); if (b) b.focus({ preventScroll: true });
      holdY(y, showRoute); return;
    }
    const rt = e.target.closest('[data-ri]'); if (rt) { G.goalRi = +rt.dataset.ri; $('#routeBox').innerHTML = vRoute(M.byId[G.goalSel]); return; }
    const st = e.target.closest('.stop'); if (st) { openCourse(st.dataset.sem, st.dataset.course); return; }
    const act = e.target.closest('[data-act]'); if (!act || !G.goalSel) return;
    const m = M.byId[G.goalSel], ri = G.goalRi != null ? G.goalRi : (G.target === m.id ? G.ri : Core.best(M, S, m, null, 'miss').ri);
    if (act.dataset.act === 'target') {
      if (G.target === m.id && G.ri === ri) { G.target = null; toast('목표 학과를 지웠어요'); }
      else { G.target = m.id; G.ri = ri; toast(`${jo(m.n, '을', '를')} 목표로 정했어요`); }
      markDirty(); $('#routeBox').innerHTML = vRoute(m); return;
    }
    if (act.dataset.act === 'equip') confirmRoute(m, ri);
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
    document.querySelectorAll('.mgrid .mt').forEach(b => { b.hidden = !!G.q && !(M.byId[b.dataset.pick] || {}).n.includes(G.q); });
  });

  function confirmRoute(m, ri) {
    const { picks, dropped } = Core.routePicks(M, S, m, ri);
    const add = [...picks].filter(k => !S.picks.has(k)), del = [...S.picks].filter(k => !picks.has(k));
    if (!add.length && !del.length) { toast('이미 이 경로대로 장착되어 있어요'); return; }
    const li = ks => ks.map(k => `<li>${Core.semName(k.slice(0, 3))} · ${esc(k.slice(4))}</li>`).join('');
    sheet(`<h2>${ic('route', '#24407a')} 이 경로로 장착할까요?</h2>
      <p>${esc(m.n)}(${esc(ruleName(m.rules[ri]))})에 필요한 과목을 열린 학기에 채워요. 남는 칸은 원래 고른 과목을 그대로 둬요.</p>
      ${add.length ? `<h3>새로 끼울 과목 ${add.length}</h3><ul>${li(add)}</ul>` : ''}
      ${del.length ? `<h3>빠지는 과목 ${del.length}</h3><ul>${li(del)}</ul>` : ''}
      ${dropped.length ? `<div class="box warn">칸이 모자라 못 넣은 과목: ${[...new Set(dropped.map(d => d.c))].map(esc).join(', ')}</div>` : ''}
      <div class="acts"><button class="pxbtn" type="button" data-ok>장착하기</button><button class="pxbtn plain" type="button" data-no>그만두기</button></div>`);
    $('#sheetBody').onclick = e => {
      if (e.target.closest('[data-no]')) return closeSheet();
      if (!e.target.closest('[data-ok]')) return;
      S.picks = new Set(picks); Core.prune(M, S);
      if (!G.target) { G.target = m.id; G.ri = ri; }
      closeSheet(); markDirty(); toast(`${m.n} 경로로 장착했어요!`); route(true);
    };
  }

  /* ───────── 학점표 ───────── */
  function vCredits() {
    const cr = Core.credits(M, S);
    const rows = Core.SEMS.map(k => { const c = cr.sems[k]; return `<tr><td>${c.name}${!c.open ? (c.record ? ' <span class="badge lock">들은 과목</span>' : ' <span class="badge lock">잠김</span>') : ''}</td><td class="n">${c.got} / ${c.planned}</td><td>${bar(c.got, c.planned)}</td><td>${c.empty ? `빈 칸 ${c.empty}` : c.assumed ? '선택은 들은 것으로 셈' : fixedOnly(k).length ? `지정: ${fixedOnly(k).map(esc).join(', ')}` : ''}</td></tr>`; });
    const grades = [1, 2, 3].map(g => `<tr class="sum"><td>${g}학년 합</td><td class="n">${cr.grades[g].got} / ${cr.grades[g].planned}</td><td>${bar(cr.grades[g].got, cr.grades[g].planned)}</td><td></td></tr>`);
    const body = [rows[0], rows[1], grades[0], rows[2], rows[3], grades[1], rows[4], rows[5], grades[2]].join('');
    const gs = Object.entries(cr.byGroup).sort((a, b) => b[1] - a[1]);
    const gmax = Math.max(1, ...gs.map(x => x[1]));
    const std = cr.std;
    return `<section class="win"><h2>${ic('list-check', '#ffe08a')} 학기·학년별 이수학점</h2>
      <div class="scroll"><table class="ctable"><thead><tr><th>학기</th><th class="n">학점(지금/편성)</th><th></th><th></th></tr></thead><tbody>${body}
      <tr class="sum"><td>3년 합계(교과)</td><td class="n">${cr.total.got} / ${cr.total.planned}</td><td>${bar(cr.total.got, cr.total.planned)}</td><td></td></tr></tbody></table></div>
      <p class="note">'지금'은 장착한 과목(지정 과목 포함) 학점, '편성'은 칸을 다 채웠을 때 학점이에요. 졸업 기준: 교과 ${std.subjectTotal}학점 + 창의적 체험활동 ${std.activity}학점 = ${std.subjectTotal + std.activity}학점.
      ${cr.total.planned !== std.subjectTotal ? `<br>지금 편성표의 교과 합계는 ${cr.total.planned}학점이에요(편성표를 다시 받으면 맞춰져요).` : ''}</p></section>
      <div class="cols"><section class="win"><h2>${ic('book', '#ffe08a')} 교과별 학점</h2><div class="groups">${gs.map(([g, v]) => `<div><span>${esc(g)}</span>${bar(v, gmax)}<span>${v}</span></div>`).join('')}</div></section>
      <section class="win"><h2>${ic('alert-triangle', '#ffe08a')} 기초 교과(국어·수학·영어)</h2>
        <p class="meter" style="font-size:16px">${cr.basic.got} / ${cr.basic.max}학점 이하 <span class="bar ${cr.basic.over ? 'over' : ''}" style="width:180px"><i style="width:${Math.min(100, cr.basic.got / Math.max(cr.basic.max, cr.basic.got) * 100)}%"></i></span></p>
        ${basicBox(cr)}<p class="note">2022 개정 교육과정: 국어·수학·영어 교과의 이수학점은 ${cr.basic.max}학점을 넘지 않아야 해요.</p></section></div>`;
  }

  /* ───────── 엔딩·제출 ───────── */
  function buildResult(e) {
    const el = $('#result');
    const nOpen = e.open.length;
    el.innerHTML = `<h2>지금 장비로 열린 길 <b>${nOpen}갈래</b></h2>
      <p class="hint">같은 과목으로 여러 학과에 갈 수 있어요. 여기 나온 길 중 하나로 정해진 게 아니에요. 누르면 학과 소개를 봐요.</p>
      ${e.fields.map(g => `<div class="grp"><span class="tag f-${esc(g.f)}">${esc(g.f)}</span>${g.list.map(x => `<button type="button" class="m pxbox" data-major="${esc(x.m.id)}">${esc(x.m.n)}</button>`).join('')}</div>`).join('') || '<p class="note">아직 열린 길이 없어요. 아래 한두 과목만 더하면 열리는 길을 보세요.</p>'}
      <h3>한두 과목만 더하면 열리는 길</h3>
      <ul class="near">${e.near.slice(0, 10).map(x => `<li><button type="button" class="m pxbox" data-major="${esc(x.m.id)}">${esc(x.m.n)}</button><span class="slots" aria-hidden="true">${'<i></i>'.repeat(x.f.missing)}</span><span class="cnt">${x.f.missing}과목만 더</span><span class="need">+ ${x.need.map(esc).join(', ')}</span></li>`).join('') || '<li class="note">없음</li>'}</ul>
      <p class="src">기준: 대학 권장과목 안내(대학·연도는 학과 노선도에 표시), 인문·사회 일부는 연계 추천(예시). 권장과목은 지원 자격이 아니라 평가 참고예요. 어느 길로 갈지는 내가 정해요.</p>`;
    el.onclick = ev => { const b = ev.target.closest('[data-major]'); if (b) openMajor(b.dataset.major); };
  }
  async function endingFlow(g) {
    if (!ME) return loginFlow(g);
    showScreen('hat'); $('#banner').hidden = true; $('#result').hidden = true; scene.clear(); whoEl.hidden = false;
    $('#hatFoot').innerHTML = `<a class="pxbtn plain" href="#/map">◀ 월드맵으로</a><span>${esc(ME.me.이름)} · ${esc(ME.round || '')}</span>`;
    await saveNow();
    const e = Core.ending(M, S), cr = Core.credits(M, S), empty = Core.emptySlots(M, S);
    setMode('idle');
    if (!S.picks.size) {
      await line('흥, 장비가 하나도 없지 않느냐! 장비창에서 과목부터 골라 오거라.', { g, mode: 'puzzled', wait: false });
      const c = await choose(['장비창으로', '월드맵으로'], g);
      location.hash = c ? '#/map' : '#/stage/' + firstOpenStage(); return;
    }
    await line('흥, 돌아왔군. 어디 네가 모은 장비 좀 보자…', { g });
    const some = [...S.picks].slice(-4).map(k => k.slice(4));
    await line(`흠… ${some.join(', ')}… 흐으음…`, { g, mode: 'think', wait: false });
    scene.hat.shake = 1; await wait(900, g); scene.hat.shake = 2; await wait(800, g); scene.hat.shake = 0;
    buildResult(e);
    if (e.open.length) {
      setMode('announce'); scene.confetti(80); scene.burst(16); scene.glow = true;
      $('#bannerBig').textContent = `열린 길 ${e.open.length}갈래!`; $('#banner').hidden = false; Pixel.crisp($('#banner'));
      $('#result').hidden = false;
      await line(e.open.length > 1 ? `허, 이것 봐라! 갈 수 있는 학과가 하나가 아니구나. ${e.open.length}갈래나 열렸다!!` : '오호, 길이 하나 열렸다!', { g });
      await line('착각하지 마라. 나는 학과를 정해 주는 모자가 아니다. 갈 수 있는 곳을 같이 볼 뿐이지.', { g, mode: 'idle' });
    } else {
      setMode('think'); $('#result').hidden = false;
      await line(e.near.length ? `아직 활짝 열린 길은 없지만, 한두 과목만 더하면 열리는 길이 ${e.near.length}개 있구나.` : '아직 열린 길이 보이지 않는구나. 목표 학과를 정하고 노선도를 따라가 보거라.', { g });
    }
    if (empty) await line(`그리고 아직 빈 칸이 ${empty}개 남았다. 칸을 다 채워야 제출이 의미가 있지.`, { g, mode: 'idle' });
    if (cr.basic.over) await line(`잠깐! 국어·수학·영어가 ${cr.basic.got}학점이다. ${cr.basic.max}학점을 넘으면 안 된다. 담임 선생님과 상의해 하나를 바꾸거라.`, { g, mode: 'puzzled' });
    const last = ME.last;
    if (G.readonly) {
      await line(last ? `네가 낸 결과는 ${fmtTime(last.at)}에 받아 두었다. 지금은 바꿀 수 없는 기간이다.` : '지금은 내는 기간이 아니다.', { g, mode: 'idle', wait: false });
      const c = await choose(['열린 길 자세히 보기', '월드맵으로'], g);
      if (c === 0) { $('#result').scrollIntoView({ behavior: RM ? 'auto' : 'smooth' }); await choose(['월드맵으로'], g); }
      location.hash = '#/map'; return;
    }
    await line('어느 학과로 갈지는 네가 고르는 거다. 이대로 내겠느냐? 마감 전까지는 몇 번이고 다시 낼 수 있다.', { g, mode: 'happy', wait: false });
    for (;;) {
      const c = await choose(['이걸로 낼게요', '열린 길 자세히 보기', '장비 바꾸러 가기'], g);
      if (c === 1) { $('#result').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); continue; }
      if (c === 2) { location.hash = '#/stage/' + G.stage; return; }
      if (empty || cr.basic.over) {
        await line(empty ? `빈 칸이 ${empty}개인데 정말 내겠느냐? 담임 선생님이 보시면 빈 칸이 보인다.` : '국·수·영이 기준을 넘는데 정말 내겠느냐?', { g, mode: 'puzzled', wait: false });
        const c2 = await choose(['그래도 낼게요', '돌아가서 고칠게요'], g);
        if (c2 === 1) { location.hash = '#/stage/' + G.stage; return; }
      }
      setMode('think'); sayEl.textContent = '( 모자가 제출서를 받아 적는다… )';
      try {
        const body = { round: ME.round || '', sems: Core.toSems(M, S), top: e.open.slice(0, 5).map(x => x.m.n).join('/'), openN: e.open.length, empty, basic: cr.basic.got, ver: BOOT.ver };
        const r = await API.submit(body);
        ME.last = { 회차: ME.round, at: r.at, sems: body.sems };
        setMode('happy'); scene.burst(20); scene.confetti(40);
        let diffTxt = '';
        if (ME.prev && ME.prev.sems) { const d = Core.diffSems(ME.prev.sems, body.sems), parts = Object.entries(d).map(([k, v]) => `${Core.semName(k)}: ${v.minus.map(x => '−' + x).concat(v.plus.map(x => '+' + x)).join(' ')}`); if (parts.length) diffTxt = ' 지난번과 바뀐 과목 — ' + parts.join(' / '); }
        await line(`받았다! ${fmtTime(r.at)}에 낸 것으로 적어 두마.${diffTxt}`, { g });
        await line('마음이 바뀌면 장비를 바꿔 끼우고 다시 오거라. 마감 전까지는 마지막에 낸 것이 남는다.', { g, mode: 'idle', wait: false });
        const c3 = await choose(['열린 길 다시 보기', '월드맵으로'], g);
        if (c3 === 0) { $('#result').scrollIntoView({ behavior: RM ? 'auto' : 'smooth' }); await choose(['월드맵으로'], g); }
        location.hash = '#/map'; return;
      } catch (err) {
        if (err === ABORT) throw err;
        await line(err.code === 'closed' ? '이런, 내는 기간이 끝났다. 담임 선생님께 여쭤보거라.' : err.code === 'token' ? '오래 있어서 다시 들어와야 한다. 고른 것은 이 기기에 남아 있다.' : `흠, 제출이 안 됐다(${err.message}). 잠시 뒤 다시 해 보거라.`, { g, mode: 'puzzled', wait: false });
      }
    }
  }

  // 화면을 다시 그린 뒤 할 일
  new MutationObserver(() => { if (!$('#game').hidden) mountHint(); }).observe($('#view'), { childList: true });

  /* ───────── 시작 ───────── */
  Pixel.favicon();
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
