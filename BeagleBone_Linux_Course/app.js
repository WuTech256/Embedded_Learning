/* Giao diện khóa học: điều hướng, terminal, board ảo, khối luyện tập. */
(function () {
'use strict';
const S = window.SIM;
const $ = (q, r) => (r || document).querySelector(q);
const $$ = (q, r) => Array.from((r || document).querySelectorAll(q));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
window.esc = esc;

/* ---------- lưu tiến độ ---------- */
const KEY = 'ldd-bbb-course-v1';
let ST = { done: {}, quiz: {}, mis: {}, cards: {}, cz: {}, last: null };
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) ST = Object.assign(ST, s); } catch (e) { /* không có localStorage */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) { /* bỏ qua */ } };

/* ==========================================================================
   Helper để viết bài học
   ========================================================================== */
const KW = {
  c: 'static|int|void|char|unsigned|signed|long|short|const|struct|return|if|else|for|while|do|switch|case|break|continue|default|goto|sizeof|enum|typedef|union|extern|volatile|inline|bool',
  sh: 'sudo|insmod|rmmod|lsmod|modinfo|dmesg|cat|echo|ls|cd|make|scp|ssh|dd|tail|head|grep|export|mkdir|cp|mv|chmod|apt-get|git|dtc|tee|minicom|sync|reboot|wget|tar|unzip|hexdump|mknod|modprobe|iptables|route',
  dts: 'compatible|status|reg|label|model|target|__overlay__|pinctrl-names|pinctrl-0|pinctrl-single,pins',
  make: 'obj-m|obj-y|all|clean|help|host|ARCH|CROSS_COMPILE|KERN_DIR|PWD'
};
function hl(src, lang) {
  lang = lang || 'c';
  if (lang === 'text') return esc(src);
  const kw = KW[lang] || '';
  const parts = [
    lang === 'sh' || lang === 'make' ? '(#[^\\n]*)' : '(\\/\\*[\\s\\S]*?\\*\\/|\\/\\/[^\\n]*)',
    '("(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\')',
    lang === 'c' || lang === 'dts' ? '(^[ \\t]*#\\s*\\w+)' : '(^[$#] )',
    '\\b(0x[0-9a-fA-F]+|\\d+)\\b',
    kw ? '(?<![\\w-])(' + kw + ')(?![\\w-])' : '(\\b\\B)',
    lang === 'c' ? '\\b(__init|__exit|__user|THIS_MODULE|[A-Z][A-Z0-9_]{2,})\\b' : lang === 'dts' ? '(&[\\w-]+|[\\w-]+:(?=\\s))' : '(\\b\\B)',
    lang === 'c' ? '\\b([a-zA-Z_]\\w*)(?=\\s*\\()' : '(\\b\\B)'
  ];
  const re = new RegExp(parts.join('|'), 'gm');
  const cls = ['tk-c', 'tk-s', 'tk-p', 'tk-n', 'tk-k', 'tk-t', 'tk-f'];
  let out = '', last = 0, m;
  while ((m = re.exec(src))) {
    if (m[0] === '') { re.lastIndex++; continue; }
    out += esc(src.slice(last, m.index));
    const g = m.slice(1).findIndex(x => x !== undefined);
    out += '<span class="' + (lang === 'sh' && g === 2 ? 'tk-pr' : cls[g]) + '">' + esc(m[0]) + '</span>';
    last = m.index + m[0].length;
  }
  return out + esc(src.slice(last));
}
const fixRaw = s => s.replace(/\$\\\{/g, '${').replace(/^\n/, '').replace(/\s+$/, '');
window.H = {
  esc, hl,
  code: (src, title, lang) => { src = fixRaw(src); return '<div class="code"><div class="ch"><span>' + esc(title || (lang || 'c').toUpperCase()) + '</span><button type="button" data-copy>Copy</button></div><pre><code>' + hl(src, lang || 'c') + '</code></pre></div>'; },
  sh: (src, title) => H.code(src, title || 'Terminal', 'sh'),
  run: (...cmds) => '<div class="runs">' + cmds.map(c => '<button type="button" class="run" data-run="' + esc(c) + '">' + esc(c) + '</button>').join('') + '</div>',
  box: (kind, title, html) => '<div class="box ' + kind + '">' + (title ? '<p class="bt">' + title + '</p>' : '') + html + '</div>',
  note: (t, h) => H.box('note', t, h),
  warn: (t, h) => H.box('warn', t, h),
  board: (h, t) => H.box('board', t || 'Trên board thật', h),
  pc: (h, t) => H.box('pc', t || 'Không có board? Làm trên PC Linux', h),
  defs: list => '<dl class="box def">' + list.map(([t, d]) => '<dt>' + t + '</dt><dd>' + d + '</dd>').join('') + '</dl>',
  steps: list => '<ol class="steps">' + list.map(x => '<li>' + x + '</li>').join('') + '</ol>',
  flow: list => '<div class="flow">' + list.map((x, i) => (i ? '<div class="ar">→</div>' : '') + '<div>' + x + '</div>').join('') + '</div>',
  table: (head, rows, cls) => '<div class="scroll"><table class="' + (cls || '') + '"><thead><tr>' + head.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map(c => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>',
  W: (name, opts) => '<div class="w" data-w="' + name + '" data-o="' + esc(JSON.stringify(opts || {})) + '"></div>',
  figure: (svg, cap) => '<figure class="fig-svg">' + svg + (cap ? '<figcaption>' + cap + '</figcaption>' : '') + '</figure>',
  fig: (svg, cap) => '<figure>' + svg + (cap ? '<figcaption>' + cap + '</figcaption>' : '') + '</figure>',
  toc: list => '<nav class="toc">' + list.map(([id, t]) => '<a href="#" data-jump="' + id + '">' + t + '</a>').join('') + '</nav>'
};
window.LESSONS = [];

/* ==========================================================================
   Terminal
   ========================================================================== */
const T = { busy: false, stop: false, reader: null, hi: -1, draft: '' };
let termEl, inEl, promptEl, inRow;
function termLine(content, cls) {
  const d = document.createElement('div');
  d.className = 'l' + (cls ? ' ' + cls : '');
  if (Array.isArray(content)) content.forEach(([t, c]) => { const s = document.createElement('span'); if (c) s.className = c; s.textContent = t; d.appendChild(s); });
  else d.textContent = content;
  termEl.insertBefore(d, inRow);
  while (termEl.childElementCount > 1500) termEl.removeChild(termEl.firstChild);
  termEl.scrollTop = termEl.scrollHeight;
  return d;
}
let rawLine = null;
function termRaw(s) {
  const parts = s.split('\n');
  parts.forEach((p, i) => {
    if (!rawLine) rawLine = termLine('');
    rawLine.textContent += p;
    if (i < parts.length - 1) rawLine = null;
  });
  termEl.scrollTop = termEl.scrollHeight;
}
const io = {
  out: x => { rawLine = null; termLine(x); },
  raw: termRaw,
  err: x => { rawLine = null; termLine(x, 'e'); },
  hint: x => { rawLine = null; termLine(x, 'h'); },
  clear: () => { $$('.l', termEl).forEach(n => n.remove()); rawLine = null; },
  readLine: () => new Promise(r => { T.reader = r; setPrompt(); inEl.focus(); }),
  stopped: () => T.stop
};
function setPrompt() { promptEl.textContent = T.hd ? '> ' : T.reader ? (rawLine ? '' : '> ') : T.busy ? '' : S.prompt(); inRow.style.display = ''; }
/* heredoc: cat > file <<'EOF' … EOF (gõ tay, dán nhiều dòng, hoặc nút lệnh mẫu) */
const HD_RE = /<<-?\s*(['"]?)([A-Za-z_]\w*)\1/;
async function submitLine(v, fromChip) {
  if (T.hd) {
    termLine([['> ', 'p'], [v, '']]);
    if (v.trim() === T.hd.term) { const h = T.hd; T.hd = null; setPrompt(); await execLine(h.line, fromChip, h.body.length ? h.body.join('\n') + '\n' : '', h.shown); }
    else T.hd.body.push(v);
    return;
  }
  const m = HD_RE.exec(v);
  if (m) { termLine([[S.prompt(), 'p'], [v, '']]); T.hd = { line: v.replace(HD_RE, ' ').replace(/\s+$/, ''), term: m[2], body: [], shown: true }; setPrompt(); return; }
  if (!v.trim()) { termLine([[S.prompt(), 'p']]); return; }
  await execLine(v, fromChip);
}
async function execLine(line, fromChip, stdin, shown) {
  rawLine = null;
  if (!shown) termLine([[S.prompt(), 'p'], [line, '']]);
  T.busy = true; T.stop = false; setPrompt();
  try { await S.exec(line, io, stdin); } catch (e) { io.err('lỗi mô phỏng: ' + e.message); console.error(e); }
  rawLine = null;
  T.busy = false; T.reader = null; setPrompt();
  if (!fromChip) inEl.focus();
}
const NEEDS_ROOT = /^(insmod|rmmod|dmesg -C|dd |reboot|mknod)|>\s*\/(dev|sys|proc)\/|^cat \/dev\/(pcd|pcdev)|^\.\/(lcd_app|unload_all)|^tee /;
let chipQueue = Promise.resolve();
window.runCmds = function (cmds) {
  openLab();
  chipQueue = chipQueue.then(async () => {
    if (T.busy) { T.stop = true; await new Promise(r => setTimeout(r, 120)); }
    for (const c of cmds) {
      if (!T.hd && S.user !== 'root' && NEEDS_ROOT.test(c)) { await execLine('sudo -s', true); io.hint('Lệnh sau cần quyền root nên đã tự chạy "sudo -s" (trên board thật bạn cũng làm như vậy).'); }
      await submitLine(c, true);
    }
  });
};
function initTerm() {
  termEl = $('#term');
  inRow = document.createElement('div'); inRow.className = 'in';
  promptEl = document.createElement('span'); promptEl.className = 'p';
  inEl = document.createElement('input'); inEl.id = 'termin'; inEl.setAttribute('aria-label', 'Nhập lệnh cho BeagleBone ảo');
  inEl.autocomplete = 'off'; inEl.spellcheck = false; inEl.autocapitalize = 'off';
  inRow.append(promptEl, inEl); termEl.appendChild(inRow);
  termLine('Debian GNU/Linux 12 beaglebone ttyS0  ·  BeagleBone Black ảo  ·  kernel ' + S.KVER, 'h');
  termLine('Đây là cổng serial (như minicom). Gõ "help" để xem lệnh. Bấm các nút ▸ trong bài để chạy lệnh mẫu.');
  setPrompt();
  termEl.addEventListener('click', e => { if (!window.getSelection().toString()) inEl.focus(); });
  inEl.addEventListener('keydown', async e => {
    if (e.key === 'Enter') {
      const v = inEl.value; inEl.value = '';
      if (T.reader) { termRaw(v + '\n'); rawLine = null; const r = T.reader; T.reader = null; setPrompt(); r(v); return; }
      if (T.busy) return;
      T.hi = -1;
      submitLine(v);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (!S.hist.length) return;
      e.preventDefault();
      if (T.hi === -1) { T.draft = inEl.value; T.hi = S.hist.length; }
      T.hi = Math.max(0, Math.min(S.hist.length, T.hi + (e.key === 'ArrowUp' ? -1 : 1)));
      inEl.value = T.hi === S.hist.length ? T.draft : S.hist[T.hi];
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const r = S.complete(inEl.value);
      inEl.value = r.line;
      if (r.list.length) { termLine([[S.prompt(), 'p'], [inEl.value, '']]); termLine(r.list.join('  ')); }
    } else if (e.key === 'c' && e.ctrlKey && T.hd && !T.busy) {
      termLine([['> ', 'p'], [inEl.value + '^C', '']]); inEl.value = ''; T.hd = null; setPrompt();
    } else if (e.key === 'c' && e.ctrlKey) {
      if (T.busy) { T.stop = true; if (T.reader) { const r = T.reader; T.reader = null; r(''); } termRaw('^C\n'); rawLine = null; }
      else if (!window.getSelection().toString()) { termLine([[S.prompt(), 'p'], [inEl.value + '^C', '']]); inEl.value = ''; }
    } else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); io.clear(); }
  });
  /* dán nhiều dòng: chạy lần lượt từng dòng (hỗ trợ cả heredoc) */
  inEl.addEventListener('paste', e => {
    const t = (e.clipboardData || window.clipboardData).getData('text');
    if (!t || !/\n/.test(t.replace(/\n+$/, ''))) return;
    e.preventDefault();
    const lines = (inEl.value + t).replace(/\r/g, '').replace(/\n$/, '').split('\n');
    inEl.value = '';
    chipQueue = chipQueue.then(async () => { for (const l of lines) { if (T.busy) break; await submitLine(l, true); } inEl.focus(); });
  });
  /* Ctrl+C dừng chương trình đang chạy kể cả khi ô nhập không có focus */
  document.addEventListener('keydown', e => {
    if (e.target === inEl || (e.target.closest && e.target.closest('.nano')) || !(e.key === 'c' && e.ctrlKey) || !T.busy || window.getSelection().toString()) return;
    T.stop = true; if (T.reader) { const r = T.reader; T.reader = null; r(''); } termRaw('^C\n'); rawLine = null;
  });
  /* thông điệp kernel có level < console_loglevel được in thẳng lên console serial */
  S.on('klog', e => { if (e.l < S.printkLv[0]) { rawLine = null; termLine(S.fmtLog(e), 'k'); } });
  S.on('user', setPrompt);
}

/* ==========================================================================
   Board ảo: LED + LCD
   ========================================================================== */
function initBoard() {
  /* đánh dấu chân P8 nối LCD: P8.7 P8.39 P8.41 P8.42 P8.43 P8.44 P8.46 */
  const p8 = { '8.7': 'RS', '8.39': 'D7', '8.41': 'D5', '8.42': 'D6', '8.43': 'EN', '8.44': 'D4', '8.46': 'RW' };
  $('#hwboard').innerHTML = FIGS.board({ live: true, pins: p8 });
  const lcd = $('#lcd');
  lcd.innerHTML = '<span></span>'.repeat(32);
  $('#pins').innerHTML = Object.keys(S.LCD_PINS).map(k => '<i data-k="' + k + '">' + k + '</i>').join('');
  let raf = 0;
  const draw = () => { raf = 0; drawLCD(); };
  const sched = () => { if (!raf) raf = requestAnimationFrame(draw); };
  S.on('lcd', sched); S.on('gpio', sched); S.on('boot', sched);
  draw();
  /* LED USR0..3: theo trigger trong /sys/class/leds (heartbeat, mmc0, cpu, mmc1 mặc định);
     USR1/USR2 cũng sáng khi driver bài GPIO kéo gpio1.22/gpio1.23 lên 1 */
  const leds = [0, 1, 2, 3].map(i => $('#usr' + i));
  const gl = { 1: 'gpio1.22', 2: 'gpio1.23' };
  const prev = [];
  setInterval(() => {
    const now = Date.now();
    leds.forEach((e, i) => {
      if (!e) return;
      const g = gl[i] && S.gpio[gl[i]];
      const on = S.ledOn(i, now) || !!(g && g.dir === 'out' && g.val);
      if (on !== prev[i]) { prev[i] = on; e.setAttribute('fill', on ? '#4fb3ff' : '#1c2a33'); }
    });
  }, 50);
}
/* trình soạn thảo kiểu nano phủ lên terminal: ^O ghi, ^X thoát (hỏi Y/N nếu còn thay đổi chưa ghi) */
S.openEditor = (name, text, ro, onSave) => new Promise(done => {
  const lab = $('#lab');
  const box = document.createElement('div');
  box.className = 'nano'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Trình soạn thảo nano: ' + name);
  box.innerHTML = '<div class="nano-top"><span>GNU nano 7.2</span><b></b><span class="nano-mod"></span></div>' +
    '<textarea spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Nội dung file"></textarea>' +
    '<div class="nano-st" aria-live="polite"></div>' +
    '<div class="nano-keys"><button type="button" data-k="o"><kbd>^O</kbd> Ghi file</button><button type="button" data-k="x"><kbd>^X</kbd> Thoát</button>' +
    '<span class="nano-ask" hidden>Lưu thay đổi? <button type="button" data-k="y"><kbd>Y</kbd> Có</button><button type="button" data-k="n"><kbd>N</kbd> Không</button><button type="button" data-k="c"><kbd>^C</kbd> Hủy</button></span></div>';
  $('b', box).textContent = name;
  const ta = $('textarea', box), st = $('.nano-st', box), mod = $('.nano-mod', box), ask = $('.nano-ask', box);
  ta.value = text; ta.readOnly = !!ro;
  let saved = text;
  const dirty = () => ta.value !== saved;
  const upd = () => { mod.textContent = ro ? '[ Chỉ đọc ]' : dirty() ? 'Modified' : ''; };
  const say = t => { st.textContent = t; };
  const lines = t => t ? t.split('\n').length - (t.endsWith('\n') ? 1 : 0) : 0;
  const write = () => {
    if (ro) { say('[ File chỉ đọc: file mẫu của hệ thống, không ghi được ]'); return false; }
    let t = ta.value; if (t && !t.endsWith('\n')) t += '\n';
    saved = ta.value; onSave && onSave(t); say('[ Đã ghi ' + lines(t) + ' dòng ]'); upd(); return true;
  };
  const close = () => { box.remove(); done(); setPrompt(); inEl.focus(); };
  const exit = () => { if (!ro && dirty()) { ask.hidden = false; say('Lưu bộ đệm đã sửa? Y = có, N = không, ^C = quay lại'); return; } close(); };
  const act = k => {
    if (k === 'o') write(); else if (k === 'x') exit();
    else if (k === 'y') { write(); close(); } else if (k === 'n') close();
    else if (k === 'c') { ask.hidden = true; say(''); ta.focus(); }
  };
  box.addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (b) act(b.dataset.k); });
  box.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (!ask.hidden) {
      if (k === 'y' || k === 'n' || (k === 'c' && e.ctrlKey) || k === 'escape') { e.preventDefault(); act(k === 'escape' ? 'c' : k === 'c' ? 'c' : k); }
      return;
    }
    if (e.ctrlKey && (k === 'o' || k === 's')) { e.preventDefault(); act('o'); }
    else if (e.ctrlKey && k === 'x') { e.preventDefault(); act('x'); }
    else if (e.key === 'Tab' && !e.shiftKey && !ro) {
      e.preventDefault(); const a = ta.selectionStart; ta.setRangeText('\t', a, ta.selectionEnd, 'end'); upd();
    }
  });
  ta.addEventListener('input', () => { upd(); if (st.textContent.startsWith('[ Đã ghi')) say(''); });
  upd(); say(ro ? '[ Chỉ đọc ]' : text ? '[ Đọc ' + lines(text) + ' dòng ]' : '[ File mới ]');
  lab.appendChild(box);
  /* đợi phím Enter của dòng lệnh xử lý xong, nếu không nó lọt vào file */
  setTimeout(() => { ta.value = text; upd(); ta.focus(); ta.setSelectionRange(0, 0); ta.scrollTop = 0; }, 30);
});
/* file và thư mục người dùng tạo trên board ảo: lưu lại giữa các lần mở trang */
const FS_KEY = 'ldd-sim-fs-v1';
try { const v = JSON.parse(localStorage.getItem(FS_KEY) || 'null'); if (v) { Object.assign(S.files, v.files || {}); Object.assign(S.dirs, v.dirs || {}); } } catch (e) { /* bỏ qua */ }
let fsT = 0;
S.on('fs', () => { clearTimeout(fsT); fsT = setTimeout(() => { try { localStorage.setItem(FS_KEY, JSON.stringify({ files: S.files, dirs: S.dirs })); } catch (e) { /* đầy hoặc bị chặn */ } }, 200); });
function drawLCD() {
  const v = S.lcdView().flat();
  const cells = $$('#lcd span');
  v.forEach((c, i) => { const s = cells[i]; s.textContent = c.blockRow ? '' : c.ch; s.className = (c.blockRow ? 'blk' : '') + (c.cursor ? ' cur' : ''); });
  $$('#pins i').forEach(i => { const l = S.gpio[S.LCD_PINS[i.dataset.k]]; i.className = l && l.val ? 'hi' : ''; });
  $$('.p8m').forEach(r => { const l = S.gpio[S.LCD_PINS[r.dataset.pin]]; r.setAttribute('opacity', l && l.val ? '1' : '.35'); });
}

/* ==========================================================================
   Khối luyện tập
   ========================================================================== */
const P = {};
P.quiz = (L, list) => '<h3>Trắc nghiệm</h3>' + list.map((q, i) => {
  const id = L.id + ':q' + i;
  return '<div class="q" data-q="' + id + '" data-ok="' + q.ok + '"><p class="qt">' + (i + 1) + '. ' + q.q + '</p><div class="opts">' +
    q.a.map((a, j) => '<button type="button" data-j="' + j + '">' + a + '</button>').join('') + '</div><p class="why">' + (q.why || '') + '</p></div>';
}).join('');
P.cloze = (L, list) => '<h3>Bài tập code: điền vào chỗ trống</h3>' + list.map((c, i) => {
  const id = L.id + ':cz' + i;
  let k = 0;
  const html = esc(fixRaw(c.code)).replace(/\[\[(.+?)\]\]/g, (m, ans) => {
    const opts = ans.split('|').map(s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'"));
    const w = Math.max(...opts.map(o => o.length)) + 1;
    return '<input type="text" aria-label="ô trống ' + (++k) + '" size="' + w + '" data-a="' + esc(JSON.stringify(opts)) + '" autocomplete="off" autocapitalize="off" spellcheck="false">';
  });
  return '<div class="w cz" data-cz="' + id + '"><p class="wt">' + c.title + '</p>' + (c.desc ? '<p class="ws">' + c.desc + '</p>' : '') +
    '<pre>' + html + '</pre><div class="row"><button type="button" class="btn" data-act="check">Kiểm tra</button><button type="button" class="btn alt" data-act="show">Xem đáp án</button><span class="res"></span></div>' +
    (c.why ? '<div class="box why" style="display:none">' + c.why + '</div>' : '') + '</div>';
}).join('');
P.order = (L, list) => '<h3>Bài tập: sắp xếp đúng thứ tự</h3>' + list.map((o, i) => {
  const id = L.id + ':or' + i;
  return '<div class="w ord" data-or="' + id + '" data-items="' + esc(JSON.stringify(o.items)) + '"><p class="wt">' + o.title + '</p>' + (o.desc ? '<p class="ws">' + o.desc + '</p>' : '') +
    '<div class="grid2" style="margin:0"><div><b>Chọn lần lượt</b><div class="pool"></div></div><div><b>Thứ tự của bạn</b><div class="picked"></div></div></div>' +
    '<div class="row"><button type="button" class="btn" data-act="check">Kiểm tra</button><button type="button" class="btn alt" data-act="reset">Làm lại</button><span class="res"></span></div>' +
    (o.why ? '<div class="box why" style="display:none">' + o.why + '</div>' : '') + '</div>';
}).join('');
P.bug = (L, list) => '<h3>Bài tập: tìm dòng bị lỗi</h3>' + list.map((b, i) => {
  const id = L.id + ':bug' + i;
  const lines = fixRaw(b.code).split('\n');
  return '<div class="w bug" data-bug="' + id + '" data-bad="' + esc(JSON.stringify(b.bad)) + '"><p class="wt">' + b.title + '</p><p class="ws">Bấm vào dòng bạn nghĩ là sai.</p><pre>' +
    lines.map((l, j) => '<div data-l="' + (j + 1) + '">' + (hl(l, 'c') || ' ') + '</div>').join('') + '</pre><p class="res"></p><div class="box why" style="display:none">' + b.why + '</div></div>';
}).join('');
P.missions = (L, list) => '<h3>Nhiệm vụ trên board ảo</h3><p class="ws" style="color:var(--mute);font-size:15px">Tự gõ lệnh vào terminal bên phải. Mỗi nhiệm vụ tự đánh dấu khi bạn làm đúng.</p><ul class="mis">' + list.map((m, i) => {
  const id = L.id + ':m' + i;
  return '<li data-mis="' + id + '" class="' + (ST.mis[id] ? 'done' : '') + '"><span class="ck"></span><div>' + m.t + (m.hint ? '<details><summary style="cursor:pointer;color:var(--mute);font-size:14px">Gợi ý</summary>' + m.hint + '</details>' : '') + '</div></li>';
}).join('') + '</ul>';
P.cards = (L, list) => '<h3>Câu hỏi phỏng vấn</h3><p style="color:var(--mute);font-size:15px">Tự trả lời trong đầu (hoặc nói to) trước khi mở đáp án, rồi tự chấm. Tất cả câu hỏi được gom ở trang <a href="#on-tap">Ôn tập</a>.</p><div class="fc">' +
  list.map((c, i) => cardHTML(L.id + ':c' + i, c)).join('') + '</div>';
function cardHTML(id, c) {
  const r = ST.cards[id];
  return '<div class="card' + (r === 'k' ? ' known' : '') + '" data-card="' + id + '"><button type="button" aria-expanded="false"><span class="tag">' + (c.lv || 'cơ bản') + '</span><span>' + c.q + '</span></button><div class="ans">' + c.a +
    '<div class="rate"><button type="button" data-r="k" class="' + (r === 'k' ? 'sel' : '') + '">Đã nhớ</button><button type="button" data-r="u" class="' + (r === 'u' ? 'sel' : '') + '">Cần ôn lại</button></div></div></div>';
}
function pracHTML(L) {
  const p = L.prac || {};
  let h = '';
  if (p.missions) h += P.missions(L, p.missions);
  if (p.quiz) h += P.quiz(L, p.quiz);
  if (p.cloze) h += P.cloze(L, p.cloze);
  if (p.order) h += P.order(L, p.order);
  if (p.bug) h += P.bug(L, p.bug);
  if (p.cards) h += P.cards(L, p.cards);
  return h ? '<section class="prac" id="luyen-tap"><h2>Luyện tập</h2>' + h + '<div class="row" style="margin-top:20px"><button type="button" class="btn" data-act="done">' + (ST.done[L.id] ? 'Đã hoàn thành bài này' : 'Đánh dấu đã học xong bài') + '</button></div></section>' : '';
}
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function bindPractice(root, L) {
  /* trắc nghiệm */
  $$('.q', root).forEach(q => {
    const id = q.dataset.q, ok = +q.dataset.ok;
    const show = j => {
      $$('.opts button', q).forEach((b, k) => { b.className = k === ok ? 'ok' : k === j ? 'no' : ''; });
      q.classList.add('done');
    };
    if (ST.quiz[id] !== undefined) show(ST.quiz[id]);
    $$('.opts button', q).forEach(b => b.addEventListener('click', () => {
      const j = +b.dataset.j;
      if (q.classList.contains('done')) { q.classList.remove('done'); $$('.opts button', q).forEach(x => x.className = ''); delete ST.quiz[id]; save(); return; }
      ST.quiz[id] = j; save(); show(j); progress();
    }));
  });
  /* điền chỗ trống */
  $$('.cz', root).forEach(w => {
    const inputs = $$('input', w), res = $('.res', w), why = $('.why', w);
    const norm = s => s.replace(/\s+/g, ' ').trim();
    const check = () => {
      let good = 0;
      inputs.forEach(i => { const a = JSON.parse(i.dataset.a); const ok = a.some(x => norm(x) === norm(i.value)); i.className = ok ? 'ok' : 'no'; if (ok) good++; });
      const all = good === inputs.length;
      res.textContent = all ? 'Chính xác! ' + good + '/' + inputs.length : good + '/' + inputs.length + ' ô đúng';
      res.className = 'res ' + (all ? 'ok' : 'no');
      if (all) { ST.cz[w.dataset.cz] = true; save(); if (why) why.style.display = ''; }
    };
    $('[data-act=check]', w).addEventListener('click', check);
    $('[data-act=show]', w).addEventListener('click', () => { inputs.forEach(i => { i.value = JSON.parse(i.dataset.a)[0]; i.className = ''; }); res.textContent = 'Đây là đáp án — thử tự gõ lại không nhìn nhé.'; res.className = 'res'; if (why) why.style.display = ''; });
    inputs.forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') check(); }));
  });
  /* sắp xếp */
  $$('.ord', root).forEach(w => {
    const items = JSON.parse(w.dataset.items), pool = $('.pool', w), picked = $('.picked', w), res = $('.res', w), why = $('.why', w);
    let order = [];
    const draw = () => {
      pool.innerHTML = ''; picked.innerHTML = '';
      shuffled.forEach(it => { if (order.includes(it)) return; const b = document.createElement('button'); b.type = 'button'; b.textContent = it; b.onclick = () => { order.push(it); draw(); }; pool.appendChild(b); });
      order.forEach((it, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = (i + 1) + '. ' + it; b.onclick = () => { order.splice(i, 1); draw(); }; picked.appendChild(b); });
      res.textContent = ''; res.className = 'res';
    };
    let shuffled = shuffle(items);
    draw();
    $('[data-act=check]', w).addEventListener('click', () => {
      if (order.length < items.length) { res.textContent = 'Chọn đủ ' + items.length + ' mục đã.'; res.className = 'res no'; return; }
      let good = 0;
      $$('button', picked).forEach((b, i) => { const ok = order[i] === items[i]; b.classList.toggle('no', !ok); if (ok) good++; });
      res.textContent = good === items.length ? 'Đúng thứ tự!' : good + '/' + items.length + ' vị trí đúng (mục đỏ là sai chỗ)';
      res.className = 'res ' + (good === items.length ? 'ok' : 'no');
      if (good === items.length && why) why.style.display = '';
    });
    $('[data-act=reset]', w).addEventListener('click', () => { order = []; shuffled = shuffle(items); draw(); });
  });
  /* tìm bug */
  $$('.bug', root).forEach(w => {
    const bad = JSON.parse(w.dataset.bad), res = $('.res', w), why = $('.why', w);
    $$('pre div', w).forEach(d => d.addEventListener('click', () => {
      const n = +d.dataset.l;
      $$('pre div', w).forEach(x => x.className = '');
      if (bad.includes(n)) { d.className = 'ok'; res.textContent = 'Đúng rồi, lỗi nằm ở dòng ' + n + '.'; res.className = 'res ok'; why.style.display = ''; }
      else { d.className = 'no'; res.textContent = 'Dòng ' + n + ' không sai. Thử lại!'; res.className = 'res no'; }
    }));
  });
  /* flashcard */
  bindCards(root);
  const done = $('[data-act=done]', root);
  if (done) done.addEventListener('click', () => { ST.done[L.id] = !ST.done[L.id]; save(); done.textContent = ST.done[L.id] ? 'Đã hoàn thành bài này' : 'Đánh dấu đã học xong bài'; progress(); buildNav(); });
  checkMissions();
}
function bindCards(root) {
  $$('.card', root).forEach(c => {
    const id = c.dataset.card;
    $('button', c).addEventListener('click', () => { c.classList.toggle('open'); $('button', c).setAttribute('aria-expanded', c.classList.contains('open')); });
    $$('.rate button', c).forEach(b => b.addEventListener('click', () => {
      ST.cards[id] = b.dataset.r; save();
      $$('.rate button', c).forEach(x => x.classList.toggle('sel', x === b));
      c.classList.toggle('known', b.dataset.r === 'k');
      progress();
    }));
  });
}
/* kiểm tra nhiệm vụ sau mỗi lệnh / thay đổi */
let curLesson = null;
function checkMissions() {
  if (!curLesson || !curLesson.prac || !curLesson.prac.missions) return;
  curLesson.prac.missions.forEach((m, i) => {
    const id = curLesson.id + ':m' + i;
    if (ST.mis[id]) return;
    let ok = false; try { ok = !!m.ck(S); } catch (e) { ok = false; }
    if (ok) { ST.mis[id] = true; save(); const li = $('[data-mis="' + id + '"]'); if (li) li.classList.add('done'); progress(); }
  });
}
['cmd', 'fs', 'lcd', 'vfs'].forEach(ev => S.on(ev, () => setTimeout(checkMissions, 0)));

/* ==========================================================================
   Điều hướng
   ========================================================================== */
const PARTS = [];
function buildNav() {
  const nav = $('#nav');
  let h = '', part = null, n = 0;
  LESSONS.forEach(L => {
    if (L.part !== part) { part = L.part; h += '<p class="part">' + esc(part) + '</p>'; }
    const num = L.num === false ? '' : String(++n);
    h += '<a href="#' + L.id + '" data-id="' + L.id + '" class="' + (curLesson && curLesson.id === L.id ? 'on' : '') + '"><span class="n">' + num + '</span><span>' + esc(L.title) + '</span>' + (L.num === false ? '' : '<span class="ck' + (ST.done[L.id] ? ' done' : '') + '"></span>') + '</a>';
  });
  nav.innerHTML = h;
}
function progress() {
  const ls = LESSONS.filter(l => l.num !== false);
  const d = ls.filter(l => ST.done[l.id]).length;
  $('#prog i').style.width = (100 * d / ls.length) + '%';
  $('#progtxt').textContent = d + '/' + ls.length + ' bài';
}
window.markDone = function (id) { if (ST.done[id]) return; ST.done[id] = true; save(); progress(); buildNav(); };
function render(id) {
  const L = LESSONS.find(l => l.id === id) || LESSONS[0];
  curLesson = L;
  ST.last = L.id; save();
  const art = $('#art');
  const body = typeof L.html === 'function' ? L.html() : L.html;
  const idx = LESSONS.indexOf(L), prev = LESSONS[idx - 1], next = LESSONS[idx + 1];
  art.innerHTML = (L.hero ? '' : '<p class="kicker">' + esc(L.part) + '</p><h1>' + esc(L.title) + '</h1>' + (L.sub ? '<p class="lead">' + L.sub + '</p>' : '')) + body + pracHTML(L) +
    '<div class="navbtns">' + (prev ? '<a href="#' + prev.id + '"><small>← Bài trước</small>' + esc(prev.title) + '</a>' : '<span></span>') + (next ? '<a class="nx" href="#' + next.id + '"><small>Bài tiếp →</small>' + esc(next.title) + '</a>' : '') + '</div>';
  $('#main').scrollTop = 0;
  document.title = L.id === 'start' ? 'Linux device driver với BeagleBone' : L.title + ' · Linux device driver';
  buildNav();
  mountWidgets(art);
  bindPractice(art, L);
  if (L.after) L.after(art);
  document.body.classList.remove('navopen');
}
function mountWidgets(root) {
  $$('[data-w]', root).forEach(el => {
    const f = window.WIDGETS && window.WIDGETS[el.dataset.w];
    if (!f) { el.textContent = 'widget ' + el.dataset.w + ' chưa có'; return; }
    try { f(el, JSON.parse(el.dataset.o || '{}')); } catch (e) { console.error(e); el.textContent = 'Lỗi widget: ' + e.message; }
  });
}
function openLab() { if (window.matchMedia('(max-width:860px)').matches) document.body.classList.add('labopen'); }

/* ==========================================================================
   Trang ôn tập & thi thử (dựng từ dữ liệu của mọi bài)
   ========================================================================== */
window.reviewPage = function () {
  const all = [];
  LESSONS.forEach(L => ((L.prac && L.prac.cards) || []).forEach((c, i) => all.push({ L, c, id: L.id + ':c' + i })));
  const k = all.filter(x => ST.cards[x.id] === 'k').length;
  return '<div class="grid2"><div><div class="big">' + all.length + '</div><p>câu hỏi phỏng vấn trong khóa</p></div><div><div class="big" id="rv-k">' + k + '</div><p>câu bạn đánh dấu "Đã nhớ"</p></div></div>' +
    '<h2>Thi thử</h2><p>15 câu trắc nghiệm rút ngẫu nhiên từ tất cả các bài. Chấm điểm ngay sau khi nộp.</p><div class="w" id="exam"><button type="button" class="btn" id="exstart">Bắt đầu bài thi</button></div>' +
    '<h2>Flashcard phỏng vấn</h2><div class="filters" id="rvf"><button type="button" class="sel" data-f="all">Tất cả</button><button type="button" data-f="u">Chưa nhớ</button><button type="button" data-f="nâng cao">Nâng cao</button></div>' +
    '<div class="fc" id="rvcards">' + all.map(x => '<div data-part="' + esc(x.L.part) + '" data-lv="' + esc(x.c.lv || 'cơ bản') + '">' + cardHTML(x.id, Object.assign({}, x.c, { lv: (x.c.lv || 'cơ bản') + ' · ' + x.L.title })) + '</div>').join('') + '</div>';
};
window.reviewAfter = function (root) {
  $$('#rvf button', root).forEach(b => b.addEventListener('click', () => {
    $$('#rvf button', root).forEach(x => x.classList.toggle('sel', x === b));
    const f = b.dataset.f;
    $$('#rvcards>div', root).forEach(d => {
      const id = $('.card', d).dataset.card;
      d.style.display = f === 'all' || (f === 'u' && ST.cards[id] !== 'k') || d.dataset.lv === f ? '' : 'none';
    });
  }));
  $('#exstart', root).addEventListener('click', () => {
    const pool = [];
    LESSONS.forEach(L => ((L.prac && L.prac.quiz) || []).forEach(q => pool.push(Object.assign({ from: L.title }, q))));
    const qs = shuffle(pool).slice(0, 15);
    const ex = $('#exam', root);
    ex.innerHTML = qs.map((q, i) => '<div class="q" data-i="' + i + '"><p class="qt">' + (i + 1) + '. ' + q.q + ' <span style="font-weight:400;color:var(--mute);font-size:13px">(' + esc(q.from) + ')</span></p><div class="opts">' + q.a.map((a, j) => '<button type="button" data-j="' + j + '">' + a + '</button>').join('') + '</div><p class="why">' + (q.why || '') + '</p></div>').join('') +
      '<div class="row"><button type="button" class="btn" id="exsubmit">Nộp bài</button><span class="res" id="exres"></span></div>';
    const pick = {};
    $$('.q', ex).forEach(qd => $$('.opts button', qd).forEach(b => b.addEventListener('click', () => {
      if (qd.classList.contains('done')) return;
      pick[qd.dataset.i] = +b.dataset.j;
      $$('.opts button', qd).forEach(x => x.style.outline = x === b ? '3px solid var(--green)' : '');
    })));
    $('#exsubmit', ex).addEventListener('click', () => {
      let sc = 0;
      $$('.q', ex).forEach(qd => {
        const q = qs[+qd.dataset.i], j = pick[qd.dataset.i];
        $$('.opts button', qd).forEach((b, k) => { b.style.outline = ''; b.className = k === q.ok ? 'ok' : k === j ? 'no' : ''; });
        qd.classList.add('done'); if (j === q.ok) sc++;
      });
      const r = $('#exres', ex);
      r.textContent = 'Điểm: ' + sc + '/' + qs.length + (sc >= 12 ? ' — rất tốt!' : sc >= 8 ? ' — ổn, ôn thêm phần sai.' : ' — nên học lại các bài có câu sai.');
      r.className = 'res ' + (sc >= 8 ? 'ok' : 'no');
      $('#exsubmit', ex).textContent = 'Làm đề khác'; $('#exsubmit', ex).onclick = () => $('#exstart') ? null : (ex.innerHTML = '<button type="button" class="btn" id="exstart">Bắt đầu bài thi</button>', window.reviewAfter(root));
    });
  });
  bindCards(root);
};
window.startChapters = function () {
  const parts = [];
  LESSONS.forEach(L => { if (L.num === false) return; let p = parts.find(x => x.name === L.part); if (!p) parts.push(p = { name: L.part, ls: [] }); p.ls.push(L); });
  return '<div class="chapters">' + parts.map(p => {
    const d = p.ls.filter(l => ST.done[l.id]).length;
    return '<a href="#' + p.ls[0].id + '"><b>' + esc(p.name) + '</b><span>' + p.ls.map(l => esc(l.title)).join(' · ') + '</span><i><u style="width:' + (100 * d / p.ls.length) + '%"></u></i></a>';
  }).join('') + '</div>';
};

/* ==========================================================================
   Khởi động
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  initTerm();
  initBoard();
  buildNav();
  progress();
  const go = () => render((location.hash || '').slice(1) || ST.last || 'start');
  window.addEventListener('hashchange', go);
  go();
  document.addEventListener('click', e => {
    const r = e.target.closest('[data-run]');
    if (r) { runCmds(r.dataset.run.split('\n')); return; }
    const cp = e.target.closest('[data-copy]');
    if (cp) { const t = cp.closest('.code').querySelector('pre').textContent; navigator.clipboard && navigator.clipboard.writeText(t).then(() => { cp.textContent = 'Đã copy'; setTimeout(() => cp.textContent = 'Copy', 1200); }, () => { cp.textContent = 'Không copy được'; }); return; }
    const j = e.target.closest('[data-jump]');
    if (j) { e.preventDefault(); const t = document.getElementById(j.dataset.jump); if (t) t.scrollIntoView(); return; }
    if (e.target.closest('#nav a')) document.body.classList.remove('navopen');
  });
  $('#navbtn').addEventListener('click', () => document.body.classList.toggle('navopen'));
  $('#labbtn').addEventListener('click', () => document.body.classList.toggle('labopen'));
  $('#bt-reboot').addEventListener('click', () => { S.reboot(); S.user = 'debian'; io.clear(); termLine('Board ảo đã khởi động lại (mọi module đã gỡ, dmesg mới).', 'h'); setPrompt(); });
  $('#bt-clear').addEventListener('click', () => io.clear());
  $('#bt-hw').addEventListener('click', e => { const h = $('#hw').classList.toggle('hide'); e.currentTarget.setAttribute('aria-pressed', String(!h)); });
  $('#bt-slow').addEventListener('click', e => { S.slowMo = !S.slowMo; e.currentTarget.setAttribute('aria-pressed', String(S.slowMo)); });
  $('#bt-close').addEventListener('click', () => document.body.classList.remove('labopen'));
});
})();
