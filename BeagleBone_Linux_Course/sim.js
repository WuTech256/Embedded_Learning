/* ==========================================================================
   BeagleBone ảo: mô phỏng một phần kernel Linux 6.1 + shell, chạy trong trình duyệt.
   Mô phỏng: printk/dmesg, insmod/rmmod, chrdev + cdev + VFS (open/read/write/lseek),
   class/device + udev (/dev), sysfs attributes, platform bus + matching,
   device tree (parse dts/overlay), GPIO (gpiolib), LCD HD44780 nối vào GPIO.
   Log in ra được viết y hệt pr_info()/dev_info() trong code của repo khóa học.
   ========================================================================== */
(function () {
'use strict';
const S = window.SIM = {};
const KVER = '6.1.80-ti';
S.KVER = KVER;

/* ---------- sự kiện ---------- */
const subs = {};
S.on = (t, f) => { (subs[t] = subs[t] || []).push(f); };
function emit(t, d) { (subs[t] || []).forEach(f => { try { f(d); } catch (e) { console.error(e); } }); }
S.emit = emit;

/* ---------- errno ---------- */
const ERR = {
  EPERM: [1, 'Operation not permitted'], ENOENT: [2, 'No such file or directory'],
  ENXIO: [6, 'No such device or address'], ENOEXEC: [8, 'Exec format error'],
  ENOMEM: [12, 'Cannot allocate memory'], EACCES: [13, 'Permission denied'],
  EFAULT: [14, 'Bad address'], EBUSY: [16, 'Device or resource busy'],
  EEXIST: [17, 'File exists'], ENODEV: [19, 'No such device'], ENOTDIR: [20, 'Not a directory'],
  EISDIR: [21, 'Is a directory'], EINVAL: [22, 'Invalid argument'],
  ENOSPC: [28, 'No space left on device'], ESPIPE: [29, 'Illegal seek'],
  ENOENT_MOD: [2, 'Unknown symbol in module']
};
const E = {};
for (const k in ERR) E[k] = -ERR[k][0];
S.E = E;
const strerror = n => { n = Math.abs(n); for (const k in ERR) if (ERR[k][0] === n) return ERR[k][1]; return 'Unknown error ' + n; };
const errname = n => { n = Math.abs(n); for (const k in ERR) if (ERR[k][0] === n) return k; return String(n); };
S.strerror = strerror; S.errname = errname;

/* ---------- printk / dmesg ---------- */
let T0 = performance.now();
const BOOT_UP = 1843.25;
const up = () => BOOT_UP + (performance.now() - T0) / 1000;
S.klog = [];
S.printkLv = [4, 4, 1, 7];            /* /proc/sys/kernel/printk trên Debian của BBB */
function printk(l, m) {
  const e = { t: up(), l, m };
  S.klog.push(e);
  if (S.klog.length > 4000) S.klog.splice(0, 800);
  emit('klog', e);
}
S.printk = printk;
S.fmtLog = e => '[' + e.t.toFixed(6).padStart(12, ' ') + '] ' + e.m;
const pr_info = (fn, m) => printk(6, fn + ' : ' + m);
const pr_err = (fn, m) => printk(3, fn + ' : ' + m);
const devName = d => d.fullname || d.name;
const dev_info = (d, m) => printk(6, (d.driver ? d.driver.name + ' ' : '') + devName(d) + ': ' + m);
const dev_err = (d, m) => printk(3, (d.driver ? d.driver.name + ' ' : '') + devName(d) + ': ' + m);
const dev_warn = (d, m) => printk(4, (d.driver ? d.driver.name + ' ' : '') + devName(d) + ': ' + m);

function bootLog() {
  const L = [
    [0, 5, 'Booting Linux on physical CPU 0x0'],
    [0, 5, 'Linux version ' + KVER + ' (gcc (Debian 12.2.0-14) 12.2.0) #1 SMP PREEMPT'],
    [0, 6, 'CPU: ARMv7 Processor [413fc082] revision 2 (ARMv7), cr=10c5387d'],
    [0, 6, 'OF: fdt: Machine model: TI AM335x BeagleBone Black'],
    [0, 6, 'Memory: 499272K/524288K available'],
    [0.9, 6, 'omap_gpio 44e07000.gpio: Could not set line 6 debounce to 200000 microseconds (-22)'],
    [1.2, 6, 'omap_i2c 44e0b000.i2c: bus 0 rev0.11 at 400 kHz'],
    [1.6, 6, 'mmc0: host does not support reading read-only switch, assuming write-enable'],
    [1.7, 6, 'mmc0: new high speed SDHC card at address aaaa'],
    [1.8, 6, 'mmcblk0: mmc0:aaaa SC16G 14.8 GiB'],
    [1.81, 6, ' mmcblk0: p1 p2'],
    [3.4, 6, 'EXT4-fs (mmcblk0p2): mounted filesystem with ordered data mode. Opts: (null)'],
    [6.9, 6, 'using random self ethernet address'],
    [7.0, 6, 'usb0: HOST MAC 9a:3b:1c:22:01:7f'],
    [7.1, 6, 'IPv6: ADDRCONF(NETDEV_UP): usb0: link is not ready'],
    [9.4, 6, 'IPv6: ADDRCONF(NETDEV_CHANGE): usb0: link becomes ready']
  ];
  S.klog = L.map(([t, l, m]) => ({ t, l, m }));
}

/* ---------- dev_t ---------- */
const MINORBITS = 20;
const MKDEV = (ma, mi) => ma * (1 << MINORBITS) + mi;
const MAJOR = d => Math.floor(d / (1 << MINORBITS));
const MINOR = d => d % (1 << MINORBITS);
S.MKDEV = MKDEV; S.MAJOR = MAJOR; S.MINOR = MINOR;

const FIXED_CHR = [[1, 'mem'], [4, '/dev/vc/0'], [4, 'tty'], [5, '/dev/tty'], [5, '/dev/console'], [5, '/dev/ptmx'],
  [7, 'vcs'], [10, 'misc'], [13, 'input'], [29, 'fb'], [89, 'i2c'], [90, 'mtd'], [128, 'ptm'], [136, 'pts'],
  [153, 'spi'], [180, 'usb'], [189, 'usb_device'], [226, 'drm'], [249, 'ttyGS'], [250, 'bsg'],
  [251, 'watchdog'], [252, 'rtc'], [253, 'iio'], [254, 'gpiochip']];
const STATIC_CLASSES = ['bdi', 'block', 'gpio', 'i2c-dev', 'input', 'leds', 'mem', 'misc', 'mmc_host', 'net', 'rtc', 'tty', 'udc', 'watchdog'];

/* ---------- trạng thái kernel ---------- */
function freshState() {
  S.chr = [];          /* vùng số thiết bị đã cấp: {major, base, count, name} */
  S.cdevs = [];        /* {dev, count, fops, owner} */
  S.classes = {};      /* name -> {name, devs:[]} */
  S.devnodes = {};     /* /dev/<name> -> {devt, mode} do udev tạo */
  S.mods = {};         /* module đang nạp */
  S.pdevs = [];        /* platform devices */
  S.pdrvs = [];        /* platform drivers */
  S.gpio = {};         /* 'gpio2.8' -> line */
  S.tainted = false;
  S.files = S.files || {};   /* file do người dùng tạo: giữ qua reboot, như trên thẻ nhớ */
  S.dirs = S.dirs || {};     /* thư mục do người dùng tạo */
  S.openFiles = 0;
  lcdReset();
  /* leds-gpio của board giữ USR0 (heartbeat) và USR3 (mmc0) */
  line('gpio1.21').owner = 'leds-gpio:usr0'; line('gpio1.21').dir = 'out';
  line('gpio1.24').owner = 'leds-gpio:usr3'; line('gpio1.24').dir = 'out';
}

/* ---------- chrdev / cdev ---------- */
function majorUsed(m) { return FIXED_CHR.some(x => x[0] === m) || S.chr.some(x => x.major === m); }
function alloc_chrdev_region(base, count, name) {
  for (let m = 254; m >= 234; m--) {
    if (!majorUsed(m)) { S.chr.push({ major: m, base, count, name }); return { ret: 0, dev: MKDEV(m, base) }; }
  }
  return { ret: E.EBUSY };
}
function unregister_chrdev_region(dev, count) {
  S.chr = S.chr.filter(c => !(c.major === MAJOR(dev) && c.base === MINOR(dev)));
}
function cdev_add(cdev, dev, count) { cdev.dev = dev; cdev.count = count; S.cdevs.push(cdev); return 0; }
function cdev_del(cdev) { S.cdevs = S.cdevs.filter(c => c !== cdev); }
function findCdev(devt) {
  return S.cdevs.find(c => MAJOR(c.dev) === MAJOR(devt) && MINOR(devt) >= MINOR(c.dev) && MINOR(devt) < MINOR(c.dev) + c.count);
}

/* ---------- class / device / udev ---------- */
function dupWarn(path) {
  printk(3, "sysfs: cannot create duplicate filename '" + path + "'");
  printk(4, '------------[ cut here ]------------');
  printk(4, 'WARNING: CPU: 0 PID: ' + (1200 + Math.floor(Math.random() * 600)) + ' at fs/sysfs/dir.c:31 sysfs_warn_dup+0x78/0x88');
  printk(4, '---[ end trace ' + Math.random().toString(16).slice(2, 18) + ' ]---');
}
function class_create(owner, name) {
  if (S.classes[name] || STATIC_CLASSES.includes(name)) {
    dupWarn('/class/' + name);
    printk(3, 'kobject_add_internal failed for ' + name + " with -EEXIST, don't try to register things with the same name in the same directory.");
    return E.EEXIST;
  }
  const c = { name, owner, devs: [] };
  S.classes[name] = c; emit('fs');
  return c;
}
function class_destroy(c) { if (c && S.classes[c.name] === c) { delete S.classes[c.name]; emit('fs'); } }
const ATTR_RW = 0o644, ATTR_RO = 0o444, ATTR_WO = 0o200;
function device_create(cls, parent, devt, drvdata, name, attrs) {
  if (cls.devs.some(d => d.name === name)) { dupWarn('/devices/virtual/' + cls.name + '/' + name); return E.EEXIST; }
  const d = { name, devt, cls, parent, drvdata, attrs: attrs || {} };
  cls.devs.push(d);
  if (devt) S.devnodes[name] = { devt, mode: 'crw-------' };   /* udevd nhận uevent, đọc file 'dev' rồi mknod */
  emit('fs');
  return d;
}
function device_unregister(d) {
  if (!d || !d.cls) return;
  d.cls.devs = d.cls.devs.filter(x => x !== d);
  if (d.devt && S.devnodes[d.name] && S.devnodes[d.name].devt === d.devt) delete S.devnodes[d.name];
  emit('fs');
}
function device_destroy(cls, devt) { const d = cls && cls.devs.find(x => x.devt === devt); if (d) device_unregister(d); }

/* ---------- platform bus ---------- */
function pdevMatch(dev, drv) {
  if (dev.of_node && drv.of_match) {
    const comp = dtStrings(dev.of_node, 'compatible');
    for (const c of comp) {
      const m = drv.of_match.find(x => x.compatible === c);
      if (m) return { type: 'of', entry: m, compat: c };
    }
  }
  if (drv.id_table) {
    const m = drv.id_table.find(x => x.name === dev.name);
    if (m) return { type: 'id', entry: m };
  }
  if (drv.name === dev.name) return { type: 'name' };
  return null;
}
S.pdevMatch = pdevMatch;
function tryProbe(dev, drv) {
  if (dev.driver) return;
  const m = pdevMatch(dev, drv);
  if (!m) return;
  dev.driver = drv; dev.match = m; dev.devres = [];
  dev.id_entry = m.type === 'id' ? m.entry : null;
  emit('bus', { ev: 'match', dev, drv, m });
  const r = drv.probe(dev);
  if (r < 0) {
    devresRelease(dev);
    printk(4, drv.name + ': probe of ' + devName(dev) + ' failed with error ' + r);
    dev.driver = null; dev.match = null;
  }
  emit('fs');
}
function devresRelease(dev) { const l = dev.devres || []; while (l.length) l.pop()(); }
function unbind(dev) {
  if (!dev.driver) return;
  const drv = dev.driver;
  drv.remove(dev);
  devresRelease(dev);
  dev.driver = null; dev.match = null;
}
function platform_device_register(pd) {
  pd.fullname = pd.of_node ? pd.name : (pd.id >= 0 ? pd.name + '.' + pd.id : pd.name);
  S.pdevs.push(pd);
  for (const drv of S.pdrvs) { tryProbe(pd, drv); if (pd.driver) break; }
  emit('fs');
  return 0;
}
function platform_device_unregister(pd) {
  unbind(pd);
  S.pdevs = S.pdevs.filter(x => x !== pd);
  if (pd.release) pd.release(pd);
  emit('fs');
}
function platform_driver_register(drv) {
  if (S.pdrvs.some(d => d.name === drv.name)) {
    printk(3, "Error: Driver '" + drv.name + "' is already registered, aborting...");
    return E.EBUSY;
  }
  S.pdrvs.push(drv);
  for (const dev of S.pdevs) tryProbe(dev, drv);
  emit('fs');
  return 0;
}
function platform_driver_unregister(drv) {
  if (!S.pdrvs.includes(drv)) return;
  for (const dev of S.pdevs.slice().reverse()) if (dev.driver === drv) unbind(dev);
  S.pdrvs = S.pdrvs.filter(d => d !== drv);
  emit('fs');
}

/* ---------- device tree ---------- */
const DT_MACROS = { GPIO_ACTIVE_HIGH: 0, GPIO_ACTIVE_LOW: 1, PIN_OUTPUT: 0x08, PIN_INPUT: 0x28, PIN_OUTPUT_PULLUP: 0x10, PIN_OUTPUT_PULLDOWN: 0, PIN_INPUT_PULLUP: 0x30, PIN_INPUT_PULLDOWN: 0x20, MUX_MODE7: 7, MUX_MODE0: 0 };
function dtTokens(src) {
  src = src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ').replace(/^\s*#include[^\n]*/gm, ' ');
  const t = []; let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '"') { let j = i + 1, s = ''; while (j < src.length && src[j] !== '"') { if (src[j] === '\\') j++; s += src[j++]; } t.push({ k: 'str', v: s }); i = j + 1; continue; }
    if (c === '<') { const j = src.indexOf('>', i); if (j < 0) throw new Error('thiếu ">"'); t.push({ k: 'cells', v: src.slice(i + 1, j) }); i = j + 1; continue; }
    if (c === '[') { const j = src.indexOf(']', i); t.push({ k: 'bytes', v: src.slice(i + 1, j) }); i = j + 1; continue; }
    if ('{};=,'.includes(c)) { t.push({ k: c }); i++; continue; }
    let j = i; while (j < src.length && !/[\s{};="<\[]/.test(src[j])) j++;
    if (j === i) throw new Error('ký tự lạ "' + c + '"');
    t.push({ k: 'w', v: src.slice(i, j) }); i = j;
  }
  return t;
}
function parseCells(s) {
  return s.trim().split(/\s+/).filter(Boolean).map(w => {
    if (w[0] === '&') return { ref: w.slice(1) };
    if (/^(0x[0-9a-f]+|\d+)$/i.test(w)) return Number(w);
    if (w in DT_MACROS) return DT_MACROS[w];
    return { sym: w };
  });
}
function dtParse(src) {
  const t = dtTokens(src); let p = 0;
  const root = { name: '/', props: {}, children: [], label: null, parent: null };
  const refs = [];     /* &label { ... } ở cấp ngoài */
  const flags = {};
  const peek = () => t[p], next = () => t[p++];
  const expect = k => { const x = next(); if (!x || x.k !== k) throw new Error('mong đợi "' + k + '" nhưng gặp "' + (x ? (x.v || x.k) : 'hết file') + '"'); return x; };
  function body(node) {
    while (peek() && peek().k !== '}') {
      let w = next();
      if (w.k !== 'w') throw new Error('cú pháp sai gần "' + (w.v || w.k) + '"');
      let label = null;
      if (w.v.endsWith(':') && peek() && peek().k === 'w') { label = w.v.slice(0, -1); w = next(); }
      if (peek() && peek().k === '{') {
        next();
        const [nm, addr] = w.v.split('@');
        const ch = { name: nm, addr: addr || null, full: w.v, props: {}, children: [], label, parent: node };
        body(ch); expect('}'); expect(';');
        const old = node.children.find(c => c.full === ch.full);
        if (old) merge(old, ch); else node.children.push(ch);
      } else if (peek() && peek().k === '=') {
        next(); const vals = [];
        for (;;) {
          const v = next();
          if (!v) throw new Error('thiếu ";"');
          if (v.k === 'str') vals.push({ t: 'str', v: v.v });
          else if (v.k === 'cells') vals.push({ t: 'cells', v: parseCells(v.v) });
          else if (v.k === 'bytes') vals.push({ t: 'bytes', v: v.v.trim().split(/\s+/).filter(Boolean).map(x => parseInt(x, 16)) });
          else if (v.k === 'w' && v.v[0] === '&') vals.push({ t: 'cells', v: [{ ref: v.v.slice(1) }] });
          else throw new Error('giá trị sai cho thuộc tính "' + w.v + '"');
          const s = next();
          if (s && s.k === ';') break;
          if (!s || s.k !== ',') throw new Error('thiếu ";" sau thuộc tính "' + w.v + '"');
        }
        node.props[w.v] = vals;
      } else { expect(';'); node.props[w.v] = []; }
    }
  }
  while (p < t.length) {
    const w = next();
    if (w.k === 'w' && /^\/[a-z0-9-]+\/$/.test(w.v)) { flags[w.v] = true; expect(';'); continue; }
    if (w.k === 'w' && w.v === '/') { expect('{'); body(root); expect('}'); expect(';'); continue; }
    if (w.k === 'w' && w.v[0] === '&') { const n = { props: {}, children: [] }; expect('{'); body(n); expect('}'); expect(';'); refs.push({ ref: w.v.slice(1), node: n }); continue; }
    throw new Error('không hiểu "' + (w.v || w.k) + '" ở cấp ngoài cùng');
  }
  root.refs = refs; root.flags = flags;
  return root;
}
function merge(dst, src) {
  Object.assign(dst.props, src.props);
  for (const ch of src.children) {
    const o = dst.children.find(c => c.full === ch.full);
    if (o) merge(o, ch); else { ch.parent = dst; dst.children.push(ch); }
  }
}
function dtWalk(n, f) { f(n); n.children.forEach(c => dtWalk(c, f)); }
function dtByLabel(root, l) { let r = null; dtWalk(root, n => { if (n.label === l) r = n; }); return r; }
function dtStrings(n, p) { const v = n.props[p]; return v ? v.filter(x => x.t === 'str').map(x => x.v) : []; }
function dtU32(n, p) { const v = n.props[p]; if (!v || !v[0] || v[0].t !== 'cells' || typeof v[0].v[0] !== 'number') return null; return v[0].v[0] >>> 0; }
function dtStatusOk(n) { const s = dtStrings(n, 'status')[0]; return !s || s === 'okay' || s === 'ok'; }
function dtApplyOverlay(base, ov) {
  const log = [];
  for (const frag of ov.children) {
    const tv = frag.props.target;
    const tp = dtStrings(frag, 'target-path')[0];
    let target = null;
    if (tv && tv[0] && tv[0].v[0] && tv[0].v[0].ref) target = dtByLabel(base, tv[0].v[0].ref);
    else if (tp) { target = base; tp.split('/').filter(Boolean).forEach(nm => { target = target && target.children.find(c => c.full === nm); }); }
    const o = frag.children.find(c => c.name === '__overlay__');
    if (!target) { log.push(frag.full + ': không tìm thấy target'); continue; }
    if (!o) { log.push(frag.full + ': thiếu __overlay__'); continue; }
    merge(target, o);
    log.push(frag.full + ' → ' + (target.label ? '&' + target.label : target.full) + ': ' + Object.keys(o.props).join(', '));
  }
  return log;
}
function dtResolveRefs(root) {
  for (const r of root.refs || []) {
    const n = dtByLabel(root, r.ref) || (S.DT_BASE_LABELS.includes(r.ref) ? null : undefined);
    if (n) merge(n, r.node);
  }
}
S.dtParse = dtParse; S.dtApplyOverlay = dtApplyOverlay; S.dtStrings = dtStrings; S.dtU32 = dtU32;
S.dtStatusOk = dtStatusOk; S.dtByLabel = dtByLabel; S.dtWalk = dtWalk;
/* nhãn có sẵn trong am33xx.dtsi (không mô phỏng chi tiết) */
S.DT_BASE_LABELS = ['gpio0', 'gpio1', 'gpio2', 'gpio3', 'am33xx_pinmux', 'tda19988', 'i2c0', 'i2c2', 'mmc1', 'uart0'];

/* DTS mặc định của board ảo = am335x-boneblack.dts + am335x-boneblack-lddcourse.dtsi (repo khóa học) */
S.DTS_DEFAULT = String.raw`/dts-v1/;
#include "am33xx.dtsi"
#include "am335x-bone-common.dtsi"
#include "am335x-boneblack-common.dtsi"
#include "am335x-boneblack-lddcourse.dtsi"

/ {
	model = "TI AM335x BeagleBone Black";
	compatible = "ti,am335x-bone-black", "ti,am335x-bone", "ti,am33xx";

	pcdev1: pcdev-1 {
		compatible = "pcdev-E1x","pcdev-A1x";
		org,size = <512>;
		org,device-serial-num = "PCDEV1ABC123";
		org,perm = <0x11>;
	};

	pcdev2: pcdev-2 {
		compatible = "pcdev-B1x";
		org,size = <1024>;
		org,device-serial-num = "PCDEV2ABC456";
		org,perm = <0x11>;
	};

	pcdev3: pcdev-3 {
		compatible = "pcdev-C1x";
		org,size = <256>;
		org,device-serial-num = "PCDEV3ABC789";
		org,perm = <0x11>;
	};

	pcdev4: pcdev-4 {
		compatible = "pcdev-D1x";
		org,size = <2048>;
		org,device-serial-num = "PCDEV4ABC000";
		org,perm = <0x11>;
	};

	bone_gpio_devs {
		compatible = "org,bone-gpio-sysfs";
		pinctrl-names = "default";
		pinctrl-0 = <&p8_gpios>;

		gpio1 { label = "gpio2.2";  bone-gpios = <&gpio2 2 GPIO_ACTIVE_HIGH>; };
		gpio2 { label = "gpio2.7";  bone-gpios = <&gpio2 7 GPIO_ACTIVE_HIGH>; };
		gpio3 { label = "gpio2.8";  bone-gpios = <&gpio2 8 GPIO_ACTIVE_HIGH>; };
		gpio4 { label = "gpio2.9";  bone-gpios = <&gpio2 9 GPIO_ACTIVE_HIGH>; };
		gpio5 { label = "gpio2.10"; bone-gpios = <&gpio2 10 GPIO_ACTIVE_HIGH>; };
		gpio6 { label = "gpio2.11"; bone-gpios = <&gpio2 11 GPIO_ACTIVE_HIGH>; };
		gpio7 { label = "gpio2.12"; bone-gpios = <&gpio2 12 GPIO_ACTIVE_HIGH>; };
		led1 { label = "usrled1:gpio1.22"; bone-gpios = <&gpio1 22 GPIO_ACTIVE_HIGH>; };
		led2 { label = "usrled2:gpio1.23"; bone-gpios = <&gpio1 23 GPIO_ACTIVE_HIGH>; };
	};

	lcd16x2 {
		compatible = "org,lcd16x2";
		pinctrl-names = "default";
		pinctrl-0 = <&p8_gpios>;
		status = "okay";
		rs-gpios = <&gpio2 2 GPIO_ACTIVE_HIGH>;
		rw-gpios = <&gpio2 7 GPIO_ACTIVE_HIGH>;
		en-gpios = <&gpio2 8 GPIO_ACTIVE_HIGH>;
		d4-gpios = <&gpio2 9 GPIO_ACTIVE_HIGH>;
		d5-gpios = <&gpio2 10 GPIO_ACTIVE_HIGH>;
		d6-gpios = <&gpio2 11 GPIO_ACTIVE_HIGH>;
		d7-gpios = <&gpio2 12 GPIO_ACTIVE_HIGH>;
	};
};

&am33xx_pinmux {
	p8_gpios: bone_p8_gpios {
		pinctrl-single,pins = <
			AM33XX_PADCONF(AM335X_PIN_GPMC_ADVN_ALE, PIN_OUTPUT, MUX_MODE7)
			AM33XX_PADCONF(AM335X_PIN_LCD_DATA1, PIN_OUTPUT, MUX_MODE7)
		>;
	};
};
`;
S.dtsText = S.DTS_DEFAULT;
S.overlays = [];             /* overlay đã nạp lúc boot (u-boot) */
function buildDT() {
  let root;
  try { root = dtParse(S.dtsText); } catch (e) { root = dtParse(S.DTS_DEFAULT); printk(3, 'OF: lỗi dtb, dùng dtb mặc định: ' + e.message); }
  dtResolveRefs(root);
  for (const o of S.overlays) {
    try { dtApplyOverlay(root, dtParse(o.text)).forEach(l => printk(6, 'OF: overlay ' + o.name + ': ' + l)); }
    catch (e) { printk(3, 'OF: overlay ' + o.name + ' lỗi: ' + e.message); }
  }
  S.dt = root;
}
function populateDT() {
  for (const n of S.dt.children) {
    if (!n.props.compatible || !dtStatusOk(n)) continue;
    platform_device_register({ name: n.full, id: -1, of_node: n, dt: true });
  }
}

/* ---------- GPIO ---------- */
function line(k) {
  if (!S.gpio[k]) S.gpio[k] = { k, dir: 'in', val: 0, owner: null };
  return S.gpio[k];
}
S.line = line;
function setLine(k, v) {
  const l = line(k); const old = l.val; l.val = v ? 1 : 0;
  if (old !== l.val) emit('gpio', { k, old, val: l.val });
  if (k === 'gpio2.8' && old === 1 && l.val === 0) lcdLatch();
}
function gpioFromCells(cells) {
  const ref = cells[0] && cells[0].ref;
  const bank = ref && /^gpio(\d)$/.test(ref) ? +ref.slice(4) : null;
  if (bank === null) return null;
  return { k: 'gpio' + bank + '.' + cells[1], flags: cells[2] || 0 };
}
function gpiod_get_prop(dev, node, prop, flags, owner) {
  const v = node.props[prop];
  if (!v || !v[0] || v[0].t !== 'cells') return E.ENOENT;
  const g = gpioFromCells(v[0].v);
  if (!g) return E.EINVAL;
  const l = line(g.k);
  if (l.owner) return E.EBUSY;
  l.owner = owner; l.active_low = !!(g.flags & 1);
  if (flags === 'out_low') { l.dir = 'out'; setLine(g.k, l.active_low ? 1 : 0); }
  emit('gpio', { k: g.k });
  return l;
}
function gpiod_put(l) { if (l && l.owner) { l.owner = null; emit('gpio', { k: l.k }); } }
const gpiod_set_value = (l, v) => { if (l.dir === 'out') setLine(l.k, l.active_low ? !v : !!v); else l.latched = v; };
const gpiod_get_value = l => { const raw = l.dir === 'out' ? l.val : 0; return l.active_low ? 1 - raw : raw; };
const gpiod_direction_output = (l, v) => { l.dir = 'out'; gpiod_set_value(l, v); emit('gpio', { k: l.k }); return 0; };
const gpiod_direction_input = l => { l.dir = 'in'; setLine(l.k, 0); emit('gpio', { k: l.k }); return 0; };
const gpiod_get_direction = l => (l.dir === 'out' ? 0 : 1);
S.setLine = setLine;

/* ---------- LCD HD44780 (16x2) gắn vào gpio2.2/7/8/9/10/11/12 ---------- */
const LCD_PINS = { RS: 'gpio2.2', RW: 'gpio2.7', EN: 'gpio2.8', D4: 'gpio2.9', D5: 'gpio2.10', D6: 'gpio2.11', D7: 'gpio2.12' };
S.LCD_PINS = LCD_PINS;
function lcdReset() {
  S.lcd = { dd: new Array(128).fill(0x20), addr: 0, shift: 0, mode8: true, hi: null, on: false, cur: false, blink: false, inc: true, sh: false, lines: 1, inited: false, last: [] };
  emit('lcd');
}
function lcdLatch() {
  const L = S.lcd;
  if (S.gpio[LCD_PINS.RW] && S.gpio[LCD_PINS.RW].val) return;
  const rs = S.gpio[LCD_PINS.RS] ? S.gpio[LCD_PINS.RS].val : 0;
  const v = k => (S.gpio[LCD_PINS[k]] ? S.gpio[LCD_PINS[k]].val : 0);
  const nib = v('D4') | (v('D5') << 1) | (v('D6') << 2) | (v('D7') << 3);
  L.last.push({ rs, nib }); if (L.last.length > 24) L.last.shift();
  if (L.mode8) { if (!rs) lcdCmd(nib << 4); }
  else if (L.hi === null) L.hi = nib;
  else { const b = (L.hi << 4) | nib; L.hi = null; if (rs) lcdData(b); else lcdCmd(b); }
  emit('lcd');
}
function lcdStep(a, d) {
  const two = S.lcd.lines === 2;
  if (d > 0) { a++; if (two) { if (a === 0x28) a = 0x40; if (a === 0x68) a = 0; } else if (a === 0x50) a = 0; }
  else { a--; if (two) { if (a === 0x3f) a = 0x27; if (a < 0) a = 0x67; } else if (a < 0) a = 0x4f; }
  return a;
}
function lcdCmd(b) {
  const L = S.lcd;
  L.lastCmd = b;
  if (b & 0x80) L.addr = b & 0x7f;
  else if (b & 0x40) { /* CGRAM: bỏ qua */ }
  else if (b & 0x20) { L.mode8 = !!(b & 0x10); L.lines = (b & 0x08) ? 2 : 1; L.hi = null; L.inited = true; }
  else if (b & 0x10) { if (b & 0x08) L.shift += (b & 0x04) ? -1 : 1; else L.addr = lcdStep(L.addr, (b & 0x04) ? 1 : -1); }
  else if (b & 0x08) { L.on = !!(b & 4); L.cur = !!(b & 2); L.blink = !!(b & 1); }
  else if (b & 0x04) { L.inc = !!(b & 2); L.sh = !!(b & 1); }
  else if (b & 0x02) { L.addr = 0; L.shift = 0; }
  else if (b & 0x01) { L.dd.fill(0x20); L.addr = 0; L.shift = 0; L.inc = true; }
}
function lcdData(b) {
  const L = S.lcd;
  L.dd[L.addr] = b;
  L.addr = lcdStep(L.addr, L.inc ? 1 : -1);
  if (L.sh) L.shift += L.inc ? 1 : -1;
}
function lcdChar(b) {
  if (b === 0x5c) return '¥'; if (b === 0x7e) return '→'; if (b === 0x7f) return '←';
  if (b >= 0x20 && b < 0x7e) return String.fromCharCode(b);
  if (b < 0x10) return '▯';
  return '▒';
}
/* trả về 2 dòng, mỗi dòng 16 ô: {ch, cursor} */
S.lcdView = function () {
  const L = S.lcd, rows = [];
  for (let r = 0; r < 2; r++) {
    const row = [];
    for (let c = 0; c < 16; c++) {
      if (!L.inited) { row.push({ ch: r === 0 ? '█' : ' ', blockRow: r === 0 }); continue; }
      if (!L.on || (L.lines === 1 && r === 1)) { row.push({ ch: ' ' }); continue; }
      const width = L.lines === 2 ? 40 : 80;
      const off = (((c + L.shift) % width) + width) % width;
      const a = (r ? 0x40 : 0) + off;
      row.push({ ch: lcdChar(L.dd[a]), cursor: L.cur && a === L.addr });
    }
    rows.push(row);
  }
  return rows;
};

/* ---------- cdev file ops dùng chung (giống pcd_read/pcd_write/pcd_lseek trong repo) ---------- */
function do_read(d, filp, count) {
  pr_info('pcd_read', 'Read requested for ' + count + ' bytes ');
  pr_info('pcd_read', 'Current file position = ' + filp.f_pos);
  if (filp.f_pos + count > d.size) count = Math.max(0, d.size - filp.f_pos);
  const out = d.buf.slice(filp.f_pos, filp.f_pos + count);
  filp.f_pos += count;
  pr_info('pcd_read', 'Number of bytes successfully read = ' + count);
  pr_info('pcd_read', 'Updated file position = ' + filp.f_pos);
  return out;
}
function do_write(d, filp, bytes) {
  let count = bytes.length;
  pr_info('pcd_write', 'Write requested for ' + count + ' bytes');
  pr_info('pcd_write', 'Current file position = ' + filp.f_pos);
  if (filp.f_pos + count > d.size) count = Math.max(0, d.size - filp.f_pos);
  if (!count) { pr_err('pcd_write', 'No space left on the device '); return E.ENOMEM; }
  d.buf.set(bytes.slice(0, count), filp.f_pos);
  filp.f_pos += count;
  pr_info('pcd_write', 'Number of bytes successfully written = ' + count);
  pr_info('pcd_write', 'Updated file position = ' + filp.f_pos);
  return count;
}
function do_lseek(d, filp, off, whence) {
  pr_info('pcd_lseek', 'lseek requested ');
  pr_info('pcd_lseek', 'Current value of the file position = ' + filp.f_pos);
  let tmp;
  if (whence === 0) tmp = off; else if (whence === 1) tmp = filp.f_pos + off; else if (whence === 2) tmp = d.size + off; else return E.EINVAL;
  if (tmp > d.size || tmp < 0) return E.EINVAL;
  filp.f_pos = tmp;
  pr_info('pcd_lseek', 'New value of the file position = ' + filp.f_pos);
  return filp.f_pos;
}
const RDONLY = 0x01, WRONLY = 0x10, RDWR = 0x11;
function check_permission(perm, m) {
  if (perm === RDWR) return 0;
  if (perm === RDONLY && m.read && !m.write) return 0;
  if (perm === WRONLY && m.write && !m.read) return 0;
  return E.EPERM;
}
const FMODE = m => (m.read ? 'FMODE_READ' : '') + (m.read && m.write ? '|' : '') + (m.write ? 'FMODE_WRITE' : '');
S.FMODE = FMODE;

/* ==========================================================================
   Các module của khóa học (001 → 008). init/exit bám sát code trong repo.
   ========================================================================== */
const MODS = {};
S.MODS = MODS;

/* 001 hello world */
MODS['main.ko'] = {
  name: 'main', size: 16384, src: '001hello_world/main.c',
  info: { board: 'Beaglebone black REV A5', description: 'A simple hello world kernel module', author: 'Kiran Nayak', license: 'GPL' },
  init() { printk(6, 'Hello world'); return 0; },
  exit() { printk(6, 'Good bye world'); }
};
/* bản build nhầm cho x86 (dùng cho bài học lỗi) */
MODS['main_x86.ko'] = { name: 'main', size: 16384, bad: 'x86', info: MODS['main.ko'].info };

/* 002 pseudo char driver (1 thiết bị, bộ nhớ 512 byte). Lưu ý: fops trong repo KHÔNG gán .llseek */
MODS['pcd.ko'] = {
  name: 'pcd', size: 16384, src: '002pseudo_char_driver/pcd.c',
  info: { description: 'A pseudo character driver', author: 'Kiran Nayak', license: 'GPL' },
  init(st) {
    const r = alloc_chrdev_region(0, 1, 'pcd_devices');
    if (r.ret < 0) { pr_err('pcd_driver_init', 'Alloc chrdev failed'); return r.ret; }
    st.devnum = r.dev;
    pr_info('pcd_driver_init', 'Device number <major>:<minor> = ' + MAJOR(r.dev) + ':' + MINOR(r.dev));
    st.mem = { buf: new Uint8Array(512), size: 512 };
    st.cdev = { owner: 'pcd', fops: {
      open() { pr_info('pcd_open', 'open was successful'); return 0; },
      release() { pr_info('pcd_release', 'release was successful'); return 0; },
      read: (f, n) => do_read(st.mem, f, n),
      write: (f, b) => do_write(st.mem, f, b)
    } };
    cdev_add(st.cdev, r.dev, 1);
    const c = class_create('pcd', 'pcd_class');
    if (typeof c === 'number') { pr_err('pcd_driver_init', 'Class creation failed'); cdev_del(st.cdev); unregister_chrdev_region(r.dev, 1); pr_info('pcd_driver_init', 'Module insertion failed'); return c; }
    st.cls = c;
    const d = device_create(c, null, r.dev, null, 'pcd');
    if (typeof d === 'number') { pr_err('pcd_driver_init', 'Device create failed'); class_destroy(c); cdev_del(st.cdev); unregister_chrdev_region(r.dev, 1); pr_info('pcd_driver_init', 'Module insertion failed'); return d; }
    pr_info('pcd_driver_init', 'Module init was successful');
    return 0;
  },
  exit(st) {
    device_destroy(st.cls, st.devnum); class_destroy(st.cls); cdev_del(st.cdev); unregister_chrdev_region(st.devnum, 1);
    pr_info('pcd_driver_cleanup', 'module unloaded');
  },
  peek: st => st.mem
};

/* 003 nhiều thiết bị */
MODS['pcd_n.ko'] = {
  name: 'pcd_n', size: 16384, src: '003_pseudo_char_driver_multiple/pcd_n.c',
  info: { description: 'A pseudo character driver which handles n devices', author: 'Kiran Nayak', license: 'GPL' },
  init(st) {
    st.devs = [
      { size: 1024, serial: 'PCDEV1XYZ123', perm: RDONLY },
      { size: 512, serial: 'PCDEV2XYZ123', perm: WRONLY },
      { size: 1024, serial: 'PCDEV3XYZ123', perm: RDWR },
      { size: 512, serial: 'PCDEV4XYZ123', perm: RDWR }
    ].map(x => Object.assign(x, { buf: new Uint8Array(x.size) }));
    const r = alloc_chrdev_region(0, 4, 'pcdevs');
    if (r.ret < 0) { pr_err('pcd_driver_init', 'Alloc chrdev failed'); return r.ret; }
    st.base = r.dev;
    const c = class_create('pcd_n', 'pcd_class');
    if (typeof c === 'number') { pr_err('pcd_driver_init', 'Class creation failed'); unregister_chrdev_region(r.dev, 4); pr_info('pcd_driver_init', 'Module insertion failed'); return c; }
    st.cls = c;
    const fops = {
      open(inode, filp) {
        const minor = MINOR(inode.i_rdev);
        pr_info('pcd_open', 'minor access = ' + minor);
        const d = inode.i_cdev.priv;           /* container_of(inode->i_cdev, struct pcdev_private_data, cdev) */
        filp.private_data = d;
        const ret = check_permission(d.perm, filp.f_mode);
        pr_info('pcd_open', ret ? 'open was unsuccessful' : 'open was successful');
        return ret;
      },
      release() { pr_info('pcd_release', 'release was successful'); return 0; },
      read: (f, n) => do_read(f.private_data, f, n),
      write: (f, b) => do_write(f.private_data, f, b),
      llseek: (f, o, w) => do_lseek(f.private_data, f, o, w)
    };
    st.devs.forEach((d, i) => {
      pr_info('pcd_driver_init', 'Device number <major>:<minor> = ' + MAJOR(r.dev + i) + ':' + MINOR(r.dev + i));
      d.cdev = { owner: 'pcd_n', fops, priv: d };
      cdev_add(d.cdev, r.dev + i, 1);
      device_create(c, null, r.dev + i, null, 'pcdev-' + (i + 1));
    });
    pr_info('pcd_driver_init', 'Module init was successful');
    return 0;
  },
  exit(st) {
    st.devs.forEach((d, i) => { device_destroy(st.cls, st.base + i); cdev_del(d.cdev); });
    class_destroy(st.cls); unregister_chrdev_region(st.base, 4);
    pr_info('pcd_driver_cleanup', 'module unloaded');
  }
};

/* 004: module tạo platform device */
const PCD_CFG = [[60, 21], [50, 22], [40, 23], [30, 24]];
const PCD_IDS = ['pcdev-A1x', 'pcdev-B1x', 'pcdev-C1x', 'pcdev-D1x'];
MODS['pcd_device_setup.ko'] = {
  name: 'pcd_device_setup', size: 16384, src: '004_pcd_platform_driver/pcd_device_setup.c',
  info: { description: 'Module which registers n platform devices ', author: 'Kiran Nayak', license: 'GPL' },
  init(st) {
    const pdata = [[512, RDWR, 'PCDEVABC1111'], [1024, RDWR, 'PCDEVXYZ2222'], [128, RDONLY, 'PCDEVXYZ3333'], [32, WRONLY, 'PCDEVXYZ4444']];
    st.devs = pdata.map(([size, perm, serial], i) => ({ name: PCD_IDS[i], id: i, pdata: { size, perm, serial }, owner: 'pcd_device_setup', release: () => pr_info('pcdev_release', 'Device released ') }));
    st.devs.forEach(platform_device_register);
    pr_info('pcdev_platform_init', 'Device setup module loaded ');
    return 0;
  },
  exit(st) {
    st.devs.forEach(platform_device_unregister);
    pr_info('pcdev_platform_exit', 'Device setup module unloaded ');
  }
};

/* 004/005/006: platform driver cho pcdev */
function makePcdPlatform(modName, opts) {
  return {
    name: modName, size: 20480, src: opts.src,
    info: { description: 'PCD platform driver' + (opts.dt ? ' (device tree)' : ''), author: 'Kiran Nayak', license: 'GPL' },
    init(st) {
      const r = alloc_chrdev_region(0, 10, 'pcdevs');
      if (r.ret < 0) { pr_err('pcd_platform_driver_init', 'Alloc chrdev failed'); return r.ret; }
      st.base = r.dev; st.total = 0;
      const c = class_create(modName, 'pcd_class');
      if (typeof c === 'number') { pr_err('pcd_platform_driver_init', 'Class creation failed'); unregister_chrdev_region(r.dev, 10); return c; }
      st.cls = c;
      const fops = {
        open(inode, filp) {
          pr_info('pcd_open', 'minor access = ' + MINOR(inode.i_rdev));
          const d = inode.i_cdev.priv; filp.private_data = d;
          const ret = check_permission(d.pdata.perm, filp.f_mode);
          pr_info('pcd_open', ret ? 'open was unsuccessful' : 'open was successful');
          return ret;
        },
        release() { pr_info('pcd_release', 'release was successful'); return 0; },
        read: (f, n) => do_read(f.private_data, f, n),
        write: (f, b) => do_write(f.private_data, f, b),
        llseek: (f, o, w) => do_lseek(f.private_data, f, o, w)
      };
      st.drv = {
        name: 'pseudo-char-device', owner: modName,
        id_table: PCD_IDS.map((n, i) => ({ name: n, driver_data: i })),
        of_match: opts.dt ? PCD_IDS.map((n, i) => ({ compatible: n, data: i })) : null,
        probe(pdev) {
          const fn = 'pcd_platform_driver_probe';
          let pdata, idx;
          if (opts.dt) dev_info(pdev, 'A device is detected'); else pr_info(fn, 'A device is detected');
          if (opts.dt && pdev.of_node) {
            const n = pdev.of_node;
            const serial = dtStrings(n, 'org,device-serial-num')[0];
            if (serial === undefined) { dev_info(pdev, 'Missing serial number property'); return E.EINVAL; }
            const size = dtU32(n, 'org,size');
            if (size === null) { dev_info(pdev, 'Missing size property'); return E.EINVAL; }
            const perm = dtU32(n, 'org,perm');
            if (perm === null) { dev_info(pdev, 'Missing permission property'); return E.EINVAL; }
            pdata = { size, perm, serial };
            idx = pdev.match.entry.data;
          } else {
            if (!pdev.pdata) { pr_info(fn, 'No platform data available'); return E.EINVAL; }
            pdata = Object.assign({}, pdev.pdata);
            idx = pdev.id_entry ? pdev.id_entry.driver_data : 0;
          }
          const d = { pdata, pdev };
          pr_info(fn, 'Device serial number = ' + pdata.serial);
          pr_info(fn, 'Device size = ' + pdata.size);
          pr_info(fn, 'Device permission = ' + pdata.perm);
          pr_info(fn, 'Config item 1 = ' + PCD_CFG[idx][0]);
          pr_info(fn, 'Config item 2 = ' + PCD_CFG[idx][1]);
          d.buf = new Uint8Array(pdata.size);                    /* devm_kzalloc(dev, size) */
          Object.defineProperty(d, 'size', { get: () => d.pdata.size });
          const num = opts.dt ? st.total : pdev.id;
          d.devnum = st.base + num;
          d.cdev = { owner: modName, fops, priv: d };
          cdev_add(d.cdev, d.devnum, 1);
          const attrs = opts.sysfs ? {
            max_size: { mode: ATTR_RW, show: () => d.pdata.size + '\n',
              store: s => { const v = parseInt(s, 10); if (isNaN(v) || !/^\s*-?\d+\s*$/.test(s)) return E.EINVAL;
                d.pdata.size = v; const nb = new Uint8Array(Math.max(0, v)); nb.set(d.buf.slice(0, Math.max(0, v))); d.buf = nb; return s.length; } },
            serial_num: { mode: ATTR_RO, show: () => d.pdata.serial + '\n' }
          } : null;
          const cd = device_create(st.cls, pdev, d.devnum, null, 'pcdev-' + num, attrs);
          if (typeof cd === 'number') { pr_err(fn, 'Device create failed'); cdev_del(d.cdev); return cd; }
          d.cd = cd;
          pdev.drvdata = d;
          st.total++;
          if (opts.dt) dev_info(pdev, 'Probe was successful'); else pr_info(fn, 'Probe was successful');
          return 0;
        },
        remove(pdev) {
          const d = pdev.drvdata;
          device_destroy(st.cls, d.devnum); cdev_del(d.cdev);
          st.total--;
          if (opts.dt) dev_info(pdev, 'A device is removed'); else pr_info('pcd_platform_driver_remove', 'A device is removed');
          return 0;
        }
      };
      platform_driver_register(st.drv);
      pr_info('pcd_platform_driver_init', 'pcd platform driver loaded');
      return 0;
    },
    exit(st) {
      platform_driver_unregister(st.drv);
      class_destroy(st.cls);
      unregister_chrdev_region(st.base, 10);
      pr_info('pcd_platform_driver_cleanup', 'pcd platform driver unloaded');
    }
  };
}
MODS['pcd_platform_driver.ko'] = makePcdPlatform('pcd_platform_driver', { src: '004_pcd_platform_driver/pcd_platform_driver.c' });
MODS['pcd_platform_driver_dt.ko'] = makePcdPlatform('pcd_platform_driver_dt', { dt: true, src: '005_pcd_platform_driver_dt/pcd_platform_driver_dt.c' });
MODS['pcd_sysfs.ko'] = makePcdPlatform('pcd_sysfs', { dt: true, sysfs: true, src: '006_pcd_sysfs/pcd_platform_driver_dt_sysfs.c' });

/* 007 gpio-sysfs */
MODS['gpio-sysfs.ko'] = {
  name: 'gpio_sysfs', size: 16384, src: '007_gpio_sysfs/gpio-sysfs.c',
  info: { description: 'A gpio sysfs driver', author: 'Kiran Nayak', license: 'GPL' },
  init(st) {
    const c = class_create('gpio_sysfs', 'bone_gpios');
    if (typeof c === 'number') { pr_err('gpio_sysfs_init', 'Error in creating class '); return c; }
    st.cls = c; st.devs = [];
    st.drv = {
      name: 'bone-gpio-syfs', owner: 'gpio_sysfs',
      of_match: [{ compatible: 'org,bone-gpio-sysfs' }],
      probe(pdev) {
        const kids = pdev.of_node.children;
        if (!kids.length) { dev_err(pdev, 'No devices found'); return E.EINVAL; }
        dev_info(pdev, 'Total devices found = ' + kids.length);
        let i = 0;
        for (const ch of kids) {
          if (!dtStatusOk(ch)) continue;
          let label = dtStrings(ch, 'label')[0];
          if (label === undefined) { dev_warn(pdev, 'Missing label information'); label = 'unkngpio' + i; }
          else dev_info(pdev, 'GPIO label = ' + label);
          const l = gpiod_get_prop(pdev, ch, 'bone-gpios', 'asis', 'bone-gpio-syfs:' + label);
          if (typeof l === 'number') {
            if (l === E.ENOENT) dev_err(pdev, 'No GPIO has been assigned to the requested function and/or index');
            return l;
          }
          pdev.devres.push(() => gpiod_put(l));
          gpiod_direction_output(l, 0);
          const attrs = {
            direction: { mode: ATTR_RW, show: () => (gpiod_get_direction(l) === 0 ? 'out' : 'in') + '\n',
              store: s => { const v = s.trim(); if (v === 'in') gpiod_direction_input(l); else if (v === 'out') gpiod_direction_output(l, 0); else return E.EINVAL; return s.length; } },
            value: { mode: ATTR_RW, show: () => gpiod_get_value(l) + '\n',
              store: s => { const t = s.trim(); if (!/^(0x[0-9a-f]+|-?\d+)$/i.test(t)) return E.EINVAL; gpiod_set_value(l, Number(t)); return s.length; } },
            label: { mode: ATTR_RO, show: () => label + '\n' }
          };
          const d = device_create(st.cls, pdev, 0, null, label, attrs);
          if (typeof d === 'number') { dev_err(pdev, 'Error in device_create '); return d; }
          st.devs.push(d); i++;
        }
        return 0;
      },
      remove(pdev) {
        dev_info(pdev, 'Remove called');
        st.devs.forEach(device_unregister); st.devs = [];
        return 0;
      }
    };
    platform_driver_register(st.drv);
    pr_info('gpio_sysfs_init', 'module load success');
    return 0;
  },
  exit(st) { platform_driver_unregister(st.drv); class_destroy(st.cls); }
};

/* 008 lcd platform driver — Makefile của repo: obj-m := bonelcd.o (lcd_platform_driver.o + lcd.o + gpio.o) */
MODS['bonelcd.ko'] = {
  name: 'bonelcd', size: 20480, src: '008lcd_platform_driver/lcd_platform_driver.c',
  info: { description: 'LCD 16x2 platform driver (sysfs)', author: 'Kiran Nayak', license: 'GPL' },
  init(st) {
    const c = class_create('bonelcd', 'lcd');
    if (typeof c === 'number') return c;
    st.cls = c;
    st.drv = {
      name: 'lcd-sysfs', owner: 'bonelcd',
      of_match: [{ compatible: 'org,lcd16x2' }],
      probe(pdev) {
        const names = ['rs', 'rw', 'en', 'd4', 'd5', 'd6', 'd7'];
        const desc = names.map(n => gpiod_get_prop(pdev, pdev.of_node, n + '-gpios', 'out_low', 'lcd-sysfs:' + n));
        desc.forEach(l => { if (typeof l !== 'number') pdev.devres.push(() => gpiod_put(l)); });
        if (desc.some(l => typeof l === 'number')) {
          const bad = desc.find(l => typeof l === 'number');
          if (bad === E.EBUSY) printk(3, 'gpiod_get: các chân LCD đang bị driver khác giữ (-EBUSY)');
          dev_err(pdev, 'Gpio error');
          return E.EINVAL;
        }
        const [RS, RW, EN, D4, D5, D6, D7] = desc;
        const w4 = n => { gpiod_set_value(D4, n & 1); gpiod_set_value(D5, (n >> 1) & 1); gpiod_set_value(D6, (n >> 2) & 1); gpiod_set_value(D7, (n >> 3) & 1);
          gpiod_set_value(EN, 0); gpiod_set_value(EN, 1); gpiod_set_value(EN, 0); };
        const cmd = b => { gpiod_set_value(RS, 0); gpiod_set_value(RW, 0); w4(b >> 4); w4(b); };
        const chr = b => { gpiod_set_value(RS, 1); gpiod_set_value(RW, 0); w4(b >> 4); w4(b); };
        const setCursor = (row, col) => { col--; if (row === 1) cmd(col | 0x80); else if (row === 2) cmd(col | 0xC0); };
        st.lcd = { cmd, chr };
        gpiod_set_value(RS, 0); gpiod_set_value(RW, 0);
        w4(0x03); w4(0x03); w4(0x03); w4(0x02);
        cmd(0x28); cmd(0x0E); cmd(0x01); cmd(0x06);
        dev_info(pdev, 'LCD init successful');
        const priv = { scroll: 0, xy: '(1,1)' };
        const attrs = {
          lcdcmd: { mode: ATTR_WO, store: s => { const t = s.trim(); if (!/^(0x[0-9a-f]+|\d+)$/i.test(t)) return E.EINVAL; cmd(Number(t) & 0xff); return s.length; } },
          lcdtext: { mode: ATTR_WO, store: s => { dev_info(st.cd, 'lcdtext: ' + s.replace(/\n$/, '')); for (const ch of s) chr(ch.charCodeAt(0) & 0xff); return s.length; } },
          lcdscroll: { mode: ATTR_RW, show: () => (priv.scroll ? 'on' : 'off') + '\n',
            store: s => { const t = s.trim(); if (t === 'on') { priv.scroll = 1; cmd(0x18); } else if (t === 'off') { priv.scroll = 0; cmd(0x02); cmd(0x10); } else return E.EINVAL; return s.length; } },
          lcdxy: { mode: ATTR_RW, show: () => priv.xy + '\n',
            store: s => { const t = s.trim(); if (!/^-?\d+$/.test(t)) return E.EINVAL; const v = +t; const x = Math.trunc(v / 10), y = v % 10; priv.xy = '(' + x + ',' + y + ')'; setCursor(x, y); return s.length; } }
        };
        const cd = device_create(st.cls, pdev, 0, priv, 'LCD16x2', attrs);
        if (typeof cd === 'number') { dev_err(pdev, 'LCD sysfs dev create failed'); return cd; }
        st.cd = Object.assign(cd, { driver: { name: 'lcd' } });
        for (const ch of '16x2 LCD Driver demo') chr(ch.charCodeAt(0));
        dev_info(pdev, 'probe successful');
        return 0;
      },
      remove(pdev) {
        st.lcd.cmd(0x01); st.lcd.cmd(0x02);
        device_unregister(st.cd);
        dev_info(pdev, 'remove successful');
        return 0;
      }
    };
    platform_driver_register(st.drv);
    pr_info('lcd_sysfs_init', 'module load success');
    return 0;
  },
  exit(st) { platform_driver_unregister(st.drv); class_destroy(st.cls); }
};

/* ---------- insmod / rmmod ---------- */
function insmod(file) {
  const def = MODS[file];
  if (!def) return { err: E.ENOENT };
  if (def.bad) { printk(3, def.name + ': disagrees about version of symbol module_layout'); return { err: E.ENOEXEC, msg: 'Invalid module format' }; }
  if (S.mods[def.name]) return { err: E.EEXIST };
  if (!S.tainted) { printk(4, def.name + ': loading out-of-tree module taints kernel.'); S.tainted = true; }
  const st = { refcnt: 0, def, file };
  S.mods[def.name] = st;
  const r = def.init(st);
  if (r < 0) { delete S.mods[def.name]; emit('fs'); return { err: r }; }
  emit('fs'); emit('mod', { ev: 'load', name: def.name });
  return { ok: true };
}
function rmmod(name) {
  name = name.replace(/\.ko$/, '').replace(/-/g, '_');
  const st = S.mods[name];
  if (!st) return { err: 'notloaded' };
  if (st.refcnt > 0) return { err: 'inuse' };
  st.def.exit(st);
  delete S.mods[name];
  emit('fs'); emit('mod', { ev: 'unload', name });
  return { ok: true };
}
S.insmod = insmod; S.rmmod = rmmod;

/* ---------- boot / reboot ---------- */
S.reboot = function (silent) {
  T0 = performance.now();
  freshState();
  bootLog();
  buildDT();
  populateDT();
  emit('fs'); emit('gpio', {}); emit('lcd'); emit('boot');
};

/* ==========================================================================
   VFS: open/read/write/lseek/close cho file thiết bị
   ========================================================================== */
function vfs_open(path, mode) {
  const n = lookup(path);
  if (!n) return E.ENOENT;
  if (n.t === 'dir') return E.EISDIR;
  if (n.t !== 'chr') return { t: 'file', n, mode };
  if (S.user !== 'root') return E.EACCES;
  const cd = findCdev(n.devt);
  if (!cd) return E.ENXIO;
  const inode = { i_rdev: n.devt, i_cdev: cd };
  const filp = { f_pos: 0, f_mode: { read: mode.includes('r'), write: mode.includes('w') }, f_op: cd.fops, private_data: null, path };
  if (cd.fops.open) { const r = cd.fops.open(inode, filp); if (r < 0) return r; }
  const m = S.mods[cd.owner]; if (m) m.refcnt++;
  S.openFiles++;
  emit('vfs', { ev: 'open', filp });
  return { t: 'chr', filp, inode, cd };
}
function vfs_read(f, n) {
  if (!f.filp.f_mode.read) return E.EBADF || -9;
  if (!f.cd.fops.read) return E.EINVAL;
  const r = f.cd.fops.read(f.filp, n);
  emit('vfs', { ev: 'read', filp: f.filp });
  return r;
}
function vfs_write(f, bytes) {
  if (!f.cd.fops.write) return E.EINVAL;
  const r = f.cd.fops.write(f.filp, bytes);
  emit('vfs', { ev: 'write', filp: f.filp });
  return r;
}
function vfs_llseek(f, off, wh) {
  if (!f.cd.fops.llseek) return E.ESPIPE;   /* .llseek = NULL → no_llseek → -ESPIPE */
  const r = f.cd.fops.llseek(f.filp, off, wh);
  emit('vfs', { ev: 'lseek', filp: f.filp });
  return r;
}
function vfs_close(f) {
  if (f.cd.fops.release) f.cd.fops.release(f.inode, f.filp);
  const m = S.mods[f.cd.owner]; if (m && m.refcnt > 0) m.refcnt--;
  S.openFiles--;
  emit('vfs', { ev: 'close', filp: f.filp });
}
S.vfs = { open: vfs_open, read: vfs_read, write: vfs_write, llseek: vfs_llseek, close: vfs_close };

/* ==========================================================================
   Cây file ảo
   ========================================================================== */
const HOME = '/home/debian';
const DRV = HOME + '/drivers';
const SRC = {
  'main.c': String.raw`#include<linux/module.h>

/*Module's init entry point */
static int __init helloworld_init(void)
{
   pr_info("Hello world\n");
   return 0;
}

/*Module's cleanup entry point */
static void __exit helloworld_cleanup(void)
{
  pr_info("Good bye world\n");
}

module_init(helloworld_init);
module_exit(helloworld_cleanup);

MODULE_LICENSE("GPL");
MODULE_AUTHOR("Kiran Nayak");
MODULE_DESCRIPTION("A simple hello world kernel module");
MODULE_INFO(board,"Beaglebone black REV A5");
`,
  'Makefile': String.raw`obj-m := main.o
KDIR ?= /lib/modules/$(shell uname -r)/build

all:
	$(MAKE) -C $(KDIR) M=$(PWD) modules
clean:
	$(MAKE) -C $(KDIR) M=$(PWD) clean
`,
  'README.txt': 'Các file .ko trong thư mục này đã được build sẵn cho kernel ' + KVER + ' (ARM).\nGõ "help" để xem các lệnh. Thử: sudo insmod main.ko && dmesg | tail -n 3\n'
};
const APPS = ['lcd_app.elf', 'dev_read.elf', 'unload_all.sh'];
const UNLOAD_ORDER = ['bonelcd', 'gpio_sysfs', 'pcd_sysfs', 'pcd_platform_driver_dt', 'pcd_device_setup', 'pcd_platform_driver', 'pcd_n', 'pcd', 'main'];
const SCRIPTS = { 'unload_all.sh': '#!/bin/sh\n# Gỡ mọi module của khóa học đang được nạp (dùng khi chuyển sang bài mới)\nfor m in ' + UNLOAD_ORDER.join(' ') + '; do\n\tif lsmod | grep -q "^$m "; then\n\t\techo "rmmod $m"\n\t\trmmod $m\n\tfi\ndone\necho "Xong: không còn module nào của khóa học."\n' };
const STATIC_DEV = ['console', 'gpiochip0', 'gpiochip1', 'gpiochip2', 'gpiochip3', 'i2c-0', 'i2c-2', 'mem', 'mmcblk0', 'mmcblk0p1', 'mmcblk0p2', 'null', 'random', 'rtc0', 'tty', 'ttyGS0', 'ttyS0', 'urandom', 'watchdog', 'zero'];
const SDEV_NUM = {
  null: ['c', '1, 3', 'crw-rw-rw-'], zero: ['c', '1, 5', 'crw-rw-rw-'], random: ['c', '1, 8', 'crw-rw-rw-'], urandom: ['c', '1, 9', 'crw-rw-rw-'],
  mem: ['c', '1, 1', 'crw-r-----'], tty: ['c', '5, 0', 'crw-rw-rw-'], console: ['c', '5, 1', 'crw--w----'], ttyS0: ['c', '4, 64', 'crw--w----'],
  ttyGS0: ['c', '249, 0', 'crw-------'], 'i2c-0': ['c', '89, 0', 'crw-rw----'], 'i2c-2': ['c', '89, 2', 'crw-rw----'], rtc0: ['c', '252, 0', 'crw-------'],
  watchdog: ['c', '10, 130', 'crw-------'], gpiochip0: ['c', '254, 0', 'crw-rw----'], gpiochip1: ['c', '254, 1', 'crw-rw----'], gpiochip2: ['c', '254, 2', 'crw-rw----'],
  gpiochip3: ['c', '254, 3', 'crw-rw----'], mmcblk0: ['b', '179, 0', 'brw-rw----'], mmcblk0p1: ['b', '179, 1', 'brw-rw----'], mmcblk0p2: ['b', '179, 2', 'brw-rw----']
};
const STATIC_PLAT_DRV = ['am335x-pinctrl', 'leds-gpio', 'omap_gpio', 'omap_hsmmc', 'omap_i2c', 'omap_uart', 'pinctrl-single', 'ti-sysc'];
const STATIC_PLAT_DEV = ['44c00000.interconnect', '44e07000.gpio', '44e09000.serial', '44e0b000.i2c', '4804c000.gpio', '481ac000.gpio', '481ae000.gpio', '48060000.mmc', 'leds', 'ocp'];

function propBytes(vals) {
  const b = [];
  for (const v of vals) {
    if (v.t === 'str') { for (const ch of v.v) b.push(ch.charCodeAt(0) & 0xff); b.push(0); }
    else if (v.t === 'bytes') b.push(...v.v);
    else for (const c of v.v) { const x = typeof c === 'number' ? c >>> 0 : (c.ref ? 0x8c : 0); b.push((x >>> 24) & 255, (x >>> 16) & 255, (x >>> 8) & 255, x & 255); }
  }
  return new Uint8Array(b);
}
const latin = u8 => Array.from(u8, c => String.fromCharCode(c)).join('');
S.latin = latin;

function normPath(p, cwd) {
  if (!p) return cwd;
  if (p === '~' || p.startsWith('~/')) p = HOME + p.slice(1);
  const parts = (p.startsWith('/') ? p : cwd + '/' + p).split('/');
  const out = [];
  for (const x of parts) { if (!x || x === '.') continue; if (x === '..') out.pop(); else out.push(x); }
  return '/' + out.join('/');
}
S.normPath = normPath;

/* LED class: /sys/class/leds/beaglebone:green:usrN */
const LED_TRIGGERS = ['none', 'timer', 'oneshot', 'heartbeat', 'default-on', 'mmc0', 'mmc1', 'cpu'];
S.leds = [{ trigger: 'heartbeat', brightness: 0 }, { trigger: 'mmc0', brightness: 0 }, { trigger: 'cpu', brightness: 0 }, { trigger: 'mmc1', brightness: 0 }];
S.leds.forEach(l => { l.delay_on = 500; l.delay_off = 500; });
function ledNode(i, rest) {
  const L = S.leds[i];
  const num = (k, max) => file(() => L[k] + '\n', s => { const v = parseInt(String(s).trim(), 10); if (isNaN(v) || v < 0) return E.EINVAL; L[k] = Math.min(v, max); if (k === 'brightness' && !L[k] && L.trigger !== 'none') L.trigger = 'none'; emit('gpio'); return s.length; }, 0o644);
  const files = ['brightness', 'device', 'max_brightness', 'power', 'subsystem', 'trigger', 'uevent'].concat(L.trigger === 'timer' ? ['delay_off', 'delay_on'] : []);
  if (!rest.length) return dir(() => files.sort());
  const a = rest[0];
  if (rest.length > 1) return null;
  if (a === 'brightness') return num('brightness', 1);
  if (a === 'max_brightness') return file(() => '1\n');
  if (a === 'uevent') return file(() => 'OF_NAME=led\n');
  if (a === 'trigger') return file(() => LED_TRIGGERS.map(t => t === L.trigger ? '[' + t + ']' : t).join(' ') + '\n', s => { const t = String(s).trim(); if (!LED_TRIGGERS.includes(t)) return E.EINVAL; L.trigger = t; if (t === 'none') L.brightness = 0; emit('gpio'); return s.length; }, 0o644);
  if ((a === 'delay_on' || a === 'delay_off') && L.trigger === 'timer') return num(a, 100000);
  if (a === 'device' || a === 'subsystem' || a === 'power') return dir(() => []);
  return null;
}
/* trạng thái sáng/tắt hiện tại của LED USRi (dùng để vẽ board ảo) */
S.ledOn = function (i, now) {
  const L = S.leds[i];
  switch (L.trigger) {
    case 'heartbeat': { const t = now % 1000; return t < 70 || (t > 200 && t < 270); }
    case 'timer': { const per = (L.delay_on + L.delay_off) || 1; return now % per < L.delay_on; }
    case 'default-on': return true;
    case 'none': return L.brightness > 0;
    default: return now - (S.lastIo || 0) < 160;   /* mmc0/mmc1/cpu: nháy khi có hoạt động */
  }
};
/* tên các file/thư mục người dùng tạo nằm ngay trong thư mục p */
const kids = p => Object.keys(S.files).concat(Object.keys(S.dirs)).filter(k => k.startsWith(p + '/') && !k.slice(p.length + 1).includes('/')).map(k => k.slice(p.length + 1)).sort();
const dir = (list, extra) => Object.assign({ t: 'dir', list }, extra || {});
const file = (read, write, mode, extra) => Object.assign({ t: 'file', read, write, mode: mode || 0o444 }, extra || {});
function lookup(path) {
  const p = path.split('/').filter(Boolean);
  const j = p.join('/');
  if (!p.length) return dir(() => ['bin', 'boot', 'dev', 'etc', 'home', 'lib', 'proc', 'root', 'sys', 'tmp', 'usr']);
  if (['bin', 'boot', 'etc', 'root', 'tmp', 'usr'].includes(j)) return dir(() => []);
  if (j === 'home') return dir(() => ['debian']);
  if (j === 'home/debian') return dir(() => ['drivers'].concat(kids(HOME)));
  if (j === 'home/debian/drivers') return dir(() => Object.keys(MODS).concat(Object.keys(SRC), APPS, kids(DRV)).sort());
  if (S.dirs['/' + j]) return dir(() => kids('/' + j));
  if (p[0] === 'home' && p.length === 4 && p[2] === 'drivers') {
    const n = p[3];
    if (MODS[n]) return file(() => '\x7fELF (kernel module – nhị phân, hãy dùng modinfo)', null, 0o644, { size: MODS[n].size, ko: n });
    if (SRC[n]) return file(() => SRC[n], null, 0o644, { size: SRC[n].length });
    if (SCRIPTS[n]) return file(() => SCRIPTS[n], null, 0o755, { size: SCRIPTS[n].length, exe: n });
    if (APPS.includes(n)) return file(() => '\x7fELF (chương trình ARM)', null, 0o755, { size: 13456, exe: n });
  }
  if (S.files['/' + j] !== undefined) return file(() => S.files['/' + j], (s, ap) => { S.files['/' + j] = ap ? S.files['/' + j] + s : s; return s.length; }, 0o644, { user: true, size: S.files['/' + j].length });
  if (j === 'lib') return dir(() => ['modules']);
  if (j === 'lib/modules') return dir(() => [KVER]);
  if (j === 'lib/modules/' + KVER) return dir(() => ['kernel', 'modules.dep', 'modules.alias']);
  /* /dev */
  if (j === 'dev') return dir(() => STATIC_DEV.concat(Object.keys(S.devnodes)).sort());
  if (p[0] === 'dev' && p.length === 2) {
    const n = S.devnodes[p[1]];
    if (n) return { t: 'chr', devt: n.devt, mode: n.mode };
    if (STATIC_DEV.includes(p[1])) return { t: 'sdev', name: p[1] };
    return null;
  }
  /* /proc */
  if (j === 'proc') return dir(() => ['cpuinfo', 'devices', 'modules', 'sys', 'uptime', 'version']);
  if (j === 'proc/version') return file(() => 'Linux version ' + KVER + ' (gcc (Debian 12.2.0-14) 12.2.0) #1 SMP PREEMPT\n');
  if (j === 'proc/uptime') return file(() => up().toFixed(2) + ' ' + (up() * 0.9).toFixed(2) + '\n');
  if (j === 'proc/cpuinfo') return file(() => 'processor\t: 0\nmodel name\t: ARMv7 Processor rev 2 (v7l)\nBogoMIPS\t: 995.32\nHardware\t: Generic AM33XX (Flattened Device Tree)\n');
  if (j === 'proc/devices') return file(() => {
    const all = FIXED_CHR.concat(S.chr.map(c => [c.major, c.name])).sort((a, b) => a[0] - b[0]);
    return 'Character devices:\n' + all.map(([m, n]) => String(m).padStart(3) + ' ' + n).join('\n') + '\n\nBlock devices:\n  1 ramdisk\n179 mmc\n';
  });
  if (j === 'proc/modules') return file(() => modList().map(m => m.name + ' ' + m.size + ' ' + m.used + ' ' + (m.by || '-') + ', Live 0xbf0' + (100 + m.name.length * 7).toString(16) + '000' + (m.out ? ' (O)' : '')).join('\n') + '\n');
  if (j === 'proc/sys') return dir(() => ['kernel']);
  if (j === 'proc/sys/kernel') return dir(() => ['printk', 'osrelease', 'hostname']);
  if (j === 'proc/sys/kernel/osrelease') return file(() => KVER + '\n');
  if (j === 'proc/sys/kernel/hostname') return file(() => 'beaglebone\n');
  if (j === 'proc/sys/kernel/printk') return file(() => S.printkLv.join('\t') + '\n', s => {
    const v = s.trim().split(/\s+/).map(Number);
    if (!v.length || v.some(isNaN)) return E.EINVAL;
    v.forEach((x, i) => { if (i < 4) S.printkLv[i] = x; });
    return s.length;
  }, 0o644);
  /* /sys */
  if (j === 'sys') return dir(() => ['block', 'bus', 'class', 'dev', 'devices', 'firmware', 'fs', 'kernel', 'module', 'power']);
  if (['sys/block', 'sys/dev', 'sys/devices', 'sys/fs', 'sys/kernel', 'sys/power'].includes(j)) return dir(() => []);
  if (j === 'sys/class') return dir(() => STATIC_CLASSES.concat(Object.keys(S.classes)).sort());
  if (p[0] === 'sys' && p[1] === 'class' && p.length >= 3) {
    const c = S.classes[p[2]];
    if (!c) {
      if (p[2] === 'leds' && p.length === 3) return dir(() => [0, 1, 2, 3].map(i => 'beaglebone:green:usr' + i));
      if (p[2] === 'leds' && /^beaglebone:green:usr[0-3]$/.test(p[3])) return ledNode(+p[3].slice(-1), p.slice(4));
      if (STATIC_CLASSES.includes(p[2]) && p.length === 3) return dir(() => []);
      return null;
    }
    if (p.length === 3) return dir(() => c.devs.map(d => d.name), { cls: true });
    const d = c.devs.find(x => x.name === p[3]);
    if (!d) return null;
    const base = ['power', 'subsystem', 'uevent'].concat(d.devt ? ['dev'] : [], d.parent ? ['device'] : []);
    if (p.length === 4) return dir(() => base.concat(Object.keys(d.attrs)).sort());
    if (p.length === 5) {
      const a = p[4];
      if (a === 'dev' && d.devt) return file(() => MAJOR(d.devt) + ':' + MINOR(d.devt) + '\n');
      if (a === 'uevent') return file(() => (d.devt ? 'MAJOR=' + MAJOR(d.devt) + '\nMINOR=' + MINOR(d.devt) + '\n' : '') + 'DEVNAME=' + d.name + '\n', null, 0o644);
      if (a === 'power') return dir(() => ['autosuspend_delay_ms', 'control', 'runtime_status']);
      if (a === 'subsystem') return { t: 'link', to: '../../../../class/' + c.name };
      if (a === 'device' && d.parent) return { t: 'link', to: '../../../' + devName(d.parent) };
      const at = d.attrs[a];
      if (at) return file(at.show ? () => at.show(d) : null, at.store ? s => at.store(s, d) : null, at.mode, { attr: true });
    }
    return null;
  }
  if (j === 'sys/bus') return dir(() => ['i2c', 'platform', 'spi', 'usb']);
  if (['sys/bus/i2c', 'sys/bus/spi', 'sys/bus/usb'].includes(j)) return dir(() => ['devices', 'drivers', 'drivers_autoprobe', 'uevent']);
  if (j === 'sys/bus/platform') return dir(() => ['devices', 'drivers', 'drivers_autoprobe', 'drivers_probe', 'uevent']);
  if (j === 'sys/bus/platform/devices') return dir(() => STATIC_PLAT_DEV.concat(S.pdevs.map(devName)).sort());
  if (p.length === 5 && j.startsWith('sys/bus/platform/devices/')) {
    const d = S.pdevs.find(x => devName(x) === p[4]);
    if (d) return dir(() => ['driver_override', 'modalias', 'power', 'subsystem', 'uevent'].concat(d.driver ? ['driver'] : [], d.of_node ? ['of_node'] : []));
    if (STATIC_PLAT_DEV.includes(p[4])) return dir(() => ['driver', 'modalias', 'of_node', 'power', 'subsystem', 'uevent']);
    return null;
  }
  if (p.length === 6 && j.startsWith('sys/bus/platform/devices/')) {
    const d = S.pdevs.find(x => devName(x) === p[4]);
    if (!d) return null;
    if (p[5] === 'modalias') return file(() => (d.of_node ? 'of:N' + d.of_node.name + 'T(null)C' + dtStrings(d.of_node, 'compatible')[0] : 'platform:' + d.name) + '\n');
    if (p[5] === 'driver' && d.driver) return { t: 'link', to: '../../../bus/platform/drivers/' + d.driver.name };
    if (p[5] === 'uevent') return file(() => 'DRIVER=' + (d.driver ? d.driver.name : '') + '\nMODALIAS=platform:' + d.name + '\n', null, 0o644);
    return null;
  }
  if (j === 'sys/bus/platform/drivers') return dir(() => STATIC_PLAT_DRV.concat(S.pdrvs.map(d => d.name)).sort());
  if (p.length === 5 && j.startsWith('sys/bus/platform/drivers/')) {
    const drv = S.pdrvs.find(x => x.name === p[4]);
    if (drv) return dir(() => ['bind', 'module', 'uevent', 'unbind'].concat(S.pdevs.filter(x => x.driver === drv).map(devName)));
    if (STATIC_PLAT_DRV.includes(p[4])) return dir(() => ['bind', 'uevent', 'unbind']);
    return null;
  }
  if (j === 'sys/firmware') return dir(() => ['devicetree', 'fdt']);
  if (j === 'sys/firmware/devicetree') return dir(() => ['base']);
  if (j.startsWith('sys/firmware/devicetree/base')) {
    let n = S.dt; const rest = p.slice(4);
    for (let i = 0; i < rest.length; i++) {
      const ch = n.children.find(c => c.full === rest[i]);
      if (ch) { n = ch; continue; }
      if (i === rest.length - 1 && n.props[rest[i]]) { const v = n.props[rest[i]]; return file(() => latin(propBytes(v)), null, 0o444, { raw: () => propBytes(v), size: propBytes(v).length }); }
      if (i === rest.length - 1 && rest[i] === 'name') return file(() => n.name + '\0', null, 0o444, { raw: () => propBytes([{ t: 'str', v: n.name }]) });
      return null;
    }
    return dir(() => ['name'].concat(Object.keys(n.props), n.children.map(c => c.full)).sort());
  }
  if (j === 'sys/module') return dir(() => ['kernel', 'printk', 'usbcore'].concat(Object.keys(S.mods)).sort());
  if (p[0] === 'sys' && p[1] === 'module' && S.mods[p[2]]) {
    const m = S.mods[p[2]];
    if (p.length === 3) return dir(() => ['coresize', 'holders', 'initstate', 'refcnt', 'sections', 'srcversion', 'taint', 'uevent']);
    if (p[3] === 'refcnt') return file(() => m.refcnt + '\n');
    if (p[3] === 'initstate') return file(() => 'live\n');
    if (p[3] === 'taint') return file(() => 'O\n');
    if (p[3] === 'coresize') return file(() => m.def.size + '\n');
  }
  return null;
}
S.lookup = lookup;
S.isRoot = () => S.user === 'root';

function modList() {
  const base = [{ name: 'usb_f_acm', size: 16384, used: 2 }, { name: 'u_serial', size: 20480, used: 3, by: 'usb_f_acm' },
    { name: 'usb_f_rndis', size: 32768, used: 2 }, { name: 'u_ether', size: 20480, used: 2, by: 'usb_f_rndis' },
    { name: 'libcomposite', size: 65536, used: 16, by: 'usb_f_acm,usb_f_rndis' }, { name: 'evdev', size: 24576, used: 1 }];
  const mine = Object.values(S.mods).reverse().map(m => ({ name: m.def.name, size: m.def.size, used: m.refcnt, out: true }));
  return mine.concat(base);
}
S.modList = modList;

/* ==========================================================================
   Shell
   ========================================================================== */
S.user = 'debian';
S.cwd = DRV;
S.prompt = () => S.user + '@beaglebone:' + (S.cwd === HOME ? '~' : S.cwd.startsWith(HOME + '/') && S.user !== 'root' ? '~' + S.cwd.slice(HOME.length) : S.cwd) + (S.user === 'root' ? '# ' : '$ ');

function tokenize(s) {
  const out = []; let cur = '', q = null, any = false, glob = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === q) q = null; else if (c === '\\' && q === '"' && i + 1 < s.length) cur += s[++i]; else cur += c; continue; }
    if (c === '"' || c === "'") { q = c; any = true; continue; }
    if (c === '\\' && i + 1 < s.length) { cur += s[++i]; any = true; continue; }
    if (/\s/.test(c)) { if (cur || any) out.push({ v: cur, glob }); cur = ''; any = false; glob = false; continue; }
    if (c === '>' || c === '<') {
      if (cur || any) out.push({ v: cur, glob }); cur = ''; any = false; glob = false;
      if (c === '>' && s[i + 1] === '>') { out.push({ op: '>>' }); i++; } else out.push({ op: c });
      continue;
    }
    if (c === '2' && s[i + 1] === '>' && !cur) { out.push({ op: '2>' }); i++; continue; }
    if (c === '*' || c === '?') glob = true;
    cur += c;
  }
  if (q) throw new Error('thiếu dấu ' + q + ' đóng');
  if (cur || any) out.push({ v: cur, glob });
  return out;
}
function splitTop(s, seps) {
  /* tách theo ; && || | nhưng tôn trọng dấu nháy */
  const parts = []; let cur = '', q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { cur += c; if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    let hit = null;
    for (const sp of seps) if (s.startsWith(sp, i)) { hit = sp; break; }
    if (hit) { parts.push({ s: cur, sep: hit }); cur = ''; i += hit.length - 1; continue; }
    cur += c;
  }
  parts.push({ s: cur, sep: null });
  return parts;
}
function expandGlob(tok) {
  if (!tok.glob) return [tok.v];
  const abs = normPath(tok.v, S.cwd);
  const i = abs.lastIndexOf('/');
  const d = lookup(abs.slice(0, i) || '/');
  if (!d || d.t !== 'dir') return [tok.v];
  const re = new RegExp('^' + abs.slice(i + 1).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
  const m = d.list().filter(n => re.test(n)).sort();
  if (!m.length) return [tok.v];
  const pre = tok.v.slice(0, tok.v.lastIndexOf('/') + 1);
  return m.map(n => pre + n);
}

const enc = s => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 0xff; return u; };
S.enc = enc;
const showText = u8 => latin(u8).replace(/\0/g, '');

function fmtDate() {
  const d = new Date(); const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return M[d.getMonth()] + ' ' + String(d.getDate()).padStart(2) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}
function modeStr(m, t) {
  const r = (b, ch) => (m & b ? ch : '-');
  return t + r(0o400, 'r') + r(0o200, 'w') + r(0o100, 'x') + r(0o40, 'r') + r(0o20, 'w') + r(0o10, 'x') + r(0o4, 'r') + r(0o2, 'w') + r(0o1, 'x');
}

/* đọc toàn bộ một file (dùng cho cat/hexdump) */
function readAll(path, ctx, prog) {
  const n = lookup(path);
  if (!n) { ctx.err(prog + ': ' + path + ': No such file or directory'); return null; }
  if (n.t === 'dir') { ctx.err(prog + ': ' + path + ': Is a directory'); return null; }
  if (n.t === 'link') { ctx.err(prog + ': ' + path + ': Is a directory'); return null; }
  if (n.t === 'sdev') {
    if (n.name === 'null') return new Uint8Array(0);
    if (n.name === 'zero' || n.name === 'urandom' || n.name === 'random') { ctx.err(prog + ': (file vô tận — dùng dd với count=, Ctrl+C để dừng)'); return null; }
    ctx.err(prog + ': ' + path + ': Permission denied'); return null;
  }
  if (n.t === 'file') {
    if (!n.read) { ctx.err(prog + ': ' + path + ': Permission denied'); return null; }
    if (!(n.mode & 0o444) && S.user !== 'root') { ctx.err(prog + ': ' + path + ': Permission denied'); return null; }
    if (n.ko && prog === 'cat') return enc('\x7fELF\x01\x01\x01' + '\0'.repeat(9) + '\x01\0(\0 [file .ko nhị phân — dùng "modinfo ' + n.ko + '"]\n');
    return n.raw ? n.raw() : enc(n.read());
  }
  /* char device */
  const f = vfs_open(path, 'r');
  if (typeof f === 'number') { ctx.err(prog + ': ' + path + ': ' + strerror(f)); return null; }
  const chunks = [];
  for (let guard = 0; guard < 64; guard++) {
    const r = vfs_read(f, 131072);
    if (typeof r === 'number') { ctx.err(prog + ': ' + path + ': ' + strerror(r)); break; }
    if (!r.length) break;
    chunks.push(r);
  }
  vfs_close(f);
  const tot = chunks.reduce((a, c) => a + c.length, 0), all = new Uint8Array(tot);
  let o = 0; chunks.forEach(c => { all.set(c, o); o += c.length; });
  return all;
}

/* ghi vào file (redirect > hoặc tee) */
function writeTo(path, data, append, ctx, prog, asUser) {
  const who = asUser || S.user;
  const n = lookup(path);
  const pfx = prog || 'bash';
  if (!n) {
    const parent = lookup(path.slice(0, path.lastIndexOf('/')) || '/');
    if (parent && parent.t === 'dir' && path.startsWith(HOME + '/')) { S.files[path] = append && S.files[path] ? S.files[path] + latin(data) : latin(data); emit('fs'); return 0; }
    ctx.err(pfx + ': ' + path + ': ' + (parent ? 'Permission denied' : 'No such file or directory')); return 1;
  }
  if (n.t === 'dir') { ctx.err(pfx + ': ' + path + ': Is a directory'); return 1; }
  if (n.t === 'sdev') { if (n.name === 'null') return 0; ctx.err(pfx + ': ' + path + ': Permission denied'); return 1; }
  if (n.t === 'file') {
    if (n.user) { n.write(latin(data), append); emit('fs'); return 0; }
    if (!n.write || (who !== 'root' && !(n.mode & 0o002))) { ctx.err(pfx + ': ' + path + ': Permission denied'); return 1; }
    const r = n.write(latin(data));
    emit('fs');
    if (r < 0) { ctx.err(pfx + ': write error: ' + strerror(r)); return 1; }
    return 0;
  }
  if (n.t === 'chr') {
    const saved = S.user; S.user = who;
    const f = vfs_open(path, 'w');
    S.user = saved;
    if (typeof f === 'number') { ctx.err(pfx + ': ' + path + ': ' + strerror(f)); return 1; }
    let off = 0, rc = 0;
    while (off < data.length) {
      const r = vfs_write(f, data.slice(off));
      if (r < 0) { ctx.err(pfx + ': write error: ' + strerror(r)); rc = 1; break; }
      off += r;
    }
    vfs_close(f);
    return rc;
  }
  ctx.err(pfx + ': ' + path + ': Permission denied'); return 1;
}

function hexdump(u8) {
  const L = []; let prev = null, star = false;
  for (let o = 0; o < u8.length; o += 16) {
    const row = u8.slice(o, o + 16);
    const key = Array.from(row).join(',');
    if (key === prev && row.length === 16) { if (!star) { L.push('*'); star = true; } continue; }
    prev = key; star = false;
    let hx = '';
    for (let i = 0; i < 16; i++) { hx += i < row.length ? row[i].toString(16).padStart(2, '0') + ' ' : '   '; if (i === 7) hx += ' '; }
    const asc = Array.from(row, c => (c >= 32 && c < 127 ? String.fromCharCode(c) : '.')).join('');
    L.push(o.toString(16).padStart(8, '0') + '  ' + hx + ' |' + asc + '|');
  }
  L.push(u8.length.toString(16).padStart(8, '0'));
  return L.join('\n');
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

const HELP = [
  ['Module', 'insmod <file.ko> · rmmod <tên> · lsmod · modinfo <file.ko>'],
  ['Log kernel', 'dmesg · dmesg | tail -n 5 · dmesg -C (xóa) · cat /proc/sys/kernel/printk'],
  ['File', 'ls [-l] · cd · pwd · cat <file> · hexdump -C <file> · tree'],
  ['Tạo file', 'mkdir -p <thư mục> · nano <file> · touch <file> · echo "abc" > <file> · cat > <file> <<\'EOF\' … EOF · cp · mv · rm [-r]'],
  ['GPIO/I2C', 'gpiodetect · gpioinfo gpiochip2 · gpiofind P8_07 · gpioset gpiochip2 2=1 · gpioget gpiochip2 2 · sudo i2cdetect -y -r 0'],
  ['Build', 'make (board ảo: chỉ kiểm tra tĩnh code bài tập, không biên dịch thật)'],
  ['Thiết bị', 'dd if=… of=… bs=… count=… skip=… seek=… · cat /proc/devices · ls -l /dev/pcd*'],
  ['sysfs', 'ls /sys/class · ls /sys/bus/platform/devices · ls /sys/firmware/devicetree/base'],
  ['Ứng dụng', './lcd_app.elf (cần gpio-sysfs.ko) · ./dev_read.elf <n>'],
  ['Khác', 'sudo <lệnh> · sudo -s · exit · whoami · uname -a · clear · history · reboot'],
  ['Phím', '↑/↓ lịch sử lệnh · Tab hoàn thành tên · Ctrl+C dừng · Ctrl+L xóa màn hình']
];

const CMDS = {};
CMDS.help = (a, c) => { c.out('Các lệnh có trong BeagleBone ảo:'); HELP.forEach(([k, v]) => c.out('  ' + k.padEnd(11) + v)); return 0; };
CMDS.clear = (a, c) => { c.clear(); return 0; };
CMDS.pwd = (a, c) => { c.out(S.cwd); return 0; };
CMDS.whoami = (a, c) => { c.out(S.user); return 0; };
CMDS.id = (a, c) => { c.out(S.user === 'root' ? 'uid=0(root) gid=0(root) groups=0(root)' : 'uid=1000(debian) gid=1000(debian) groups=1000(debian),27(sudo),999(gpio)'); return 0; };
CMDS.hostname = (a, c) => { c.out('beaglebone'); return 0; };
CMDS.date = (a, c) => { c.out(new Date().toString().replace(/ GMT.*$/, '')); return 0; };
CMDS.uname = (a, c) => {
  if (a.includes('-r')) c.out(KVER);
  else if (a.includes('-a')) c.out('Linux beaglebone ' + KVER + ' #1 SMP PREEMPT armv7l GNU/Linux');
  else if (a.includes('-m')) c.out('armv7l');
  else c.out('Linux');
  return 0;
};
CMDS.history = (a, c) => { S.hist.forEach((h, i) => c.out(String(i + 1).padStart(5) + '  ' + h)); return 0; };
CMDS.cd = (a, c) => {
  const t = normPath(a[0] || '~', S.cwd);
  const n = lookup(t);
  if (!n || n.t !== 'dir') { c.err('bash: cd: ' + (a[0] || '') + ': ' + (n ? 'Not a directory' : 'No such file or directory')); return 1; }
  S.cwd = t; return 0;
};
CMDS.ls = (a, c) => {
  const long = a.some(x => /^-\w*l/.test(x));
  const paths = a.filter(x => !x.startsWith('-'));
  if (!paths.length) paths.push('.');
  let rc = 0;
  paths.forEach((pp, idx) => {
    const abs = normPath(pp, S.cwd);
    const n = lookup(abs);
    if (!n) { c.err("ls: cannot access '" + pp + "': No such file or directory"); rc = 2; return; }
    const entries = n.t === 'dir' ? n.list().map(nm => ({ nm, n: lookup(abs.replace(/\/$/, '') + '/' + nm) })) : [{ nm: pp, n }];
    if (paths.length > 1 && n.t === 'dir') c.out((idx ? '\n' : '') + pp + ':');
    if (long) {
      if (n.t === 'dir') c.out('total ' + entries.length * 4);
      entries.forEach(({ nm, n: e }) => {
        if (!e) return;
        const t = e.t === 'dir' ? 'd' : e.t === 'chr' ? 'c' : e.t === 'link' ? 'l' : e.t === 'sdev' ? 'c' : '-';
        let mode, size;
        if (e.t === 'dir') { mode = 'drwxr-xr-x'; size = '0'; }
        else if (e.t === 'chr') { mode = e.mode; size = MAJOR(e.devt) + ', ' + MINOR(e.devt); }
        else if (e.t === 'sdev') { const sd = SDEV_NUM[e.name] || ['c', '1, 3', 'crw-rw-rw-']; mode = sd[2]; size = sd[1]; }
        else if (e.t === 'link') { mode = 'lrwxrwxrwx'; size = '0'; }
        else { mode = modeStr(e.mode, t); size = String(e.attr ? 4096 : (e.size || 4096)); }
        const owner = abs.startsWith(HOME) ? 'debian debian' : 'root   root  ';
        const cls = e.t === 'dir' ? 'ls-d' : e.t === 'chr' || e.t === 'sdev' ? 'ls-c' : e.t === 'link' ? 'ls-l' : e.exe ? 'ls-x' : e.ko ? 'ls-k' : '';
        c.out([[mode + ' 1 ' + owner + ' ' + size.padStart(6) + ' ' + fmtDate() + ' ', ''], [nm, cls], [e.t === 'link' ? ' -> ' + e.to : '', '']]);
      });
    } else if (!c.tty) {
      entries.forEach(({ nm }) => c.out(nm));
    } else {
      const segs = [];
      entries.forEach(({ nm, n: e }, i) => {
        const cls = !e ? '' : e.t === 'dir' ? 'ls-d' : e.t === 'chr' || e.t === 'sdev' ? 'ls-c' : e.t === 'link' ? 'ls-l' : e.exe ? 'ls-x' : e.ko ? 'ls-k' : '';
        segs.push([nm, cls]); if (i < entries.length - 1) segs.push(['  ', '']);
      });
      if (segs.length) c.out(segs);
    }
  });
  return rc;
};
CMDS.tree = (a, c) => {
  const root = normPath(a[0] || '.', S.cwd);
  const n = lookup(root);
  if (!n || n.t !== 'dir') { c.err(root + ' [error opening dir]'); return 2; }
  c.out(a[0] || '.');
  let nd = 0, nf = 0;
  const walk = (p, pre, depth) => {
    const kids = lookup(p).list();
    kids.forEach((k, i) => {
      const last = i === kids.length - 1, e = lookup(p + '/' + k);
      c.out(pre + (last ? '└── ' : '├── ') + k + (e && e.t === 'link' ? ' -> ' + e.to : ''));
      if (e && e.t === 'dir' && depth < 3 && !/^(power|subsystem)$/.test(k)) { nd++; walk(p + '/' + k, pre + (last ? '    ' : '│   '), depth + 1); } else nf++;
    });
  };
  walk(root, '', 0);
  c.out('\n' + nd + ' directories, ' + nf + ' files');
  return 0;
};
CMDS.cat = (a, c) => {
  const fl = a.filter(x => /^-[A-Za-z]+$/.test(x)).join('');
  const showAll = /[AET]/.test(fl), num = /n/.test(fl);
  a = a.filter(x => !/^-[A-Za-z]+$/.test(x));
  /* cat -A: TAB hiện thành ^I, cuối dòng có $ (cách kiểm tra Makefile dùng TAB hay dấu cách) */
  const fmt = t => {
    if (!showAll && !num) return t;
    let ls = t.split('\n'); const end = ls[ls.length - 1] === '' ? ls.pop() === '' : false;
    ls = ls.map((l, i) => (num ? String(i + 1).padStart(6) + '\t' : '') + (showAll ? l.replace(/\t/g, '^I') + '$' : l));
    return ls.join('\n') + (end ? '\n' : '');
  };
  if (!a.length) { c.raw(fmt(c.stdin || '')); return 0; }
  let rc = 0;
  for (const f of a) {
    const d = readAll(normPath(f, S.cwd), c, 'cat');
    if (d === null) { rc = 1; continue; }
    const t = showText(d);
    if (t) c.raw(fmt(t));
  }
  return rc;
};
CMDS.hexdump = (a, c) => {
  const f = a.filter(x => !x.startsWith('-'))[0];
  const d = f ? readAll(normPath(f, S.cwd), c, 'hexdump') : enc(c.stdin || '');
  if (d === null) return 1;
  c.out(hexdump(d)); return 0;
};
CMDS.xxd = CMDS.hexdump;
CMDS.echo = (a, c) => {
  let nl = true, esc = false;
  while (a[0] && /^-[neE]+$/.test(a[0])) { if (a[0].includes('n')) nl = false; if (a[0].includes('e')) esc = true; a = a.slice(1); }
  let s = a.join(' ');
  if (esc) s = s.replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\x([0-9a-fA-F]{2})/g, (m, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\0/g, '\0');
  c.raw(s + (nl ? '\n' : ''));
  return 0;
};
CMDS.printf = (a, c) => { c.raw((a[0] || '').replace(/\\n/g, '\n').replace(/%s/g, () => a[1] || '')); return 0; };
CMDS.dmesg = (a, c) => {
  const clr = a.some(x => /^-\w*[Cc]/.test(x));
  const lv = (() => { const i = a.findIndex(x => x === '-l' || x === '--level'); return i >= 0 ? a[i + 1] : null; })();
  if (clr && S.user !== 'root') { c.err('dmesg: read kernel buffer failed: Operation not permitted'); return 1; }
  const L = { emerg: 0, alert: 1, crit: 2, err: 3, warn: 4, notice: 5, info: 6, debug: 7 };
  const want = lv ? lv.split(',').map(x => L[x]) : null;
  if (!a.some(x => x === '-C')) S.klog.forEach(e => { if (!want || want.includes(e.l)) c.out([[S.fmtLog(e), e.l <= 3 ? 'k-err' : e.l === 4 ? 'k-warn' : '']]); });
  if (clr) S.klog = [];
  emit('klog-clear');
  return 0;
};
CMDS.tail = (a, c) => {
  let n = 10; const i = a.indexOf('-n'); if (i >= 0) n = +a[i + 1]; else { const m = a.find(x => /^-\d+$/.test(x)); if (m) n = +m.slice(1); }
  const files = a.filter((x, k) => !x.startsWith('-') && !(i >= 0 && k === i + 1));
  const src = files.length ? showText(readAll(normPath(files[0], S.cwd), c, 'tail') || new Uint8Array()) : (c.stdin || '');
  const lines = src.replace(/\n$/, '').split('\n');
  c.out(lines.slice(-n).join('\n')); return 0;
};
CMDS.head = (a, c) => {
  let n = 10; const i = a.indexOf('-n'); if (i >= 0) n = +a[i + 1]; else { const m = a.find(x => /^-\d+$/.test(x)); if (m) n = +m.slice(1); }
  const files = a.filter((x, k) => !x.startsWith('-') && !(i >= 0 && k === i + 1));
  const src = files.length ? showText(readAll(normPath(files[0], S.cwd), c, 'head') || new Uint8Array()) : (c.stdin || '');
  c.out(src.replace(/\n$/, '').split('\n').slice(0, n).join('\n')); return 0;
};
CMDS.grep = (a, c) => {
  const ic = a.includes('-i'); const args = a.filter(x => !x.startsWith('-'));
  let pat = args[0] || '';
  if (!a.includes('-E')) pat = pat.replace(/\\\|/g, '|').replace(/\\([()])/g, '$1'); /* BRE: \| \( \) */
  let re; try { re = new RegExp(pat, ic ? 'i' : ''); } catch (e) { re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), ic ? 'i' : ''); }
  const src = args[1] ? showText(readAll(normPath(args[1], S.cwd), c, 'grep') || new Uint8Array()) : (c.stdin || '');
  const m = src.split('\n').filter(l => re.test(l));
  if (m.length) c.out(m.join('\n'));
  return m.length ? 0 : 1;
};
CMDS.wc = (a, c) => { const s = c.stdin || ''; c.out(a.includes('-l') ? String(s.split('\n').length - 1) : String(s.length)); return 0; };
CMDS.tee = (a, c, ctx2) => {
  const ap = a.includes('-a'); const files = a.filter(x => !x.startsWith('-'));
  const data = enc(c.stdin || '');
  let rc = 0;
  files.forEach(f => { rc |= writeTo(normPath(f, S.cwd), data, ap, c, 'tee', c.asUser); });
  c.raw(c.stdin || '');
  return rc;
};
CMDS.lsmod = (a, c) => {
  c.out('Module                  Size  Used by');
  modList().forEach(m => c.out(m.name.padEnd(22) + String(m.size).padStart(7) + '  ' + m.used + (m.by ? ' ' + m.by : '')));
  return 0;
};
CMDS.modinfo = (a, c) => {
  const f = a[0];
  if (!f) { c.err('modinfo: ERROR: missing module or filename.'); return 1; }
  const key = f.replace(/^.*\//, '');
  const def = MODS[key] || MODS[key + '.ko'];
  if (!def) { c.err('modinfo: ERROR: Module ' + f + ' not found.'); return 1; }
  const fn = MODS[key] ? normPath(f, S.cwd) : DRV + '/' + key + '.ko';
  c.out('filename:       ' + fn);
  for (const k of ['board', 'description', 'author', 'license']) if (def.info[k]) c.out((k + ':').padEnd(16) + def.info[k]);
  c.out('srcversion:     ' + (def.name.length * 0x9e3779b1 >>> 0).toString(16).toUpperCase().padStart(8, '0') + 'C0FFEE1D2B3A');
  c.out('depends:        ');
  c.out('name:           ' + def.name);
  c.out('vermagic:       ' + (def.bad ? '5.4.0-150-generic SMP mod_unload modversions ' : KVER + ' SMP preempt mod_unload modversions ARMv7 p2v8 '));
  return 0;
};
CMDS.insmod = (a, c) => {
  const f = a[0];
  if (!f) { c.err('Usage: insmod filename [args]'); return 1; }
  const abs = normPath(f, S.cwd);
  const key = abs.startsWith(DRV + '/') ? abs.slice(DRV.length + 1) : null;
  if (!key || !MODS[key]) { c.err('insmod: ERROR: could not load module ' + f + ': No such file or directory'); return 1; }
  if (S.user !== 'root') { c.err('insmod: ERROR: could not insert module ' + f + ': Operation not permitted'); c.hint('Cần quyền root: dùng "sudo insmod ' + f + '" hoặc "sudo -s" trước.'); return 1; }
  const r = insmod(key);
  if (r.err) {
    c.err('insmod: ERROR: could not insert module ' + f + ': ' + (r.msg || strerror(r.err)));
    if (r.err === E.EEXIST && S.mods[MODS[key].name]) c.hint('Module "' + MODS[key].name + '" đã được nạp rồi. rmmod trước nếu muốn nạp lại.');
    else if (r.err === E.EEXIST) c.hint('Một module khác đã tạo class cùng tên (xem dmesg). Hãy rmmod module cũ trước.');
    else if (r.msg) c.hint('File .ko này build cho kernel/kiến trúc khác (x86). Phải cross-compile bằng ARCH=arm CROSS_COMPILE=arm-linux-gnueabihf- với đúng kernel source của board.');
    return 1;
  }
  return 0;
};
CMDS.rmmod = (a, c) => {
  const f = a.filter(x => !x.startsWith('-'))[0];
  if (!f) { c.err('Usage: rmmod [options] modulename ...'); return 1; }
  if (S.user !== 'root') { c.err('rmmod: ERROR: ../libkmod/libkmod-module.c:793 kmod_module_remove_module() could not remove \'' + f + '\': Operation not permitted'); c.hint('Cần quyền root: sudo rmmod ' + f); return 1; }
  const r = rmmod(f.replace(/^.*\//, ''));
  const nm = f.replace(/^.*\//, '').replace(/\.ko$/, '');
  if (r.err === 'notloaded') { c.err('rmmod: ERROR: Module ' + nm + ' is not currently loaded'); return 1; }
  if (r.err === 'inuse') { c.err('rmmod: ERROR: Module ' + nm + ' is in use'); c.hint('Có tiến trình đang mở file thiết bị của module này (refcnt > 0).'); return 1; }
  return 0;
};
CMDS.modprobe = (a, c) => { c.err('modprobe: FATAL: Module ' + (a[0] || '') + ' not found in directory /lib/modules/' + KVER); c.hint('modprobe chỉ tìm trong /lib/modules/<version>/. Module out-of-tree của khóa học nạp bằng insmod <file.ko>.'); return 1; };
CMDS.dd = (a, c) => {
  const o = {}; a.forEach(x => { const i = x.indexOf('='); if (i > 0) o[x.slice(0, i)] = x.slice(i + 1); });
  const num = v => { if (v === undefined) return undefined; const m = /^(\d+)([kKMG]?)$/.exec(v); if (!m) return NaN; return +m[1] * ({ '': 1, k: 1024, K: 1024, M: 1048576, G: 1 << 30 })[m[2]]; };
  const bs = num(o.bs) || 512, count = num(o.count), skip = num(o.skip) || 0, seek = num(o.seek) || 0;
  if ([bs, count === undefined ? 1 : count].some(isNaN)) { c.err("dd: invalid number: '" + (o.bs || o.count) + "'"); return 1; }
  let inF = null, inData = null, inPos = 0, src = o.if;
  if (!src) inData = enc(c.stdin || '');
  else {
    const p = normPath(src, S.cwd), n = lookup(p);
    if (!n) { c.err("dd: failed to open '" + src + "': No such file or directory"); return 1; }
    if (n.t === 'chr') { inF = vfs_open(p, 'r'); if (typeof inF === 'number') { c.err("dd: failed to open '" + src + "': " + strerror(inF)); return 1; } }
    else if (n.t === 'sdev' && (n.name === 'zero' || n.name === 'urandom' || n.name === 'random')) inData = n.name;
    else { const d = readAll(p, c, 'dd'); if (!d) return 1; inData = d; }
  }
  let outF = null, outBuf = [], dst = o.of;
  if (dst) {
    const p = normPath(dst, S.cwd), n = lookup(p);
    if (n && n.t === 'chr') { outF = vfs_open(p, 'w'); if (typeof outF === 'number') { if (inF) vfs_close(inF); c.err("dd: failed to open '" + dst + "': " + strerror(outF)); return 1; } }
    else if (n && n.t === 'sdev' && n.name === 'null') outF = 'null';
    else if (!n || n.t === 'file') outF = { path: p };
    else { c.err("dd: failed to open '" + dst + "': Permission denied"); return 1; }
  }
  const rd = k => {
    if (inF) return vfs_read(inF, k);
    if (inData === 'zero') return new Uint8Array(k);
    if (typeof inData === 'string') { const u = new Uint8Array(k); crypto.getRandomValues(u); return u; }
    const r = inData.slice(inPos, inPos + k); inPos += r.length; return r;
  };
  const fin = (rc) => { if (inF) vfs_close(inF); if (outF && outF.filp) vfs_close(outF); return rc; };
  if (skip) {
    if (inF) { const r = vfs_llseek(inF, skip * bs, 0); if (r < 0) { for (let i = 0; i < skip; i++) { const x = rd(bs); if (typeof x === 'number' || !x.length) break; } } }
    else if (inData && typeof inData !== 'string') inPos = skip * bs;
  }
  if (seek && outF && outF.filp) {
    const r = vfs_llseek(outF, seek * bs, 0);
    if (r < 0) { c.err("dd: '" + dst + "': cannot seek: " + strerror(r)); return fin(1); }
  }
  let fi = 0, pi = 0, fo = 0, po = 0, bytes = 0, rc = 0;
  const t0 = performance.now();
  for (let i = 0; count === undefined || i < count; i++) {
    if (count === undefined && i > 4096) break;
    const blk = rd(bs);
    if (typeof blk === 'number') { c.err("dd: error reading '" + src + "': " + strerror(blk)); rc = 1; break; }
    if (!blk.length) break;
    if (blk.length === bs) fi++; else pi++;
    if (outF && outF.filp) {
      let off = 0, err = 0;
      while (off < blk.length) { const r = vfs_write(outF, blk.slice(off)); if (r < 0) { err = r; break; } off += r; }
      bytes += off;
      if (off === blk.length && blk.length === bs) fo++; else if (off > 0) po++;
      if (err) { c.err("dd: error writing '" + dst + "': " + strerror(err)); rc = 1; break; }
    } else {
      if (outF && outF.path) outBuf.push(blk); else if (outF !== 'null') outBuf.push(blk);
      bytes += blk.length; if (blk.length === bs) fo++; else po++;
    }
  }
  if (!dst && outBuf.length) c.raw(showText(Uint8Array.from(outBuf.flatMap(x => Array.from(x)))) + '\n');
  if (outF && outF.path) writeTo(outF.path, Uint8Array.from(outBuf.flatMap(x => Array.from(x))), false, c, 'dd');
  const secs = Math.max(0.0004, (performance.now() - t0) / 1000);
  const hb = n => n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB' : (n / 1e3).toFixed(1) + ' kB';
  c.err(fi + '+' + pi + ' records in');
  c.err(fo + '+' + po + ' records out');
  c.err(bytes + ' bytes' + (bytes >= 1000 ? ' (' + hb(bytes) + ', ' + (bytes / 1024).toFixed(1) + ' KiB)' : '') + ' copied, ' + secs.toFixed(5) + ' s, ' + hb(bytes / secs) + '/s');
  return fin(rc);
};
CMDS.sudo = async (a, c) => {
  if (!a.length) { c.err('usage: sudo -h | -K | -k | -V'); return 1; }
  if (['-s', '-i', '-su'].includes(a[0]) || (['su', 'bash', 'sh'].includes(a[0]) && a.length === 1)) { S.user = 'root'; emit('user'); return 0; }
  const saved = S.user; S.user = 'root';
  try { return await runSimple(a, c); } finally { S.user = saved; }
};
/* sh -c "lệnh" / bash -c "lệnh": hay dùng với sudo để ghi vào file của root */
CMDS.sh = CMDS.bash = async (a, c) => {
  if (a[0] !== '-c' || a[1] === undefined) { c.err('board ảo chỉ hỗ trợ: ' + 'sh -c "lệnh"'); return 1; }
  let rc = 0, skip = false, parts;
  try { parts = splitTop(a[1], ['&&', '||', ';']); } catch (e) { c.err('sh: ' + e.message); return 2; }
  for (const part of parts) {
    if (!skip && part.s.trim()) rc = await runPipeline(part.s, c, c.stdin || undefined);
    if (c.stopped()) break;
    skip = (part.sep === '&&' && rc !== 0) || (part.sep === '||' && rc === 0);
  }
  return rc;
};
CMDS.su = (a, c) => { if (S.user !== 'root') { c.err('su: Authentication failure'); c.hint('Dùng "sudo -s" (mật khẩu mặc định của Debian trên BBB là temppwd — ở board ảo không cần).'); return 1; } return 0; };
CMDS.exit = (a, c) => { if (S.user === 'root') { S.user = 'debian'; emit('user'); } else c.out('logout (board ảo: không thể thoát, hãy tiếp tục học)'); return 0; };
CMDS.logout = CMDS.exit;
CMDS.reboot = async (a, c) => {
  if (S.user !== 'root') { c.err('Failed to set wall message, ignoring: Interactive authentication required.'); c.err('Failed to reboot system via logind: Interactive authentication required.'); return 1; }
  c.out('Connection to 192.168.7.2 closed by remote host… (đang khởi động lại)');
  await sleep(500); S.reboot(); c.clear();
  c.out('U-Boot SPL 2022.04 · U-Boot 2022.04 · Starting kernel ...');
  c.out('Debian GNU/Linux 12 beaglebone ttyS0'); c.out('beaglebone login: debian (auto-login)');
  S.user = 'debian'; emit('user');
  return 0;
};
CMDS.make = (a, c) => {
  const here = kids(S.cwd).filter(n => S.files[S.cwd + '/' + n] !== undefined);
  if (S.cwd === DRV) {
    c.out('make: Nothing to be done for \'all\'.  (các file .ko trong ~/drivers đã build sẵn)');
    c.hint('Board ảo không có gcc và kernel headers thật nên không biên dịch được. Trên BBB thật: sudo apt install build-essential linux-headers-$(uname -r) rồi make.');
    return 0;
  }
  if (!here.includes('Makefile') && !here.includes('makefile')) { c.err('make: *** No targets specified and no makefile found.  Stop.'); c.hint('Tạo Makefile trước, ví dụ: nano Makefile (xem bài "Tạo file và thư mục").'); return 2; }
  const mk = S.files[S.cwd + '/' + (here.includes('Makefile') ? 'Makefile' : 'makefile')];
  if (/^ {2,}\$\(MAKE\)|^ {2,}make /m.test(mk)) { c.err('Makefile:4: *** missing separator.  Stop.'); c.hint('Dòng lệnh trong Makefile phải bắt đầu bằng phím Tab, không phải dấu cách.'); return 2; }
  const srcs = here.filter(n => /\.c$/.test(n) && !/_app\.c$/.test(n));
  c.out('make -C /lib/modules/' + KVER + '/build M=' + S.cwd + ' modules');
  let rc = 0;
  srcs.forEach(n => {
    const r = S.checkSource ? S.checkSource(n, S.files[S.cwd + '/' + n]) : null;
    if (!r) { c.out('  (board ảo) ' + n + ': không có bộ kiểm tra cho file này'); return; }
    const ok = r.filter(x => x.ok).length;
    c.out('  (board ảo) kiểm tra ' + n + ': ' + ok + '/' + r.length + ' ý');
    r.filter(x => !x.ok).forEach(x => c.err('    chưa đạt: ' + x.t));
    if (ok < r.length) rc = 2;
  });
  c.hint('Board ảo không có trình biên dịch C thật: lệnh make ở đây chỉ chạy kiểm tra tĩnh của bài tập, không tạo ra file .ko. Muốn build và nạp thật: mở khóa học bằng ./start.sh (hoặc start.bat) rồi bấm "Build và chạy thật" ở trang bài tập, hoặc build trên PC Linux/BBB.');
  return rc;
};
CMDS.gcc = (a, c) => { c.err('gcc: board ảo không có trình biên dịch C.'); c.hint('Trên PC/BBB thật: sudo apt install build-essential, rồi gcc file.c -o file'); return 1; };
CMDS.cc = CMDS.gcc;
const inHome = p => p === HOME || p.startsWith(HOME + '/');
const userPath = (p, c, prog) => { if (!inHome(p)) { c.err(prog + ": cannot create '" + p + "': Permission denied"); c.hint('Board ảo chỉ cho tạo file và thư mục trong /home/debian (~).'); return false; } return true; };
CMDS.mkdir = (a, c) => {
  const par = a.some(x => /^-\w*p/.test(x)); const names = a.filter(x => !x.startsWith('-'));
  if (!names.length) { c.err('mkdir: missing operand'); return 1; }
  let rc = 0;
  names.forEach(nm => {
    const p = normPath(nm, S.cwd);
    if (!userPath(p, c, 'mkdir')) { rc = 1; return; }
    const ex = lookup(p);
    if (ex) { if (!par) { c.err("mkdir: cannot create directory '" + nm + "': File exists"); rc = 1; } return; }
    const parts = p.slice(HOME.length + 1).split('/');
    for (let i = 1; i <= parts.length; i++) {
      const q = HOME + '/' + parts.slice(0, i).join('/');
      const n = lookup(q);
      if (n && n.t !== 'dir') { c.err("mkdir: cannot create directory '" + nm + "': Not a directory"); rc = 1; return; }
      if (!n) { if (i < parts.length && !par) { c.err("mkdir: cannot create directory '" + nm + "': No such file or directory"); rc = 1; return; } S.dirs[q] = true; }
    }
  });
  emit('fs'); return rc;
};
CMDS.rmdir = (a, c) => {
  const nm = a.filter(x => !x.startsWith('-'))[0]; if (!nm) { c.err('rmdir: missing operand'); return 1; }
  const p = normPath(nm, S.cwd);
  if (!S.dirs[p]) { c.err("rmdir: failed to remove '" + nm + "': " + (lookup(p) ? 'Permission denied' : 'No such file or directory')); return 1; }
  if (kids(p).length) { c.err("rmdir: failed to remove '" + nm + "': Directory not empty"); return 1; }
  delete S.dirs[p]; emit('fs'); return 0;
};
CMDS.cp = (a, c) => {
  const f = a.filter(x => !x.startsWith('-'));
  if (f.length < 2) { c.err('cp: missing destination file operand'); return 1; }
  const src = normPath(f[0], S.cwd); let dst = normPath(f[1], S.cwd);
  const d = readAll(src, c, 'cp'); if (d === null) return 1;
  const dn = lookup(dst); if (dn && dn.t === 'dir') dst = dst + '/' + src.slice(src.lastIndexOf('/') + 1);
  if (!userPath(dst, c, 'cp')) return 1;
  return writeTo(dst, d, false, c, 'cp');
};
CMDS.mv = (a, c) => {
  const f = a.filter(x => !x.startsWith('-'));
  if (f.length < 2) { c.err('mv: missing destination file operand'); return 1; }
  const src = normPath(f[0], S.cwd);
  if (S.files[src] === undefined) { c.err("mv: cannot move '" + f[0] + "': " + (lookup(src) ? 'Permission denied' : 'No such file or directory')); return 1; }
  let dst = normPath(f[1], S.cwd); const dn = lookup(dst); if (dn && dn.t === 'dir') dst = dst + '/' + src.slice(src.lastIndexOf('/') + 1);
  if (!userPath(dst, c, 'mv')) return 1;
  S.files[dst] = S.files[src]; delete S.files[src]; emit('fs'); return 0;
};
CMDS.nano = async (a, c) => {
  const nm = a.filter(x => !x.startsWith('-'))[0];
  if (!nm) { c.err('nano (board ảo): cần tên file, ví dụ: nano hello.c'); return 1; }
  const p = normPath(nm, S.cwd); const n = lookup(p);
  if (n && n.t === 'dir') { c.err('nano: ' + nm + ' is a directory'); return 1; }
  const ro = n && !n.user;
  if (!n) { const par = lookup(p.slice(0, p.lastIndexOf('/')) || '/'); if (!par) { c.err('nano: ' + nm + ': No such file or directory'); return 1; } if (!userPath(p, c, 'nano')) return 1; }
  if (!S.openEditor) { c.err('nano: trình soạn thảo chưa sẵn sàng'); return 1; }
  const text = n ? (n.t === 'file' ? String(n.read()) : '') : '';
  /* ^O ghi file ngay như nano thật */
  await S.openEditor(nm, text, ro, t => { S.files[p] = t; emit('fs'); });
  return 0;
};
CMDS.vi = CMDS.vim = CMDS.nano;
CMDS.code = (a, c) => { c.err('code: VS Code chạy trên máy tính, không chạy trong board. Trên board ảo dùng nano ' + (a[0] || 'tên_file')); return 1; };

/* ---------- libgpiod v1 (Debian 12): gpiodetect, gpioinfo, gpiofind, gpioget, gpioset, gpiomon ---------- */
const HDR_GPIO = { 'gpio2.2': 'P8_07', 'gpio2.3': 'P8_08', 'gpio2.5': 'P8_09', 'gpio2.4': 'P8_10', 'gpio1.13': 'P8_11', 'gpio1.12': 'P8_12', 'gpio0.26': 'P8_14',
  'gpio1.15': 'P8_15', 'gpio1.14': 'P8_16', 'gpio2.12': 'P8_39', 'gpio2.10': 'P8_41', 'gpio2.11': 'P8_42', 'gpio2.8': 'P8_43', 'gpio2.9': 'P8_44', 'gpio2.6': 'P8_45', 'gpio2.7': 'P8_46',
  'gpio1.28': 'P9_12', 'gpio1.16': 'P9_15', 'gpio1.17': 'P9_23', 'gpio3.19': 'P9_27', 'gpio3.16': 'P9_30',
  'gpio1.21': 'USR_LED_0', 'gpio1.22': 'USR_LED_1', 'gpio1.23': 'USR_LED_2', 'gpio1.24': 'USR_LED_3' };
const CHIP_LABEL = ['gpio-0-31', 'gpio-32-63', 'gpio-64-95', 'gpio-96-127'];
const ledOwner = k => { const m = /^gpio1\.(2[1-4])$/.exec(k); return m ? 'beaglebone:green:usr' + (+m[1] - 21) : null; };
const chipOf = a => { const m = /^(?:\/dev\/)?(?:gpiochip)?([0-3])$/.exec(a || ''); return m ? +m[1] : null; };
const gpiodBusy = k => ledOwner(k) || (S.gpio[k] && S.gpio[k].owner);
CMDS.gpiodetect = (a, c) => { CHIP_LABEL.forEach((l, i) => c.out('gpiochip' + i + ' [' + l + '] (32 lines)')); return 0; };
CMDS.gpioinfo = (a, c) => {
  const chips = a.length ? a.map(chipOf) : [0, 1, 2, 3];
  for (let j = 0; j < chips.length; j++) {
    const ch = chips[j];
    if (ch === null) { c.err('gpioinfo: looking up chip ' + a[j] + ': No such file or directory'); return 1; }
    c.out('gpiochip' + ch + ' - 32 lines:');
    for (let i = 0; i < 32; i++) {
      const k = 'gpio' + ch + '.' + i, l = S.gpio[k], own = gpiodBusy(k);
      const nm = HDR_GPIO[k] ? '"' + HDR_GPIO[k] + '"' : 'unnamed';
      const dir = ledOwner(k) || (l && l.dir === 'out') ? 'output' : 'input';
      c.out('\tline ' + String(i).padStart(3) + ': ' + nm.padEnd(14) + ' ' + (own ? ('"' + own + '"').padEnd(26) + ' ' + dir.padEnd(7) + ' active-high [used]' : 'unused'.padEnd(26) + ' ' + dir.padEnd(7) + ' active-high'));
    }
  }
  return 0;
};
CMDS.gpiofind = (a, c) => {
  const k = Object.keys(HDR_GPIO).find(x => HDR_GPIO[x] === a[0]);
  if (!k) { c.err('gpiofind: line ' + (a[0] || '') + ' not found' ); c.hint('Tên chân trên board ảo dạng P8_07, P9_23, USR_LED_0.'); return 1; }
  const [, ch, ln] = /^gpio(\d)\.(\d+)$/.exec(k); c.out('gpiochip' + ch + ' ' + ln); return 0;
};
const gpiodArgs = (a, c, prog) => {
  const pos = a.filter(x => !x.startsWith('-'));
  if (a.includes('-c')) { const i = a.indexOf('-c'); pos.unshift(a[i + 1]); pos.splice(pos.indexOf(a[i + 1], 1), 1); c.hint('-c là cú pháp libgpiod 2.x (Debian 13). Debian 12 dùng libgpiod 1.6: ' + prog + ' gpiochip2 2…'); }
  const ch = chipOf(pos[0]);
  if (ch === null) { c.err(prog + ': error looking up GPIO chip "' + (pos[0] || '') + '"'); c.hint('Cách gọi (libgpiod 1.6): ' + prog + ' gpiochip2 2' + (prog === 'gpioset' ? '=1' : '')); return null; }
  return { ch, rest: pos.slice(1) };
};
CMDS.gpioget = (a, c) => {
  const r = gpiodArgs(a, c, 'gpioget'); if (!r) return 1;
  const out = [];
  for (const x of r.rest) {
    const k = 'gpio' + r.ch + '.' + x;
    if (!/^\d+$/.test(x) || +x > 31) { c.err('gpioget: invalid GPIO offset: ' + x); return 1; }
    if (gpiodBusy(k)) { c.err('gpioget: error reading GPIO values: Device or resource busy'); c.hint('Chân này đang bị ' + gpiodBusy(k) + ' giữ. Gỡ driver đó trước.'); return 1; }
    const l = line(k); out.push(String(l.dir === 'out' ? l.val : 0));
  }
  if (!out.length) { c.err('gpioget: at least one GPIO line offset must be specified'); return 1; }
  c.out(out.join(' ')); return 0;
};
CMDS.gpioset = async (a, c) => {
  const r = gpiodArgs(a, c, 'gpioset'); if (!r) return 1;
  if (!r.rest.length) { c.err('gpioset: at least one GPIO line offset to value mapping must be specified'); return 1; }
  const set = [];
  for (const x of r.rest) {
    const m = /^(\d+)=([01])$/.exec(x);
    if (!m || +m[1] > 31) { c.err('gpioset: invalid offset<->value mapping: ' + x); return 1; }
    const k = 'gpio' + r.ch + '.' + m[1];
    if (gpiodBusy(k)) { c.err('gpioset: error setting the GPIO line values: Device or resource busy'); c.hint('Chân này đang bị "' + gpiodBusy(k) + '" giữ. Với LED USR, dùng /sys/class/leds thay vì gpioset.'); return 1; }
    set.push([k, +m[2]]);
  }
  set.forEach(([k, v]) => { const l = line(k); l.dir = 'out'; setLine(k, v); emit('gpio', { k }); });
  const sec = /--sec(?:=|\s)?(\d+)/.exec(a.join(' ')) || (a.includes('-s') && [0, a[a.indexOf('-s') + 1]]);
  const wait = a.some(x => /^--mode=wait|^-m$/.test(x)) && a.join(' ').includes('wait');
  if (sec || wait) {
    const ms = sec ? (+sec[1] || 1) * 1000 : 1e9;
    for (let t = 0; t < ms && !c.stopped(); t += 100) await sleep(100);
  }
  return 0;
};
CMDS.gpiomon = async (a, c) => {
  const r = gpiodArgs(a, c, 'gpiomon'); if (!r) return 1;
  c.hint('Board ảo không có nút bấm thật nối vào chân này nên không có sự kiện nào. Trên board thật, mỗi lần nhấn nút sẽ in một dòng "event: RISING EDGE …". Ctrl+C để thoát.');
  while (!c.stopped()) await sleep(100);
  return 130;
};
/* i2c-tools */
CMDS.i2cdetect = (a, c) => {
  if (a.includes('-l')) { c.out('i2c-0\ti2c       \tOMAP I2C adapter                \tI2C adapter\ni2c-2\ti2c       \tOMAP I2C adapter                \tI2C adapter'); return 0; }
  const bus = a.filter(x => !x.startsWith('-'))[0];
  if (bus !== '0' && bus !== '2') { c.err('Error: Could not open file `/dev/i2c-' + (bus || '?') + '\': No such file or directory'); c.hint('Thử: i2cdetect -l rồi sudo i2cdetect -y -r 2'); return 1; }
  if (!S.isRoot()) { c.err('Error: Could not open file `/dev/i2c-' + bus + '\': Permission denied'); c.hint('Cần root: sudo i2cdetect -y -r ' + bus); return 1; }
  const used = bus === '0' ? { 0x24: 'UU', 0x34: 'UU', 0x50: 'UU', 0x70: 'UU' } : { 0x54: 'UU', 0x55: 'UU', 0x56: 'UU', 0x57: 'UU' };
  c.out('     0  1  2  3  4  5  6  7  8  9  a  b  c  d  e  f');
  for (let r = 0; r < 8; r++) {
    let l = (r * 16).toString(16).padStart(2, '0') + ':';
    for (let k = 0; k < 16; k++) { const ad = r * 16 + k; l += ' ' + (ad < 3 || ad > 0x77 ? '  ' : used[ad] || '--'); }
    c.out(l);
  }
  if (bus === '2') c.hint('Bus 2 (P9.19 SCL, P9.20 SDA): 54–57 là chỗ dành cho EEPROM của cape (driver at24 giữ sẵn). Nối module MPU-6050 vào sẽ thấy thêm địa chỉ 68.');
  else c.hint('UU = địa chỉ đang được driver kernel dùng: 24 PMIC TPS65217, 34/70 chip HDMI TDA19988, 50 EEPROM chứa tên và số serial của board.');
  return 0;
};
CMDS.ip = (a, c) => { c.out('3: usb0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state UP\n    inet 192.168.7.2/30 brd 192.168.7.3 scope global usb0'); return 0; };
CMDS.ifconfig = (a, c) => { c.out('usb0: flags=4163<UP,BROADCAST,RUNNING,MULTICAST>  mtu 1500\n        inet 192.168.7.2  netmask 255.255.255.252  broadcast 192.168.7.3'); return 0; };
CMDS.sleep = async (a, c) => { const ms = (+a[0] || 1) * 1000; for (let t = 0; t < ms && !c.stopped(); t += 100) await sleep(100); return 0; };
CMDS.true = () => 0; CMDS.false = () => 1;
CMDS.dtc = (a, c) => { c.err('dtc: dùng trên HOST. Ở khóa học HTML, hãy dùng "Phòng thí nghiệm device tree" (bài Device tree) để biên dịch và nạp dtb/dtbo vào board ảo.'); return 1; };
CMDS.mknod = (a, c) => {
  if (S.user !== 'root') { c.err('mknod: ' + (a[0] || '') + ': Operation not permitted'); return 1; }
  const [nm, t, ma, mi] = a;
  if (!nm || t !== 'c' || isNaN(+ma) || isNaN(+mi)) { c.err('Usage: mknod NAME c MAJOR MINOR'); return 1; }
  const p = normPath(nm, S.cwd);
  if (!p.startsWith('/dev/')) { c.err('mknod (board ảo): chỉ hỗ trợ tạo trong /dev'); return 1; }
  S.devnodes[p.slice(5)] = { devt: MKDEV(+ma, +mi), mode: 'crw-r--r--' }; emit('fs');
  return 0;
};
CMDS.rm = (a, c) => {
  const f = a.filter(x => !x.startsWith('-'))[0]; if (!f) { c.err('rm: missing operand'); return 1; }
  const p = normPath(f, S.cwd);
  if (p.startsWith('/dev/') && S.devnodes[p.slice(5)]) { if (S.user !== 'root') { c.err("rm: cannot remove '" + f + "': Permission denied"); return 1; } delete S.devnodes[p.slice(5)]; emit('fs'); return 0; }
  if (S.files[p] !== undefined) { delete S.files[p]; emit('fs'); return 0; }
  if (S.dirs[p]) {
    if (!a.some(x => /^-\w*r/i.test(x))) { c.err("rm: cannot remove '" + f + "': Is a directory"); return 1; }
    Object.keys(S.files).forEach(k => { if (k.startsWith(p + '/')) delete S.files[k]; });
    Object.keys(S.dirs).forEach(k => { if (k === p || k.startsWith(p + '/')) delete S.dirs[k]; });
    emit('fs'); return 0;
  }
  c.err("rm: cannot remove '" + f + "': " + (lookup(p) ? 'Operation not permitted' : 'No such file or directory')); return 1;
};
CMDS.touch = (a, c) => { const p = normPath(a[0] || '', S.cwd); if (!lookup(p)) return writeTo(p, new Uint8Array(0), false, c, 'touch'); return 0; };

/* --- ứng dụng ARM chạy trên board --- */
const APP = {};
APP['dev_read.elf'] = (a, c) => {
  if (a.length !== 1) { c.out('Wrong usage'); c.out('Correct usage: <file> <readcount>'); return 0; }
  let remaining = parseInt(a[0], 10) || 0;
  c.out('read requested = ' + remaining);
  const f = vfs_open('/dev/pcdev-0', 'r');
  if (typeof f === 'number') { c.err('open: ' + strerror(f)); if (f === E.ENOENT) c.hint('/dev/pcdev-0 chưa có. Nạp pcd_device_setup.ko + pcd_platform_driver.ko (hoặc pcd_platform_driver_dt.ko) trước.'); return 1; }
  c.out('open was successful');
  let total = 0, n = 0; const parts = [];
  while (n !== 2 && remaining) {
    const r = vfs_read(f, remaining);
    if (typeof r === 'number') { c.out('something went wrong'); break; }
    if (!r.length) { c.out('end of file '); break; }
    c.out('read ' + r.length + ' bytes of data '); total += r.length; remaining -= r.length; parts.push(r); n++;
  }
  c.out('total_read = ' + total);
  c.out('Data: ' + parts.map(showText).join(''));
  vfs_close(f);
  return 0;
};
APP['unload_all.sh'] = (a, c) => {
  if (S.user !== 'root') { c.err('rmmod: ERROR: could not remove module: Operation not permitted'); c.hint('Chạy bằng root: sudo ./unload_all.sh'); return 1; }
  let bad = 0;
  for (const m of UNLOAD_ORDER) {
    if (!S.mods[m]) continue;
    c.out('rmmod ' + m);
    const r = rmmod(m);
    if (r.err === 'inuse') { c.err('rmmod: ERROR: Module ' + m + ' is in use'); bad = 1; }
  }
  c.out('Xong: không còn module nào của khóa học.');
  return bad;
};
APP['lcd_app.elf'] = async (a, c) => {
  const G = S.LCD_PINS, base = '/sys/class/bone_gpios/';
  c.out('This Application prints your message on the 16x2 LCD');
  const wr = (lbl, attr, v) => {
    const n = lookup(base + lbl + '/' + attr);
    if (!n) return E.ENOENT;
    if (S.user !== 'root') return E.EACCES;
    return n.write(v);
  };
  const r0 = wr(G.RS, 'direction', 'out');
  if (r0 < 0) {
    c.err('gpio direction configure\n: ' + strerror(r0));
    c.hint(r0 === E.ENOENT ? 'Không thấy /sys/class/bone_gpios/gpio2.2 — hãy nạp gpio-sysfs.ko trước (sudo insmod gpio-sysfs.ko).' : 'Các file sysfs thuộc root: chạy bằng sudo ./lcd_app.elf hoặc sudo -s.');
    return 1;
  }
  ['RW', 'EN', 'D4', 'D5', 'D6', 'D7'].forEach(k => wr(G[k], 'direction', 'out'));
  Object.values(G).forEach(l => wr(l, 'value', '0'));
  c.raw('Enter your message(Max. 80 char) : ');
  const msg = ((await c.readLine()) || '').slice(0, 80);
  if (c.stopped()) return 130;
  c.out('Message ' + msg.length + ': ' + msg);
  const slow = () => S.slowMo;
  const gv = (k, v) => wr(G[k], 'value', v ? '1' : '0');
  const w4 = async d => { gv('D4', d & 1); gv('D5', (d >> 1) & 1); gv('D6', (d >> 2) & 1); gv('D7', (d >> 3) & 1); gv('EN', 0); gv('EN', 1); gv('EN', 0); if (slow()) await sleep(120); };
  const cmd = async b => { gv('RS', 0); gv('RW', 0); await w4(b >> 4); await w4(b); };
  const chr = async b => { gv('RS', 1); gv('RW', 0); await w4(b >> 4); await w4(b); };
  const str = async s => { for (const ch of s) { if (c.stopped()) return; await chr(ch.charCodeAt(0) & 0xff); } };
  const wait = async ms => { for (let t = 0; t < ms && !c.stopped(); t += 50) await sleep(50); };
  const setCur = async (r, col) => { col--; await cmd(col | (r === 1 ? 0x80 : 0xC0)); };
  await wait(40); gv('RS', 0); gv('RW', 0);
  await w4(3); await w4(3); await w4(3); await w4(2);
  await cmd(0x28); await cmd(0x0E); await cmd(0x01); await cmd(0x06);
  await wait(1000);
  const transition = async () => {
    await wait(1000); await setCur(1, 1); await cmd(0x01);
    for (let n = 0; n < 2; n++) { for (let i = 0; i < 16; i++) { if (c.stopped()) return; await chr(42); await wait(75); } await setCur(2, 16); await cmd(0x04); }
    await setCur(1, 1); await cmd(0x06); await wait(450); await cmd(0x01);
  };
  while (!c.stopped()) {
    await cmd(0x01); await str(msg); await wait(1000);
    if (msg.length > 16) for (let i = 0; i < msg.length - 16 && !c.stopped(); i++) { await cmd(0x18); await wait(500); }
    await cmd(0x01); await cmd(0x02);
    await transition(); if (c.stopped()) break;
    await cmd(0x80); await str('usb0'); await cmd(0xC0); await str('192.168.7.2'); await wait(1000);
    await transition(); if (c.stopped()) break;
    const d = new Date();
    await cmd(0x80); await str((d.getFullYear()) + '-' + d.getMonth() + '-' + d.getDate());
    await cmd(0xC0); await str(d.getHours() + ':' + d.getMinutes() + ':' + d.getSeconds()); await wait(1000);
    await transition();
  }
  return 130;
};

async function runSimple(argv, c) {
  const [cmd, ...args] = argv;
  if (cmd.includes('/') || APPS.includes(cmd)) {
    const p = normPath(cmd, S.cwd), n = lookup(p);
    if (!n) { c.err('bash: ' + cmd + ': No such file or directory'); return 127; }
    if (!n.exe) { c.err('bash: ' + cmd + ': Permission denied'); return 126; }
    if (!cmd.includes('/')) { c.err(cmd + ': command not found'); c.hint('Để chạy chương trình trong thư mục hiện tại phải gõ ./' + cmd); return 127; }
    return await APP[n.exe](args, c);
  }
  const f = CMDS[cmd];
  if (!f) {
    c.err('bash: ' + cmd + ': command not found');
    if (cmd === 'gcc' || cmd.startsWith('arm-')) c.hint('Trình biên dịch nằm trên HOST. Board ảo chỉ để nạp/chạy.');
    return 127;
  }
  return await f(args, c);
}

/* chạy một dòng lệnh. io: {out(segs|string), err(s), hint(s), raw(s), clear(), readLine(), stopped()} */
S.hist = [];
S.exec = async function (line, io, stdin) {
  line = line.trim();
  if (!line) return 0;
  S.hist.push(line);
  let rc = 0, skip = false;
  let parts;
  try { parts = splitTop(line, ['&&', '||', ';']); } catch (e) { io.err('bash: ' + e.message); return 2; }
  for (const part of parts) {
    if (!skip && part.s.trim()) { rc = await runPipeline(part.s, io, stdin); stdin = undefined; }
    if (io.stopped()) break;
    skip = (part.sep === '&&' && rc !== 0) || (part.sep === '||' && rc === 0);
  }
  S.lastIo = Date.now();
  emit('cmd', { line, rc });
  return rc;
};
async function runPipeline(s, io, stdin0) {
  const stages = splitTop(s, ['|']).map(x => x.s);
  let stdin = stdin0 === undefined ? null : stdin0, rc = 0;
  for (let i = 0; i < stages.length; i++) {
    let toks;
    try { toks = tokenize(stages[i]); } catch (e) { io.err('bash: ' + e.message); return 2; }
    const argv = []; let redir = null, inRedir = null, errNull = false;
    for (let k = 0; k < toks.length; k++) {
      const t = toks[k];
      if (t.op === '>' || t.op === '>>') { const nx = toks[++k]; if (!nx || nx.op) { io.err("bash: syntax error near unexpected token `newline'"); return 2; } redir = { path: normPath(nx.v, S.cwd), ap: t.op === '>>', raw: nx.v }; }
      else if (t.op === '<') { const nx = toks[++k]; inRedir = nx && normPath(nx.v, S.cwd); }
      else if (t.op === '2>') { k++; errNull = true; }
      else argv.push(...expandGlob(t));
    }
    if (!argv.length) continue;
    const last = i === stages.length - 1;
    let buf = '';
    const capture = !last || redir;
    const callerUser = S.user;
    const ctx = {
      stdin: stdin,
      tty: !capture,
      asUser: argv[0] === 'sudo' ? 'root' : null,
      out: (x) => { if (capture) buf += (Array.isArray(x) ? x.map(s => s[0]).join('') : x) + '\n'; else io.out(x); },
      raw: (x) => { if (capture) buf += x; else io.raw(x); },
      err: (x) => { if (!errNull) io.err(x); },
      hint: (x) => io.hint(x),
      clear: () => io.clear(),
      readLine: () => io.readLine(),
      stopped: () => io.stopped()
    };
    if (inRedir) { const d = readAll(inRedir, ctx, 'bash'); ctx.stdin = d ? showText(d) : ''; }
    if (argv[0] === 'sudo' && argv[1] === 'tee') ctx.asUser = 'root';
    rc = await runSimple(argv, ctx);
    if (redir) {
      if (argv[0] === 'sudo' && callerUser !== 'root' && !S.isRoot()) {
        /* redirect do shell của debian thực hiện chứ không phải sudo */
      }
      const r = writeTo(redir.path, enc(buf), redir.ap, ctx, 'bash', callerUser);
      if (r && argv[0] === 'sudo' && callerUser !== 'root') io.hint('Dấu ">" do shell của user ' + callerUser + ' thực hiện, không phải sudo. Dùng "sudo -s" trước, hoặc: echo ... | sudo tee ' + redir.raw);
      else if (r && callerUser !== 'root' && (redir.path.startsWith('/dev/') || redir.path.startsWith('/sys/') || redir.path.startsWith('/proc/'))) io.hint('File này thuộc root. Chạy "sudo -s" để có shell root (như trong video khóa học).');
      rc = r || rc;
      buf = '';
    }
    stdin = buf;
  }
  return rc;
}

/* hoàn thành bằng Tab */
S.complete = function (line) {
  const m = /(\S*)$/.exec(line); const word = m[1];
  const before = line.slice(0, line.length - word.length);
  const first = !before.trim() || /(\||&&|;|sudo)\s*$/.test(before);
  let cands = [];
  if (first && !word.includes('/')) cands = Object.keys(CMDS).concat(['./lcd_app.elf', './dev_read.elf', './unload_all.sh']).filter(x => x.startsWith(word));
  else {
    const i = word.lastIndexOf('/');
    const dpart = i >= 0 ? word.slice(0, i + 1) : '';
    const d = lookup(normPath(dpart || '.', S.cwd));
    if (d && d.t === 'dir') cands = d.list().filter(n => n.startsWith(word.slice(i + 1))).map(n => { const e = lookup(normPath(dpart + n, S.cwd)); return dpart + n + (e && e.t === 'dir' ? '/' : ''); });
  }
  if (!cands.length) return { line, list: [] };
  let pre = cands[0];
  for (const c of cands) while (!c.startsWith(pre)) pre = pre.slice(0, -1);
  const done = cands.length === 1 && !pre.endsWith('/') ? pre + ' ' : pre;
  return { line: before + (pre.length >= word.length ? done : word), list: cands.length > 1 ? cands : [] };
};

/* tiện ích cho phần bài tập: kiểm tra trạng thái */
S.loaded = n => !!S.mods[n];
S.hasLog = re => S.klog.some(e => (typeof re === 'string' ? e.m.includes(re) : re.test(e.m)));
S.devExists = n => !!S.devnodes[n];
S.memOf = (mod, idx) => {
  const m = S.mods[mod]; if (!m) return null;
  if (mod === 'pcd') return m.mem;
  if (mod === 'pcd_n') return m.devs[idx];
  return null;
};
S.lcdText = () => S.lcdView().map(r => r.map(x => x.ch).join('')).join('\n');
S.slowMo = false;
S.heartbeat = 0;

S.reboot();
})();
