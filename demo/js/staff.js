/* 교사·관리자 화면
 * - 담임(교사 코드): 우리 반 결과, 반 결과 인쇄(A4), 코드 쪽지 인쇄
 * - 학년부(학년 코드): 반별 결과, 학년 집계(과목별 신청 인원)
 * - 관리자(관리자 코드): + 자료 올리기(엑셀·CSV → 미리 보기·검사 → 반영·되돌리기), 회차·설정, 교사 코드, 기록 */
(function () {
  'use strict';
  const { esc, ic, fmtTime, toast, sheet, closeSheet, $ } = App;
  const SITE = 'https://inseong-subject.github.io/';
  const ST = { role: null, grade: 1, cls: 1, tab: '', data: null, admin: null, files: [] };
  const pad = n => String(n).padStart(2, '0');
  const view = () => $('#staffView');
  const SEM4 = ['2-1', '2-2', '3-1', '3-2'];

  async function start() {
    App.showScreen('staff');
    if (!App.getBoot()) { view().innerHTML = '<section class="win"><p>자료를 불러오는 중…</p></section>'; try { await App.loadBoot(); } catch (e) { view().innerHTML = `<section class="win"><p>자료를 불러오지 못했어요: ${esc(e.message)}</p></section>`; return; } }
    if (!ST.role) return loginView();
    tabs(); render();
  }
  function loginView() {
    $('#staffTabs').innerHTML = ''; $('#staffRole').textContent = '';
    view().innerHTML = `<section class="win" style="max-width:520px;margin:24px auto"><h2>${ic('key', '#ffe08a')} 교사 확인</h2>
      <p class="note">학생 선택 결과는 담임 선생님(자기 반)과 학년부·관리자만 볼 수 있어요. 교사 코드는 관리자에게 받아요.${API.DEMO ? '<br>체험 모드 코드: 담임 0000 · 학년부 9999 · 관리자 1234' : ''}</p>
      <form id="sform" class="row"><input class="txt" id="scode" type="password" autocomplete="off" aria-label="교사 코드" placeholder="교사 코드" style="flex:1;min-width:10em"><button class="pxbtn" type="submit">들어가기</button></form>
      <p class="note" id="serr" role="alert"></p><p><a class="link" style="color:var(--muted)" href="#/">◀ 학생 화면으로</a></p></section>`;
    $('#scode').focus();
    $('#sform').onsubmit = async e => {
      e.preventDefault();
      const code = $('#scode').value.trim(); if (!code) return;
      $('#serr').textContent = '확인 중…';
      try {
        const r = await API.staffLogin(code);
        ST.role = r.role; ST.grade = r.grade || 1; ST.cls = r.cls || 1;
        ST.tab = r.role === 'admin' ? 'upload' : 'class';
        tabs(); render();
      } catch (err) { $('#serr').textContent = err.message; }
    };
  }
  const TABS = { class: '반별 결과', stats: '학년 집계', codes: '코드 쪽지', upload: '자료 올리기', settings: '회차·설정', staffcodes: '교사 코드', log: '기록' };
  function tabs() {
    const list = ST.role === 'class' ? ['class', 'codes'] : ST.role === 'grade' ? ['class', 'stats', 'codes'] : ['upload', 'class', 'stats', 'codes', 'settings', 'staffcodes', 'log'];
    $('#staffRole').textContent = ST.role === 'class' ? `${ST.grade}학년 ${ST.cls}반 담임` : ST.role === 'grade' ? `${ST.grade}학년부` : '관리자';
    $('#staffTabs').innerHTML = list.map(t => `<button type="button" data-tab="${t}" ${ST.tab === t ? 'aria-current="page"' : ''}>${TABS[t].replace('반별 결과', ST.role === 'class' ? '우리 반 결과' : '반별 결과')}</button>`).join('');
  }
  $('#staffTabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; ST.tab = b.dataset.tab; tabs(); render(); });
  $('#staffOut').onclick = () => { ST.role = null; ST.data = null; ST.admin = null; API.logout(); location.hash = '#/'; location.reload(); };
  function render() {
    const t = ST.tab;
    if (t === 'class') return vClass();
    if (t === 'stats') return vStats();
    if (t === 'codes') return vCodes();
    if (t === 'upload') return vUpload();
    if (t === 'settings') return vSettings();
    if (t === 'staffcodes') return vStaffCodes();
    if (t === 'log') return vLog();
  }
  const fail = e => { view().innerHTML = `<section class="win"><div class="box warn">${esc(e.message)}</div></section>`; if (e.code === 'token') { ST.role = null; setTimeout(loginView, 1500); } };
  // 반·학년 고르기
  function picker(withAll) {
    const fixed = ST.role === 'class';
    return `<div class="row"><label class="note">학년 <select class="txt" id="pg" ${fixed ? 'disabled' : ''}>${[1, 2, 3].map(g => `<option ${g === ST.grade ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
      <label class="note">반 <select class="txt" id="pc" ${fixed ? 'disabled' : ''}>${withAll ? `<option value="0" ${!ST.cls ? 'selected' : ''}>전체</option>` : ''}${Array.from({ length: 15 }, (_, i) => i + 1).map(c => `<option ${c === ST.cls ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div>`;
  }
  function bindPicker() {
    const g = $('#pg'), c = $('#pc');
    if (g) g.onchange = () => { ST.grade = +g.value; render(); };
    if (c) c.onchange = () => { ST.cls = +c.value; render(); };
  }
  function model(year) {
    const B = App.getBoot(), st = B.settings || {};
    return Core.buildModel(B.data, { year, std: { subjectTotal: +st.교과기준 || 174, basicMax: +st.기초상한 || 81 } });
  }
  const semList = (sems, k) => { const v = sems && sems[k]; return Array.isArray(v) ? v : Core.list(v); };

  /* ───── 반별 결과 + 인쇄 ───── */
  async function vClass() {
    view().innerHTML = `<section class="win"><h2>${ic('users', '#ffe08a')} ${ST.role === 'class' ? '우리 반' : '반별'} 결과</h2>${picker(false)}<p class="note">불러오는 중…</p></section>`; bindPicker();
    let r; try { r = await API.staff('classView', { grade: ST.grade, cls: ST.cls }); } catch (e) { return fail(e); }
    ST.data = r;
    const list = r.students.sort((a, b) => a.번호 - b.번호), done = list.filter(s => s.sub), not = list.filter(s => !s.sub);
    const M = list.length ? model(list[0].입학년도) : null;
    const rows = list.map(s => {
      const P = classPick(M, s);
      const who = `<td class="c">${s.번호}</td><td class="nm">${esc(s.이름)}<br>${s.sub ? `<small>제출 ${fmtTime(s.sub.at)}</small>` : s.progress ? `<small class="chg">고르는 중 ${fmtTime(s.progress.at)}</small>` : '<small class="chg">시작 안 함</small>'}</td>`;
      const info = s.sub && s.sub.joint ? esc(s.sub.joint) : '';   // 공동 교육과정(학생이 적은 계획). 학과(열린 길·계열·전직)는 넣지 않음(2026-12-07 선생님)
      if (!P) return `<tr class="none">${who}<td colspan="${SEM4.length + 1}" class="note">아직 내지 않았어요</td><td>${info}</td></tr>`;
      const { cr, by } = P;
      return `<tr>${who}${P.cells.map(h => `<td class="sem">${h}</td>`).join('')}<td class="crd"><span>일반 <b>${by.일반}</b></span><span>진로 <b>${by.진로}</b></span><span>융합 <b>${by.융합}</b></span><span class="${P.okT ? '' : 'chg'}">이수 <b>${cr.total.got}</b>${P.okT ? '' : ' ✖'}</span><span class="${P.okB ? '' : 'chg'}">국수영 <b>${cr.basic.got}</b>${P.okB ? '' : ' ✖'}</span></td><td>${info}</td></tr>`;
    }).join('');
    const round = list[0] ? list[0].round : '';
    view().innerHTML = `<section class="win"><h2>${ic('users', '#ffe08a')} ${ST.grade}학년 ${ST.cls}반 결과 <span class="badge gold">${esc(round)}</span></h2>${picker(false)}
      <p>제출 <b>${done.length}</b> / ${list.length}명${not.length ? ` · 아직: ${not.map(s => `${s.번호}번 ${esc(s.이름)}`).join(', ')}` : ''}</p>
      <div class="row"><button class="pxbtn" type="button" id="pClass">${ic('printer', '#1a1230')} 반 결과 인쇄(A4)</button><button class="pxbtn plain" type="button" id="pEach">학생별 확인서 인쇄(학생·학부모 확인)</button><button class="pxbtn plain" type="button" id="csv">CSV로 받기</button></div>
      <div class="scroll" style="margin-top:12px"><table class="stable cltable"><thead><tr><th>번호</th><th>이름 · 제출</th>${SEM4.map(k => `<th class="sem">${semHead(M, k)}</th>`).join('')}<th>학점</th><th class="jt">공동 교육과정</th></tr></thead><tbody>${rows || '<tr><td colspan="8">학생이 없어요(명렬표를 올렸는지 확인)</td></tr>'}</tbody></table></div>
      <p class="note cltable-lg"><b class="pc-gl">사회</b> 교과별로 묶음 · <i class="ps-tg ps-tg-진">진</i> 진로 선택 · <i class="ps-tg ps-tg-융">융</i> 융합 선택 · 표시 없음 = 일반 선택 · 숫자 = 학점<br>학점 칸: 일반·진로·융합 = 2·3학년에 고른 과목의 학점, 이수 = 1~3학년 교과 이수 학점(기준 ${M ? M.std.subjectTotal : 174}), 국수영 = 국어·수학·영어 합(${M ? M.std.basicMax : 81} 이하). 기준을 벗어나면 ✖<br>굵은 빨간 글자 = 앞 회차 제출본과 달라진 과목. 이 프로그램은 계획과 수요 파악용이에요. 실제 수강 신청·변경 승인은 학교 절차를 따릅니다.</p></section>`;
    bindPicker();
    $('#pClass').onclick = () => printClass(list, round, M);
    $('#pEach').onclick = () => printEach(list, round, M);
    $('#csv').onclick = () => download(`${ST.grade}학년${ST.cls}반_선택결과.csv`, csvClass(list, M));
  }
  // 인쇄 칸에 그림(학교 교표)이 있으면 다 불러온 뒤 인쇄(못 불러오면 그림만 빼고)
  async function doPrint(html) {
    const area = $('#printArea'); area.innerHTML = html;
    await Promise.all([...area.querySelectorAll('img')].map(im => new Promise(r => {
      const bad = () => { im.remove(); r(); };
      if (im.complete) return im.naturalWidth ? r() : bad();
      im.onload = r; im.onerror = bad; setTimeout(r, 3000);
    })));
    setTimeout(() => window.print(), 50);
  }
  /* 반 결과 인쇄(A4 가로, 2026-12-07 선생님 요청 '반 결과도 과목을 분류해서, 학점도')
   * 학생 한 줄에 학기마다 고른 과목을 교과별로 묶고(국어·수학·영어·사회·과학…) [진]·[융] 표시와 학점,
   * 오른쪽에 2·3학년 선택 학점(일반·진로·융합)과 교과 이수 학점(기준 174)·국·수·영 합(81 이하) */
  const G_ORDER = ['국어', '수학', '영어', '사회', '과학', '체육', '예술', '정보', '제2외국어·한문', '교양'];
  const G_SHORT = { '제2외국어·한문': '외국어·한문' };
  const gIdx = g => { const i = G_ORDER.indexOf(g); return i < 0 ? 99 : i; };
  // 학생 한 명의 학기별 고른 과목(교과별 묶음: 화면·인쇄용 html, CSV용 글자)과 선택 학점(일반·진로·융합) — 반 결과 화면·인쇄·CSV가 같이 씀
  function classPick(M, s) {
    if (!s.sub || !M) return null;
    const cr = Core.credits(M, Core.makeState(M, { openFrom: '2-1', picks: Core.fromSems(s.sub.sems) }));
    const d = s.prev ? Core.diffSems(s.prev.sems, s.sub.sems) : {};
    const by = { 일반: 0, 진로: 0, 융합: 0 };
    const tag = c => { const t = (M.C[c] || {}).t; return TYPE_TAG[t] && t !== '공통' ? `<i class="ps-tg ps-tg-${TYPE_TAG[t]}">${TYPE_TAG[t]}</i>` : ''; };
    const texts = [], chg = [];
    const cells = SEM4.map(k => {
      const sm = cr.sems[k]; if (!sm) { texts.push(''); return ''; }
      const plus = new Set((d[k] || {}).plus || []), minus = (d[k] || {}).minus || [];
      const picks = sm.rows.filter(r => r.kind !== 'fixed'), groups = {};
      picks.forEach(r => { const C = M.C[r.c] || {}; by[C.t === '진로' || C.t === '융합' ? C.t : '일반'] += r.cr; (groups[C.g || '기타'] = groups[C.g || '기타'] || []).push(r); });
      const gs = Object.keys(groups).sort((a, b) => gIdx(a) - gIdx(b));
      const ty = c => { const t = (M.C[c] || {}).t; return t === '진로' || t === '융합' ? t + ' ' : ''; };
      texts.push(gs.map(g => `${g}: ${groups[g].map(r => `${r.c}(${ty(r.c)}${r.cr})`).join(', ')}`).concat(sm.empty ? [`빈 칸 ${sm.empty}`] : []).join('\n'));
      if (plus.size || minus.length) chg.push(`${Core.semName(k)} ${[...plus].map(c => '+' + c).concat(minus.map(c => '-' + c)).join(' ')}`);
      return gs.map(g => `<span class="pc-g"><b class="pc-gl">${esc(G_SHORT[g] || g)}</b>${groups[g].map(r => `<span class="pc-c${plus.has(r.c) ? ' pc-chg chg' : ''}">${nameTail(r.c, `${tag(r.c)}<em>${r.cr}</em>`)}</span>`).join('')}</span>`).join('')
        + (sm.empty ? `<span class="pc-emp">빈 칸 ${sm.empty}</span>` : '') + (minus.length ? `<small class="pc-minus chg">빠짐: ${minus.map(esc).join(', ')}</small>` : '');
    });
    const empty = ALL6.reduce((a, k) => a + (cr.sems[k] ? cr.sems[k].empty : 0), 0);
    return { cr, by, cells, texts, chg, empty, okT: cr.total.got === cr.std.subjectTotal, okB: !cr.basic.over };
  }
  const nameTail = (c, after) => { const i = c.lastIndexOf(' '); return `${i > 0 ? esc(c.slice(0, i + 1)) : ''}<span class="ps-nw">${esc(i > 0 ? c.slice(i + 1) : c)}${after}</span>`; };
  const semHead = (M, k) => { const st = M && M.st[k]; return `${Core.semName(k)}${st && st.fixed.length ? `<small class="pc-fx">지정: ${st.fixed.map(x => `${esc(x.c)} ${x.cr}`).join(' · ')}</small>` : ''}`; };
  /* 반 결과 CSV(2026-12-07 선생님: 과목 선택 정보만, 학과 정보는 빼고): 학생 한 줄, 학기 칸 안에서 교과마다 줄 바꿈
   * 번호·이름·제출 시각 | 학기 4칸 | 일반·진로·융합 선택 학점 | 교과 이수 학점 | 국·수·영 학점 | 기준 확인 | 지난 회차와 달라진 과목 | 공동 교육과정 */
  const csvTime = iso => { const d = new Date(iso); return isNaN(d) ? String(iso || '') : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  function csvClass(list, M) {
    const head = ['번호', '이름', '제출 시각', ...SEM4.map(Core.semName), '일반 선택 학점', '진로 선택 학점', '융합 선택 학점', `교과 이수 학점(기준 ${M ? M.std.subjectTotal : 174})`, `국·수·영 학점(${M ? M.std.basicMax : 81} 이하)`, '기준 확인', '지난 회차와 달라진 과목', '공동 교육과정'];
    return [head].concat(list.map(s => {
      const P = classPick(M, s);
      if (!P) return [s.번호, s.이름, s.progress ? '미제출(고르는 중)' : '미제출', ...SEM4.map(() => ''), '', '', '', '', '', '', '', ''];
      const { cr, by } = P;
      const bad = [P.okT ? '' : `이수 학점 ${cr.total.got}`, P.okB ? '' : `국수영 ${cr.basic.got}`, P.empty ? `빈 칸 ${P.empty}` : ''].filter(Boolean);
      return [s.번호, s.이름, csvTime(s.sub.at), ...P.texts, by.일반, by.진로, by.융합, cr.total.got, cr.basic.got, bad.length ? '확인 필요: ' + bad.join(', ') : '맞음', P.chg.join(' / '), s.sub.joint || ''];
    }));
  }
  function printClass(list, round, M) {
    const today = new Date(), day = `${today.getFullYear()}. ${today.getMonth() + 1}. ${today.getDate()}.`;
    const head = SEM4.map(k => `<th class="pc-sem">${semHead(M, k)}</th>`).join('');
    const rows = list.map(s => {
      const who = `<td class="pc-no">${s.번호}</td><td class="pc-nm">${esc(s.이름)}<small>${s.sub ? fmtTime(s.sub.at) : s.progress ? '고르는 중' : '시작 안 함'}</small></td>`;
      const P = classPick(M, s);
      if (!P) return `<tr class="pc-none">${who}<td colspan="${SEM4.length + 6}">미제출</td></tr>`;
      const { cr, by } = P;
      return `<tr>${who}${P.cells.map(h => `<td>${h}</td>`).join('')}<td class="pc-n">${by.일반 || '–'}</td><td class="pc-n">${by.진로 || '–'}</td><td class="pc-n">${by.융합 || '–'}</td><td class="pc-n${P.okT ? '' : ' pc-bad'}">${cr.total.got}${P.okT ? '' : ' ✖'}</td><td class="pc-n${P.okB ? '' : ' pc-bad'}">${cr.basic.got}${P.okB ? '' : ' ✖'}</td><td></td></tr>`;
    }).join('');
    const anyPrev = list.some(s => s.sub && s.prev);
    doPrint(`<style>@page{size:A4 landscape;margin:9mm 10mm}</style><div class="pclass">
      <div class="pc-top"><h1>${ST.grade}학년 ${ST.cls}반 선택과목 결과</h1><span>${Core.schoolYear()}학년도 · ${esc(round)} · 뽑은 날 ${day} · 제출 ${list.filter(s => s.sub).length} / ${list.length}명</span></div>
      <table class="pc-t"><colgroup><col class="pc-c1"><col class="pc-c2">${SEM4.map((k, i) => i < 3 ? `<col class="pc-s${i + 1}">` : '<col>').join('')}<col class="pc-cn"><col class="pc-cn"><col class="pc-cn"><col class="pc-cm"><col class="pc-cm"><col class="pc-ck"></colgroup>
        <thead><tr><th rowspan="2">번호</th><th rowspan="2">이름</th><th colspan="${SEM4.length}">학생이 고른 과목(교과별로 묶음 · 숫자 = 학점)</th><th colspan="3">선택 학점(2·3학년)</th><th rowspan="2">교과 이수<br><small>기준 ${M.std.subjectTotal}</small></th><th rowspan="2">국·수·영<br><small>${M.std.basicMax} 이하</small></th><th rowspan="2">확인</th></tr>
        <tr>${head}<th>일반</th><th>진로</th><th>융합</th></tr></thead>
        <tbody>${rows}</tbody></table>
      <p class="pc-lg"><b class="pc-gl">사회</b> 교과 &nbsp; <i class="ps-tg">진</i> 진로 선택 &nbsp; <i class="ps-tg">융</i> 융합 선택 &nbsp; 표시 없음 = 일반 선택 &nbsp; 숫자 = 학점${anyPrev ? ' &nbsp; <span class="pc-c pc-chg">밑줄</span> = 지난 회차와 바뀐 과목' : ''} &nbsp;·&nbsp; 선택 학점 = 2·3학년에 학생이 고른 과목만 더한 학점 · 교과 이수 = 1~3학년 학교 지정 과목까지 모두 더한 학점(창의적 체험활동 제외) · 기준을 벗어나면 ✖</p>
    </div>`);
  }
  function printEach(list, round, M) {
    const today = new Date(), day = `${today.getFullYear()}. ${today.getMonth() + 1}. ${today.getDate()}.`;
    // 확인서는 A4 세로: 인쇄 칸 안에 @page를 함께 넣어(다음에 반 결과를 뽑으면 칸이 바뀌어 다시 가로) 앞에 빈 쪽이 생기지 않게
    doPrint('<style>@page{size:A4 portrait;margin:8mm 10mm}</style>' + (list.filter(s => s.sub).map(s => sheetPage(s, round, M, day)).join('') || '<p>제출한 학생이 없어요.</p>'));
  }
  /* 학생별 선택과목 확인서(담임 출력물, A4 세로 한 장, 2026-12-07 선생님 요청 시안)
   * 교과(군) × 학년·학기 표에 학교 지정 / 학생이 고른 과목(굵게)과 일반·진로·융합, 학점을 넣고
   * 아래 줄에 학기마다 지정·선택(일반·진로·융합) 학점, 그 밑에 기준 확인·학생 자기 확인·학부모 확인란
 * 2026-12-07 선생님 의견: 가정통신문처럼 위에 학교 교표·학교 이름, 희망 진로 칸과 맨 아래 ※ 문장은 뺌, 확인 문구는 '~습니다' */
  const SHEET_ROWS = [['국어', ['국어']], ['수학', ['수학']], ['영어', ['영어']], ['사회(역사·도덕 포함)', ['사회']], ['과학', ['과학']], ['체육', ['체육']], ['예술', ['예술']], ['정보·제2외국어·교양', null]];
  const TYPE_TAG = { 공통: '공', 진로: '진', 융합: '융' };
  const ALL6 = ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2'];
  function sheetPage(s, round, M, day) {
    const S = Core.makeState(M, { openFrom: '2-1', picks: Core.fromSems(s.sub.sems) }), cr = Core.credits(M, S);
    const d = s.prev ? Core.diffSems(s.prev.sems, s.sub.sems) : {};
    const rowOf = g => { const i = SHEET_ROWS.findIndex(r => r[1] && r[1].includes(g)); return i < 0 ? SHEET_ROWS.length - 1 : i; };
    const typeOf = c => (M.C[c] || {}).t || '일반';
    // 칸마다 [과목, 학점, 지정?, 유형, 바뀜?]  · 잠긴 학기에 기록 없는 고르기 칸(1학년 교양 등)은 'A·B 중 택1'로
    const cell = {}, foot = { fixed: {}, 일반: {}, 진로: {}, 융합: {} }, rowSum = {};
    const put = (k, ri, item, cr2, kind) => {
      (cell[ri + '|' + k] = cell[ri + '|' + k] || []).push(item);
      rowSum[ri] = (rowSum[ri] || 0) + cr2;
      const key = kind === 'fixed' ? 'fixed' : (item.t === '공통' ? '일반' : item.t);
      foot[key][k] = (foot[key][k] || 0) + cr2;
    };
    for (const k of ALL6) {
      const st = M.st[k], sm = cr.sems[k]; if (!st) continue;
      sm.rows.forEach(r => { const g = (M.C[r.c] || {}).g, plus = ((d[k] || {}).plus || []).includes(r.c); put(k, rowOf(g), { c: r.c, cr: r.cr, fx: r.kind === 'fixed', t: typeOf(r.c), chg: plus }, r.cr, r.kind === 'fixed' ? 'fixed' : 'pick'); });
      if (!sm.open && !sm.record) st.blocks.forEach(b => {
        const gs = [...new Set(b.items.map(c => (M.C[c] || {}).g))], ts = [...new Set(b.items.map(typeOf))];
        put(k, gs.length === 1 ? rowOf(gs[0]) : SHEET_ROWS.length - 1, { c: `${b.items.join('·')} 중 택${b.pick}`, cr: b.cr * b.pick, fx: false, t: ts.length === 1 ? ts[0] : '일반', any: true }, b.cr * b.pick, 'pick');
      });
    }
    const chip = x => `<span class="ps-c ${x.fx ? 'ps-fx' : 'ps-pk'}${x.chg ? ' ps-chg' : ''}${x.any ? ' ps-any' : ''}">${esc(x.c)}<span class="ps-nw">${TYPE_TAG[x.t] ? `<i class="ps-tg">${TYPE_TAG[x.t]}</i>` : ''}<em>${x.cr}</em></span></span>`;
    const body = SHEET_ROWS.map(([nm], ri) => `<tr><th scope="row">${esc(nm)}</th>${ALL6.map(k => { const xs = cell[ri + '|' + k] || []; const e = ri === SHEET_ROWS.length - 1 && cr.sems[k] && cr.sems[k].empty ? `<span class="ps-c ps-emp">빈 칸 ${cr.sems[k].empty}</span>` : ''; return `<td>${xs.map(chip).join('')}${e}</td>`; }).join('')}<td class="ps-n">${rowSum[ri] || ''}</td></tr>`).join('');
    const sum = o => ALL6.reduce((a, k) => a + (o[k] || 0), 0);
    const frow = (label, o, cls = '') => `<tr class="${cls}"><th scope="row">${label}</th>${ALL6.map(k => `<td class="ps-n">${o[k] || '–'}</td>`).join('')}<td class="ps-n">${sum(o) || '–'}</td></tr>`;
    const tot = {}; ALL6.forEach(k => { tot[k] = cr.sems[k] ? cr.sems[k].got : 0; });
    const empty = ALL6.reduce((a, k) => a + (cr.sems[k] ? cr.sems[k].empty : 0), 0);
    const ok = b => `<b class="ps-ok">${b ? '✔' : '✖'}</b>`;
    return `<div class="psheet">
      <div class="ps-hd"><img class="ps-logo" src="img/school-logo.png" alt=""><span class="ps-sch">광주인성고등학교</span><span class="ps-meta">${Core.schoolYear()}학년도 · ${esc(round)}<br>${day}</span></div>
      <h1>선택과목 신청 확인서</h1>
      <table class="ps-me"><tbody><tr><th>학년</th><td>${ST.grade}</td><th>반</th><td>${ST.cls}</td><th>번호</th><td>${s.번호}</td><th>이름</th><td class="ps-nm">${esc(s.이름)}</td><th>제출</th><td>${fmtTime(s.sub.at)}</td></tr></tbody></table>
      <h2>1. 학년·학기별 과목과 이수 학점</h2>
      <table class="ps-t"><colgroup><col class="ps-c0">${ALL6.map(() => '<col>').join('')}<col class="ps-cn"></colgroup>
        <thead><tr><th rowspan="2">교과(군)</th><th colspan="2">1학년</th><th colspan="2">2학년</th><th colspan="2">3학년</th><th rowspan="2">학점<br>합계</th></tr>
        <tr>${ALL6.map(k => `<th>${k[2]}학기</th>`).join('')}</tr></thead>
        <tbody>${body}</tbody>
        <tfoot>${frow('학교 지정', foot.fixed)}${frow('선택 · 일반', foot.일반)}${frow('선택 · 진로', foot.진로)}${frow('선택 · 융합', foot.융합)}${frow('학기 학점', tot, 'ps-tt')}</tfoot></table>
      <p class="ps-lg"><span class="ps-c ps-fx">보통 글씨</span> = 학교 지정 &nbsp; <span class="ps-c ps-pk">굵은 글씨</span> = 학생이 고른 과목 &nbsp; <i class="ps-tg">진</i> 진로 선택 &nbsp; <i class="ps-tg">융</i> 융합 선택 &nbsp; <i class="ps-tg">공</i> 공통 &nbsp; 표시 없음 = 일반 선택 &nbsp; 숫자 = 학점${s.prev ? ' &nbsp; <span class="ps-c ps-chg">밑줄</span> 지난 회차와 바뀐 과목' : ''}<br>1학년 교양(○·○ 중 택1)은 이미 들었거나 듣는 중인 과목입니다. 창의적 체험활동 ${cr.std.activity || 18}학점은 표에 넣지 않았습니다.${s.sub.joint ? `<br>공동 교육과정(학생이 적은 계획): <b>${esc(s.sub.joint)}</b> ${Core.jointCredits(s.sub.joint)}학점` : ''}</p>
      <h2>2. 기준 확인</h2>
      <table class="ps-chk"><tbody><tr>
        <td>${ok(cr.total.got === cr.std.subjectTotal)} 교과 이수 학점 <b>${cr.total.got}</b> / 기준 ${cr.std.subjectTotal}학점</td>
        <td>${ok(!cr.basic.over)} 국어·수학·영어 합 <b>${cr.basic.got}</b>학점 (기준 ${cr.basic.max}학점 이하)</td>
        <td>${ok(!empty)} ${empty ? `빈 칸 <b>${empty}</b>개` : '빈 칸 없음'}</td></tr></tbody></table>
      <h2>3. 확인</h2>
      <div class="ps-sign">
        <section><h3>학생 자기 확인</h3><ul>
          <li>☐ 위 표의 과목이 내가 고른 과목과 같습니다.</li>
          <li>☐ 앞 학기에 들어야 하는 과목(예: 화학 → 물질과 에너지) 순서를 확인했습니다.</li>
          <li>☐ 희망 진로에 필요한 과목을 확인했습니다.</li>
          <li>☐ 바꾸려면 학교가 정한 기간에 다시 신청해야 한다는 것을 알고 있습니다.</li></ul>
          <p class="ps-dt">확인한 날 &nbsp;20______년 ______월 ______일</p>
          <p class="ps-sg">학생 &nbsp;<u>${esc(s.이름)}</u>&nbsp; (서명) ____________</p></section>
        <section><h3>학부모 확인</h3><p>자녀의 선택과목 신청 내용을 확인했습니다.</p>
          <p class="ps-op">의견(있으면)</p><div class="ps-opbox"></div>
          <p class="ps-dt">확인한 날 &nbsp;20______년 ______월 ______일</p>
          <p class="ps-sg">보호자 &nbsp;____________&nbsp; (서명) ____________</p></section>
      </div>
    </div>`;
  }
  function download(name, rows) {
    const csv = '﻿' + rows.map(r => r.map(v => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ───── 학년 집계: 과목별 신청 인원 ───── */
  async function vStats() {
    view().innerHTML = `<section class="win"><h2>${ic('list-check', '#ffe08a')} 학년 집계</h2><p class="note">불러오는 중…</p></section>`;
    let r; try { r = await API.staff('classView', { grade: ST.grade, cls: 0 }); } catch (e) { return fail(e); }
    const list = r.students, subs = list.filter(s => s.sub), st = r.settings || {}, minN = +st.최소인원 || 0;
    const M = list.length ? model(list[0].입학년도) : null;
    const byCls = {}; list.forEach(s => { const c = byCls[s.반] = byCls[s.반] || { n: 0, d: 0 }; c.n++; if (s.sub) c.d++; });
    const count = {}; subs.forEach(s => SEM4.forEach(k => semList(s.sub.sems, k).forEach(c => { count[k + '|' + c] = (count[k + '|' + c] || 0) + 1; })));
    const blocks = M ? M.stages.filter(s => SEM4.includes(s.key)).map(s => s.blocks.map(b => `<h3>${s.name} · 블록 ${esc(b.id)} (${b.pick}과목 고르기)</h3><table class="stable"><tbody>${b.items.map(c => { const n = count[s.key + '|' + c] || 0; return `<tr><td>${esc(c)}</td><td class="c" style="width:6em">${n}명</td><td style="width:45%"><span class="bar" style="width:100%"><i style="width:${subs.length ? n / subs.length * 100 : 0}%"></i></span>${minN && n < minN ? ' <small class="chg">최소 인원 미만</small>' : ''}</td></tr>`; }).join('')}</tbody></table>`).join('')).join('') : '';
    view().innerHTML = `<section class="win"><h2>${ic('list-check', '#ffe08a')} ${ST.grade}학년 집계</h2>${ST.role === 'class' ? '' : `<label class="note">학년 <select class="txt" id="pg">${[1, 2, 3].map(g => `<option ${g === ST.grade ? 'selected' : ''}>${g}</option>`).join('')}</select></label>`}
      <p>제출 ${subs.length} / ${list.length}명</p>
      <div class="scroll"><table class="stable"><thead><tr><th>반</th>${Object.keys(byCls).map(c => `<th class="c">${c}반</th>`).join('')}</tr></thead><tbody><tr><td>제출/인원</td>${Object.values(byCls).map(c => `<td class="c">${c.d}/${c.n}</td>`).join('')}</tr></tbody></table></div></section>
      <section class="win light pxbox">${blocks || '<p>편성표가 없어요.</p>'}<p class="note">제출한 학생의 마지막 제출본 기준. ${minN ? `최소 개설 인원 ${minN}명.` : '최소 개설 인원은 회차·설정에서 정해요.'}</p>
      <div class="row"><button class="pxbtn" type="button" id="pStats">${ic('printer', '#1a1230')} 인쇄</button><button class="pxbtn plain" type="button" id="cStats">CSV로 받기</button></div></section>`;
    bindPicker();
    $('#cStats').onclick = () => download(`${ST.grade}학년_과목별_신청인원.csv`, [['학기', '블록', '고를 과목 수', '과목', '신청 인원', '최소 개설 인원']].concat(M ? M.stages.filter(s => SEM4.includes(s.key)).flatMap(s => s.blocks.flatMap(b => b.items.map(c => [s.name, b.id, b.pick, c, count[s.key + '|' + c] || 0, minN || '']))) : []));
    $('#pStats').onclick = () => doPrint(`<h1>${ST.grade}학년 과목별 신청 인원 (${Core.schoolYear()}학년도)</h1><p>제출 ${subs.length}/${list.length}명</p>` + (M ? M.stages.filter(s => SEM4.includes(s.key)).map(s => s.blocks.map(b => `<p><b>${s.name} 블록 ${esc(b.id)}</b> (${b.pick}과목)</p><table><tbody>${b.items.map(c => `<tr><td>${esc(c)}</td><td>${count[s.key + '|' + c] || 0}명</td></tr>`).join('')}</tbody></table>`).join('')).join('') : ''));
  }

  /* ───── 코드 쪽지 ───── */
  async function vCodes() {
    view().innerHTML = `<section class="win"><h2>${ic('key', '#ffe08a')} 코드 쪽지</h2>${picker(false)}<p class="note">불러오는 중…</p></section>`; bindPicker();
    let r; try { r = await API.staff('codes', { grade: ST.grade, cls: ST.cls }); } catch (e) { return fail(e); }
    const list = r.list || [];
    view().innerHTML = `<section class="win"><h2>${ic('key', '#ffe08a')} ${ST.grade}학년 ${ST.cls}반 코드 쪽지</h2>${picker(false)}
      <p class="note">학생마다 비밀 코드가 달라요. 잘라서 나눠 주세요. 코드는 다른 친구에게 보여 주지 않도록 알려 주세요.</p>
      <div class="row"><button class="pxbtn" type="button" id="pSlip">${ic('printer', '#1a1230')} 쪽지 인쇄</button></div>
      <div class="scroll" style="margin-top:12px"><table class="stable"><thead><tr><th>학번</th><th>이름</th><th>코드</th>${ST.role === 'admin' ? '<th></th>' : ''}</tr></thead><tbody>${list.map(s => `<tr><td>${esc(s.학번)}</td><td>${esc(s.이름)}</td><td><b>${esc(s.코드)}</b></td>${ST.role === 'admin' ? `<td><button class="pxbtn sm plain" type="button" data-reset="${esc(s.학번)}">새 코드</button></td>` : ''}</tr>`).join('') || '<tr><td colspan="4">학생이 없어요</td></tr>'}</tbody></table></div></section>`;
    bindPicker();
    $('#pSlip').onclick = () => doPrint(`<div>${list.map(s => `<div class="slip">인성 과목선택 가이드<br>${SITE}<br>학번 <b>${esc(s.학번)}</b> ${esc(s.이름)}<br>비밀 코드 <b>${esc(s.코드)}</b></div>`).join('')}</div>`);
    view().onclick = async e => {
      const b = e.target.closest('[data-reset]'); if (!b) return;
      if (!confirm(`${b.dataset.reset} 학생의 코드를 새로 만들까요? 예전 코드로는 못 들어와요.`)) return;
      try { const x = await API.staff('adminResetCode', { 학번: b.dataset.reset }); toast(`새 코드: ${x.코드 || '(체험 모드)'}`); vCodes(); } catch (err) { toast(err.message); }
    };
  }

  /* ───── 자료 올리기 ───── */
  const KIND = { plan: '편성표', courses: '과목 카드', majors: '표준학과', rules: '권장과목', roster: '명렬표', taken: '이수내역(실제로 들은 과목)', rounds: '회차·설정' };
  const HEADS = {
    plan: ['입학년도', '학기', '블록', '택', '학점', '과목', '교과', '유형', '선수과목'],
    courses: ['과목', '교과', '유형', '아이콘', '한줄소개', '배우는것', '키우는능력', '선수과목', '선생님한마디', '출처'],
    majors: ['학과ID', '학과명', '계열', '아이콘', '한줄소개', '대학에서배우는것', '졸업후', '이런학생', '주요교과목', '관련직업', '진출분야', '관련자격', '커리어넷학과코드', '출처'],
    rules: ['학과ID', '학과명', '기준대학', '연도', '구분', '과목', '출처'],
    roster: ['학번', '이름', '상태'],
  };
  function vUpload() {
    view().innerHTML = `<section class="win"><h2>${ic('upload', '#ffe08a')} 자료 올리기</h2>
      <p class="note">엑셀(.xlsx)이나 CSV를 올리면 브라우저에서 읽어 종류를 알아보고, 미리 보기·검사 뒤 [반영]하면 구글 시트에 저장돼요(이전 자료는 남겨 되돌릴 수 있음). 원본 파일은 서버로 가지 않아요.</p>
      <label class="drop" id="drop">파일을 여기에 끌어다 놓거나 눌러서 고르기<br><small>명렬표 · 편성표 · 과목 카드 · 표준학과 · 권장과목 · 나이스 교과학습발달상황(이수내역) · 여러 개 한 번에</small><input type="file" id="fin" multiple accept=".xlsx,.csv,.xls,.hwp,.hwpx,.pdf" hidden></label>
      <div class="row" style="margin-top:14px"><span class="note">빈 양식 받기:</span>${Object.keys(HEADS).map(k => `<button class="pxbtn sm plain" type="button" data-tpl="${k}">${KIND[k]}</button>`).join('')}</div>
      ${API.DEMO ? '<div class="box info">체험 모드: 읽기·검사는 되지만 시트에는 저장하지 않아요.</div>' : ''}</section>
      <div id="cards"></div>
      <section class="win"><h2>${ic('history', '#ffe08a')} 이수내역을 마지막 제출본으로 채우기</h2>
        <p class="note">변경 회차(예: 2학년 2학기부터 다시 고르기)를 열기 전에, 이미 들은 학기를 학생들의 마지막 제출본으로 채워요. 나이스 엑셀을 올리면 그 기록이 먼저예요.</p>
        <div class="row"><label class="note">입학년도 <input class="txt" id="tkY" value="${(App.getBoot().settings || {}).학년도 - 1 || ''}" style="width:6em"></label><label class="note">이 학기까지 <select class="txt" id="tkU">${['1-2', '2-1', '2-2', '3-1'].map(k => `<option value="${k}" ${k === '2-1' ? 'selected' : ''}>${Core.semName(k)}</option>`).join('')}</select></label><button class="pxbtn" type="button" id="tkGo">채우기</button></div></section>`;
    const fin = $('#fin'), drop = $('#drop');
    fin.onchange = () => addFiles([...fin.files]);
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('on'); };
    drop.ondragleave = () => drop.classList.remove('on');
    drop.ondrop = e => { e.preventDefault(); drop.classList.remove('on'); addFiles([...e.dataTransfer.files]); };
    view().onclick = async e => {
      const t = e.target.closest('[data-tpl]'); if (t) return template(t.dataset.tpl);
      const ap = e.target.closest('[data-apply]'); if (ap) return apply(+ap.dataset.apply);
      const rm = e.target.closest('[data-drop]'); if (rm) { ST.files.splice(+rm.dataset.drop, 1); cards(); return; }
      if (e.target.id === 'tkGo') {
        try { const r = await API.staff('adminTakenFromSubs', { year: +$('#tkY').value, upto: $('#tkU').value }); toast(r.summary || '채웠어요', 4000); } catch (err) { toast(err.message, 4000); }
      }
    };
    cards();
  }
  function template(k) {
    const ex = { plan: ['2027', '2학년 1학기', 'A', '4', '3', '물리학', '과학', '일반', ''], roster: ['10101', '체험학생', '재학'] }[k];
    download(`양식_${KIND[k]}.csv`, ex ? [HEADS[k], ex] : [HEADS[k]]);
  }
  async function addFiles(files) {
    for (const f of files) {
      const card = { name: f.name, status: '읽는 중…' }; ST.files.push(card); cards();
      try { const book = await Xlsx.readFile(f); Object.assign(card, detect(book)); }
      catch (e) { card.error = /[가-힣]/.test(e.message) ? e.message : `파일을 읽지 못했어요. 다른 프로그램에서 열려 있거나 클라우드에만 있는 파일이면, 기기에 저장한 뒤 다시 올려 주세요. (${e.name || e.message})`; }
      card.status = ''; cards();
    }
  }
  function headerAt(rows, need) {
    for (let i = 0; i < Math.min(rows.length, 12); i++) { const r = (rows[i] || []).map(v => String(v).replace(/\s/g, '')); if (need.every(n => n.split('|').some(x => r.includes(x)))) return { i, h: r }; }
    return null;
  }
  const objRows = (rows, hd) => rows.slice(hd.i + 1).filter(r => r && r.some(v => String(v).trim())).map(r => { const o = {}; hd.h.forEach((h, j) => { if (h) o[h] = String(r[j] == null ? '' : r[j]).trim(); }); return o; });
  function detect(book) {
    const neis = Xlsx.readNeis(book.sheets);
    if (neis) return checkTaken({ kind: 'taken', rows: neis });
    for (const sh of book.sheets) {
      const r = sh.rows;
      let hd;
      if ((hd = headerAt(r, ['학기', '블록', '과목']))) return checkPlan({ kind: 'plan', rows: objRows(r, hd) }, book.name);
      if ((hd = headerAt(r, ['학과ID', '기준대학', '구분', '과목']))) return checkSimple({ kind: 'rules', rows: objRows(r, hd) }, ['학과ID', '구분', '과목']);
      if ((hd = headerAt(r, ['학과ID', '학과명', '계열']))) return checkSimple({ kind: 'majors', rows: objRows(r, hd) }, ['학과ID', '학과명']);
      if ((hd = headerAt(r, ['과목', '한줄소개']))) return checkSimple({ kind: 'courses', rows: objRows(r, hd) }, ['과목']);
    }
    const ro = parseRoster(book);
    if (ro) return ro;
    return { error: '어떤 자료인지 알아보지 못했어요. 첫 줄(머리글)이 양식과 같은지 확인해 주세요.' };
  }
  function checkSimple(c, need) {
    c.warn = [];
    c.rows.forEach((r, i) => need.forEach(k => { if (!r[k]) c.warn.push(`${i + 2}번째 줄: '${k}' 칸이 비어 있음`); }));
    if (c.kind === 'courses' || c.kind === 'majors') { const key = c.kind === 'courses' ? '과목' : '학과ID', seen = {}; c.rows.forEach(r => { if (seen[r[key]]) c.warn.push(`'${r[key]}'이(가) 두 번 있음`); seen[r[key]] = 1; }); }
    if (c.kind === 'rules') c.rows.forEach((r, i) => { if (!/^(핵심|권장|추천|택\s*\d+)$/.test(r['구분'] || '')) c.warn.push(`${i + 2}번째 줄: 구분 '${r['구분']}'은(는) 핵심·권장·추천·택n 중 하나여야 함`); });
    return c;
  }
  function checkPlan(c, fileName) {
    const B = App.getBoot();
    const years = [...new Set(c.rows.map(r => r['입학년도']).filter(Boolean))];
    c.year = years[0] || ((String(fileName).match(/(20\d{2})/) || [])[1]) || '';
    if (!years.length) c.rows.forEach(r => { r['입학년도'] = c.year; });
    c.years = years.length ? years : [c.year];
    const M = Core.buildModel({ plan: c.rows, courses: B.data.courses }, { year: c.years.length === 1 ? c.year : '' });
    const chk = Core.checkPlan(M, B.data.courses.map(r => r['과목']));
    c.warn = (c.year ? [] : ['입학년도를 모르겠어요. 입학년도 칸을 채우거나 파일 이름에 넣어 주세요(예: 2027 편성표.xlsx)']).concat(chk.warn);
    c.info = `입학년도 ${c.years.join(', ') || '?'} · 학기별 학점 ${Core.SEMS.map(k => `${k} ${chk.sems[k].planned}`).join(' / ')} · 합계 ${chk.total}`;
    return c;
  }
  function checkTaken(c) {
    c.warn = []; c.info = `${c.rows.length}명 · 학기마다 실제로 들은 과목`;
    const B = App.getBoot().data, names = new Set(B.courses.map(r => r['과목']).concat(B.plan.map(r => r['과목'])));
    // 나이스 과목명은 띄어쓰기가 다를 수 있어 공식 이름으로 맞춤
    const key = x => String(x).replace(/[\s·ㆍ]/g, ''), off = {}; names.forEach(n => { off[key(n)] = n; });
    c.rows.forEach(s => Object.keys(s.sems).forEach(k => { s.sems[k] = s.sems[k].map(x => off[key(x)] || x); }));
    const unknown = new Set(); c.rows.forEach(s => Object.values(s.sems).forEach(l => l.forEach(x => { if (!names.has(x)) unknown.add(x); })));
    if (unknown.size) c.warn.push(`과목 탭에 없는 이름 ${unknown.size}개(띄어쓰기 차이일 수 있음): ${[...unknown].slice(0, 12).join(', ')}`);
    c.rows = c.rows.flatMap(s => Object.entries(s.sems).map(([k, l]) => ({ 학번: s.학번, 이름: s.이름, 학기: k, 과목: l.join('/') })));
    return c;
  }
  // 명렬표: 리로 회원목록(아이디·학번·이름) / 학년 전체 명렬표(반이 열) / 학번·이름 표
  function parseRoster(book) {
    const baseY = +((String(book.name).match(/(20\d{2})/) || [])[1]) || +(App.getBoot().settings || {}).학년도 || new Date().getFullYear();
    const list = [], warn = [];
    const t = v => String(v == null ? '' : v).trim();
    for (const sh of book.sheets) {
      const hd = headerAt(sh.rows, ['이름|성명', '학번|번호']);
      if (hd) {
        const H = hd.h, ci = k => H.findIndex(h => k.split('|').includes(h));
        const cId = ci('아이디|학생코드'), cHb = ci('학번'), cB = ci('반'), cN = ci('번호'), cG = ci('학년'), cName = ci('이름|성명'), cS = ci('상태|학적|구분|비고');
        const sg = (String(sh.name).match(/([1-3])\s*학년/) || [])[1];
        sh.rows.slice(hd.i + 1).forEach((row, j) => {
          if (!row) return;
          const nm = t(row[cName]); if (!nm) return;
          if (cS >= 0 && /교사|선생|교직원|교원|학부모|관리자|강사/.test(t(row[cS]))) return;
          let g = 0, b = 0, n = 0;
          const hb = cHb >= 0 ? t(row[cHb]).replace(/\D/g, '') : '';
          if (/^\d{5}$/.test(hb)) { g = +hb[0]; b = +hb.slice(1, 3); n = +hb.slice(3); }
          else if (cB >= 0 && cN >= 0) { g = cG >= 0 ? +t(row[cG]) : +(sg || 0); b = +t(row[cB]); n = +t(row[cN]); }
          if (!(g >= 1 && g <= 3) || !b || !n) { warn.push(`${sh.name} ${hd.i + j + 2}번째 줄 ${nm}: 학년·반·번호를 읽지 못함`); return; }
          const id = cId >= 0 ? t(row[cId]) : '', im = id.match(/^(\d{2})-\d{5}$/);
          list.push({ 학번: `${g}${pad(b)}${pad(n)}`, 학년: g, 반: b, 번호: n, 이름: nm.replace(/\s+/g, ''), 아이디: im ? id : '', 입학년도: im ? 2000 + +im[1] : baseY - g + 1, 상태: cS >= 0 ? t(row[cS]).replace(/^재학(생)?$/, '') : '' });
        });
        continue;
      }
      // 학년 전체 명렬표: 머리 줄 '1반 2반 …', 첫 열 번호
      let hi = -1, cols = {};
      for (let i = 0; i < Math.min(sh.rows.length, 12); i++) { const cc = {}; let k = 0; (sh.rows[i] || []).forEach((v, c) => { const m = t(v).match(/^(\d{1,2})\s*반$/); if (m) { cc[c] = +m[1]; k++; } }); if (k >= 2) { hi = i; cols = cc; break; } }
      if (hi < 0) continue;
      const title = book.name + ' ' + sh.name + ' ' + sh.rows.slice(0, hi).map(r => (r || []).map(t).join(' ')).join(' ');
      const gm = title.match(/([1-3])\s*학년/); if (!gm) { warn.push(`${sh.name}: 몇 학년 명렬인지 모르겠어요(제목에 'N학년')`); continue; }
      const first = Math.min(...Object.keys(cols).map(Number));
      sh.rows.slice(hi + 1).forEach(row => {
        if (!row) return; let no = 0;
        for (let c = 0; c < first; c++) { const v = t(row[c]); if (/^\d{1,2}$/.test(v)) { no = +v; break; } }
        if (!no) return;
        Object.keys(cols).forEach(c => { const raw = t(row[c]); if (!raw) return; const m = raw.match(/^(.+?)\s*\((.+)\)\s*$/); const g = +gm[1], b = cols[c];
          list.push({ 학번: `${g}${pad(b)}${pad(no)}`, 학년: g, 반: b, 번호: no, 이름: (m ? m[1] : raw).replace(/\s+/g, ''), 아이디: '', 입학년도: baseY - g + 1, 상태: m ? m[2].trim() : '' }); });
      });
    }
    if (!list.length) return null;
    const seen = {}; list.forEach(s => { if (seen[s.학번]) warn.push(`학번 ${s.학번}이(가) 두 번(${seen[s.학번]}, ${s.이름})`); seen[s.학번] = s.이름; });
    const byG = {}; list.forEach(s => { byG[s.학년] = (byG[s.학년] || 0) + 1; });
    return { kind: 'roster', rows: list, warn, info: `학년도 ${baseY} · ${Object.entries(byG).map(([g, n]) => `${g}학년 ${n}명`).join(', ')} · 새 학생에게만 코드를 만들고, 이미 있는 학생 코드는 그대로 둬요. 명렬에서 빠진 학생은 '명렬 밖'으로 표시(지우지 않음).` };
  }
  function cards() {
    const box = $('#cards'); if (!box) return;
    box.innerHTML = ST.files.map((c, i) => {
      if (c.status) return `<section class="win"><p>${esc(c.name)} — ${esc(c.status)}</p></section>`;
      if (c.error) return `<section class="win"><h2>${esc(c.name)}</h2><div class="box warn">${esc(c.error)}</div><button class="pxbtn sm plain" type="button" data-drop="${i}">치우기</button></section>`;
      const head = c.rows.length ? Object.keys(c.rows[0]) : [];
      return `<section class="win light pxbox"><h2>${esc(c.name)} <span class="badge gold">${KIND[c.kind]}</span> <span class="badge">${c.rows.length}줄</span>${c.done ? ' <span class="badge ok">반영함</span>' : ''}</h2>
        ${c.info ? `<p class="note">${esc(c.info)}</p>` : ''}
        ${c.warn && c.warn.length ? `<div class="box warn"><b>확인할 것 ${c.warn.length}</b><ul>${c.warn.slice(0, 15).map(w => `<li>${esc(w)}</li>`).join('')}${c.warn.length > 15 ? `<li>… ${c.warn.length - 15}개 더</li>` : ''}</ul></div>` : '<div class="box ok">검사 통과</div>'}
        <div class="preview"><table class="stable"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${c.rows.slice(0, 8).map(r => `<tr>${head.map(h => `<td>${esc(c.kind === 'roster' && h === '이름' ? r[h][0] + '○' + r[h].slice(2) : r[h])}</td>`).join('')}</tr>`).join('')}</tbody></table>${c.rows.length > 8 ? `<p class="note">… ${c.rows.length - 8}줄 더</p>` : ''}</div>
        <div class="row">${c.done ? '' : `<button class="pxbtn" type="button" data-apply="${i}">반영(시트에 저장)</button>`}<button class="pxbtn plain" type="button" data-drop="${i}">치우기</button></div>
        ${c.result ? `<div class="box ok">${esc(c.result)}</div>` : ''}</section>`;
    }).join('');
  }
  async function apply(i) {
    const c = ST.files[i]; if (!c || c.done) return;
    const msg = c.kind === 'plan' ? `입학년도 ${(c.years || []).join(', ')} 편성표를 바꿀까요? 이 입학년도 학생들이 다음에 들어올 때 새 편성표를 써요(고른 과목 중 없어진 것은 빠짐).`
      : c.kind === 'roster' ? '명렬표를 반영할까요? 새 학생 코드가 만들어지고, 이미 있는 학생 코드는 그대로예요.'
      : c.kind === 'taken' ? '이수내역을 반영할까요? 변경 회차에서 이 학기들이 잠겨요.' : `${KIND[c.kind]} 탭을 이 파일로 바꿀까요?`;
    if (c.warn && c.warn.length && !confirm(`확인할 것이 ${c.warn.length}개 있어요. 그래도 반영할까요?`)) return;
    if (!confirm(msg + '\n(이전 자료는 남아서 [기록]에서 되돌릴 수 있어요)')) return;
    try { const r = await API.staff('adminImport', { kind: c.kind, rows: c.rows, fileName: c.name, years: c.years }); c.done = true; c.result = r.summary || '반영했어요'; if (c.kind !== 'roster' && c.kind !== 'taken') { API.LS.del('iq-data'); await App.loadBoot(); } cards(); }
    catch (e) { toast(e.message, 5000); }
  }

  /* ───── 회차·설정 ───── */
  async function adminGet() { ST.admin = await API.staff('adminGet'); return ST.admin; }
  async function vSettings() {
    view().innerHTML = '<section class="win"><p>불러오는 중…</p></section>';
    let a; try { a = await adminGet(); } catch (e) { return fail(e); }
    const s = a.settings || {}, rounds = a.rounds || [];
    const dt = v => v ? String(v).slice(0, 16) : '';
    view().innerHTML = `<section class="win"><h2>${ic('settings', '#ffe08a')} 회차</h2>
      <p class="note">학생이 들어오면 자기 입학년도의 <b>가장 아래 회차</b>를 써요. '시작 학기'가 2학년 1학기가 아니면 변경 회차예요: 그 앞 학기는 이수내역(없으면 마지막 제출본)으로 잠기고 그 학기부터 다시 골라요. 열림·마감 밖에서는 둘러보기만 돼요(비우면 늘 열림).</p>
      <div class="scroll"><table class="stable" id="rt"><thead><tr><th>회차 이름</th><th>입학년도</th><th>시작 학기</th><th>열림</th><th>마감</th><th></th></tr></thead><tbody>
      ${rounds.map(r => roundRow(r, dt)).join('')}</tbody></table></div>
      <div class="row" style="margin-top:10px"><button class="pxbtn sm plain" type="button" id="addR">회차 더하기</button></div></section>
      <section class="win"><h2>${ic('settings', '#ffe08a')} 기준</h2><div class="kv">
        <label for="s1">학년도</label><input class="txt" id="s1" value="${esc(s.학년도 || '')}" style="width:7em">
        <label for="s2">교과 기준 학점</label><input class="txt" id="s2" value="${esc(s.교과기준 || 174)}" style="width:7em">
        <label for="s3">기초(국·수·영) 상한</label><input class="txt" id="s3" value="${esc(s.기초상한 || 81)}" style="width:7em">
        <label for="s4">창체 학점</label><input class="txt" id="s4" value="${esc(s.창체 || 18)}" style="width:7em">
        <label for="s5">최소 개설 인원</label><input class="txt" id="s5" value="${esc(s.최소인원 || '')}" style="width:7em"></div>
      <div class="row" style="margin-top:14px"><button class="pxbtn" type="button" id="saveS">저장</button></div></section>`;
    $('#addR').onclick = () => { $('#rt tbody').insertAdjacentHTML('beforeend', roundRow({ 이름: '', 입학년도: s.학년도 || '', 시작학기: '2-1' }, dt)); };
    $('#rt').onclick = e => { const b = e.target.closest('[data-delr]'); if (b) b.closest('tr').remove(); };
    $('#saveS').onclick = async () => {
      const rs = [...document.querySelectorAll('#rt tbody tr')].map(tr => { const q = s2 => tr.querySelector(s2).value.trim(); return { 이름: q('.r1'), 입학년도: q('.r2'), 시작학기: q('.r3'), 열림: q('.r4'), 마감: q('.r5') }; }).filter(r => r.이름 && r.입학년도);
      const ns = { 학년도: $('#s1').value.trim(), 교과기준: $('#s2').value.trim(), 기초상한: $('#s3').value.trim(), 창체: $('#s4').value.trim(), 최소인원: $('#s5').value.trim() };
      try { await API.staff('adminSettings', { settings: ns, rounds: rs }); toast('저장했어요'); API.LS.del('iq-data'); await App.loadBoot(); } catch (e) { toast(e.message, 4000); }
    };
  }
  const roundRow = (r, dt) => `<tr><td><input class="txt r1" value="${esc(r.이름)}" placeholder="예: 1차 선택" style="width:10em"></td><td><input class="txt r2" value="${esc(r.입학년도)}" style="width:5em"></td>
    <td><select class="txt r3">${['2-1', '2-2', '3-1', '3-2'].map(k => `<option value="${k}" ${r.시작학기 === k ? 'selected' : ''}>${Core.semName(k)}</option>`).join('')}</select></td>
    <td><input class="txt r4" type="datetime-local" value="${esc(dt(r.열림))}"></td><td><input class="txt r5" type="datetime-local" value="${esc(dt(r.마감))}"></td><td><button class="pxbtn sm plain" type="button" data-delr>빼기</button></td></tr>`;

  /* ───── 교사 코드 ───── */
  async function vStaffCodes() {
    view().innerHTML = '<section class="win"><p>불러오는 중…</p></section>';
    let a; try { a = await adminGet(); } catch (e) { return fail(e); }
    const list = a.staffCodes || [];
    view().innerHTML = `<section class="win"><h2>${ic('key', '#ffe08a')} 교사 코드</h2>
      <p class="note">담임 코드는 자기 반만, 학년부 코드는 그 학년 전체를 봐요. 코드는 시트가 아니라 앱스 스크립트 속성에 저장돼요. 새로 만들면 예전 코드는 못 써요.</p>
      <div class="row"><label class="note">학년 <select class="txt" id="cg">${[1, 2, 3].map(g => `<option>${g}</option>`).join('')}</select></label><label class="note">반 수 <input class="txt" id="cn" value="10" style="width:5em"></label>
      <button class="pxbtn" type="button" id="mk">이 학년 코드 만들기(담임 + 학년부)</button></div>
      <div class="scroll" style="margin-top:12px"><table class="stable"><thead><tr><th>누구</th><th>코드</th></tr></thead><tbody>${list.map(c => `<tr><td>${c.role === 'class' ? `${c.grade}학년 ${c.cls}반 담임` : c.role === 'grade' ? `${c.grade}학년부` : '관리자'}</td><td><b>${esc(c.code)}</b></td></tr>`).join('') || '<tr><td colspan="2">아직 없어요</td></tr>'}</tbody></table></div>
      <button class="pxbtn plain" type="button" id="pc2">${ic('printer', '#1a1230')} 인쇄</button></section>`;
    $('#mk').onclick = async () => {
      const g = +$('#cg').value, n = +$('#cn').value;
      if (!confirm(`${g}학년 담임 ${n}명 + 학년부 코드를 새로 만들까요? 이 학년의 예전 코드는 못 쓰게 돼요.`)) return;
      try { await API.staff('adminStaffCodes', { grade: g, classes: n }); toast('만들었어요'); vStaffCodes(); } catch (e) { toast(e.message, 4000); }
    };
    $('#pc2').onclick = () => doPrint(`<h1>교사 코드</h1>${list.map(c => `<div class="slip">인성 과목선택 가이드 교사 화면<br>${SITE} → 교사 코드로 들어가기<br>${c.role === 'class' ? `${c.grade}학년 ${c.cls}반 담임` : `${c.grade}학년부`}<br>코드 <b>${esc(c.code)}</b></div>`).join('')}`);
  }

  /* ───── 기록 ───── */
  async function vLog() {
    view().innerHTML = '<section class="win"><p>불러오는 중…</p></section>';
    let a; try { a = await adminGet(); } catch (e) { return fail(e); }
    view().innerHTML = `<section class="win"><h2>${ic('history', '#ffe08a')} 가져오기 기록</h2>
      <p class="note">자료를 반영할 때마다 한 줄씩 남아요. [되돌리기]는 그 반영 바로 전 자료로 되돌려요(명렬표는 코드가 그대로라 되돌리지 않아요).</p>
      <div class="scroll"><table class="stable"><thead><tr><th>때</th><th>누가</th><th>종류</th><th>파일</th><th>줄</th><th>내용</th><th></th></tr></thead><tbody>${(a.log || []).map(l => `<tr><td>${fmtTime(l.at)}</td><td>${esc(l.who || '')}</td><td>${esc(KIND[l.kind] || l.kind)}</td><td>${esc(l.file || '')}</td><td class="c">${l.n || ''}</td><td>${esc(l.summary || '')}</td><td>${l.undo ? `<button class="pxbtn sm plain" type="button" data-undo="${esc(l.id)}">되돌리기</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="7">아직 없어요</td></tr>'}</tbody></table></div>
      <p class="note">명렬 ${a.counts ? a.counts.명렬 || 0 : 0}명</p></section>`;
    view().onclick = async e => {
      const b = e.target.closest('[data-undo]'); if (!b) return;
      if (!confirm('이 반영 전 자료로 되돌릴까요?')) return;
      try { const r = await API.staff('adminUndo', { id: b.dataset.undo }); toast(r.summary || '되돌렸어요'); API.LS.del('iq-data'); await App.loadBoot(); vLog(); } catch (err) { toast(err.message, 4000); }
    };
  }

  window.Staff = { start };
})();
