/* Phần 1: Giới thiệu, nền tảng, chuẩn bị board, kernel module, printk */
(function () {
const { code, sh, run, note, warn, board, pc, defs, steps, flow, table, W, toc } = H;
const L = window.LESSONS;

/* ======================================================================= */
L.push({
  id: 'start', part: 'Bắt đầu', title: 'Giới thiệu khóa học', num: false, hero: true,
  html: () => `
<div class="hero">
  <p class="kicker">Khóa học tương tác · tiếng Việt · BeagleBone Black · Debian 12, kernel 6.x</p>
  <h1>Lộ trình Embedded Linux và device driver với BeagleBone Black</h1>
  <p>Một lộ trình duy nhất, từ "board này có gì" tới tự viết driver và tự dựng cả hệ thống Linux cho board. Mỗi khái niệm được giải thích từ con số 0, có code thật, và một BeagleBone Black ảo ngay bên cạnh để bạn nạp module, đọc dmesg, ghi vào /dev, chỉnh device tree, bật LED, điều khiển GPIO và hiển thị chữ lên LCD 16x2.</p>
</div>

<h2>Cách học hiệu quả nhất</h2>
${steps([
  '<b>Đọc phần giải thích</b> của mỗi bài. Từ khó luôn được định nghĩa ngay tại chỗ, kèm ví dụ đời thường.',
  '<b>Bấm các nút ▸ lệnh</b> để chạy trên BeagleBone ảo (bên phải, hoặc nút "Board ảo" trên điện thoại). Sau đó tự gõ lại bằng tay: gõ tay mới nhớ lâu.',
  '<b>Làm phần Luyện tập</b> cuối bài: nhiệm vụ trên board ảo (tự chấm), trắc nghiệm, điền code, sắp xếp, tìm bug và câu hỏi phỏng vấn.',
  '<b>Khi có board thật</b>, làm theo các hộp màu đen "Trên board thật". Lệnh và log trên board ảo được viết giống board thật để bạn chuyển sang dễ dàng.'
])}

<h2>Lộ trình 9 chặng</h2>
<p>Học theo thứ tự từ trên xuống: chặng sau dùng kiến thức của chặng trước. Mỗi chặng ghi rõ có cần board thật không; chưa có board, cứ làm phần board ảo rồi đi tiếp, khi có board quay lại các bài "cần board". Bài tập code nằm ngay sau bài lý thuyết của nó.</p>
${window.startChapters()}

<h2>Thử ngay: 30 giây đầu tiên với board ảo</h2>
<p>Bấm lần lượt các nút. Bạn đang đứng trong thư mục <code>~/drivers</code> chứa các driver đã build sẵn của khóa học.</p>
${run('ls', 'uname -r', 'sudo insmod main.ko', 'dmesg | tail -n 2', 'sudo rmmod main', 'dmesg | tail -n 1')}
<p>Bạn vừa nạp một <b>kernel module</b> vào kernel đang chạy, xem nó in "Hello world" vào log kernel, rồi gỡ nó ra. Bài <a href="#lkm">Kernel module đầu tiên</a> sẽ giải thích từng dòng.</p>

<h2>Board ảo mô phỏng gì, không mô phỏng gì?</h2>
<div class="grid2">
  <div><h4>Có mô phỏng</h4><p>insmod / rmmod / lsmod / modinfo, printk và dmesg, số major/minor, /dev do udev tạo, open/read/write/lseek đi qua VFS vào đúng hàm của driver, class và sysfs, platform bus và probe, device tree + overlay, GPIO và LCD HD44780 (giao thức 4 bit thật).</p></div>
  <div><h4>Không mô phỏng</h4><p>Biên dịch C (module đã được build sẵn, hành vi bám sát code trong repo), ngắt (interrupt), DMA, crash kernel thật. Khi cần những thứ đó, hãy dùng board thật hoặc PC Linux như hướng dẫn trong từng bài.</p></div>
</div>

${note('Nguồn code và giấy phép', `<p>Code driver lấy từ repo <a href="https://github.com/niekiran/linux-device-driver-1" target="_blank" rel="noopener">linux-device-driver-1</a>, code ứng dụng và ghi chú Embedded Linux lấy từ repo <a href="https://github.com/niekiran/EmbeddedLinuxBBB" target="_blank" rel="noopener">EmbeddedLinuxBBB</a> (GPLv3). Một phần nội dung phái sinh từ tài liệu của BHARATI SOFTWARE theo giấy phép <a href="https://creativecommons.org/licenses/by-sa/4.0" target="_blank" rel="noopener">CC BY-SA 4.0</a>; trang này cũng chia sẻ theo CC BY-SA 4.0.</p>`)}
`
});

/* ======================================================================= */
L.push({
  id: 'basics', part: 'Phần 1 · Nền tảng', title: 'Kernel, user space và driver',
  sub: 'Trước khi viết driver, cần hiểu driver đứng ở đâu trong hệ thống và ứng dụng nói chuyện với phần cứng như thế nào.',
  html: `
${toc([['b-mode', 'User/kernel space'], ['b-drv', 'Driver là gì'], ['b-kind', '3 loại driver'], ['b-file', 'File thiết bị']])}
<h2 id="b-mode">User space và kernel space</h2>
<p>CPU ARM trong BeagleBone (và gần như mọi CPU hiện đại) có ít nhất <b>hai chế độ chạy</b>:</p>
${defs([
  ['Chế độ hạn chế (user mode) → user space', 'Nơi các chương trình bình thường chạy: bash, cat, trình duyệt, ứng dụng của bạn. Chúng <b>không được</b> đụng trực tiếp vào phần cứng hay bộ nhớ của chương trình khác. Lỗi ở đây chỉ làm chết chương trình đó.'],
  ['Chế độ đặc quyền (privileged mode) → kernel space', 'Nơi Linux kernel, các subsystem và <b>kernel module</b> (driver) chạy. Được làm mọi thứ: đọc ghi thanh ghi phần cứng, quản lý bộ nhớ. Lỗi ở đây có thể làm treo cả hệ thống (kernel panic / oops).']
])}
<p>Ví dụ đời thường: user space là <b>khách trong nhà hàng</b>, kernel là <b>nhà bếp</b>. Khách không vào bếp tự nấu; khách gọi món (system call) qua người phục vụ (thư viện C) và bếp làm giúp. Driver là <b>đầu bếp chuyên một loại món</b>: biết chính xác cách dùng từng thiết bị.</p>
${W('syscall')}

<h2 id="b-drv">Device driver là gì?</h2>
<p>Định nghĩa ngắn gọn: <i>device driver là đoạn code cấu hình và quản lý một thiết bị.</i> Cụ thể driver biết:</p>
<ul>
<li>cách <b>cấu hình</b> thiết bị (ghi thanh ghi nào, giá trị nào),</li>
<li>cách <b>gửi dữ liệu</b> tới thiết bị và <b>xử lý yêu cầu</b> từ thiết bị (ví dụ ngắt),</li>
<li>và khi được nạp vào kernel, nó <b>mở ra giao diện cho user space</b> (thường là một file trong /dev hoặc /sys) để ứng dụng dùng thiết bị.</li>
</ul>
<p>Không có driver, hệ điều hành và ứng dụng không biết làm gì với thiết bị.</p>
${flow(['<b>Ứng dụng</b>App1, App2, cp, echo…', '<b>File thiết bị</b>/dev/xyz', '<b>Driver XYZ</b>kernel space', '<b>Phần cứng XYZ</b>'])}

<h2 id="b-kind">Ba loại driver</h2>
${table(['Loại', 'Cách truy cập dữ liệu', 'Ví dụ thiết bị'], [
  ['<b>Character driver</b>', 'Tuần tự, từng byte như một dòng ký tự. Ít khi có bộ đệm phức tạp: ghi 1 byte là byte đó đi thẳng tới thiết bị.', 'RTC, bàn phím, cảm biến, cổng serial, GPIO, LCD'],
  ['<b>Block driver</b>', 'Theo khối (block, vd 512 byte). Có bộ đệm, cache đĩa, ghi trễ… nên phức tạp hơn.', 'Ổ cứng, thẻ SD/MMC, NAND flash, EEPROM lớn'],
  ['<b>Network driver</b>', 'Theo gói tin, qua network stack, không có file trong /dev.', 'Ethernet, Wi-Fi, Bluetooth']
])}
<p>Khóa học này tập trung vào <b>character driver</b>: dễ nhất để bắt đầu, và là loại bạn viết nhiều nhất cho thiết bị nhúng.</p>

<h2 id="b-file">"Trong Linux, mọi thứ là file"</h2>
<p>Thiết bị được truy cập như một file. <b>File thiết bị</b> (device file / device node) là một file đặc biệt nằm trong <code>/dev</code>, được tạo lúc boot hoặc khi thiết bị/driver xuất hiện. Ứng dụng <code>open()</code>, <code>read()</code>, <code>write()</code> file này, và kernel chuyển các lời gọi đó tới driver.</p>
${run('ls -l /dev/ttyS0 /dev/mmcblk0 /dev/null')}
<p>Ký tự đầu tiên trong <code>ls -l</code>: <code>c</code> = character device, <code>b</code> = block device. Hai số ở chỗ kích thước (vd <code>4, 64</code>) là số <b>major, minor</b> — bài <a href="#chardev">Số thiết bị, cdev và file thiết bị</a> sẽ nói kỹ.</p>
${board(`<p>Trên BBB thật, chạy <code>ls -l /dev | head -30</code> để thấy hàng trăm file thiết bị. Thử <code>cat /proc/devices</code> để xem driver nào đang giữ số major nào.</p>`)}
`,
  prac: {
    missions: [
      { t: 'Liệt kê thư mục <code>/dev</code> của board ảo.', ck: S => S.hist.some(h => /^ls\b.*\/dev\/?$/.test(h.trim()) || /^ls\b.*\/dev\/?\s/.test(h)) },
      { t: 'Xem danh sách số major đang được dùng bằng <code>cat /proc/devices</code>.', ck: S => S.hist.some(h => /cat\s+\/proc\/devices/.test(h)) }
    ],
    quiz: [
      { q: 'Kernel module (driver) chạy ở đâu?', a: ['User space, chế độ hạn chế', 'Kernel space, chế độ đặc quyền', 'Trong thư viện C (glibc)', 'Trong firmware của thiết bị'], ok: 1, why: 'Driver là một phần của kernel khi được nạp, nên chạy ở chế độ đặc quyền và có toàn quyền với phần cứng.' },
      { q: 'Thẻ nhớ SD được quản lý bởi loại driver nào?', a: ['Character', 'Block', 'Network', 'Platform'], ok: 1, why: 'Thiết bị lưu trữ đọc ghi theo khối, có cache → block driver. ("Platform" là cách thiết bị được phát hiện, không phải loại giao diện dữ liệu.)' },
      { q: 'Ứng dụng muốn đọc dữ liệu từ thiết bị qua driver. Cách chuẩn là gì?', a: ['Gọi trực tiếp hàm pcd_read() của driver', 'open() file thiết bị trong /dev rồi read()', 'Ghi vào thanh ghi phần cứng bằng con trỏ', 'Dùng printk()'], ok: 1, why: 'User space không gọi thẳng hàm trong kernel. Nó dùng system call trên file thiết bị; VFS chuyển lời gọi tới hàm read của driver.' },
      { q: 'Trong ls -l, file bắt đầu bằng ký tự "c" là gì?', a: ['File cấu hình', 'Character device', 'File nén', 'Thư mục'], ok: 1 }
    ],
    cards: [
      { q: 'User space và kernel space khác nhau thế nào? Vì sao phải tách?', a: '<p>Là hai chế độ chạy của CPU. User space bị hạn chế (không truy cập phần cứng trực tiếp, mỗi tiến trình có không gian địa chỉ riêng); kernel space có toàn quyền. Tách ra để <b>bảo vệ</b>: một ứng dụng lỗi không làm sập hệ thống hay đọc trộm dữ liệu tiến trình khác. Muốn nhờ kernel làm việc, ứng dụng phải đi qua <b>system call</b>.</p>' },
      { q: 'Kể 3 loại driver trong Linux và ví dụ.', a: '<p>Character (serial, RTC, cảm biến, GPIO), block (SD/MMC, ổ cứng, NAND), network (Ethernet, Wi-Fi). Char/block có file trong /dev; network thì truy cập qua socket.</p>' },
      { q: 'System call là gì? Kể vài system call dùng với driver.', a: '<p>Là "cửa" có kiểm soát để user space yêu cầu kernel làm việc: CPU chuyển sang chế độ đặc quyền, chạy hàm xử lý trong kernel rồi trả về. Với char driver: <code>open, read, write, lseek, close, ioctl, mmap, poll</code>.</p>' },
      { q: 'Vì sao lỗi trong driver nguy hiểm hơn lỗi trong ứng dụng?', a: '<p>Driver chạy trong kernel space, chia sẻ không gian địa chỉ với toàn bộ kernel và không có cơ chế bảo vệ như tiến trình. Trỏ sai con trỏ có thể gây <b>kernel oops/panic</b>, hỏng dữ liệu kernel, treo cả máy.</p>', lv: 'trung bình' }
    ]
  }
});

/* ======================================================================= */
L.push({
  id: 'setup', part: 'Phần 1 · Nền tảng', title: 'Chuẩn bị: máy tính, board và cách nối dây',
  sub: 'Board có những gì, bấm nút nào khi nào, nối cáp ra sao, cần tải phần mềm gì. Chưa có board vẫn nên đọc để hình dung; các bài sau dùng board ảo.',
  html: () => `
${toc([['s-ht', 'Host & target'], ['s-board', 'Board nhìn từ trên'], ['s-btn', 'Ba nút bấm'], ['s-conn', 'Nối dây'], ['s-serial', 'Cáp serial J1'], ['s-boot', 'Thứ tự boot'], ['s-dl', 'Link tải'], ['s-noboard', 'Chưa có board']])}
<h2 id="s-ht">Host và target</h2>
${defs([
  ['Host', 'Máy tính của bạn (Windows, macOS hoặc Linux). Dùng để soạn code, ghi thẻ nhớ, mở terminal serial và ssh vào board. Muốn build module trên PC thì cần Linux: Ubuntu 22.04/24.04 chạy thật hoặc trong máy ảo.'],
  ['Target', 'Thiết bị chạy code: <b>BeagleBone Black</b> (BBB), SoC TI <b>AM3358</b> (ARM Cortex-A8, ARMv7, 1 GHz), RAM DDR3 512 MB, eMMC 4 GB, chạy Debian của BeagleBoard.'],
  ['Build trên board (native)', 'Cài <code>build-essential</code> và <code>linux-headers-$(uname -r)</code> ngay trên BBB rồi <code>make</code>. Cách dễ nhất, khóa học dùng cách này cho board thật.'],
  ['Cross-compile', 'Biên dịch trên PC x86 ra mã ARM bằng <code>arm-linux-gnueabihf-gcc</code> (cài bằng <code>sudo apt install gcc-arm-linux-gnueabihf</code>). Nhanh hơn, cần khi tự build kernel, U-Boot, BusyBox (chặng cuối của lộ trình).']
])}

<h2 id="s-board">Board nhìn từ trên xuống</h2>
${H.figure(FIGS.boardMap(), 'Sơ đồ BeagleBone Black (Rev C) nhìn từ mặt trên, cổng Ethernet bên trái. Linh kiện vẽ nét đứt nằm ở <b>mặt dưới</b> board. Đây là hình vẽ minh họa, vị trí chỉ tương đối: hãy đối chiếu chữ in trên board (S1, S2, S3, J1, P8, P9) và ảnh thật ở <a href="https://docs.beagleboard.org/boards/beaglebone/black/" target="_blank" rel="noopener">docs.beagleboard.org</a>.')}
${table(['Bộ phận', 'Ở đâu', 'Dùng để'], [
  ['Cổng mini USB (P4)', 'Mặt dưới, ngay dưới hàng 4 LED', 'Cấp nguồn 5V từ PC và tạo mạng USB: board <code>192.168.7.2</code>, PC <code>192.168.7.1</code>'],
  ['Giắc nguồn DC 5V', 'Cạnh cổng Ethernet', 'Nguồn 5V 2A, đầu 5.5/2.1 mm, tâm dương. Tùy chọn, ổn định hơn khi gắn thêm LCD'],
  ['Cổng Ethernet', 'Cạnh ngắn của board', 'Dây mạng tới router: cách dễ nhất để board có Internet'],
  ['USR0 – USR3', 'Gần cổng Ethernet', '4 LED người dùng. Mặc định: USR0 nhịp tim, USR1 đọc thẻ SD, USR2 CPU, USR3 đọc eMMC'],
  ['Khe µSD', 'Mặt dưới, đầu đối diện Ethernet', 'Thẻ nhớ chứa hệ điều hành để boot (khi giữ S2)'],
  ['USB host (Type A)', 'Đầu đối diện Ethernet', 'Cắm USB, bàn phím…'],
  ['Header P8, P9', 'Hai cạnh dài, mỗi hàng 46 chân', 'GPIO, I2C, SPI, UART, nguồn 3.3V/5V, GND. Chân 1, 2 ở đầu gần Ethernet'],
  ['J1 (6 chân)', 'Cạnh header P9', 'Cổng serial debug (UART0): xem log boot, đăng nhập khi mạng hỏng'],
  ['Micro HDMI', 'Mặt dưới', 'Màn hình. Khóa học không cần']
])}

<h2 id="s-btn">Ba nút bấm: bấm thế nào</h2>
${H.figure(FIGS.board({ hl: ['s1', 's2', 's3'] }), 'S1 và S3 nằm gần cổng Ethernet, S2 nằm ở đầu bên kia, gần khe thẻ nhớ. Mỗi nút là một nút nhấn nhỏ màu trắng, có chữ in bên cạnh.')}
${table(['Nút', 'Cách bấm', 'Kết quả'], [
  ['<b>S1 RESET</b>', 'Nhấn nhanh một lần', 'Khởi động lại ngay, không tắt hệ điều hành đúng cách (như rút điện cắm lại). Không đổi thứ tự boot.'],
  ['<b>S2 BOOT</b> (USER/BOOT)', '<b>Giữ trước</b> khi cấp nguồn, cắm nguồn, giữ tiếp 3–5 giây rồi nhả', 'Board boot từ thẻ µSD thay vì eMMC. Chỉ có tác dụng lúc cấp nguồn; bấm lúc đang chạy không làm gì.'],
  ['<b>S3 POWER</b>', 'Nhấn ngắn (khoảng 1 giây) khi board đang chạy', 'Trên image Debian hiện tại: hệ điều hành nhận phím nguồn và tắt máy đúng cách. Đợi các LED tắt hẳn.'],
  ['', 'Giữ khoảng 8–10 giây', 'Tắt cứng (chip quản lý nguồn cắt điện). Chỉ dùng khi board treo.'],
  ['', 'Nhấn ngắn khi board đã tắt nhưng vẫn cắm nguồn', 'Bật lại board, khỏi phải rút cắm cáp.']
])}
${note('Cách an toàn nhất', '<p>Tắt bằng lệnh <code>sudo shutdown -h now</code>, đợi LED xanh PWR và 4 LED USR tắt rồi mới rút cáp. Rút nguồn hoặc bấm S1 khi hệ thống đang ghi thẻ nhớ có thể làm hỏng file system. Hành vi của S3 phụ thuộc phiên bản image, nếu nhấn ngắn không tắt thì cứ dùng lệnh shutdown.</p>')}

<h2 id="s-conn">Nối dây: ba sợi cáp</h2>
${H.figure(FIGS.connect(), 'Sơ đồ nối dây. Chỉ cáp ① là bắt buộc. Cáp ② (serial) rất nên có để xem log khởi động và cứu board khi mạng hỏng. Cáp ③ giúp board có Internet để cài gói.')}
${steps([
  '<b>Cáp USB A ↔ mini-B</b> (thường đi kèm board): đầu to cắm vào PC, đầu nhỏ cắm vào cổng mini USB ở mặt dưới board. Đèn PWR xanh sáng, khoảng 30–60 giây sau USR0 nháy kiểu nhịp tim là hệ điều hành đã chạy.',
  '<b>Cáp USB–TTL 3.3V</b> vào header J1 (xem hình dưới). Cắm đầu USB vào PC trước, board chưa cần bật.',
  '<b>Dây mạng</b> (tùy chọn) từ cổng Ethernet tới router nhà bạn.',
  'Trên PC: mở terminal serial (115200 baud) hoặc <code>ssh debian@192.168.7.2</code>. Tài khoản mặc định ghi trên trang tải image, thường là <code>debian</code> / <code>temppwd</code>.'
])}

<h2 id="s-serial">Cáp serial vào J1</h2>
${H.figure(FIGS.j1(), 'J1 có 6 chân xếp một hàng. Chân 1 có chấm trắng in bên cạnh. Cáp FTDI TTL-232R-3V3 có đầu cắm 6 lỗ: cắm sao cho dây đen nằm ở phía chấm trắng là đúng ngay.')}
${table(['Dây của cáp USB–TTL', 'Chân J1 trên BBB', 'Ý nghĩa'], [
  ['GND (đen)', 'Chân 1', 'Mass chung, bắt buộc phải nối'],
  ['TXD của cáp (cam ở cáp FTDI; nhiều cáp rời dùng màu xanh lá)', 'Chân 4', 'Board nhận (RX)'],
  ['RXD của cáp (vàng ở cáp FTDI; nhiều cáp rời dùng màu trắng)', 'Chân 5', 'Board gửi (TX)'],
  ['VCC (đỏ)', '<b>Không nối</b>', 'Board đã có nguồn riêng']
])}
${warn('Chỉ dùng cáp mức 3.3V', '<p>Chân UART của AM335x chỉ chịu 3.3V. Cáp 5V có thể làm hỏng board. Cáp CP2102, CH340, PL2303 rời thường có công tắc hoặc jumper chọn 3.3V/5V: chọn 3.3V. Màu dây của các loại cáp rời khác nhau, hãy đọc chữ in trên cáp (TXD/RXD/GND).</p>')}
${note('TX nối RX', '<p>Bên này "nói" (TX) thì bên kia phải "nghe" (RX). Nối TX với TX là lỗi phổ biến nhất khi terminal không hiện gì. Nếu chỉ thấy ký tự lạ, kiểm tra lại tốc độ 115200.</p>')}
${sh(String.raw`# Linux: cổng thường là /dev/ttyUSB0
sudo usermod -aG dialout $USER      # một lần, rồi đăng xuất và đăng nhập lại
sudo apt install picocom
picocom -b 115200 /dev/ttyUSB0      # thoát: Ctrl+A rồi Ctrl+X

# macOS: cổng có dạng /dev/tty.usbserial-XXXX
ls /dev/tty.usb*
screen /dev/tty.usbserial-XXXX 115200   # thoát: Ctrl+A rồi K, rồi Y

# Windows: Device Manager → Ports (COM & LPT) xem số COM (vd COM5)
# PuTTY → Connection type: Serial, Serial line: COM5, Speed: 115200 → Open`, 'Mở terminal serial trên PC')}

<h2 id="s-boot">Thứ tự boot và nút S2</h2>
<p>Khi cấp nguồn, ROM trong chip đọc các chân SYSBOOT để quyết định tìm bootloader ở đâu. Nút S2 kéo một chân SYSBOOT xuống thấp nên đổi thứ tự:</p>
<div class="grid2">
  <div><h4>Không giữ S2</h4><p>1. MMC1 (eMMC) → 2. MMC0 (thẻ µSD) → 3. UART0 → 4. USB0</p></div>
  <div><h4>Giữ S2 khi cấp nguồn</h4><p>1. SPI0 → 2. <b>MMC0 (thẻ µSD)</b> → 3. USB0 → 4. UART0</p></div>
</div>
${H.figure(FIGS.bootS2(), 'Ba bước boot từ thẻ µSD. Nếu eMMC còn hệ điều hành, phải làm lại các bước này mỗi lần cấp nguồn (reset bằng S1 hay lệnh reboot thì không cần).')}
<p>Chuỗi khởi động: ROM → <b>MLO</b> (SPL, khởi tạo RAM DDR) → <b>U-Boot</b> → nạp kernel và device tree (<code>.dtb</code>) vào RAM → kernel mount root filesystem → <code>systemd</code>. Bài <a href="#el-boot">Quá trình khởi động của AM335x</a> đi sâu từng bước.</p>

<h2 id="s-dl">Link tải phần mềm và tài liệu</h2>
${table(['Cần gì', 'Tải ở đâu', 'Ghi chú'], [
  ['Image Debian cho BBB', '<a href="https://www.beagleboard.org/distros" target="_blank" rel="noopener">beagleboard.org/distros</a>', 'Lọc theo BeagleBone Black, chọn bản Debian mới nhất cho AM335x, loại IoT (không có <i>flasher</i> trong tên). Các bước: <a href="#hw-flash">Cài Debian mới nhất</a>'],
  ['Ghi image vào thẻ', '<a href="https://etcher.balena.io/" target="_blank" rel="noopener">balenaEtcher</a>', 'Windows, macOS, Linux. Chọn file .img.xz, chọn thẻ, Flash. Linux có thể dùng <code>dd</code>'],
  ['Terminal serial (Windows)', '<a href="https://www.chiark.greenend.org.uk/~sgtatham/putty/latest.html" target="_blank" rel="noopener">PuTTY</a>', 'Linux dùng <code>picocom</code> hoặc <code>minicom</code> (apt), macOS dùng <code>screen</code> có sẵn'],
  ['Driver cáp USB–TTL (Windows/macOS)', '<a href="https://ftdichip.com/drivers/vcp-drivers/" target="_blank" rel="noopener">FTDI</a> · <a href="https://www.silabs.com/developer-tools/usb-to-uart-bridge-vcp-drivers" target="_blank" rel="noopener">CP210x</a> · <a href="https://www.wch-ic.com/downloads/CH341SER_EXE.html" target="_blank" rel="noopener">CH340</a>', 'Chọn theo chip trên cáp (in trên vỏ hoặc xem Device Manager). Linux có sẵn driver'],
  ['Máy ảo cho PC', '<a href="https://www.virtualbox.org/wiki/Downloads" target="_blank" rel="noopener">VirtualBox</a> · <a href="https://mac.getutm.app/" target="_blank" rel="noopener">UTM</a> (Mac chip Apple)', 'Để chạy Ubuntu, build và thử module mà không sợ treo máy thật'],
  ['Ubuntu cho PC hoặc máy ảo', '<a href="https://ubuntu.com/download/desktop" target="_blank" rel="noopener">ubuntu.com/download/desktop</a>', 'Bản LTS 24.04 (hoặc 22.04)'],
  ['Trình soạn code', '<a href="https://code.visualstudio.com/" target="_blank" rel="noopener">VS Code</a>', 'Thêm extension "Remote - SSH" để mở thư mục trên BBB và sửa trực tiếp'],
  ['Git (Windows)', '<a href="https://git-scm.com/downloads" target="_blank" rel="noopener">git-scm.com</a>', 'Linux: <code>sudo apt install git</code>'],
  ['Code của khóa học', '<a href="https://github.com/niekiran/linux-device-driver-1" target="_blank" rel="noopener">linux-device-driver-1</a> · <a href="https://github.com/niekiran/EmbeddedLinuxBBB" target="_blank" rel="noopener">EmbeddedLinuxBBB</a>', 'Đã có sẵn trong thư mục <code>third_party/</code> của repo khóa học, không cần clone riêng. Xem trực tiếp ở trang <a href="#source">Source code</a>'],
  ['Tài liệu BBB (sơ đồ, pinout, schematic)', '<a href="https://docs.beagleboard.org/boards/beaglebone/black/" target="_blank" rel="noopener">docs.beagleboard.org</a>', 'Ảnh thật của board, bảng chân P8/P9'],
  ['Tài liệu chip AM335x', '<a href="https://www.ti.com/product/AM3358#tech-docs" target="_blank" rel="noopener">ti.com/product/AM3358</a>', 'Datasheet và Technical Reference Manual (TRM). Repo EmbeddedLinuxBBB có sẵn bản PDF'],
  ['Tra cứu code kernel', '<a href="https://elixir.bootlin.com/linux/latest/source" target="_blank" rel="noopener">elixir.bootlin.com</a> · <a href="https://docs.kernel.org/driver-api/" target="_blank" rel="noopener">docs.kernel.org</a>', 'Tìm định nghĩa hàm, struct theo từng phiên bản kernel']
])}
<p>Tất cả link được gom thêm ở trang <a href="#links">Link tải và tài liệu</a>.</p>

<h2 id="s-noboard">Chưa có board thì làm gì?</h2>
${pc(`<p>Các bài kernel module và character driver (hello world, char driver, nhiều thiết bị) và platform driver tự đăng ký device <b>chạy được trên PC</b>, vì không đụng tới phần cứng BBB. Cách ít thao tác nhất là lab đi kèm repo: chạy <code>./start.sh</code> (Windows: <code>start.bat</code>, cần Docker), các bài tập có nút <b>Build và chạy thật</b> build module rồi nạp vào một máy ảo Linux. Chi tiết ở <a href="#bt-intro">trang mở đầu bài tập</a>.</p><p>Muốn tự làm trên PC Linux:</p>${sh(String.raw`sudo apt update
sudo apt install -y build-essential linux-headers-$(uname -r) git
git clone https://github.com/WuTech256/Embedded_Learning.git
cd Embedded_Learning/BeagleBone_Linux_Course/third_party/linux-device-driver-1/custom_drivers/001hello_world
make host                 # build theo kernel đang chạy trên PC
sudo insmod main.ko
sudo dmesg | tail -n 2
sudo rmmod main`)}<p>Nên làm trong <b>máy ảo</b>: lỗi trong module có thể treo cả máy. Với device tree, GPIO và LCD bạn cần board thật, hoặc dùng board ảo bên phải. Cách tạo thư mục và soạn file: bài tiếp theo.</p>`)}
`,
  prac: {
    missions: [
      { t: 'Xem phiên bản kernel đang chạy trên board ảo (<code>uname -r</code>).', ck: S => S.hist.some(h => /uname\s+-(r|a)/.test(h)) },
      { t: 'Xem thông tin CPU: <code>cat /proc/cpuinfo</code>.', ck: S => S.hist.some(h => /cpuinfo/.test(h)) },
      { t: 'Xem địa chỉ IP của cổng mạng qua USB (<code>ip addr</code> hoặc <code>ifconfig</code>).', ck: S => S.hist.some(h => /^(ip\s|ifconfig)/.test(h.trim())) }
    ],
    quiz: [
      { q: 'Nối cáp USB–TTL với BBB, dây RXD của cáp nối vào đâu?', a: ['Chân 4 của J1 (board nhận)', 'Chân 5 của J1 (board gửi)', 'Chân 1 (GND)', 'Chân 3'], ok: 1, why: 'Bắt chéo: RX của cáp nghe TX của board, mà TX của board là chân 5.' },
      { q: 'Muốn BBB boot từ thẻ µSD khi trong eMMC đã có hệ điều hành, bạn làm gì?', a: ['Nhấn S1 RESET', 'Giữ S2 rồi cấp nguồn, nhả sau 3–5 giây', 'Nhấn S3 POWER hai lần', 'Gõ sudo reboot'], ok: 1, why: 'S2 chỉ được đọc lúc cấp nguồn; nó đổi SYSBOOT để thẻ µSD (MMC0) đứng trước.' },
      { q: 'Board treo cứng, ssh và serial đều không phản hồi. Cách tắt nào hợp lý?', a: ['Giữ S3 khoảng 8–10 giây', 'Nhấn S2', 'Rút thẻ nhớ', 'Gõ shutdown trên PC'], ok: 0 },
      { q: 'Dây đỏ (VCC) của cáp USB–TTL nối vào đâu?', a: ['Chân 1 J1', 'Chân 3 J1', 'Để trống', 'P9.3'], ok: 2, why: 'Board đã có nguồn riêng. Nối VCC có thể cấp ngược nguồn vào board.' },
      { q: 'Board nhận địa chỉ IP nào qua cáp mini USB?', a: ['192.168.1.1', '192.168.7.2', '10.0.0.2', '127.0.0.1'], ok: 1 }
    ],
    order: [
      { title: 'Sắp xếp chuỗi khởi động của BBB', items: ['ROM code trong AM335x đọc SYSBOOT', 'MLO (SPL) khởi tạo DDR', 'U-Boot', 'Nạp kernel và device tree vào RAM', 'Linux kernel chạy', 'Mount root filesystem, chạy systemd'] }
    ],
    cards: [
      { q: 'Build trên board và cross-compile khác nhau thế nào? Khi nào dùng cái nào?', a: '<p>Build trên board: cài headers của đúng kernel đang chạy rồi make, chậm hơn nhưng gần như không thể sai phiên bản. Cross-compile: build trên PC x86 ra mã ARM, nhanh, cần khi tự build kernel/U-Boot/rootfs hoặc board quá yếu. Học viết driver thì build trên board là đủ.</p>' },
      { q: 'Bootloader làm gì? Kể các giai đoạn boot của BBB.', a: '<p>Khởi tạo phần cứng tối thiểu (clock, DDR), nạp kernel và device tree vào RAM, truyền tham số (bootargs) rồi nhảy vào kernel. BBB: ROM → MLO/SPL (khởi tạo DDR) → U-Boot → kernel → init.</p>', lv: 'trung bình' },
      { q: 'Vì sao nên có cáp serial dù đã ssh được?', a: '<p>Serial là console của kernel: thấy log U-Boot và log boot, đăng nhập được khi mạng hỏng, khi sửa sai uEnv.txt hay khi kernel treo. Cũng là cách duy nhất để dừng ở dấu nhắc U-Boot.</p>' }
    ]
  }
});

/* ======================================================================= */
L.push({
  id: 'files', part: 'Phần 1 · Nền tảng', title: 'Tạo file, thư mục và soạn code',
  sub: 'Các lệnh để tạo thư mục, viết file .c và Makefile trên máy thật (PC Linux hoặc BBB qua ssh) và trên board ảo của trang này.',
  html: () => `
${toc([['fi-dir', 'Thư mục'], ['fi-nano', 'nano'], ['fi-hd', 'cat <<EOF'], ['fi-mk', 'Makefile và TAB'], ['fi-vs', 'VS Code'], ['fi-copy', 'Chép PC ↔ BBB'], ['fi-sim', 'Trên board ảo'], ['fi-err', 'Lỗi hay gặp']])}
<p>Mọi bài trong khóa đều cần cùng một việc: tạo thư mục, viết file <code>.c</code>, viết <code>Makefile</code>, rồi <code>make</code>. Bài này chỉ cách làm cho cả hai nơi. Các lệnh trong khung "Trên máy thật" chạy trên Ubuntu (PC hoặc máy ảo) và trên BBB qua ssh/serial đều giống nhau.</p>

<h2 id="fi-dir">1. Tạo thư mục làm việc</h2>
${sh(String.raw`mkdir -p ~/ldd/hello      # -p: tạo luôn thư mục cha nếu chưa có, đã có thì không báo lỗi
cd ~/ldd/hello            # chuyển vào thư mục
pwd                       # in thư mục hiện tại: /home/<bạn>/ldd/hello
ls -la                    # liệt kê kể cả file ẩn
touch notes.txt           # tạo file rỗng
cp notes.txt notes.bak    # chép
mv notes.bak old.txt      # đổi tên hoặc di chuyển
rm old.txt                # xóa file (không có thùng rác!)
rm -r ~/ldd/tmp           # xóa cả thư mục, cẩn thận`, 'Trên máy thật')}
<p>Gợi ý tổ chức: <code>~/ldd/</code> chứa code của bạn (mỗi bài một thư mục), <code>~/src/</code> chứa repo khóa học (<code>git clone https://github.com/WuTech256/Embedded_Learning.git</code>, code gốc nằm trong <code>third_party/</code>).</p>

<h2 id="fi-nano">2. Soạn file bằng nano</h2>
<p><code>nano</code> là trình soạn thảo trong terminal dễ dùng nhất, có sẵn trên Ubuntu và image Debian của BBB. Gõ <code>nano hello.c</code>: file chưa có thì nano tạo mới khi bạn lưu.</p>
${table(['Phím', 'Tác dụng'], [
  ['<kbd>Ctrl</kbd>+<kbd>O</kbd> rồi <kbd>Enter</kbd>', 'Lưu file (Write Out)'],
  ['<kbd>Ctrl</kbd>+<kbd>X</kbd>', 'Thoát. Nếu chưa lưu, nano hỏi: <kbd>Y</kbd> lưu, <kbd>N</kbd> bỏ thay đổi'],
  ['<kbd>Ctrl</kbd>+<kbd>W</kbd>', 'Tìm chữ'],
  ['<kbd>Ctrl</kbd>+<kbd>K</kbd> / <kbd>Ctrl</kbd>+<kbd>U</kbd>', 'Cắt cả dòng / dán'],
  ['<kbd>Alt</kbd>+<kbd>U</kbd>', 'Hoàn tác (undo)'],
  ['<kbd>Ctrl</kbd>+<kbd>_</kbd>', 'Nhảy tới số dòng (khi compiler báo lỗi ở dòng 42)'],
  ['<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd>', 'Dán từ clipboard trong terminal Ubuntu (Windows Terminal/PuTTY: chuột phải)']
])}
${sh(String.raw`sudo apt install nano        # nếu máy chưa có
nano -l hello.c              # -l: hiện số dòng
sudo nano /boot/uEnv.txt     # file của hệ thống cần sudo`, 'Trên máy thật')}

<h2 id="fi-hd">3. Tạo file bằng một lệnh: cat &lt;&lt;'EOF'</h2>
<p>Cách nhanh để dán cả một file từ trang này vào terminal. Mọi dòng giữa dòng lệnh và dòng <code>EOF</code> được ghi vào file:</p>
${sh(String.raw`cat > hello.c <<'EOF'
#include <linux/module.h>

static int __init hello_init(void)
{
	pr_info("Hello BBB\n");
	return 0;
}

static void __exit hello_exit(void)
{
	pr_info("Bye BBB\n");
}

module_init(hello_init);
module_exit(hello_exit);
MODULE_LICENSE("GPL");
EOF`, 'Trên máy thật: tạo hello.c')}
${defs([
  ['<code>&gt;</code> và <code>&gt;&gt;</code>', '<code>cat &gt; f</code> ghi đè file f; <code>cat &gt;&gt; f</code> nối thêm vào cuối.'],
  ["<code>'EOF'</code> có nháy", 'Shell giữ nguyên nội dung, không bung <code>$(PWD)</code>, <code>$PATH</code>… Không có nháy thì các biến bị thay bằng giá trị ngay lúc tạo file, Makefile sẽ sai.'],
  ['Dòng <code>EOF</code> cuối', 'Phải đứng một mình, không có dấu cách phía trước hay phía sau.']
])}
<p>Nút "Copy lệnh tạo thư mục bài tập" ở các <a href="#bt-intro">bài tập code</a> tạo ra đúng kiểu lệnh này cho từng bài.</p>

<h2 id="fi-mk">4. Makefile và phím TAB</h2>
${sh(String.raw`cat > Makefile <<'EOF'
obj-m := hello.o
KDIR ?= /lib/modules/$(shell uname -r)/build

all:
	$(MAKE) -C $(KDIR) M=$(PWD) modules

clean:
	$(MAKE) -C $(KDIR) M=$(PWD) clean
EOF
cat -A Makefile      # kiểm tra: dòng lệnh phải bắt đầu bằng ^I (TAB), cuối dòng là $
make                 # build ra hello.ko
sudo insmod hello.ko && sudo dmesg | tail -n 1
sudo rmmod hello`, 'Trên máy thật')}
${warn('missing separator', '<p>Dòng lệnh dưới <code>all:</code> và <code>clean:</code> phải bắt đầu bằng <b>một ký tự TAB</b>. Copy từ web hay trình soạn thảo đặt "Insert spaces" sẽ biến TAB thành dấu cách, make báo <code>Makefile:5: *** missing separator. Stop.</code>. Sửa nhanh: <code>sed -i \'s/^ \\+/\\t/\' Makefile</code> (thay dấu cách đầu dòng bằng TAB), rồi <code>cat -A Makefile</code> để kiểm tra.</p>')}

<h2 id="fi-vs">5. Soạn bằng VS Code (dễ hơn cho file dài)</h2>
${steps([
  'Cài <a href="https://code.visualstudio.com/" target="_blank" rel="noopener">VS Code</a> trên PC.',
  'Vào Extensions, cài <b>Remote - SSH</b> (của Microsoft).',
  'Bấm <kbd>F1</kbd> → <i>Remote-SSH: Connect to Host…</i> → nhập <code>debian@192.168.7.2</code> (BBB) hoặc địa chỉ máy ảo Ubuntu, nhập mật khẩu.',
  '<i>File → Open Folder</i> → chọn <code>/home/debian/ldd</code>. Sửa file như trên máy mình, file được lưu thẳng trên board.',
  'Mở terminal trong VS Code (<kbd>Ctrl</kbd>+<kbd>\`</kbd>): đó là terminal của board, chạy <code>make</code> ở đây.'
])}
<p>VS Code tự dùng TAB cho file tên <code>Makefile</code>. Trên BBB, Remote-SSH cần cài một server nhỏ vào board (vài trăm MB) nên lần đầu kết nối hơi lâu; board ít RAM có thể chậm, khi đó soạn trên PC và chép sang (mục 6).</p>

<h2 id="fi-copy">6. Chép file giữa PC và BBB</h2>
${sh(String.raw`# chạy trên PC (Linux, macOS, Windows 10+ PowerShell đều có scp)
scp hello.c Makefile debian@192.168.7.2:~/ldd/hello/     # PC → board
scp debian@192.168.7.2:~/ldd/hello/hello.ko .            # board → PC
scp -r ~/ldd/hello debian@192.168.7.2:~/ldd/              # cả thư mục

# đồng bộ thư mục, chỉ chép file thay đổi (Linux/macOS)
rsync -av --exclude '*.o' --exclude '*.ko' ~/ldd/ debian@192.168.7.2:~/ldd/

# hoặc lấy thẳng repo trên board (board cần Internet)
ssh debian@192.168.7.2
git clone --depth 1 https://github.com/WuTech256/Embedded_Learning.git`, 'Trên máy thật')}
<p>Trên Windows muốn kéo thả bằng chuột: dùng <a href="https://winscp.net/" target="_blank" rel="noopener">WinSCP</a>, giao thức SFTP, host <code>192.168.7.2</code>, user <code>debian</code>.</p>

<h2 id="fi-sim">7. Làm thử trên board ảo</h2>
<p>Board ảo hỗ trợ <code>mkdir -p</code>, <code>cd</code>, <code>ls</code>, <code>nano</code> (phím <kbd>Ctrl</kbd>+<kbd>O</kbd> lưu, <kbd>Ctrl</kbd>+<kbd>X</kbd> thoát, hoặc bấm nút trên màn hình), <code>cat &gt; file &lt;&lt;'EOF'</code> (gõ từng dòng hoặc dán nhiều dòng một lần), <code>touch</code>, <code>cp</code>, <code>mv</code>, <code>rm [-r]</code>, <code>cat -A</code> và <code>make</code>. File bạn tạo được lưu trong trình duyệt, mở lại trang vẫn còn.</p>
${run('mkdir -p ~/ldd/hello', 'cd ~/ldd/hello', "cat > Makefile <<'EOF'", 'obj-m := hello.o', 'KDIR ?= /lib/modules/$(shell uname -r)/build', 'all:', '\t$(MAKE) -C $(KDIR) M=$(PWD) modules', 'EOF', 'cat -A Makefile', 'ls -l')}
<p>Giờ tự gõ <code>nano hello.c</code>, dán đoạn hello.c ở mục 3, lưu, thoát, rồi <code>make</code>. Board ảo <b>không có trình biên dịch C</b>: <code>make</code> chỉ kiểm tra Makefile (TAB) và chấm code nếu đó là file của một bài tập code. Muốn ra file <code>.ko</code> thật, làm trên PC Linux hoặc BBB.</p>
${note('Giới hạn của board ảo', '<p>Chỉ tạo được file trong <code>/home/debian</code>. File trong <code>/dev</code>, <code>/sys</code>, <code>/proc</code> là của kernel: ghi vào bằng <code>echo … | sudo tee</code> như board thật. Muốn xóa sạch file đã tạo: <code>rm -r ~/ldd</code>.</p>')}

<h2 id="fi-err">8. Lỗi hay gặp</h2>
${table(['Thông báo', 'Nguyên nhân', 'Cách sửa'], [
  ['<code>missing separator</code>', 'Dòng lệnh trong Makefile bắt đầu bằng dấu cách', 'Thay bằng TAB, kiểm tra bằng <code>cat -A</code>'],
  ['<code>No rule to make target … /build</code>', 'Chưa cài headers của kernel đang chạy', '<code>sudo apt install linux-headers-$(uname -r)</code>'],
  ['<code>Permission denied</code> khi <code>sudo echo 1 &gt; /sys/…</code>', 'Dấu <code>&gt;</code> do shell của bạn (không phải root) mở file', '<code>echo 1 | sudo tee /sys/…</code> hoặc <code>sudo sh -c "echo 1 &gt; /sys/…"</code>'],
  ["<code>$'\\r': command not found</code>", 'File soạn trên Windows có ký tự xuống dòng CRLF', '<code>sed -i \'s/\\r$//\' file</code> hoặc <code>sudo apt install dos2unix</code> rồi <code>dos2unix file</code>'],
  ['Không sửa được file sau khi dùng <code>sudo nano</code>', 'File thuộc root', '<code>sudo chown $USER: file</code>; lần sau chỉ dùng sudo với file hệ thống'],
  ['<code>No such file or directory</code>', 'Đang đứng sai thư mục', '<code>pwd</code>, <code>ls</code> để xem mình đang ở đâu']
])}
`,
  prac: {
    missions: [
      { t: 'Tạo thư mục <code>~/ldd/hello</code> trên board ảo.', ck: S => !!S.dirs['/home/debian/ldd/hello'] },
      { t: 'Trong đó tạo <code>Makefile</code> có dòng lệnh bắt đầu bằng TAB (dùng <code>cat &gt; Makefile &lt;&lt;\'EOF\'</code> hoặc nano).', ck: S => /\n\t\S/.test(S.files['/home/debian/ldd/hello/Makefile'] || '') },
      { t: 'Kiểm tra TAB bằng <code>cat -A Makefile</code>.', ck: S => S.hist.some(h => /cat\s+-A\b/.test(h)) },
      { t: 'Soạn file <code>hello.c</code> bằng <code>nano</code> rồi chạy <code>make</code>.', ck: S => S.files['/home/debian/ldd/hello/hello.c'] !== undefined && S.hist.some(h => /^nano\b/.test(h.trim())) && S.hist.some(h => /^make\b/.test(h.trim())) }
    ],
    quiz: [
      { q: 'Lệnh nào tạo thư mục ~/ldd/hello kể cả khi ~/ldd chưa có?', a: ['mkdir ~/ldd/hello', 'mkdir -p ~/ldd/hello', 'touch ~/ldd/hello', 'cd ~/ldd/hello'], ok: 1 },
      { q: 'Trong nano, lưu file bằng phím nào?', a: ['Ctrl+S', 'Ctrl+O rồi Enter', 'Ctrl+X', ':wq'], ok: 1, why: 'Ctrl+X là thoát (hỏi lưu nếu có thay đổi). :wq là của vi/vim.' },
      { q: "Vì sao nên viết <<'EOF' (có nháy) khi tạo Makefile bằng cat?", a: ['Cho đẹp', 'Để shell không bung $(PWD), $(MAKE)… ngay lúc tạo file', 'Để file thành chỉ đọc', 'Bắt buộc với mọi heredoc'], ok: 1 },
      { q: 'make báo "missing separator". Nguyên nhân thường gặp nhất?', a: ['Thiếu headers', 'Dòng lệnh bắt đầu bằng dấu cách thay vì TAB', 'Sai tên file .c', 'Chưa sudo'], ok: 1 },
      { q: 'Lệnh nào chép file hello.c từ PC sang BBB?', a: ['cp hello.c 192.168.7.2', 'scp hello.c debian@192.168.7.2:~/ldd/hello/', 'ssh hello.c', 'insmod hello.c'], ok: 1 }
    ],
    cards: [
      { q: 'Vì sao "sudo echo 1 > /sys/class/leds/…/brightness" vẫn báo Permission denied?', a: '<p>Dấu <code>&gt;</code> được xử lý bởi shell đang chạy với quyền user thường, trước khi sudo chạy echo. Dùng <code>echo 1 | sudo tee …</code> (tee chạy bằng root và mở file) hoặc <code>sudo sh -c "echo 1 &gt; …"</code>.</p>' },
      { q: 'Out-of-tree module cần Makefile tối thiểu như thế nào?', a: '<p><code>obj-m := tên.o</code>, <code>KDIR ?= /lib/modules/$(shell uname -r)/build</code>, và target <code>all:</code> với dòng lệnh (bắt đầu bằng TAB) <code>$(MAKE) -C $(KDIR) M=$(PWD) modules</code>.</p>' }
    ]
  }
});

/* ======================================================================= */
L.push({
  id: 'lkm', part: 'Phần 2 · Kernel module', title: 'Kernel module đầu tiên',
  sub: 'Viết, build, nạp và gỡ module hello world — nền móng của mọi driver trong khóa học.',
  html: `
${toc([['k-what', 'LKM là gì'], ['k-code', 'Giải phẫu main.c'], ['k-init', 'init & exit'], ['k-attr', '__init / __exit'], ['k-desc', 'MODULE_*'], ['k-build', 'Build bằng kbuild'], ['k-lab', 'Thực hành'], ['k-intree', 'In-tree & Kconfig']])}
<h2 id="k-what">Loadable Kernel Module (LKM) là gì?</h2>
<p>Linux cho phép <b>thêm và gỡ code vào kernel trong lúc hệ thống đang chạy</b>. Mẩu code đó gọi là <b>kernel module</b>, thường là file <code>.ko</code> (kernel object). Nạp xong là dùng được tính năng mới ngay, không cần khởi động lại.</p>
<p>Module mở rộng kernel theo kiểu lắp ghép: driver thiết bị, driver hệ thống file, system call mới, tính năng bảo mật… Nhờ vậy hệ nhúng chỉ cần một kernel <b>nhỏ gọn</b>, còn driver tùy chọn được nạp khi cần. Ví dụ: cắm một thiết bị USB, driver của nó (một LKM) được nạp tự động.</p>
<div class="grid2">
  <div><h4>Tĩnh (y) — built-in</h4><p>Module được liên kết thẳng vào image kernel. Image to hơn, chiếm RAM suốt thời gian chạy và <b>không gỡ được</b>. Hàm init chạy lúc boot.</p></div>
  <div><h4>Động (m) — loadable</h4><p>Build riêng thành <code>.ko</code>. Nạp/gỡ bằng <code>insmod</code>, <code>modprobe</code>, <code>rmmod</code>. Khóa học này dùng gần như toàn bộ là kiểu này.</p></div>
</div>

<h2 id="k-code">Giải phẫu module hello world</h2>
<p>File <code>custom_drivers/001hello_world/main.c</code> có 4 phần: <b>header</b>, <b>code của bạn</b>, <b>đăng ký</b> (registration) và <b>mô tả</b> (description).</p>
${code(String.raw`#include<linux/module.h>        /* 1. Header: module nào cũng cần file này */

/* 2. Code của bạn: hàm init chạy khi insmod */
static int __init helloworld_init(void)
{
   pr_info("Hello world\n");
   return 0;                    /* 0 = thành công. Số âm = lỗi, module sẽ KHÔNG được nạp */
}

/* hàm cleanup chạy khi rmmod */
static void __exit helloworld_cleanup(void)
{
  pr_info("Good bye world\n");
}

/* 3. Đăng ký điểm vào/ra với kernel */
module_init(helloworld_init);
module_exit(helloworld_cleanup);

/* 4. Mô tả module */
MODULE_LICENSE("GPL");
MODULE_AUTHOR("Kiran Nayak");
MODULE_DESCRIPTION("A simple hello world kernel module");
MODULE_INFO(board,"Beaglebone black REV A5");`, 'custom_drivers/001hello_world/main.c')}
${note('Header kernel ≠ header user space', `<p>Code kernel <b>không được</b> include <code>stdio.h</code>, <code>stdlib.h</code>… và không có thư viện C nào được link vào module. Kernel có API riêng: <code>printk</code> thay <code>printf</code>, <code>kmalloc</code> thay <code>malloc</code>. Hầu hết header nằm ở <code>linux_source/include/linux/</code>.</p>`)}

<h2 id="k-init">Hàm init và hàm cleanup</h2>
${table(['', 'Hàm init (module_init)', 'Hàm cleanup (module_exit)'], [
  ['Prototype', '<code>int fun(void)</code>', '<code>void fun(void)</code>'],
  ['Khi nào chạy', 'Module tĩnh: lúc boot. Module động: lúc <code>insmod</code>.', 'Chỉ với module động, lúc <code>rmmod</code>. Module tĩnh không gỡ được nên không cần.'],
  ['Làm gì', 'Khởi tạo thiết bị, cấp phát bộ nhớ, xin số major/minor, tạo file thiết bị…', 'Làm <b>ngược lại chính xác</b> những gì init đã làm: giải phóng bộ nhớ, trả số thiết bị, đưa thiết bị về trạng thái đúng.'],
  ['Giá trị trả về', '0 = thành công; khác 0 = lỗi, module không được nạp', 'Không có']
])}
<p>Hàm init giống <code>main()</code> của module, mỗi module có <b>một</b> hàm init. Nên khai báo <code>static</code> vì không module nào khác được gọi nó.</p>

<h2 id="k-attr">__init và __exit để làm gì?</h2>
<p>Đây là chỉ thị cho compiler đặt code vào <b>section</b> riêng trong file ELF:</p>
<ul>
<li><code>__init</code> → section <code>.init</code>. Với module <b>tĩnh</b>, sau khi mọi hàm init chạy xong lúc boot, kernel <b>giải phóng</b> vùng nhớ của section này (vì hàm init không bao giờ chạy lại). Bạn thấy dòng "Freeing unused kernel memory" lúc boot chính là việc này. <code>__initdata</code> làm tương tự cho biến.</li>
<li><code>__exit</code> → section <code>.exit</code>. Với module tĩnh, hệ thống build <b>bỏ hẳn</b> các hàm này khỏi image vì chúng không bao giờ được gọi.</li>
</ul>
<p>Hai macro này chỉ có ý nghĩa thật sự với module tĩnh, nhưng cứ viết vì cùng một file có thể được build theo cả hai kiểu.</p>
<p><code>module_init()</code> / <code>module_exit()</code> <b>không phải hàm</b> mà là macro (trong <code>linux/module.h</code>) đưa hàm của bạn vào "danh bạ" điểm vào/điểm ra của kernel.</p>

<h2 id="k-desc">Mô tả module</h2>
${defs([
  ['MODULE_LICENSE("GPL")', 'Khai báo giấy phép. Nạp module <b>không phải GPL</b> thì kernel bị đánh dấu "tainted" (bị nhiễm) và cộng đồng có thể bỏ qua bug report của bạn. Module không-GPL cũng <b>không dùng được các symbol GPL-only</b> của kernel. Danh sách giá trị hợp lệ có trong <code>linux/module.h</code> ("GPL", "GPL v2", "Dual BSD/GPL"…).'],
  ['MODULE_AUTHOR, MODULE_DESCRIPTION', 'Thông tin tác giả, mô tả. Xem bằng <code>modinfo</code>.'],
  ['MODULE_INFO(tag, "giá trị")', 'Thêm cặp tag/giá trị tùy ý vào section <code>.modinfo</code>, ví dụ <code>MODULE_INFO(board, "Beaglebone black REV A5")</code>. Xem bằng <code>arm-linux-gnueabihf-objdump -d -j .modinfo main.ko</code> hoặc <code>modinfo</code>.']
])}

<h2 id="k-build">Build module bằng kbuild</h2>
<p>Module được build bằng <b>kbuild</b> — hệ thống build của chính kernel, để luôn dùng đúng cờ compiler và cấu hình. Có hai kiểu:</p>
<div class="grid2">
  <div><h4>Out-of-tree (ngoài cây)</h4><p>Code nằm ngoài source kernel, build "dựa vào" một cây kernel đã build sẵn. Nạp vào sẽ thấy cảnh báo "loading out-of-tree module taints kernel" — bỏ qua được. Khóa học dùng kiểu này.</p></div>
  <div><h4>In-tree (trong cây)</h4><p>Code nằm trong source kernel (vd <code>drivers/char/</code>), được kernel duyệt và build cùng kernel; có thể chọn trong menuconfig qua file Kconfig.</p></div>
</div>
${warn('Quy tắc vàng', '<p>Phải build module dựa trên <b>đúng cây kernel (đã build) với đúng phiên bản và cấu hình</b> đang chạy trên board. Build cho kernel này rồi nạp vào kernel khác thì hoặc insmod thất bại ("Invalid module format"), hoặc lỗi symbol lúc chạy. Có 2 cách có cây kernel đã build: tự build kernel (bài trước), hoặc cài gói <code>linux-headers-&lt;version&gt;</code> của đúng kernel.</p>')}
<p>Lệnh build module ngoài cây:</p>
${sh(String.raw`make -C <đường_dẫn_cây_kernel> M=<thư_mục_module> [target]
#  -C $KDIR  : make chuyển vào thư mục kernel source (đọc Makefile gốc + quy tắc kbuild), xong thì quay lại
#  M=$PWD    : báo kbuild rằng đang build module ngoài, nằm ở thư mục này
#  target    : modules (mặc định) | modules_install | clean | help`)}
<p>Và một Makefile cục bộ rất ngắn. Biến kbuild <code>obj-&lt;X&gt; := tên.o</code> với X = <code>n</code> (không build), <code>y</code> (build vào kernel), <code>m</code> (build thành module .ko). <code>obj-m := main.o</code> nghĩa là: build <code>main.o</code> từ <code>main.c</code> rồi link thành <code>main.ko</code>.</p>
${code(String.raw`obj-m := main.o
KDIR ?= /lib/modules/$(shell uname -r)/build      # headers của kernel đang chạy

all:
	$(MAKE) -C $(KDIR) M=$(PWD) modules
clean:
	$(MAKE) -C $(KDIR) M=$(PWD) clean
help:
	$(MAKE) -C $(KDIR) M=$(PWD) help`, 'Makefile cho module ngoài cây', 'make')}
<p>Makefile này chạy được ở cả PC Linux lẫn BBB: <code>KDIR</code> mặc định trỏ tới headers của kernel <b>đang chạy trên máy đó</b>. Makefile trong repo có mục <code>host</code> làm đúng việc này (<code>make host</code>). Khi cross-compile cho BBB từ PC, ghi đè <code>KDIR</code> bằng cây kernel BBB đã build: <code>make ARCH=arm CROSS_COMPILE=arm-linux-gnueabihf- KDIR=~/bbb/linux</code> (xem <a href="#hw-cross">Cross-compile và tự build kernel</a>).</p>
${note('Lỗi hay gặp', '<p>Dòng lệnh dưới target trong Makefile phải bắt đầu bằng <b>ký tự Tab</b>, không phải dấu cách, nếu không sẽ gặp "missing separator". Và <code>KDIR</code> phải trỏ đúng tới headers hoặc cây kernel khớp kernel sẽ nạp module. Cách tạo Makefile, kiểm tra TAB: <a href="#files">Tạo file, thư mục và soạn code</a>.</p>')}

<h2 id="k-lab">Thực hành trên board ảo</h2>
<p>File <code>main.ko</code> đã được build sẵn. Nạp, kiểm tra và gỡ:</p>
${run('modinfo main.ko', 'sudo insmod main.ko', 'lsmod | head -n 3', 'dmesg | tail -n 2', 'sudo rmmod main', 'dmesg | tail -n 1')}
<p>Để ý dòng <code>main: loading out-of-tree module taints kernel.</code> chỉ xuất hiện ở lần nạp module ngoài cây đầu tiên. Bây giờ thử những lỗi thường gặp:</p>
${run('insmod main.ko', 'sudo insmod main.ko', 'sudo insmod main.ko', 'sudo rmmod main', 'sudo rmmod main', 'sudo insmod main_x86.ko')}
<p>Lần lượt bạn sẽ thấy: thiếu quyền root (<code>Operation not permitted</code>), nạp trùng (<code>File exists</code>), gỡ module không có (<code>is not currently loaded</code>), và nạp file build cho kernel PC (<code>Invalid module format</code>).</p>
${board(`<p>Build <b>ngay trên board</b>: Makefile của repo có sẵn mục <code>host</code>, chạy trên BBB thì nó build theo kernel của chính BBB.</p>${sh(String.raw`# trên BBB, một lần: sudo apt install build-essential linux-headers-$(uname -r)
cd ~/ldd/custom_drivers/001hello_world
make host                               # hoặc make, nếu dùng Makefile ở trên
modinfo main.ko                         # vermagic phải khớp uname -r
sudo insmod main.ko && sudo dmesg | tail -n 1
sudo rmmod main`)}<p>Chi tiết từng bước (cài image, headers, script đồng bộ code từ PC): <a href="#hw-native">Build module ngay trên board</a>.</p>`, 'Trên board thật')}

<h2 id="k-intree">Build in-tree và thêm vào menuconfig</h2>
${steps([
  'Tạo thư mục <code>drivers/char/my_c_dev/</code> trong source kernel, chép <code>main.c</code> vào.',
  'Tạo file <code>Kconfig</code> trong thư mục đó:' + code(String.raw`menu "my custom modules"
config CUSTOM_HELLOWORLD
    tristate "hello world module support"
    default m
endmenu`, 'drivers/char/my_c_dev/Kconfig', 'text'),
  'Thêm vào Kconfig cấp trên (<code>drivers/char/Kconfig</code>): <code>source "drivers/char/my_c_dev/Kconfig"</code>',
  'Tạo Makefile cục bộ: <code>obj-$(CONFIG_CUSTOM_HELLOWORLD) += main.o</code> (tristate cho phép y / m / n).',
  'Thêm vào Makefile cấp trên (<code>drivers/char/Makefile</code>): <code>obj-y += my_c_dev/</code>',
  'Chạy <code>make ARCH=arm menuconfig</code>, tìm "my custom modules", rồi build kernel/modules như bình thường.'
])}
`,
  prac: {
    missions: [
      { t: 'Xem thông tin của <code>main.ko</code> bằng modinfo.', ck: S => S.hist.some(h => /modinfo\s+main/.test(h)) },
      { t: 'Nạp <code>main.ko</code> thành công.', ck: S => S.hasLog('Hello world') },
      { t: 'Gỡ module <code>main</code> và thấy "Good bye world" trong dmesg.', ck: S => S.hasLog('Good bye world') },
      { t: 'Gây ra lỗi "Invalid module format" (nạp file build nhầm cho PC).', ck: S => S.hasLog('disagrees about version') }
    ],
    quiz: [
      { q: 'Hàm init của module trả về -ENOMEM. Điều gì xảy ra?', a: ['Module vẫn được nạp nhưng có cảnh báo', 'Module không được nạp, insmod báo lỗi "Cannot allocate memory"', 'Kernel panic', 'Hàm cleanup được gọi tự động'], ok: 1, why: 'Giá trị khác 0 từ init nghĩa là khởi tạo thất bại: module bị loại bỏ, insmod nhận và in mã lỗi. Hàm exit KHÔNG được gọi — init phải tự dọn dẹp phần đã làm.' },
      { q: '__init có tác dụng gì với module tĩnh (built-in)?', a: ['Làm hàm chạy nhanh hơn', 'Đặt hàm vào section .init, kernel giải phóng vùng nhớ đó sau khi boot', 'Bắt buộc hàm được gọi đầu tiên', 'Không có tác dụng gì'], ok: 1 },
      { q: 'obj-m := pcd.o trong Makefile nghĩa là gì?', a: ['Build pcd.c vào image kernel', 'Build pcd.c thành module nạp được pcd.ko', 'Không build pcd', 'Build pcd thành chương trình user space'], ok: 1 },
      { q: 'Trong "make -C $KDIR M=$PWD modules", tham số M=$PWD báo điều gì?', a: ['Đường dẫn tới kernel source', 'Đang build một module ngoài cây, nằm ở thư mục $PWD', 'Số luồng build', 'Tên module'], ok: 1 },
      { q: 'Nạp module có MODULE_LICENSE("Proprietary") thì sao?', a: ['Không nạp được', 'Nạp được nhưng kernel bị đánh dấu tainted và không dùng được symbol GPL-only', 'Kernel tự chuyển sang GPL', 'Không ảnh hưởng gì'], ok: 1 },
      { q: 'Tại sao không gọi printf() trong kernel module?', a: ['Vì printf chậm', 'Vì không có thư viện C user space nào được link vào kernel', 'Vì printf không in được số', 'Gọi được, chỉ là không khuyến khích'], ok: 1 }
    ],
    cloze: [
      { title: 'Hoàn thiện module hello world', desc: 'Gõ đúng tên macro/từ khóa vào các ô.', code: String.raw`#include <linux/[[module.h]]>

static int [[__init]] hello_init(void)
{
    pr_info("Hello BeagleBone\n");
    return [[0]];
}

static void [[__exit]] hello_exit(void)
{
    pr_info("Bye\n");
}

[[module_init]](hello_init);
[[module_exit]](hello_exit);
MODULE_[[LICENSE]]("GPL");` },
      { title: 'Makefile build module ngoài cây cho BBB', code: String.raw`[[obj-m]] := main.o
all:
	make ARCH=arm CROSS_COMPILE=[[arm-linux-gnueabihf-]] -C $(KDIR) [[M=$(PWD)]] [[modules]]` }
    ],
    bug: [
      { title: 'Module này nạp vào luôn báo lỗi. Vì sao?', code: String.raw`#include <linux/module.h>

static int __init my_init(void)
{
    pr_info("Init done\n");
    return 1;
}

static void __exit my_exit(void)
{
    pr_info("Exit\n");
}
module_init(my_init);
module_exit(my_exit);
MODULE_LICENSE("GPL");`, bad: [6], why: 'Hàm init phải trả 0 khi thành công. Trả giá trị khác 0 (ở đây là 1) bị kernel coi là thất bại nên module không được nạp. Muốn báo lỗi thì trả mã lỗi âm như -ENOMEM, -EINVAL.' }
    ],
    cards: [
      { q: 'insmod và modprobe khác nhau thế nào?', a: '<p><code>insmod</code> nạp đúng một file .ko theo đường dẫn, không tự xử lý phụ thuộc. <code>modprobe</code> nhận <b>tên</b> module, tìm trong <code>/lib/modules/$(uname -r)/</code>, đọc <code>modules.dep</code> để nạp các module phụ thuộc trước (cần chạy <code>depmod</code> sau khi cài module). Gỡ: <code>rmmod</code> hoặc <code>modprobe -r</code> (gỡ cả phụ thuộc không còn dùng).</p>' },
      { q: 'Kernel "tainted" là gì? Khi nào xảy ra?', a: '<p>Là cờ đánh dấu kernel đang ở trạng thái mà cộng đồng không đảm bảo hỗ trợ: nạp module không-GPL (P), module out-of-tree (O), module không ký (E), đã từng oops (D)… Xem ở <code>/proc/sys/kernel/tainted</code>. Bug report từ kernel bị taint thường bị bỏ qua.</p>', lv: 'trung bình' },
      { q: 'Vì sao module phải build cùng phiên bản kernel với kernel đang chạy?', a: '<p>Module được link với symbol và cấu trúc dữ liệu của kernel cụ thể; kernel khác phiên bản/cấu hình có thể đổi layout struct, đổi API. Kernel kiểm tra <b>vermagic</b> (phiên bản, SMP, preempt…) và CRC của symbol (modversions); không khớp → "Invalid module format" hoặc "disagrees about version of symbol".</p>', lv: 'trung bình' },
      { q: '__init, __exit, __initdata dùng để làm gì?', a: '<p>Đặt code/dữ liệu vào section riêng (.init.text, .exit.text, .init.data). Với code built-in, section .init được giải phóng sau khi boot xong; code __exit bị bỏ khỏi image vì không bao giờ gỡ. Với module động, init section cũng được giải phóng sau khi hàm init chạy xong.</p>' },
      { q: 'Nếu hàm init thất bại giữa chừng (đã cấp phát một số tài nguyên) thì xử lý thế nào?', a: '<p>Phải tự giải phóng phần đã làm, theo thứ tự ngược lại, rồi trả mã lỗi âm. Kernel <b>không gọi hàm exit</b> khi init thất bại. Mẫu chuẩn là dùng <code>goto</code> tới các nhãn dọn dẹp (xem bài pseudo char driver).</p>', lv: 'trung bình' }
    ]
  }
});

/* ======================================================================= */
L.push({
  id: 'printk', part: 'Phần 2 · Kernel module', title: 'printk, log level và dmesg',
  sub: 'Công cụ gỡ lỗi số một khi viết driver: in thông điệp vào log của kernel.',
  html: `
<h2>printk: "printf của kernel"</h2>
<p>Trong kernel không có <code>printf</code>, nhưng có <code>printk</code> ("k" = kernel) với cú pháp gần như y hệt:</p>
${code(String.raw`printf("value of data1 = %d data = %d\n", d1, d2);   /* user space */
printk("value of data1 = %d data = %d\n", d1, d2);   /* kernel space */`, 'So sánh')}
<p>Thông điệp không in ra màn hình của bạn mà vào <b>kernel ring buffer</b> (log kernel, một bộ đệm vòng: đầy thì ghi đè tin cũ nhất). Đọc nó bằng <code>dmesg</code>:</p>
${run('dmesg | tail -n 5', 'dmesg | head -n 5')}
${warn('printk không hỗ trợ số thực', '<p>Không dùng <code>%f</code>, <code>%e</code>, <code>%g</code>. Kernel tránh dùng FPU. Cần in số thập phân thì tự nhân lên (vd in mili-độ: 25375 thay cho 25.375).</p>')}
<p>Các định dạng đặc biệt (con trỏ <code>%p</code>, địa chỉ MAC <code>%pM</code>, IP <code>%pI4</code>, kích thước <code>%zu</code>, loff_t <code>%lld</code>…) liệt kê trong <code>Documentation/printk-formats.txt</code>. Muốn in một vùng nhớ dạng hex thì dùng <code>print_hex_dump()</code> (lib/hexdump.c).</p>

<h2>Log level: mức độ ưu tiên</h2>
<p>Mỗi tin có một trong 8 mức (định nghĩa ở <code>include/linux/kern_levels.h</code>); <b>số càng nhỏ càng khẩn cấp</b>. Viết level <b>ngay trước chuỗi, không có dấu phẩy</b>:</p>
${code(String.raw`printk(KERN_ALERT "Hello this action should be taken immediately\n");
printk(KERN_INFO "Hello this is just for your information\n");
printk("Khong ghi level\n");   /* = CONFIG_MESSAGE_LOGLEVEL_DEFAULT, thường là 4 (KERN_WARNING) */`, 'printk kèm log level')}
<p>Viết tắt cho gọn, dùng các hàm bọc (định nghĩa trong <code>include/linux/printk.h</code>) — đây là cách code của khóa học dùng: <code>pr_emerg</code>, <code>pr_alert</code>, <code>pr_crit</code>, <code>pr_err</code>, <code>pr_warn</code>, <code>pr_notice</code>, <code>pr_info</code>, <code>pr_debug</code> (chỉ in khi định nghĩa <code>DEBUG</code> hoặc bật dynamic debug).</p>
${W('loglevel')}
<h3>Console log level</h3>
<p>Kernel so mức của tin với <b>console log level</b>: tin có mức <b>nhỏ hơn</b> sẽ được in thẳng lên console (cổng serial, màn hình text). Mặc định của cấu hình là <code>CONFIG_CONSOLE_LOGLEVEL_DEFAULT</code> (7), nhưng Debian trên BBB thường đặt lại là 4. Xem và đổi lúc chạy:</p>
${run('cat /proc/sys/kernel/printk', 'echo 8 > /proc/sys/kernel/printk', 'sudo insmod main.ko', 'sudo rmmod main', 'echo 4 > /proc/sys/kernel/printk')}
<p>Bốn số trong <code>/proc/sys/kernel/printk</code> là: console loglevel hiện tại, mức mặc định cho printk không ghi level, mức console nhỏ nhất được phép, và mức console mặc định lúc boot. Khi đặt 8, các tin <code>pr_info</code> (mức 6) hiện thẳng lên terminal của board ảo (màu vàng) — giống như bạn thấy trong minicom.</p>
${note('Mẹo pr_fmt', `<p>Code của khóa học đặt ở đầu file:</p>${code(String.raw`#undef pr_fmt
#define pr_fmt(fmt) "%s : " fmt,__func__`)}<p>Mọi lời gọi <code>pr_*</code> sau đó tự thêm tên hàm vào đầu, nên log có dạng <code>pcd_read : Read requested for 10 bytes</code> — dễ biết tin đến từ hàm nào.</p>`)}
${board(`<p>Qua <b>ssh</b> bạn không thấy tin kernel hiện tự động (chỉ console serial mới thấy). Dùng <code>dmesg -w</code> (theo dõi liên tục) ở một cửa sổ, nạp module ở cửa sổ khác. Xóa log cũ cho dễ đọc: <code>sudo dmesg -C</code>.</p>`)}
`,
  prac: {
    missions: [
      { t: 'Xem 4 giá trị log level hiện tại (<code>cat /proc/sys/kernel/printk</code>).', ck: S => S.hist.some(h => /cat\s+\/proc\/sys\/kernel\/printk/.test(h)) },
      { t: 'Đặt console log level thành 8 để mọi tin pr_info hiện lên console.', ck: S => S.printkLv[0] >= 7 },
      { t: 'Xóa sạch log kernel bằng <code>dmesg -C</code> (cần root).', ck: S => S.hist.some(h => /dmesg\s+-C/.test(h)) && S.klog.length < 30 }
    ],
    quiz: [
      { q: 'console_loglevel = 4. Tin nào hiện thẳng lên console?', a: ['pr_info (6)', 'pr_warn (4)', 'pr_err (3)', 'pr_notice (5)'], ok: 2, why: 'Chỉ tin có mức NHỎ HƠN console_loglevel mới hiện: 0,1,2,3. pr_warn (4) không nhỏ hơn 4.' },
      { q: 'Dòng nào đúng cú pháp?', a: ['printk(KERN_INFO, "x=%d\\n", x);', 'printk(KERN_INFO "x=%d\\n", x);', 'printk("x=%d\\n", KERN_INFO, x);', 'printk(x, KERN_INFO);'], ok: 1, why: 'KERN_INFO là một chuỗi literal ("6") được nối với chuỗi định dạng, nên không có dấu phẩy ở giữa.' },
      { q: 'pr_debug() không in gì. Nguyên nhân khả dĩ nhất?', a: ['Console level quá thấp', 'Chưa định nghĩa DEBUG (hoặc chưa bật dynamic debug)', 'printk hỏng', 'Thiếu MODULE_LICENSE'], ok: 1 },
      { q: 'Lệnh xem 5 tin kernel mới nhất?', a: ['dmesg | head -5', 'dmesg | tail -5', 'cat /var/log/messages', 'printk -5'], ok: 1 }
    ],
    cloze: [
      { title: 'Dùng đúng hàm in theo mức độ', code: String.raw`if (ret < 0) {
    [[pr_err]]("Alloc chrdev failed\n");     /* lỗi: mức 3 */
    return ret;
}
[[pr_info]]("Module init was successful\n"); /* thông tin: mức 6 */` }
    ],
    cards: [
      { q: 'printk khác printf ở những điểm nào?', a: '<ul><li>Ghi vào ring buffer của kernel, không ra stdout.</li><li>Có log level.</li><li>Không hỗ trợ số thực.</li><li>Gọi được từ hầu hết ngữ cảnh, kể cả ngắt (nhưng in quá nhiều làm chậm hệ thống).</li><li>Có định dạng riêng: %pK, %pM, %pI4, %pOF…</li></ul>' },
      { q: 'Có những cách nào debug driver ngoài printk?', a: '<p>dynamic debug (<code>pr_debug</code> + /sys/kernel/debug/dynamic_debug/control), ftrace/trace_printk, KGDB, JTAG, debugfs để xuất trạng thái, kiểm tra /sys và /proc, công cụ phân tích oops (addr2line, decode_stacktrace.sh), lockdep, KASAN.</p>', lv: 'nâng cao' },
      { q: 'Ring buffer của kernel đầy thì sao?', a: '<p>Tin cũ nhất bị ghi đè. Kích thước đặt bởi <code>CONFIG_LOG_BUF_SHIFT</code> hoặc tham số boot <code>log_buf_len=</code>. Vì vậy in quá nhiều (vd trong vòng lặp read) có thể làm mất log quan trọng.</p>', lv: 'trung bình' }
    ]
  }
});
})();
