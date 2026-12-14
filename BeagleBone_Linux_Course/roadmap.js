/* Lộ trình học duy nhất: gộp bài device driver, bài board thật, bài tập code và bài Embedded Linux
   thành 9 chặng theo thứ tự nên học. File này nạp sau cùng: chỉ sắp xếp lại và đặt tên chặng. */
(function () {
'use strict';
const STAGES = [
  { name: 'Làm quen Linux và board', need: 'Không cần board',
    goal: 'Hiểu kernel, user space, driver; biết board có gì, nối dây và bấm nút thế nào; tạo được thư mục và file.',
    ids: ['basics', 'setup', 'files'] },
  { name: 'Cho board thật chạy Debian', need: 'Cần board (chưa có thì đọc lướt)',
    goal: 'Mua đồ, ghi image Debian mới nhất vào thẻ, boot lần đầu, vào được serial, ssh và Internet.',
    ids: ['hw-overview', 'hw-flash'] },
  { name: 'Dùng phần cứng từ user space', need: 'Board ảo làm được phần lớn',
    goal: 'Bật tắt LED, đọc ghi GPIO bằng libgpiod, nút nhấn, LED 7 đoạn, LCD và cảm biến I2C bằng chương trình C bình thường.',
    ids: ['el-gpio', 'el-lcd-i2c'] },
  { name: 'Kernel module', need: 'Board ảo hoặc PC Linux',
    goal: 'Viết, build, nạp, gỡ module; printk và dmesg; build module ngay trên board.',
    ids: ['lkm', 'printk', 'hw-native', 'bt-intro', 'bt01'] },
  { name: 'Character driver', need: 'Board ảo hoặc PC Linux',
    goal: 'Số thiết bị, cdev, VFS, file_operations; viết pcd đọc ghi được, ioctl, mutex, nhiều thiết bị; sửa code cho kernel 6.x.',
    ids: ['chardev', 'vfs', 'pcd', 'bt02', 'bt03', 'bt04', 'bt05', 'multi', 'bt06', 'hw-port'] },
  { name: 'Platform bus và device tree', need: 'Board ảo; board thật cho overlay',
    goal: 'Platform device/driver, probe; mô tả phần cứng bằng device tree và overlay; quản lý bộ nhớ với devm_*.',
    ids: ['platform', 'bt07', 'devtree', 'bt08', 'overlay', 'hw-dt', 'memory'] },
  { name: 'Device model, GPIO và driver LCD', need: 'Board ảo; board thật để nối LED, LCD',
    goal: 'sysfs và thuộc tính của driver, gpiolib, pinctrl, rồi tự viết driver cho LCD 16x2.',
    ids: ['devmodel', 'sysfs', 'bt09', 'gpio', 'bt10', 'pinctrl', 'lcd'] },
  { name: 'Ráp lại trên board thật', need: 'Cần board',
    goal: 'Chạy lần lượt cả 8 driver trên BBB, nối LCD từng dây, tra lỗi thường gặp.',
    ids: ['hw-labs', 'realboard'] },
  { name: 'Bên dưới hệ điều hành', need: 'Cần board, PC Ubuntu, cáp serial',
    goal: 'Quá trình boot, tự build U-Boot và kernel, boot qua mạng (TFTP, NFS), tự dựng root filesystem bằng BusyBox và Buildroot.',
    ids: ['el-intro', 'el-boot', 'el-build', 'hw-cross', 'el-net', 'el-rootfs'] }
];
const L = window.LESSONS;
const byId = {};
L.forEach(x => { byId[x.id] = x; });
const used = new Set(['start']);
const order = [byId.start].filter(Boolean);
STAGES.forEach((st, i) => {
  st.part = 'Chặng ' + (i + 1) + ' · ' + st.name;
  st.ids.forEach(id => {
    const x = byId[id];
    if (!x || used.has(id)) return;
    x.part = st.part; used.add(id); order.push(x);
  });
});
/* bài nào chưa có trong danh sách (thêm sau này) vẫn giữ, đặt trước Ôn tập/Tài liệu */
const tail = L.filter(x => !used.has(x.id));
const late = tail.filter(x => x.part === 'Ôn tập' || x.part === 'Tài liệu');
order.push(...tail.filter(x => !late.includes(x)), ...late);
L.length = 0; L.push(...order);

/* trang đầu: vẽ lộ trình */
window.ROADMAP = STAGES;
window.startChapters = function () {
  let st = {};
  try { st = (JSON.parse(localStorage.getItem('ldd-bbb-course-v1') || '{}').done) || {}; } catch (e) { /* bỏ qua */ }
  return '<ol class="roadmap">' + STAGES.map((s, i) => {
    const ls = s.ids.map(id => byId[id]).filter(Boolean);
    const d = ls.filter(x => st[x.id]).length;
    return '<li><a href="#' + ls[0].id + '"><span class="rm-n">' + (i + 1) + '</span><span class="rm-b"><b>' + H.esc(s.name) + '</b>' +
      '<span class="rm-g">' + s.goal + '</span><span class="rm-m"><i class="rm-need">' + s.need + '</i> · ' + ls.length + ' bài · đã xong ' + d + '</span>' +
      '<span class="rm-bar"><u style="width:' + (ls.length ? 100 * d / ls.length : 0) + '%"></u></span></span></a></li>';
  }).join('') + '</ol>';
};
})();
