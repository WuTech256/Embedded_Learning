/* Các widget tương tác dùng trong bài học. Mỗi widget: (el, opts) => void */
(function () {
'use strict';
const S = window.SIM;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const $ = (q, r) => r.querySelector(q);
const $$ = (q, r) => Array.from(r.querySelectorAll(q));
const W = window.WIDGETS = {};
const hex = (n, w) => '0x' + (n >>> 0).toString(16).toUpperCase().padStart(w || 8, '0');

/* ---------- dev_t: 12 bit major + 20 bit minor ---------- */
W.devt = el => {
  el.innerHTML = '<p class="wt">Máy tính dev_t</p><p class="ws">dev_t là số 32 bit: 12 bit cao là major, 20 bit thấp là minor. Đổi số để xem MKDEV() ghép bit thế nào.</p>' +
    '<div class="row"><label>major <input type="number" id="dt-ma" min="0" max="4095" value="248"></label><label>minor <input type="number" id="dt-mi" min="0" max="1048575" value="0"></label></div>' +
    '<div class="bits" aria-hidden="true"></div><div class="row" style="font-size:13px;color:var(--mute)"><span class="pill" style="background:#cfe9ff;color:#0b3a66">bit 31…20 = major</span><span class="pill" style="background:#d4f3e3;color:#0b4a2c">bit 19…0 = minor</span></div><div class="out" style="font:14px/1.7 var(--m)"></div><div class="live" style="font-size:14px;margin-top:8px"></div>';
  const ma = $('#dt-ma', el), mi = $('#dt-mi', el), bits = $('.bits', el), out = $('.out', el), live = $('.live', el);
  const draw = () => {
    const M = Math.max(0, Math.min(4095, +ma.value | 0)), m = Math.max(0, Math.min(1048575, +mi.value | 0));
    const d = S.MKDEV(M, m);
    let h = '';
    for (let b = 31; b >= 0; b--) h += '<span class="' + (b >= 20 ? 'ma' : 'mi') + '" title="bit ' + b + '">' + (Math.floor(d / 2 ** b) % 2) + '</span>';
    bits.innerHTML = h;
    out.innerHTML = 'MKDEV(' + M + ', ' + m + ') = ' + d + ' = ' + hex(d) + '<br>MAJOR(dev) = dev &gt;&gt; 20 = ' + M + ' &nbsp;·&nbsp; MINOR(dev) = dev &amp; 0xFFFFF = ' + m +
      '<br>Thiết bị kế tiếp (minor+1): dev + 1 = ' + hex(d + 1) + ' → ' + M + ':' + (m + 1);
    const regs = S.chr.map(c => c.name + ' → major ' + c.major + ', minor ' + c.base + '…' + (c.base + c.count - 1)).join('<br>');
    live.innerHTML = '<b>Board ảo hiện đã cấp:</b><br>' + (regs || 'chưa có (nạp pcd.ko để thấy alloc_chrdev_region hoạt động)');
  };
  ma.oninput = mi.oninput = draw; draw();
  S.on('fs', () => { if (el.isConnected) draw(); });
};

/* ---------- f_pos playground ---------- */
W.fpos = (el, o) => {
  const SIZE = o.size || 32;
  const dev = { buf: new Uint8Array(SIZE), size: SIZE };
  let filp = null;
  el.innerHTML = '<p class="wt">Sân chơi read / write / lseek</p><p class="ws">Một thiết bị pseudo nhỏ ' + SIZE + ' byte (bản thật là 512). Ô viền xanh = vị trí f_pos. Code xử lý giống hệt pcd_read/pcd_write/pcd_lseek.</p>' +
    '<div class="row"><button type="button" class="btn" data-a="open">open(O_RDWR)</button><button type="button" class="btn alt" data-a="close" disabled>close(fd)</button><span class="pill st">chưa mở</span></div>' +
    '<div class="row"><input type="text" id="fp-w" value="hello" aria-label="dữ liệu ghi" style="width:160px"><button type="button" class="btn alt" data-a="write" disabled>write</button>' +
    '<input type="number" id="fp-r" value="3" min="1" aria-label="số byte đọc"><button type="button" class="btn alt" data-a="read" disabled>read</button></div>' +
    '<div class="row"><input type="number" id="fp-o" value="-2" aria-label="offset"><select id="fp-wh" aria-label="whence"><option value="0">SEEK_SET</option><option value="1" selected>SEEK_CUR</option><option value="2">SEEK_END</option></select><button type="button" class="btn alt" data-a="lseek" disabled>lseek</button></div>' +
    '<div class="cells"></div><div class="mlog" aria-live="polite"></div>';
  const cells = $('.cells', el), log = $('.mlog', el), st = $('.st', el);
  const add = (t, c) => { const d = document.createElement('div'); if (c) d.className = c; d.textContent = t; log.appendChild(d); log.scrollTop = log.scrollHeight; };
  const kp = (fn, m) => add('[kernel] ' + fn + ' : ' + m);
  const draw = () => {
    cells.innerHTML = Array.from(dev.buf, (b, i) => '<span class="' + (b ? 'w8 ' : '') + (filp && filp.f_pos === i ? 'pos' : '') + '"><small>' + i + '</small>' + (b ? esc(String.fromCharCode(b)) : '·') + '</span>').join('') +
      (filp && filp.f_pos === SIZE ? '<span class="pos" style="grid-column:span 2"><small>' + SIZE + '</small>EOF</span>' : '');
    $$('[data-a]', el).forEach(b => { b.disabled = b.dataset.a === 'open' ? !!filp : !filp; });
    st.textContent = filp ? 'fd = 3, f_pos = ' + filp.f_pos : 'chưa mở';
  };
  el.addEventListener('click', e => {
    const a = e.target.dataset && e.target.dataset.a; if (!a) return;
    if (a === 'open') { filp = { f_pos: 0 }; add('open("/dev/pcd", O_RDWR) = 3', 'u'); kp('pcd_open', 'open was successful'); }
    if (a === 'close') { add('close(3) = 0', 'u'); kp('pcd_release', 'release was successful'); filp = null; }
    if (a === 'write') {
      const s = $('#fp-w', el).value; let count = s.length;
      kp('pcd_write', 'Write requested for ' + count + ' bytes'); kp('pcd_write', 'Current file position = ' + filp.f_pos);
      if (filp.f_pos + count > SIZE) count = SIZE - filp.f_pos;
      if (!count) { add('[kernel] pcd_write : No space left on the device ', 'e'); add('write(3, "' + s + '", ' + s.length + ') = -1  errno = ENOMEM (Cannot allocate memory)', 'e'); }
      else { for (let i = 0; i < count; i++) dev.buf[filp.f_pos + i] = s.charCodeAt(i) & 255; filp.f_pos += count;
        kp('pcd_write', 'Number of bytes successfully written = ' + count); kp('pcd_write', 'Updated file position = ' + filp.f_pos);
        add('write(3, "' + s + '", ' + s.length + ') = ' + count + (count < s.length ? '   ← ghi thiếu (partial write)' : ''), 'u'); }
    }
    if (a === 'read') {
      const n = Math.max(1, +$('#fp-r', el).value | 0); let count = n;
      kp('pcd_read', 'Read requested for ' + n + ' bytes '); kp('pcd_read', 'Current file position = ' + filp.f_pos);
      if (filp.f_pos + count > SIZE) count = SIZE - filp.f_pos;
      const got = Array.from(dev.buf.slice(filp.f_pos, filp.f_pos + count), c => c ? String.fromCharCode(c) : '\\0').join('');
      filp.f_pos += count;
      kp('pcd_read', 'Number of bytes successfully read = ' + count); kp('pcd_read', 'Updated file position = ' + filp.f_pos);
      add('read(3, buf, ' + n + ') = ' + count + (count ? '   buf = "' + got + '"' : '   ← 0 nghĩa là EOF'), 'u');
    }
    if (a === 'lseek') {
      const off = +$('#fp-o', el).value | 0, wh = +$('#fp-wh', el).value;
      kp('pcd_lseek', 'lseek requested '); kp('pcd_lseek', 'Current value of the file position = ' + filp.f_pos);
      const t = wh === 0 ? off : wh === 1 ? filp.f_pos + off : SIZE + off;
      const nm = ['SEEK_SET', 'SEEK_CUR', 'SEEK_END'][wh];
      if (t > SIZE || t < 0) add('lseek(3, ' + off + ', ' + nm + ') = -1  errno = EINVAL (vị trí ' + t + ' nằm ngoài 0…' + SIZE + ')', 'e');
      else { filp.f_pos = t; kp('pcd_lseek', 'New value of the file position = ' + t); add('lseek(3, ' + off + ', ' + nm + ') = ' + t, 'u'); }
    }
    draw();
  });
  draw();
};

/* ---------- đường đi của open() ---------- */
W.openflow = el => {
  const BOX = [['dev', '/dev/pcd', 'file thiết bị do udev tạo'], ['inode', 'struct inode', 'i_rdev = 248:0, i_fop, i_cdev'], ['file', 'struct file', 'f_op, f_pos, f_mode, private_data'],
    ['def', 'def_chr_fops', '.open = chrdev_open'], ['cdev', 'struct cdev', 'đã đăng ký bằng cdev_add()'], ['fops', 'pcd_fops', 'fops thật của driver'], ['drv', 'pcd_open()', 'hàm open của bạn']];
  const STEPS = [
    [['dev', 'inode'], 'Khi udev tạo /dev/pcd (hoặc bạn gõ mknod), kernel tạo inode cho file đó và gọi init_special_inode(): inode->i_rdev = số thiết bị (248:0), inode->i_fop = def_chr_fops (fops "giả" mặc định cho mọi char device).'],
    [['dev'], 'Ứng dụng gọi open("/dev/pcd", O_RDWR). Thư viện C chuyển nó thành system call → CPU chuyển sang chế độ kernel → do_sys_open().'],
    [['file'], 'VFS cấp phát một struct file mới (mỗi lần open là một file object riêng). f_pos = 0, f_mode ghi lại quyền đọc/ghi mà ứng dụng xin.'],
    [['inode', 'file', 'def'], 'VFS chép inode->i_fop sang file->f_op. Lúc này f_op vẫn là def_chr_fops, nên VFS gọi def_chr_fops.open, tức chrdev_open().'],
    [['inode', 'cdev'], 'chrdev_open() dùng inode->i_rdev để tìm trong bảng cdev_map cái struct cdev mà driver đã cdev_add() với đúng số 248:0, rồi gán inode->i_cdev = cdev đó.'],
    [['cdev', 'fops', 'file'], 'Thay "fops giả" bằng fops thật: file->f_op = cdev->ops (chính là pcd_fops bạn đưa vào cdev_init()).'],
    [['fops', 'drv'], 'Gọi file->f_op->open(inode, file), tức pcd_open(). Nếu trả về 0, VFS trả fd (vd 3) về user space; nếu âm, open() trả -1 và errno = mã lỗi. Từ giờ read/write/lseek trên fd sẽ đi thẳng vào pcd_read/pcd_write/pcd_lseek.']
  ];
  let i = 0;
  el.classList.add('stepper');
  el.innerHTML = '<p class="wt">Điều gì xảy ra khi gọi open("/dev/pcd")?</p><p class="ws">Bấm Tiếp để đi từng bước.</p><div class="st">' +
    BOX.map(b => '<div data-b="' + b[0] + '"><b>' + b[1] + '</b>' + b[2] + '</div>').join('') + '</div><div class="txt"></div><div class="row"><button type="button" class="btn alt" data-a="p">← Trước</button><button type="button" class="btn" data-a="n">Tiếp →</button><span class="pill cnt"></span></div>';
  const draw = () => {
    $$('.st div', el).forEach(d => d.classList.toggle('on', STEPS[i][0].includes(d.dataset.b)));
    $('.txt', el).textContent = (i + 1) + '. ' + STEPS[i][1];
    $('.cnt', el).textContent = 'Bước ' + (i + 1) + '/' + STEPS.length;
  };
  $('[data-a=p]', el).onclick = () => { i = Math.max(0, i - 1); draw(); };
  $('[data-a=n]', el).onclick = () => { i = Math.min(STEPS.length - 1, i + 1); draw(); };
  draw();
};

/* ---------- container_of ---------- */
W.containerof = el => {
  const STRUCTS = {
    pcdev: { name: 'struct pcdev_private_data', base: 0xC1A2B000, m: [['char *buffer', 4], ['unsigned size', 4], ['const char *serial_number', 4], ['int perm', 4], ['struct cdev cdev', 52]] },
    data: { name: 'struct data (ví dụ)', base: 0x100, m: [['char a', 1], ['(padding)', 3, 1], ['int b', 4], ['short c', 2], ['(padding)', 2, 1], ['int d', 4]] }
  };
  el.innerHTML = '<p class="wt">container_of: từ địa chỉ thành viên suy ra địa chỉ struct chứa nó</p><p class="ws">Chọn struct và thành viên. Ta "biết" địa chỉ thành viên (vd inode->i_cdev), muốn tìm đầu struct.</p>' +
    '<div class="row"><select id="co-s" aria-label="struct"><option value="pcdev">struct pcdev_private_data (driver 003)</option><option value="data">struct data (ví dụ padding)</option></select><select id="co-m" aria-label="thành viên"></select></div><div class="lay"></div><div class="out" style="font:14px/1.8 var(--m)"></div>';
  const sel = $('#co-s', el), mem = $('#co-m', el);
  const draw = () => {
    const s = STRUCTS[sel.value];
    let off = 0; const rows = s.m.map(([n, sz, pad]) => { const r = { n, sz, pad, off }; off += sz; return r; });
    if (!mem.options.length || mem.dataset.s !== sel.value) { mem.innerHTML = rows.filter(r => !r.pad).map(r => '<option>' + esc(r.n) + '</option>').join(''); mem.dataset.s = sel.value; mem.value = rows.filter(r => !r.pad).slice(-1)[0].n; }
    const cur = rows.find(r => r.n === mem.value);
    $('.lay', el).innerHTML = '<div class="struct">' + rows.map(r => '<div class="' + (r === cur ? 'sel' : r.pad ? 'pad' : '') + '">' + hex(s.base + r.off, 3) + '</div><div class="' + (r === cur ? 'sel' : r.pad ? 'pad' : '') + '">' + esc(r.n) + '</div><div class="' + (r === cur ? 'sel' : r.pad ? 'pad' : '') + '">offset ' + r.off + ', ' + r.sz + ' byte</div>').join('') + '</div>';
    const nm = cur.n.split(/[ *]+/).pop();
    $('.out', el).innerHTML = 'ptr = &amp;x.' + esc(nm) + ' = ' + hex(s.base + cur.off, 3) + '<br>offsetof(' + esc(s.name.split(' (')[0]) + ', ' + esc(nm) + ') = ' + cur.off +
      '<br>container_of(ptr, ' + esc(s.name.split(' (')[0]) + ', ' + esc(nm) + ') = ptr − ' + cur.off + ' = <b>' + hex(s.base, 3) + '</b>' +
      (sel.value === 'pcdev' && nm === 'cdev' ? '<br><span style="font-family:var(--b);color:var(--mute)">Đây đúng là việc pcd_open() làm: inode-&gt;i_cdev trỏ vào thành viên cdev, trừ đi 16 là ra đầu struct của thiết bị (32-bit ARM, con trỏ 4 byte).</span>' : '');
  };
  sel.onchange = draw; mem.onchange = draw; draw();
};

/* ---------- log level ---------- */
W.loglevel = el => {
  const LV = [['KERN_EMERG', 'pr_emerg', 'Hệ thống không dùng được nữa'], ['KERN_ALERT', 'pr_alert', 'Phải xử lý ngay'], ['KERN_CRIT', 'pr_crit', 'Lỗi nghiêm trọng'], ['KERN_ERR', 'pr_err', 'Lỗi'], ['KERN_WARNING', 'pr_warn', 'Cảnh báo'], ['KERN_NOTICE', 'pr_notice', 'Bình thường nhưng đáng chú ý'], ['KERN_INFO', 'pr_info', 'Thông tin'], ['KERN_DEBUG', 'pr_debug', 'Gỡ lỗi (chỉ khi định nghĩa DEBUG)']];
  el.innerHTML = '<p class="wt">Tin nào hiện thẳng lên console?</p><p class="ws">Quy tắc: tin có level <b>nhỏ hơn</b> console_loglevel (số đầu tiên trong /proc/sys/kernel/printk) được in ra console. dmesg thì luôn có tất cả.</p>' +
    '<div class="row"><label for="ll">console_loglevel = <b id="llv">4</b></label><input type="range" id="ll" min="1" max="8" value="4" style="flex:1;min-width:160px"></div><div class="lv"></div><div class="row"><button type="button" class="btn alt" data-a="apply">Áp dụng vào board ảo</button><span class="ws" style="margin:0;font-size:13px">chạy: echo N &gt; /proc/sys/kernel/printk</span></div>';
  const r = $('#ll', el);
  const draw = () => {
    const c = +r.value; $('#llv', el).textContent = c;
    $('.lv', el).innerHTML = '<div class="scroll"><table><thead><tr><th>Level</th><th>Macro</th><th>Hàm tắt</th><th>Ý nghĩa</th><th>Console</th></tr></thead><tbody>' + LV.map((l, i) => '<tr><td>' + i + '</td><td><code>' + l[0] + '</code></td><td><code>' + l[1] + '()</code></td><td>' + l[2] + '</td><td>' + (i < c ? '<span class="pill ok">hiện</span>' : '<span class="pill">chỉ dmesg</span>') + '</td></tr>').join('') + '</tbody></table></div>';
  };
  r.oninput = draw; r.value = S.printkLv[0]; draw();
  $('[data-a=apply]', el).onclick = () => window.runCmds(['echo ' + r.value + ' > /proc/sys/kernel/printk', 'cat /proc/sys/kernel/printk']);
};

/* ---------- platform bus matching ---------- */
W.busmatch = el => {
  const devs = [], drvs = [];
  const PRE_DEV = ['pcdev-A1x', 'pcdev-B1x', 'pcdev-C1x', 'pcdev-D1x', 'pcdev-X1x', 'abc'];
  const PRE_DRV = [{ name: 'pseudo-char-device', ids: ['pcdev-A1x', 'pcdev-B1x', 'pcdev-C1x', 'pcdev-D1x'] }, { name: 'abc', ids: [] }];
  el.innerHTML = '<p class="wt">Platform bus: ghép device với driver</p><p class="ws">Thêm device và driver theo thứ tự bất kỳ. Mỗi lần thêm, bus core chạy hàm match; khớp thì gọi probe(). Gỡ thì gọi remove().</p>' +
    '<div class="row"><select id="bm-d" aria-label="device">' + PRE_DEV.map(n => '<option>' + n + '</option>').join('') + '</select><button type="button" class="btn alt" data-a="adddev">+ platform_device_register</button></div>' +
    '<div class="row"><select id="bm-r" aria-label="driver">' + PRE_DRV.map((d, i) => '<option value="' + i + '">' + d.name + (d.ids.length ? ' (id_table: A1x…D1x)' : ' (khớp theo tên)') + '</option>').join('') + '</select><button type="button" class="btn alt" data-a="adddrv">+ platform_driver_register</button></div>' +
    '<div class="bus"><div><h4>Device list</h4><ul class="dl"></ul></div><div><h4>Driver list</h4><ul class="rl"></ul></div></div><div class="mlog"></div>';
  const log = $('.mlog', el);
  const add = (t, c) => { const d = document.createElement('div'); if (c) d.className = c; d.textContent = t; log.appendChild(d); log.scrollTop = log.scrollHeight; };
  let nid = 0;
  const match = (d, r) => r.ids.includes(d.name) ? 'id_table' : r.name === d.name ? 'tên driver' : null;
  const tryBind = (d, r) => { if (d.drv) return; const m = match(d, r); if (m) { d.drv = r; add('match(' + d.full + ', ' + r.name + '): khớp theo ' + m + ' → gọi ' + r.name + '.probe(' + d.full + ')', 'u'); add('[kernel] A device is detected · Probe was successful'); } else add('match(' + d.full + ', ' + r.name + '): không khớp'); };
  const draw = () => {
    $('.dl', el).innerHTML = devs.map((d, i) => '<li class="' + (d.drv ? 'bound' : '') + '">' + esc(d.full) + (d.drv ? ' ⟶ ' + esc(d.drv.name) : ' (chưa có driver)') + '<button type="button" data-rd="' + i + '">gỡ</button></li>').join('') || '<li>trống</li>';
    $('.rl', el).innerHTML = drvs.map((r, i) => '<li class="' + (devs.some(d => d.drv === r) ? 'bound' : '') + '">' + esc(r.name) + '<button type="button" data-rr="' + i + '">gỡ</button></li>').join('') || '<li>trống</li>';
  };
  el.addEventListener('click', e => {
    const a = e.target.dataset;
    if (a.a === 'adddev') { const n = $('#bm-d', el).value; const d = { name: n, full: n + '.' + (nid++) }; devs.push(d); add('platform_device_register(' + d.full + ')'); drvs.some(r => { tryBind(d, r); return d.drv; }); if (!drvs.length) add('  (chưa có driver nào → device nằm chờ trong danh sách)'); }
    if (a.a === 'adddrv') { const r = PRE_DRV[+$('#bm-r', el).value]; if (drvs.includes(r)) { add("Error: Driver '" + r.name + "' is already registered, aborting...", 'e'); return; } drvs.push(r); add('platform_driver_register(' + r.name + ')'); devs.forEach(d => tryBind(d, r)); }
    if (a.rd !== undefined) { const d = devs[+a.rd]; if (d.drv) add(d.drv.name + '.remove(' + d.full + ') · A device is removed', 'u'); add('platform_device_unregister(' + d.full + ') · Device released'); devs.splice(+a.rd, 1); }
    if (a.rr !== undefined) { const r = drvs[+a.rr]; devs.forEach(d => { if (d.drv === r) { add(r.name + '.remove(' + d.full + ')', 'u'); d.drv = null; } }); add('platform_driver_unregister(' + r.name + ')'); drvs.splice(+a.rr, 1); }
    draw();
  });
  draw();
};

/* ---------- phòng thí nghiệm device tree ---------- */
const DRIVERS_DT = [
  { mod: 'pcd_platform_driver_dt.ko / pcd_sysfs.ko', compat: ['pcdev-A1x', 'pcdev-B1x', 'pcdev-C1x', 'pcdev-D1x'], need: ['org,size', 'org,device-serial-num', 'org,perm'] },
  { mod: 'gpio-sysfs.ko', compat: ['org,bone-gpio-sysfs'], need: [] },
  { mod: 'bonelcd.ko', compat: ['org,lcd16x2'], need: ['rs-gpios', 'rw-gpios', 'en-gpios', 'd4-gpios', 'd5-gpios', 'd6-gpios', 'd7-gpios'] }
];
W.dtlab = (el, o) => {
  const PCDEV0 = String.raw`/dts-v1/;
/plugin/;

/ {
	fragment@0 {
		target = <&pcdev1>;
		__overlay__ {
			status = "disabled";
		};
	};

	fragment@1 {
		target = <&pcdev2>;
		__overlay__ {
			status = "disabled";
		};
	};

	fragment@2 {
		target = <&pcdev3>;
		__overlay__ {
			org,size = <1048>;
			org,device-serial-num = "PCDEV4XXXXXX";
		};
	};
};`;
  const ov = !!o.overlay;
  el.innerHTML = '<p class="wt">' + (ov ? 'Phòng thí nghiệm overlay (.dtbo)' : 'Phòng thí nghiệm device tree') + '</p><p class="ws">' +
    (ov ? 'Overlay PCDEV0.dts lấy từ repo khóa học. Sửa thử, "dtc" để kiểm tra, rồi nạp như u-boot nạp .dtbo lúc boot.' : 'Đây là dts của board ảo (am335x-boneblack.dts + am335x-boneblack-lddcourse.dtsi). Sửa node, bấm "dtc" để biên dịch và xem driver nào sẽ khớp, rồi nạp vào board ảo.') + '</p>' +
    '<textarea spellcheck="false" aria-label="mã nguồn dts"></textarea><div class="row"><button type="button" class="btn" data-a="dtc">dtc (biên dịch & phân tích)</button><button type="button" class="btn alt" data-a="load">' + (ov ? 'Nạp overlay & khởi động lại' : 'Nạp dtb vào board ảo & khởi động lại') + '</button><button type="button" class="btn alt" data-a="reset">' + (ov ? 'Gỡ mọi overlay' : 'Khôi phục mặc định') + '</button></div><div class="res"></div><div class="dttree" hidden></div>';
  const ta = $('textarea', el), res = $('.res', el), tree = $('.dttree', el);
  ta.value = ov ? PCDEV0 : S.dtsText;
  if (ov) ta.style.minHeight = '300px';
  const analyse = () => {
    let root;
    try {
      if (ov) { root = S.dtParse(S.dtsText); const o2 = S.dtParse(ta.value); if (!o2.flags['/plugin/']) throw new Error('overlay phải có dòng /plugin/;'); const lg = S.dtApplyOverlay(root, o2); res.innerHTML = '<span class="pill ok">dtc OK</span> → ' + lg.map(esc).join(' · '); }
      else { root = S.dtParse(ta.value); res.innerHTML = '<span class="pill ok">dtc OK</span> Không có lỗi cú pháp.'; }
    } catch (e) { res.innerHTML = '<span class="pill bad">Error</span> ' + esc(e.message); tree.hidden = true; return null; }
    const lines = ['/'];
    root.children.forEach(n => {
      const comp = S.dtStrings(n, 'compatible');
      const ok = S.dtStatusOk(n);
      let m = '';
      if (comp.length) {
        const d = DRIVERS_DT.find(d => comp.some(c => d.compat.includes(c)));
        if (!ok) m = '<span class="off">status = "disabled" → kernel không tạo platform device</span>';
        else if (d) { const miss = d.need.filter(p => !n.props[p]); m = '<span class="ok">khớp ' + esc(d.mod) + ' (compatible "' + esc(comp.find(c => d.compat.includes(c))) + '")</span>' + (miss.length ? ' · thiếu ' + miss.map(esc).join(', ') + ' → probe trả -EINVAL' : ''); }
        else m = 'không driver nào của khóa học khớp';
      }
      const props = Object.keys(n.props).filter(p => p !== 'compatible').map(p => {
        const v = n.props[p]; return p + (v.length ? ' = ' + v.map(x => x.t === 'str' ? '"' + x.v + '"' : x.t === 'cells' ? '<' + x.v.map(c => typeof c === 'number' ? (p.includes('perm') ? '0x' + c.toString(16) : c) : c.ref ? '&' + c.ref : c.sym).join(' ') + '>' : '[..]').join(', ') : '');
      });
      lines.push('├── ' + esc((n.label ? n.label + ': ' : '') + n.full) + (comp.length ? '   compatible = ' + esc(comp.map(c => '"' + c + '"').join(', ')) : ''));
      if (m) lines.push('│     ' + m);
      props.slice(0, 4).forEach(p => lines.push('│     ' + esc(p)));
      if (n.children.length) lines.push('│     (' + n.children.length + ' node con: ' + esc(n.children.map(c => c.full).join(', ')) + ')');
    });
    tree.innerHTML = lines.join('\n'); tree.hidden = false;
    return root;
  };
  el.addEventListener('click', e => {
    const a = e.target.dataset && e.target.dataset.a;
    if (a === 'dtc') analyse();
    if (a === 'load') {
      if (!analyse()) return;
      if (ov) S.overlays = [{ name: 'PCDEV0.dtbo', text: ta.value }]; else S.dtsText = ta.value;
      S.reboot(); S.user = 'debian'; S.emit('user');
      window.runCmds(['dmesg | grep -i "OF:\\|overlay"', 'ls /sys/bus/platform/devices | grep -i "pcdev\\|gpio_devs\\|lcd"']);
    }
    if (a === 'reset') {
      if (ov) S.overlays = []; else { S.dtsText = S.DTS_DEFAULT; ta.value = S.dtsText; }
      S.reboot(); S.user = 'debian'; S.emit('user');
      res.innerHTML = '<span class="pill ok">Đã khôi phục và khởi động lại board ảo</span>'; tree.hidden = true;
    }
  });
};

/* ---------- pinmux / pad config ---------- */
W.pinmux = el => {
  const PINS = {
    'P8.7': { pad: 'conf_gpmc_advn_ale', macro: 'AM335X_PIN_GPMC_ADVN_ALE', off: 0x090, modes: ['gpmc_advn_ale', '—', 'timer4', '—', '—', '—', '—', 'gpio2_2'] },
    'P8.43': { pad: 'conf_lcd_data2', macro: 'AM335X_PIN_LCD_DATA2', off: 0x0A8, modes: ['lcd_data2', '…', '…', '…', '…', '…', '…', 'gpio2_8'] },
    'P8.44': { pad: 'conf_lcd_data3', macro: 'AM335X_PIN_LCD_DATA3', off: 0x0AC, modes: ['lcd_data3', '…', '…', '…', '…', '…', '…', 'gpio2_9'] },
    'P9.19': { pad: 'conf_uart1_rtsn', macro: 'AM335X_PIN_UART1_RTSN', off: 0x17C, modes: ['uart1_rtsn', '—', 'd_can0_rx', 'I2C2_SCL', 'spi1_cs1', '—', '—', 'gpio0_13'] }
  };
  let pin = 'P8.7', mode = 7, pull = false, up = false, rx = false, slow = false;
  el.innerHTML = '<p class="wt">Thanh ghi cấu hình pad (pin mux) của AM335x</p><p class="ws">Mỗi chân có 1 thanh ghi 32 bit. Bit 2..0 chọn chế độ (mode 0–7), các bit khác chọn pull-up/down, cho phép nhận (input), tốc độ sườn.</p>' +
    '<div class="row"><label>Chân <select id="pm-p">' + Object.keys(PINS).map(k => '<option>' + k + '</option>').join('') + '</select></label></div><div class="reg"></div>' +
    '<div class="row"><label><input type="checkbox" id="pm-pull"> bật pull (bit3 = 0)</label><label><input type="checkbox" id="pm-up"> pull-up (bit4)</label><label><input type="checkbox" id="pm-rx"> input/RXACTIVE (bit5)</label><label><input type="checkbox" id="pm-slow"> sườn chậm (bit6)</label></div><div class="out" style="font:14px/1.8 var(--m)"></div>';
  const draw = () => {
    const P = PINS[pin];
    $('.reg', el).innerHTML = P.modes.map((m, i) => '<button type="button" data-m="' + i + '" class="' + (i === mode ? 'on' : '') + '"><b>' + i + '</b>' + esc(m) + '</button>').join('');
    const v = (mode & 7) | (pull ? 0 : 8) | (up ? 16 : 0) | (rx ? 32 : 0) | (slow ? 64 : 0);
    const flag = rx ? (pull ? (up ? 'PIN_INPUT_PULLUP' : 'PIN_INPUT_PULLDOWN') : 'PIN_INPUT') : (pull ? (up ? 'PIN_OUTPUT_PULLUP' : 'PIN_OUTPUT_PULLDOWN') : 'PIN_OUTPUT');
    $('.out', el).innerHTML = 'Pad: ' + P.pad + ' (offset ' + hex(P.off, 3) + ' từ 0x44E10800)<br>Chức năng: <b>' + esc(P.modes[mode]) + '</b><br>Giá trị thanh ghi = ' + hex(v, 2) + ' = 0b' + v.toString(2).padStart(7, '0') +
      '<br>Trong device tree: <code>AM33XX_PADCONF(' + P.macro + ', ' + flag + (slow ? ' | SLEWCTRL_SLOW' : '') + ', MUX_MODE' + mode + ')</code><br>tức là cặp <code>pinctrl-single,pins = &lt;' + hex(P.off, 3) + ' ' + hex(v, 2) + '&gt;</code>';
  };
  $('#pm-p', el).onchange = e => { pin = e.target.value; draw(); };
  el.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { mode = +b.dataset.m; draw(); } });
  $('#pm-pull', el).onchange = e => { pull = e.target.checked; draw(); };
  $('#pm-up', el).onchange = e => { up = e.target.checked; draw(); };
  $('#pm-rx', el).onchange = e => { rx = e.target.checked; draw(); };
  $('#pm-slow', el).onchange = e => { slow = e.target.checked; draw(); };
  draw();
};

/* ---------- gửi byte tới LCD theo kiểu 4 bit ---------- */
W.lcdnibble = el => {
  el.innerHTML = '<p class="wt">Gửi 1 byte tới HD44780 ở chế độ 4 bit</p><p class="ws">Nhập ký tự (data, RS=1) hoặc mã lệnh hex (command, RS=0). Xem nửa cao rồi nửa thấp được đặt lên D7..D4, mỗi nửa chốt bằng một xung EN 1→0. Nút "Gửi" lái trực tiếp các chân của LCD trên board ảo.</p>' +
    '<div class="row"><select id="ln-k" aria-label="loại"><option value="d">Data (RS=1)</option><option value="c">Command (RS=0)</option></select><input type="text" id="ln-v" value="A" aria-label="giá trị" style="width:110px"><button type="button" class="btn" data-a="send">Gửi tới LCD ảo</button><button type="button" class="btn alt" data-a="init">Khởi tạo LCD</button><button type="button" class="btn alt" data-a="clr">Lệnh 0x01 (xóa)</button></div>' +
    '<div class="out" style="font:14px/1.8 var(--m)"></div><div class="nib" aria-label="mức logic"></div><div class="mlog"></div>';
  const out = $('.out', el), nib = $('.nib', el), log = $('.mlog', el);
  const pins = ['RS', 'RW', 'EN', 'D7', 'D6', 'D5', 'D4'];
  const show = st => { nib.innerHTML = pins.map(p => '<span class="' + (st[p] ? 'hi' : '') + '">' + st[p] + '<small>' + p + '</small></span>').join(''); };
  const add = t => { const d = document.createElement('div'); d.textContent = t; log.appendChild(d); log.scrollTop = log.scrollHeight; };
  const parse = () => {
    const k = $('#ln-k', el).value, v = $('#ln-v', el).value;
    if (k === 'd') return { rs: 1, b: (v.charCodeAt(0) || 32) & 255, label: "'" + (v[0] || ' ') + "'" };
    const n = parseInt(v, 16); return { rs: 0, b: (isNaN(n) ? 1 : n) & 255, label: 'cmd' };
  };
  const desc = () => {
    const { rs, b, label } = parse();
    out.innerHTML = label + ' = ' + hex(b, 2) + ' = 0b' + b.toString(2).padStart(8, '0') + ' → nửa cao <b>' + (b >> 4).toString(2).padStart(4, '0') + '</b>, nửa thấp <b>' + (b & 15).toString(2).padStart(4, '0') + '</b>';
    show({ RS: rs, RW: 0, EN: 0, D7: (b >> 7) & 1, D6: (b >> 6) & 1, D5: (b >> 5) & 1, D4: (b >> 4) & 1 });
  };
  $('#ln-v', el).oninput = desc; $('#ln-k', el).onchange = () => { $('#ln-v', el).value = $('#ln-k', el).value === 'c' ? '0x80' : 'A'; desc(); };
  const P = S.LCD_PINS, wait = ms => new Promise(r => setTimeout(r, ms));
  let busy = false;
  const set = (p, v, st) => { st[p] = v; S.setLine(P[p], v); };
  const send4 = async (n, st, slowMs) => {
    set('D4', n & 1, st); set('D5', (n >> 1) & 1, st); set('D6', (n >> 2) & 1, st); set('D7', (n >> 3) & 1, st); show(st); await wait(slowMs);
    set('EN', 1, st); show(st); await wait(slowMs); set('EN', 0, st); show(st); add('  xung EN 1→0: LCD chốt ' + n.toString(2).padStart(4, '0')); await wait(slowMs);
  };
  const sendByte = async (rs, b, ms) => {
    const st = { RS: rs, RW: 0, EN: 0, D7: 0, D6: 0, D5: 0, D4: 0 };
    S.line(P.RS).dir = 'out'; set('RS', rs, st); set('RW', 0, st);
    add((rs ? 'DATA ' : 'CMD  ') + hex(b, 2) + ' (RS=' + rs + ')');
    await send4(b >> 4, st, ms); await send4(b & 15, st, ms);
  };
  el.addEventListener('click', async e => {
    const a = e.target.dataset && e.target.dataset.a; if (!a || busy) return;
    busy = true;
    try {
      if (a === 'send') { const { rs, b } = parse(); await sendByte(rs, b, 260); }
      if (a === 'clr') await sendByte(0, 1, 120);
      if (a === 'init') {
        const st = { RS: 0, RW: 0, EN: 0, D7: 0, D6: 0, D5: 0, D4: 0 };
        set('RS', 0, st); set('RW', 0, st); add('Khởi tạo: 0x3, 0x3, 0x3, 0x2 (vào chế độ 4 bit), rồi 0x28, 0x0E, 0x01, 0x06');
        for (const n of [3, 3, 3, 2]) await send4(n, st, 60);
        for (const c of [0x28, 0x0E, 0x01, 0x06]) await sendByte(0, c, 40);
      }
    } finally { busy = false; }
  });
  desc();
};

/* ---------- địa chỉ thanh ghi GPIO ---------- */
W.gpioaddr = el => {
  const BASE = [0x44E07000, 0x4804C000, 0x481AC000, 0x481AE000];
  const KNOWN = { '1.21': 'USR0 LED', '1.22': 'USR1 LED', '1.23': 'USR2 LED', '1.24': 'USR3 LED', '2.2': 'P8.7 (LCD RS)', '2.7': 'P8.46 (LCD RW)', '2.8': 'P8.43 (LCD EN)', '2.9': 'P8.44 (D4)', '2.10': 'P8.41 (D5)', '2.11': 'P8.42 (D6)', '2.12': 'P8.39 (D7)', '0.13': 'P9.19', '1.28': 'P9.12' };
  el.innerHTML = '<p class="wt">GPIO bank + chân → số GPIO và thanh ghi</p><p class="ws">AM335x có 4 bộ GPIO (GPIO0…3), mỗi bộ 32 chân, mỗi bộ có 4KB thanh ghi riêng.</p>' +
    '<div class="row"><label>bank <select id="ga-b">' + [0, 1, 2, 3].map(b => '<option' + (b === 1 ? ' selected' : '') + '>' + b + '</option>').join('') + '</select></label><label>chân <input type="number" id="ga-p" min="0" max="31" value="22"></label></div><div class="out" style="font:14px/1.8 var(--m)"></div>';
  const draw = () => {
    const b = +$('#ga-b', el).value, p = Math.max(0, Math.min(31, +$('#ga-p', el).value | 0)), base = BASE[b];
    const k = KNOWN[b + '.' + p];
    $('.out', el).innerHTML = 'gpio' + b + '_' + p + (k ? ' = <b>' + k + '</b>' : '') + ' · số GPIO kiểu cũ = 32 × ' + b + ' + ' + p + ' = <b>' + (32 * b + p) + '</b><br>Bitmask = 1 &lt;&lt; ' + p + ' = ' + hex(1 << p >>> 0) +
      '<br>GPIO' + b + ' base = ' + hex(base) + '<br>GPIO_OE (hướng, 0=out) = ' + hex(base + 0x134) + '<br>GPIO_DATAIN = ' + hex(base + 0x138) + '<br>GPIO_DATAOUT = ' + hex(base + 0x13C) +
      '<br>GPIO_CLEARDATAOUT = ' + hex(base + 0x190) + ' · GPIO_SETDATAOUT = ' + hex(base + 0x194) +
      '<br>Trong device tree: <code>&lt;&amp;gpio' + b + ' ' + p + ' GPIO_ACTIVE_HIGH&gt;</code>';
  };
  $('#ga-b', el).onchange = draw; $('#ga-p', el).oninput = draw; draw();
};

/* ---------- đường đi một lời gọi read() ---------- */
W.syscall = el => {
  const L = [['Ứng dụng', 'read(fd, buf, 20)'], ['glibc', 'đặt số hiệu syscall, lệnh SVC'], ['CPU', 'chuyển sang chế độ đặc quyền'], ['VFS', 'sys_read → vfs_read → file->f_op->read'], ['Driver', 'pcd_read(): copy_to_user'], ['Phần cứng', 'bộ nhớ / thanh ghi thiết bị']];
  let i = 0;
  el.classList.add('stepper');
  el.innerHTML = '<p class="wt">Một lời gọi read() đi qua những đâu?</p><div class="st">' + L.map((x, k) => '<div data-k="' + k + '"><b>' + x[0] + '</b>' + x[1] + '</div>').join('') + '</div><div class="row"><button type="button" class="btn" data-a="n">Bước tiếp</button><span class="ws" style="margin:0">Ba ô đầu là user space; từ VFS trở đi là kernel space.</span></div>';
  const draw = () => $$('.st div', el).forEach(d => d.classList.toggle('on', +d.dataset.k <= i));
  $('[data-a=n]', el).onclick = () => { i = (i + 1) % L.length; draw(); };
  draw();
};
})();
