/* Phần 10: Embedded Linux trên BBB — dựa trên repo niekiran/EmbeddedLinuxBBB, cập nhật cho công cụ hiện nay */
(function () {
const { code, sh, run, note, warn, board, pc, defs, steps, flow, table, toc } = H;
const PART = 'Phần 10 · Embedded Linux trên BBB';
const fig = (svg, cap) => H.figure(svg, cap);
const GH2 = 'https://github.com/niekiran/EmbeddedLinuxBBB';
const src2 = (p, t) => '<a href="#source" data-src="EmbeddedLinuxBBB:' + p + '">' + (t || p) + '</a>';
const NEW = [];

/* ======================================================================= */
NEW.push({
  id: 'el-intro', part: PART, title: 'Tổng quan Embedded Linux và repo EmbeddedLinuxBBB',
  sub: 'Chặng cuối nhìn xuống bên dưới Debian: board khởi động thế nào, tự build U-Boot, kernel, root filesystem và boot qua mạng, theo ghi chú của repo EmbeddedLinuxBBB.',
  html: () => `
<p>Tới đây bạn đã dùng phần cứng từ user space và viết driver trong kernel, trên một Debian dựng sẵn. Chặng này nhìn cả hệ thống nhúng từ gốc: một board Linux gồm những mảnh nào, mỗi mảnh từ đâu ra, và ứng dụng bình thường (user space) dùng phần cứng ra sao khi đã có driver.</p>
${flow(['<b>ROM</b>trong chip AM3358', '<b>MLO / SPL</b>khởi tạo DDR', '<b>U-Boot</b>bootloader', '<b>Kernel</b>zImage + dtb', '<b>Root FS</b>BusyBox, Debian…', '<b>Ứng dụng</b>LED, LCD, I2C'])}

<h2>Repo EmbeddedLinuxBBB có gì</h2>
${table(['Thư mục', 'Nội dung', 'Dùng ở bài'], [
  ['<code>notes/compilation_commands</code>', 'Lệnh build U-Boot, kernel, BusyBox, Dropbear', '<a href="#el-build">Build U-Boot và kernel</a>, <a href="#el-rootfs">Root filesystem</a>'],
  ['<code>uEnv.txt/</code>, <code>pre-built-images/*/uEnv.txt</code>', 'Biến U-Boot để boot từ thẻ SD và qua mạng (TFTP + NFS)', '<a href="#el-boot">Quá trình boot</a>, <a href="#el-net">Boot qua mạng</a>'],
  ['<code>scripts/etc/init.d/</code>', 'Script khởi động kiểu BusyBox: rcS, rcK, S01logging, S02module, S40network, S50sshd', '<a href="#el-rootfs">Root filesystem</a>'],
  ['<code>Project_Src/</code>', 'Ứng dụng C: LED trên board, đếm 7 đoạn, nút nhấn, LCD 16x2, MPU-6050 qua I2C', '<a href="#el-gpio">LED và GPIO</a>, <a href="#el-lcd-i2c">LCD và I2C</a>'],
  ['<code>pre-built-images/</code>', 'MLO, u-boot.img, uImage, dtb, initramfs dựng sẵn (bản mới nhất: U-Boot 2022.04, kernel 5.10)', 'Tham khảo; ở đây ta tự build bản mới'],
  ['<code>Docs_n_datasheets/</code>', 'Datasheet AM335x, TRM, schematic BBB, HD44780, MPU-6000', 'Tra cứu khi cần'],
  ['<code>challenges/</code>', '6 bài thử thách: uEnv.txt boot từ MMC0, tự động TFTP, uEnv chung, tăng thời gian chờ U-Boot, thêm SSH, BusyBox động', 'Cuối mỗi bài']
])}
<p>Đọc code ngay trên trang: <a href="#source">Source code</a> → chọn <b>EmbeddedLinuxBBB</b>.</p>

<h2>Cập nhật so với ghi chú trong repo</h2>
<p>Ghi chú trong repo viết cho công cụ năm 2017. Các bài trong lộ trình dùng cách làm hiện tại:</p>
${table(['Trong repo', 'Lộ trình dùng', 'Vì sao'], [
  ['Toolchain Linaro 6.3 tải tay, sửa PATH', '<code>sudo apt install gcc-arm-linux-gnueabihf</code>', 'Có sẵn trong Ubuntu/Debian, tự cập nhật'],
  ['<code>am335x_boneblack_defconfig</code>', '<code>am335x_evm_defconfig</code>', 'U-Boot đã gộp BBB vào cấu hình chung cho AM335x'],
  ['<code>uImage</code>, <code>LOADADDR</code>, <code>bootm</code>', '<code>zImage</code> + <code>bootz</code>', 'Kernel ARM đa nền tảng không còn build uImage theo địa chỉ cố định'],
  ['<code>console=ttyO0</code>', '<code>console=ttyS0</code>', 'Driver UART của OMAP đã chuyển sang 8250, tên cổng đổi từ lâu'],
  ['xinetd + tftpd', '<code>tftpd-hpa</code>', 'Gói TFTP chuẩn hiện nay, không cần xinetd'],
  ['<code>/sys/class/gpio</code> (export, direction, value)', '<b>libgpiod</b>: <code>gpioset</code>, <code>gpioget</code>, <code>gpiomon</code>, thư viện C', 'Giao diện sysfs GPIO đã lỗi thời; số GPIO trên kernel mới có thể không còn là 66, 67…'],
  ['Eclipse + JDK để cross-compile', 'gcc trên board hoặc <code>arm-linux-gnueabihf-gcc</code> + VS Code', 'Đơn giản hơn, không cần Java'],
  ['Angstrom 2013, Linux 3.8', 'Debian 12 của BeagleBoard, kernel 6.x; Buildroot cho rootfs tự dựng', 'Bản cũ không còn được cập nhật bảo mật']
])}

<h2>Cần chuẩn bị</h2>
${table(['Món', 'Dùng cho'], [
  ['BBB, cáp mini USB, thẻ µSD, cáp USB–TTL 3.3V', 'Tất cả. Cáp serial là <b>bắt buộc</b> ở chặng này: phải thấy log U-Boot và gõ lệnh ở dấu nhắc U-Boot'],
  ['PC Ubuntu 22.04/24.04 (thật hoặc máy ảo), 20 GB trống', 'Build U-Boot, kernel, BusyBox, Buildroot'],
  ['Dây mạng nối PC ↔ BBB', 'Boot qua mạng (TFTP, NFS)'],
  ['LED 7 đoạn (cathode chung), 8 điện trở 330 Ω, nút nhấn, điện trở 10 kΩ', 'Bài LED và GPIO'],
  ['LCD 16x2 HD44780, biến trở 10 kΩ', 'Bài LCD từ user space'],
  ['Module MPU-6050 (GY-521)', 'Bài I2C'],
  ['Breadboard, dây cắm đực–cái', 'Nối linh kiện vào P8, P9']
])}
${fig(FIGS.board({ hl: ['j1', 'p8', 'p9', 'eth'] }), 'Chặng này dùng J1 (serial), Ethernet (boot qua mạng) và hai header P8, P9 (linh kiện ngoài). Sơ đồ đầy đủ và cách nối cáp: <a href="#setup">Chuẩn bị</a>.')}
${note('Board ảo dùng được gì ở chặng này?', '<p>Board ảo không có bootloader thật, nên các bài build U-Boot, kernel, rootfs và boot qua mạng là đọc hiểu và làm trên board thật. Phần dùng phần cứng từ user space (LED, libgpiod, i2cdetect) bạn đã làm trên board ảo ở chặng 3.</p>')}
`,
  prac: {
    quiz: [
      { q: 'Thành phần nào khởi tạo RAM DDR trên BBB?', a: ['ROM code', 'MLO (SPL)', 'Kernel', 'systemd'], ok: 1, why: 'ROM chỉ dùng SRAM nội 128 KB trong chip; SPL đủ nhỏ để chạy trong đó và khởi tạo DDR cho U-Boot đầy đủ.' },
      { q: 'Kernel ARM hiện nay được U-Boot khởi động bằng lệnh nào?', a: ['bootm với uImage', 'bootz với zImage', 'go 0x0', 'run kernel'], ok: 1 },
      { q: 'Vì sao nên dùng libgpiod thay cho /sys/class/gpio?', a: ['Vì sysfs GPIO đã lỗi thời; libgpiod dùng thiết bị ký tự /dev/gpiochipN, tìm chân theo chip + offset hoặc theo tên', 'Vì libgpiod nhanh gấp 100 lần', 'Vì sysfs không chạy trên ARM', 'Vì /sys/class/gpio cần Internet'], ok: 0 }
    ],
    cards: [
      { q: 'Một hệ Linux nhúng gồm những thành phần nào?', a: '<p>Toolchain (để build), bootloader (ROM → SPL → U-Boot), kernel + device tree, root filesystem (thư viện C, BusyBox hoặc bản phân phối, init, ứng dụng). Mỗi thành phần có thể tự build từ source hoặc dùng bản dựng sẵn.</p>' }
    ]
  }
});

/* ======================================================================= */
NEW.push({
  id: 'el-boot', part: PART, title: 'Quá trình khởi động của AM335x',
  sub: 'Từ lúc cấp điện tới dấu nhắc đăng nhập: ROM code, chân SYSBOOT, MLO, U-Boot, uEnv.txt, kernel, root filesystem, initramfs.',
  html: () => `
${toc([['eb-rom', 'ROM và SYSBOOT'], ['eb-spl', 'Vì sao cần SPL'], ['eb-uboot', 'U-Boot'], ['eb-log', 'Đọc log boot'], ['eb-uenv', 'uEnv.txt'], ['eb-rfs', 'Root FS và initramfs'], ['eb-ch', 'Thử thách']])}
<h2 id="eb-rom">Bước 1: ROM code và chân SYSBOOT</h2>
<p>Trong chip AM3358 có một đoạn code cố định (ROM code) do TI ghi lúc sản xuất. Khi cấp điện, CPU chạy ROM code đầu tiên. ROM đọc 5 chân <b>SYSBOOT[4:0]</b> để biết lần lượt thử nạp bootloader từ đâu. Trên BBB, các chân này được điện trở cố định giá trị; nút S2 kéo một chân xuống thấp.</p>
${table(['SYSBOOT[4:0]', 'Khi nào', 'Thứ tự thử'], [
  ['11100', 'Bình thường', 'MMC1 (eMMC) → MMC0 (thẻ µSD) → UART0 → USB0'],
  ['11000', 'Giữ S2 lúc cấp nguồn', 'SPI0 → MMC0 (thẻ µSD) → USB0 → UART0']
])}
<p>Chip còn hỗ trợ boot từ NAND, NOR, Ethernet… nhưng BBB chỉ nối dây cho các nguồn trên. Giá trị SYSBOOT đo được ở các chân P8.45, P8.44, P8.43, P8.41, P8.40 (đó là lý do không được nối linh kiện kéo các chân này lên/xuống khi cấp nguồn).</p>
${fig(FIGS.bootS2(), 'Giữ S2 khi cấp nguồn để thẻ µSD được thử trước eMMC.')}

<h2 id="eb-spl">Bước 2: Vì sao cần MLO (SPL)?</h2>
<p>ROM code không biết board của bạn dùng loại RAM DDR nào, chạy tần số bao nhiêu, thông số timing ra sao. Mỗi board một khác. Nên ROM không thể nạp thẳng U-Boot (vài trăm KB) vào DDR. Nó chỉ nạp một chương trình nhỏ vào <b>SRAM nội</b> 128 KB trong chip:</p>
${defs([
  ['SPL (Secondary Program Loader)', 'Bản U-Boot thu nhỏ, đủ để khởi tạo clock, PMIC, <b>DDR3</b> của board, rồi nạp U-Boot đầy đủ vào DDR. Trên AM335x file này tên <code>MLO</code> (có thêm header mà ROM yêu cầu).'],
  ['U-Boot', 'Bootloader đầy đủ: có dấu nhắc lệnh, đọc thẻ nhớ, mạng, USB, chạy script, nạp kernel và device tree vào DDR, truyền bootargs, nhảy vào kernel.']
])}
<p>Trên thẻ µSD, ROM tìm <code>MLO</code> theo hai cách: file tên MLO trong phân vùng đầu tiên định dạng FAT có cờ boot, hoặc ở các vị trí cố định ngay đầu thẻ (offset 128 KB). Image Debian của BeagleBoard dùng cách thứ hai; repo dùng cách thứ nhất cho dễ thay file.</p>

<h2 id="eb-uboot">Bước 3: U-Boot nạp kernel</h2>
${steps([
  'U-Boot chạy, đếm ngược vài giây (<code>bootdelay</code>). Nhấn phím bất kỳ trên terminal serial để dừng lại ở dấu nhắc <code>=&gt;</code>.',
  'Không ai bấm: U-Boot chạy lệnh trong biến <code>bootcmd</code>. Với cấu hình AM335x, nó tìm <code>uEnv.txt</code> (chạy <code>uenvcmd</code> nếu có), rồi tìm theo chuẩn "distro boot" file <code>extlinux/extlinux.conf</code> hoặc <code>boot.scr</code>.',
  'Nạp <b>zImage</b> (kernel nén) vào DDR ở <code>loadaddr</code> (0x82000000) và <b>dtb</b> ở <code>fdtaddr</code> (0x88000000).',
  'Đặt <code>bootargs</code> (dòng lệnh cho kernel), gọi <code>bootz $\{loadaddr} - $\{fdtaddr}</code>: kernel bắt đầu chạy.'
])}
${sh(String.raw`=> version                       # phiên bản U-Boot
=> printenv bootcmd              # lệnh boot mặc định
=> printenv loadaddr fdtaddr     # địa chỉ nạp kernel và dtb
=> mmc list                      # OMAP SD/MMC: 0 (thẻ), OMAP SD/MMC: 1 (eMMC)
=> ls mmc 0:1 /                  # liệt kê file phân vùng 1 của thẻ
=> help                          # danh sách lệnh`, 'Thử ở dấu nhắc U-Boot (qua cáp serial)')}

<h2 id="eb-log">Đọc log boot trên cổng serial</h2>
${code(String.raw`U-Boot SPL 2022.04-… (…)                     ← MLO chạy trong SRAM
Trying to boot from MMC1                        ← SPL tìm U-Boot trên thẻ/eMMC
U-Boot 2022.04-…                                ← U-Boot đầy đủ, đã chạy trong DDR
DRAM:  512 MiB
Hit any key to stop autoboot:  2                ← nhấn phím để vào dấu nhắc
… Loading Environment / uEnv.txt …
Starting kernel ...                             ← từ đây là log của kernel
[    0.000000] Booting Linux on physical CPU 0x0
[    0.000000] Linux version 6.1.x-ti … (gcc …)
[    0.000000] Kernel command line: console=ttyS0,115200n8 root=/dev/mmcblk0p3 ro rootfstype=ext4 rootwait …
[    …       ] VFS: Mounted root (ext4 filesystem) readonly on device 179:3.
[    …       ] Run /sbin/init as init process
Debian GNU/Linux 12 BeagleBone ttyS0
BeagleBone login:`, 'Log boot (rút gọn, số phiên bản trên board bạn sẽ khác)', 'text')}
<p>Khi board không lên, dòng cuối cùng in ra cho biết hỏng ở giai đoạn nào: không có gì (ROM không tìm thấy MLO, hoặc nối sai cáp), dừng ở U-Boot (không tìm thấy kernel/dtb), dừng sau "Starting kernel" (sai dtb, sai <code>console=</code>), "VFS: Unable to mount root fs" (sai <code>root=</code>).</p>

<h2 id="eb-uenv">uEnv.txt: biến môi trường cho U-Boot</h2>
<p>File văn bản, mỗi dòng <code>tên=giá trị</code>. U-Boot "import" vào môi trường, rồi chạy <code>uenvcmd</code> nếu có. Bản của repo (boot từ thẻ SD), cập nhật cho kernel hiện nay:</p>
${code(String.raw`bootargs=console=ttyS0,115200n8 root=/dev/mmcblk0p2 rw rootfstype=ext4 rootwait
loadkernel=load mmc 0:1 $\{loadaddr} zImage
loadfdt=load mmc 0:1 $\{fdtaddr} am335x-boneblack.dtb
uenvcmd=echo Booting from microSD ...; run loadkernel; run loadfdt; bootz $\{loadaddr} - $\{fdtaddr}`, 'uEnv.txt (phân vùng 1, FAT)', 'text')}
${defs([
  ['<code>load mmc 0:1 addr file</code>', 'Đọc <code>file</code> từ thiết bị mmc 0 (thẻ µSD), phân vùng 1, vào địa chỉ RAM <code>addr</code>.'],
  ['<code>console=ttyS0,115200n8</code>', 'Console kernel ở UART0, 115200 baud, 8 bit, không parity. Repo viết <code>ttyO0</code>: tên cũ, kernel hiện nay không có nữa, sẽ không thấy log.'],
  ['<code>root=/dev/mmcblk0p2 rootwait</code>', 'Root filesystem ở phân vùng 2 của thẻ; <code>rootwait</code>: đợi thẻ sẵn sàng thay vì báo lỗi ngay.'],
  ['<code>bootz kernel - dtb</code>', 'Dấu <code>-</code> ở giữa: không có initramfs.']
])}
<p>Image Debian của BeagleBoard dùng <code>/boot/uEnv.txt</code> trên phân vùng root với các biến riêng (<code>uname_r</code>, <code>uboot_overlay_addrN</code>…) mà U-Boot của họ hiểu; bạn đã dùng ở bài <a href="#hw-dt">Device tree trên image mới</a>.</p>

<h2 id="eb-rfs">Root filesystem và initramfs</h2>
${defs([
  ['Root filesystem (rootfs)', 'Cây thư mục <code>/</code> mà kernel mount sau khi khởi động: <code>/bin</code>, <code>/sbin</code>, <code>/etc</code>, <code>/lib</code> (thư viện C, module kernel), <code>/dev</code>, <code>/proc</code>, <code>/sys</code>… theo chuẩn FHS. Kernel chạy chương trình đầu tiên là <code>/sbin/init</code>.'],
  ['initramfs', 'Một rootfs nhỏ đóng gói <code>cpio</code>, được nạp vào RAM cùng kernel. Dùng để nạp driver hoặc mở khóa ổ đĩa trước khi mount rootfs thật, hoặc làm rootfs luôn cho hệ thống siêu nhỏ (repo dùng cách này để boot qua UART/TFTP).']
])}
${sh(String.raw`# đóng gói một thư mục rootfs thành initramfs (trên PC)
cd ~/bbb/rootfs
find . | cpio -H newc -o --owner=root:root | gzip > ../initramfs.cpio.gz
# U-Boot: nạp vào $\{rdaddr}, rồi
# => bootz $\{loadaddr} $\{rdaddr}:$\{filesize} $\{fdtaddr}`, 'Tạo initramfs')}
<p>Repo dùng <code>mkimage -T ramdisk</code> để bọc initramfs cho lệnh <code>bootm</code>. Với <code>bootz</code>, U-Boot nhận thẳng file cpio.gz kèm kích thước nên không cần bước này.</p>

<h2 id="eb-ch">Thử thách (từ repo, đã cập nhật)</h2>
${table(['#', 'Đề bài', 'Gợi ý'], [
  ['1', 'Viết uEnv.txt để nạp kernel và dtb từ <b>thẻ µSD</b> (MMC0), không lấy từ eMMC.', '<code>load mmc 0:1</code> thay vì <code>mmc 1:…</code>; kiểm tra bằng <code>ls mmc 0:1</code>'],
  ['3', 'Viết uEnv.txt "chung": thử eMMC, không có thì thẻ SD, không có nữa thì TFTP.', '<code>if load mmc 1:1 … ; then …; elif load mmc 0:1 …; then …; else run nettftp; fi</code>'],
  ['4', 'Tăng thời gian chờ ở U-Boot từ 2 lên 10 giây.', 'Nhanh: <code>setenv bootdelay 10; saveenv</code>. Gốc: <code>make menuconfig</code> → Boot options → <code>CONFIG_BOOTDELAY</code>, build lại U-Boot']
])}
`,
  prac: {
    quiz: [
      { q: 'BBB đang có Debian trong eMMC. Không giữ S2, ROM thử nguồn nào đầu tiên?', a: ['Thẻ µSD (MMC0)', 'eMMC (MMC1)', 'UART0', 'SPI0'], ok: 1 },
      { q: 'Tại sao ROM code không nạp thẳng U-Boot vào DDR?', a: ['Vì ROM không biết loại DDR và thông số của từng board nên chưa khởi tạo được DDR', 'Vì U-Boot quá nhỏ', 'Vì DDR chỉ đọc', 'Vì thiếu thẻ nhớ'], ok: 0 },
      { q: 'Log dừng ở "Starting kernel ..." và không in gì nữa. Nghi ngờ đầu tiên?', a: ['Sai mật khẩu', 'console= sai (vd ttyO0) hoặc dtb không khớp', 'Thiếu thư viện C', 'Thẻ nhớ đầy'], ok: 1 },
      { q: 'Trong "bootz ${loadaddr} - ${fdtaddr}", dấu - nghĩa là gì?', a: ['Trừ hai địa chỉ', 'Không có initramfs', 'Bỏ qua dtb', 'Chạy ở chế độ an toàn'], ok: 1 },
      { q: '"VFS: Unable to mount root fs" nghĩa là?', a: ['Kernel đã chạy nhưng không tìm thấy hoặc không đọc được rootfs ở root=…', 'U-Boot lỗi', 'Thiếu MLO', 'Sai baudrate'], ok: 0 }
    ],
    order: [
      { title: 'Thứ tự các giai đoạn boot', items: ['ROM code đọc SYSBOOT', 'ROM nạp MLO vào SRAM nội', 'SPL khởi tạo DDR, nạp U-Boot', 'U-Boot đọc uEnv.txt / extlinux.conf', 'bootz: kernel giải nén và chạy', 'Kernel mount rootfs, chạy /sbin/init'] }
    ],
    cards: [
      { q: 'SPL là gì, vì sao AM335x cần nó?', a: '<p>Secondary Program Loader: bootloader giai đoạn 1 đủ nhỏ để chạy trong SRAM nội 128 KB. Nó khởi tạo clock, PMIC và DDR theo đúng board rồi nạp U-Boot đầy đủ vào DDR. ROM code chung cho mọi board nên không tự làm được việc này.</p>', lv: 'trung bình' },
      { q: 'initramfs khác root filesystem thường thế nào?', a: '<p>initramfs là kho cpio nạp vào RAM cùng kernel, được giải nén thành rootfs tạm thời trước khi mount rootfs thật (có thể chứa driver, script mở khóa, fsck). Rootfs thường nằm trên thiết bị lưu trữ hoặc NFS.</p>' },
      { q: 'Kể 4 tham số bootargs hay dùng.', a: '<p><code>console=ttyS0,115200n8</code>, <code>root=/dev/mmcblk0p2</code> (hoặc <code>/dev/nfs</code>), <code>rootwait</code>, <code>rw/ro</code>, <code>init=</code>, <code>ip=</code> và <code>nfsroot=</code> khi boot qua mạng, <code>loglevel=</code>.</p>' }
    ]
  }
});

/* ======================================================================= */
NEW.push({
  id: 'el-build', part: PART, title: 'Tự build U-Boot và kernel, chuẩn bị thẻ',
  sub: 'Cross-compile U-Boot và kernel mới nhất trên PC, chia phân vùng thẻ µSD bằng dòng lệnh và boot board bằng những gì tự build.',
  html: () => `
${toc([['bu-tool', 'Toolchain'], ['bu-uboot', 'U-Boot'], ['bu-kernel', 'Kernel'], ['bu-sd', 'Chia thẻ'], ['bu-boot', 'Boot thử'], ['bu-err', 'Lỗi hay gặp']])}
${warn('Dùng thẻ nhớ riêng', '<p>Bài này xóa sạch thẻ µSD. Dùng thẻ khác với thẻ đang chứa Debian bạn dùng hằng ngày, và luôn kiểm tra tên thiết bị bằng <code>lsblk</code> trước khi ghi.</p>')}
<h2 id="bu-tool">Bước 1: Toolchain và gói cần thiết (PC Ubuntu)</h2>
${sh(String.raw`sudo apt update
sudo apt install -y gcc-arm-linux-gnueabihf build-essential git bison flex bc \
     libssl-dev libncurses-dev u-boot-tools device-tree-compiler swig python3-dev \
     python3-setuptools libgnutls28-dev lzop cpio rsync
arm-linux-gnueabihf-gcc --version
mkdir -p ~/bbb && cd ~/bbb`, 'Trên PC')}
<p><code>arm-linux-gnueabihf-</code> là <b>tiền tố</b> tên công cụ: arm (kiến trúc), linux (hệ điều hành đích), gnueabihf (ABI dùng FPU phần cứng). Mọi lệnh build dưới đây truyền nó qua biến <code>CROSS_COMPILE</code>.</p>

<h2 id="bu-uboot">Bước 2: Build U-Boot</h2>
${sh(String.raw`cd ~/bbb
git clone https://source.denx.de/u-boot/u-boot.git
cd u-boot
git tag -l 'v20*' | grep -v rc | tail -n 3        # xem các bản phát hành mới nhất
git checkout v2025.01                              # thay bằng tag mới nhất bạn thấy
export CROSS_COMPILE=arm-linux-gnueabihf-
make distclean
make am335x_evm_defconfig                          # cấu hình chung cho AM335x, có BBB
make menuconfig                                    # (tùy chọn) vd Boot options → bootdelay
make -j"$(nproc)"
ls -l MLO u-boot.img                               # hai file cần chép vào thẻ`, 'Trên PC')}
${note('Ghi chú của repo dùng am335x_boneblack_defconfig', '<p>Cấu hình riêng cho BBB đã được gộp vào <code>am335x_evm_defconfig</code> từ lâu: U-Boot đọc EEPROM trên board để biết đang chạy trên BBB, BeagleBone White hay EVM và chọn dtb tương ứng (<code>findfdt</code>). Nếu build lỗi thiếu gói Python/SSL, cài thêm theo thông báo rồi <code>make</code> lại.</p>')}

<h2 id="bu-kernel">Bước 3: Build kernel</h2>
${sh(String.raw`cd ~/bbb
git clone --depth 1 -b linux-6.12.y https://git.kernel.org/pub/scm/linux/kernel/git/stable/linux.git
cd linux
export ARCH=arm CROSS_COMPILE=arm-linux-gnueabihf-
make omap2plus_defconfig                 # cấu hình chung cho chip TI OMAP/AM335x
make menuconfig                          # (tùy chọn) bật thêm driver
make -j"$(nproc)" zImage dtbs modules
ls -l arch/arm/boot/zImage
find arch/arm/boot/dts -name 'am335x-boneblack.dtb'`, 'Trên PC: kernel mainline (LTS)')}
${table(['Lựa chọn', 'Khi nào'], [
  ['Kernel mainline LTS (ở trên) + <code>omap2plus_defconfig</code>', 'Học, tự dựng hệ thống nhỏ: sạch, mới, tài liệu chuẩn. Chọn nhánh LTS mới nhất ở <a href="https://www.kernel.org/" target="_blank" rel="noopener">kernel.org</a> (6.12 là ví dụ).'],
  ['Kernel của BeagleBoard (<a href="https://github.com/beagleboard/linux" target="_blank" rel="noopener">github.com/beagleboard/linux</a>) + <code>bb.org_defconfig</code>', 'Muốn đầy đủ overlay, cape, driver giống image Debian chính thức. Cách build và cài vào image Debian: <a href="#hw-cross">Cross-compile và tự build kernel</a>.']
])}
<p>Từ kernel 6.5, file dts của ARM nằm theo hãng: <code>arch/arm/boot/dts/ti/omap/am335x-boneblack.dts</code>. Ghi chú của repo dùng <code>uImage LOADADDR=0x80008000</code>: kernel ARM hiện nay build kiểu đa nền tảng, dùng <code>zImage</code> với <code>bootz</code>.</p>

<h2 id="bu-sd">Bước 4: Chia phân vùng thẻ µSD bằng dòng lệnh</h2>
${sh(String.raw`lsblk -p                                   # tìm thẻ, ví dụ /dev/sdb (KHÔNG phải ổ cứng của bạn)
export DISK=/dev/sdb
sudo umount $\{DISK}?* 2>/dev/null
sudo wipefs -a $\{DISK}
# phân vùng 1: FAT32 64 MB, có cờ boot; phân vùng 2: ext4, phần còn lại
printf 'label: dos\n,64M,c,*\n,,L\n' | sudo sfdisk $\{DISK}
sudo mkfs.vfat -F 32 -n BOOT $\{DISK}1
sudo mkfs.ext4 -L rootfs $\{DISK}2
sudo mkdir -p /mnt/boot /mnt/rootfs
sudo mount $\{DISK}1 /mnt/boot
sudo mount $\{DISK}2 /mnt/rootfs`, 'Trên PC')}
${sh(String.raw`cd ~/bbb
sudo cp u-boot/MLO u-boot/u-boot.img /mnt/boot/          # MLO phải chép trước
sudo cp linux/arch/arm/boot/zImage /mnt/boot/
sudo cp "$(find linux/arch/arm/boot/dts -name am335x-boneblack.dtb)" /mnt/boot/
cat > /tmp/uEnv.txt <<'EOF'
bootargs=console=ttyS0,115200n8 root=/dev/mmcblk0p2 rw rootfstype=ext4 rootwait
uenvcmd=load mmc 0:1 $\{loadaddr} zImage; load mmc 0:1 $\{fdtaddr} am335x-boneblack.dtb; bootz $\{loadaddr} - $\{fdtaddr}
EOF
sudo cp /tmp/uEnv.txt /mnt/boot/
# phân vùng 2: rootfs (bài Root filesystem tự dựng bằng BusyBox, hoặc giải nén rootfs Buildroot/Debian vào đây)
sudo make -C linux ARCH=arm CROSS_COMPILE=arm-linux-gnueabihf- INSTALL_MOD_PATH=/mnt/rootfs modules_install
sync; sudo umount /mnt/boot /mnt/rootfs`, 'Chép file vào thẻ')}

<h2 id="bu-boot">Bước 5: Boot thử</h2>
${steps([
  'Cắm thẻ vào BBB (đang tắt), mở terminal serial 115200.',
  'Giữ S2, cấp nguồn, nhả S2 sau vài giây.',
  'Log phải hiện <code>U-Boot SPL</code> và <code>U-Boot</code> với <b>ngày build hôm nay</b>: chứng tỏ đang chạy U-Boot bạn vừa build.',
  'Nếu rootfs chưa có, kernel sẽ dừng ở <code>Kernel panic … No working init found</code> hoặc <code>Unable to mount root fs</code>. Bình thường: bài <a href="#el-rootfs">Root filesystem</a> sẽ dựng rootfs.',
  'Nếu U-Boot không chạy uEnv.txt (tùy phiên bản và cấu hình, xem log có dòng "Loaded env from uEnv.txt" không), hoặc muốn gõ lệnh tay: nhấn phím khi U-Boot đếm ngược, rồi thử <code>load mmc 0:1 $\{loadaddr} zImage</code>, <code>load mmc 0:1 $\{fdtaddr} am335x-boneblack.dtb</code>, <code>bootz $\{loadaddr} - $\{fdtaddr}</code>.'
])}

<h2 id="bu-err">Lỗi hay gặp</h2>
${table(['Triệu chứng', 'Nguyên nhân', 'Cách sửa'], [
  ['Terminal không hiện gì, 4 LED không sáng', 'ROM không tìm thấy MLO: phân vùng 1 không phải FAT, thiếu cờ boot, quên giữ S2', '<code>sudo fdisk -l $DISK</code> kiểm tra kiểu c (W95 FAT32 LBA) và dấu *'],
  ['Có U-Boot nhưng "Wrong Image Format" hay "Bad Linux ARM zImage magic"', 'Nạp nhầm file hoặc dùng bootm với zImage', 'Dùng <code>bootz</code> với zImage'],
  ['Dừng sau "Starting kernel ..."', '<code>console=ttyO0</code>, dtb không phải của BBB', '<code>console=ttyS0,115200n8</code>; kiểm tra tên dtb'],
  ['"Unable to mount root fs on unknown-block(179,2)"', 'Phân vùng 2 trống hoặc thiếu driver ext4', 'Dựng rootfs (bài Root filesystem); omap2plus_defconfig có sẵn ext4'],
  ['Lỗi build U-Boot về Python, SWIG, OpenSSL', 'Thiếu gói phát triển trên PC', 'Cài các gói ở bước 1']
])}
`,
  prac: {
    quiz: [
      { q: 'Biến CROSS_COMPILE=arm-linux-gnueabihf- dùng để làm gì?', a: ['Chọn kiến trúc trong cây nguồn', 'Tiền tố gắn vào tên gcc, ld, objcopy… để gọi đúng công cụ cross', 'Bật debug', 'Chọn file dtb'], ok: 1 },
      { q: 'Cấu hình U-Boot hiện nay cho BBB là?', a: ['am335x_boneblack_defconfig', 'am335x_evm_defconfig', 'bb.org_defconfig', 'omap2plus_defconfig'], ok: 1, why: 'bb.org_defconfig và omap2plus_defconfig là cấu hình kernel, không phải U-Boot.' },
      { q: 'Phân vùng 1 của thẻ boot cần gì để ROM tìm thấy MLO?', a: ['ext4', 'FAT, có cờ boot, MLO nằm ở gốc', 'NTFS', 'Không cần phân vùng'], ok: 1 },
      { q: 'Lệnh nào cài module kernel vừa build vào rootfs trên thẻ?', a: ['make modules_install INSTALL_MOD_PATH=/mnt/rootfs', 'cp *.ko /mnt/boot', 'insmod -a', 'depmod /mnt'], ok: 0 }
    ],
    order: [
      { title: 'Build và boot bằng U-Boot tự build', items: ['Cài gcc-arm-linux-gnueabihf', 'make am335x_evm_defconfig && make', 'make omap2plus_defconfig && make zImage dtbs modules', 'Chia thẻ: FAT32 (boot) + ext4', 'Chép MLO, u-boot.img, zImage, dtb, uEnv.txt', 'Giữ S2, cấp nguồn, xem log serial'] }
    ],
    cards: [
      { q: 'defconfig, menuconfig, .config liên quan thế nào?', a: '<p><code>make xxx_defconfig</code> sinh file <code>.config</code> từ cấu hình mẫu; <code>menuconfig</code> sửa <code>.config</code> qua giao diện chữ; build đọc <code>.config</code>. <code>make savedefconfig</code> rút gọn lại thành defconfig để lưu vào git.</p>' },
      { q: 'zImage, Image, uImage khác nhau thế nào?', a: '<p>Image: kernel chưa nén. zImage: kernel nén kèm đoạn tự giải nén (ARM 32 bit, nạp bằng bootz). uImage: zImage bọc thêm header U-Boot cũ có địa chỉ nạp cố định (bootm), không hợp với kernel đa nền tảng.</p>', lv: 'trung bình' }
    ]
  }
});

/* ======================================================================= */
NEW.push({
  id: 'el-net', part: PART, title: 'Boot qua mạng: TFTP và NFS',
  sub: 'Kernel và dtb tải qua TFTP, root filesystem nằm trên PC qua NFS: sửa file trên PC là board thấy ngay, không phải tháo thẻ.',
  html: () => `
${toc([['en-why', 'Vì sao'], ['en-net', 'Nối mạng'], ['en-tftp', 'TFTP server'], ['en-nfs', 'NFS server'], ['en-uboot', 'Lệnh U-Boot'], ['en-uenv', 'Tự động bằng uEnv'], ['en-uart', 'Boot qua UART']])}
<h2 id="en-why">Vì sao boot qua mạng?</h2>
<p>Khi phát triển kernel và rootfs, mỗi lần sửa phải tháo thẻ, chép, cắm lại rất mất thời gian. Boot qua mạng: U-Boot tải <code>zImage</code> và dtb từ PC bằng <b>TFTP</b>, kernel mount rootfs nằm trên PC bằng <b>NFS</b>. Build xong trên PC, nhấn reset là board chạy bản mới.</p>
${fig(FIGS.connect(), 'Dùng dây mạng nối thẳng PC ↔ BBB (hoặc cùng switch). Cáp serial để gõ lệnh U-Boot. Thẻ µSD chỉ cần chứa MLO, u-boot.img và uEnv.txt.')}

<h2 id="en-net">Bước 1: Đặt IP tĩnh cho card mạng PC</h2>
${sh(String.raw`ip -br link                          # tìm card Ethernet nối với BBB, ví dụ enp3s0
sudo nmcli con add type ethernet ifname enp3s0 con-name bbb ipv4.method manual ipv4.addresses 192.168.7.1/24
sudo nmcli con up bbb
ip -br addr show enp3s0              # 192.168.7.1/24`, 'Trên PC (giống địa chỉ trong uEnv-nfs.txt của repo)')}
<p>Nếu PC cũng đang dùng mạng 192.168.7.x qua cáp USB tới board, đổi dải khác (vd 192.168.50.1 cho PC, 192.168.50.2 cho board) và sửa theo trong các lệnh dưới.</p>

<h2 id="en-tftp">Bước 2: TFTP server</h2>
${sh(String.raw`sudo apt install -y tftpd-hpa
cat /etc/default/tftpd-hpa           # TFTP_DIRECTORY="/srv/tftp"
sudo mkdir -p /srv/tftp
sudo cp ~/bbb/linux/arch/arm/boot/zImage /srv/tftp/
sudo cp "$(find ~/bbb/linux/arch/arm/boot/dts -name am335x-boneblack.dtb)" /srv/tftp/
sudo systemctl restart tftpd-hpa
# thử từ chính PC
sudo apt install -y tftp-hpa && tftp 192.168.7.1 -c get zImage /tmp/z && ls -l /tmp/z`, 'Trên PC')}
<p>Repo cài <code>xinetd</code> + <code>tftpd</code> và thư mục <code>/var/lib/tftpboot</code>. <code>tftpd-hpa</code> là cách chuẩn hiện nay: một gói, chạy bằng systemd, thư mục mặc định <code>/srv/tftp</code>.</p>

<h2 id="en-nfs">Bước 3: NFS server chứa rootfs</h2>
${sh(String.raw`sudo apt install -y nfs-kernel-server
sudo mkdir -p /srv/nfs/bbb
# chép rootfs vào đây (bài sau: BusyBox; hoặc giải nén rootfs.tar của Buildroot)
echo '/srv/nfs/bbb 192.168.7.0/24(rw,sync,no_root_squash,no_subtree_check)' | sudo tee -a /etc/exports
sudo exportfs -ra
sudo exportfs -v                     # phải thấy /srv/nfs/bbb`, 'Trên PC')}
${defs([
  ['<code>no_root_squash</code>', 'Cho root trên board là root thật trên thư mục NFS (cần để init tạo file trong /dev, /tmp…). Chỉ dùng trong mạng nội bộ.'],
  ['<code>192.168.7.0/24</code>', 'Chỉ máy trong dải này được mount.']
])}

<h2 id="en-uboot">Bước 4: Gõ tay ở dấu nhắc U-Boot</h2>
${sh(String.raw`=> setenv ipaddr 192.168.7.2
=> setenv serverip 192.168.7.1
=> ping $\{serverip}                    # "host 192.168.7.1 is alive"
=> tftp $\{loadaddr} zImage
=> tftp $\{fdtaddr} am335x-boneblack.dtb
=> setenv bootargs console=ttyS0,115200n8 root=/dev/nfs rw nfsroot=$\{serverip}:/srv/nfs/bbb,v3,tcp ip=$\{ipaddr}:$\{serverip}::255.255.255.0::eth0:off rootwait
=> bootz $\{loadaddr} - $\{fdtaddr}`, 'Trên BBB (qua serial), U-Boot dùng cổng Ethernet')}
${note('Khác với repo', '<p>uEnv-nfs.txt của repo dùng <code>bootm</code> với uImage, <code>ttyO0</code> và <code>nfsroot=…,nolock,v3,wsize=1024,rsize=1024</code>. Ubuntu hiện nay tắt NFS v2, kernel mới mặc định dùng NFS v3 trở lên; thêm <code>v3,tcp</code> cho chắc. Kernel phải bật <code>CONFIG_ROOT_NFS</code> và <code>CONFIG_IP_PNP</code> (omap2plus_defconfig đã bật).</p>')}

<h2 id="en-uenv">Bước 5: Tự động bằng uEnv.txt (thử thách 2 của repo)</h2>
${code(String.raw`ipaddr=192.168.7.2
serverip=192.168.7.1
rootpath=/srv/nfs/bbb
loadtftp=echo Booting from network ...; tftp $\{loadaddr} zImage; tftp $\{fdtaddr} am335x-boneblack.dtb
netargs=setenv bootargs console=ttyS0,115200n8 root=/dev/nfs rw nfsroot=$\{serverip}:$\{rootpath},v3,tcp ip=$\{ipaddr}:$\{serverip}::255.255.255.0::eth0:off rootwait
uenvcmd=setenv autoload no; run loadtftp; run netargs; bootz $\{loadaddr} - $\{fdtaddr}`, 'uEnv.txt trên phân vùng FAT của thẻ (bản cập nhật của uEnv-nfs.txt)', 'text')}
<p>Từ giờ: sửa kernel → <code>make zImage</code> → chép vào <code>/srv/tftp</code> → nhấn S1 (reset). Sửa rootfs → sửa thẳng trong <code>/srv/nfs/bbb</code>, board thấy ngay.</p>

<h2 id="en-uart">Boot qua UART (không có thẻ nhớ)</h2>
<p>Khi thẻ và eMMC đều không có bootloader, ROM sẽ thử <b>UART0</b>: nó gửi ký tự <code>C</code> liên tục trên cổng serial và chờ nhận <code>u-boot-spl.bin</code> theo giao thức XMODEM. Đây là cách cứu board "chết hẳn".</p>
${sh(String.raw`sudo apt install -y lrzsz
# ROM đang gửi "CCCC…" trên /dev/ttyUSB0 (thẻ rút ra, eMMC trống hoặc giữ S2):
sx -kb ~/bbb/u-boot/spl/u-boot-spl.bin < /dev/ttyUSB0 > /dev/ttyUSB0
# SPL tiếp tục xin u-boot.img qua YMODEM:
sb -kb ~/bbb/u-boot/u-boot.img < /dev/ttyUSB0 > /dev/ttyUSB0
picocom -b 115200 /dev/ttyUSB0       # dấu nhắc U-Boot; từ đây dùng tftp như trên`, 'Trên PC')}
<p>U-Boot phải được build với hỗ trợ boot SPL qua UART (<code>CONFIG_SPL_YMODEM_SUPPORT</code>); kiểm tra trong <code>menuconfig</code> nếu SPL không xin file tiếp. Các bước có thể cần thử vài lần cho đúng thời điểm.</p>
`,
  prac: {
    quiz: [
      { q: 'TFTP dùng để làm gì trong boot qua mạng?', a: ['U-Boot tải zImage và dtb từ PC', 'Kernel mount rootfs', 'Đăng nhập ssh', 'Đồng bộ giờ'], ok: 0 },
      { q: 'bootargs nào cho kernel mount rootfs qua NFS?', a: ['root=/dev/mmcblk0p2', 'root=/dev/nfs nfsroot=serverip:/srv/nfs/bbb ip=…', 'root=tftp', 'init=/nfs'], ok: 1 },
      { q: 'Thư mục mặc định của tftpd-hpa?', a: ['/var/lib/tftpboot', '/srv/tftp', '/tftp', '/boot'], ok: 1 },
      { q: 'Board không còn bootloader ở thẻ lẫn eMMC. ROM thử gì tiếp theo trên BBB?', a: ['UART0 (XMODEM) và USB0', 'Wi-Fi', 'Không gì cả', 'HDMI'], ok: 0 }
    ],
    cards: [
      { q: 'Lợi ích của rootfs qua NFS khi phát triển?', a: '<p>Sửa file trên PC là board thấy ngay, không tháo thẻ; dung lượng không giới hạn bởi thẻ; dễ dùng gdbserver và chép kết quả. Nhược: phụ thuộc mạng, chậm hơn khi I/O nhiều, không dùng cho sản phẩm.</p>' },
      { q: 'Tham số ip= của kernel có dạng gì?', a: '<p><code>ip=&lt;client-ip&gt;:&lt;server-ip&gt;:&lt;gw-ip&gt;:&lt;netmask&gt;:&lt;hostname&gt;:&lt;device&gt;:&lt;autoconf&gt;</code>, ví dụ <code>ip=192.168.7.2:192.168.7.1::255.255.255.0::eth0:off</code>, hoặc <code>ip=dhcp</code>.</p>', lv: 'trung bình' }
    ]
  }
});

/* ======================================================================= */
NEW.push({
  id: 'el-rootfs', part: PART, title: 'Root filesystem: BusyBox, init script và Buildroot',
  sub: 'Dựng một rootfs vài MB bằng BusyBox và script khởi động của repo, rồi để Buildroot dựng tự động cả toolchain, kernel, rootfs.',
  html: () => `
${toc([['rf-bb', 'Build BusyBox'], ['rf-dir', 'Cây thư mục'], ['rf-init', 'inittab, rcS'], ['rf-repo', 'Script của repo'], ['rf-ssh', 'SSH'], ['rf-br', 'Buildroot'], ['rf-ch', 'Thử thách']])}
<h2 id="rf-bb">Bước 1: Build BusyBox</h2>
<p><b>BusyBox</b> gói hàng trăm lệnh Unix (sh, ls, cat, mount, ifconfig, init…) vào một file thực thi duy nhất; mỗi lệnh là một liên kết tới nó. Rất hợp cho hệ thống nhỏ.</p>
${sh(String.raw`cd ~/bbb
# lấy bản mới nhất ở https://busybox.net/downloads/ (ví dụ 1.37.0)
wget https://busybox.net/downloads/busybox-1.37.0.tar.bz2
tar xf busybox-1.37.0.tar.bz2 && cd busybox-1.37.0
export ARCH=arm CROSS_COMPILE=arm-linux-gnueabihf-
make defconfig
make menuconfig        # Settings → [*] Build static binary (no shared libs)
make -j"$(nproc)"
make CONFIG_PREFIX=$HOME/bbb/rootfs install
file ~/bbb/rootfs/bin/busybox          # ELF 32-bit LSB executable, ARM, statically linked`, 'Trên PC')}
<p>Build <b>tĩnh</b> (static) để khỏi phải chép thư viện C vào rootfs. Nếu <code>make</code> báo lỗi ở applet <code>tc</code> với header kernel mới, tắt nó trong menuconfig (Networking Utilities → tc) rồi build lại.</p>

<h2 id="rf-dir">Bước 2: Hoàn thiện cây thư mục</h2>
${sh(String.raw`cd ~/bbb/rootfs
mkdir -p dev proc sys tmp root etc/init.d lib/modules mnt var/log run
sudo mknod -m 600 dev/console c 5 1      # cần cho những dòng log đầu tiên
sudo mknod -m 666 dev/null c 1 3
# module kernel (nếu kernel build với module)
sudo make -C ~/bbb/linux ARCH=arm CROSS_COMPILE=arm-linux-gnueabihf- INSTALL_MOD_PATH=$HOME/bbb/rootfs modules_install
ls`, 'Trên PC')}
${table(['Thư mục', 'Chứa gì'], [
  ['<code>/bin</code>, <code>/sbin</code>, <code>/usr</code>', 'Lệnh (ở đây là liên kết tới busybox)'],
  ['<code>/etc</code>', 'Cấu hình: inittab, init.d, fstab, passwd, network/interfaces'],
  ['<code>/dev</code>', 'File thiết bị; kernel tự điền nếu mount devtmpfs, <code>mdev</code> bổ sung'],
  ['<code>/proc</code>, <code>/sys</code>', 'Hệ thống file ảo của kernel: tiến trình, sysfs (driver, thiết bị)'],
  ['<code>/lib</code>', 'Thư viện dùng chung, <code>/lib/modules/&lt;phiên bản&gt;</code>'],
  ['<code>/tmp</code>, <code>/run</code>, <code>/var</code>', 'Dữ liệu tạm và thay đổi khi chạy']
])}

<h2 id="rf-init">Bước 3: inittab và rcS</h2>
<p>Kernel chạy <code>/sbin/init</code> (của BusyBox). Init đọc <code>/etc/inittab</code>, chạy script khởi động rồi mở shell trên cổng serial:</p>
${sh(String.raw`cd ~/bbb/rootfs
cat > etc/inittab <<'EOF'
::sysinit:/etc/init.d/rcS
ttyS0::respawn:-/bin/sh
::ctrlaltdel:/sbin/reboot
::shutdown:/etc/init.d/rcK
::shutdown:/bin/umount -a -r
EOF
cat > etc/init.d/rcS <<'EOF'
#!/bin/sh
echo "Mounting proc, sys, dev"
mount -t proc proc /proc
mount -t sysfs sysfs /sys
mount -t devtmpfs devtmpfs /dev 2>/dev/null
mkdir -p /dev/pts && mount -t devpts devpts /dev/pts
mount -t tmpfs tmpfs /tmp
echo /sbin/mdev > /proc/sys/kernel/hotplug
mdev -s
# chạy các script S??* theo thứ tự số
for i in /etc/init.d/S??* ; do
    [ -x "$i" ] && "$i" start
done
EOF
chmod +x etc/init.d/rcS`, 'Trên PC: tạo file trong rootfs')}
<p>Đưa rootfs lên board: chép vào phân vùng ext4 của thẻ (<code>sudo cp -a ~/bbb/rootfs/. /mnt/rootfs/</code>) hoặc vào thư mục NFS (<code>sudo cp -a ~/bbb/rootfs/. /srv/nfs/bbb/</code>). Boot lên sẽ thấy dấu nhắc <code>/ #</code> trên serial.</p>

<h2 id="rf-repo">Script khởi động của repo</h2>
<p>Thư mục ${src2('scripts/etc/init.d/rcS', 'scripts/etc/init.d')} theo kiểu Buildroot: <code>rcS</code> chạy mọi script <code>S??*</code> với tham số <code>start</code> theo thứ tự số, <code>rcK</code> chạy ngược lại với <code>stop</code> khi tắt máy.</p>
${table(['Script', 'Làm gì khi start', 'Ghi chú'], [
  ['S01logging', 'Chạy <code>syslogd</code> và <code>klogd</code> nền bằng <code>start-stop-daemon</code>', 'Log ghi vào /var/log/messages'],
  ['S02module', '<code>modprobe g_ether</code>: biến cổng mini USB thành card mạng (usb0)', 'Kernel hiện nay: cần module <code>g_ether</code> (USB gadget) được build'],
  ['S40network', '<code>ifup -a</code> theo <code>/etc/network/interfaces</code>', 'Cần tạo file interfaces, ví dụ usb0 tĩnh 192.168.7.2'],
  ['S50sshd', 'Tạo khóa host (<code>ssh-keygen -A</code>) rồi chạy <code>sshd</code>', 'Cần OpenSSH hoặc Dropbear trong rootfs']
])}
${sh(String.raw`cd ~/bbb/rootfs
E=~/src/Embedded_Learning/BeagleBone_Linux_Course/third_party/EmbeddedLinuxBBB   # repo khóa học clone vào ~/src
cp $E/scripts/etc/init.d/S0* etc/init.d/
cp $E/scripts/etc/init.d/S40network etc/init.d/
chmod +x etc/init.d/S*
mkdir -p etc/network
cat > etc/network/interfaces <<'EOF'
auto lo
iface lo inet loopback

auto usb0
iface usb0 inet static
    address 192.168.7.2
    netmask 255.255.255.0
EOF`, 'Trên PC')}

<h2 id="rf-ssh">SSH vào rootfs tự dựng (thử thách 5)</h2>
<p>Ghi chú của repo cross-compile <b>Dropbear</b> (SSH server nhỏ) thành file tĩnh:</p>
${sh(String.raw`# tải bản mới nhất ở https://matt.ucc.asn.au/dropbear/dropbear.html
tar xf dropbear-*.tar.bz2 && cd dropbear-*/
./configure --host=arm-linux-gnueabihf --disable-zlib --prefix=/usr CC=arm-linux-gnueabihf-gcc
make PROGRAMS="dropbear dropbearkey dbclient scp" STATIC=1 -j"$(nproc)"
make PROGRAMS="dropbear dropbearkey dbclient scp" DESTDIR=$HOME/bbb/rootfs install
# trên board: tạo khóa và chạy
#   mkdir -p /etc/dropbear && dropbearkey -t ed25519 -f /etc/dropbear/dropbear_ed25519_host_key
#   dropbear -R
# trên PC: ssh root@192.168.7.2  (đặt mật khẩu root bằng passwd, cần /etc/passwd, /etc/shadow)`, 'Trên PC')}
<p>Repo tạo khóa <code>dss</code> và <code>rsa</code>; bản Dropbear mới đã bỏ DSS, dùng <code>ed25519</code> (hoặc <code>-R</code> để tự tạo khóa khi có kết nối đầu tiên).</p>

<h2 id="rf-br">Buildroot: tự động hóa tất cả</h2>
<p>Làm tay giúp hiểu từng mảnh. Khi làm sản phẩm, dùng <b>Buildroot</b>: một lệnh build cả toolchain, U-Boot, kernel, BusyBox, thư viện và ứng dụng, ra sẵn file ảnh thẻ nhớ.</p>
${sh(String.raw`cd ~/bbb
# lấy bản LTS mới nhất ở https://buildroot.org/download.html (vd 2025.02.x)
git clone https://gitlab.com/buildroot.org/buildroot.git && cd buildroot
git checkout 2025.02.x                 # thay bằng nhánh LTS mới nhất
make beaglebone_defconfig              # cấu hình có sẵn cho BeagleBone (cả BBB)
make menuconfig                        # Target packages: thêm dropbear, i2c-tools, libgpiod…
make -j"$(nproc)"                      # lần đầu 30–90 phút
ls output/images/                      # MLO u-boot.img zImage *.dtb rootfs.ext2 sdcard.img`, 'Trên PC')}
<p>Ghi <code>output/images/sdcard.img</code> vào thẻ bằng balenaEtcher hoặc <code>dd</code>, giữ S2 khi cấp nguồn. Đăng nhập <code>root</code> (không mật khẩu theo mặc định). Thư mục <code>output/target</code> là rootfs, dùng làm thư mục NFS được.</p>

<h2 id="rf-ch">Thử thách</h2>
${table(['#', 'Đề bài', 'Gợi ý'], [
  ['5', 'Thêm TFTP và SSH vào rootfs BusyBox để chép file giữa PC và board.', 'BusyBox có applet <code>tftp</code> (bật trong menuconfig); SSH dùng Dropbear như trên'],
  ['6', 'Build BusyBox <b>động</b> (không static) và chạy được ứng dụng C cross-compile động.', 'Chép thư viện C của toolchain vào <code>/lib</code>: <code>cp -a $(arm-linux-gnueabihf-gcc -print-sysroot)/lib/* rootfs/lib/</code>; kiểm tra bằng <code>arm-linux-gnueabihf-readelf -d app | grep NEEDED</code>']
])}
`,
  prac: {
    quiz: [
      { q: 'Vì sao build BusyBox tĩnh (static) cho rootfs đầu tiên?', a: ['Chạy nhanh gấp đôi', 'Không phải chép thư viện C vào rootfs', 'Bắt buộc với ARM', 'Để dùng được Wi-Fi'], ok: 1 },
      { q: 'Chương trình đầu tiên kernel chạy trong rootfs là?', a: ['/bin/sh', '/sbin/init', '/etc/init.d/rcS', 'systemd luôn luôn'], ok: 1, why: 'Init (BusyBox init hay systemd) đọc cấu hình rồi mới chạy rcS, shell…' },
      { q: 'Trong rcS của repo, script S02module làm gì?', a: ['Nạp g_ether để có mạng qua USB', 'Nạp driver LCD', 'Mount NFS', 'Tạo khóa SSH'], ok: 0 },
      { q: 'Lệnh Buildroot nào chọn cấu hình cho BBB?', a: ['make bbb_defconfig', 'make beaglebone_defconfig', 'make omap2plus_defconfig', 'make am335x_evm_defconfig'], ok: 1 }
    ],
    order: [
      { title: 'Dựng rootfs BusyBox', items: ['make defconfig, bật static', 'make CONFIG_PREFIX=…/rootfs install', 'Tạo dev, proc, sys, etc/init.d…', 'Viết etc/inittab và etc/init.d/rcS', 'Chép rootfs vào thẻ hoặc thư mục NFS', 'Boot, thấy dấu nhắc / #'] }
    ],
    cards: [
      { q: 'BusyBox init và systemd khác nhau thế nào?', a: '<p>BusyBox init: rất nhỏ, đọc /etc/inittab, chạy script tuần tự, hợp hệ thống tối giản. systemd: quản lý dịch vụ song song, phụ thuộc, log journal, cgroup; nặng hơn, dùng trong Debian của BBB.</p>' },
      { q: 'Buildroot và Yocto khác nhau ra sao?', a: '<p>Cả hai dựng toàn bộ hệ thống Linux nhúng từ source. Buildroot đơn giản (Kconfig + Makefile), build nhanh, ra một image; Yocto linh hoạt hơn (layer, recipe, quản lý gói), phức tạp và build lâu hơn, hợp với sản phẩm lớn nhiều biến thể.</p>', lv: 'trung bình' }
    ]
  }
});

/* ======================================================================= */
const LED_C = String.raw`/* led_ctl.c — bản sửa của BBB_led_control.c: điều khiển LED USR0..USR3
 * Dùng: sudo ./led_ctl <0-3> trigger <heartbeat|timer|none|oneshot|default-on>
 *       sudo ./led_ctl <0-3> brightness <0|1>
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <fcntl.h>
#include <unistd.h>

static int write_attr(int led, const char *attr, const char *val)
{
	char path[128];
	snprintf(path, sizeof(path), "/sys/class/leds/beaglebone:green:usr%d/%s", led, attr);
	int fd = open(path, O_WRONLY);
	if (fd < 0) { perror(path); return -1; }
	ssize_t n = write(fd, val, strlen(val));      /* ghi CHỮ "1", không ghi số nhị phân */
	if (n < 0) perror("write");
	close(fd);                                    /* bản gốc quên đóng fd */
	return n < 0 ? -1 : 0;
}

int main(int argc, char *argv[])
{
	if (argc != 4) {
		fprintf(stderr, "Dùng: %s <0-3> trigger|brightness <giá trị>\n", argv[0]);
		return 1;
	}
	int led = atoi(argv[1]);
	if (led < 0 || led > 3) { fprintf(stderr, "LED phải từ 0 tới 3\n"); return 1; }
	if (strcmp(argv[2], "brightness") == 0 && strcmp(argv[3], "0") && strcmp(argv[3], "1")) {
		fprintf(stderr, "brightness chỉ nhận 0 hoặc 1\n"); return 1;
	}
	if (strcmp(argv[2], "trigger") && strcmp(argv[2], "brightness")) {
		fprintf(stderr, "Chỉ hỗ trợ trigger hoặc brightness\n"); return 1;
	}
	return write_attr(led, argv[2], argv[3]) ? 1 : 0;
}`;

const BLINK_C = String.raw`/* blink.c — nháy LED ở P8.7 bằng libgpiod 1.6 (Debian 12)
 * build: gcc blink.c -o blink -lgpiod     chạy: ./blink
 */
#include <gpiod.h>
#include <stdio.h>
#include <unistd.h>

int main(void)
{
	/* tìm chân theo tên (xem tên đúng bằng gpioinfo; không có tên thì dùng
	   gpiod_chip_open_by_name("gpiochip2") + gpiod_chip_get_line(chip, 2)) */
	struct gpiod_line *line = gpiod_line_find("P8_07");
	if (!line) { perror("gpiod_line_find P8_07"); return 1; }

	if (gpiod_line_request_output(line, "blink", 0) < 0) {
		perror("request_output");            /* EBUSY: driver khác đang giữ chân */
		return 1;
	}
	for (int i = 0; i < 10; i++) {
		gpiod_line_set_value(line, i & 1);
		usleep(500 * 1000);
	}
	gpiod_line_set_value(line, 0);
	gpiod_line_release(line);
	gpiod_line_close_chip(line);
	return 0;
}`;

const SEG_C = String.raw`/* seg7.c — đếm 0..9 trên LED 7 đoạn (cathode chung) và tăng khi nhấn nút ở P9.23
 * Viết lại counter_7seg.c + button_counter_7seg.c bằng libgpiod 1.6.
 * build: gcc seg7.c -o seg7 -lgpiod
 */
#include <gpiod.h>
#include <stdio.h>
#include <time.h>

/* a b c d e f g dp — cùng chân với repo */
static const char *SEG_PIN[8] = { "P8_07", "P8_08", "P8_09", "P8_11", "P8_12", "P8_14", "P8_16", "P8_10" };
/* bit 0..6 = a..g */
static const unsigned char DIGIT[10] = { 0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f };

static struct gpiod_line *seg[8];

static void show(int n)
{
	for (int s = 0; s < 7; s++)
		gpiod_line_set_value(seg[s], (DIGIT[n] >> s) & 1);   /* cathode chung: 1 = sáng */
}

int main(void)
{
	for (int s = 0; s < 8; s++) {
		seg[s] = gpiod_line_find(SEG_PIN[s]);
		if (!seg[s] || gpiod_line_request_output(seg[s], "seg7", 0) < 0) {
			perror(SEG_PIN[s]);
			return 1;
		}
	}
	struct gpiod_line *btn = gpiod_line_find("P9_23");
	if (!btn || gpiod_line_request_rising_edge_events(btn, "seg7-btn") < 0) {
		perror("P9_23");
		return 1;
	}
	int n = 0;                       /* bản gốc quên khởi tạo biến đếm */
	show(n);
	struct timespec last = { 0 }, tmo = { 5, 0 };
	for (;;) {
		int r = gpiod_line_event_wait(btn, &tmo);   /* ngủ tới khi có cạnh lên, thay cho poll() trên sysfs */
		if (r < 0) { perror("event_wait"); break; }
		if (r == 0) continue;                       /* hết 5 giây, chờ tiếp */
		struct gpiod_line_event ev;
		gpiod_line_event_read(btn, &ev);
		/* chống dội phím: bỏ qua cạnh cách lần trước dưới 150 ms */
		long ms = (ev.ts.tv_sec - last.tv_sec) * 1000 + (ev.ts.tv_nsec - last.tv_nsec) / 1000000;
		if (ms < 150) continue;
		last = ev.ts;
		n = (n + 1) % 10;            /* bản gốc không quay vòng về 0 */
		show(n);
		printf("nhấn → %d\n", n);
	}
	return 0;
}`;

NEW.push({
  id: 'el-gpio', part: PART, title: 'LED, GPIO và nút nhấn từ user space',
  sub: 'Điều khiển LED trên board qua /sys/class/leds, dùng chân GPIO bằng libgpiod, làm bộ đếm 7 đoạn và nút nhấn: bản cập nhật của các project trong Project_Src.',
  html: () => `
${toc([['eg-led', 'LED trên board'], ['eg-ledc', 'Chương trình C'], ['eg-gpiod', 'libgpiod'], ['eg-sysfs', 'sysfs GPIO cũ'], ['eg-blink', 'Nháy LED bằng C'], ['eg-7seg', '7 đoạn và nút'], ['eg-bugs', 'Lỗi trong code gốc']])}
<h2 id="eg-led">LED USR0–USR3 qua /sys/class/leds</h2>
<p>Bốn LED trên board đã có driver <code>leds-gpio</code> quản lý. User space không đụng GPIO của chúng mà dùng lớp LED: mỗi LED là một thư mục trong <code>/sys/class/leds</code> với file <code>trigger</code> (ai điều khiển LED) và <code>brightness</code> (bật/tắt tay khi trigger là <code>none</code>).</p>
${run('ls /sys/class/leds', 'cat /sys/class/leds/beaglebone:green:usr3/trigger', 'echo none | sudo tee /sys/class/leds/beaglebone:green:usr3/trigger', 'echo 1 | sudo tee /sys/class/leds/beaglebone:green:usr3/brightness', 'echo timer | sudo tee /sys/class/leds/beaglebone:green:usr0/trigger', 'echo 100 | sudo tee /sys/class/leds/beaglebone:green:usr0/delay_on', 'echo heartbeat | sudo tee /sys/class/leds/beaglebone:green:usr0/trigger')}
<p>Nhìn hình board ảo: USR3 sáng hẳn, USR0 nháy theo timer rồi trở lại nhịp tim. Trigger đang chọn nằm trong dấu <code>[ ]</code>. <code>timer</code> thêm hai file <code>delay_on</code>, <code>delay_off</code> (ms).</p>
${table(['Trigger', 'LED sáng khi'], [
  ['<code>heartbeat</code>', 'Nháy đôi theo nhịp tải CPU (mặc định của USR0)'],
  ['<code>mmc0</code> / <code>mmc1</code>', 'Có đọc ghi thẻ µSD / eMMC (USR1, USR3)'],
  ['<code>cpu</code>', 'CPU đang bận (USR2 trên image mới)'],
  ['<code>timer</code>', 'Theo delay_on / delay_off'],
  ['<code>none</code>', 'Theo giá trị ghi vào brightness'],
  ['<code>default-on</code>', 'Luôn sáng']
])}

<h2 id="eg-ledc">Chương trình C: BBB_led_control</h2>
<p>Bản gốc ${src2('Project_Src/BBB_led_control/src/BBB_led_control.c', 'BBB_led_control.c')} chỉ điều khiển USR3 và có một lỗi đáng học: ghi brightness bằng <code>write(fd, &amp;value, sizeof(value))</code>, tức là ghi <b>4 byte nhị phân</b> của số int. sysfs chờ <b>chữ</b> "0" hoặc "1", nên kernel báo lỗi <code>EINVAL</code>. Bản sửa:</p>
${code(LED_C, 'led_ctl.c', 'c')}
${sh(String.raw`gcc led_ctl.c -o led_ctl                          # build ngay trên BBB
sudo ./led_ctl 3 trigger none
sudo ./led_ctl 3 brightness 1
# hoặc cross-compile trên PC rồi chép sang:
arm-linux-gnueabihf-gcc -O2 led_ctl.c -o led_ctl && scp led_ctl debian@192.168.7.2:~`, 'Trên board thật')}

<h2 id="eg-gpiod">GPIO bằng libgpiod</h2>
<p>Mỗi bộ GPIO của AM335x (gpio0…gpio3, 32 chân mỗi bộ) là một thiết bị <code>/dev/gpiochipN</code>. Một chân được chỉ định bằng <b>chip + offset</b> (P8.7 = gpio2_2 → chip của gpio2, offset 2) hoặc bằng <b>tên</b> nếu device tree đặt tên. Image BeagleBoard có đặt tên theo chân header; dạng chính xác (<code>P8_07</code>, hay kèm chức năng) tùy phiên bản kernel, hãy xem bằng <code>gpioinfo</code>. Nếu thấy <code>unnamed</code>, dùng chip + offset.</p>
${run('gpiodetect', 'gpiofind P8_07', 'gpioinfo gpiochip2', 'gpioset gpiochip2 2=1', 'gpioget gpiochip2 2', 'gpioset gpiochip2 2=0', 'gpioset gpiochip1 21=1')}
<p>Trên board ảo, ô vàng của P8.7 trên hình board sáng lên khi bạn đặt chân lên 1. Lệnh cuối báo <code>Device or resource busy</code>: chân của USR0 đang bị driver LED giữ, đúng như trên board thật. Thêm: nạp <code>gpio-sysfs.ko</code> (bài GPIO và gpiolib) rồi chạy lại <code>gpioset gpiochip2 2=1</code> để thấy driver kernel giữ chân.</p>
${sh(String.raw`sudo apt install gpiod libgpiod-dev      # lệnh CLI và thư viện C
gpiodetect
gpioinfo | grep -E 'P8_0[7-9]|P8_1[0-6]|P9_23'
gpioset $(gpiofind P8_07)=1              # libgpiod 1.6: bật P8.7
gpioget $(gpiofind P9_23)                # đọc nút nhấn
gpiomon --num-events=3 --rising-edge $(gpiofind P9_23)   # chờ 3 lần nhấn
gpioset --version                         # xem bản libgpiod`, 'Trên board thật (Debian 12, libgpiod 1.6)')}
${warn('libgpiod 1.x và 2.x khác cú pháp', '<p>Debian 12 có libgpiod 1.6: <code>gpioset gpiochip2 2=1</code>, chân trở về trạng thái không xác định khi lệnh kết thúc (thực tế thường giữ nguyên). Debian 13 trở đi có libgpiod 2.x: <code>gpioset -c gpiochip2 2=1</code> hoặc <code>gpioset P8_07=1</code>, lệnh <b>giữ chân và không thoát</b> cho tới khi Ctrl+C; <code>gpiofind</code> bị bỏ (dùng <code>gpioinfo P8_07</code>). Thư viện C 2.x cũng đổi API (<code>gpiod_line_request</code>…). Kiểm tra bằng <code>gpioset --version</code>.</p>')}
${note('Chân phải ở chế độ GPIO', '<p>Mỗi chân P8/P9 có tới 8 chức năng (pinmux). Trên image BeagleBoard có bật cape universal, chuyển chân về GPIO bằng <code>config-pin P8_07 gpio</code>; xem chế độ hiện tại bằng <code>config-pin -q P8_07</code>. Nếu đã tắt cape universal (như bài Device tree trên image mới), dùng overlay đặt pinmux. Bài <a href="#pinctrl">Pin multiplexing</a> giải thích chi tiết.</p>')}

<h2 id="eg-sysfs">Cách cũ: /sys/class/gpio (code trong repo)</h2>
<p>Các project trong repo dùng giao diện sysfs: ghi số GPIO vào <code>/sys/class/gpio/export</code>, rồi ghi <code>direction</code>, <code>value</code>. Số GPIO = 32 × bộ + offset: P8.7 = gpio2_2 = 2×32+2 = <b>66</b>.</p>
${sh(String.raw`# cách cũ, chỉ để đọc hiểu code repo
echo 66 > /sys/class/gpio/export
echo out > /sys/class/gpio/gpio66/direction
echo 1 > /sys/class/gpio/gpio66/value
echo 66 > /sys/class/gpio/unexport`, 'Không khuyên dùng')}
<p>Giao diện này đã lỗi thời (kernel chỉ còn giữ để tương thích, có thể không bật). Trên kernel mới, số GPIO toàn cục không còn cố định từ 0: chân P8.7 có thể mang số khác 66 (ví dụ 512 + 66), nên code ghi cứng số sẽ sai. libgpiod tìm chân theo chip + offset hoặc tên, không bị ảnh hưởng.</p>

<h2 id="eg-blink">Nháy LED ở P8.7 bằng C</h2>
${fig(FIGS.ledWiring(), 'Nối LED: P8.7 → 330 Ω → LED → P8.1 (GND).')}
${code(BLINK_C, 'blink.c', 'c')}
${sh(String.raw`sudo apt install libgpiod-dev
gcc blink.c -o blink -lgpiod
./blink                       # user debian thuộc nhóm gpio nên không cần sudo; lỗi quyền thì dùng sudo`, 'Trên board thật')}

<h2 id="eg-7seg">Đếm trên LED 7 đoạn, tăng khi nhấn nút</h2>
${table(['Đoạn', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp'], [['Chân BBB', 'P8.7', 'P8.8', 'P8.9', 'P8.11', 'P8.12', 'P8.14', 'P8.16', 'P8.10'], ['GPIO (số cũ)', '66', '67', '69', '45', '44', '26', '46', '68']])}
${fig(FIGS.header(8, { 1: 'GND', 7: 'a', 8: 'b', 9: 'c', 10: 'dp', 11: 'd', 12: 'e', 14: 'f', 16: 'g' }), 'Chân P8 dùng cho LED 7 đoạn (theo counter_7seg.c). Mỗi đoạn nối qua một điện trở 330 Ω, chân chung (cathode) về GND.')}
${fig(FIGS.header(9, { 1: 'GND', 3: '3.3V', 23: 'nút' }), 'Nút nhấn: một chân nối P9.3 (3.3V), chân kia nối P9.23; thêm điện trở 10 kΩ từ P9.23 xuống GND (P9.1) để chân ở mức 0 khi không nhấn. Nhấn → cạnh lên.')}
${code(SEG_C, 'seg7.c', 'c')}
${steps([
  'Tắt board, nối LED 7 đoạn và nút như hình. LED cathode chung: chân chung về GND. Nếu là anode chung: chân chung về 3.3V và đảo logic (0 = sáng), như <code>button_counter_7seg.c</code> và <code>4_digit_7seg.c</code> của repo.',
  'Bật board, chuyển các chân về GPIO (<code>config-pin</code> hoặc overlay).',
  '<code>gcc seg7.c -o seg7 -lgpiod &amp;&amp; ./seg7</code>, nhấn nút: số tăng 0 → 9 rồi quay về 0.'
])}
<p>Bản gốc ${src2('Project_Src/button_counter_7seg/src/button_counter_7seg.c', 'button_counter_7seg.c')} mở file <code>value</code> rồi gọi <code>poll()</code> chờ sự kiện <code>POLLPRI</code>. libgpiod làm cùng việc đó nhưng sạch hơn: kernel báo sự kiện kèm thời điểm, nên chống dội phím dễ dàng. LED 4 số (${src2('Project_Src/4digitcount/src/4_digit_7seg.c', '4_digit_7seg.c')}) dùng thêm 4 chân P9.15, P9.23, P9.30, P9.27 chọn số đang sáng và quét rất nhanh (multiplex); từ user space quét bằng sysfs sẽ nhấp nháy, libgpiod với nhiều chân trong một request (<code>gpiod_line_request_bulk_output</code>) mượt hơn.</p>

<h2 id="eg-bugs">Lỗi trong code gốc (bài tập đọc code)</h2>
${table(['File', 'Lỗi', 'Hậu quả'], [
  ['gpio_driver.c, counter_7seg.c…', '<code>gpio_read_value</code> mở file <code>value</code> với <code>O_WRONLY</code> rồi <code>read()</code>', 'Đọc luôn thất bại; nếu chạy được cũng trả ký tự "0"/"1" chứ không phải số 0/1'],
  ['Mọi file GPIO', '<code>write(fd, "out", 4)</code>, <code>write(fd, "1", 2)</code>: ghi cả byte NUL', 'sysfs thường bỏ qua, nhưng là thói quen xấu; dùng <code>strlen</code>'],
  ['counter_7seg.c', 'Không export GPIO trước khi dùng', 'Lần đầu chạy báo không tìm thấy /sys/class/gpio/gpio66'],
  ['button_counter_7seg.c', 'Biến đếm <code>uint8_t</code> không khởi tạo, không quay về 0 sau 9; khởi tạo nút ghi nhầm vào GPIO 68; không chống dội phím', 'Số hiện ngẫu nhiên, quá 9 thì tắt'],
  ['BBB_led_control.c', 'Ghi brightness dạng nhị phân, không đóng fd, kiểm tra <code>fd &lt;= 0</code>', 'brightness không đổi; rò rỉ fd'],
  ['4_digit_7seg.c', 'Đếm xuống qua 0 với <code>uint32_t</code> (quay vòng thành số rất lớn)', 'Hiển thị sai sau khi về 0']
])}
`,
  prac: {
    missions: [
      { t: 'Đặt trigger của USR3 thành <code>none</code> và bật nó lên bằng <code>brightness</code>.', ck: S => S.leds[3].trigger === 'none' && S.leds[3].brightness > 0 },
      { t: 'Cho USR0 nháy theo <code>timer</code> với <code>delay_on</code> 100 ms.', ck: S => S.leds[0].trigger === 'timer' && S.leds[0].delay_on === 100 },
      { t: 'Tìm chân P8_07 bằng <code>gpiofind</code> rồi đặt nó lên 1 bằng <code>gpioset</code>.', ck: S => S.hist.some(h => /gpiofind\s+P8_07/.test(h)) && !!(S.gpio['gpio2.2'] && S.gpio['gpio2.2'].val) },
      { t: 'Thử <code>gpioset</code> lên chân của một LED USR và đọc thông báo lỗi.', ck: S => S.hist.some(h => /gpioset\s+(-c\s+)?gpiochip1\s+2[1-4]=/.test(h)) }
    ],
    quiz: [
      { q: 'echo 1 vào brightness nhưng LED không đổi. Vì sao?', a: ['trigger khác none nên trigger vẫn điều khiển LED', 'Phải ghi 255', 'LED hỏng', 'Cần reboot'], ok: 0 },
      { q: 'BBB_led_control.c ghi brightness bằng write(fd, &value, sizeof(value)). Sai ở đâu?', a: ['Ghi 4 byte nhị phân, sysfs cần chữ "0"/"1"', 'Thiếu sudo', 'Sai đường dẫn', 'Không sai'], ok: 0 },
      { q: 'P8.7 là gpio2_2. Với libgpiod, chân này là?', a: ['gpiochip2, offset 2 (tên P8_07)', 'gpiochip0, offset 66', 'gpiochip7, offset 8', '/sys/class/gpio/gpio7'], ok: 0 },
      { q: 'gpioset trên chân USR0 báo "Device or resource busy". Vì sao?', a: ['Driver leds-gpio đang giữ chân đó', 'Thiếu libgpiod', 'Sai số chip', 'Cần reboot'], ok: 0 },
      { q: 'Vì sao code ghi cứng số 66 cho P8.7 có thể sai trên kernel mới?', a: ['Số GPIO toàn cục không còn cố định, có thể bắt đầu từ 512', 'Vì P8.7 đã bị bỏ', 'Vì sysfs đọc số thập lục phân', 'Không bao giờ sai'], ok: 0 }
    ],
    fill: [
      { title: 'Nháy LED bằng libgpiod 1.6', code: String.raw`struct gpiod_line *line = [[gpiod_line_find]]("P8_07");
gpiod_line_[[request_output]](line, "blink", 0);
gpiod_line_[[set_value]](line, 1);
gpiod_line_[[release]](line);` }
    ],
    cards: [
      { q: 'So sánh /sys/class/gpio và libgpiod (/dev/gpiochipN).', a: '<p>sysfs: export theo số toàn cục, mọi thao tác là đọc ghi file chữ, không gom nhiều chân, sự kiện qua poll trên file value, chân bị "rò" nếu chương trình chết mà không unexport. libgpiod: thiết bị ký tự theo chip + offset hoặc tên, request gắn với fd nên tự trả chân khi tiến trình thoát, đặt nhiều chân cùng lúc, sự kiện có timestamp, cấu hình bias/active-low/debounce.</p>', lv: 'trung bình' },
      { q: 'LED trigger là gì?', a: '<p>Cơ chế của lớp LED trong kernel cho một nguồn sự kiện điều khiển LED: heartbeat, timer, mmc, cpu, netdev, gpio… Đặt bằng cách ghi tên vào /sys/class/leds/&lt;led&gt;/trigger; none để điều khiển tay qua brightness.</p>' },
      { q: 'Chống dội phím (debounce) là gì, làm ở đâu?', a: '<p>Tiếp điểm cơ khí nảy nhiều lần trong vài ms khi nhấn, tạo nhiều cạnh. Bỏ qua các cạnh quá gần nhau bằng phần mềm (so timestamp), bằng tụ RC, hoặc nhờ bộ debounce phần cứng của GPIO nếu chip hỗ trợ (libgpiod 2 có tùy chọn debounce period).</p>' }
    ]
  }
});

/* ======================================================================= */
const MPU_C = String.raw`/* mpu6050.c — đọc gia tốc từ MPU-6050 qua /dev/i2c-2 (bản gọn của mpu6050_rawread.c)
 * build: gcc mpu6050.c -o mpu6050       chạy: ./mpu6050
 */
#include <fcntl.h>
#include <linux/i2c-dev.h>
#include <stdint.h>
#include <stdio.h>
#include <sys/ioctl.h>
#include <unistd.h>

#define MPU_ADDR      0x68
#define REG_PWR_MGMT  0x6B
#define REG_ACC_XOUT  0x3B
#define REG_WHO_AM_I  0x75

static int wr(int fd, uint8_t reg, uint8_t val)
{
	uint8_t b[2] = { reg, val };
	return write(fd, b, 2) == 2 ? 0 : -1;
}

static int rd(int fd, uint8_t reg, uint8_t *buf, int len)
{
	if (write(fd, &reg, 1) != 1) return -1;      /* chọn thanh ghi bắt đầu */
	return read(fd, buf, len) == len ? 0 : -1;   /* đọc liên tiếp len byte */
}

int main(void)
{
	int fd = open("/dev/i2c-2", O_RDWR);         /* P9.19 SCL, P9.20 SDA */
	if (fd < 0) { perror("/dev/i2c-2"); return 1; }
	if (ioctl(fd, I2C_SLAVE, MPU_ADDR) < 0) { perror("I2C_SLAVE"); return 1; }

	uint8_t id;
	if (rd(fd, REG_WHO_AM_I, &id, 1) < 0) { perror("WHO_AM_I"); return 1; }
	printf("WHO_AM_I = 0x%02x (mong đợi 0x68)\n", id);

	wr(fd, REG_PWR_MGMT, 0x00);                  /* đánh thức chip (mặc định đang ngủ) */
	for (int i = 0; i < 20; i++) {
		uint8_t b[6];
		if (rd(fd, REG_ACC_XOUT, b, 6) < 0) { perror("read"); break; }
		/* mỗi trục 16 bit có dấu, byte cao trước; thang ±2 g → 16384 LSB/g */
		int16_t x = (int16_t)(b[0] << 8 | b[1]);
		int16_t y = (int16_t)(b[2] << 8 | b[3]);
		int16_t z = (int16_t)(b[4] << 8 | b[5]);
		printf("ax=%6.2f  ay=%6.2f  az=%6.2f g\n", x / 16384.0, y / 16384.0, z / 16384.0);
		usleep(250 * 1000);
	}
	close(fd);
	return 0;
}`;

NEW.push({
  id: 'el-lcd-i2c', part: PART, title: 'LCD 16x2 từ user space và cảm biến I2C',
  sub: 'Lái màn hình HD44780 bằng GPIO từ chương trình C, đọc cảm biến MPU-6050 và EEPROM của board qua I2C: các project lcd_text, MPU6050_raw_read, eeprom_read của repo.',
  html: () => `
${toc([['el-lcd', 'LCD từ user space'], ['el-hd', 'Khởi tạo 4 bit'], ['el-i2c', 'I2C trên BBB'], ['el-mpu', 'MPU-6050'], ['el-eep', 'EEPROM của board'], ['el-news', 'lcd_news']])}
<h2 id="el-lcd">LCD 16x2 điều khiển từ user space</h2>
<p>Ở bài <a href="#lcd">Dự án LCD 16x2</a> (chặng 7), driver kernel (<code>bonelcd.ko</code>) lái LCD và đưa ra file sysfs. Repo EmbeddedLinuxBBB làm cách khác: một <b>thư viện user space</b> (${src2('Project_Src/Drivers/lcd/lcd_driver.c', 'Drivers/lcd/lcd_driver.c')}) bật tắt 7 chân GPIO theo giao thức HD44780. Hai cách đều đúng; driver kernel cho nhiều chương trình dùng chung và đúng timing hơn, thư viện user space dễ viết và gỡ lỗi hơn.</p>
${warn('Sơ đồ chân khác driver LCD trong kernel', '<p>Project <code>lcd_text</code> dùng chân P8.7 → P8.14 liền nhau, không giống device tree của driver 008. Nối theo đúng bảng của chương trình bạn chạy.</p>')}
${table(['LCD', 'RS (4)', 'RW (5)', 'E (6)', 'D4 (11)', 'D5 (12)', 'D6 (13)', 'D7 (14)', 'VSS (1)', 'VDD (2)'], [['BBB', 'P8.7', 'P8.8', 'P8.9', 'P8.10', 'P8.11', 'P8.12', 'P8.14', 'P9.1', 'P9.7'], ['GPIO (số cũ)', '66', '67', '69', '68', '45', '44', '26', 'GND', '5V']])}
${fig(FIGS.lcdWiring({ RS: 'P8.7', RW: 'P8.8', E: 'P8.9', D4: 'P8.10', D5: 'P8.11', D6: 'P8.12', D7: 'P8.14' }), 'Nối LCD theo lcd_text.c của repo. Chân 3 (V0) vào chân giữa biến trở 10 kΩ. RW luôn ở 0 (chỉ ghi) nên LCD 5V không đẩy điện áp ngược vào chân 3.3V của BBB. Bảng chân trong repo ghi GND là "P9.0": không có chân đó, dùng P9.1.')}
<p>Luồng của ${src2('Project_Src/lcd_text/src/lcd_text.c', 'lcd_text.c')}: export và đặt hướng 7 chân → <code>lcd_init()</code> → xóa màn hình → vòng lặp hiện "BBB LCD Demo", địa chỉ IP của <code>usb0</code> (lấy bằng <code>ioctl(SIOCGIFADDR)</code>), tin nhắn từ dòng lệnh, ngày giờ. Bản ${src2('Project_Src/lcd_scrollable_text/src/lcd_text_scroll.c', 'lcd_text_scroll.c')} chạy chữ bằng lệnh dịch màn hình (cursor/display shift).</p>

<h2 id="el-hd">Khởi tạo HD44780 ở chế độ 4 bit</h2>
<p>Khi cấp điện, LCD có thể đang ở chế độ 8 bit hoặc giữa chừng một lệnh 4 bit. Datasheet HD44780 yêu cầu chuỗi "reset bằng lệnh" trước khi chuyển sang 4 bit. <code>lcd_init()</code> của repo bỏ qua bước này nên đôi khi LCD hiện rác sau khi chương trình chạy lại:</p>
${steps([
  'Chờ ≥ 40 ms sau khi cấp nguồn.',
  'Gửi nửa byte <code>0x3</code> (RS = 0), chờ ≥ 4.1 ms. Gửi <code>0x3</code>, chờ ≥ 100 µs. Gửi <code>0x3</code> lần nữa.',
  'Gửi nửa byte <code>0x2</code>: từ đây là chế độ 4 bit, mỗi byte gửi 2 lần (nửa cao trước).',
  'Function set <code>0x28</code> (4 bit, 2 dòng, font 5×8), display on <code>0x0C</code>, clear <code>0x01</code> (chờ ≥ 1.52 ms), entry mode <code>0x06</code>.'
])}
<p>Board ảo mô phỏng đúng giao thức này: thử ở bài <a href="#lcd">Dự án LCD 16x2</a> (widget "Khởi tạo LCD") để thấy từng nửa byte đi qua chân D4–D7.</p>

<h2 id="el-i2c">I2C trên BBB</h2>
${table(['Bus Linux', 'Chân', 'Có gì sẵn trên bus'], [
  ['<code>/dev/i2c-0</code>', 'Nội bộ, không ra header', 'PMIC TPS65217 (0x24), chip HDMI (0x34, 0x70), EEPROM của board (0x50)'],
  ['<code>/dev/i2c-2</code>', 'P9.19 (SCL), P9.20 (SDA)', 'Chỗ dành cho EEPROM của cape (0x54–0x57, driver at24 giữ sẵn nên hiện UU); còn lại trống cho linh kiện của bạn'],
  ['<code>/dev/i2c-1</code>', 'P9.17, P9.18 (khi bật bằng overlay)', 'Không bật mặc định']
])}
${run('i2cdetect -l', 'sudo i2cdetect -y -r 0', 'sudo i2cdetect -y -r 2')}
<p><code>UU</code>: địa chỉ có driver kernel đang giữ. <code>--</code>: không có thiết bị. Một số hiện ra (vd <code>68</code>): có thiết bị trả lời nhưng chưa có driver.</p>
${sh(String.raw`sudo apt install i2c-tools
i2cdetect -l
sudo i2cdetect -y -r 2              # nối MPU-6050 sẽ thấy 68
sudo i2cget -y 2 0x68 0x75          # đọc thanh ghi WHO_AM_I → 0x68
sudo i2cset -y 2 0x68 0x6b 0x00     # đánh thức chip
sudo i2cdump -y 2 0x68              # xem 256 thanh ghi`, 'Trên board thật')}

<h2 id="el-mpu">Đọc MPU-6050</h2>
${fig(FIGS.header(9, { 1: 'GND', 3: '3.3V', 19: 'SCL', 20: 'SDA' }), 'Nối module MPU-6050 (GY-521): VCC → P9.3 (3.3V), GND → P9.1, SCL → P9.19, SDA → P9.20. Module GY-521 có sẵn điện trở kéo lên cho SCL/SDA.')}
${code(MPU_C, 'mpu6050.c', 'c')}
${sh(String.raw`gcc mpu6050.c -o mpu6050
./mpu6050          # để board nằm yên: az ≈ 1.00 g, ax, ay ≈ 0`, 'Trên board thật')}
<p>So với bản gốc ${src2('Project_Src/MPU6050_raw_read/mpu6050_rawread.c', 'mpu6050_rawread.c')}: dùng <code>uint8_t</code> và ép về <code>int16_t</code> khi ghép hai byte (bản gốc dùng <code>char</code> nên kết quả phụ thuộc trình biên dịch coi char có dấu hay không, và dùng <code>+</code> thay cho <code>|</code> ở phần gyro), kiểm tra lỗi khi đọc, đóng file. Repo ghi chú P9.19/P9.20 là "I2C3": đó là bộ I2C2 của chip, Linux đặt tên <code>/dev/i2c-2</code>.</p>
${note('Cách "chuẩn kernel"', '<p>Kernel đã có driver IIO <code>inv_mpu6050</code>. Khai báo thiết bị trong device tree (hoặc <code>echo mpu6050 0x68 | sudo tee /sys/bus/i2c/devices/i2c-2/new_device</code>), driver tạo <code>/sys/bus/iio/devices/iio:deviceN/in_accel_x_raw</code>… Đọc trực tiếp qua <code>/dev/i2c-2</code> như trên chỉ hợp để học và thử nghiệm.</p>')}

<h2 id="el-eep">EEPROM của board (project eeprom_read)</h2>
<p>${src2('Project_Src/eeprom_read/src/eeprom_read.c', 'eeprom_read.c')} trong repo mới là khung trống ("Hello World"). Đề bài: đọc EEPROM 32 KB trên bus I2C0, địa chỉ 0x50, chứa tên board, phiên bản và số serial. Kernel đã có driver <code>at24</code> cho nó, nên chỉ cần đọc file:</p>
${sh(String.raw`sudo hexdump -C /sys/bus/i2c/devices/0-0050/eeprom | head -n 4
# 00000000  aa 55 33 ee 41 33 33 35  42 4e 4c 54 30 30 43 30  |.U3.A335BNLT00C0|
# 00000010  …số serial…                                       |…|`, 'Trên board thật (ví dụ, số trên board bạn sẽ khác)')}
${table(['Byte', 'Nội dung'], [['0–3', 'Mã nhận dạng <code>AA 55 33 EE</code>'], ['4–11', 'Tên board: <code>A335BNLT</code> = BeagleBone Black'], ['12–15', 'Phiên bản, ví dụ <code>00C0</code> = Rev C'], ['16–27', 'Số serial']])}
<p>Bài tập: viết <code>eeprom_read.c</code> mở file trên, kiểm tra 4 byte đầu, in tên board, phiên bản, serial. U-Boot đọc chính EEPROM này để chọn dtb cho đúng board (BBB, BeagleBone White, BBG…).</p>

<h2 id="el-news">lcd_news: lấy tin từ Internet hiện lên LCD</h2>
<p>${src2('Project_Src/lcd_news/src/lcd_news.c', 'lcd_news.c')} tải JSON bằng <b>libcurl</b>, tách tiêu đề bằng <b>jsmn</b> (thư viện JSON rất nhỏ) rồi cho chạy chữ trên LCD. Dịch vụ tin tức nó gọi (NewsAPI phiên bản 1) đã ngừng, và code có vài lỗi tràn bộ đệm (chép cố định 10000 byte mỗi lần nhận, mảng 10 tiêu đề không kiểm tra giới hạn). Bài tập mở rộng: dùng <code>sudo apt install libcurl4-openssl-dev</code> trên board, đổi sang một API hoặc RSS còn hoạt động, sửa hàm ghi dữ liệu nhận được cho đúng (nối thêm, kiểm tra kích thước).</p>
`,
  prac: {
    missions: [
      { t: 'Liệt kê các bus I2C của board ảo.', ck: S => S.hist.some(h => /i2cdetect\s+-l/.test(h)) },
      { t: 'Quét bus 0 và tìm EEPROM của board (địa chỉ 50).', ck: S => S.hist.some(h => /i2cdetect\s+(-y\s+)?(-r\s+)?(-y\s+)?0\b/.test(h)) }
    ],
    quiz: [
      { q: 'Nối MPU-6050 vào P9.19/P9.20. Thiết bị Linux tương ứng?', a: ['/dev/i2c-0', '/dev/i2c-1', '/dev/i2c-2', '/dev/ttyS2'], ok: 2 },
      { q: 'i2cdetect hiện "UU" ở địa chỉ 0x50 trên bus 0. Nghĩa là?', a: ['Không có thiết bị', 'Có thiết bị và driver kernel (at24) đang dùng nó', 'Lỗi bus', 'Thiết bị bận vĩnh viễn'], ok: 1 },
      { q: 'ioctl(fd, I2C_SLAVE, 0x68) để làm gì?', a: ['Đặt địa chỉ thiết bị cho các lần read/write tiếp theo trên fd', 'Đổi tốc độ bus', 'Reset cảm biến', 'Bật ngắt'], ok: 0 },
      { q: 'Vì sao nên ép (int16_t)(hi << 8 | lo) khi ghép giá trị gia tốc?', a: ['Giá trị là số 16 bit có dấu, cần giữ dấu âm', 'Cho nhanh', 'Vì I2C chỉ 16 bit', 'Không cần'], ok: 0 },
      { q: 'Lệnh khởi tạo HD44780 4 bit bắt đầu bằng?', a: ['Ba lần nửa byte 0x3 rồi 0x2', 'Lệnh 0x01', 'Lệnh 0x28 ngay', 'Không cần khởi tạo'], ok: 0 }
    ],
    cards: [
      { q: 'Điều khiển thiết bị từ user space và viết driver kernel: khi nào chọn cái nào?', a: '<p>User space (libgpiod, /dev/i2c-N, spidev): nhanh viết, dễ debug, không làm sập kernel; hợp thử nghiệm, thiết bị đơn giản, một chương trình dùng. Driver kernel: cần ngắt, timing chặt, nhiều chương trình dùng chung, tích hợp subsystem có sẵn (IIO, input, LED, hwmon) để công cụ chuẩn dùng được.</p>', lv: 'trung bình' },
      { q: 'I2C hoạt động thế nào (ngắn gọn)?', a: '<p>Hai dây SCL (clock) và SDA (dữ liệu), cực máng hở cần điện trở kéo lên. Master tạo START, gửi địa chỉ 7 bit + bit đọc/ghi, slave trả ACK, rồi trao đổi từng byte có ACK, kết thúc bằng STOP. Đọc thanh ghi thường là ghi địa chỉ thanh ghi rồi repeated START và đọc.</p>' }
    ]
  }
});

/* ---------- đăng ký: trước phần Ôn tập ---------- */
const L = window.LESSONS;
const at = L.findIndex(x => x.id === 'on-tap');
L.splice(at < 0 ? L.length : at, 0, ...NEW);

/* ---------- trang link tải và tài liệu ---------- */
const A = (u, t) => '<a href="' + u + '" target="_blank" rel="noopener">' + (t || u.replace(/^https?:\/\//, '').replace(/\/$/, '')) + '</a>';
L.push({
  id: 'links', part: 'Tài liệu', title: 'Link tải và tài liệu', num: false,
  sub: 'Mọi phần mềm cần tải và tài liệu tham khảo của khóa học, gom một chỗ.',
  html: () => `
<h2>Cho board BeagleBone Black</h2>
${table(['Tên', 'Link', 'Dùng để'], [
  ['Image Debian chính thức', A('https://www.beagleboard.org/distros'), 'Hệ điều hành cho board (chọn bản AM335x, IoT, chạy từ thẻ)'],
  ['Tài liệu BeagleBone Black', A('https://docs.beagleboard.org/boards/beaglebone/black/'), 'Ảnh board, sơ đồ chân P8/P9, schematic, hướng dẫn bắt đầu'],
  ['Diễn đàn BeagleBoard', A('https://forum.beagleboard.org/'), 'Hỏi đáp khi gặp lỗi'],
  ['Kernel của BeagleBoard', A('https://github.com/beagleboard/linux'), 'Source kernel giống image Debian (bb.org_defconfig)'],
  ['Tài liệu chip AM3358', A('https://www.ti.com/product/AM3358#tech-docs', 'ti.com/product/AM3358'), 'Datasheet, Technical Reference Manual (TRM)']
])}
<h2>Phần mềm cho máy tính</h2>
${table(['Tên', 'Link', 'Ghi chú'], [
  ['balenaEtcher', A('https://etcher.balena.io/'), 'Ghi image vào thẻ µSD (Windows, macOS, Linux)'],
  ['PuTTY', A('https://www.chiark.greenend.org.uk/~sgtatham/putty/latest.html', 'PuTTY (trang chính thức)'), 'Terminal serial và ssh trên Windows'],
  ['Driver FTDI', A('https://ftdichip.com/drivers/vcp-drivers/'), 'Cáp USB–TTL dùng chip FTDI'],
  ['Driver CP210x', A('https://www.silabs.com/developer-tools/usb-to-uart-bridge-vcp-drivers', 'silabs.com (CP210x)'), 'Cáp dùng chip CP2102/CP2104'],
  ['Driver CH340', A('https://www.wch-ic.com/downloads/CH341SER_EXE.html', 'wch-ic.com (CH340/CH341)'), 'Cáp giá rẻ dùng chip CH340'],
  ['VirtualBox', A('https://www.virtualbox.org/wiki/Downloads'), 'Máy ảo chạy Ubuntu (Windows, Linux, Mac Intel)'],
  ['UTM', A('https://mac.getutm.app/'), 'Máy ảo cho Mac chip Apple (chạy Ubuntu ARM64)'],
  ['Ubuntu Desktop', A('https://ubuntu.com/download/desktop'), 'Hệ điều hành cho PC/máy ảo, bản LTS'],
  ['VS Code', A('https://code.visualstudio.com/'), 'Soạn code, extension Remote - SSH để sửa file trên board'],
  ['Git', A('https://git-scm.com/downloads'), 'Clone repo'],
  ['WinSCP', A('https://winscp.net/'), 'Kéo thả file giữa Windows và board (SFTP)']
])}
<h2>Mã nguồn dùng trong khóa học</h2>
${table(['Tên', 'Link', 'Ghi chú'], [
  ['linux-device-driver-1', A('https://github.com/niekiran/linux-device-driver-1'), 'Driver 001 → 008, dts, overlay'],
  ['EmbeddedLinuxBBB', A('https://github.com/niekiran/EmbeddedLinuxBBB'), 'Ứng dụng user space, ghi chú U-Boot/kernel/BusyBox, datasheet (GPLv3)'],
  ['U-Boot', A('https://source.denx.de/u-boot/u-boot'), 'Tài liệu: ' + A('https://docs.u-boot.org/')],
  ['Linux kernel', A('https://www.kernel.org/'), 'Chọn bản longterm (LTS) mới nhất'],
  ['BusyBox', A('https://busybox.net/downloads/'), ''],
  ['Buildroot', A('https://buildroot.org/download.html'), 'Tài liệu: ' + A('https://buildroot.org/docs.html')],
  ['Dropbear SSH', A('https://matt.ucc.asn.au/dropbear/dropbear.html'), ''],
  ['libgpiod', A('https://git.kernel.org/pub/scm/libs/libgpiod/libgpiod.git/'), 'Thư viện và lệnh GPIO cho user space'],
  ['Arm GNU Toolchain', A('https://developer.arm.com/downloads/-/arm-gnu-toolchain-downloads'), 'Toolchain dựng sẵn của Arm (Ubuntu: dùng gói gcc-arm-linux-gnueabihf là đủ)']
])}
<h2>Tài liệu đọc thêm</h2>
${table(['Tên', 'Link', 'Ghi chú'], [
  ['Tài liệu kernel: driver API', A('https://docs.kernel.org/driver-api/'), 'Chính thức, luôn cập nhật'],
  ['Elixir Cross Referencer', A('https://elixir.bootlin.com/linux/latest/source', 'elixir.bootlin.com'), 'Tra định nghĩa hàm, struct theo từng phiên bản kernel'],
  ['Linux Device Drivers, 3rd ed.', A('https://lwn.net/Kernel/LDD3/'), 'Sách miễn phí, nền tảng tốt nhưng API đã cũ (kernel 2.6)'],
  ['LWN.net', A('https://lwn.net/'), 'Tin và bài phân tích về thay đổi trong kernel'],
  ['Device tree specification', A('https://www.devicetree.org/specifications/'), 'Đặc tả chuẩn device tree']
])}
`
});
})();
