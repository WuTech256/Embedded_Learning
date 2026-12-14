/* Phần 9: bài tập viết code (soạn ngay trên trang, tự kiểm tra, build thật trên PC/BBB)
   và trang xem toàn bộ source code của repo. Dữ liệu code: exercises-data.js, src-data.js */
(function () {
'use strict';
const { code, sh, note, warn, board, pc, steps, table, esc } = H;
const PART = 'Phần 9 · Bài tập code';
const EXS = window.EX_SRC || {};
const REPO = window.REPO_SRC || [];
const GH = 'https://github.com/niekiran/linux-device-driver-1/blob/master/';
const $ = (q, r) => (r || document).querySelector(q);
const $$ = (q, r) => Array.from((r || document).querySelectorAll(q));

/* ---------- lưu code của học viên ---------- */
const KEY = 'ldd-ex-v1';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
const put = (k, v) => { try { const s = load(); if (v === undefined) delete s[k]; else s[k] = v; localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* bỏ qua */ } };

function copyText(btn, text) {
  const old = btn.textContent;
  const done = msg => { btn.textContent = msg; setTimeout(() => { btn.textContent = old; }, 1500); };
  const fallback = () => {
    const box = btn.closest('.ex, .srcv').querySelector('.ex-fallback');
    if (!box) return done('Không copy được');
    box.hidden = false;
    box.querySelector('textarea').value = text;
    box.querySelector('textarea').select();
    done('Hãy copy tay ở ô bên dưới');
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => done('Đã copy'), fallback);
  else fallback();
}
const fallbackBox = '<div class="ex-fallback" hidden><p class="hint">Trình duyệt không cho copy tự động. Chọn hết ô dưới (Ctrl+A) rồi Ctrl+C:</p><textarea readonly rows="8"></textarea></div>';

/* ---------- kiểm tra tĩnh ---------- */
const stripC = s => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, '');
function fnBody(src, name) {
  const re = new RegExp('\\b' + name + '\\s*\\([^;{}]*\\)\\s*\\{');
  const m = re.exec(src);
  if (!m) return null;
  let i = m.index + m[0].length, d = 1;
  while (i < src.length && d) { const c = src[i++]; if (c === '{') d++; else if (c === '}') d--; }
  return src.slice(m.index, i);
}
function runChecks(ex, text) {
  const s = stripC(text);
  return ex.checks.map(c => {
    const scope = c.fn ? fnBody(s, c.fn) : s;
    if (scope == null) return { t: c.t, ok: false, why: 'Không tìm thấy hàm ' + c.fn + '()' };
    const n = (scope.match(new RegExp(c.re.source, 'g' + c.re.flags.replace('g', ''))) || []).length;
    return { t: c.t, ok: c.not ? n === 0 : n >= (c.min || 1) };
  });
}

/* ---------- 10 bài tập ---------- */
const EX = [
{
  id: 'bt01', ref: 'lkm', level: 'Dễ', time: '15 phút', title: 'Module có tham số',
  goal: '<p>Viết module chào hỏi nhận 2 tham số lúc nạp: <code>name</code> (chuỗi, mặc định "BeagleBone") và <code>times</code> (số lần chào, 1–10). Ví dụ <code>insmod bt01.ko name=Linux times=3</code> in 3 dòng "Hello Linux". Nếu <code>times</code> sai, module phải <b>từ chối nạp</b>.</p>',
  learn: ['module_param, MODULE_PARM_DESC và quyền của file /sys/module/…/parameters', 'Trả lỗi từ hàm init để insmod thất bại', 'pr_info, pr_err'],
  checks: [
    { t: 'Khai báo name là tham số kiểu charp', re: /module_param\s*\(\s*name\s*,\s*charp\s*,/ },
    { t: 'Khai báo times là tham số kiểu int', re: /module_param\s*\(\s*times\s*,\s*int\s*,/ },
    { t: 'Có mô tả tham số (MODULE_PARM_DESC)', re: /MODULE_PARM_DESC\s*\(/ },
    { t: 'Kiểm tra times nhỏ hơn 1', re: /times\s*<\s*1|times\s*<=\s*0|1\s*>\s*times|0\s*>=\s*times/, fn: 'bt01_init' },
    { t: 'Kiểm tra times lớn hơn 10', re: /times\s*>\s*10|times\s*>=\s*11|10\s*<\s*times/, fn: 'bt01_init' },
    { t: 'Trả về -EINVAL khi times sai', re: /return\s+-EINVAL/, fn: 'bt01_init' },
    { t: 'Dùng vòng lặp để chào nhiều lần', re: /\b(for|while)\s*\(/, fn: 'bt01_init' },
    { t: 'pr_info in ra name', re: /pr_info\s*\([^;]*\bname\b/, fn: 'bt01_init' }
  ],
  hints: [
    '<p>Cú pháp: <code>module_param(tên_biến, kiểu, quyền);</code>. Kiểu chuỗi là <code>charp</code> (char pointer), số nguyên là <code>int</code>. Quyền <code>0644</code> cho phép root sửa giá trị qua <code>/sys/module/bt01/parameters/</code>.</p>',
    '<p>Hàm init trả về số âm thì kernel hủy việc nạp và insmod báo lỗi. <code>-EINVAL</code> được insmod in thành "Invalid parameters".</p>',
    '<p>Chuỗi định dạng: <code>pr_info("bt01: Hello %s (%d/%d)\\n", name, i, times);</code></p>'
  ],
  run: String.raw`make
sudo insmod bt01.ko name=Linux times=3
sudo dmesg | tail -n 3
cat /sys/module/bt01/parameters/name /sys/module/bt01/parameters/times
sudo rmmod bt01
sudo insmod bt01.ko times=20          # phải bị từ chối
sudo dmesg | tail -n 1`,
  expect: `bt01: Hello Linux (1/3)
bt01: Hello Linux (2/3)
bt01: Hello Linux (3/3)
Linux
3
insmod: ERROR: could not insert module bt01.ko: Invalid parameters
bt01: times=20 is out of range 1..10`
},
{
  id: 'bt02', ref: 'pcd', level: 'Vừa', time: '30 phút', title: 'Char driver đầu tiên: /dev/bt02',
  goal: '<p>Viết trọn một char driver <b>chỉ đọc</b>: nạp module thì có file <code>/dev/bt02</code>, <code>cat /dev/bt02</code> in ra <code>Hello from bt02!</code>. Bạn tự viết hàm read (xử lý vị trí đọc đúng cách), toàn bộ phần đăng ký trong init kèm dọn dẹp bằng <code>goto</code> khi lỗi, và phần hủy trong exit.</p>',
  learn: ['alloc_chrdev_region, cdev_init/cdev_add, class_create, device_create', 'Mẫu xử lý lỗi bằng goto (unwind theo thứ tự ngược)', 'read(): f_pos, EOF, copy_to_user'],
  checks: [
    { t: 'read: trả 0 (EOF) khi *f_pos đã ở cuối', re: /\*f_pos\s*>=?\s*len|len\s*<=?\s*\*f_pos/, fn: 'bt02_read' },
    { t: 'read: dùng copy_to_user', re: /copy_to_user\s*\(/, fn: 'bt02_read' },
    { t: 'read: copy_to_user lỗi → -EFAULT', re: /-EFAULT/, fn: 'bt02_read' },
    { t: 'read: cập nhật *f_pos', re: /\*f_pos\s*\+=|\*f_pos\s*=\s*\*f_pos\s*\+/, fn: 'bt02_read' },
    { t: 'init: xin số thiết bị bằng alloc_chrdev_region', re: /alloc_chrdev_region\s*\(/, fn: 'bt02_init' },
    { t: 'init: cdev_init và cdev_add', re: /cdev_add\s*\(/, fn: 'bt02_init' },
    { t: 'init: tạo class (BT_CLASS_CREATE)', re: /BT_CLASS_CREATE\s*\(|class_create\s*\(/, fn: 'bt02_init' },
    { t: 'init: device_create tạo /dev/bt02', re: /device_create\s*\(/, fn: 'bt02_init' },
    { t: 'init: kiểm tra con trỏ lỗi bằng IS_ERR', re: /IS_ERR\s*\(/, fn: 'bt02_init', min: 2 },
    { t: 'init: dùng goto để dọn dẹp khi lỗi', re: /goto\s+\w+\s*;/, fn: 'bt02_init', min: 2 },
    { t: 'init: nhãn dọn dẹp theo thứ tự ngược (class → cdev → số thiết bị)', re: /class_destroy[\s\S]*cdev_del[\s\S]*unregister_chrdev_region/, fn: 'bt02_init' },
    { t: 'exit: hủy theo thứ tự ngược với init', re: /device_destroy[\s\S]*class_destroy[\s\S]*cdev_del[\s\S]*unregister_chrdev_region/, fn: 'bt02_exit' }
  ],
  hints: [
    '<p>Hàm read nhận <code>count</code> (số byte chương trình muốn đọc) và <code>*f_pos</code> (vị trí hiện tại). Dữ liệu còn lại là <code>len - *f_pos</code>. Đọc ít hơn <code>count</code> là bình thường; trả 0 nghĩa là hết file, <code>cat</code> sẽ dừng.</p>',
    '<p>Thứ tự tạo: số thiết bị → cdev → class → device. Lỗi ở bước nào thì nhảy tới nhãn hủy bước <b>trước</b> đó. Các nhãn xếp ngược: <code>destroy_class:</code> → <code>del_cdev:</code> → <code>unreg_chrdev:</code> rồi <code>return ret;</code>.</p>',
    '<p><code>class_create</code> và <code>device_create</code> không trả NULL khi lỗi mà trả con trỏ mã hóa lỗi: kiểm tra bằng <code>IS_ERR(p)</code>, lấy mã bằng <code>PTR_ERR(p)</code>.</p>'
  ],
  run: String.raw`make
sudo insmod bt02.ko
ls -l /dev/bt02
sudo cat /dev/bt02
sudo dd if=/dev/bt02 bs=4 status=none     # đọc từng khúc 4 byte vẫn ra đủ câu
sudo dmesg | tail -n 1
sudo rmmod bt02 && ls /dev/bt02`,
  expect: `crw------- 1 root root 240, 0 ... /dev/bt02      (số major trên máy bạn có thể khác)
Hello from bt02!
Hello from bt02!
bt02: loaded, device number 240:0
ls: cannot access '/dev/bt02': No such file or directory`
},
{
  id: 'bt03', ref: 'pcd', level: 'Vừa', time: '25 phút', title: 'Hoàn thiện pcd: write và lseek',
  goal: '<p>Driver có bộ nhớ 512 byte và hàm read đã viết sẵn. Bạn viết <b>write</b> (không ghi quá 512 byte) và <b>lseek</b> (SEEK_SET, SEEK_CUR, SEEK_END, không cho ra ngoài 0…512). Đây chính là phần còn thiếu của <code>pcd.c</code> trong khóa học (repo quên gắn <code>.llseek</code>).</p>',
  learn: ['write(): copy_from_user, -ENOMEM khi hết chỗ', 'lseek(): whence, kiểm tra biên, cập nhật filp->f_pos', 'Thử bằng dd seek/skip'],
  checks: [
    { t: 'write: hết chỗ → -ENOMEM', re: /-ENOMEM/, fn: 'bt03_write' },
    { t: 'write: cắt count cho vừa chỗ còn lại', re: /DEV_MEM_SIZE\s*-\s*\*f_pos|min(_t)?\s*\(/, fn: 'bt03_write' },
    { t: 'write: dùng copy_from_user', re: /copy_from_user\s*\(/, fn: 'bt03_write' },
    { t: 'write: lỗi copy → -EFAULT', re: /-EFAULT/, fn: 'bt03_write' },
    { t: 'write: cập nhật *f_pos', re: /\*f_pos\s*\+=|\*f_pos\s*=\s*\*f_pos\s*\+/, fn: 'bt03_write' },
    { t: 'write: không còn trả -ENOSYS', re: /-ENOSYS/, fn: 'bt03_write', not: true },
    { t: 'lseek: xử lý SEEK_SET', re: /SEEK_SET/, fn: 'bt03_lseek' },
    { t: 'lseek: xử lý SEEK_CUR (dựa trên filp->f_pos)', re: /SEEK_CUR[\s\S]*filp->f_pos/, fn: 'bt03_lseek' },
    { t: 'lseek: xử lý SEEK_END (dựa trên DEV_MEM_SIZE)', re: /SEEK_END[\s\S]*DEV_MEM_SIZE/, fn: 'bt03_lseek' },
    { t: 'lseek: từ chối vị trí âm', re: /<\s*0/, fn: 'bt03_lseek' },
    { t: 'lseek: từ chối vị trí vượt DEV_MEM_SIZE', re: />\s*DEV_MEM_SIZE|DEV_MEM_SIZE\s*</, fn: 'bt03_lseek' },
    { t: 'lseek: lưu vị trí mới vào filp->f_pos', re: /filp->f_pos\s*=[^=]/, fn: 'bt03_lseek' }
  ],
  hints: [
    '<p>write giống hệt read, chỉ đổi chiều: chép từ user vào <code>dev_buf + *f_pos</code> bằng <code>copy_from_user(đích, nguồn, số_byte)</code>. Khác biệt duy nhất: khi <code>*f_pos</code> đã ở cuối thì trả <code>-ENOMEM</code> (không còn chỗ) chứ không phải 0.</p>',
    '<p>lseek: dùng <code>switch (whence)</code> tính <code>newpos</code>: SEEK_SET → <code>off</code>; SEEK_CUR → <code>filp->f_pos + off</code>; SEEK_END → <code>DEV_MEM_SIZE + off</code>. Kiểm tra <code>newpos &lt; 0 || newpos &gt; DEV_MEM_SIZE</code> rồi gán <code>filp->f_pos = newpos</code> và trả <code>newpos</code>.</p>'
  ],
  run: String.raw`make && sudo insmod bt03.ko
echo "hello bbb" | sudo tee /dev/bt03
sudo head -c 9 /dev/bt03; echo
echo -n XYZ | sudo dd of=/dev/bt03 bs=1 seek=100 conv=notrunc status=none   # ghi ở vị trí 100
sudo dd if=/dev/bt03 bs=1 skip=100 count=3 status=none; echo                # đọc lại 3 byte
sudo dd if=/dev/zero of=/dev/bt03 bs=600 count=1 status=none                # ghi quá 512 byte
sudo dd if=/dev/zero of=/dev/bt03 bs=1 count=1 seek=600 status=none         # seek quá cuối
sudo rmmod bt03`,
  expect: `hello bbb
hello bbb
XYZ
dd: error writing '/dev/bt03': Cannot allocate memory
dd: '/dev/bt03': cannot seek: Invalid argument      (câu chữ của dd có thể khác chút tùy phiên bản)`
},
{
  id: 'bt04', ref: 'pcd', level: 'Vừa', time: '25 phút', title: 'Thêm ioctl',
  goal: '<p>Thêm 3 lệnh <code>ioctl</code> cho driver bộ nhớ 512 byte: <code>BT04_CLEAR</code> (xóa về 0), <code>BT04_GET_SIZE</code> (trả kích thước qua con trỏ <code>int</code> của user), <code>BT04_FILL</code> (tô cả bộ nhớ bằng một byte 0–255 do user đưa vào). Mã lệnh nằm trong <code>bt04.h</code>, dùng chung với chương trình thử <code>bt04_app.c</code> (cho sẵn).</p>',
  learn: ['_IO, _IOR, _IOW và số "magic"', 'unlocked_ioctl, get_user/put_user', '-ENOTTY cho lệnh không hỗ trợ'],
  checks: [
    { t: 'Phân loại lệnh bằng switch (cmd)', re: /switch\s*\(\s*cmd\s*\)/, fn: 'bt04_ioctl' },
    { t: 'Xử lý BT04_CLEAR', re: /case\s+BT04_CLEAR/, fn: 'bt04_ioctl' },
    { t: 'Xử lý BT04_GET_SIZE', re: /case\s+BT04_GET_SIZE/, fn: 'bt04_ioctl' },
    { t: 'Xử lý BT04_FILL', re: /case\s+BT04_FILL/, fn: 'bt04_ioctl' },
    { t: 'Trả giá trị cho user bằng put_user/copy_to_user', re: /put_user\s*\(|copy_to_user\s*\(/, fn: 'bt04_ioctl' },
    { t: 'Lấy giá trị từ user bằng get_user/copy_from_user', re: /get_user\s*\(|copy_from_user\s*\(/, fn: 'bt04_ioctl' },
    { t: 'Ép arg thành con trỏ user (int __user *)', re: /__user\s*\*/, fn: 'bt04_ioctl' },
    { t: 'FILL: từ chối giá trị ngoài 0..255', re: />\s*255|>=\s*256|255\s*</, fn: 'bt04_ioctl' },
    { t: 'Dùng memset để xóa/tô bộ nhớ', re: /memset\s*\(/, fn: 'bt04_ioctl', min: 2 },
    { t: 'Lệnh lạ → -ENOTTY', re: /default\s*:[\s\S]*-ENOTTY/, fn: 'bt04_ioctl' },
    { t: 'Gắn .unlocked_ioctl vào file_operations', re: /\.unlocked_ioctl\s*=\s*bt04_ioctl/ }
  ],
  hints: [
    '<p><code>arg</code> là <code>unsigned long</code> chứa địa chỉ biến trong chương trình user. Ép kiểu: <code>(int __user *)arg</code>. Đọc: <code>get_user(val, ptr)</code>; ghi: <code>put_user(giá_trị, ptr)</code>. Cả hai trả 0 hoặc <code>-EFAULT</code>.</p>',
    '<p>Mã trả về cho lệnh không biết là <code>-ENOTTY</code> (chương trình sẽ thấy "Inappropriate ioctl for device"), không phải -EINVAL: đó là quy ước của kernel.</p>',
    '<p>Đừng quên <code>.unlocked_ioctl = bt04_ioctl,</code> trong <code>bt04_fops</code>, nếu không mọi ioctl đều trả ENOTTY.</p>'
  ],
  run: String.raw`make && gcc bt04_app.c -o bt04_app
sudo insmod bt04.ko
sudo ./bt04_app
sudo rmmod bt04`,
  expect: `size        = 512
after FILL  = "AAAAAAAA"
after CLEAR = 0 0 0 ...
lenh la (mong doi loi): Inappropriate ioctl for device`
},
{
  id: 'bt05', ref: 'pcd', level: 'Vừa', time: '20 phút', title: 'Chống tranh chấp bằng mutex',
  goal: '<p>Hàm write cố tình chép từng khúc 16 byte và nghỉ giữa các khúc. Khi hai tiến trình cùng ghi, dữ liệu của chúng chen vào nhau. Hãy build <b>bản khởi đầu trước</b> để tận mắt thấy lỗi, rồi thêm mutex cho read và write để mỗi lần ghi trọn vẹn.</p>',
  learn: ['DEFINE_MUTEX, mutex_lock_interruptible, -ERESTARTSYS', 'Một lối ra duy nhất (goto out) để không quên mở khóa', 'Thấy race condition thật trên máy'],
  checks: [
    { t: 'Khai báo mutex bt_lock', re: /DEFINE_MUTEX\s*\(\s*bt_lock\s*\)|struct\s+mutex\s+bt_lock/ },
    { t: 'read: khóa mutex', re: /mutex_lock(_interruptible|_killable)?\s*\(\s*&bt_lock/, fn: 'bt05_read' },
    { t: 'read: mở khóa', re: /mutex_unlock\s*\(\s*&bt_lock/, fn: 'bt05_read' },
    { t: 'write: khóa mutex', re: /mutex_lock(_interruptible|_killable)?\s*\(\s*&bt_lock/, fn: 'bt05_write' },
    { t: 'write: mở khóa', re: /mutex_unlock\s*\(\s*&bt_lock/, fn: 'bt05_write' },
    { t: 'Bị tín hiệu ngắt khi chờ khóa → -ERESTARTSYS', re: /-ERESTARTSYS/, min: 2 },
    { t: 'write: không return giữa chừng khi đang giữ khóa (dùng goto out)', re: /mutex_lock[^;]*;[\s\S]*\breturn\s+-E(NOMEM|FAULT)/, fn: 'bt05_write', not: true }
  ],
  hints: [
    '<p><code>static DEFINE_MUTEX(bt_lock);</code> khai báo và khởi tạo mutex tĩnh. Trong hàm: <code>if (mutex_lock_interruptible(&amp;bt_lock)) return -ERESTARTSYS;</code> (người dùng nhấn Ctrl+C khi đang chờ khóa thì thoát gọn).</p>',
    '<p>Mọi đường lỗi trong hàm đã đi qua nhãn <code>out:</code>; chỉ cần đặt <code>mutex_unlock(&amp;bt_lock);</code> ngay sau nhãn đó. Đây là lý do code kernel thích một lối ra duy nhất.</p>'
  ],
  run: String.raw`make && sudo insmod bt05.ko
head -c 512 /dev/zero | tr '\0' A > a.txt
head -c 512 /dev/zero | tr '\0' B > b.txt
sudo sh -c 'cat a.txt > /dev/bt05 & cat b.txt > /dev/bt05; wait'   # hai tiến trình ghi cùng lúc
sudo head -c 512 /dev/bt05 | fold -w 64
sudo rmmod bt05`,
  expect: `Bản khởi đầu (chưa có mutex): các dòng lẫn lộn A và B, ví dụ
AAAAAAAAAAAAAAAABBBBBBBBBBBBBBBBAAAAAAAAAAAAAAAABBBBBBBBBBBBBBBB
...
Sau khi thêm mutex: cả 8 dòng chỉ toàn A hoặc toàn B
BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB
...`
},
{
  id: 'bt06', ref: 'multi', level: 'Vừa', time: '20 phút', title: 'Nhiều thiết bị: container_of và quyền',
  goal: '<p>Một driver tạo 3 thiết bị: <code>/dev/bt06-0</code> chỉ đọc, <code>/dev/bt06-1</code> chỉ ghi, <code>/dev/bt06-2</code> đọc ghi. Phần đăng ký, read, write đã có. Bạn viết hàm <b>open</b>: tìm đúng thiết bị từ inode, từ chối cách mở không được phép, và lưu thiết bị cho read/write dùng.</p>',
  learn: ['container_of(ptr, type, member)', 'filp->f_mode (FMODE_READ, FMODE_WRITE)', 'filp->private_data'],
  checks: [
    { t: 'Dùng container_of với inode->i_cdev', re: /container_of\s*\(\s*inode->i_cdev\s*,\s*struct\s+bt_dev\s*,\s*cdev\s*\)/, fn: 'bt06_open' },
    { t: 'Kiểm tra mở để đọc (FMODE_READ)', re: /FMODE_READ/, fn: 'bt06_open' },
    { t: 'Kiểm tra mở để ghi (FMODE_WRITE)', re: /FMODE_WRITE/, fn: 'bt06_open' },
    { t: 'So với quyền của thiết bị (perm & PERM_RD / PERM_WR)', re: /perm\s*&\s*PERM_(RD|WR)/, fn: 'bt06_open', min: 2 },
    { t: 'Không được phép → -EPERM', re: /-EPERM/, fn: 'bt06_open' },
    { t: 'Lưu thiết bị vào filp->private_data', re: /filp->private_data\s*=\s*dev/, fn: 'bt06_open' }
  ],
  hints: [
    '<p><code>inode->i_cdev</code> trỏ tới trường <code>cdev</code> nằm <b>bên trong</b> một <code>struct bt_dev</code>. <code>container_of(inode->i_cdev, struct bt_dev, cdev)</code> lùi con trỏ lại đầu struct đó.</p>',
    '<p><code>filp->f_mode &amp; FMODE_READ</code> khác 0 nghĩa là file được mở để đọc (O_RDONLY hoặc O_RDWR). Kết hợp: mở để đọc mà <code>!(dev->perm &amp; PERM_RD)</code> → <code>-EPERM</code>.</p>'
  ],
  run: String.raw`make && sudo insmod bt06.ko
ls -l /dev/bt06-*
echo hi | sudo tee /dev/bt06-0          # chỉ đọc → bị từ chối
sudo cat /dev/bt06-1                    # chỉ ghi → bị từ chối
echo "hello 2" | sudo tee /dev/bt06-2
sudo head -c 8 /dev/bt06-2; echo
sudo rmmod bt06`,
  expect: `crw------- 1 root root 239, 0 ... /dev/bt06-0
crw------- 1 root root 239, 1 ... /dev/bt06-1
crw------- 1 root root 239, 2 ... /dev/bt06-2
tee: /dev/bt06-0: Operation not permitted
hi
cat: /dev/bt06-1: Operation not permitted
hello 2
hello 2`
},
{
  id: 'bt07', ref: 'platform', level: 'Vừa', time: '25 phút', title: 'Platform driver: probe và remove',
  goal: '<p>Module <code>bt07_setup</code> (cho sẵn) đăng ký 2 platform device tên <code>bt07-dev</code> kèm platform data (kích thước, số serial). Bạn viết <b>probe</b> và <b>remove</b> của driver <code>bt07_drv</code>: lấy platform data, cấp phát bằng <code>devm_kzalloc</code>, lưu dữ liệu riêng vào thiết bị và lấy lại khi gỡ.</p>',
  learn: ['dev_get_platdata', 'devm_kzalloc (tự giải phóng khi gỡ driver)', 'platform_set_drvdata / platform_get_drvdata', 'Macro tương thích cho .remove (kernel 6.11 đổi sang void)'],
  checks: [
    { t: 'probe: lấy platform data bằng dev_get_platdata', re: /dev_get_platdata\s*\(|pdev->dev\.platform_data/, fn: 'bt07_probe' },
    { t: 'probe: không có platform data → -EINVAL', re: /-EINVAL/, fn: 'bt07_probe' },
    { t: 'probe: cấp phát bằng devm_kzalloc (priv và buf)', re: /devm_kzalloc\s*\(/, fn: 'bt07_probe', min: 2 },
    { t: 'probe: thiếu bộ nhớ → -ENOMEM', re: /-ENOMEM/, fn: 'bt07_probe' },
    { t: 'probe: lưu priv bằng platform_set_drvdata', re: /platform_set_drvdata\s*\(|dev_set_drvdata\s*\(/, fn: 'bt07_probe' },
    { t: 'probe: không còn trả -ENODEV tạm', re: /return\s+-ENODEV/, fn: 'bt07_probe', not: true },
    { t: 'remove: lấy priv bằng platform_get_drvdata', re: /platform_get_drvdata\s*\(|dev_get_drvdata\s*\(/, fn: 'bt07_remove' },
    { t: 'remove: không kfree vùng nhớ devm', re: /\bkfree\s*\(/, fn: 'bt07_remove', not: true }
  ],
  hints: [
    '<p><code>pdata = dev_get_platdata(dev);</code> trả về con trỏ <code>.dev.platform_data</code> mà bt07_setup đã gắn. Mọi vùng nhớ cấp bằng <code>devm_kzalloc(dev, size, GFP_KERNEL)</code> sẽ được kernel tự giải phóng khi driver gỡ khỏi thiết bị, nên remove không cần kfree.</p>',
    '<p>Probe chạy một lần cho mỗi thiết bị. Mỗi thiết bị có dữ liệu riêng: lưu bằng <code>platform_set_drvdata(pdev, priv)</code>, lấy lại trong remove bằng <code>platform_get_drvdata(pdev)</code>.</p>'
  ],
  run: String.raw`make                                    # ra bt07_setup.ko và bt07_drv.ko
sudo insmod bt07_drv.ko
sudo insmod bt07_setup.ko                 # nạp theo thứ tự nào cũng được: bus tự ghép
sudo dmesg | tail -n 3
ls /sys/bus/platform/drivers/bt07/
sudo rmmod bt07_setup
sudo rmmod bt07_drv
sudo dmesg | tail -n 4`,
  expect: `bt07 bt07-dev.0: probe: size=512 serial=BT07AAA
bt07 bt07-dev.1: probe: size=1024 serial=BT07BBB
bt07_setup: 2 devices registered
bind  bt07-dev.0  bt07-dev.1  module  uevent  unbind
bt07 bt07-dev.1: remove: serial=BT07BBB
bt07_setup: bt07-dev.1 released
bt07 bt07-dev.0: remove: serial=BT07AAA
bt07_setup: bt07-dev.0 released`
},
{
  id: 'bt08', ref: 'devtree', level: 'Vừa', time: '25 phút', title: 'Đọc thuộc tính thiết bị (device tree)',
  goal: '<p>Viết hàm <code>bt08_parse()</code> đọc 3 thuộc tính giống node pcdev của khóa học: <code>org,device-serial-num</code> (bắt buộc), <code>org,size</code> (thiếu thì dùng 256 và cảnh báo), <code>org,perm</code> (bắt buộc, chỉ nhận 0x01, 0x10, 0x11). Dùng API <code>device_property_*</code>: cùng một code đọc được cả device tree trên BBB lẫn "software node" mà <code>bt08_setup</code> (cho sẵn) tạo trên PC.</p>',
  learn: ['device_property_read_u32 / _string', 'Thuộc tính bắt buộc và tùy chọn', 'of_match_table và id_table trong cùng một driver'],
  checks: [
    { t: 'Đọc chuỗi org,device-serial-num', re: /device_property_read_string\s*\(\s*dev\s*,\s*"org,device-serial-num"|of_property_read_string\s*\([^;]*"org,device-serial-num"/, fn: 'bt08_parse' },
    { t: 'Đọc số org,size', re: /property_read_u32\s*\([^;]*"org,size"/, fn: 'bt08_parse' },
    { t: 'Thiếu org,size → dùng BT08_DEFAULT_SIZE', re: /BT08_DEFAULT_SIZE/, fn: 'bt08_parse' },
    { t: 'Thiếu org,size → cảnh báo bằng dev_warn', re: /dev_warn\s*\(/, fn: 'bt08_parse' },
    { t: 'Đọc số org,perm', re: /property_read_u32\s*\([^;]*"org,perm"/, fn: 'bt08_parse' },
    { t: 'Kiểm tra giá trị perm (0x01/0x10/0x11)', re: /0x11/, fn: 'bt08_parse' },
    { t: 'perm sai → -EINVAL', re: /-EINVAL/, fn: 'bt08_parse' },
    { t: 'Lỗi được báo bằng dev_err', re: /dev_err\s*\(/, fn: 'bt08_parse', min: 2 }
  ],
  hints: [
    '<p><code>device_property_read_u32(dev, "org,size", &amp;cfg->size)</code> trả 0 nếu đọc được, mã lỗi âm nếu không có thuộc tính. Với chuỗi: <code>device_property_read_string(dev, "tên", &amp;cfg->serial)</code> (con trỏ trỏ thẳng vào dữ liệu của cây, không phải chép).</p>',
    '<p>Trên BBB, các hàm <code>of_property_read_*</code> của khóa học vẫn chạy, nhưng chỉ đọc được device tree. <code>device_property_*</code> là lớp chung (fwnode) cho device tree, ACPI và software node, nên driver mới nên dùng nó.</p>'
  ],
  run: String.raw`make                                    # ra bt08_setup.ko và bt08_drv.ko
sudo insmod bt08_drv.ko
sudo insmod bt08_setup.ko
sudo dmesg | tail -n 6
sudo rmmod bt08_setup bt08_drv`,
  expect: `bt08 bt08-dev.0: probe: serial=BT08AAA size=512 perm=0x11
bt08 bt08-dev.1: missing org,size, using 256
bt08 bt08-dev.1: probe: serial=BT08BBB size=256 perm=0x01
bt08 bt08-dev.2: missing org,device-serial-num
bt08: probe of bt08-dev.2 failed with error -22
bt08_setup: 3 devices registered`,
  board: '<p>Trên BBB, bỏ <code>bt08_setup.ko</code>, khai báo thiết bị bằng overlay (compatible <code>"org,bt08"</code> khớp <code>of_match_table</code> của driver):</p>' + code(String.raw`/dts-v1/;
/plugin/;
/ {
	fragment@0 {
		target-path = "/";
		__overlay__ {
			bt08_dev0 {
				compatible = "org,bt08";
				org,size = <512>;
				org,device-serial-num = "BT08AAA";
				org,perm = <0x11>;
			};
		};
	};
};`, 'bt08.dts', 'dts') + '<p>Biên dịch và khai báo trong <code>/boot/uEnv.txt</code> như bài <a href="#hw-dt">Device tree trên image mới</a>, reboot rồi <code>sudo insmod bt08_drv.ko</code>.</p>'
},
{
  id: 'bt09', ref: 'sysfs', level: 'Vừa', time: '25 phút', title: 'Thuộc tính sysfs',
  goal: '<p>Tạo 2 file trong <code>/sys/bus/platform/devices/bt09/</code>: <code>max_size</code> đọc/ghi (chỉ nhận 1–4096, đổi kích thước bộ đệm an toàn) và <code>serial</code> chỉ đọc. Module tự đăng ký thiết bị lẫn driver nên chạy ngay trên PC. Đây là phiên bản sửa đúng của bài 006 trong khóa học (repo có lỗi mất bộ nhớ khi krealloc thất bại).</p>',
  learn: ['DEVICE_ATTR_RW / DEVICE_ATTR_RO, ATTRIBUTE_GROUPS, driver.dev_groups', 'sysfs_emit, kstrtouint', 'krealloc an toàn (biến tạm)'],
  checks: [
    { t: 'max_size_show dùng sysfs_emit', re: /sysfs_emit\s*\(/, fn: 'max_size_show' },
    { t: 'store: đổi chuỗi sang số bằng kstrto*', re: /kstrto(u?int|ul|uint|l)\s*\(/, fn: 'max_size_store' },
    { t: 'store: từ chối ngoài 1..4096 bằng -EINVAL', re: /4096[\s\S]*-EINVAL|-EINVAL[\s\S]*4096/, fn: 'max_size_store' },
    { t: 'store: đổi kích thước bằng (devm_)krealloc', re: /krealloc\s*\(/, fn: 'max_size_store' },
    { t: 'store: không gán kết quả krealloc thẳng vào p->buf', re: /p->buf\s*=\s*(devm_)?krealloc/, fn: 'max_size_store', not: true },
    { t: 'store: khóa mutex khi đổi bộ đệm', re: /mutex_lock\s*\(/, fn: 'max_size_store' },
    { t: 'store: thành công thì trả count', re: /return\s+count\s*;/, fn: 'max_size_store' },
    { t: 'serial_show dùng sysfs_emit', re: /sysfs_emit\s*\(/, fn: 'serial_show' },
    { t: 'Khai báo max_size đọc/ghi', re: /DEVICE_ATTR_RW\s*\(\s*max_size\s*\)|DEVICE_ATTR\s*\(\s*max_size/ },
    { t: 'Khai báo serial chỉ đọc', re: /DEVICE_ATTR_RO\s*\(\s*serial\s*\)|DEVICE_ATTR\s*\(\s*serial/ },
    { t: 'Gom thuộc tính thành nhóm bt09_groups', re: /ATTRIBUTE_GROUPS\s*\(\s*bt09\s*\)|bt09_groups\s*\[\s*\]\s*=\s*\{[^}]*&/ }
  ],
  hints: [
    '<p><code>DEVICE_ATTR_RW(max_size)</code> tạo biến <code>dev_attr_max_size</code> với quyền 0644 và tự nối tới hàm <code>max_size_show</code>/<code>max_size_store</code> (tên phải đúng như vậy). <code>ATTRIBUTE_GROUPS(bt09)</code> cần mảng <code>bt09_attrs[]</code> kết thúc bằng NULL và tạo ra <code>bt09_groups</code>.</p>',
    '<p>krealloc thất bại trả NULL nhưng <b>không</b> giải phóng vùng cũ. Viết <code>p->buf = krealloc(p->buf, …)</code> thì khi lỗi bạn mất con trỏ cũ (rò bộ nhớ). Gán vào biến tạm <code>nb</code>, thành công mới gán <code>p->buf = nb</code>.</p>',
    '<p>Hàm store phải trả số byte đã "tiêu thụ" (thường là <code>count</code>). Trả 0 làm <code>echo</code> ghi lại mãi.</p>'
  ],
  run: String.raw`make && sudo insmod bt09.ko
cd /sys/bus/platform/devices/bt09
ls
cat max_size serial
echo 1024 | sudo tee max_size
cat max_size
echo 0 | sudo tee max_size
echo abc | sudo tee max_size
echo X | sudo tee serial
cd ~ && sudo rmmod bt09`,
  expect: `driver  driver_override  max_size  modalias  power  serial  subsystem  uevent
512
BT09XYZ
1024
1024
tee: max_size: Invalid argument
tee: max_size: Invalid argument
tee: serial: Permission denied`
},
{
  id: 'bt10', ref: 'gpio', level: 'Khó', time: '35 phút', title: 'LED nhấp nháy bằng GPIO (cần BBB)',
  goal: '<p>Viết driver điều khiển LED nối ở <b>P8.7</b>: ghi số mili giây vào <code>period_ms</code> thì LED nhấp nháy với chu kỳ đó, ghi 0 thì tắt. Dùng <code>devm_gpiod_get</code> lấy chân từ device tree (thuộc tính <code>led-gpios</code>) và <code>delayed_work</code> để hẹn giờ đảo trạng thái. Trên PC bạn vẫn build và kiểm tra code được; chạy thật cần BBB với overlay <code>bt10-led.dts</code> (cho sẵn).</p>',
  learn: ['devm_gpiod_get, gpiod_set_value, dev_err_probe', 'delayed_work: INIT_DELAYED_WORK, schedule_delayed_work, cancel_delayed_work_sync', 'devm_add_action_or_reset để dọn dẹp mà không cần remove()'],
  checks: [
    { t: 'probe: lấy GPIO "led" bằng devm_gpiod_get', re: /devm_gpiod_get\s*\(\s*dev\s*,\s*"led"/, fn: 'bt10_probe' },
    { t: 'probe: đặt chân là đầu ra (GPIOD_OUT_LOW)', re: /GPIOD_OUT_(LOW|HIGH)/, fn: 'bt10_probe' },
    { t: 'probe: kiểm tra lỗi bằng IS_ERR', re: /IS_ERR\s*\(\s*p->led/, fn: 'bt10_probe' },
    { t: 'probe: báo lỗi bằng dev_err_probe', re: /dev_err_probe\s*\(/, fn: 'bt10_probe' },
    { t: 'blink: ghi ra LED bằng gpiod_set_value', re: /gpiod_set_value(_cansleep)?\s*\(/, fn: 'bt10_blink' },
    { t: 'blink: hẹn chạy lại khi period_ms > 0', re: /schedule_delayed_work\s*\(/, fn: 'bt10_blink' },
    { t: 'blink: đổi ms sang jiffies', re: /msecs_to_jiffies\s*\(/, fn: 'bt10_blink' },
    { t: 'store: dừng work cũ bằng cancel_delayed_work_sync', re: /cancel_delayed_work_sync\s*\(/, fn: 'period_ms_store' },
    { t: 'store: bắt đầu nhấp nháy bằng schedule_delayed_work', re: /schedule_delayed_work\s*\(/, fn: 'period_ms_store' },
    { t: 'store: period 0 thì tắt LED', re: /gpiod_set_value(_cansleep)?\s*\([^;]*,\s*(0|false)\s*\)/, fn: 'period_ms_store' }
  ],
  hints: [
    '<p>Tên GPIO trong <code>devm_gpiod_get(dev, "led", …)</code> ứng với thuộc tính <code>led-gpios</code> trong node. Nếu GPIO controller chưa sẵn sàng hàm trả <code>-EPROBE_DEFER</code>: <code>return dev_err_probe(dev, PTR_ERR(p->led), "…")</code> xử lý đúng trường hợp đó (không in lỗi rác, kernel tự thử probe lại).</p>',
    '<p>Hàm work lấy lại struct của mình bằng <code>container_of(to_delayed_work(w), struct bt10_priv, work)</code> (đã viết sẵn). Mỗi lần chạy: đảo <code>p->on</code>, <code>gpiod_set_value(p->led, p->on)</code>, rồi nếu còn <code>period_ms</code> thì <code>schedule_delayed_work(&amp;p->work, msecs_to_jiffies(p->period_ms))</code>.</p>',
    '<p>Trong store, gọi <code>cancel_delayed_work_sync()</code> <b>trước</b> khi đổi <code>period_ms</code>: hàm đợi lần chạy đang dở xong hẳn, nên không có hai luồng cùng đụng vào LED.</p>'
  ],
  run: String.raw`# --- trên PC: chỉ build để kiểm tra code (PC không có chân GPIO này) ---
make

# --- trên BBB ---
dtc -@ -I dts -O dtb -o bt10-led.dtbo bt10-led.dts
sudo cp bt10-led.dtbo /boot/dtbs/$(uname -r)/overlays/     # hoặc /lib/firmware/, theo mẫu trong uEnv.txt
# sửa /boot/uEnv.txt: uboot_overlay_addr5=bt10-led.dtbo (bỏ BB-LDD-GPIO/BB-LDD-LCD), rồi: sudo reboot
make && sudo insmod bt10.ko
sudo dmesg | tail -n 1
cd /sys/bus/platform/devices/bt10_led
echo 500 | sudo tee period_ms        # LED ở P8.7 nháy 1 lần/giây
echo 20 | sudo tee period_ms         # quá nhanh → bị từ chối
echo 0 | sudo tee period_ms          # LED tắt
cd ~ && sudo rmmod bt10`,
  expect: `bt10 bt10_led: ready: echo 500 > period_ms
500
tee: period_ms: Invalid argument
0`,
  board: '<p>Nối LED: <b>P8.7 → điện trở 330 Ω → chân dài (+) của LED, chân ngắn (−) → P8.1 (GND)</b>. Overlay <code>bt10-led.dts</code> dùng chân P8.7 giống overlay GPIO/LCD ở bài Device tree trên image mới, nên chỉ nạp một trong các overlay đó. Cách thêm overlay: <a href="#hw-dt">Device tree trên image mới</a>.</p>'
}
];

/* ---------- lab build/chạy thật (chỉ có khi mở qua ./start.sh) ---------- */
const LAB = { up: false };
const labReady = /^https?:$/.test(location.protocol)
  ? fetch('api/ping', { cache: 'no-store' }).then(r => r.ok ? r.json() : null)
      .then(j => { if (j && typeof j.kernel === 'string' && 'kvm' in j) Object.assign(LAB, j, { up: true }); return LAB; })
      .catch(() => LAB)
  : Promise.resolve(LAB);

function labRender(raw, done) {
  const lines = raw.split('\n');
  if (!done) lines.pop();
  const st = { phase: 'build', kernel: '', res: null, build: null, err: '', crashed: false };
  const html = [];
  lines.forEach(l => {
    let m;
    if (/^@@STEP build/.test(l)) { st.phase = 'build'; html.push('<b class="lh">Build</b>'); return; }
    if ((m = l.match(/^@@STEP vm (.*)/))) { st.phase = 'vm'; st.kernel = m[1]; html.push('<b class="lh">Máy ảo QEMU, kernel ' + esc(m[1]) + '</b>'); return; }
    if ((m = l.match(/^@@BUILD-OK ?(.*)/))) { st.build = true; html.push('<span class="lp">Build OK: ' + esc(m[1]) + '</span>'); return; }
    if (/^@@BUILD-FAIL/.test(l)) { st.build = false; html.push('<span class="lf">Build lỗi</span>'); return; }
    if ((m = l.match(/^@@RESULT pass=(\d+) fail=(\d+)( crashed)?/))) { st.res = { p: +m[1], f: +m[2] }; st.crashed = !!m[3]; return; }
    if ((m = l.match(/^@@ERROR (.*)/))) { st.err = m[1]; html.push('<span class="lf">' + esc(m[1]) + '</span>'); return; }
    if (/^@@/.test(l)) return;
    const t = esc(l);
    if (/^\[PASS\]/.test(l)) html.push('<span class="lp">' + t + '</span>');
    else if (/^\[FAIL\]/.test(l) || /\berror\b|Oops|BUG:/.test(l)) html.push('<span class="lf">' + t + '</span>');
    else if (/\bwarning\b/.test(l)) html.push('<span class="lw">' + t + '</span>');
    else if (/^(\$|#|==) /.test(l)) html.push('<span class="lc">' + t + '</span>');
    else html.push(t);
  });
  return { st, html: html.join('\n') };
}

async function labRun(e, code, btn, box, onPass) {
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Đang chạy…';
  box.hidden = false;
  box.innerHTML = '<p class="lab-sum">Đang build module…</p><pre class="lab-log" tabindex="0" aria-label="Log build và chạy"></pre>';
  const sum = $('.lab-sum', box), log = $('.lab-log', box);
  let raw = '';
  const show = done => {
    const { st, html } = labRender(raw, done);
    const stick = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    log.innerHTML = html;
    if (stick || done) log.scrollTop = log.scrollHeight;
    if (!done) { sum.textContent = st.phase === 'vm' ? 'Build xong. Đang khởi động máy ảo và chạy test…' : 'Đang build module…'; return; }
    sum.className = 'lab-sum res';
    if (st.err && !st.res) { sum.classList.add('no'); sum.textContent = 'Lab báo lỗi: ' + st.err; }
    else if (st.build === false) { sum.classList.add('no'); sum.textContent = 'Build lỗi. Xem các dòng "error:" bên dưới, số dòng là của file bạn viết.'; }
    else if (!st.res || st.crashed) { sum.classList.add('no'); sum.textContent = 'Máy ảo dừng giữa chừng: driver có thể đã làm kernel panic hoặc treo. Xem log bên dưới.'; }
    else if (st.res.f === 0) { sum.classList.add('ok'); sum.textContent = 'Chạy thật trên kernel ' + st.kernel + ': đạt cả ' + st.res.p + '/' + st.res.p + ' test.'; onPass(); }
    else { sum.classList.add('no'); sum.textContent = 'Chạy thật: đạt ' + st.res.p + '/' + (st.res.p + st.res.f) + ' test. Xem các dòng [FAIL] bên dưới.'; }
  };
  try {
    const r = await fetch('api/run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: e.id, code }) });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || 'HTTP ' + r.status); }
    const rd = r.body.getReader(), dec = new TextDecoder();
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      raw += dec.decode(value, { stream: true });
      show(false);
    }
  } catch (err) {
    raw += '\n@@ERROR ' + ((err && err.message) || err) + ' (cửa sổ chạy start.sh còn mở không?)\n';
  }
  show(true);
  btn.disabled = false;
  btn.textContent = label;
}

function labNote(e) {
  return '<div class="lab-note box note"><p class="bt">Cách 1: bấm nút ngay trên trang</p>' +
    '<p class="lab-on" hidden>Lab đang chạy. Nút <b>Build và chạy thật</b> ở trên build <code>' + esc(EXS[e.id] ? EXS[e.id].edit : '') + '</code> bằng gcc và kernel headers thật, khởi động một máy ảo QEMU chạy đúng kernel đó, <code>insmod</code> module của bạn rồi tự chạy các bước như mục "Chạy thử" bên dưới.' + (e.id === 'bt10' ? ' Máy ảo PC không có GPIO của BBB nên bài này chỉ kiểm tra build, nạp và gỡ module.' : '') + '</p>' +
    '<p class="lab-off">Nút <b>Build và chạy thật</b> hiện ra khi bạn mở khóa học qua lab: trong thư mục khóa học chạy <code>./start.sh</code> (Linux, macOS) hoặc nhấp đúp <code>start.bat</code> (Windows). Cần Docker. Không muốn cài gì thì mở repo trên GitHub Codespaces. Xem <a href="#bt-intro">trang mở đầu bài tập</a>.</p></div>';
}

/* ---------- giao diện một bài tập ---------- */
function exHTML(e) {
  const d = EXS[e.id];
  if (!d) return warn('Thiếu dữ liệu', '<p>Không tải được exercises-data.js.</p>');
  const refL = window.LESSONS.find(l => l.id === e.ref);
  const pass = (load()._pass || {})[e.id], real = (load()._real || {})[e.id];
  return '<div class="ex-meta"><span>Mức: <b>' + e.level + '</b></span><span>Thời gian: ~' + e.time + '</span>' +
    (refL ? '<span>Bài học liên quan: <a href="#' + refL.id + '">' + esc(refL.title) + '</a></span>' : '') +
    '<span class="ex-st' + (pass || real ? ' ok' : '') + '">' + (real ? 'Đã chạy thật' : pass ? 'Đã qua kiểm tra' : 'Chưa làm xong') + '</span></div>' +
    '<h2>Đề bài</h2>' + e.goal +
    '<p class="wt" style="margin-top:14px">Bạn sẽ luyện</p><ul>' + e.learn.map(x => '<li>' + x + '</li>').join('') + '</ul>' +
    '<h2>Viết code</h2><p>Điền vào các chỗ <code>/* TODO … */</code> trong <code>' + d.edit + '</code>. Code tự lưu trong trình duyệt. Tab chèn ký tự tab; nhấn <kbd>Esc</kbd> rồi <kbd>Tab</kbd> để rời ô soạn thảo.</p>' +
    '<div class="ex" data-ex="' + e.id + '">' +
      '<div class="ex-tabs">' + d.files.map((f, i) => '<button type="button" data-f="' + i + '" class="' + (i ? '' : 'sel') + '">' + esc(f.name) + (f.edit ? ' <small>bạn viết</small>' : ' <small>cho sẵn</small>') + '</button>').join('') + '<button type="button" data-f="mk">Makefile <small>cho sẵn</small></button></div>' +
      '<div class="ed"><pre aria-hidden="true"><code></code></pre><textarea spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-label="Soạn ' + esc(d.edit) + '"></textarea></div>' +
      '<div class="ex-ro" hidden></div>' +
      '<div class="row ex-btns"><button type="button" class="btn" data-a="real" hidden>Build và chạy thật</button><button type="button" class="btn" data-a="check">Kiểm tra</button><button type="button" class="btn alt" data-a="hint">Gợi ý (' + e.hints.length + ')</button><button type="button" class="btn alt" data-a="sol">Xem lời giải</button><button type="button" class="btn alt" data-a="copy">Copy code</button><button type="button" class="btn alt" data-a="cmd">Copy lệnh tạo thư mục bài tập</button><button type="button" class="btn alt" data-a="vb">Tạo file trên board ảo</button><button type="button" class="btn alt" data-a="reset">Làm lại từ đầu</button></div>' +
      fallbackBox +
      '<div class="ex-out" aria-live="polite"></div>' +
      '<div class="lab-out" aria-live="polite" hidden></div>' +
      '<div class="ex-hints"></div>' +
      '<div class="ex-sol" hidden></div>' +
    '</div>' +
    note('Kiểm tra tự động xem gì?', '<p>Nút "Kiểm tra" đọc code của bạn và dò các ý chính (đúng hàm, đúng chỗ, đủ bước xử lý lỗi). Nó <b>không biên dịch</b> code: cách viết khác lời giải vẫn có thể đúng, và qua kiểm tra chưa chắc đã build được. Bước quyết định là build và chạy thật ở dưới.</p>') +
    '<h2>Build và chạy thật</h2>' + labNote(e) +
    '<p><b>Cách 2: tự làm trên PC Linux hoặc BBB.</b> Bấm "Copy lệnh tạo thư mục bài tập", dán vào terminal. Lệnh tạo thư mục <code>~/ldd-bt/' + e.id + '</code> chứa code hiện tại của bạn, các file cho sẵn và Makefile, rồi chạy <code>make</code>. Sau đó:</p>' +
    sh(e.run, 'Chạy thử') + code(e.expect, 'Kết quả mong đợi', 'text') +
    (e.board ? board(e.board, 'Trên BBB') : '');
}

function bindEx(root, e) {
  const d = EXS[e.id];
  const box = $('.ex', root);
  if (!d || !box) return;
  const ef = d.files.find(f => f.edit);
  const ta = $('textarea', box), pre = $('.ed pre code', box), ed = $('.ed', box), ro = $('.ex-ro', box), out = $('.ex-out', box);
  const saved = load()[e.id];
  ta.value = typeof saved === 'string' ? saved : ef.starter;
  const paint = () => { pre.innerHTML = H.hl(ta.value, 'c') + '\n '; };
  const sync = () => { pre.parentNode.scrollTop = ta.scrollTop; pre.parentNode.scrollLeft = ta.scrollLeft; };
  paint();
  ta.addEventListener('input', () => { paint(); sync(); put(e.id, ta.value); });
  ta.addEventListener('scroll', sync);
  ta.addEventListener('keydown', ev => {
    const ins = t => { if (!document.execCommand || !document.execCommand('insertText', false, t)) { ta.setRangeText(t, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } };
    if (ev.key === 'Escape') { ta.blur(); return; }
    if (ev.key === 'Tab' && !ev.shiftKey && !ev.ctrlKey && !ev.altKey) { ev.preventDefault(); ins('\t'); return; }
    if (ev.key === 'Enter' && !ev.shiftKey && !ev.ctrlKey) {
      const before = ta.value.slice(0, ta.selectionStart);
      const line = before.slice(before.lastIndexOf('\n') + 1);
      let ind = (line.match(/^[\t ]*/) || [''])[0];
      if (/\{\s*$/.test(line)) ind += '\t';
      ev.preventDefault(); ins('\n' + ind);
    }
  });

  /* tab file */
  $$('.ex-tabs button', box).forEach(b => b.addEventListener('click', () => {
    $$('.ex-tabs button', box).forEach(x => x.classList.toggle('sel', x === b));
    const f = b.dataset.f === 'mk' ? { name: 'Makefile', text: d.makefile, lang: 'make' } : d.files[+b.dataset.f];
    if (f.edit) { ed.hidden = false; ro.hidden = true; return; }
    ed.hidden = true; ro.hidden = false;
    const lang = f.lang || (/\.dts$/.test(f.name) ? 'dts' : 'c');
    ro.innerHTML = H.code(f.text, f.name + ' (chỉ xem)', lang);
  }));

  const realBtn = $('[data-a="real"]', box), labBox = $('.lab-out', box);
  labReady.then(L => {
    if (!L.up) return;
    realBtn.hidden = false;
    $$('.lab-on', root).forEach(x => { x.hidden = false; });
    $$('.lab-off', root).forEach(x => { x.hidden = true; });
  });
  const hintsBox = $('.ex-hints', box), solBox = $('.ex-sol', box);
  let nh = 0, resetArm = 0;
  box.addEventListener('click', ev => {
    const b = ev.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'real') {
      labRun(e, ta.value, b, labBox, () => {
        const p = load()._real || {}; p[e.id] = true; put('_real', p);
        const st = $('.ex-st', root); if (st) { st.textContent = 'Đã chạy thật'; st.classList.add('ok'); }
        if (window.markDone) window.markDone(e.id);
      });
    } else if (a === 'check') {
      const res = runChecks(e, ta.value);
      const ok = res.filter(r => r.ok).length;
      const all = ok === res.length;
      out.innerHTML = '<p class="res ' + (all ? 'ok' : 'no') + '">' + (all ? 'Đạt cả ' + res.length + '/' + res.length + ' ý. Giờ build và chạy thật để chắc chắn!' : 'Đạt ' + ok + '/' + res.length + ' ý. Xem các dòng chưa đạt bên dưới.') + '</p>' +
        '<ul class="ex-res">' + res.map(r => '<li class="' + (r.ok ? 'ok' : 'no') + '">' + esc(r.t) + (r.why ? ' <small>(' + esc(r.why) + ')</small>' : '') + '</li>').join('') + '</ul>';
      if (all) {
        const s = load(); const p = s._pass || {}; p[e.id] = true; put('_pass', p);
        const st = $('.ex-st', root); if (st) { st.textContent = 'Đã qua kiểm tra'; st.classList.add('ok'); }
        if (window.markDone) window.markDone(e.id);
      }
    } else if (a === 'hint') {
      if (nh < e.hints.length) { hintsBox.insertAdjacentHTML('beforeend', '<div class="box note"><p class="bt">Gợi ý ' + (nh + 1) + '</p>' + e.hints[nh] + '</div>'); nh++; }
      b.textContent = nh < e.hints.length ? 'Gợi ý tiếp (' + (e.hints.length - nh) + ')' : 'Hết gợi ý';
      b.disabled = nh >= e.hints.length;
    } else if (a === 'sol') {
      if (solBox.hidden) {
        solBox.innerHTML = H.code(ef.text, 'Lời giải: ' + ef.name, 'c') + '<div class="row"><button type="button" class="btn alt" data-a="use">Chép lời giải vào ô soạn thảo</button></div>';
        solBox.hidden = false; b.textContent = 'Ẩn lời giải';
      } else { solBox.hidden = true; b.textContent = 'Xem lời giải'; }
    } else if (a === 'use') {
      ta.value = ef.text; paint(); put(e.id, ta.value); b.textContent = 'Đã chép';
    } else if (a === 'copy') {
      copyText(b, ta.value);
    } else if (a === 'cmd') {
      const files = d.files.map(f => f.edit ? { name: f.name, text: ta.value } : f).concat([{ name: 'Makefile', text: d.makefile }]);
      const cmd = 'mkdir -p ~/ldd-bt/' + e.id + ' && cd ~/ldd-bt/' + e.id + '\n' +
        files.map(f => "cat > " + f.name + " <<'LDD_EOF'\n" + f.text.replace(/\n?$/, '\n') + 'LDD_EOF\n').join('') + 'make\n';
      copyText(b, cmd);
    } else if (a === 'vb') {
      /* ghi code đang soạn + file cho sẵn + Makefile vào ~/ldd-bt/btNN của board ảo rồi chạy make (kiểm tra tĩnh) */
      const S = window.SIM, dir = '/home/debian/ldd-bt/' + e.id;
      S.dirs['/home/debian/ldd-bt'] = true; S.dirs[dir] = true;
      d.files.forEach(f => { S.files[dir + '/' + f.name] = f.edit ? ta.value.replace(/\n?$/, '\n') : f.text; });
      S.files[dir + '/Makefile'] = d.makefile;
      S.emit('fs');
      window.runCmds(['cd ~/ldd-bt/' + e.id, 'ls -l', 'make']);
      b.textContent = 'Đã tạo: ~/ldd-bt/' + e.id;
    } else if (a === 'reset') {
      if (Date.now() - resetArm > 4000) { resetArm = Date.now(); b.textContent = 'Bấm lần nữa để xóa code của bạn'; setTimeout(() => { b.textContent = 'Làm lại từ đầu'; }, 4000); return; }
      resetArm = 0; ta.value = ef.starter; paint(); put(e.id, undefined); out.innerHTML = ''; b.textContent = 'Làm lại từ đầu';
    }
  });
}

/* lệnh make trên board ảo gọi hàm này để chấm file .c của bài tập */
window.SIM.checkSource = (name, text) => {
  const id = Object.keys(EXS).find(k => EXS[k].edit === name);
  const ex = id && EX.find(x => x.id === id);
  return ex ? runChecks(ex, text) : null;
};

/* ---------- trang mở đầu Phần 9 ---------- */
function introHTML() {
  const pass = load()._pass || {}, real = load()._real || {};
  return `
<p>Mười bài tập này bắt bạn <b>tự viết</b> những phần cốt lõi của driver, theo đúng thứ tự của khóa học. Mỗi bài cho sẵn khung code (biên dịch được ngay), bạn điền vào các chỗ <code>/* TODO */</code>.</p>
${steps([
  'Đọc đề bài và viết code ngay trên trang (code tự lưu trong trình duyệt).',
  'Bấm <b>Kiểm tra</b> để xem đã đủ các ý chính chưa. Bí thì mở <b>Gợi ý</b> từng cái một; cuối cùng mới xem lời giải.',
  'Bấm <b>Build và chạy thật</b> (có khi mở khóa học qua lab, xem dưới): code được build thành <code>.ko</code> thật, nạp vào một máy ảo Linux và chạy test tự động, kết quả hiện ngay dưới ô code.',
  'Không dùng lab: bấm <b>Copy lệnh tạo thư mục bài tập</b>, dán vào terminal Linux rồi <code>sudo insmod</code> theo mục "Chạy thử". Hoặc bấm <b>Tạo file trên board ảo</b> để tập quy trình <code>cd</code>, <code>ls</code>, <code>nano</code>, <code>make</code> (board ảo chỉ kiểm tra code, không biên dịch).'
])}
<h2>Cách 1: lab build và chạy thật, ít thao tác nhất</h2>
<p>Repo đã có sẵn mọi thứ: khóa học, code gốc của 2 repo tham khảo (thư mục <code>third_party/</code>) và lab. Lab là một container Docker chứa gcc, kernel headers và QEMU. Mỗi lần bấm nút, lab build module của bạn, khởi động một máy ảo chạy đúng kernel đó (Debian 13, kernel 6.12), <code>insmod</code> rồi tự chạy test. Driver có lỗi làm kernel treo thì chỉ máy ảo treo, máy bạn không sao.</p>
${table(['Máy bạn', 'Cài một lần', 'Mỗi lần học'], [
  ['Windows 10/11', '<a href="https://www.docker.com/products/docker-desktop/">Docker Desktop</a> (dùng WSL2, trình cài tự bật), <a href="https://git-scm.com/download/win">Git for Windows</a>', 'Mở Docker Desktop, nhấp đúp <code>start.bat</code> trong thư mục <code>BeagleBone_Linux_Course</code>'],
  ['macOS (Intel, Apple Silicon)', '<a href="https://www.docker.com/products/docker-desktop/">Docker Desktop</a>', '<code>./start.sh</code> trong Terminal'],
  ['Linux', '<a href="https://docs.docker.com/engine/install/">Docker Engine</a>, thêm user vào nhóm <code>docker</code>', '<code>./start.sh</code>'],
  ['Không muốn cài gì', 'Tài khoản GitHub', 'Trên trang repo: <b>Code → Codespaces → Create codespace</b>. Lab tự chạy, cổng 8000 tự mở trong trình duyệt.']
])}
${sh(String.raw`git clone https://github.com/WuTech256/Embedded_Learning.git
cd Embedded_Learning/BeagleBone_Linux_Course
./start.sh            # Windows: start.bat
# lần đầu tải image khoảng 400 MB, sau đó trình duyệt tự mở http://localhost:8000`, 'Lần đầu')}
${table(['Lưu ý', 'Chi tiết'], [
  ['Tốc độ', 'Linux có KVM: mỗi lần chạy khoảng 5–15 giây. Windows/macOS (không có KVM trong Docker): máy ảo chạy giả lập, chậm hơn, khoảng 20–60 giây.'],
  ['Dùng từ terminal', '<code>./start.sh test bt03 ~/ldd-bt/bt03</code> chạy test với code trong thư mục của bạn; <code>./start.sh shell ~/ldd-bt/bt03</code> mở shell trong máy ảo để tự <code>insmod</code>, <code>cat /dev/…</code>.'],
  ['BT10', 'Cần GPIO thật của BBB. Lab chỉ kiểm tra build, nạp và gỡ module.'],
  ['Kernel mới', 'Code đã kèm macro tương thích cho các thay đổi của kernel 6.4 (<code>class_create</code>) và 6.11 (<code>.remove</code> trả về void), build được từ kernel 5.10 tới 6.x.']
])}
<h2>Cách 2: tự build trên PC Linux hoặc BBB</h2>
<p>BT01–BT09 chạy được trên PC Linux, BT10 cần BBB. Cùng một code và Makefile build được ở cả hai nơi vì Makefile dùng headers của kernel đang chạy.</p>
${sh(String.raw`# Ubuntu / Debian trên PC (máy thật hoặc máy ảo), hoặc trên BBB
sudo apt update
sudo apt install -y build-essential linux-headers-$(uname -r) kmod
ls /lib/modules/$(uname -r)/build      # phải tồn tại`, 'Cài công cụ')}
${table(['Lưu ý', 'Chi tiết'], [
  ['Nên dùng máy ảo', 'Lỗi trong driver có thể làm treo cả hệ điều hành. Dùng Ubuntu trong VirtualBox/VMware/UTM và chụp snapshot trước khi thử.'],
  ['Secure Boot', 'PC bật Secure Boot sẽ từ chối module chưa ký: <code>insmod: ERROR: … Key was rejected by service</code>. Tắt Secure Boot, dùng máy ảo, hoặc tự ký module bằng mokutil.'],
  ['WSL2', 'Kernel của WSL2 không có gói headers nên khó tự nạp module. Trên Windows hãy dùng Cách 1 (start.bat): lab mang kernel riêng trong máy ảo.'],
  ['Cảnh báo khi build bản khởi đầu', 'Bình thường: các biến, hàm chưa dùng vì bạn chưa điền TODO. Lời giải build không có cảnh báo.']
])}
<h2>Danh sách bài tập</h2>
${table(['', 'Bài', 'Mức', 'Bài học liên quan', 'Trạng thái'], EX.map((e, i) => {
  const L = window.LESSONS.find(l => l.id === e.ref);
  return [String(i + 1), '<a href="#' + e.id + '">' + esc(e.title) + '</a>', e.level, L ? '<a href="#' + L.id + '">' + esc(L.title) + '</a>' : '', real[e.id] ? '<span class="ex-st ok">Đã chạy thật</span>' : pass[e.id] ? '<span class="ex-st ok">Đã qua kiểm tra</span>' : '<span class="ex-st">Chưa xong</span>'];
}))}
${note('Muốn đọc code gốc của khóa học?', '<p>Trang <a href="#source">Source code của repo</a> có toàn bộ file text của 2 repo <code>linux-device-driver-1</code> và <code>EmbeddedLinuxBBB</code>. Bản đầy đủ (kèm datasheet) nằm sẵn trong thư mục <code>third_party/</code> của repo, không cần clone thêm.</p>')}
`;
}

/* ---------- trang source code ---------- */
const srcLang = p => /Makefile$/.test(p) ? 'make' : /\.(c|h)$/.test(p) ? 'c' : /\.dtsi?$/.test(p) ? 'dts' : /\.sh$/.test(p) ? 'sh' : 'text';
const SKEY = 'ldd-src-open';
const getOpen = () => { try { return sessionStorage.getItem(SKEY); } catch (e) { return null; } };
const setOpen = p => { try { sessionStorage.setItem(SKEY, p); } catch (e) { /* bỏ qua */ } };
const REPOS = [
  { name: 'linux-device-driver-1', gh: GH, files: REPO, def: /001hello_world\/main\.c$/,
    desc: 'Driver 001 → 008, device tree, overlay và script của phần device driver. Code viết cho kernel 4.14/5.4; muốn build trên kernel mới xem <a href="#hw-port">Sửa code repo cho kernel mới</a>.' },
  { name: 'EmbeddedLinuxBBB', gh: 'https://github.com/niekiran/EmbeddedLinuxBBB/blob/master/', files: window.REPO_SRC2 || [], def: /BBB_led_control\.c$/,
    desc: 'Ứng dụng user space (LED, 7 đoạn, nút nhấn, LCD, MPU-6050), ghi chú build U-Boot/kernel/BusyBox, uEnv.txt và init script của phần Embedded Linux (chặng <a href="#el-intro">Bên dưới hệ điều hành</a>). Giấy phép GPLv3. Ảnh, PDF và file nhị phân không đưa vào đây; API key trong lcd_news.c đã được che.' }
];
const ALL = [];
REPOS.forEach((r, ri) => r.files.forEach(f => ALL.push({ r: ri, p: f.p, t: f.t })));
const keyOf = f => REPOS[f.r].name + ':' + f.p;
function srcHTML() {
  if (!ALL.length) return warn('Thiếu dữ liệu', '<p>Không tải được src-data.js.</p>');
  const want = getOpen() || '';
  const cur = Math.max(0, REPOS.findIndex(r => want.startsWith(r.name + ':')));
  return '<p>Code của hai repo dùng trong khóa học, giữ nguyên như bản gốc. Chọn repo, lọc theo tên file, bấm để đọc.</p>' +
    '<div class="row srcrepo" role="tablist">' + REPOS.map((r, i) => '<button type="button" class="btn' + (i === cur ? '' : ' alt') + '" role="tab" aria-selected="' + (i === cur) + '" data-r="' + i + '">' + esc(r.name) + ' (' + r.files.length + ')</button>').join('') + '</div>' +
    '<p class="srcdesc"></p>' +
    '<div class="srcv"><div class="srct"><input type="search" placeholder="Lọc theo tên file…" aria-label="Lọc file"><nav></nav></div><div class="srcf"></div>' + fallbackBox + '</div>';
}
function bindSrc(root) {
  const v = $('.srcv', root);
  if (!v) return;
  const view = $('.srcf', v), nav = $('.srct nav', v), inp = $('.srct input', v), desc = $('.srcdesc', root);
  const show = i => {
    const f = ALL[i];
    if (!f) return;
    setOpen(keyOf(f));
    $$('a', nav).forEach(a => a.classList.toggle('sel', +a.dataset.i === i));
    const lines = f.t.split('\n').length;
    view.innerHTML = '<div class="row srch"><b>' + esc(f.p) + '</b><span>' + lines + ' dòng</span><a href="' + REPOS[f.r].gh + f.p.split('/').map(encodeURIComponent).join('/') + '" target="_blank" rel="noopener">Mở trên GitHub</a></div>' + H.code(f.t, f.p, srcLang(f.p));
  };
  const filter = () => {
    const q = inp.value.trim().toLowerCase();
    $$('a', nav).forEach(a => { a.hidden = !!q && !ALL[+a.dataset.i].p.toLowerCase().includes(q); });
    $$('.srcd', nav).forEach(d => { d.hidden = !$$('a', d).some(a => !a.hidden); });
  };
  const pick = (ri, path) => {
    $$('.srcrepo button', root).forEach(b => { const on = +b.dataset.r === ri; b.classList.toggle('alt', !on); b.setAttribute('aria-selected', on); });
    desc.innerHTML = REPOS[ri].desc;
    const dirs = [];
    ALL.forEach((f, i) => { if (f.r !== ri) return; const k = f.p.includes('/') ? f.p.slice(0, f.p.lastIndexOf('/')) : '.'; let d = dirs.find(x => x.k === k); if (!d) dirs.push(d = { k, fs: [] }); d.fs.push(i); });
    nav.innerHTML = dirs.map(d => '<div class="srcd"><p>' + esc(d.k === '.' ? '(thư mục gốc)' : d.k + '/') + '</p>' + d.fs.map(i => '<a href="#source" data-i="' + i + '">' + esc(d.k === '.' ? ALL[i].p : ALL[i].p.slice(d.k.length + 1)) + '</a>').join('') + '</div>').join('');
    $$('a', nav).forEach(a => a.addEventListener('click', ev => { ev.preventDefault(); show(+a.dataset.i); if (window.matchMedia('(max-width:860px)').matches) view.scrollIntoView(); }));
    filter();
    let i = path ? ALL.findIndex(f => f.r === ri && f.p === path) : -1;
    if (i < 0) i = ALL.findIndex(f => f.r === ri && REPOS[ri].def.test(f.p));
    if (i < 0) i = ALL.findIndex(f => f.r === ri);
    show(i);
  };
  $$('.srcrepo button', root).forEach(b => b.addEventListener('click', () => pick(+b.dataset.r)));
  inp.addEventListener('input', filter);
  const want = getOpen() || '';
  const ri = REPOS.findIndex(r => want.startsWith(r.name + ':'));
  if (ri >= 0) pick(ri, want.slice(REPOS[ri].name.length + 1));
  else pick(0, want);   /* dạng cũ: chỉ có đường dẫn */
}

/* nút "Xem file đầy đủ" trên các khối code trong bài học có tiêu đề là tên file của repo */
function decorate(root) {
  if (!ALL.length) return;
  $$('.code .ch span', root).forEach(s => {
    if (s.dataset.dec) return;
    s.dataset.dec = '1';
    if (root.querySelector('.srcv') || s.closest('.ex')) return;
    const m = s.textContent.match(/[\w./-]*(?:\.(?:c|h|dtsi?)|Makefile)\b/);
    if (!m) return;
    const t = m[0].replace(/^\/+/, '');
    const hits = ALL.filter(f => f.p === t || f.p.endsWith('/' + t));
    if (hits.length !== 1) return;
    const a = document.createElement('a');
    a.href = '#source'; a.className = 'srclink'; a.textContent = 'Xem file đầy đủ'; a.dataset.src = keyOf(hits[0]);
    s.after(a);
  });
}
document.addEventListener('click', ev => { const a = ev.target.closest('[data-src]'); if (a) setOpen(a.dataset.src); }, true);
document.addEventListener('DOMContentLoaded', () => {
  const art = document.getElementById('art');
  if (!art) return;
  new MutationObserver(() => decorate(art)).observe(art, { childList: true });
  decorate(art);
});

/* ---------- đăng ký vào khóa học ---------- */
const L = window.LESSONS;
const NEW = [{
  id: 'bt-intro', part: PART, title: 'Cách làm bài tập code',
  sub: 'Mười bài tự viết driver, từ module có tham số tới LED nhấp nháy bằng GPIO. Viết trên trang, kiểm tra tự động, rồi build và nạp thật trên PC hoặc BBB.',
  html: introHTML, num: false
}].concat(EX.map(e => ({ id: e.id, part: PART, title: 'BT' + e.id.slice(2) + ' · ' + e.title, sub: '', html: () => exHTML(e), after: root => bindEx(root, e) })));
const at = L.findIndex(x => x.id === 'on-tap');
L.splice(at < 0 ? L.length : at, 0, ...NEW);
L.push({ id: 'source', part: 'Tài liệu', title: 'Source code', num: false, sub: 'Đọc trọn từng file của hai repo: linux-device-driver-1 (driver 001 → 008, device tree, overlay) và EmbeddedLinuxBBB (ứng dụng user space, U-Boot, rootfs).', html: srcHTML, after: bindSrc });

/* thêm khung "Bài tập code" vào cuối các bài học liên quan */
const byRef = {};
EX.forEach(e => (byRef[e.ref] = byRef[e.ref] || []).push(e));
Object.keys(byRef).forEach(id => {
  const les = L.find(l => l.id === id);
  if (!les) return;
  const orig = les.html;
  les.html = () => (typeof orig === 'function' ? orig() : orig) +
    H.box('code-ex', 'Bài tập code cho bài này', '<p>Tự viết lại phần chính của bài bằng tay, kiểm tra ngay trên trang rồi build thật:</p><ul>' + byRef[id].map(e => '<li><a href="#' + e.id + '">BT' + e.id.slice(2) + ' · ' + esc(e.title) + '</a> (' + e.level + ')</li>').join('') + '</ul>');
});
})();
