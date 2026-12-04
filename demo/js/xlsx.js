/* 엑셀(.xlsx)·CSV 읽기 — 라이브러리 없이 브라우저 안에서만(원본 파일은 서버로 가지 않음).
 * xlsx = zip 안의 XML. 성적 분석 프로그램(NeisGrade.html)의 방법을 옮김.
 * 결과: { name, sheets: [{ name, rows: [[칸 글자, ...], ...] }] }  (빈 칸은 '') */
(function () {
  'use strict';
  function zipDir(u8) {
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), n = u8.length; let e = -1;
    for (let i = n - 22; i >= 0 && i > n - 22 - 65536; i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) return null;
    const cnt = dv.getUint16(e + 10, true), out = {}, td = new TextDecoder('utf-8'); let p = dv.getUint32(e + 16, true);
    for (let i = 0; i < cnt && p + 46 <= n && dv.getUint32(p, true) === 0x02014b50; i++) {
      const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
      out[td.decode(u8.subarray(p + 46, p + 46 + nl))] = { m: dv.getUint16(p + 10, true), c: dv.getUint32(p + 20, true), o: dv.getUint32(p + 42, true) };
      p += 46 + nl + xl + cl;
    }
    return out;
  }
  async function zipText(u8, d) {
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), s = d.o + 30 + dv.getUint16(d.o + 26, true) + dv.getUint16(d.o + 28, true);
    let raw = u8.subarray(s, s + d.c);
    if (d.m === 8) raw = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    return new TextDecoder('utf-8').decode(raw);
  }
  const unx = s => s.replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, (_, k) => ({ lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[k] || String.fromCodePoint(k[1] === 'x' ? parseInt(k.slice(2), 16) : +k.slice(1))));
  const plain = x => x.replace(/<(\/?)\w+:/g, '<$1');
  const tText = x => { let s = ''; x.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').replace(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g, (_, t) => { s += unx(t); }); return s; };
  const colNo = a => { let n = 0; for (let i = 0; i < a.length; i++) n = n * 26 + a.charCodeAt(i) - 64; return n; };

  async function readXlsx(u8) {
    const dir = zipDir(u8); if (!dir) throw new Error('엑셀 파일이 아니에요(.xlsx로 저장해 주세요)');
    // 시트 이름: workbook.xml + 관계 파일
    const names = {};
    if (dir['xl/workbook.xml'] && dir['xl/_rels/workbook.xml.rels']) {
      const wb = plain(await zipText(u8, dir['xl/workbook.xml'])), rel = plain(await zipText(u8, dir['xl/_rels/workbook.xml.rels']));
      const tgt = {}; rel.replace(/<Relationship\b([^>]*)\/?>/g, (_, a) => { const id = (a.match(/\bId="([^"]+)"/) || [])[1], t = (a.match(/\bTarget="([^"]+)"/) || [])[1]; if (id && t) tgt[id] = t.replace(/^\/?(xl\/)?/, 'xl/'); });
      wb.replace(/<sheet\b([^>]*)\/?>/g, (_, a) => { const nm = (a.match(/\bname="([^"]*)"/) || [])[1], id = (a.match(/\b(?:r:)?id="([^"]+)"/) || [])[1]; if (id && tgt[id]) names[tgt[id]] = unx(nm || ''); });
    }
    const files = Object.keys(dir).filter(k => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a, b) => +a.match(/\d+/)[0] - +b.match(/\d+/)[0]);
    const ss = [];
    if (dir['xl/sharedStrings.xml']) plain(await zipText(u8, dir['xl/sharedStrings.xml'])).replace(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>|<si\s*\/>/g, (_, x) => { ss.push(x ? tText(x) : ''); });
    const out = [];
    for (const f of files) {
      const xml = plain(await zipText(u8, dir[f])), rows = [];
      xml.replace(/<row\b([^>]*)>([\s\S]*?)<\/row>/g, (_, at, body) => {
        const rn = +((at.match(/\br="(\d+)"/) || [])[1] || rows.length + 1), r = [];
        body.replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, (_2, a, v) => {
          if (!v) return;
          const ref = (a.match(/\br="([A-Z]+)\d+"/) || [])[1], t = (a.match(/\bt="(\w+)"/) || [])[1], x = (v.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/) || [])[1];
          let s;
          if (t === 's') s = ss[+x] || ''; else if (t === 'inlineStr') s = tText(v); else { s = x == null ? '' : unx(x); if ((!t || t === 'n') && /^-?\d+(\.\d+)?(E[+-]?\d+)?$/i.test(s)) s = String(+s); }
          if (ref) r[colNo(ref) - 1] = String(s).trim();
        });
        rows[rn - 1] = Array.from(r, v => v || '');
      });
      out.push({ name: names[f] || f.replace(/^.*\//, ''), rows: Array.from(rows, r => r || []) });
    }
    return out;
  }

  async function readFile(file) {
    const name = file.name || '';
    if (/\.xls$/i.test(name)) throw new Error(`${name}: 예전 엑셀(.xls)은 못 읽어요. 엑셀에서 '다른 이름으로 저장 → Excel 통합 문서(.xlsx)'로 저장해 주세요.`);
    if (/\.(hwp|hwpx|pdf)$/i.test(name)) throw new Error(`${name}: 한글·PDF 표는 바로 못 읽어요. 빈 양식(엑셀)에 옮겨 적어 올려 주세요.`);
    const u8 = new Uint8Array(await file.arrayBuffer());
    if (/\.csv$/i.test(name) || /\.txt$/i.test(name)) {
      let text = new TextDecoder('utf-8').decode(u8);
      if (text.includes('�')) { try { text = new TextDecoder('euc-kr').decode(u8); } catch (e) {} }   // 엑셀이 저장한 한글 CSV
      return { name, sheets: [{ name, rows: Core.parseCSV(text) }] };
    }
    return { name, sheets: await readXlsx(u8) };
  }

  /* 나이스 '교과학습발달상황' 엑셀 → 학생마다 실제로 들은 과목(학기별) */
  const ns = s => String(s == null ? '' : s).replace(/\s+/g, '');
  function readNeis(sheets) {
    const isNeis = sheets.some(sh => sh.rows.slice(0, 12).some(r => r.some(c => /교과학습발달상황/.test(ns(c)))));
    if (!isNeis) return null;
    const by = {}, order = [];
    sheets.forEach(sh => {
      let kl = null, cols = null, st = null, g = null, sem = null;
      sh.rows.forEach(row => {
        const t = row.map((v, i) => [i, ns(v), v]).filter(c => c[1]);
        let m;
        for (const c of t) if ((m = c[1].match(/^([1-3])학년(\d{1,2})반$/))) { if (!kl || kl.g !== +m[1] || kl.b !== +m[2]) { kl = { g: +m[1], b: +m[2] }; cols = null; st = null; g = sem = null; } }
        if (t.length === 1 && /^<.{2,20}>$/.test(t[0][1])) { cols = null; st = null; g = sem = null; return; }
        const has = k => t.some(c => c[1] === k);
        if (has('번호') && has('과목') && (has('성명') || has('이름'))) {
          cols = t.map(c => ({ x: c[0], key: /^(성명|이름)$/.test(c[1]) ? '성명' : /^(이수)?(학점|단위)(수)?$/.test(c[1]) ? '학점' : c[1] })).sort((a, b) => a.x - b.x); return;
        }
        if (!cols || !kl || t.some(c => c[1] === '/') || t.some(c => /^이수(학점|단위)합계$/.test(c[1]))) return;
        const v = {}; t.forEach(c => { let h = null; cols.forEach(k => { if (k.x <= c[0]) h = k; }); if (h && v[h.key] == null) v[h.key] = c; });
        const at = k => v[k] ? v[k][1] : '';
        if (/^\d{1,2}$/.test(at('번호')) && at('성명')) {
          const id = `${kl.g}${String(kl.b).padStart(2, '0')}${String(+at('번호')).padStart(2, '0')}`;
          if (!by[id]) { by[id] = { 학번: id, 이름: at('성명'), sems: {} }; order.push(id); }
          if (st !== by[id]) { st = by[id]; g = sem = null; }
        }
        if (!st || !at('과목')) return;
        if (/^[1-3]$/.test(at('학년')) && +at('학년') !== g) { g = +at('학년'); sem = null; }
        if (/^[12]$/.test(at('학기'))) sem = +at('학기');
        if (!g || !sem) return;
        const subj = String(v['과목'][2]).replace(/\s*\n\s*/g, '').replace(/\s+/g, ' ').trim();
        const k = `${g}-${sem}`; (st.sems[k] = st.sems[k] || []);
        if (!st.sems[k].includes(subj)) st.sems[k].push(subj);
      });
    });
    return order.map(id => by[id]);
  }

  window.Xlsx = { readFile, readXlsx, readNeis };
})();
