/* Hình minh họa BeagleBone Black (SVG tự vẽ): board, cách nối cáp, nút bấm, header, LED, LCD.
   Sơ đồ minh họa: vị trí các linh kiện là tương đối, hãy đối chiếu với nhãn in trên board. */
(function () {
'use strict';
const F = 'font-family="Inter,system-ui,sans-serif"';
const HF = 'font-family="Space Grotesk,system-ui,sans-serif"';
const MF = 'font-family="JetBrains Mono,ui-monospace,monospace"';
const Y = '#ffcf3a';
let UID = 0;

/* toạ độ trong hệ 400 x 260 (board: 20..380 x 20..240) */
const P = {
  eth: [6, 92, 80, 76], dc: [8, 184, 46, 24], usb: [350, 102, 48, 46], soc: [160, 96, 80, 80], emmc: [256, 112, 46, 34],
  ddr: [176, 62, 48, 22], pmic: [108, 150, 42, 24], s1: [92, 66, 16, 11], s3: [92, 86, 16, 11], s2: [318, 168, 16, 11],
  sd: [298, 182, 64, 24], mini: [24, 58, 56, 28], j1: [122, 190, 60, 12]
};
const pinXY = (hdr, n) => { const col = Math.floor((n - 1) / 2), odd = n % 2 === 1; return [116 + col * 10, hdr === 8 ? (odd ? 40 : 31) : (odd ? 222 : 213)]; };
const ring = ([x, y, w, h], pad) => '<rect x="' + (x - pad) + '" y="' + (y - pad) + '" width="' + (w + 2 * pad) + '" height="' + (h + 2 * pad) + '" rx="5" fill="none" stroke="' + Y + '" stroke-width="2.5" class="fig-hl"/>';

/* board: opts.live (id cho board ảo), opts.hl (danh sách bộ phận tô sáng), opts.leds (mảng 4 trạng thái), opts.pins ({'8.7': 'nhãn'}) */
function boardInner(o) {
  o = o || {};
  const hl = o.hl || [];
  const live = !!o.live;
  const u = ++UID;
  let s = '<defs><linearGradient id="fpcb' + u + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26302b"/><stop offset="1" stop-color="#121714"/></linearGradient>' +
    '<linearGradient id="fmet' + u + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef2f3"/><stop offset="1" stop-color="#9aa6ab"/></linearGradient></defs>';
  s += '<rect x="24" y="25" width="360" height="220" rx="26" fill="#000" opacity=".35"/>';
  s += '<rect x="20" y="20" width="360" height="220" rx="26" fill="url(#fpcb' + u + ')" stroke="#3d4843" stroke-width="1.5"/>';
  /* linh kiện mặt dưới: vẽ nét đứt */
  const dash = ([x, y, w, h], t) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3" fill="none" stroke="#8fa39a" stroke-dasharray="3 3"/><text x="' + (x + w / 2) + '" y="' + (y + h / 2 + 3) + '" fill="#a9bbb3" font-size="7.5" text-anchor="middle" ' + F + '>' + t + '</text>';
  s += dash(P.mini, 'mini USB (dưới)') + dash(P.sd, 'khe µSD (dưới)');
  /* header P8 (trên) và P9 (dưới) */
  s += '<g fill="#0a0c0b" stroke="#3b4741"><rect x="110" y="27" width="234" height="22" rx="3"/><rect x="110" y="209" width="234" height="22" rx="3"/></g>';
  let pins = '';
  for (let n = 1; n <= 46; n++) { const a = pinXY(8, n), b = pinXY(9, n); pins += '<rect x="' + (a[0] - 2.5) + '" y="' + (a[1] - 2.5) + '" width="5" height="5" rx="1"/><rect x="' + (b[0] - 2.5) + '" y="' + (b[1] - 2.5) + '" width="5" height="5" rx="1"/>'; }
  s += '<g fill="#a08d47"' + (live ? ' id="p8pins"' : '') + '>' + pins + '</g>';
  s += '<text x="352" y="42" fill="#dfe8e3" font-size="11" font-weight="600" ' + HF + '>P8</text><text x="352" y="224" fill="#dfe8e3" font-size="11" font-weight="600" ' + HF + '>P9</text>';
  s += '<text x="104" y="43" fill="#cfd8d3" font-size="7" text-anchor="end" ' + F + '>1</text><text x="104" y="34" fill="#cfd8d3" font-size="7" text-anchor="end" ' + F + '>2</text>';
  s += '<text x="104" y="225" fill="#cfd8d3" font-size="7" text-anchor="end" ' + F + '>1</text><text x="104" y="216" fill="#cfd8d3" font-size="7" text-anchor="end" ' + F + '>2</text>';
  /* chân được đánh dấu */
  Object.entries(o.pins || {}).forEach(([k, t]) => {
    const [h, n] = k.split('.').map(Number); const [x, y] = pinXY(h, n);
    s += '<rect x="' + (x - 3.5) + '" y="' + (y - 3.5) + '" width="7" height="7" rx="1.5" fill="' + Y + '"' + (live ? ' class="p8m" data-pin="' + t + '" opacity=".35"' : '') + '/>';
  });
  /* Ethernet, nguồn DC, USB host */
  const [ex, ey, ew, eh] = P.eth;
  s += '<rect x="' + ex + '" y="' + ey + '" width="' + ew + '" height="' + eh + '" rx="4" fill="url(#fmet' + u + ')" stroke="#6c777c"/><rect x="' + (ex + 6) + '" y="' + (ey + 12) + '" width="' + (ew - 22) + '" height="' + (eh - 24) + '" rx="2" fill="#1d2320"/>';
  s += '<text x="46" y="182" fill="#b8c8c0" font-size="8" text-anchor="middle" ' + F + '>Ethernet</text>';
  const [dx, dy, dw, dh] = P.dc;
  s += '<rect x="' + dx + '" y="' + dy + '" width="' + dw + '" height="' + dh + '" rx="4" fill="#15191a" stroke="#4d5655"/><circle cx="' + (dx + 14) + '" cy="' + (dy + 12) + '" r="6" fill="#2c3333" stroke="#5f6a69"/><text x="' + (dx + 34) + '" y="' + (dy + 15) + '" fill="#b8c8c0" font-size="7" text-anchor="middle" ' + F + '>5V</text>';
  const [ux, uy, uw, uh] = P.usb;
  s += '<rect x="' + ux + '" y="' + uy + '" width="' + uw + '" height="' + uh + '" rx="3" fill="url(#fmet' + u + ')" stroke="#6c777c"/><rect x="' + (ux + 8) + '" y="' + (uy + 16) + '" width="' + (uw - 14) + '" height="14" fill="#2a3036"/>';
  s += '<text x="352" y="160" fill="#b8c8c0" font-size="8" text-anchor="middle" ' + F + '>USB host</text>';
  /* chip */
  const chip = ([x, y, w, h], t, t2, big) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="4" fill="#232627" stroke="#4a5150"/><text x="' + (x + w / 2) + '" y="' + (y + h / 2 + (t2 ? -1 : 3)) + '" fill="#dde2e0" font-size="' + (big ? 11 : 7.5) + '" font-weight="' + (big ? 600 : 400) + '" text-anchor="middle" ' + (big ? HF : F) + '>' + t + '</text>' + (t2 ? '<text x="' + (x + w / 2) + '" y="' + (y + h / 2 + 12) + '" fill="#8d9692" font-size="7" text-anchor="middle" ' + F + '>' + t2 + '</text>' : '');
  s += chip(P.soc, 'AM3358', 'Cortex-A8 1 GHz', true) + chip(P.emmc, 'eMMC 4GB') + chip(P.ddr, 'DDR3 512MB') + chip(P.pmic, 'PMIC');
  /* LED USR0..3 + PWR */
  const lx = [34, 46, 58, 70];
  const ledFill = i => o.leds && o.leds[i] ? '#4fb3ff' : '#1c2a33';
  s += '<g' + (live ? ' id="leds"' : '') + '>' + lx.map((x, i) => '<circle' + (live ? ' id="usr' + i + '"' : '') + ' cx="' + x + '" cy="72" r="4.5" fill="' + ledFill(i) + '" stroke="#3b5566"/>').join('') + '</g>';
  s += '<g fill="#b8c8c0" font-size="6.5" text-anchor="middle" ' + F + '>' + lx.map((x, i) => '<text x="' + x + '" y="88">' + i + '</text>').join('') + '<text x="52" y="56" font-size="7.5">USR LED</text></g>';
  s += '<circle cx="72" cy="198" r="3.5" fill="#3aa0ff"/><text x="86" y="201" fill="#b8c8c0" font-size="6.5" ' + F + '>PWR</text>';
  /* nút */
  const btn = ([x, y, w, h], t, side) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="2.5" fill="#d9dfdc" stroke="#7d8a84"/><rect x="' + (x + 4) + '" y="' + (y + 2.5) + '" width="' + (w - 8) + '" height="' + (h - 5) + '" rx="2" fill="#2b3430"/>' +
    '<text x="' + (side === 'r' ? x + w + 4 : x - 3) + '" y="' + (y + 8) + '" fill="#eef4f1" font-size="7" font-weight="600" text-anchor="' + (side === 'r' ? 'start' : 'end') + '" ' + F + '>' + t + '</text>';
  s += btn(P.s1, 'S1 RESET', 'r') + btn(P.s3, 'S3 POWER', 'r') + btn(P.s2, 'S2 BOOT', 'l');
  /* J1 serial */
  const [jx, jy] = P.j1;
  let j = '';
  for (let i = 0; i < 6; i++) j += '<rect x="' + (jx + 4 + i * 9) + '" y="' + (jy + 2) + '" width="6" height="6" rx="1" fill="#a08d47"/>';
  s += '<rect x="' + jx + '" y="' + jy + '" width="' + P.j1[2] + '" height="' + P.j1[3] + '" rx="2" fill="#0a0c0b" stroke="#3b4741"/>' + j + '<circle cx="' + (jx + 7) + '" cy="' + (jy - 4) + '" r="2" fill="#fff"/><text x="' + (jx + P.j1[2] + 4) + '" y="' + (jy + 9) + '" fill="#eef4f1" font-size="7" font-weight="600" ' + F + '>J1 serial</text>';
  /* tô sáng */
  const H = { eth: P.eth, dc: P.dc, usb: P.usb, s1: P.s1, s2: P.s2, s3: P.s3, sd: P.sd, mini: P.mini, j1: P.j1, leds: [28, 66, 48, 12], p8: [110, 27, 234, 22], p9: [110, 209, 234, 22] };
  hl.forEach(k => { if (H[k]) s += ring(H[k], 4); });
  return s;
}
function board(o) { return '<svg viewBox="0 0 400 260" role="img" aria-label="Sơ đồ BeagleBone Black nhìn từ trên xuống">' + boardInner(o) + '</svg>'; }

/* bố cục lớn hơn: board + chú thích bên cạnh */
function boardMap() {
  const notes = [
    [P.eth, 'Ethernet: dây mạng tới router', 'l', 64],
    [P.dc, 'Giắc 5V DC (tùy chọn)', 'l', 220],
    [P.mini, 'mini USB ở mặt dưới, dưới hàng LED: nối PC', 'l', 30],
    [[28, 66, 48, 12], 'USR0–USR3: 4 LED người dùng', 't', 0],
    [P.s1, 'S1 RESET: khởi động lại', 't', 0],
    [P.s3, 'S3 POWER: bật/tắt', 't', 0],
    [P.j1, 'J1: cổng serial debug, chấm trắng = chân 1', 'b', 0],
    [P.s2, 'S2 BOOT: giữ khi cấp nguồn để boot từ thẻ', 'r', 0],
    [P.sd, 'Khe µSD ở mặt dưới', 'r', 0],
    [P.usb, 'USB host (chuột, USB…)', 'r', 0]
  ];
  return '<svg viewBox="-200 -40 800 340" role="img" aria-label="Sơ đồ BeagleBone Black có chú thích các bộ phận">' + boardInner({ hl: [] }) +
    callouts(notes) + '</svg>';
}
function callouts(notes) {
  /* chú thích trái / phải xếp theo thứ tự, trên / dưới tự dàn */
  const L = notes.filter(n => n[2] === 'l'), R = notes.filter(n => n[2] === 'r'), T = notes.filter(n => n[2] === 't'), B = notes.filter(n => n[2] === 'b');
  let s = '<g ' + F + ' font-size="11">';
  const line = (x1, y1, x2, y2) => '<path d="M' + x1 + ' ' + y1 + ' L' + x2 + ' ' + y2 + '" stroke="var(--fig-ink,#334)" stroke-width="1" fill="none"/><circle cx="' + x1 + '" cy="' + y1 + '" r="2.5" fill="' + Y + '" stroke="#000" stroke-width=".5"/>';
  L.forEach((n, i) => { const [x, y, w, h] = n[0]; const cy = y + h / 2, ty = 20 + i * 90; s += line(x + 4, cy, -10, ty) + '<text x="-14" y="' + (ty + 4) + '" text-anchor="end" fill="var(--fig-ink,#223)">' + wrap(n[1], 24, -14, ty + 4) + '</text>'; });
  R.forEach((n, i) => { const [x, y, w, h] = n[0]; const cy = y + h / 2, ty = 30 + i * 80; s += line(x + w - 2, cy, 410, ty) + '<text x="414" y="' + (ty + 4) + '" fill="var(--fig-ink,#223)">' + wrap(n[1], 26, 414, ty + 4) + '</text>'; });
  T.forEach((n, i) => { const [x, y, w] = n[0]; const tx = [-70, 140, 330][i] || 40 + i * 120; s += line(x + w / 2, y, tx, -6) + '<text x="' + tx + '" y="-12" text-anchor="middle" fill="var(--fig-ink,#223)">' + n[1] + '</text>'; });
  B.forEach((n, i) => { const [x, y, w, h] = n[0]; const tx = x + w / 2 + 40; s += line(x + w / 2, y + h, tx, 268) + '<text x="' + tx + '" y="284" text-anchor="middle" fill="var(--fig-ink,#223)">' + n[1] + '</text>'; });
  return s + '</g>';
}
function wrap(t, n, x, y) {
  const w = t.split(' '), lines = [''];
  w.forEach(x2 => { if ((lines[lines.length - 1] + ' ' + x2).trim().length > n) lines.push(x2); else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + x2).trim(); });
  return lines.map((l, i) => '<tspan x="' + x + '" y="' + (y + i * 14) + '">' + l + '</tspan>').join('');
}

/* nối cáp: PC ↔ mini USB, USB-TTL ↔ J1, Ethernet ↔ router */
function connect() {
  const bx = 330, by = 20, k = 1;
  const t = (x, y) => [bx + x * k, by + y * k];
  const [mx, my] = t(P.mini[0] + 10, P.mini[1] + 14);
  const [jx, jy] = t(P.j1[0], P.j1[1]);
  const [ex, ey] = t(P.eth[0], P.eth[1] + 40);
  let s = '<svg viewBox="0 0 760 380" role="img" aria-label="Cách nối BeagleBone Black với máy tính">';
  /* laptop */
  s += '<g><rect x="20" y="70" width="190" height="122" rx="8" fill="#2d3436" stroke="#596266"/><rect x="30" y="80" width="170" height="102" rx="3" fill="#0e1512"/>' +
    '<text x="115" y="118" fill="#4be39b" font-size="11" text-anchor="middle" ' + MF + '>$ ssh debian@</text><text x="115" y="134" fill="#4be39b" font-size="11" text-anchor="middle" ' + MF + '>192.168.7.2</text>' +
    '<path d="M6 192 H224 L210 206 H20 Z" fill="#596266"/><text x="115" y="226" fill="var(--fig-ink,#223)" font-size="12" text-anchor="middle" ' + F + '>Máy tính (PC)</text>' +
    '<rect x="212" y="150" width="12" height="8" fill="#9aa6ab"/><rect x="212" y="174" width="12" height="8" fill="#9aa6ab"/></g>';
  s += '<g transform="translate(' + bx + ' ' + by + ') scale(' + k + ')">' + boardInner({ hl: ['mini', 'j1', 'eth'] }) + '</g>';
  /* cáp USB mini */
  s += '<path d="M224 154 C 280 154, 270 ' + (my - 40) + ', ' + mx + ' ' + (my - 30) + ' L ' + mx + ' ' + my + '" fill="none" stroke="#1f6feb" stroke-width="4" stroke-linecap="round"/>';
  s += '<text x="20" y="30" fill="#1f6feb" font-size="12" font-weight="600" ' + F + '>① Cáp USB A ↔ mini-B (cổng ở mặt dưới board)</text><text x="20" y="46" fill="var(--fig-ink,#223)" font-size="11" ' + F + '>cấp nguồn + mạng qua USB (board 192.168.7.2)</text>';
  /* USB-TTL */
  s += '<path d="M224 178 C 250 178, 250 300, 280 300" fill="none" stroke="#555" stroke-width="4"/>';
  s += '<rect x="280" y="286" width="70" height="30" rx="5" fill="#b4261f"/><text x="315" y="305" fill="#fff" font-size="10" text-anchor="middle" font-weight="600" ' + F + '>USB-TTL 3.3V</text>';
  const wires = [['#111', 0, 'GND'], ['#f08c00', 3, 'TX→RX'], ['#e6c200', 4, 'RX←TX']];
  wires.forEach(([c, pin], i) => { const px = jx + 7 + pin * 9, py = jy + 5; s += '<path d="M350 ' + (294 + i * 8) + ' C 400 ' + (294 + i * 8) + ', ' + px + ' 330, ' + px + ' ' + (py + 6) + '" fill="none" stroke="' + c + '" stroke-width="3"/>'; });
  s += '<text x="240" y="344" fill="#b4261f" font-size="12" font-weight="600" ' + F + '>② Cáp serial USB-TTL → J1 (rất nên có)</text><text x="240" y="360" fill="var(--fig-ink,#223)" font-size="11" ' + F + '>đen = GND → chân 1 · TX cáp → chân 4 · RX cáp → chân 5 · dây đỏ (VCC) để trống</text>';
  /* Ethernet */
  s += '<path d="M' + ex + ' ' + (ey + 10) + ' C ' + (ex - 60) + ' ' + (ey + 10) + ', 290 250, 250 260" fill="none" stroke="#2f9e44" stroke-width="4"/>';
  s += '<rect x="214" y="252" width="40" height="22" rx="4" fill="#2f9e44"/><text x="234" y="267" fill="#fff" font-size="9" text-anchor="middle" ' + F + '>router</text>';
  s += '<text x="20" y="262" fill="#2f9e44" font-size="12" font-weight="600" ' + F + '>③ Dây mạng (tùy chọn)</text><text x="20" y="278" fill="var(--fig-ink,#223)" font-size="11" ' + F + '>để board có Internet cài gói</text>';
  return s + '</svg>';
}

/* J1 phóng to + đầu cáp FTDI 6 chân */
function j1() {
  const sig = [['1', 'GND', '#111', 'đen'], ['2', '—', '#7a4a1f', 'nâu (CTS)'], ['3', '—', '#d62828', 'đỏ (VCC) không nối'], ['4', 'RX vào board', '#f08c00', 'cam (TXD)'], ['5', 'TX ra board', '#e6c200', 'vàng (RXD)'], ['6', '—', '#2f9e44', 'xanh (RTS)']];
  let s = '<svg viewBox="0 0 640 230" role="img" aria-label="Sơ đồ chân header J1">';
  s += '<text x="20" y="24" font-size="13" font-weight="600" fill="var(--fig-ink,#223)" ' + F + '>Header J1 trên board (nhìn từ trên)</text>';
  s += '<rect x="20" y="40" width="600" height="56" rx="8" fill="#141917"/>';
  sig.forEach((p, i) => {
    const x = 50 + i * 95;
    s += '<rect x="' + (x + 18) + '" y="56" width="22" height="22" rx="3" fill="#c9b458"/><text x="' + (x + 29) + '" y="110" text-anchor="middle" font-size="13" font-weight="700" fill="var(--fig-ink,#223)" ' + F + '>' + p[0] + '</text>' +
      '<text x="' + (x + 29) + '" y="128" text-anchor="middle" font-size="11" fill="var(--fig-ink,#223)" ' + F + '>' + p[1] + '</text>' +
      '<rect x="' + (x + 23) + '" y="146" width="12" height="40" fill="' + p[2] + '"/><text x="' + (x + 29) + '" y="204" text-anchor="middle" font-size="10.5" fill="var(--fig-ink,#223)" ' + F + '>' + p[3] + '</text>';
  });
  s += '<circle cx="79" cy="48" r="4" fill="#fff"/><text x="90" y="52" font-size="10" fill="#fff" ' + F + '>chấm trắng = chân 1</text>';
  s += '<text x="20" y="224" font-size="11" fill="var(--fig-ink,#223)" ' + F + '>Hàng dưới: màu dây của cáp FTDI TTL-232R-3V3 khi cắm thẳng vào J1 (dây đen trùng chấm trắng).</text>';
  return s + '</svg>';
}

/* 3 bước boot từ thẻ bằng nút S2 */
function bootS2() {
  const panel = (i, title, sub, o, extra) => '<g transform="translate(' + (i * 250) + ' 0)"><text x="10" y="18" font-size="13" font-weight="700" fill="var(--fig-ink,#223)" ' + F + '>' + title + '</text><text x="10" y="34" font-size="11" fill="var(--fig-ink,#223)" ' + F + '>' + sub + '</text>' +
    '<g transform="translate(0 44) scale(.6)">' + boardInner(o) + (extra || '') + '</g></g>';
  const finger = '<g transform="translate(' + (P.s2[0] + 8) + ' ' + (P.s2[1] + 6) + ')"><path d="M0 0 l-10 -26 q-2 -6 4 -8 q6 -1 8 5 l8 22" fill="#f2c9a0" stroke="#8a5a3a" stroke-width="1.5"/><circle r="9" fill="none" stroke="' + Y + '" stroke-width="3"/></g>';
  const plug = '<g><rect x="' + (P.mini[0] + 14) + '" y="' + (P.mini[1] - 50) + '" width="28" height="44" rx="4" fill="#1f6feb"/><path d="M' + (P.mini[0] + 28) + ' ' + (P.mini[1] - 50) + ' v-30" stroke="#1f6feb" stroke-width="6"/><path d="M' + (P.mini[0] + 28) + ' ' + (P.mini[1] - 2) + ' v-0" stroke="' + Y + '" stroke-width="3"/></g>';
  let s = '<svg viewBox="0 0 750 230" role="img" aria-label="Ba bước boot từ thẻ nhớ bằng nút S2">';
  s += panel(0, '1. Giữ S2', 'board chưa có nguồn, thẻ µSD đã cắm', { hl: ['s2', 'sd'] }, finger);
  s += panel(1, '2. Cắm nguồn, vẫn giữ S2', 'cáp mini USB hoặc nguồn 5V', { hl: ['mini'] }, finger + plug);
  s += panel(2, '3. Nhả S2 sau 3–5 giây', 'khi 4 LED USR bắt đầu nháy', { hl: ['leds'], leds: [1, 1, 1, 1] });
  return s + '</svg>';
}

/* header P8 / P9 phóng to, đánh dấu chân */
const P9_INFO = { 1: 'GND', 2: 'GND', 3: '3.3V', 4: '3.3V', 5: 'VDD 5V', 6: 'VDD 5V', 7: 'SYS 5V', 8: 'SYS 5V', 43: 'GND', 44: 'GND', 45: 'GND', 46: 'GND' };
const P8_INFO = { 1: 'GND', 2: 'GND', 7: 'gpio2_2', 39: 'gpio2_12', 41: 'gpio2_10', 42: 'gpio2_11', 43: 'gpio2_8', 44: 'gpio2_9', 46: 'gpio2_7' };
function header(h, mark) {
  const info = h === 8 ? P8_INFO : P9_INFO;
  mark = mark || {};
  const W = 31;
  let s = '<svg viewBox="0 0 ' + (60 + 23 * W) + ' 150" role="img" aria-label="Header P' + h + ' với số chân">';
  s += '<text x="4" y="16" font-size="13" font-weight="700" fill="var(--fig-ink,#223)" ' + F + '>Header P' + h + '</text><text x="120" y="16" font-size="11" fill="var(--fig-ink,#223)" ' + F + '>← phía cổng Ethernet (chân 1, 2)</text>';
  s += '<rect x="40" y="30" width="' + (23 * W + 8) + '" height="64" rx="6" fill="#141917"/>';
  for (let n = 1; n <= 46; n++) {
    const col = Math.floor((n - 1) / 2);
    const inner = n % 2 === 1;                  /* P8: chân lẻ ở hàng phía trong board; P9: chân lẻ ở hàng mép board */
    const top = h === 8 ? !inner : inner;
    const x = 48 + col * W, y = top ? 38 : 66;
    const m = mark[n];
    const fill = m ? Y : info[n] === 'GND' ? '#6b7280' : /V$/.test(info[n] || '') ? '#d62828' : '#a08d47';
    s += '<rect x="' + x + '" y="' + y + '" width="' + (W - 8) + '" height="22" rx="3" fill="' + fill + '"/><text x="' + (x + (W - 8) / 2) + '" y="' + (y + 15) + '" text-anchor="middle" font-size="10" font-weight="700" fill="' + (m ? '#111' : '#fff') + '" ' + F + '>' + n + '</text>';
  }
  /* ghi chú dưới */
  const lab = Object.entries(Object.assign({}, info, mark)).filter(([n]) => mark[n] || info[n]);
  s += '<text x="4" y="118" font-size="10.5" fill="var(--fig-ink,#223)" ' + F + '>' + (h === 8 ? 'Hàng trên: chân chẵn · hàng dưới (phía trong board): chân lẻ' : 'Hàng trên (phía trong board): chân lẻ · hàng dưới (mép board): chân chẵn') + '</text>';
  s += '<text x="4" y="138" font-size="10.5" fill="var(--fig-ink,#223)" ' + F + '>' + lab.map(([n, t]) => 'P' + h + '.' + n + ' ' + t).join(' · ') + '</text>';
  return s + '</svg>';
}

/* LED ở P8.7 */
function ledWiring() {
  let s = '<svg viewBox="0 0 640 210" role="img" aria-label="Nối LED vào P8.7">';
  s += '<rect x="20" y="40" width="190" height="60" rx="6" fill="#141917"/>';
  for (let n = 1; n <= 12; n++) {
    const col = Math.floor((n - 1) / 2), top = n % 2 === 0;
    const x = 30 + col * 30, y = top ? 48 : 74;
    const c = n === 1 ? '#6b7280' : n === 7 ? Y : '#a08d47';
    s += '<rect x="' + x + '" y="' + y + '" width="22" height="18" rx="3" fill="' + c + '"/><text x="' + (x + 11) + '" y="' + (y + 13) + '" text-anchor="middle" font-size="9" font-weight="700" fill="' + (n === 7 ? '#111' : '#fff') + '" ' + F + '>' + n + '</text>';
  }
  s += '<text x="20" y="30" font-size="12" font-weight="600" fill="var(--fig-ink,#223)" ' + F + '>Đầu header P8 (phía Ethernet)</text>';
  /* dây P8.7 -> trở -> LED -> GND */
  s += '<path d="M101 92 V150 H300" stroke="#f08c00" stroke-width="3" fill="none"/>';
  s += '<rect x="300" y="142" width="70" height="16" rx="8" fill="#d8c3a5" stroke="#8a6d3b"/><g stroke-width="4"><path d="M318 142 v16" stroke="#f08c00"/><path d="M330 142 v16" stroke="#f08c00"/><path d="M342 142 v16" stroke="#8b4513"/></g><text x="335" y="178" text-anchor="middle" font-size="11" fill="var(--fig-ink,#223)" ' + F + '>330 Ω</text>';
  s += '<path d="M370 150 H440" stroke="#888" stroke-width="3"/>';
  s += '<path d="M440 132 v36 l26 -18 z" fill="#ff4d4d" stroke="#a11"/><path d="M466 132 v36" stroke="#a11" stroke-width="3"/><text x="452" y="122" text-anchor="middle" font-size="11" fill="var(--fig-ink,#223)" ' + F + '>LED (+ dài, − ngắn)</text>';
  s += '<path d="M466 150 H540 V190 H41 V92" stroke="#111" stroke-width="3" fill="none"/>';
  s += '<text x="300" y="205" font-size="11" fill="var(--fig-ink,#223)" ' + F + '>dây đen về P8.1 (GND)</text>';
  s += '<text x="420" y="60" font-size="11.5" fill="var(--fig-ink,#223)" ' + F + '><tspan x="420" dy="0">P8.7 = gpio2_2 (GPIO 66)</tspan><tspan x="420" dy="16">P8.1 = GND</tspan><tspan x="420" dy="16">Tắt nguồn board khi nối dây</tspan></text>';
  return s + '</svg>';
}

/* LCD 16x2 nối vào BBB */
function lcdWiring(map) {
  const m = Object.assign({ RS: 'P8.7', RW: 'P8.46', E: 'P8.43', D4: 'P8.44', D5: 'P8.41', D6: 'P8.42', D7: 'P8.39' }, map || {});
  const pins = [['VSS', 'P9.1 GND', '#111'], ['VDD', 'P9.7 5V', '#d62828'], ['V0', 'giữa biến trở', '#7048e8'], ['RS', m.RS, '#f08c00'], ['RW', m.RW, '#f08c00'], ['E', m.E, '#f08c00'],
    ['D0', '—', null], ['D1', '—', null], ['D2', '—', null], ['D3', '—', null], ['D4', m.D4, '#1f6feb'], ['D5', m.D5, '#1f6feb'], ['D6', m.D6, '#1f6feb'], ['D7', m.D7, '#1f6feb'], ['A', '5V (qua 220 Ω)', '#d62828'], ['K', 'GND', '#111']];
  const W = 44;
  let s = '<svg viewBox="0 0 ' + (40 + 16 * W) + ' 250" role="img" aria-label="Nối LCD 16x2 vào BeagleBone Black">';
  s += '<rect x="20" y="10" width="' + (16 * W) + '" height="70" rx="8" fill="#2f6f3e"/><rect x="60" y="24" width="' + (16 * W - 80) + '" height="42" rx="4" fill="#9bd36a"/><text x="' + (20 + 8 * W) + '" y="51" text-anchor="middle" font-size="16" fill="#234" ' + MF + '>LCD 16x2 (HD44780)</text>';
  pins.forEach((p, i) => {
    const x = 20 + i * W + W / 2;
    s += '<circle cx="' + x + '" cy="92" r="6" fill="#c9b458"/><text x="' + x + '" y="112" text-anchor="middle" font-size="10" font-weight="700" fill="var(--fig-ink,#223)" ' + F + '>' + (i + 1) + '</text><text x="' + x + '" y="126" text-anchor="middle" font-size="10" fill="var(--fig-ink,#223)" ' + F + '>' + p[0] + '</text>';
    if (p[2]) s += '<path d="M' + x + ' 132 V180" stroke="' + p[2] + '" stroke-width="3"/>';
    s += '<g transform="translate(' + x + ' 196) rotate(-35)"><text text-anchor="end" font-size="10.5" fill="var(--fig-ink,#223)" ' + F + '>' + p[1] + '</text></g>';
  });
  return s + '</svg>';
}

window.FIGS = { board, boardInner, boardMap, connect, j1, bootS2, header, ledWiring, lcdWiring };
})();
