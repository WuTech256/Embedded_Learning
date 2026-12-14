/* Phần 8: Làm với BeagleBone Black thật — từng bước, dùng image Debian và kernel mới */
(function () {
const { code, sh, run, note, warn, board, pc, defs, steps, flow, table, W, toc } = H;
const PART = 'Phần 8 · Mạch thật từng bước';

/* ---------- danh sách việc cần làm, tự lưu tiến độ ---------- */
const CK_KEY = 'ldd-bbb-hw-v1';
const ckState = () => { try { return JSON.parse(localStorage.getItem(CK_KEY)) || {}; } catch (e) { return {}; } };
const check = (id, items) => '<div class="chkbox"><p class="wt">Danh sách việc cần làm</p><ul class="chk" data-chk="' + id + '">' +
  items.map((t, i) => '<li><label><input type="checkbox" data-k="' + id + '-' + i + '"><span>' + t + '</span></label></li>').join('') +
  '</ul><p class="chk-n"></p></div>';
const bindCk = root => {
  const upd = () => root.querySelectorAll('.chk').forEach(u => {
    const all = u.querySelectorAll('input'), d = [...all].filter(x => x.checked).length;
    const n = u.parentNode.querySelector('.chk-n'); if (n) n.textContent = 'Đã xong ' + d + '/' + all.length + ' bước' + (d === all.length ? ' ✓' : '');
  });
  const st = ckState();
  root.querySelectorAll('.chk input').forEach(cb => {
    cb.checked = !!st[cb.dataset.k];
    cb.addEventListener('change', () => { const s = ckState(); s[cb.dataset.k] = cb.checked; try { localStorage.setItem(CK_KEY, JSON.stringify(s)); } catch (e) {} upd(); });
  });
  upd();
};

const NEW = [];

/* ======================================================================= */
NEW.push({
  id: 'hw-overview', part: PART, title: 'Tổng quan và chuẩn bị đồ',
  sub: 'Muốn chạy mọi bài của lộ trình trên BeagleBone Black thật: cần mua gì, cài gì, đi theo con đường nào. Chưa có board thì đọc lướt rồi tiếp tục với board ảo.',
  html: `
<h2>Cách làm với board thật</h2>
${table(['Việc', 'Cách làm'], [
  ['Hệ điều hành trên board', '<b>Image Debian chính thức mới nhất</b> của BeagleBoard (Debian 12 trở lên), ghi vào thẻ µSD'],
  ['Kernel', 'Kernel có sẵn trong image (5.10-ti, 6.x…), không phải build'],
  ['Build module', '<b>Build ngay trên board</b> bằng gói <code>linux-headers</code> (vài giây mỗi module)'],
  ['Device tree', '<b>Overlay</b> (.dtbo) khai báo trong <code>/boot/uEnv.txt</code>, dtb gốc giữ nguyên'],
  ['Code driver', 'Code của repo, sửa vài chỗ vì API kernel đã đổi (bài "Sửa code repo cho kernel mới")']
])}
<p>Kiến thức về driver <b>không đổi</b>: char device, VFS, platform bus, device tree, sysfs, gpiolib, pinctrl. Chỉ đổi cách dựng môi trường và một vài hàm.</p>
<h2>Hai con đường</h2>
<div class="grid2">
  <div><h4>Đường A: build trên board (khuyên dùng)</h4><p>Cài image → cài <code>linux-headers</code> → <code>make</code> ngay trên BBB. Ít bước, gần như không thể build sai phiên bản. Lộ trình đi theo đường này.</p></div>
  <div><h4>Đường B: cross-compile, tự build kernel</h4><p>Build nhanh trên PC, tự chọn phiên bản kernel, tự sửa cấu hình kernel. Nhiều bước hơn. Xem bài <a href="#hw-cross">Cross-compile và tự build kernel</a> khi đã chạy xong đường A.</p></div>
</div>
<h2>Danh sách đồ cần có</h2>
${table(['Món', 'Ghi chú', 'Cần cho'], [
  ['BeagleBone Black (Rev C là phổ biến nhất)', 'Rev A5/B cũng được. BeagleBone Black Wireless không có cổng Ethernet nhưng vẫn làm được.', 'Tất cả'],
  ['Cáp USB A ↔ mini-B', 'Thường đi kèm board. Vừa cấp nguồn vừa tạo mạng USB tới PC.', 'Tất cả'],
  ['Thẻ µSD 8–32 GB + đầu đọc thẻ', 'Class 10 / A1 trở lên. Thẻ chậm làm boot và cài gói rất lâu.', 'Tất cả'],
  ['Cáp USB–TTL <b>3.3V</b>', 'Loại FTDI TTL-232R-3V3, CP2102, CH340… <b>Phải là mức 3.3V</b>. Loại 5V có thể làm hỏng chân UART của BBB.', 'Rất nên có (xem log boot, cứu board khi mạng hỏng)'],
  ['Dây mạng + cổng LAN trên router', 'Cách dễ nhất để board có Internet (cài gói).', 'Nên có'],
  ['Nguồn 5V 2A, jack 5.5/2.1 mm', 'Tùy chọn. Ổn định hơn cổng USB khi gắn thêm LCD.', 'Tùy chọn'],
  ['LCD 16x2 HD44780 (1602, loại 5V), biến trở 10 kΩ, breadboard, dây cắm', 'Có thể kèm điện trở 220 Ω cho đèn nền nếu module LCD chưa có.', 'Bài 007 (lcd_app) và 008'],
  ['1 LED + điện trở 330 Ω (tùy chọn)', 'Để thấy chân GPIO bật tắt ở bài 007.', 'Bài 007']
])}
<h2>Máy tính (host)</h2>
<p>Đường A chỉ cần máy tính có: chương trình ghi thẻ (balenaEtcher hoặc <code>dd</code>), terminal serial (picocom/minicom trên Linux, PuTTY trên Windows) và <code>ssh</code>. Linux, Windows hay macOS đều được. Đường B cần Linux (Ubuntu 22.04/24.04, chạy thật hoặc trong máy ảo).</p>
${note('Phiên bản', '<p>Image và kernel của BeagleBoard được cập nhật thường xuyên, nên tên file và số phiên bản trên máy bạn có thể khác các ví dụ ở đây. Hướng dẫn luôn kèm lệnh để <b>kiểm tra</b> (vd <code>uname -r</code>) thay vì bắt bạn dùng đúng một con số. Code trong các bài driver giữ nguyên như repo; chỗ cần sửa cho kernel mới được gom ở bài "Sửa code repo cho kernel mới".</p>')}
${check('ov', ['Có board BBB, cáp mini USB, thẻ µSD và đầu đọc thẻ', 'Có cáp USB–TTL loại 3.3V (hoặc chấp nhận làm không có serial)', 'Có dây mạng tới router (hoặc sẽ chia sẻ Internet qua USB)', 'Máy tính đã cài balenaEtcher (hoặc biết dùng dd), terminal serial và ssh', 'Đã đọc bài "Chuẩn bị: máy tính, board và cách nối dây" (sơ đồ board, nút S1/S2/S3, nối cáp)'])}
`,
  after: bindCk,
  prac: {
    quiz: [
      { q: 'Vì sao nên build module ngay trên board ở đường A?', a: ['Vì board nhanh hơn PC', 'Vì gói linux-headers khớp đúng kernel đang chạy, không thể sai vermagic', 'Vì không cài được compiler trên PC', 'Vì cross-compile bị cấm'], ok: 1 },
      { q: 'Cáp USB–TTL cần mức điện áp nào cho BBB?', a: ['5V', '3.3V', '12V', 'Loại nào cũng được'], ok: 1, why: 'Chân của AM335x chỉ chịu 3.3V.' },
      { q: 'Trên image mới, sửa device tree theo cách nào để không phải build lại dtb?', a: ['Sửa trực tiếp file .dtb', 'Dùng overlay .dtbo khai báo trong /boot/uEnv.txt', 'Sửa /proc/device-tree', 'Không sửa được'], ok: 1 }
    ],
    cards: [
      { q: 'Khi nào nên tự build kernel thay vì dùng kernel có sẵn trong image?', a: '<p>Khi cần bật tùy chọn kernel chưa bật (CONFIG_*), cần vá kernel, cần phiên bản kernel khác, hoặc làm sản phẩm cần kiểm soát toàn bộ. Để học viết driver ngoài cây (out-of-tree) thì kernel có sẵn + headers là đủ.</p>' }
    ]
  }
});

/* ======================================================================= */
NEW.push({
  id: 'hw-flash', part: PART, title: 'Cài Debian mới nhất và boot lần đầu',
  sub: 'Ghi image vào thẻ, nối serial, boot từ thẻ, vào được shell qua ssh và có Internet.',
  html: `
${toc([['f-dl', 'Tải image'], ['f-write', 'Ghi thẻ'], ['f-serial', 'Serial'], ['f-boot', 'Boot từ thẻ'], ['f-net', 'Mạng'], ['f-upd', 'Cập nhật'], ['f-emmc', 'Cài vào eMMC'], ['f-off', 'Tắt máy']])}
<h2 id="f-dl">Bước 1: Tải image</h2>
${steps([
  'Vào <a href="https://www.beagleboard.org/distros" target="_blank" rel="noopener">beagleboard.org/distros</a>, lọc theo board <b>BeagleBone Black</b>.',
  'Chọn bản <b>Debian mới nhất dành cho AM335x</b>, loại <b>IoT</b> (không có giao diện đồ họa, nhẹ, đủ để học). Bản "Minimal" cũng được nhưng phải tự cài thêm nhiều gói.',
  'Chọn bản chạy từ <b>thẻ SD</b> (không có chữ <i>flasher</i> trong tên). File có đuôi <code>.img.xz</code>, khoảng 0.5–1 GB.',
  'Ghi lại tên file và tài khoản mặc định ghi trên trang tải (thường là <code>debian</code> / <code>temppwd</code>).'
])}
${sh(String.raw`# (tùy chọn) kiểm tra file tải về không bị lỗi: so với mã sha256 trên trang tải
sha256sum am335x-debian-*.img.xz`)}

<h2 id="f-write">Bước 2: Ghi image vào thẻ µSD</h2>
<p><b>Cách dễ:</b> tải <a href="https://etcher.balena.io/" target="_blank" rel="noopener">balenaEtcher</a> (Windows, macOS, Linux), mở lên → <i>Flash from file</i> chọn file <code>.img.xz</code> (không cần giải nén) → <i>Select target</i> chọn thẻ SD → <i>Flash</i>. Etcher tự kiểm tra lại sau khi ghi.</p>
<p><b>Cách dòng lệnh trên Linux:</b></p>
${sh(String.raw`lsblk -p                      # cắm thẻ trước và sau khi chạy để biết thẻ là thiết bị nào, vd /dev/sdb
sudo umount /dev/sdb?*        # bỏ mount mọi phân vùng của thẻ (thay sdb cho đúng)
xzcat am335x-debian-*.img.xz | sudo dd of=/dev/sdb bs=4M status=progress conv=fsync
sync`)}
${warn('Chọn đúng thiết bị', '<p><code>dd</code> ghi đè không hỏi lại. Ghi nhầm <code>/dev/sda</code> (ổ cứng máy bạn) là mất dữ liệu. So dung lượng trong <code>lsblk</code> với dung lượng thẻ, và rút thẻ ra cắm lại để chắc chắn tên thiết bị.</p>')}

<h2 id="f-serial">Bước 3: Nối cáp serial (khuyên làm)</h2>
${table(['Cáp USB–TTL', 'Header J1 trên BBB (6 chân cạnh hàng P9)'], [['GND', 'Chân 1 (có chấm trắng đánh dấu)'], ['RXD của cáp', 'Chân 5 (TXD của BBB)'], ['TXD của cáp', 'Chân 4 (RXD của BBB)'], ['VCC (đỏ)', '<b>Để trống</b>']])}
${H.figure(FIGS.j1(), 'Header J1 nằm cạnh header P9, chân 1 có chấm trắng. Cáp FTDI cắm thẳng: dây đen trùng chấm trắng. Cáp rời (CP2102, CH340): nối GND → 1, TXD → 4, RXD → 5. Sơ đồ chi tiết và driver cho Windows: bài <a href="#setup">Chuẩn bị</a>.')}
${sh(String.raw`# Linux: cho phép user dùng cổng serial (đăng xuất rồi đăng nhập lại sau lệnh này)
sudo usermod -aG dialout $USER
sudo apt install picocom
ls /dev/ttyUSB*                   # cắm cáp vào PC sẽ thấy /dev/ttyUSB0
picocom -b 115200 /dev/ttyUSB0    # thoát: Ctrl+A rồi Ctrl+X
# Windows: Device Manager xem số COM → PuTTY, Connection type: Serial, Speed 115200`, 'Mở terminal serial')}

<h2 id="f-boot">Bước 4: Boot từ thẻ SD</h2>
${steps([
  'Board đang <b>tắt</b> (rút hết nguồn). Cắm thẻ µSD vào khe dưới board.',
  'Mở sẵn picocom/PuTTY trên PC.',
  '<b>Giữ nút S2</b> (nút BOOT, gần khe thẻ SD), rồi cắm cáp mini USB (hoặc nguồn 5V).',
  'Giữ S2 thêm khoảng 3–5 giây tới khi các LED USR bắt đầu nhấp nháy, rồi nhả.',
  'Trên terminal serial bạn sẽ thấy lần lượt: <code>U-Boot SPL …</code> → <code>U-Boot 20xx…</code> → <code>Starting kernel …</code> → log kernel → dấu nhắc <code>beaglebone login:</code>. Lần boot đầu có thể mất 1–2 phút (tự mở rộng phân vùng).',
  'Đăng nhập bằng tài khoản mặc định ghi trên trang tải (thường <code>debian</code> / <code>temppwd</code>). Đổi mật khẩu bằng <code>passwd</code>.'
])}
${H.figure(FIGS.bootS2(), 'Giữ S2 (gần khe thẻ nhớ) trước khi cắm nguồn, nhả khi 4 LED bắt đầu nháy.')}
${sh(String.raw`uname -r            # phiên bản kernel đang chạy — ghi lại, sẽ dùng ở bài sau
cat /etc/os-release  # phiên bản Debian
findmnt /            # nguồn của / là mmcblk0p… → đang chạy từ thẻ SD (eMMC là mmcblk1)
cat /proc/cpuinfo | head -n 5
free -h`, 'Kiểm tra trên board')}
${note('Mỗi lần bật lại phải giữ S2?', '<p>Nếu eMMC còn hệ điều hành cũ: có. Nút S2 chỉ có tác dụng lúc cấp nguồn; nhấn Reset (S1) hoặc <code>sudo reboot</code> không đổi thứ tự boot. Muốn khỏi giữ S2, cài image vào eMMC (bước 7).</p>')}

<h2 id="f-net">Bước 5: Kết nối mạng</h2>
<h3>Cách 1 (dễ nhất): dây mạng</h3>
${sh(String.raw`# trên board (qua serial)
ip -br addr                 # xem IP của eth0, vd 192.168.1.57
ping -c 3 deb.debian.org    # có Internet chưa?
# trên PC
ssh debian@192.168.1.57     # hoặc ssh debian@beaglebone.local nếu mạng hỗ trợ mDNS`)}
<h3>Cách 2: qua chính cáp USB</h3>
<p>Image tạo sẵn card mạng ảo qua USB: board là <code>192.168.7.2</code> (và <code>192.168.6.2</code> trên một số máy), PC tự nhận <code>192.168.7.1</code>.</p>
${sh(String.raw`# trên PC
ssh debian@192.168.7.2        # không được thì thử 192.168.6.2

# --- muốn board ra Internet qua PC (Linux) ---
ip -br link                    # tìm tên card ra Internet của PC (vd wlp2s0) và card USB tới board (thường enx...)
sudo sysctl -w net.ipv4.ip_forward=1
sudo iptables -t nat -A POSTROUTING -o wlp2s0 -j MASQUERADE
sudo iptables -A FORWARD -i enx0123456789ab -o wlp2s0 -j ACCEPT
sudo iptables -A FORWARD -i wlp2s0 -o enx0123456789ab -m state --state RELATED,ESTABLISHED -j ACCEPT

# trên board
sudo ip route add default via 192.168.7.1
echo "nameserver 1.1.1.1" | sudo tee /etc/resolv.conf
ping -c 3 deb.debian.org`, 'Mạng qua USB')}
<p>Các lệnh này mất sau khi khởi động lại (giống <code>scripts/usbnet.sh</code> của repo). Nếu có thể, dùng dây mạng cho đỡ phải làm lại.</p>
<h3>Đăng nhập ssh không cần mật khẩu</h3>
${sh(String.raw`# trên PC, làm một lần
ssh-keygen -t ed25519          # Enter hết nếu chưa có khóa
ssh-copy-id debian@192.168.7.2`)}

<h2 id="f-upd">Bước 6: Giờ hệ thống và cập nhật</h2>
<p>BBB không có pin giữ giờ. Sai giờ làm <code>apt</code> báo lỗi chứng chỉ và <code>make</code> báo "clock skew".</p>
${sh(String.raw`timedatectl                                  # có Internet thì giờ tự đồng bộ sau ít phút
sudo date -s "2026-12-14 09:00:00"           # không có Internet thì đặt tay (sửa thành giờ hiện tại)
sudo apt update
sudo apt full-upgrade -y
sudo reboot                                  # nếu lần cập nhật có kernel mới, phải khởi động lại
uname -r                                     # kiểm tra lại phiên bản sau khi reboot`)}

<h2 id="f-emmc">Bước 7 (tùy chọn): Cài vào eMMC để khỏi giữ S2</h2>
<p>Trang tải có bản image tên chứa <b>flasher</b>. Ghi bản đó vào thẻ, boot bằng S2: nó tự chép hệ điều hành vào eMMC (4 LED chạy qua lại như đèn "Knight Rider", 5–15 phút), xong thì board tự tắt. Rút thẻ, bật lại. <b>Toàn bộ dữ liệu cũ trong eMMC sẽ bị xóa.</b> Nếu muốn giữ thẻ SD làm môi trường thử nghiệm riêng, có thể bỏ qua bước này và tiếp tục giữ S2 mỗi lần cấp nguồn.</p>

<h2 id="f-off">Tắt board đúng cách</h2>
${sh(String.raw`sudo shutdown -h now     # đợi các LED tắt hẳn rồi mới rút nguồn`)}
<p>Rút nguồn khi hệ thống đang ghi thẻ có thể làm hỏng file system trên thẻ SD.</p>
${check('fl', ['Tải image Debian mới nhất cho AM335x (bản IoT, chạy từ SD)', 'Ghi image vào thẻ µSD bằng Etcher hoặc dd', 'Nối cáp serial, mở được picocom/PuTTY 115200', 'Boot từ thẻ bằng nút S2, thấy log U-Boot và kernel', 'Đăng nhập được, đổi mật khẩu', 'Ghi lại kết quả uname -r', 'ssh được từ PC vào board', 'Board ra được Internet (ping deb.debian.org)', 'Giờ hệ thống đúng, đã apt update và full-upgrade, đã reboot'])}
`,
  after: bindCk,
  prac: {
    quiz: [
      { q: 'Board đang chạy hệ điều hành cũ trong eMMC. Muốn boot từ thẻ SD lần này, bạn làm gì?', a: ['Nhấn Reset S1', 'Giữ S2 khi cấp nguồn', 'sudo reboot', 'Rút eMMC ra'], ok: 1 },
      { q: 'findmnt / cho thấy /dev/mmcblk1p1. Board đang chạy từ đâu?', a: ['Thẻ SD', 'eMMC', 'USB', 'Mạng'], ok: 1, why: 'Khi boot từ thẻ, thẻ SD là mmcblk0 và eMMC là mmcblk1.' },
      { q: 'apt báo lỗi chứng chỉ "not yet valid" ngay sau khi bật board. Nguyên nhân thường gặp?', a: ['Thẻ SD hỏng', 'Giờ hệ thống sai vì BBB không có pin giữ giờ', 'Sai mật khẩu', 'Thiếu linux-headers'], ok: 1 },
      { q: 'IP mặc định của board qua cáp USB là?', a: ['192.168.1.1', '192.168.7.2', '10.0.0.2', '127.0.0.1'], ok: 1 }
    ],
    order: [
      { title: 'Thứ tự boot từ thẻ lần đầu', items: ['Rút hết nguồn, cắm thẻ µSD', 'Mở terminal serial trên PC', 'Giữ S2 rồi cấp nguồn', 'Nhả S2 khi LED bắt đầu nháy', 'Thấy U-Boot SPL → U-Boot → kernel', 'Đăng nhập, kiểm tra uname -r và findmnt /'] }
    ],
    cards: [
      { q: 'Vì sao nên có cáp serial dù đã có ssh?', a: '<p>Serial là console của kernel: thấy log U-Boot và log boot, đăng nhập được khi mạng hỏng, khi sửa sai uEnv.txt hay khi kernel oops/treo (ssh chết theo hệ thống). Cũng là cách duy nhất để dừng ở dấu nhắc U-Boot.</p>' }
    ]
  }
});

/* ======================================================================= */
NEW.push({
  id: 'hw-native', part: PART, title: 'Build module ngay trên board',
  sub: 'Cài headers đúng kernel đang chạy, build và nạp main.ko, rồi thiết lập vòng làm việc "sửa trên PC – build trên board".',
  html: `
<h2>Bước 1: Cài công cụ và headers</h2>
${sh(String.raw`sudo apt update
sudo apt install -y build-essential git rsync device-tree-compiler linux-headers-$(uname -r)

ls -l /lib/modules/$(uname -r)/build      # phải là link tới /usr/src/linux-headers-<phiên bản>`)}
<p><code>linux-headers-$(uname -r)</code> chứa các header, file <code>.config</code>, <code>Module.symvers</code> và Makefile của <b>đúng</b> kernel đang chạy. Kbuild cần chúng để build module ngoài cây. Vì cùng một bộ với kernel, module build ra luôn có vermagic khớp.</p>

<h2>Bước 2: Lấy code của khóa học</h2>
${sh(String.raw`cd ~
git clone --depth 1 https://github.com/WuTech256/Embedded_Learning.git
ln -s ~/Embedded_Learning/BeagleBone_Linux_Course/third_party/linux-device-driver-1 ~/ldd   # đường dẫn ngắn cho các lệnh bên dưới
ls ldd/custom_drivers`)}

<h2>Bước 3: Build và chạy hello world</h2>
${sh(String.raw`cd ~/ldd/custom_drivers/001hello_world
make host                        # = make -C /lib/modules/$(uname -r)/build M=$(PWD) modules
ls *.ko
modinfo main.ko | grep vermagic  # phải bắt đầu bằng đúng chuỗi của uname -r
sudo insmod main.ko
sudo dmesg | tail -n 3           # Debian chặn dmesg với user thường → dùng sudo
sudo rmmod main
sudo dmesg | tail -n 1`)}
<p>Makefile của repo có sẵn mục <code>host</code>: build theo kernel của chính máy đang chạy lệnh. Trên PC nó build cho PC, <b>trên BBB nó build cho BBB</b>. Không cần <code>ARCH</code> hay <code>CROSS_COMPILE</code> vì gcc trên board đã là gcc cho ARM.</p>
${warn('Chỉ dùng make host trên board', '<p><code>make</code> (mục <code>all</code>) và phần lớn mục <code>clean</code> trong Makefile của repo trỏ tới <code>KERN_DIR = /home/kiran/workspace/ldd/source/linux_bbb_…</code>, thư mục chỉ có trên máy của tác giả, nên sẽ báo lỗi trên board. Để dọn file build, dùng:</p>' + H.code(String.raw`make -C /lib/modules/$(uname -r)/build M=$PWD clean`, 'Dọn file build', 'sh'))}
${note('Chạy make host bằng user thường', '<p>Không dùng <code>sudo make</code>: biến <code>PWD</code> có thể bị đổi và các file sinh ra thuộc root. Chỉ <code>insmod</code>/<code>rmmod</code> mới cần sudo.</p>')}

<h2>Bước 4: Vòng làm việc "sửa trên PC, build trên board"</h2>
<p>Sửa code bằng editor quen thuộc trên PC, rồi một lệnh để đồng bộ sang board và build. Tạo script trên PC:</p>
${code(String.raw`#!/bin/sh
# ~/bin/bbb-make — dùng: bbb-make 002pseudo_char_driver
# Chép thư mục driver từ PC sang board rồi build trên board.
set -e
BBB=debian@192.168.7.2                 # sửa thành IP của board
SRC=$HOME/ldd/custom_drivers/$1        # repo clone trên PC
rsync -av --delete --exclude '*.ko' --exclude '*.o' --exclude '.*.cmd' --exclude '*.mod*' \
      --exclude 'Module.symvers' --exclude 'modules.order' "$SRC/" "$BBB:ldd/custom_drivers/$1/"
ssh "$BBB" "cd ldd/custom_drivers/$1 && make host"`, '~/bin/bbb-make (trên PC)', 'sh')}
${sh(String.raw`chmod +x ~/bin/bbb-make
bbb-make 001hello_world                       # sửa code trên PC rồi chạy lại lệnh này
ssh -t debian@192.168.7.2 "sudo dmesg -w"     # cửa sổ thứ hai: theo dõi log kernel liên tục`)}
<p>Muốn dùng VS Code: extension <b>Remote - SSH</b> mở thẳng thư mục trên board được, nhưng VS Code server khá nặng với 512 MB RAM của BBB. Cách rsync ở trên nhẹ hơn.</p>

<h2>Lỗi thường gặp</h2>
${table(['Lỗi', 'Cách xử lý'], [
  ['<code>make: *** /lib/modules/…/build: No such file or directory</code>', 'Chưa cài headers, hoặc vừa nâng cấp kernel mà chưa reboot (uname -r vẫn là bản cũ). Reboot rồi cài lại <code>linux-headers-$(uname -r)</code>.'],
  ['<code>Unable to locate package linux-headers-…</code>', '<code>sudo apt update</code>. Vẫn không có: image quá cũ so với kho gói → <code>sudo apt full-upgrade</code>, reboot, thử lại.'],
  ['<code>scripts/basic/fixdep: Exec format error</code>', 'Công cụ trong gói headers không chạy được trên ARM. Build lại chúng: <code>sudo make -C /lib/modules/$(uname -r)/build scripts</code>.'],
  ['<code>insmod: … Invalid module format</code>', 'Module build cho kernel khác (vd trước khi nâng cấp kernel). Xóa bản cũ (<code>make -C /lib/modules/$(uname -r)/build M=$PWD clean</code>) rồi <code>make host</code> lại.'],
  ['Cảnh báo <code>no previous prototype for …</code>', 'Kernel ≥ 6.8 bật cảnh báo này mặc định. Vô hại; sửa bằng cách thêm <code>static</code> trước hàm chỉ dùng trong file.'],
  ['<code>error: too many arguments to function \'class_create\'</code>', 'Kernel ≥ 6.4. Xem bài tiếp theo.']
])}
${check('nt', ['Cài build-essential, git, rsync, device-tree-compiler và linux-headers-$(uname -r)', '/lib/modules/$(uname -r)/build tồn tại', 'Clone repo vào ~/ldd trên board', 'make host trong 001hello_world tạo ra main.ko', 'vermagic của main.ko khớp uname -r', 'insmod / rmmod và thấy Hello world / Good bye world trong dmesg', '(Tùy chọn) Tạo script bbb-make và ssh không cần mật khẩu'])}
`,
  after: bindCk,
  prac: {
    quiz: [
      { q: 'Trên BBB, lệnh make host build module cho kernel nào?', a: ['Kernel của PC', 'Kernel đang chạy trên BBB (/lib/modules/$(uname -r)/build)', 'Kernel 4.14 của khóa học', 'Không build được'], ok: 1 },
      { q: 'Vừa apt full-upgrade có kernel mới nhưng chưa reboot. Cài linux-headers-$(uname -r) sẽ?', a: ['Cài headers của kernel mới', 'Cài headers của kernel cũ đang chạy; module build ra sẽ không nạp được sau khi reboot', 'Báo lỗi', 'Tự reboot'], ok: 1 },
      { q: 'Vì sao không nên chạy sudo make host?', a: ['sudo làm make chậm', 'PWD có thể bị đổi và file sinh ra thuộc root', 'sudo không có gcc', 'Kbuild cấm root'], ok: 1 }
    ],
    cards: [
      { q: 'Gói linux-headers chứa gì và vì sao build module cần nó?', a: '<p>Header của kernel (include/, arch/*/include), .config, Module.symvers (bảng ký hiệu và CRC), Makefile và các script Kbuild (modpost, fixdep). Kbuild dùng chúng để biên dịch module với đúng cấu hình và đúng bố cục struct của kernel đang chạy, và để ghi vermagic.</p>' }
    ]
  }
});

/* ======================================================================= */
NEW.push({
  id: 'hw-port', part: PART, title: 'Sửa code repo cho kernel mới',
  sub: 'Những API đã thay đổi từ kernel 5.4 đến 6.x, cách sửa từng chỗ, và một header nhỏ để code chạy được trên cả kernel cũ lẫn mới.',
  html: `
<h2>Bảng thay đổi</h2>
<p>Xem phiên bản kernel của bạn bằng <code>uname -r</code>, rồi áp những dòng có "Từ kernel" nhỏ hơn hoặc bằng phiên bản đó.</p>
${table(['Thay đổi', 'Từ kernel', 'Bài ảnh hưởng', 'Sửa'], [
  ['<code>class_create()</code> bỏ tham số <code>THIS_MODULE</code>', '6.4', '002 → 008', '<code>class_create("pcd_class")</code>'],
  ['Hàm <code>.remove</code> của platform driver trả về <code>void</code>', '6.11 (6.3–6.10 vẫn nhận <code>int</code>)', '004 → 008', 'Đổi <code>int</code> thành <code>void</code>, bỏ <code>return 0;</code>'],
  ['<code>devm_fwnode_get_gpiod_from_child()</code> bị xóa', '6.3 (hàm thay thế có từ 5.5)', '007', '<code>devm_fwnode_gpiod_get(dev, of_fwnode_handle(child), "bone", GPIOD_ASIS, label)</code>'],
  ['Hàm show nên dùng <code>sysfs_emit()</code>', '5.10 (khuyến nghị)', '006, 007, 008', '<code>return sysfs_emit(buf, "%d\\n", x);</code>'],
  ['<code>-Wmissing-prototypes</code> bật mặc định', '6.8 (chỉ là cảnh báo)', 'Tất cả', 'Thêm <code>static</code> cho hàm chỉ dùng trong file'],
  ['<code>&lt;asm/uaccess.h&gt;</code> không nên include trực tiếp', 'mọi bản mới', '007, 008', 'Dùng <code>&lt;linux/uaccess.h&gt;</code>']
])}
<h3>Lỗi có sẵn trong repo, nên sửa luôn</h3>
${table(['Bài', 'Lỗi', 'Sửa'], [
  ['002 pcd.c', 'Thiếu <code>.llseek = pcd_lseek</code> trong fops (lseek báo Illegal seek)', 'Thêm dòng đó vào <code>pcd_fops</code>'],
  ['006', '<code>store_max_size</code> mất con trỏ cũ khi <code>krealloc</code> thất bại, chấp nhận size ≤ 0', 'Xem bài tập "tìm bug" ở bài sysfs'],
  ['007', '<code>return</code> giữa vòng <code>for_each_available_child_of_node</code> mà không <code>of_node_put(child)</code>', 'Gọi <code>of_node_put(child)</code> trước khi return (kernel ≥ 6.11 có bản <code>_scoped</code> tự làm việc này)'],
  ['007', '<code>strcpy</code> vào mảng <code>label[20]</code> có thể tràn', '<code>strscpy(dev_data->label, name, sizeof(dev_data->label));</code>'],
  ['008', 'Dùng <code>gpiod_get()</code> nhưng không <code>gpiod_put()</code> khi gỡ: <code>rmmod</code> rồi <code>insmod</code> lại báo <b>-EBUSY</b>', 'Dùng <code>devm_gpiod_get()</code>']
])}

<h2>Sửa nhanh class_create cho mọi bài (kernel ≥ 6.4)</h2>
${sh(String.raw`cd ~/ldd/custom_drivers
grep -rn 'class_create(THIS_MODULE' .                      # xem trước những chỗ sẽ sửa
grep -rl 'class_create(THIS_MODULE' . | xargs sed -i 's/class_create(THIS_MODULE, *"/class_create("/'
grep -rn 'class_create(' .                                 # kiểm tra lại`)}

<h2>Sửa hàm remove (kernel ≥ 6.11)</h2>
${code(String.raw`-int pcd_platform_driver_remove(struct platform_device *pdev)
+static void pcd_platform_driver_remove(struct platform_device *pdev)
 {
 	struct pcdev_private_data *dev_data = dev_get_drvdata(&pdev->dev);
 	device_destroy(pcdrv_data.class_pcd, dev_data->dev_num);
 	cdev_del(&dev_data->cdev);
 	pcdrv_data.total_devices--;
 	pr_info("A device is removed\n");
-	return 0;
 }`, '004, 005, 006 (tương tự gpio_sysfs_remove ở 007 và lcd_remove ở 008)', 'text')}
<p>Các file cần sửa: <code>004/pcd_platform_driver.c</code>, <code>005/pcd_platform_driver_dt.c</code>, <code>006/pcd_platform_driver_dt_sysfs.c</code>, <code>007_gpio_sysfs/gpio-sysfs.c</code> (và bản trong <code>007_gpio_sysfs_lcd</code>), <code>008/lcd_platform_driver.c</code>.</p>

<h2>Sửa 007: lấy GPIO từ node con</h2>
${code(String.raw`	for_each_available_child_of_node(parent, child)
	{
		dev_data = devm_kzalloc(dev, sizeof(*dev_data), GFP_KERNEL);
		if (!dev_data) {
			of_node_put(child);
			return -ENOMEM;
		}

		if (of_property_read_string(child, "label", &name)) {
			dev_warn(dev, "Missing label information\n");
			snprintf(dev_data->label, sizeof(dev_data->label), "unkngpio%d", i);
		} else {
			strscpy(dev_data->label, name, sizeof(dev_data->label));
			dev_info(dev, "GPIO label = %s\n", dev_data->label);
		}

		/* thay cho devm_fwnode_get_gpiod_from_child(dev, "bone", &child->fwnode, ...) */
		dev_data->desc = devm_fwnode_gpiod_get(dev, of_fwnode_handle(child), "bone",
						       GPIOD_ASIS, dev_data->label);
		if (IS_ERR(dev_data->desc)) {
			ret = PTR_ERR(dev_data->desc);
			of_node_put(child);
			return dev_err_probe(dev, ret, "cannot get GPIO for %s\n", dev_data->label);
		}
		/* ... phần còn lại giữ nguyên, nhưng hai return sau đó (gpiod_direction_output,
		   device_create_with_groups) cũng phải gọi of_node_put(child) trước ... */`, '007_gpio_sysfs/gpio-sysfs.c, trong gpio_sysfs_probe', 'c')}
<p><code>dev_err_probe()</code> (có từ 5.9) in lỗi và trả về mã lỗi; với <code>-EPROBE_DEFER</code> nó không in rác mà ghi lý do vào <code>/sys/kernel/debug/devices_deferred</code>.</p>

<h2>Sửa 008: dùng devm_gpiod_get</h2>
${code(String.raw`-	lcd_data.desc[LCD_RS] = gpiod_get(dev, "rs", GPIOD_OUT_LOW);
+	lcd_data.desc[LCD_RS] = devm_gpiod_get(dev, "rs", GPIOD_OUT_LOW);
 	/* tương tự cho rw, en, d4, d5, d6, d7 */`, '008lcd_platform_driver/lcd_platform_driver.c', 'text')}
${sh(String.raw`cd ~/ldd/custom_drivers/008lcd_platform_driver
sed -i 's/= gpiod_get(dev,/= devm_gpiod_get(dev,/' lcd_platform_driver.c
grep -n 'gpiod_get' lcd_platform_driver.c`)}

<h2>Cách viết chạy được trên mọi phiên bản: header tương thích</h2>
<p>Nếu muốn một bản code build được cả trên kernel cũ (5.x) lẫn mới (6.x), tạo file này rồi <code>#include "ldd_compat.h"</code> trong từng driver:</p>
${code(String.raw`#ifndef LDD_COMPAT_H
#define LDD_COMPAT_H

#include <linux/version.h>
#include <linux/device.h>

/* class_create(): kernel 6.4 bỏ tham số owner */
#if LINUX_VERSION_CODE >= KERNEL_VERSION(6, 4, 0)
#define LDD_CLASS_CREATE(name)	class_create(name)
#else
#define LDD_CLASS_CREATE(name)	class_create(THIS_MODULE, name)
#endif

/* platform_driver.remove: kernel 6.11 đổi kiểu trả về thành void */
#if LINUX_VERSION_CODE >= KERNEL_VERSION(6, 11, 0)
#define LDD_REMOVE_T		void
#define LDD_REMOVE_RETURN	return
#else
#define LDD_REMOVE_T		int
#define LDD_REMOVE_RETURN	return 0
#endif

#endif /* LDD_COMPAT_H */`, 'ldd_compat.h')}
${code(String.raw`#include "ldd_compat.h"

static LDD_REMOVE_T pcd_platform_driver_remove(struct platform_device *pdev)
{
	/* ... */
	LDD_REMOVE_RETURN;
}

	pcdrv_data.class_pcd = LDD_CLASS_CREATE("pcd_class");`, 'cách dùng', 'c')}
<p>Đây cũng là cách nhiều driver ngoài cây (out-of-tree) thật xử lý khác biệt giữa các phiên bản kernel: <code>LINUX_VERSION_CODE</code> là phiên bản của headers đang dùng để build, <code>KERNEL_VERSION(a,b,c)</code> tạo số để so sánh.</p>
${check('pt', ['Ghi lại uname -r và đánh dấu các dòng trong bảng áp dụng cho bạn', 'Sửa class_create (nếu kernel ≥ 6.4)', 'Sửa các hàm remove (nếu kernel ≥ 6.11)', 'Sửa 007: devm_fwnode_gpiod_get + of_node_put + strscpy', 'Sửa 008: devm_gpiod_get', 'Thêm .llseek vào pcd_fops của 002', 'make host ở mọi thư mục 001 → 008 không còn lỗi'])}
`,
  after: bindCk,
  prac: {
    quiz: [
      { q: 'Kernel 6.6. Cần sửa gì trong 004?', a: ['Không gì cả', 'class_create bỏ THIS_MODULE; remove vẫn để int được', 'Chỉ đổi remove thành void', 'Đổi sang gpiod'], ok: 1 },
      { q: 'Driver 008 gốc: rmmod bonelcd rồi insmod lại báo EBUSY. Vì sao?', a: ['LCD bị hỏng', 'gpiod_get không được gpiod_put khi gỡ nên chân vẫn bị giữ', 'Thiếu device tree', 'udev chưa chạy'], ok: 1 },
      { q: 'LINUX_VERSION_CODE là phiên bản của gì?', a: ['Kernel đang chạy lúc insmod', 'Headers kernel dùng lúc biên dịch module', 'gcc', 'Debian'], ok: 1 },
      { q: 'Return giữa vòng for_each_available_child_of_node mà không of_node_put(child) gây ra gì?', a: ['Crash ngay', 'Rò rỉ bộ đếm tham chiếu của node (node không bao giờ được giải phóng)', 'Lỗi biên dịch', 'Không sao'], ok: 1 }
    ],
    cloze: [
      { title: 'Header tương thích', code: String.raw`#if LINUX_VERSION_CODE >= [[KERNEL_VERSION]](6, 4, 0)
#define LDD_CLASS_CREATE(name)	class_create([[name]])
#else
#define LDD_CLASS_CREATE(name)	class_create([[THIS_MODULE]], name)
#endif` },
      { title: 'Lấy GPIO từ node con (API mới)', code: String.raw`dev_data->desc = [[devm_fwnode_gpiod_get]](dev, [[of_fwnode_handle]](child), "bone", GPIOD_ASIS, dev_data->label);
if (IS_ERR(dev_data->desc)) {
	[[of_node_put]](child);
	return dev_err_probe(dev, PTR_ERR(dev_data->desc), "cannot get GPIO\n");
}` }
    ],
    cards: [
      { q: 'Vì sao API trong kernel hay thay đổi và driver ngoài cây xử lý thế nào?', a: '<p>Kernel không cam kết API ổn định cho bên trong (chỉ giữ ABI với user space). Khi đổi API, các driver trong cây được sửa cùng lúc; driver ngoài cây phải tự theo, thường dùng LINUX_VERSION_CODE/KERNEL_VERSION hoặc lớp tương thích (backports). Cách bền nhất là đưa driver vào mainline.</p>', lv: 'trung bình' },
      { q: 'sysfs_emit khác sprintf thế nào?', a: '<p>sysfs_emit biết buf là một trang (PAGE_SIZE) và không bao giờ ghi tràn; nó cũng cảnh báo nếu buf không phải đầu trang. sprintf không kiểm tra giới hạn.</p>' }
    ]
  }
});

/* ======================================================================= */
const OV_PCDEV = String.raw`/dts-v1/;
/plugin/;

/*
 * BB-LDD-PCDEV.dts — 4 node pcdev cho bài 005 và 006.
 * Thêm node mới dưới gốc cây ("/") của dtb đang chạy.
 */
/ {
	fragment@0 {
		target-path = "/";
		__overlay__ {
			pcdev1: pcdev-1 {
				compatible = "pcdev-E1x", "pcdev-A1x";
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
		};
	};
};`;
const PINS = String.raw`				/* offset  cấu hình  mode   = AM33XX_PADCONF(pad, PIN_OUTPUT, MUX_MODE7) */
				0x090 0x08 0x07	/* P8.7  gpmc_advn_ale → gpio2_2  (RS) */
				0x0a4 0x08 0x07	/* P8.46 lcd_data1     → gpio2_7  (RW) */
				0x0a8 0x08 0x07	/* P8.43 lcd_data2     → gpio2_8  (EN) */
				0x0ac 0x08 0x07	/* P8.44 lcd_data3     → gpio2_9  (D4) */
				0x0b0 0x08 0x07	/* P8.41 lcd_data4     → gpio2_10 (D5) */
				0x0b4 0x08 0x07	/* P8.42 lcd_data5     → gpio2_11 (D6) */
				0x0b8 0x08 0x07	/* P8.39 lcd_data6     → gpio2_12 (D7) */`;
const OV_GPIO = String.raw`/dts-v1/;
/plugin/;

/*
 * BB-LDD-GPIO.dts — node bone_gpio_devs cho bài 007 (driver gpio-sysfs).
 * Không dùng #include nên viết số trực tiếp: GPIO_ACTIVE_HIGH = 0.
 * KHÔNG nạp cùng lúc với BB-LDD-LCD.dtbo (hai overlay dùng chung các chân).
 */
/ {
	fragment@0 {
		target = <&am33xx_pinmux>;
		__overlay__ {
			ldd_gpio_pins: ldd_gpio_pins {
				pinctrl-single,pins = <
` + PINS + String.raw`
				>;
			};
		};
	};

	fragment@1 {
		target-path = "/";
		__overlay__ {
			bone_gpio_devs {
				compatible = "org,bone-gpio-sysfs";
				pinctrl-names = "default";
				pinctrl-0 = <&ldd_gpio_pins>;

				gpio1 { label = "gpio2.2";  bone-gpios = <&gpio2 2 0>; };
				gpio2 { label = "gpio2.7";  bone-gpios = <&gpio2 7 0>; };
				gpio3 { label = "gpio2.8";  bone-gpios = <&gpio2 8 0>; };
				gpio4 { label = "gpio2.9";  bone-gpios = <&gpio2 9 0>; };
				gpio5 { label = "gpio2.10"; bone-gpios = <&gpio2 10 0>; };
				gpio6 { label = "gpio2.11"; bone-gpios = <&gpio2 11 0>; };
				gpio7 { label = "gpio2.12"; bone-gpios = <&gpio2 12 0>; };

				/* Muốn điều khiển đèn USR1/USR2: bỏ comment 2 node dưới VÀ
				   gỡ driver leds-gpio trước khi insmod (xem bài "Chạy 001 → 008"). */
				/* led1 { label = "usrled1:gpio1.22"; bone-gpios = <&gpio1 22 0>; }; */
				/* led2 { label = "usrled2:gpio1.23"; bone-gpios = <&gpio1 23 0>; }; */
			};
		};
	};
};`;
const OV_LCD = String.raw`/dts-v1/;
/plugin/;

/*
 * BB-LDD-LCD.dts — node lcd16x2 cho bài 008 (driver bonelcd).
 * KHÔNG nạp cùng lúc với BB-LDD-GPIO.dtbo.
 */
/ {
	fragment@0 {
		target = <&am33xx_pinmux>;
		__overlay__ {
			ldd_lcd_pins: ldd_lcd_pins {
				pinctrl-single,pins = <
` + PINS + String.raw`
				>;
			};
		};
	};

	fragment@1 {
		target-path = "/";
		__overlay__ {
			lcd16x2 {
				compatible = "org,lcd16x2";
				pinctrl-names = "default";
				pinctrl-0 = <&ldd_lcd_pins>;
				status = "okay";
				rs-gpios = <&gpio2 2 0>;
				rw-gpios = <&gpio2 7 0>;
				en-gpios = <&gpio2 8 0>;
				d4-gpios = <&gpio2 9 0>;
				d5-gpios = <&gpio2 10 0>;
				d6-gpios = <&gpio2 11 0>;
				d7-gpios = <&gpio2 12 0>;
			};
		};
	};
};`;

NEW.push({
  id: 'hw-dt', part: PART, title: 'Device tree trên image mới: overlay qua uEnv.txt',
  sub: 'Thêm node pcdev, GPIO và LCD vào device tree mà không build lại dtb: viết overlay, biên dịch trên board, khai báo cho U-Boot nạp lúc boot.',
  html: `
${toc([['d-how', 'Cơ chế'], ['d-uenv', 'Sửa uEnv.txt'], ['d-files', '3 file overlay'], ['d-build', 'Biên dịch & cài'], ['d-verify', 'Kiểm tra'], ['d-back', 'Khôi phục']])}
<h2 id="d-how">Cơ chế</h2>
<p>U-Boot trên image BeagleBoard đọc <code>/boot/uEnv.txt</code> trên phân vùng root. Nó nạp dtb của board, rồi áp lần lượt các overlay được liệt kê (<code>uboot_overlay_addr0</code> … <code>uboot_overlay_addr7</code>) trước khi khởi động kernel. Kernel nhìn thấy cây đã được vá, giống hệt như khi bạn sửa dts gốc ở khóa học. dtb của image được build với <code>-@</code> (có <code>__symbols__</code>), nên overlay dùng được nhãn như <code>&amp;gpio2</code>, <code>&amp;am33xx_pinmux</code>.</p>
${flow(['<b>U-Boot</b>đọc /boot/uEnv.txt', '<b>nạp dtb</b>am335x-boneblack…', '<b>áp overlay</b>BB-LDD-*.dtbo', '<b>kernel</b>tạo platform device từ node mới'])}

<h2 id="d-uenv">Bước 1: Sửa /boot/uEnv.txt</h2>
${sh(String.raw`sudo cp /boot/uEnv.txt /boot/uEnv.txt.bak                 # luôn sao lưu trước
grep -n "overlay\|cape_universal\|uname_r" /boot/uEnv.txt   # xem các dòng liên quan
sudo nano /boot/uEnv.txt`)}
<p>Trong file, đảm bảo có các dòng sau (bỏ dấu <code>#</code> hoặc thêm <code>#</code> như chỉ dẫn):</p>
${code(String.raw`enable_uboot_overlays=1

# bài 005, 006:
uboot_overlay_addr4=BB-LDD-PCDEV.dtbo
# bài 007 dùng BB-LDD-GPIO.dtbo; bài 008 đổi thành BB-LDD-LCD.dtbo (chỉ một trong hai):
uboot_overlay_addr5=BB-LDD-GPIO.dtbo

# giải phóng các chân P8.39–P8.46 khỏi HDMI (LCD dùng chúng):
disable_uboot_overlay_video=1

# tắt "cape universal" (nó chiếm sẵn mọi chân header, đụng với pinctrl của ta):
#enable_uboot_cape_universal=1`, '/boot/uEnv.txt (các dòng cần có)', 'text')}
${warn('Đường dẫn của file .dtbo', '<p>Tùy phiên bản image, U-Boot tìm overlay ở một trong hai chỗ. <b>Hãy viết theo đúng dạng các dòng mẫu đang có trong file của bạn</b>:</p><ul><li>Mẫu dạng <code>#uboot_overlay_addr4=&lt;file4&gt;.dtbo</code> (chỉ tên file) → chép .dtbo vào <code>/boot/dtbs/$(uname -r)/overlays/</code> và chỉ ghi tên file như trên.</li><li>Mẫu dạng <code>#uboot_overlay_addr4=/lib/firmware/&lt;file4&gt;.dtbo</code> → chép .dtbo vào <code>/lib/firmware/</code> và ghi đủ đường dẫn: <code>uboot_overlay_addr4=/lib/firmware/BB-LDD-PCDEV.dtbo</code>.</li></ul><p>Lệnh <code>ls /boot/dtbs/$(uname -r)/overlays/ | head</code> có kết quả thì thường là cách thứ nhất.</p>')}

<h2 id="d-files">Bước 2: Ba file overlay</h2>
<p>Tạo thư mục <code>~/ldd/overlays</code> trên board và tạo 3 file dưới đây (<code>nano tên-file</code>, dán, Ctrl+O, Ctrl+X). Các file không dùng <code>#include</code> nên biên dịch thẳng bằng <code>dtc</code>. Số trong <code>pinctrl-single,pins</code> là bộ ba <b>offset · cấu hình · mode</b> (xem lại bài pinctrl và widget thanh ghi pad).</p>
${code(OV_PCDEV, 'BB-LDD-PCDEV.dts (bài 005, 006)', 'dts')}
${code(OV_GPIO, 'BB-LDD-GPIO.dts (bài 007)', 'dts')}
${code(OV_LCD, 'BB-LDD-LCD.dts (bài 008)', 'dts')}

<h2 id="d-build">Bước 3: Biên dịch và cài</h2>
${sh(String.raw`cd ~/ldd/overlays
for f in BB-LDD-PCDEV BB-LDD-GPIO BB-LDD-LCD; do
  dtc -@ -I dts -O dtb -o $f.dtbo $f.dts || break
done
ls -l *.dtbo

# chép vào đúng thư mục (xem cảnh báo ở bước 1), ví dụ cách thứ nhất:
sudo cp *.dtbo /boot/dtbs/$(uname -r)/overlays/
# hoặc cách thứ hai:
# sudo cp *.dtbo /lib/firmware/

sudo reboot`)}
<p><code>dtc</code> có thể in vài cảnh báo (<i>Warning … unit_address_vs_reg</i>, <i>avoid_unnecessary_addr_size</i>): vô hại. Lỗi thật (<i>Error</i>, <i>syntax error</i>) thì sửa file rồi chạy lại.</p>

<h2 id="d-verify">Bước 4: Kiểm tra overlay đã được áp</h2>
<p>Trên cửa sổ serial, trong lúc boot U-Boot in các dòng <code>uboot_overlays: …</code> cho từng overlay nó nạp (hoặc báo không tìm thấy file). Sau khi đăng nhập:</p>
${sh(String.raw`ls /proc/device-tree/ | grep -E "pcdev|bone_gpio_devs|lcd16x2"
cat /proc/device-tree/pcdev-1/compatible | tr '\0' ' '; echo
hexdump -C /proc/device-tree/pcdev-1/org,size          # 00 00 02 00 = 512
ls /sys/bus/platform/devices/ | grep -E "pcdev|bone_gpio|lcd"
sudo cat /sys/kernel/debug/pinctrl/*pinmux*/pinmux-pins | grep -i ldd   # sau khi driver 007/008 đã probe`)}
${table(['Triệu chứng', 'Nguyên nhân / cách sửa'], [
  ['Không thấy node nào trong /proc/device-tree', 'U-Boot không tìm thấy .dtbo (sai thư mục hoặc sai tên), hoặc <code>enable_uboot_overlays</code> chưa bật. Xem log serial lúc boot.'],
  ['Probe 007/008 báo <i>pin … already requested</i>', 'Cape universal vẫn bật, hoặc HDMI chưa tắt (<code>disable_uboot_overlay_video=1</code>), hoặc nạp cả GPIO lẫn LCD overlay.'],
  ['Board không boot sau khi sửa uEnv.txt', 'Xem mục khôi phục dưới đây.']
])}

<h2 id="d-back">Khôi phục khi hỏng</h2>
${steps(['Còn đăng nhập được: <code>sudo cp /boot/uEnv.txt.bak /boot/uEnv.txt</code> rồi reboot.', 'Không đăng nhập được: tắt board, cắm thẻ vào PC. Mở phân vùng root của thẻ (ext4), sửa <code>boot/uEnv.txt</code> (hoặc chép đè bằng <code>boot/uEnv.txt.bak</code>), cắm lại vào board.'])}
${note('Bài tập overlay như khóa học', '<p>Bài PCDEV0 của khóa học (tắt pcdev-1, pcdev-2, đổi size của pcdev-3) làm được bằng một overlay thứ hai trỏ vào nhãn <code>&amp;pcdev1</code>… của overlay đầu. Cách đơn giản hơn trên image mới: sửa thẳng <code>BB-LDD-PCDEV.dts</code> (thêm <code>status = "disabled";</code>, đổi <code>org,size</code>), biên dịch lại, chép đè, reboot, rồi nạp lại driver 005 để xem kết quả.</p>')}
${check('dt', ['Sao lưu /boot/uEnv.txt', 'Bật enable_uboot_overlays, thêm uboot_overlay_addr4 và addr5', 'Đặt disable_uboot_overlay_video=1 và tắt enable_uboot_cape_universal', 'Tạo và biên dịch 3 file overlay bằng dtc -@', 'Chép .dtbo vào đúng thư mục theo mẫu trong uEnv.txt', 'Reboot, thấy pcdev-1…4 và bone_gpio_devs trong /proc/device-tree'])}
`,
  after: bindCk,
  prac: {
    quiz: [
      { q: 'Ai áp overlay khai báo trong /boot/uEnv.txt?', a: ['Kernel sau khi boot', 'U-Boot, trước khi khởi động kernel', 'udev', 'Driver lúc probe'], ok: 1 },
      { q: 'Vì sao phải đặt disable_uboot_overlay_video=1 cho bài LCD?', a: ['Cho nhanh hơn', 'Các chân P8.39–P8.46 đang dùng cho HDMI', 'Để bật overlay', 'Để tắt eMMC'], ok: 1 },
      { q: 'Overlay dùng nhãn &gpio2 được là nhờ?', a: ['#include', 'dtb gốc được build với -@ nên có __symbols__', 'Kernel tự đoán', 'Không dùng được'], ok: 1 },
      { q: 'Bộ ba "0x090 0x08 0x07" trong pinctrl-single,pins nghĩa là?', a: ['GPIO bank, chân, cờ', 'Offset pad 0x090 (P8.7), cấu hình 0x08 (output, tắt pull), mode 7 (GPIO)', 'Địa chỉ RAM', 'Major, minor, quyền'], ok: 1 }
    ],
    cloze: [
      { title: 'Fragment thêm node dưới gốc cây', code: String.raw`/dts-v1/;
[[/plugin/;]]
/ {
	fragment@0 {
		[[target-path]] = "/";
		[[__overlay__]] {
			pcdev-1 {
				[[compatible]] = "pcdev-A1x";
				org,size = <512>;
			};
		};
	};
};` }
    ],
    cards: [
      { q: 'U-Boot trên image BeagleBoard áp overlay như thế nào?', a: '<p>Đọc /boot/uEnv.txt: chọn dtb của board, rồi với mỗi uboot_overlay_addrN nạp file .dtbo vào RAM và áp lên dtb bằng cơ chế fdt apply (dùng __symbols__ và __fixups__), cuối cùng khởi động kernel với cây đã vá. Kernel không biết cây đã được vá.</p>', lv: 'trung bình' }
    ]
  }
});

/* ======================================================================= */
NEW.push({
  id: 'hw-labs', part: PART, title: 'Chạy lần lượt 001 → 008 trên board',
  sub: 'Từng bài: chuẩn bị gì, build ra sao, chạy lệnh nào, kết quả đúng trông như thế nào. Bao gồm cách nối LCD từng dây.',
  html: `
${toc([['x-001', '001 hello'], ['x-002', '002 pcd'], ['x-003', '003 pcd_n'], ['x-004', '004 platform'], ['x-005', '005 DT'], ['x-006', '006 sysfs'], ['x-007', '007 GPIO'], ['x-wire', 'Nối LCD'], ['x-008', '008 LCD']])}
<p>Mọi lệnh chạy <b>trên board</b>, trong <code>~/ldd/custom_drivers</code>, sau khi đã làm các bài board thật trước đó (headers, sửa code cho kernel mới, overlay). Ghi đè file thiết bị cần root, và <code>sudo echo … &gt; /dev/x</code> <b>không</b> chạy (phần chuyển hướng do shell của user thực hiện), nên dùng <code>sudo sh -c '…'</code>, <code>… | sudo tee …</code> hoặc mở shell root bằng <code>sudo -s</code>.</p>

<h2 id="x-001">001 hello world</h2>
${sh(String.raw`cd ~/ldd/custom_drivers/001hello_world && make host
sudo insmod main.ko && sudo dmesg | tail -n 1      # → Hello world
sudo rmmod main && sudo dmesg | tail -n 1          # → Good bye world`)}

<h2 id="x-002">002 pseudo char driver</h2>
${sh(String.raw`cd ~/ldd/custom_drivers/002pseudo_char_driver && make host
sudo insmod pcd.ko
sudo dmesg | tail -n 3                 # Device number <major>:<minor> = …  ·  Module init was successful
cat /proc/devices | grep pcd
ls -l /dev/pcd                         # crw------- root root <major>, 0
echo "Hello BBB" | sudo tee /dev/pcd
sudo cat /dev/pcd
sudo dd if=/dev/zero of=/dev/pcd bs=600 count=1      # → Cannot allocate memory (chỉ ghi được 512)
sudo dmesg | tail -n 12
sudo rmmod pcd`)}

<h2 id="x-003">003 nhiều thiết bị</h2>
${sh(String.raw`cd ~/ldd/custom_drivers/003_pseudo_char_driver_multiple && make host
sudo insmod pcd_n.ko
ls -l /dev/pcdev-*                                     # pcdev-1 … pcdev-4
echo "Good morning" | sudo tee /dev/pcdev-3 && sudo cat /dev/pcdev-3
echo "x" | sudo tee /dev/pcdev-1                       # → Operation not permitted (chỉ đọc)
sudo cat /dev/pcdev-2                                  # → Operation not permitted (chỉ ghi)
sudo dmesg | grep -E "minor access|open was" | tail
sudo rmmod pcd_n`)}
${note('dev_read.c', '<p>Chương trình mẫu <code>dev_read.c</code> mở <code>/dev/pcdev-0</code>, tức tên thiết bị của bài 004/005 (bắt đầu từ 0), không phải của 003. Build trên board: <code>gcc dev_read.c -o dev_read</code>, chạy ở bài 004: <code>sudo ./dev_read 100</code>.</p>')}

<h2 id="x-004">004 platform driver (không cần device tree)</h2>
${sh(String.raw`cd ~/ldd/custom_drivers/004_pcd_platform_driver && make host     # ra 2 module
sudo insmod pcd_platform_driver.ko
sudo insmod pcd_device_setup.ko
sudo dmesg | tail -n 30            # 4 lần "A device is detected … Probe was successful"
ls /sys/bus/platform/drivers/pseudo-char-device/
ls -l /dev/pcdev-*
sudo rmmod pcd_device_setup        # → A device is removed · Device released (×4)
sudo rmmod pcd_platform_driver`)}

<h2 id="x-005">005 platform driver + device tree</h2>
<p>Cần overlay <code>BB-LDD-PCDEV.dtbo</code> đã được áp (bài <a href="#hw-dt">Device tree trên image mới</a>).</p>
${sh(String.raw`ls /proc/device-tree/ | grep pcdev           # pcdev-1 … pcdev-4
cd ~/ldd/custom_drivers/005_pcd_platform_driver_dt && make host
sudo insmod pcd_platform_driver_dt.ko
sudo dmesg | grep -E "pcdev|Device (serial|size)"   # serial/size đúng như trong overlay
ls -l /dev/pcdev-*
sudo rmmod pcd_platform_driver_dt`)}
<p>Thử: xóa <code>org,perm</code> của một node trong <code>BB-LDD-PCDEV.dts</code>, biên dịch, chép đè, reboot, nạp lại → dmesg báo <i>Missing permission property</i> và thiết bị đó không được tạo.</p>

<h2 id="x-006">006 thuộc tính sysfs</h2>
${sh(String.raw`cd ~/ldd/custom_drivers/006_pcd_sysfs && make host          # ra pcd_sysfs.ko
sudo insmod pcd_sysfs.ko
ls /sys/class/pcd_class/pcdev-0/
cat /sys/class/pcd_class/pcdev-0/serial_num
cat /sys/class/pcd_class/pcdev-0/max_size
echo 2000 | sudo tee /sys/class/pcd_class/pcdev-0/max_size
cat /sys/class/pcd_class/pcdev-0/max_size
sudo rmmod pcd_sysfs`)}

<h2 id="x-007">007 GPIO qua sysfs</h2>
<p>Cần overlay <code>BB-LDD-GPIO.dtbo</code> (uboot_overlay_addr5), HDMI tắt, cape universal tắt. Thử với một LED trước khi nối LCD: <b>P8.7 → điện trở 330 Ω → chân dài (+) của LED, chân ngắn (−) → P8.1 (GND)</b>. Dòng khoảng 4 mA, an toàn cho chân GPIO.</p>
${H.figure(FIGS.ledWiring(), 'LED thử ở P8.7 (gpio2_2): P8.7 → điện trở 330 Ω → chân dài (+) của LED, chân ngắn (−) → P8.1 (GND). Tắt nguồn board khi cắm dây.')}
${H.figure(FIGS.header(8, { 1: 'GND', 7: 'LED' }), 'Đầu header P8 phía cổng Ethernet. Hình vẽ minh họa: hãy tìm số 1 và 2 in trên board cạnh đầu header để chắc chắn hàng nào là số lẻ.')}
${sh(String.raw`cd ~/ldd/custom_drivers/007_gpio_sysfs && make host
sudo insmod gpio-sysfs.ko
sudo dmesg | tail -n 10                  # Total devices found = 7 · GPIO label = gpio2.2 …
ls /sys/class/bone_gpios/
cat /sys/class/bone_gpios/gpio2.2/direction
echo 1 | sudo tee /sys/class/bone_gpios/gpio2.2/value      # LED ở P8.7 sáng
echo 0 | sudo tee /sys/class/bone_gpios/gpio2.2/value      # LED tắt
sudo cat /sys/kernel/debug/gpio | grep bone                # xem chân nào thuộc driver nào`)}
<h3>Điều khiển đèn USR1/USR2 trên board (tùy chọn)</h3>
<p>4 đèn USR đã thuộc driver <code>leds-gpio</code>. Muốn driver của bạn dùng gpio1.22/1.23: bỏ comment node <code>led1</code>, <code>led2</code> trong <code>BB-LDD-GPIO.dts</code>, biên dịch, chép, reboot. Mỗi lần trước khi <code>insmod gpio-sysfs.ko</code>, gỡ <code>leds-gpio</code> khỏi thiết bị LED:</p>
${sh(String.raw`ls /sys/bus/platform/drivers/leds-gpio/               # tên thiết bị LED, thường là "leds"
echo leds | sudo tee /sys/bus/platform/drivers/leds-gpio/unbind
sudo insmod gpio-sysfs.ko
echo 1 | sudo tee "/sys/class/bone_gpios/usrled1:gpio1.22/value"
# trả lại cho leds-gpio sau khi xong:
sudo rmmod gpio-sysfs
echo leds | sudo tee /sys/bus/platform/drivers/leds-gpio/bind`)}
<p>Nếu không gỡ, probe lỗi <code>-16</code> (EBUSY) ở node LED và vì code trả lỗi ngay nên <b>không chân nào</b> được tạo.</p>
<h3>lcd_app (sau khi nối LCD ở mục dưới)</h3>
${sh(String.raw`cd ~/ldd/custom_drivers/007_gpio_sysfs_lcd && make host
make app CROSS_COMPILE=          # để trống CROSS_COMPILE → dùng gcc của board, ra lcd_app.elf
sudo insmod gpio-sysfs.ko        # bản trong thư mục này (gỡ bản 007_gpio_sysfs trước nếu đang nạp)
sudo ./lcd_app.elf               # nhập tin nhắn, Ctrl+C để dừng`)}

<h2 id="x-wire">Nối LCD 16x2 từng dây</h2>
${steps([
  '<b>Tắt board</b> (<code>sudo shutdown -h now</code>, rút nguồn).',
  'Cắm LCD vào breadboard. Cắm biến trở 10 kΩ: hai chân ngoài nối <b>5V</b> và <b>GND</b>, chân giữa nối <b>chân 3 (V0)</b> của LCD.',
  'Nguồn: LCD chân 1 (VSS) → <b>P9.1</b> (GND). LCD chân 2 (VDD) → <b>P9.7</b> (SYS_5V, có điện khi cấp nguồn bằng USB). Không dùng P9.5/P9.6 (VDD_5V): chỉ có điện khi cắm nguồn jack tròn.',
  'Điều khiển: chân 4 RS → <b>P8.7</b>, chân 5 RW → <b>P8.46</b>, chân 6 E → <b>P8.43</b>.',
  'Dữ liệu 4 bit: chân 11 D4 → <b>P8.44</b>, chân 12 D5 → <b>P8.41</b>, chân 13 D6 → <b>P8.42</b>, chân 14 D7 → <b>P8.39</b>. Chân 7–10 (D0–D3) để trống.',
  'Đèn nền: chân 15 (A) → 5V (qua điện trở 220 Ω nếu module chưa có sẵn), chân 16 (K) → GND.',
  'Kiểm tra lại từng dây với bảng và hình dưới. Header P8, P9 đánh số: chân 1, 2 ở đầu gần cổng Ethernet (có số in trên board); số lẻ một hàng, số chẵn hàng còn lại.',
  'Bật board. Chưa khởi tạo thì dòng 1 hiện một hàng ô đen: vặn biến trở tới khi thấy rõ. Không thấy gì → kiểm tra nguồn và biến trở trước khi nghi code.'
])}
${H.figure(FIGS.lcdWiring(), 'Sơ đồ nối LCD 16x2. Dây cam: điều khiển (RS, RW, E), dây xanh: dữ liệu D4–D7, dây tím: chân giữa biến trở 10 kΩ.')}
${H.figure(FIGS.header(8, { 7: 'RS', 39: 'D7', 41: 'D5', 42: 'D6', 43: 'E', 44: 'D4', 46: 'RW' }), 'Các chân P8 dùng cho LCD (vàng). Chân 39–46 nằm ở đầu header xa cổng Ethernet.')}
${H.figure(FIGS.header(9, { 1: 'GND', 7: 'SYS 5V' }), 'Nguồn cho LCD lấy ở P9: chân 1 GND, chân 7 SYS_5V (có điện cả khi cấp nguồn bằng USB).')}
${warn('An toàn điện', '<p>Chân GPIO của BBB chỉ chịu 3.3V. Ở đây ta chỉ <b>ghi</b> ra LCD (RW luôn = 0), nên LCD 5V không đẩy điện áp ngược vào board. Đừng bao giờ cho RW = 1 khi chưa có mạch chuyển mức. Không nối nhầm 5V vào chân P8 nào.</p>')}

<h2 id="x-008">008 platform driver cho LCD</h2>
${steps(['Trong <code>/boot/uEnv.txt</code>: đổi <code>uboot_overlay_addr5=BB-LDD-GPIO.dtbo</code> thành <code>BB-LDD-LCD.dtbo</code> (cùng dạng đường dẫn như trước), reboot.', 'Kiểm tra: <code>ls /proc/device-tree/ | grep lcd16x2</code>.', 'Đã sửa code 008 theo bài trước (devm_gpiod_get, class_create, remove).'])}
${sh(String.raw`cd ~/ldd/custom_drivers/008lcd_platform_driver && make host      # ra bonelcd.ko
sudo insmod bonelcd.ko
sudo dmesg | tail -n 4                    # LCD init successful · probe successful; LCD hiện "16x2 LCD Driver demo"
ls /sys/class/lcd/LCD16x2/
echo 0x01 | sudo tee /sys/class/lcd/LCD16x2/lcdcmd           # xóa màn hình
echo -n "Xin chao BBB" | sudo tee /sys/class/lcd/LCD16x2/lcdtext
echo 21 | sudo tee /sys/class/lcd/LCD16x2/lcdxy              # dòng 2, cột 1
echo -n "Linux driver" | sudo tee /sys/class/lcd/LCD16x2/lcdtext
sudo rmmod bonelcd && sudo insmod bonelcd.ko                 # đã sửa devm_gpiod_get → không còn EBUSY`)}
${check('lb', ['001 hello world chạy', '002: ghi/đọc /dev/pcd, thấy lỗi khi ghi quá 512 byte', '003: thấy Operation not permitted với pcdev-1 và pcdev-2', '004: 4 thiết bị được probe, gỡ thấy remove + release', '005: thiết bị tạo từ overlay, thông số khớp file .dts', '006: đọc serial_num, đổi max_size', '007: bật tắt LED ở P8.7 qua sysfs', 'Nối LCD, chỉnh độ tương phản thấy ô đen', '007: lcd_app hiện tin nhắn', '008: bonelcd hiện chữ, lcdxy đưa chữ xuống dòng 2, gỡ và nạp lại không lỗi'])}
`,
  after: bindCk,
  prac: {
    quiz: [
      { q: 'Vì sao sudo echo "x" > /dev/pcd vẫn báo Permission denied?', a: ['Vì driver từ chối', 'Vì phần chuyển hướng > do shell của user thường mở file, không phải echo', 'Vì echo không ghi được thiết bị', 'Vì thiếu .llseek'], ok: 1 },
      { q: 'LCD cấp nguồn từ USB. Lấy 5V ở chân nào?', a: ['P9.5 (VDD_5V)', 'P9.7 (SYS_5V)', 'P8.1', 'P9.3'], ok: 1, why: 'VDD_5V chỉ có điện khi cắm nguồn jack tròn.' },
      { q: 'gpio-sysfs probe lỗi -16 ở node usrled. Cách sửa?', a: ['Đổi GPIO_ACTIVE_LOW', 'Gỡ leds-gpio khỏi thiết bị LED (unbind) trước khi insmod', 'Reboot', 'Đổi số major'], ok: 1 },
      { q: 'LCD bật lên không thấy gì, kể cả hàng ô đen. Kiểm tra gì trước?', a: ['Code driver', 'Nguồn 5V/GND và biến trở tương phản', 'Device tree', 'Phiên bản kernel'], ok: 1 }
    ],
    cards: [
      { q: 'Kể quy trình kiểm tra một driver platform mới trên board thật.', a: '<p>Kiểm tra node có trong /proc/device-tree → device có trong /sys/bus/platform/devices → insmod, xem dmesg có probe → kiểm tra /sys/bus/platform/drivers/&lt;tên&gt;/ có link tới device → kiểm tra giao diện (/dev, sysfs) → thử lỗi (quyền, giá trị sai) → rmmod, xem remove và dọn dẹp → insmod lại để chắc không rò tài nguyên.</p>', lv: 'trung bình' }
    ]
  }
});

/* ======================================================================= */
NEW.push({
  id: 'hw-cross', part: PART, title: 'Nâng cao: cross-compile và tự build kernel mới',
  sub: 'Build trên PC cho nhanh, tự chọn phiên bản và cấu hình kernel, rồi cài kernel đó lên image Debian của board.',
  html: `
<p>Làm bài này khi đã chạy xong đường A. Ý tưởng: build <b>cả kernel</b> trên PC rồi cài lên board, nên module cross-compile luôn khớp kernel đang chạy (không phải đi tìm source khớp đúng bản kernel của image).</p>
<h2>Bước 1: Công cụ trên PC (Ubuntu 22.04/24.04)</h2>
${sh(String.raw`sudo apt update
sudo apt install -y build-essential gcc-arm-linux-gnueabihf bc bison flex libssl-dev \
     libncurses-dev lzop u-boot-tools git device-tree-compiler rsync
arm-linux-gnueabihf-gcc --version          # toolchain của Ubuntu, không cần tải Linaro`)}
<h2>Bước 2: Lấy source kernel của BeagleBoard</h2>
${sh(String.raw`git ls-remote --heads https://github.com/beagleboard/linux.git | tail -n 20   # xem các nhánh hiện có
git clone --depth 1 -b <nhánh-mới-nhất> https://github.com/beagleboard/linux.git ~/bbb/linux
cd ~/bbb/linux
make kernelversion`)}
<p>Dùng tree của BeagleBoard (không phải mainline) vì nó có sẵn cấu hình <code>bb.org_defconfig</code> và các dtb mà U-Boot của image cần (<code>am335x-boneblack-uboot*.dtb</code>).</p>
<h2>Bước 3: Cấu hình và build</h2>
${sh(String.raw`export ARCH=arm CROSS_COMPILE=arm-linux-gnueabihf-
make bb.org_defconfig                      # nếu không có: scp debian@<board>:/boot/config-$(uname -r) .config && make olddefconfig
make menuconfig                            # (tùy chọn) General setup → Local version: -ldd
make -j"$(nproc)" zImage modules dtbs DTC_FLAGS=-@
KVER=$(make -s kernelrelease); echo $KVER
make INSTALL_MOD_PATH=$HOME/bbb/out modules_install`)}
<p>Build lần đầu mất 15–60 phút tùy máy. Nhờ <code>DTC_FLAGS=-@</code> các dtb có <code>__symbols__</code> để overlay dùng được.</p>
<h2>Bước 4: Cài lên board</h2>
${sh(String.raw`# trên PC
B=debian@192.168.7.2
DTS=arch/arm/boot/dts; [ -d $DTS/ti/omap ] && DTS=$DTS/ti/omap      # kernel ≥ 6.5 chuyển dts vào ti/omap/
ssh $B "mkdir -p ~/newk/dtbs"
scp arch/arm/boot/zImage $B:~/newk/vmlinuz-$KVER
scp $DTS/am335x-boneblack*.dtb $B:~/newk/dtbs/
rsync -a $HOME/bbb/out/lib/modules/$KVER $B:~/newk/

# trên board (thay <KVER> bằng giá trị đã in ở bước 3)
sudo cp ~/newk/vmlinuz-<KVER> /boot/
sudo mkdir -p /boot/dtbs/<KVER>
sudo cp ~/newk/dtbs/*.dtb /boot/dtbs/<KVER>/
sudo cp -r /boot/dtbs/$(uname -r)/overlays /boot/dtbs/<KVER>/ 2>/dev/null   # giữ các overlay đang dùng
sudo rsync -a ~/newk/<KVER> /lib/modules/
sudo depmod -a <KVER>
sudo update-initramfs -c -k <KVER>
sudo cp /boot/uEnv.txt /boot/uEnv.txt.bak
sudo sed -i 's/^uname_r=.*/uname_r=<KVER>/' /boot/uEnv.txt
sudo reboot
uname -r                                   # phải là <KVER>`, 'Cài kernel mới song song với kernel cũ')}
<p>U-Boot của image chọn kernel theo dòng <code>uname_r=</code> trong <code>/boot/uEnv.txt</code>: nạp <code>/boot/vmlinuz-&lt;uname_r&gt;</code>, dtb trong <code>/boot/dtbs/&lt;uname_r&gt;/</code>. Kernel cũ vẫn nằm nguyên, đổi lại <code>uname_r</code> là quay về.</p>
${warn('Không boot được kernel mới?', '<p>Xem log serial để biết dừng ở đâu. Khôi phục: cắm thẻ vào PC, sửa <code>boot/uEnv.txt</code> trên phân vùng root, đặt <code>uname_r=</code> về phiên bản cũ (hoặc chép <code>uEnv.txt.bak</code> đè lên).</p>')}
<h2>Bước 5: Cross-compile module của khóa học</h2>
${sh(String.raw`cd ~/ldd/custom_drivers/002pseudo_char_driver
make ARCH=arm CROSS_COMPILE=arm-linux-gnueabihf- -C ~/bbb/linux M=$PWD modules
# hoặc sửa KERN_DIR trong Makefile của repo thành ~/bbb/linux rồi chạy: make
scp pcd.ko debian@192.168.7.2:~/
# hoặc dùng mục copy-drv có sẵn trong Makefile: make copy-drv`)}
<p>Điểm mấu chốt: <code>-C</code> trỏ tới cây kernel đã build (biến <code>KDIR</code>, trong Makefile của repo là <code>KERN_DIR</code>) và phải đúng phiên bản với kernel đang chạy trên board.</p>
${check('cx', ['Cài gcc-arm-linux-gnueabihf và công cụ build trên PC', 'Clone source kernel BeagleBoard, có .config', 'Build zImage, modules, dtbs (với DTC_FLAGS=-@)', 'Cài kernel, dtb, module lên board; update-initramfs; đổi uname_r', 'Board boot với kernel mới (uname -r đúng)', 'Cross-compile pcd.ko trên PC, nạp được trên board'])}
`,
  after: bindCk,
  prac: {
    quiz: [
      { q: 'U-Boot của image BeagleBoard chọn kernel nào để boot?', a: ['File uImage trên phân vùng FAT', '/boot/vmlinuz-<uname_r> theo dòng uname_r= trong /boot/uEnv.txt', 'Kernel mới nhất trong /boot', 'Kernel trong eMMC'], ok: 1 },
      { q: 'Vì sao nên build cả kernel rồi cài lên board, thay vì chỉ cross-compile module theo source bất kỳ?', a: ['Cho nhanh', 'Để module chắc chắn khớp vermagic, cấu hình và Module.symvers của kernel đang chạy', 'Vì không có headers', 'Bắt buộc với GPL'], ok: 1 }
    ],
    cards: [
      { q: 'Muốn cross-compile module cho kernel đang chạy trên một thiết bị, cần những gì?', a: '<p>Source kernel đúng phiên bản (kể cả LOCALVERSION), đúng .config của thiết bị, đã chạy modules_prepare (tốt nhất là build đủ để có Module.symvers), cùng ARCH và toolchain phù hợp. Thiếu một trong số đó thì vermagic hoặc CRC ký hiệu có thể không khớp và insmod báo lỗi.</p>', lv: 'nâng cao' }
    ]
  }
});

/* chèn Phần 8 trước trang Ôn tập */
const L = window.LESSONS;
const at = L.findIndex(x => x.id === 'on-tap');
L.splice(at < 0 ? L.length : at, 0, ...NEW);
})();
