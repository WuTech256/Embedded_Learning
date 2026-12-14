/* Phần 5–7: device model & sysfs, GPIO, pinctrl, LCD, làm trên board thật, ôn tập */
(function () {
const { code, sh, run, note, warn, board, pc, defs, steps, flow, table, W, toc } = H;
const L = window.LESSONS;

/* ======================================================================= */
L.push({
  id: 'devmodel', part: 'Phần 5 · Device model & sysfs', title: 'Device model và sysfs',
  sub: 'kobject, kset, ktype, và cách kernel phơi bày toàn bộ thiết bị dưới dạng thư mục /sys.',
  html: `
<h2>Linux device model là gì?</h2>
<p>Là bộ khung chung kernel dùng để quản lý <b>mọi</b> thiết bị: bus nào, driver nào, thiết bị nào gắn với driver nào, quan hệ cha-con (USB device nằm dưới USB hub, nằm dưới USB controller…), quản lý nguồn (suspend theo đúng thứ tự con trước cha), sự kiện hotplug (uevent). Nhờ có khung chung, mọi driver được biểu diễn thống nhất trong <b>sysfs</b>.</p>
${table(['Cấu trúc', 'Đại diện cho'], [['<code>struct bus_type</code>', 'Một loại bus (platform, i2c, usb…): /sys/bus/&lt;tên&gt;'], ['<code>struct device_driver</code>', 'Driver (platform_driver bọc quanh nó): /sys/bus/&lt;bus&gt;/drivers/&lt;tên&gt;'], ['<code>struct device</code>', 'Thiết bị (platform_device bọc quanh nó): /sys/devices/…'], ['<code>struct class</code>', 'Nhóm thiết bị theo chức năng, không theo bus (tty, input, leds, pcd_class…): /sys/class/&lt;tên&gt;']])}
<h2>kobject, kset, ktype</h2>
${defs([
  ['kobject', '"Viên gạch" cơ bản. Được <b>nhúng</b> trong mọi struct device, device_driver, bus_type… Nó có: tên, <b>bộ đếm tham chiếu</b> (kref) để biết khi nào được giải phóng, con trỏ tới <b>cha</b> (tạo cây), và kset/ktype. <b>Mỗi kobject = một thư mục trong /sys</b>.'],
  ['ktype', 'Kiểu của kobject: hàm <code>release</code> (gọi khi tham chiếu về 0), thao tác sysfs (show/store), thuộc tính mặc định.'],
  ['kset', 'Một nhóm kobject (vd mọi thiết bị trong /sys/devices). Bản thân kset cũng chứa một kobject nên cũng là một thư mục. kset còn quyết định cách gửi uevent.'],
  ['Thuộc tính (attribute)', '<b>Mỗi thuộc tính = một file trong thư mục của kobject</b>. Đọc file gọi hàm <code>show</code>, ghi gọi hàm <code>store</code>.']
])}
${flow(['<b>struct pcdev_private_data</b>dữ liệu driver', '<b>struct device</b>do device_create tạo', '<b>struct kobject</b>nhúng trong device', '<b>/sys/class/pcd_class/pcdev-0/</b>thư mục'])}
<p>Driver hiếm khi dùng kobject trực tiếp — ta làm việc với <code>struct device</code>, và nhờ <code>container_of</code> kernel đi qua lại giữa kobject và device (<code>kobj_to_dev()</code>).</p>
<h2>Đi dạo trong /sys</h2>
${table(['Thư mục', 'Có gì'], [['/sys/devices', 'Cây thiết bị thật, theo vị trí phần cứng. Các thư mục khác chủ yếu là <b>symlink</b> trỏ vào đây.'], ['/sys/bus', 'Theo bus: mỗi bus có <code>devices/</code> và <code>drivers/</code>.'], ['/sys/class', 'Theo chức năng.'], ['/sys/module', 'Module đã nạp (và tham số).'], ['/sys/firmware/devicetree', 'Device tree đã nạp.'], ['/sys/kernel', 'Tham số kernel, debug.']])}
${run('ls /sys', 'ls /sys/bus', 'ls /sys/bus/platform/devices', 'ls /sys/class', 'ls /sys/module | head -n 8')}
${run('sudo ./unload_all.sh', 'sudo insmod pcd_platform_driver_dt.ko', 'ls /sys/bus/platform/drivers/pseudo-char-device', 'ls /sys/class/pcd_class', 'cat /sys/class/pcd_class/pcdev-0/dev', 'cat /sys/class/pcd_class/pcdev-0/uevent')}
${note('Quy tắc của sysfs', '<p>Mỗi file một giá trị, dạng văn bản ASCII (hoặc một mảng giá trị cùng kiểu). Không dùng sysfs để truyền dữ liệu lớn hay nhị phân — dùng char device (read/write/ioctl) cho việc đó.</p>')}
${board(sh(String.raw`# trên BBB: dạo device model thật của AM335x
ls /sys/bus/                                   # platform, i2c, spi, usb, gpio…
ls /sys/bus/platform/drivers/ | head -n 30
ls -l /sys/class/leds/                          # 4 đèn USR là thiết bị của class leds
cat /sys/class/leds/beaglebone:green:usr0/trigger
echo none | sudo tee /sys/class/leds/beaglebone:green:usr0/trigger
echo 1 | sudo tee /sys/class/leds/beaglebone:green:usr0/brightness
udevadm monitor --kernel                        # cửa sổ khác: insmod một driver để xem uevent`), 'Trên board thật')}
<p>Tên thư mục LED có thể khác một chút tùy image: xem bằng <code>ls /sys/class/leds/</code>.</p>
`,
  prac: {
    missions: [
      { t: 'Liệt kê các bus: <code>ls /sys/bus</code>.', ck: S => S.hist.some(h => /ls\s+\/sys\/bus\/?$/.test(h.trim())) },
      { t: 'Nạp một driver pcd platform và xem thư mục của nó trong <code>/sys/bus/platform/drivers</code>.', ck: S => S.hist.some(h => /ls\s+\/sys\/bus\/platform\/drivers\/pseudo-char-device/.test(h)) }
    ],
    quiz: [
      { q: 'Mỗi kobject tương ứng với gì trong sysfs?', a: ['Một file', 'Một thư mục', 'Một symlink', 'Một dòng trong /proc'], ok: 1 },
      { q: 'Mỗi attribute tương ứng với?', a: ['Một thư mục', 'Một file', 'Một module', 'Một ioctl'], ok: 1 },
      { q: 'Thứ gì quyết định khi nào kobject được giải phóng?', a: ['Bộ đếm tham chiếu (kref) về 0 → ktype->release', 'rmmod', 'Hết thời gian chờ', 'udev'], ok: 0 },
      { q: '/sys/class khác /sys/bus thế nào?', a: ['Giống nhau', 'class nhóm theo chức năng (leds, tty…), bus nhóm theo cách nối phần cứng', 'class chỉ có trên x86', 'bus chỉ chứa driver'], ok: 1 }
    ],
    cards: [
      { q: 'kobject là gì? Vì sao cần bộ đếm tham chiếu?', a: '<p>Cấu trúc cơ sở của device model: tên, cha, kref, kset, ktype; mỗi kobject là một thư mục sysfs. Bộ đếm tham chiếu đảm bảo đối tượng không bị giải phóng khi còn người dùng (vd file sysfs đang mở); khi về 0 kernel gọi ktype->release.</p>' },
      { q: 'Phân biệt sysfs, procfs, debugfs.', a: '<p>sysfs (/sys): device model, mỗi file một giá trị, ABI ổn định. procfs (/proc): thông tin tiến trình và một số thông tin kernel lịch sử. debugfs (/sys/kernel/debug): cho debug, không có quy tắc, không phải ABI ổn định.</p>', lv: 'trung bình' },
      { q: 'uevent là gì?', a: '<p>Thông báo kernel gửi ra user space (qua netlink) khi kobject được thêm/xóa/thay đổi. Chứa ACTION, DEVPATH, SUBSYSTEM, MAJOR, MINOR, DEVNAME… udev dùng nó để tạo node /dev và nạp module tự động (MODALIAS).</p>' }
    ]
  }
});

/* ======================================================================= */
L.push({
  id: 'sysfs', part: 'Phần 5 · Device model & sysfs', title: 'Thêm thuộc tính sysfs cho driver',
  sub: 'Cho phép đọc số serial và đổi kích thước bộ nhớ của pcdev qua /sys/class/pcd_class/pcdev-N (006_pcd_sysfs).',
  html: `
<h2>Mục tiêu</h2>
<p>Thêm 2 file vào thư mục của mỗi thiết bị:</p>
${table(['File', 'Quyền', 'Ý nghĩa'], [['<code>max_size</code>', 'đọc + ghi (root)', 'Xem / đổi kích thước bộ nhớ thiết bị'], ['<code>serial_num</code>', 'chỉ đọc', 'Xem số serial']])}
<h2>Bước 1: viết hàm show và store</h2>
${code(String.raw`/* show: đọc file. Ghi giá trị vào buf (kích thước PAGE_SIZE), trả về số byte đã ghi */
ssize_t show_serial_num(struct device *dev, struct device_attribute *attr, char *buf)
{
	/* dev là thiết bị trong pcd_class; cha của nó là platform device mang drvdata */
	struct pcdev_private_data *dev_data = dev_get_drvdata(dev->parent);
	return sprintf(buf, "%s\n", dev_data->pdata.serial_number);
}

ssize_t show_max_size(struct device *dev, struct device_attribute *attr, char *buf)
{
	struct pcdev_private_data *dev_data = dev_get_drvdata(dev->parent);
	return sprintf(buf, "%d\n", dev_data->pdata.size);
}

/* store: ghi file. buf chứa chuỗi user ghi (vd "2048\n"), count là độ dài */
ssize_t store_max_size(struct device *dev, struct device_attribute *attr, const char *buf, size_t count)
{
	long result;
	int ret;
	struct pcdev_private_data *dev_data = dev_get_drvdata(dev->parent);

	ret = kstrtol(buf, 10, &result);      /* chuỗi → số, có kiểm tra lỗi */
	if(ret)
		return ret;

	dev_data->pdata.size = result;
	dev_data->buffer = krealloc(dev_data->buffer, dev_data->pdata.size, GFP_KERNEL);
	return count;                          /* báo đã xử lý hết */
}`, '006_pcd_sysfs/pcd_platform_driver_dt_sysfs.c')}
<p>Trong probe, thiết bị được tạo bằng <code>device_create(class, <b>dev</b>, devnum, NULL, "pcdev-%d", …)</code> với tham số cha là platform device — vì thế <code>dev->parent</code> trong show/store chính là platform device đã gắn drvdata.</p>
<h2>Bước 2: khai báo attribute</h2>
${code(String.raw`/* DEVICE_ATTR(tên, quyền, show, store) tạo biến struct device_attribute dev_attr_<tên> */
static DEVICE_ATTR(max_size, S_IRUGO|S_IWUSR, show_max_size, store_max_size);   /* 0644 */
static DEVICE_ATTR(serial_num, S_IRUGO, show_serial_num, NULL);                  /* 0444 */

/* cách mới gọn hơn: hàm phải đặt tên <tên>_show / <tên>_store */
static DEVICE_ATTR_RW(value);     /* value_show + value_store, 0644 */
static DEVICE_ATTR_RO(label);     /* label_show, 0444 */
static DEVICE_ATTR_WO(lcdcmd);    /* lcdcmd_store, 0200 */`, 'linux/device.h')}
<h2>Bước 3: tạo file trong sysfs</h2>
${code(String.raw`/* Cách 1: từng file */
sysfs_create_file(&pcd_dev->kobj, &dev_attr_max_size.attr);
sysfs_create_file(&pcd_dev->kobj, &dev_attr_serial_num.attr);

/* Cách 2: gom thành nhóm (group) */
struct attribute *pcd_attrs[] = {
	&dev_attr_max_size.attr,
	&dev_attr_serial_num.attr,
	NULL                               /* kết thúc mảng */
};
struct attribute_group pcd_attr_group = {
	.attrs = pcd_attrs
};
sysfs_create_group(&pcd_dev->kobj, &pcd_attr_group);

/* Cách 3 (khuyên dùng): tạo device kèm nhóm thuộc tính — không có khoảng hở thời gian
   giữa lúc udev thấy thiết bị và lúc file thuộc tính xuất hiện */
device_create_with_groups(class, parent, devt, drvdata, groups, "tên");`, 'tạo attribute')}
${warn('Lưu ý về store_max_size', '<p>Code mẫu tin tưởng giá trị user ghi vào: số âm, số 0 hay krealloc thất bại (trả NULL, làm mất con trỏ buffer cũ) đều chưa được xử lý. Bài tập dưới đây yêu cầu bạn sửa.</p>')}
<h2>Thực hành</h2>
${run('sudo ./unload_all.sh', 'sudo insmod pcd_sysfs.ko', 'ls -l /sys/class/pcd_class/pcdev-0', 'cat /sys/class/pcd_class/pcdev-0/serial_num', 'cat /sys/class/pcd_class/pcdev-0/max_size', 'echo 2000 > /sys/class/pcd_class/pcdev-0/max_size', 'cat /sys/class/pcd_class/pcdev-0/max_size', 'echo abc > /sys/class/pcd_class/pcdev-0/max_size')}
<p>Ghi chuỗi không phải số → <code>kstrtol</code> trả <code>-EINVAL</code> → shell báo "Invalid argument". Ghi được vì <code>echo … &gt;</code> trong <code>sudo -s</code> chạy bằng root (file có quyền 0644, chủ root).</p>
${board(sh(String.raw`# trên BBB (cần overlay BB-LDD-PCDEV.dtbo, xem bài Device tree trên image mới)
cd ~/ldd/custom_drivers/006_pcd_sysfs && make host
sudo insmod pcd_sysfs.ko
ls /sys/class/pcd_class/pcdev-0/
cat /sys/class/pcd_class/pcdev-0/serial_num /sys/class/pcd_class/pcdev-0/max_size
echo 2000 | sudo tee /sys/class/pcd_class/pcdev-0/max_size
sudo rmmod pcd_sysfs`), 'Trên board thật')}
<p>Node pcdev phải có trong device tree trước: <a href="#hw-dt">Device tree trên image mới</a>. Trên kernel mới nên đổi <code>sprintf</code> trong hàm show thành <code>sysfs_emit</code>.</p>
`,
  prac: {
    missions: [
      { t: 'Nạp <code>pcd_sysfs.ko</code> và đọc <code>serial_num</code> của một thiết bị.', ck: S => S.loaded('pcd_sysfs') && S.hist.some(h => /cat\s+\/sys\/class\/pcd_class\/pcdev-\d\/serial_num/.test(h)) },
      { t: 'Đổi <code>max_size</code> của một thiết bị và đọc lại giá trị mới.', ck: S => S.loaded('pcd_sysfs') && S.hist.some(h => /echo\s+\d+\s*>+\s*\/sys\/class\/pcd_class\/pcdev-\d\/max_size/.test(h)) },
      { t: 'Thử ghi chữ vào <code>max_size</code> để thấy lỗi Invalid argument.', ck: S => S.hist.some(h => /echo\s+[^\d\s][^>]*>\s*\/sys\/class\/pcd_class\/pcdev-\d\/max_size/.test(h)) }
    ],
    quiz: [
      { q: 'DEVICE_ATTR_RW(value) yêu cầu hàm nào?', a: ['show_value, store_value', 'value_show, value_store', 'value_read, value_write', 'Tùy ý'], ok: 1 },
      { q: 'Hàm store nên trả về gì khi thành công?', a: ['0', 'count (số byte đã nhận)', '1', 'PAGE_SIZE'], ok: 1, why: 'Trả 0 khiến lệnh write lặp lại vô hạn hoặc báo lỗi; trả count báo đã dùng hết dữ liệu.' },
      { q: 'S_IRUGO | S_IWUSR tương đương quyền?', a: ['0444', '0644', '0666', '0200'], ok: 1 },
      { q: 'Vì sao nên dùng device_create_with_groups thay vì device_create rồi sysfs_create_group?', a: ['Nhanh hơn', 'Thuộc tính có mặt trước khi uevent gửi tới user space, tránh race với udev', 'Bắt buộc từ kernel 3.0', 'Không có khác biệt'], ok: 1 },
      { q: 'Kích thước buf trong show là?', a: ['64 byte', 'PAGE_SIZE (4096)', 'Không giới hạn', 'count'], ok: 1 }
    ],
    cloze: [
      { title: 'Thuộc tính và nhóm', code: String.raw`static [[DEVICE_ATTR]](max_size, S_IRUGO|S_IWUSR, show_max_size, store_max_size);
static DEVICE_ATTR(serial_num, [[S_IRUGO]], show_serial_num, NULL);

struct attribute *pcd_attrs[] = {
	&[[dev_attr_max_size]].attr,
	&dev_attr_serial_num.attr,
	[[NULL]]
};
struct attribute_group pcd_attr_group = { .[[attrs]] = pcd_attrs };` },
      { title: 'Hàm show', code: String.raw`ssize_t show_max_size(struct device *dev, struct device_attribute *attr, char *buf)
{
	struct pcdev_private_data *dev_data = [[dev_get_drvdata]](dev->[[parent]]);
	return [[sprintf]](buf, "%d\n", dev_data->pdata.size);
}` }
    ],
    bug: [
      { title: 'store_max_size có lỗi khi krealloc thất bại. Dòng nào?', code: String.raw`ssize_t store_max_size(struct device *dev, struct device_attribute *attr, const char *buf, size_t count)
{
	long result;
	struct pcdev_private_data *d = dev_get_drvdata(dev->parent);
	if (kstrtol(buf, 10, &result) || result <= 0)
		return -EINVAL;
	d->buffer = krealloc(d->buffer, result, GFP_KERNEL);
	d->pdata.size = result;
	return count;
}`, bad: [7], why: 'Nếu krealloc trả NULL, con trỏ cũ bị mất (rò rỉ) và buffer = NULL. Phải lưu vào biến tạm: p = krealloc(...); if (!p) return -ENOMEM; d->buffer = p;' }
    ],
    cards: [
      { q: 'Các bước thêm một thuộc tính sysfs cho device?', a: '<p>1) Viết show/store. 2) Khai báo bằng DEVICE_ATTR/DEVICE_ATTR_RW/RO/WO. 3) Đưa vào attribute_group và tạo bằng device_create_with_groups (hoặc sysfs_create_group/device_add_groups). Xóa bằng sysfs_remove_group hoặc tự động khi device bị hủy.</p>' },
      { q: 'Khi nào dùng sysfs, khi nào dùng ioctl hoặc char device?', a: '<p>sysfs: cấu hình/trạng thái đơn giản, mỗi file một giá trị, dễ dùng từ shell. Char device read/write: luồng dữ liệu. ioctl: lệnh điều khiển phức tạp, nhiều tham số, cần nguyên tử.</p>', lv: 'trung bình' },
      { q: 'Vì sao dùng kstrtol thay vì simple_strtol/atoi?', a: '<p>kstrtol kiểm tra lỗi (chuỗi không hợp lệ, tràn số) và trả mã lỗi; simple_strtol bị coi là lỗi thời vì bỏ qua lỗi. Kernel không có atoi của libc.</p>' }
    ]
  }
});

/* ======================================================================= */
L.push({
  id: 'gpio', part: 'Phần 6 · GPIO, pinctrl & LCD', title: 'GPIO: phần cứng và gpiolib',
  sub: 'Driver gpio-sysfs: khai báo các chân trong device tree, lấy descriptor bằng gpiod, điều khiển qua /sys/class/bone_gpios (007_gpio_sysfs).',
  html: `
${toc([['g-hw', 'GPIO trên AM335x'], ['g-lib', 'gpiolib'], ['g-dt', 'Khai báo trong DT'], ['g-drv', 'Driver gpio-sysfs'], ['g-lab', 'Thực hành']])}
<h2 id="g-hw">GPIO trên AM335x</h2>
<p>GPIO (General Purpose Input/Output) là chân có thể lập trình làm đầu vào (đọc nút nhấn) hay đầu ra (bật LED). AM335x có <b>4 khối GPIO</b> (GPIO0…GPIO3), mỗi khối 32 chân, mỗi khối có vùng thanh ghi riêng. Ký hiệu <code>gpio1_22</code> = khối 1, chân 22 (số kiểu cũ 32×1+22 = 54).</p>
${W('gpioaddr')}
<p>Muốn bật LED USR1 bằng thanh ghi trực tiếp: xóa bit 22 trong <code>GPIO_OE</code> của GPIO1 (thành đầu ra), rồi ghi <code>1&lt;&lt;22</code> vào <code>GPIO_SETDATAOUT</code>. Nhưng driver <b>không</b> nên tự làm vậy — đã có driver GPIO controller (<code>gpio-omap</code>) làm việc đó.</p>
<h2 id="g-lib">gpiolib: lớp trừu tượng GPIO của kernel</h2>
${flow(['<b>Driver của bạn</b>(consumer) gpiod_set_value()', '<b>gpiolib</b>API chung', '<b>gpio-omap</b>(provider/controller driver)', '<b>Thanh ghi GPIO1</b>SETDATAOUT'])}
${defs([['Provider (gpio_chip)', 'Driver của bộ điều khiển GPIO, biết thanh ghi cụ thể. Đăng ký <code>struct gpio_chip</code> với gpiolib.'], ['Consumer', 'Driver dùng GPIO (driver LED, LCD, của bạn). Chỉ gọi API chung, không biết thanh ghi.'], ['GPIO descriptor (<code>struct gpio_desc *</code>)', 'Đại diện một chân. API mới (<code>gpiod_*</code>, linux/gpio/consumer.h) dùng descriptor thay cho số nguyên cũ (<code>gpio_request(54)</code> — đã lỗi thời).']])}
${table(['API (linux/gpio/consumer.h)', 'Làm gì'], [['<code>devm_gpiod_get(dev, "con_id", flags)</code>', 'Lấy chân khai báo trong DT bằng thuộc tính <code>&lt;con_id&gt;-gpios</code>. flags: GPIOD_ASIS, GPIOD_IN, GPIOD_OUT_LOW, GPIOD_OUT_HIGH.'], ['<code>devm_fwnode_gpiod_get(dev, fwnode, "con_id", flags, label)</code>', 'Lấy chân từ <b>node con</b> (dùng trong gpio-sysfs; bản cũ tên <code>devm_fwnode_get_gpiod_from_child</code>).'], ['<code>gpiod_direction_input(d)</code> / <code>gpiod_direction_output(d, val)</code>', 'Đặt hướng.'], ['<code>gpiod_get_direction(d)</code>', '0 = out, 1 = in.'], ['<code>gpiod_set_value(d, v)</code> / <code>gpiod_get_value(d)</code>', 'Ghi/đọc mức <b>logic</b> (đã tính ACTIVE_LOW). Dùng bản <code>_cansleep</code> nếu controller nằm sau I2C/SPI.'], ['<code>gpiod_to_irq(d)</code>', 'Lấy số ngắt của chân (nút nhấn).']])}
<h2 id="g-dt">Khai báo trong device tree</h2>
${code(String.raw`bone_gpio_devs {
	compatible = "org,bone-gpio-sysfs";
	pinctrl-names = "default";
	pinctrl-0 = <&p8_gpios>;          /* cấu hình pin mux (bài sau) */

	gpio1 {
		label = "gpio2.2";
		bone-gpios = <&gpio2 2 GPIO_ACTIVE_HIGH>;   /* <&controller số-chân cờ> */
	};
	gpio2 {
		label = "gpio2.7";
		bone-gpios = <&gpio2 7 GPIO_ACTIVE_HIGH>;
	};
	/* ... gpio2.8 … gpio2.12 ... */
	led1 {
		label = "usrled1:gpio1.22";
		bone-gpios = <&gpio1 22 GPIO_ACTIVE_HIGH>;
	};
	led2 {
		label = "usrled2:gpio1.23";
		bone-gpios = <&gpio1 23 GPIO_ACTIVE_HIGH>;
	};
};`, 'am335x-boneblack-lddcourse.dtsi (007)')}
<p>Tên thuộc tính <code>bone-gpios</code> = <b>con_id</b> "bone" + hậu tố "-gpios". Driver sẽ xin chân với con_id "bone".</p>
<h2 id="g-drv">Driver gpio-sysfs</h2>
${code(String.raw`struct gpiodev_private_data {
	char label[20];
	struct gpio_desc *desc;
};

ssize_t direction_show(struct device *dev, struct device_attribute *attr, char *buf)
{
	struct gpiodev_private_data *dev_data = dev_get_drvdata(dev);
	int dir = gpiod_get_direction(dev_data->desc);
	if(dir < 0)
		return dir;
	return sprintf(buf, "%s\n", dir ? "in" : "out");
}

ssize_t direction_store(struct device *dev, struct device_attribute *attr, const char *buf, size_t count)
{
	int ret;
	struct gpiodev_private_data *dev_data = dev_get_drvdata(dev);
	if(sysfs_streq(buf, "in"))                       /* so sánh, bỏ qua \n ở cuối */
		ret = gpiod_direction_input(dev_data->desc);
	else if(sysfs_streq(buf, "out"))
		ret = gpiod_direction_output(dev_data->desc, 0);
	else
		ret = -EINVAL;
	return ret ? : count;
}

ssize_t value_store(struct device *dev, struct device_attribute *attr, const char *buf, size_t count)
{
	long value;
	struct gpiodev_private_data *dev_data = dev_get_drvdata(dev);
	int ret = kstrtol(buf, 0, &value);
	if(ret)
		return ret;
	gpiod_set_value(dev_data->desc, value);
	return count;
}
/* value_show, label_show tương tự */

static DEVICE_ATTR_RW(direction);
static DEVICE_ATTR_RW(value);
static DEVICE_ATTR_RO(label);
static struct attribute *gpio_attrs[] = { &dev_attr_direction.attr, &dev_attr_value.attr, &dev_attr_label.attr, NULL };
static struct attribute_group gpio_attr_group = { .attrs = gpio_attrs };
static const struct attribute_group *gpio_attr_groups[] = { &gpio_attr_group, NULL };

int gpio_sysfs_probe(struct platform_device *pdev)
{
	struct device *dev = &pdev->dev;
	struct device_node *parent = pdev->dev.of_node, *child = NULL;
	struct gpiodev_private_data *dev_data;
	const char *name;
	int i = 0, ret;

	gpio_drv_data.total_devices = of_get_child_count(parent);
	if(!gpio_drv_data.total_devices){
		dev_err(dev, "No devices found\n");
		return -EINVAL;
	}
	dev_info(dev, "Total devices found = %d\n", gpio_drv_data.total_devices);
	gpio_drv_data.dev = devm_kzalloc(dev, sizeof(struct device *) * gpio_drv_data.total_devices, GFP_KERNEL);

	for_each_available_child_of_node(parent, child)
	{
		dev_data = devm_kzalloc(dev, sizeof(*dev_data), GFP_KERNEL);
		if(of_property_read_string(child, "label", &name)){
			dev_warn(dev, "Missing label information\n");
			snprintf(dev_data->label, sizeof(dev_data->label), "unkngpio%d", i);
		}else{
			strcpy(dev_data->label, name);
			dev_info(dev, "GPIO label = %s\n", dev_data->label);
		}

		dev_data->desc = devm_fwnode_get_gpiod_from_child(dev, "bone", &child->fwnode, GPIOD_ASIS, dev_data->label);
		if(IS_ERR(dev_data->desc)){
			ret = PTR_ERR(dev_data->desc);
			if(ret == -ENOENT)
				dev_err(dev, "No GPIO has been assigned to the requested function and/or index\n");
			return ret;
		}
		ret = gpiod_direction_output(dev_data->desc, 0);

		/* /sys/class/bone_gpios/<label>/{direction,value,label} */
		gpio_drv_data.dev[i] = device_create_with_groups(gpio_drv_data.class_gpio, dev, 0, dev_data, gpio_attr_groups, dev_data->label);
		if(IS_ERR(gpio_drv_data.dev[i]))
			return PTR_ERR(gpio_drv_data.dev[i]);
		i++;
	}
	return 0;
}`, '007_gpio_sysfs/gpio-sysfs.c (rút gọn)')}
<p>Lưu ý <code>device_create_with_groups(…, 0, dev_data, …)</code>: dev_t = 0 nghĩa là <b>không</b> có file /dev — thiết bị này chỉ sống trong sysfs. <code>dev_data</code> được gắn làm drvdata của thiết bị mới, nên show/store gọi <code>dev_get_drvdata(dev)</code> (không phải dev->parent như bài 006).</p>
<h2 id="g-lab">Thực hành: bật tắt LED USR1, USR2 trên board ảo</h2>
<p>Nhìn đèn USR1, USR2 ở hình board (nút "Phần cứng" ở đầu khung board ảo):</p>
${run('sudo ./unload_all.sh', 'sudo insmod gpio-sysfs.ko', 'dmesg | tail -n 12', 'ls /sys/class/bone_gpios', 'cat /sys/class/bone_gpios/usrled1:gpio1.22/direction', 'echo 1 > /sys/class/bone_gpios/usrled1:gpio1.22/value', 'echo 1 > /sys/class/bone_gpios/usrled2:gpio1.23/value', 'echo 0 > /sys/class/bone_gpios/usrled1:gpio1.22/value')}
${warn('Trên board thật', '<p>Trong <code>am335x-bone-common.dtsi</code>, 4 LED USR đã được driver <code>leds-gpio</code> giữ. Nếu node led1/led2 trong bone_gpio_devs xin cùng chân, probe sẽ lỗi <code>-EBUSY</code> ("Device or resource busy"). Cách xử lý: tắt node LED tương ứng trong dts (hoặc dùng sẵn <code>/sys/class/leds/beaglebone:green:usr1/brightness</code>). Board ảo chỉ để leds-gpio giữ USR0 (heartbeat) và USR3 (hoạt động).</p>')}
${board(sh(String.raw`# trên BBB: xem gpiolib của board thật (không cần driver của khóa học)
sudo cat /sys/kernel/debug/gpio | head -n 40     # chân nào đang bị ai giữ
sudo apt install -y gpiod                         # công cụ dòng lệnh của libgpiod
gpiodetect                                        # 4 bank gpiochip0…3, mỗi bank 32 chân
gpioinfo | grep -i "P8_07\|usr"                    # tên chân theo header (tùy image)`), 'Trên board thật')}
<p>Chạy driver 007 với LED thật ở P8.7, và cách mượn 4 đèn USR khỏi <code>leds-gpio</code>: <a href="#hw-labs">Chạy lần lượt 001 → 008 trên board</a>. Kernel ≥ 6.3 phải đổi <code>devm_fwnode_get_gpiod_from_child</code> thành <code>devm_fwnode_gpiod_get</code>: <a href="#hw-port">Sửa code repo cho kernel mới</a>.</p>
`,
  prac: {
    missions: [
      { t: 'Nạp <code>gpio-sysfs.ko</code> và liệt kê <code>/sys/class/bone_gpios</code>.', ck: S => S.loaded('gpio_sysfs') && S.hist.some(h => /ls\s+\/sys\/class\/bone_gpios/.test(h)) },
      { t: 'Bật LED USR1 (gpio1.22).', ck: S => S.gpio['gpio1.22'] && S.gpio['gpio1.22'].val === 1 },
      { t: 'Bật đồng thời USR1 và USR2, rồi tắt USR1.', ck: S => S.gpio['gpio1.23'] && S.gpio['gpio1.23'].val === 1 && S.gpio['gpio1.22'] && S.gpio['gpio1.22'].val === 0 && S.hist.some(h => /echo\s+0\s*>.*gpio1\.22\/value/.test(h)) },
      { t: 'Đổi hướng một chân thành input rồi đọc <code>direction</code>.', ck: S => S.hist.some(h => /echo\s+in\s*>.*\/direction/.test(h)) }
    ],
    quiz: [
      { q: 'gpio1_22 có số GPIO kiểu cũ là?', a: ['22', '54', '122', '44'], ok: 1 },
      { q: 'Thuộc tính DT "bone-gpios" được lấy bằng con_id nào?', a: ['"bone-gpios"', '"bone"', '"gpios"', '"bone_gpio"'], ok: 1 },
      { q: 'Vì sao nên dùng gpiod_* thay vì tự ghi thanh ghi GPIO?', a: ['Chạy nhanh hơn', 'Độc lập phần cứng, có khóa/quản lý quyền sở hữu chân, tính ACTIVE_LOW, dùng lại được trên SoC khác', 'Bắt buộc về giấy phép', 'Không có lý do'], ok: 1 },
      { q: 'gpiod_get_direction trả 1 nghĩa là?', a: ['output', 'input', 'lỗi', 'mức cao'], ok: 1 },
      { q: 'Chân đã bị driver khác giữ. devm_gpiod_get trả?', a: ['NULL', 'ERR_PTR(-EBUSY)', '0', 'Chân vẫn dùng chung được'], ok: 1 }
    ],
    cloze: [
      { title: 'Lấy GPIO từ node con và tạo thiết bị sysfs', code: String.raw`for_each_available_child_of_node(parent, child) {
	dev_data->desc = devm_fwnode_get_gpiod_from_child(dev, [["bone"]], &child->fwnode, [[GPIOD_ASIS]], dev_data->label);
	if ([[IS_ERR]](dev_data->desc))
		return PTR_ERR(dev_data->desc);
	ret = [[gpiod_direction_output]](dev_data->desc, 0);
	gpio_drv_data.dev[i] = [[device_create_with_groups]](gpio_drv_data.class_gpio, dev, 0, dev_data, gpio_attr_groups, dev_data->label);
}` },
      { title: 'value_store', code: String.raw`ssize_t value_store(struct device *dev, struct device_attribute *attr, const char *buf, size_t count)
{
	long value;
	struct gpiodev_private_data *dev_data = [[dev_get_drvdata]](dev);
	int ret = [[kstrtol]](buf, 0, &value);
	if (ret)
		return ret;
	[[gpiod_set_value]](dev_data->desc, value);
	return [[count]];
}` }
    ],
    bug: [
      { title: 'direction_store không bao giờ nhận "out". Vì sao?', code: String.raw`ssize_t direction_store(struct device *dev, struct device_attribute *attr, const char *buf, size_t count)
{
	struct gpiodev_private_data *d = dev_get_drvdata(dev);
	int ret;
	if (strcmp(buf, "in") == 0)
		ret = gpiod_direction_input(d->desc);
	else if (strcmp(buf, "out") == 0)
		ret = gpiod_direction_output(d->desc, 0);
	else
		ret = -EINVAL;
	return ret ? ret : count;
}`, bad: [5, 7], why: 'echo thêm "\\n" vào cuối ("out\\n"), nên strcmp không bằng. Dùng sysfs_streq() — so sánh bỏ qua ký tự xuống dòng cuối.' }
    ],
    cards: [
      { q: 'gpiolib là gì? Provider và consumer?', a: '<p>Framework GPIO chung của kernel. Provider (gpio_chip) là driver của controller, biết thanh ghi; consumer là driver dùng chân qua API gpiod_*. gpiolib quản lý quyền sở hữu chân, hướng, ánh xạ DT, ACTIVE_LOW, xuất ra user space (/dev/gpiochipN).</p>' },
      { q: 'Integer GPIO API và descriptor API khác nhau thế nào?', a: '<p>API cũ dùng số toàn cục (gpio_request(54)) — số phụ thuộc thứ tự đăng ký controller, không an toàn. API mới dùng struct gpio_desc lấy từ DT/ACPI theo con_id (gpiod_get), tự xử lý active-low, có bản devm.</p>' },
      { q: 'GPIO_ACTIVE_LOW nghĩa là gì?', a: '<p>Chân tích cực thấp: mức logic 1 (bật) tương ứng điện áp thấp. gpiod_set_value(d, 1) sẽ kéo chân xuống 0V. Driver không cần quan tâm; dùng gpiod_set_raw_value nếu muốn mức vật lý.</p>', lv: 'trung bình' },
      { q: 'User space điều khiển GPIO hiện đại bằng cách nào?', a: '<p>Qua char device /dev/gpiochipN và thư viện libgpiod (gpioset, gpioget, gpioinfo). Giao diện /sys/class/gpio (export) đã lỗi thời.</p>', lv: 'trung bình' },
      { q: 'gpiod_set_value và gpiod_set_value_cansleep khác nhau?', a: '<p>Controller nằm sau bus chậm (I2C/SPI GPIO expander) cần ngủ khi truy cập → phải dùng _cansleep trong ngữ cảnh được ngủ. gpiod_set_value dùng được trong ngắt nhưng chỉ với controller không ngủ (gpiod_cansleep() trả false).</p>', lv: 'nâng cao' }
    ]
  }
});

/* ======================================================================= */
L.push({
  id: 'pinctrl', part: 'Phần 6 · GPIO, pinctrl & LCD', title: 'Pin multiplexing và pinctrl',
  sub: 'Một chân vật lý có tới 8 chức năng. Chọn chức năng GPIO cho các chân LCD bằng device tree.',
  html: `
<h2>Pin multiplexing (pin mux)</h2>
<p>AM335x có nhiều khối ngoại vi hơn số chân. Vì vậy mỗi chân (pad) có thể làm <b>1 trong 8 chức năng</b> (mode 0–7). Ví dụ chân P8.7 của BBB: mode 0 là <code>gpmc_advn_ale</code> (bus bộ nhớ ngoài), mode 2 là <code>timer4</code>, mode 7 là <code>gpio2_2</code>. Muốn dùng làm GPIO, phải đặt mode 7.</p>
<p>Mỗi pad có một <b>thanh ghi cấu hình 32 bit</b> trong khối Control Module (base <code>0x44E10000</code>, các thanh ghi conf_* từ offset 0x800):</p>
${table(['Bit', 'Tên', 'Ý nghĩa'], [['2:0', 'MUXMODE', 'Chọn chức năng 0–7'], ['3', 'PULLUDEN', '0 = bật điện trở kéo, 1 = tắt'], ['4', 'PULLTYPESEL', '0 = kéo xuống, 1 = kéo lên'], ['5', 'RXACTIVE', '1 = cho phép nhận (bắt buộc cho chân input)'], ['6', 'SLEWCTRL', '0 = sườn nhanh, 1 = chậm']])}
${W('pinmux')}
<h2>pinctrl subsystem</h2>
<p>Driver không tự ghi thanh ghi pad. Kernel có <b>pinctrl subsystem</b>: driver <code>pinctrl-single</code> quản lý vùng thanh ghi pad của AM335x. Ta khai báo cấu hình trong node <code>&amp;am33xx_pinmux</code>, rồi thiết bị tham chiếu tới nó:</p>
${code(String.raw`&am33xx_pinmux {
	p8_gpios: bone_p8_gpios {
		pinctrl-single,pins = <
			AM33XX_PADCONF(AM335X_PIN_GPMC_ADVN_ALE, PIN_OUTPUT, MUX_MODE7)   /* P8.7  gpio2_2  RS */
			AM33XX_PADCONF(AM335X_PIN_LCD_DATA1, PIN_OUTPUT, MUX_MODE7)       /* P8.46 gpio2_7  RW */
			AM33XX_PADCONF(AM335X_PIN_LCD_DATA2, PIN_OUTPUT, MUX_MODE7)       /* P8.43 gpio2_8  EN */
			AM33XX_PADCONF(AM335X_PIN_LCD_DATA3, PIN_OUTPUT, MUX_MODE7)       /* P8.44 gpio2_9  D4 */
			AM33XX_PADCONF(AM335X_PIN_LCD_DATA4, PIN_OUTPUT, MUX_MODE7)       /* P8.41 gpio2_10 D5 */
			AM33XX_PADCONF(AM335X_PIN_LCD_DATA5, PIN_OUTPUT, MUX_MODE7)       /* P8.42 gpio2_11 D6 */
			AM33XX_PADCONF(AM335X_PIN_LCD_DATA6, PIN_OUTPUT, MUX_MODE7)       /* P8.39 gpio2_12 D7 */
		>;
	};
};

lcd16x2 {
	compatible = "org,lcd16x2";
	pinctrl-names = "default";       /* tên các trạng thái */
	pinctrl-0 = <&p8_gpios>;         /* cấu hình cho trạng thái thứ 0 ("default") */
	/* ... */
};

&tda19988 {                          /* chip HDMI cũng dùng các chân lcd_data → tắt nó */
	status = "disabled";
};`, 'am335x-boneblack-lddcourse.dtsi (008)')}
${defs([['AM33XX_PADCONF(pin, conf, mux)', 'Macro (include/dt-bindings/pinctrl/am33xx.h) sinh ra cặp <code>&lt;offset giá-trị&gt;</code> cho pinctrl-single. Kernel cũ dùng <code>AM33XX_IOPAD(0x890, PIN_OUTPUT | MUX_MODE7)</code>.'], ['PIN_OUTPUT', '= 0x08 (tắt pull, không nhận). PIN_INPUT = 0x28, PIN_OUTPUT_PULLUP = 0x10, PIN_INPUT_PULLUP = 0x30.'], ['pinctrl-names / pinctrl-N', 'Thiết bị có thể có nhiều trạng thái chân ("default", "sleep", "idle"). Trước khi gọi probe, driver core <b>tự áp</b> trạng thái "default" — driver không cần gọi gì.']])}
${note('Xem thông tin chân trên board thật', '<p><code>sudo cat /sys/kernel/debug/pinctrl/44e10800.pinmux-pinctrl-single/pins</code> liệt kê giá trị từng pad. Bảng chân P8/P9 với mode của từng chân có trong System Reference Manual của BBB.</p>')}
${warn('Chân đã bị dùng', '<p>Các chân lcd_data mặc định thuộc HDMI (tda19988) và eMMC dùng một số chân P8 khác. Trước khi chọn chân cho dự án, kiểm tra trong bảng chân xem nó có bị chức năng khác trên board giữ không.</p>')}
${board(sh(String.raw`# trên BBB: xem pinctrl thật
sudo ls /sys/kernel/debug/pinctrl/
sudo cat /sys/kernel/debug/pinctrl/*pinmux*/pins | grep -E "pin (36|41|42|43|44|45|46) "   # thanh ghi pad của các chân LCD
sudo cat /sys/kernel/debug/pinctrl/*pinmux*/pinmux-pins | grep -v UNCLAIMED | head -n 30
sudo cat /sys/kernel/debug/pinctrl/*pinmux*/pingroups | grep -A8 ldd`), 'Trên board thật')}
<p>Số chân trong debugfs là chỉ số pad = offset / 4 (vd P8.7 offset 0x090 → pin 36). Các chân P8.39–P8.46 mặc định thuộc HDMI: tắt bằng <code>disable_uboot_overlay_video=1</code> trong <code>/boot/uEnv.txt</code>, chi tiết ở <a href="#hw-dt">Device tree trên image mới</a>.</p>
`,
  prac: {
    quiz: [
      { q: 'Muốn chân P8.7 làm GPIO (gpio2_2), mode là?', a: ['0', '2', '7', '5'], ok: 2 },
      { q: 'Chân làm input đọc nút nhấn cần bit nào?', a: ['Bit 3 = 1', 'Bit 5 RXACTIVE = 1', 'Bit 6 = 1', 'Không cần'], ok: 1 },
      { q: 'PIN_OUTPUT | MUX_MODE7 có giá trị thanh ghi?', a: ['0x07', '0x0F', '0x27', '0x2F'], ok: 1, why: '0x08 (tắt pull) | 7 = 0x0F.' },
      { q: 'Ai áp cấu hình pinctrl "default" cho thiết bị?', a: ['Driver phải gọi pinctrl_select_state trong probe', 'Driver core tự áp trước khi gọi probe', 'u-boot', 'udev'], ok: 1 },
      { q: 'Vì sao dtsi 008 tắt node &tda19988?', a: ['Tiết kiệm điện', 'Chip HDMI dùng chung các chân lcd_data mà LCD cần làm GPIO', 'Nó gây lỗi biên dịch', 'Để bật LED'], ok: 1 }
    ],
    cloze: [
      { title: 'Cấu hình chân và gắn vào thiết bị', code: String.raw`&am33xx_pinmux {
	p8_gpios: bone_p8_gpios {
		[[pinctrl-single,pins]] = <
			AM33XX_PADCONF(AM335X_PIN_GPMC_ADVN_ALE, [[PIN_OUTPUT]], [[MUX_MODE7]])
		>;
	};
};

lcd16x2 {
	[[pinctrl-names]] = "default";
	pinctrl-0 = <[[&p8_gpios]]>;
};` }
    ],
    cards: [
      { q: 'Pin multiplexing là gì? Vì sao cần?', a: '<p>Một chân vật lý có thể nối tới nhiều khối ngoại vi; thanh ghi cấu hình pad chọn khối nào được dùng. Cần vì SoC có nhiều chức năng hơn số chân của vỏ chip.</p>' },
      { q: 'pinctrl subsystem làm gì?', a: '<p>Quản lý pin mux và cấu hình chân (pull, drive strength, slew) thống nhất. Pin controller driver (pinctrl-single trên AM335x) đọc cấu hình từ DT; thiết bị khai báo pinctrl-names/pinctrl-N; driver core áp "default" trước probe; driver có thể đổi state (sleep) bằng pinctrl_select_state.</p>' },
      { q: 'pinctrl và gpiolib liên quan thế nào?', a: '<p>pinctrl chọn chức năng của chân (mux sang GPIO), gpiolib điều khiển giá trị/hướng khi chân đã là GPIO. Nhiều SoC nối hai thứ qua gpio-ranges để gpiolib tự yêu cầu pinctrl khi xin chân.</p>', lv: 'nâng cao' }
    ]
  }
});

/* ======================================================================= */
L.push({
  id: 'lcd', part: 'Phần 6 · GPIO, pinctrl & LCD', title: 'Dự án: LCD 16x2 (HD44780)',
  sub: 'Nối LCD vào 7 chân GPIO, hiểu giao thức 4 bit, rồi điều khiển: (1) từ ứng dụng qua gpio-sysfs, (2) bằng platform driver riêng (008).',
  html: `
${toc([['l-hw', 'Phần cứng'], ['l-proto', 'Giao thức 4 bit'], ['l-cmd', 'Lệnh HD44780'], ['l-app', 'Cách 1: ứng dụng'], ['l-drv', 'Cách 2: driver'], ['l-real', 'Board thật']])}
<h2 id="l-hw">Phần cứng và cách nối</h2>
<p>Màn LCD ký tự 16x2 dùng chip điều khiển <b>HD44780</b> (hoặc tương thích). 16 chân: nguồn, độ tương phản, 3 chân điều khiển, 8 chân dữ liệu, đèn nền. Dùng <b>chế độ 4 bit</b> để chỉ cần D4–D7 → tổng 7 GPIO.</p>
${table(['Chân LCD', 'Chức năng', 'Chân BBB', 'GPIO'], [
  ['1 VSS', 'GND', 'P9.1', '—'], ['2 VDD', '+5V', 'P9.7 (SYS_5V)', '—'], ['3 V0', 'Tương phản (biến trở 10k)', '—', '—'],
  ['4 RS', 'Register Select: 0 = lệnh, 1 = dữ liệu', 'P8.7', 'gpio2.2'], ['5 RW', 'Read/Write: 0 = ghi', 'P8.46', 'gpio2.7'], ['6 EN', 'Enable: chốt dữ liệu ở sườn xuống', 'P8.43', 'gpio2.8'],
  ['11 D4', 'Data', 'P8.44', 'gpio2.9'], ['12 D5', 'Data', 'P8.41', 'gpio2.10'], ['13 D6', 'Data', 'P8.42', 'gpio2.11'], ['14 D7', 'Data', 'P8.39', 'gpio2.12'],
  ['15 A / 16 K', 'Đèn nền', '+5V qua điện trở / GND', '—']])}
${warn('Mức điện áp', '<p>Chân BBB chỉ chịu <b>3.3V</b>. LCD cấp 5V vẫn nhận mức logic 3.3V từ BBB khi ta chỉ ghi (RW luôn = 0). <b>Không bao giờ</b> đọc từ LCD 5V (RW = 1) khi không có mạch chuyển mức — LCD sẽ đẩy 5V vào chân BBB và có thể làm hỏng chip.</p>')}
<h2 id="l-proto">Giao thức 4 bit</h2>
${steps(['Đặt RS (0 = lệnh, 1 = ký tự) và RW = 0.', 'Đặt <b>nửa cao</b> (4 bit cao) của byte lên D7..D4.', 'Tạo xung EN: 0 → 1 → 0. LCD chốt dữ liệu ở sườn xuống.', 'Đặt <b>nửa thấp</b> lên D7..D4, tạo xung EN lần nữa.', 'Chờ LCD xử lý (~40µs; lệnh xóa màn hình 0x01 cần ~1.6ms).'])}
<p>Bên dưới, mỗi lần bấm "Gửi" sẽ thực sự lái các chân GPIO của LCD trên board ảo (bấm "Phần cứng" ở khung board ảo để xem). Bấm "Khởi tạo LCD" trước nếu LCD chưa được khởi tạo:</p>
${W('lcdnibble')}
<h3>Trình tự khởi tạo (4 bit)</h3>
${code(String.raw`void lcd_init(void)
{
	/* chờ >40 ms sau khi cấp nguồn */
	gpio_write_value(RS, 0); gpio_write_value(RW, 0);
	write_4_bits(0x03); mdelay(5);     /* 3 lần 0x3: đưa LCD về trạng thái biết trước */
	write_4_bits(0x03); udelay(150);
	write_4_bits(0x03);
	write_4_bits(0x02);                /* chuyển sang chế độ 4 bit */

	lcd_send_command(0x28);   /* Function set: 4 bit, 2 dòng, font 5x8 */
	lcd_send_command(0x0E);   /* Display ON, cursor ON, không nhấp nháy */
	lcd_send_command(0x01);   /* Clear display */
	lcd_send_command(0x06);   /* Entry mode: tăng địa chỉ, không dịch màn hình */
}`, 'lcd.c (ý chính)')}
<h2 id="l-cmd">Các lệnh hay dùng</h2>
${table(['Lệnh', 'Ý nghĩa'], [['0x01', 'Xóa màn hình, con trỏ về đầu'], ['0x02', 'Con trỏ về đầu (không xóa), hủy dịch'], ['0x06', 'Entry mode: con trỏ tăng sau mỗi ký tự'], ['0x0C / 0x0E / 0x0F', 'Bật màn hình: không con trỏ / có con trỏ / con trỏ nhấp nháy'], ['0x08', 'Tắt màn hình'], ['0x18 / 0x1C', 'Dịch toàn màn hình sang trái / phải'], ['0x28', '4 bit, 2 dòng, 5x8'], ['0x80 + cột', 'Đặt con trỏ dòng 1 (DDRAM 0x00–0x27)'], ['0xC0 + cột', 'Đặt con trỏ dòng 2 (DDRAM 0x40–0x67)']])}
<h2 id="l-app">Cách 1: ứng dụng user space + driver gpio-sysfs</h2>
<p>Driver gpio-sysfs (bài trước) đã tạo <code>/sys/class/bone_gpios/gpio2.2/value</code>… Ứng dụng <code>lcd_app</code> (007_gpio_sysfs_lcd) chỉ việc ghi "0"/"1" vào các file đó để tạo giao thức 4 bit:</p>
${code(String.raw`#define SYS_GPIO_PATH "/sys/class/bone_gpios"

int gpio_write_value(char *gpio_label, uint8_t out_value)
{
	int fd;
	char buf[SOME_BYTES];
	snprintf(buf, sizeof(buf), SYS_GPIO_PATH "/%s/value", gpio_label);
	fd = open(buf, O_WRONLY);
	if (fd < 0) {
		perror("gpio write value");
		return fd;
	}
	if (out_value)
		write(fd, "1", 2);
	else
		write(fd, "0", 2);
	close(fd);
	return 0;
}

static void write_4_bits(uint8_t data)
{
	gpio_write_value(GPIO_23_D4, (data >> 0) & 0x1);
	gpio_write_value(GPIO_24_D5, (data >> 1) & 0x1);
	gpio_write_value(GPIO_25_D6, (data >> 2) & 0x1);
	gpio_write_value(GPIO_26_D7, (data >> 3) & 0x1);
	lcd_enable();                    /* EN 0 → 1 → 0 */
}`, '007_gpio_sysfs_lcd/gpio.c + lcd.c')}
${run('sudo ./unload_all.sh', 'sudo insmod gpio-sysfs.ko', 'ls /sys/class/bone_gpios', 'sudo ./lcd_app.elf')}
<p>Ứng dụng hỏi tin nhắn; gõ ví dụ <code>Hello BeagleBone</code> rồi Enter. Ứng dụng chạy vòng lặp hiển thị (Ctrl+C để dừng). Bật "Chậm" trên thanh lab để thấy từng xung EN. Nhược điểm: mỗi lần đổi một chân là một lần open/write/close qua system call — rất chậm, và mọi ứng dụng đều phải biết giao thức HD44780.</p>
<h2 id="l-drv">Cách 2: platform driver cho LCD (008)</h2>
<p>Đưa toàn bộ giao thức vào kernel. Driver đọc 7 chân từ node <code>lcd16x2</code> (<code>rs-gpios</code>, <code>rw-gpios</code>…), khởi tạo LCD trong probe, và cung cấp thuộc tính sysfs cấp cao trong <code>/sys/class/lcd/LCD16x2/</code>:</p>
${table(['Thuộc tính', 'Quyền', 'Dùng'], [['lcdtext', 'ghi', 'In chuỗi tại vị trí con trỏ'], ['lcdcmd', 'ghi', 'Gửi mã lệnh (vd 0x01)'], ['lcdxy', 'đọc/ghi', 'Đặt con trỏ: "XY" với X = dòng (1–2), Y = cột (1–9), vd 21'], ['lcdscroll', 'đọc/ghi', '"on"/"off": dịch màn hình']])}
${code(String.raw`int lcd_probe(struct platform_device *pdev)
{
	struct device *dev = &pdev->dev;
	/* lcd_data: dữ liệu riêng của LCD (trong repo là biến toàn cục) */
	/* repo gọi gpiod_get() và không gpiod_put() khi gỡ → nạp lại báo -EBUSY.
	   Ở đây dùng bản devm_ (tự trả chân khi driver gỡ), nên sửa repo như vậy. */
	lcd_data.desc[LCD_RS] = devm_gpiod_get(dev, "rs", GPIOD_OUT_LOW);   /* rs-gpios */
	lcd_data.desc[LCD_RW] = devm_gpiod_get(dev, "rw", GPIOD_OUT_LOW);
	lcd_data.desc[LCD_EN] = devm_gpiod_get(dev, "en", GPIOD_OUT_LOW);
	lcd_data.desc[LCD_D4] = devm_gpiod_get(dev, "d4", GPIOD_OUT_LOW);
	/* ... d5, d6, d7 ... */
	if(IS_ERR(...)){
		dev_err(dev, "Gpio error\n");
		return -EINVAL;
	}

	ret = lcd_init(dev);
	dev_info(dev, "LCD init successful\n");

	drv_data.lcd_dev = device_create_with_groups(drv_data.class_lcd, dev, 0, &lcd_data, lcd_attr_groups, "LCD16x2");

	lcd_print_string("16x2 LCD Driver demo", dev);
	dev_info(dev, "probe successful\n");
	return 0;
}

static ssize_t lcdtext_store(struct device *dev, struct device_attribute *attr, const char *buf, size_t count)
{
	if(buf){
		dev_info(dev, "lcdtext: %s\n", buf);
		lcd_print_string((char*)buf, dev->parent);
	}
	return count;
}`, '008lcd_platform_driver/lcd_platform_driver.c (rút gọn)')}
<p>Driver gpio-sysfs và driver LCD xin <b>cùng 7 chân</b>. Một chân GPIO chỉ có một chủ: driver nào probe sau sẽ nhận <code>-EBUSY</code>. Vì vậy dtsi của 008 đặt <code>bone_gpio_devs</code> thành disabled. Trên board ảo, gỡ gpio-sysfs trước:</p>
${run('sudo rmmod gpio-sysfs', 'sudo insmod bonelcd.ko', 'dmesg | tail -n 6', 'ls /sys/class/lcd/LCD16x2', 'echo 0x01 > /sys/class/lcd/LCD16x2/lcdcmd', 'echo -n "Xin chao" > /sys/class/lcd/LCD16x2/lcdtext', 'echo 21 > /sys/class/lcd/LCD16x2/lcdxy', 'echo -n "BBB" > /sys/class/lcd/LCD16x2/lcdtext')}
<p>Dùng <code>echo -n</code> để không gửi ký tự xuống dòng (LCD sẽ hiển thị nó thành ký tự lạ).</p>
<h2 id="l-real">Trên board thật</h2>
${H.figure(FIGS.lcdWiring(), 'Nối LCD 16x2 vào BBB theo device tree của driver 008: RS = P8.7, RW = P8.46, E = P8.43, D4–D7 = P8.44, P8.41, P8.42, P8.39. D0–D3 để trống (chế độ 4 bit). Tắt nguồn board khi nối dây. Kiểm tra chân trên module LCD của bạn: thứ tự 1–16 là chuẩn của HD44780 nhưng có module đánh dấu khác.')}
${board('<p>Dùng overlay <code>BB-LDD-LCD.dtbo</code> (7 chân + node <code>lcd16x2</code>), tắt HDMI bằng <code>disable_uboot_overlay_video=1</code>, build <code>bonelcd.ko</code> ngay trên board bằng <code>make host</code>. Nhớ đổi <code>gpiod_get</code> thành <code>devm_gpiod_get</code> trong repo, nếu không thì <code>rmmod</code> rồi <code>insmod</code> lại sẽ báo <code>-EBUSY</code>. Cách nối từng dây (kèm chân 5V đúng khi cấp nguồn bằng USB), file overlay và các lệnh: <a href="#hw-labs">Chạy lần lượt 001 → 008 trên board</a> và <a href="#hw-dt">Device tree trên image mới</a>.</p>', 'Trên board thật')}
`,
  prac: {
    missions: [
      { t: 'Dùng widget "Khởi tạo LCD" rồi gửi một ký tự.', ck: S => S.lcdText().trim().length > 0 },
      { t: 'Chạy <code>lcd_app.elf</code> (cần gpio-sysfs.ko) và in tin nhắn của bạn.', ck: S => S.hist.some(h => /lcd_app\.elf/.test(h)) && S.lcdText().replace(/\s/g, '').length > 3 },
      { t: 'Nạp <code>bonelcd.ko</code> (driver LCD) thành công (phải gỡ gpio-sysfs trước).', ck: S => S.loaded('bonelcd') && S.hasLog('probe successful') },
      { t: 'Ghi chữ lên dòng 2 bằng <code>lcdxy</code> + <code>lcdtext</code>.', ck: S => S.loaded('bonelcd') && S.hist.some(h => /echo\s+2\d\s*>.*lcdxy/.test(h)) && /\S/.test(S.lcdText().split('\n')[1] || '') }
    ],
    quiz: [
      { q: 'LCD chốt dữ liệu tại thời điểm nào?', a: ['Khi RS lên 1', 'Sườn xuống của EN (1 → 0)', 'Sườn lên của RW', 'Liên tục'], ok: 1 },
      { q: 'Gửi ký tự "A" (0x41) ở chế độ 4 bit, nửa đầu tiên trên D7..D4 là?', a: ['0001', '0100', '1000', '0010'], ok: 1 },
      { q: 'Lệnh đặt con trỏ đầu dòng 2?', a: ['0x80', '0xC0', '0x02', '0x40'], ok: 1 },
      { q: 'Vì sao RW luôn nối 0 / ghi 0 khi dùng với BBB?', a: ['Cho nhanh', 'Đọc từ LCD 5V sẽ đẩy 5V vào chân 3.3V của BBB', 'LCD không hỗ trợ đọc', 'Do chế độ 4 bit'], ok: 1 },
      { q: 'Nạp bonelcd.ko (driver LCD) khi gpio-sysfs đang giữ chân → ?', a: ['Hai driver dùng chung', 'Probe LCD lỗi vì gpiod_get trả -EBUSY', 'gpio-sysfs tự nhả chân', 'Kernel panic'], ok: 1 },
      { q: 'Ưu điểm của driver LCD trong kernel so với lcd_app qua gpio-sysfs?', a: ['Không có', 'Nhanh hơn (không system call cho mỗi lần đổi chân), giao diện cấp cao, ứng dụng không cần biết giao thức', 'Không cần device tree', 'Không cần quyền root'], ok: 1 }
    ],
    order: [
      { title: 'Trình tự khởi tạo HD44780 chế độ 4 bit', items: ['Chờ >40ms sau khi cấp nguồn', 'Gửi nửa byte 0x3 (3 lần)', 'Gửi nửa byte 0x2 → vào chế độ 4 bit', 'Lệnh 0x28 (4 bit, 2 dòng)', 'Lệnh 0x0E (bật màn hình, con trỏ)', 'Lệnh 0x01 (xóa)', 'Lệnh 0x06 (entry mode)'] }
    ],
    cloze: [
      { title: 'Gửi một byte ở chế độ 4 bit', code: String.raw`void lcd_send_command(uint8_t command)
{
	gpio_write_value(RS, [[0]]);           /* lệnh */
	gpio_write_value(RW, 0);
	write_4_bits(command [[>> 4]]);        /* nửa cao trước */
	write_4_bits(command [[& 0x0F]]);      /* nửa thấp sau */
}

void lcd_enable(void)
{
	gpio_write_value(EN, 0);
	gpio_write_value(EN, [[1]]);
	gpio_write_value(EN, [[0]]);           /* sườn xuống: LCD chốt */
}` }
    ],
    cards: [
      { q: 'Mô tả giao thức ghi 4 bit của HD44780.', a: '<p>Đặt RS (lệnh/dữ liệu), RW=0; đặt nửa cao lên D7..D4, xung EN 1→0; đặt nửa thấp, xung EN; chờ thời gian thực thi (~40µs, clear/home ~1.6ms). Khởi tạo: 0x3 ×3, 0x2, rồi 0x28, 0x0C/0x0E, 0x01, 0x06.</p>' },
      { q: 'Khi nào nên viết driver kernel thay vì điều khiển từ user space?', a: '<p>Khi cần thời gian chính xác/nhanh, cần ngắt, cần chia sẻ phần cứng an toàn giữa nhiều ứng dụng, hoặc cần giao diện chuẩn (framebuffer, input, IIO…). Với việc đơn giản, chậm, một chương trình dùng libgpiod là đủ.</p>', lv: 'trung bình' },
      { q: 'Thiết kế driver LCD hiện tại có thể cải thiện thế nào?', a: '<p>Dùng mutex bảo vệ khi nhiều tiến trình ghi đồng thời; dùng usleep_range/msleep thay vì mdelay dài; dùng gpiod_set_array_value để đặt 4 chân dữ liệu một lần; kiểm tra lỗi từng devm_gpiod_get; có thể đăng ký với subsystem auxdisplay (charlcd) thay vì sysfs riêng.</p>', lv: 'nâng cao' }
    ]
  }
});

/* ======================================================================= */
L.push({
  id: 'realboard', part: 'Phần 7 · Thực hành', title: 'Quy trình trên board thật và xử lý lỗi',
  sub: 'Tóm tắt toàn bộ vòng làm việc host → BBB, bảng tra lỗi thường gặp và cheat sheet API.',
  html: `
<h2>Vòng làm việc mỗi ngày</h2>
${steps(['<b>PC</b>: sửa code driver (VS Code, nano…).', '<b>PC</b>: đồng bộ sang board: <code>rsync -av ~/ldd/ debian@192.168.7.2:~/ldd/</code> (hoặc sửa thẳng trên board bằng VS Code Remote-SSH).', '<b>BBB</b> (ssh hoặc serial): <code>make</code> ngay trong thư mục driver.', '<b>BBB</b>: <code>sudo insmod driver.ko</code>, thử nghiệm, <code>dmesg</code>.', '<b>BBB</b>: <code>sudo rmmod driver</code>, quay lại bước 1.', 'Nếu đổi device tree: biên dịch lại overlay <code>.dtbo</code> bằng <code>dtc -@</code>, chép vào thư mục overlays, reboot.'])}
${sh(String.raw`obj-m := pcd.o
KDIR ?= /lib/modules/$(shell uname -r)/build

all:
	$(MAKE) -C $(KDIR) M=$(PWD) modules
clean:
	$(MAKE) -C $(KDIR) M=$(PWD) clean

# build trên board:      make
# cross-compile trên PC: make ARCH=arm CROSS_COMPILE=arm-linux-gnueabihf- KDIR=~/bbb/linux`, 'Makefile')}
<p>Từng bước chi tiết, script đồng bộ code, overlay và bảng sửa code cho kernel 6.x: <a href="#hw-overview">Chuẩn bị đồ cho board thật</a> và các bài tiếp theo. Cách tạo thư mục và file: <a href="#files">Tạo file, thư mục và soạn code</a>.</p>
${note('Mẹo tiết kiệm thời gian', '<p>Dùng <code>sshfs</code> hoặc NFS để mount thư mục driver của host lên BBB, khỏi scp mỗi lần. Giữ một cửa sổ <code>dmesg -w</code> (theo dõi log liên tục) trên BBB. Lỗi làm treo board → xem log qua cáp serial (minicom/PuTTY 115200 8N1) vì ssh sẽ chết theo.</p>')}
<h2>Bảng tra lỗi</h2>
${table(['Triệu chứng', 'Nguyên nhân thường gặp', 'Cách xử lý'], [
  ['insmod: Invalid module format', 'Module build cho kernel khác (vermagic không khớp) hoặc build cho x86', '<code>modinfo x.ko | grep vermagic</code> so với <code>uname -r</code>; build lại với đúng KDIR (headers của kernel đang chạy), đúng ARCH'],
  ['insmod: Operation not permitted', 'Không phải root', '<code>sudo insmod</code>'],
  ['insmod: File exists', 'Module đã nạp, hoặc class/tên trùng với driver khác', '<code>lsmod</code>, rmmod module cũ; xem dmesg "sysfs: cannot create duplicate filename"'],
  ['Unknown symbol in module', 'Dùng hàm không được EXPORT_SYMBOL hoặc thiếu module phụ thuộc, hoặc thiếu MODULE_LICENSE("GPL") với hàm GPL-only', 'Thêm MODULE_LICENSE; nạp module phụ thuộc trước (modprobe)'],
  ['rmmod: Module x is in use', 'File thiết bị đang mở (.owner = THIS_MODULE) hoặc module khác phụ thuộc', 'Đóng ứng dụng; xem cột "Used by" trong lsmod'],
  ['bash: /dev/xxx: Permission denied', 'Node do udev tạo thuộc root, quyền 0600', 'sudo -s, hoặc viết udev rule đặt MODE="0666"'],
  ['echo … > /dev/x: Operation not permitted', 'Hàm open của driver trả -EPERM (kiểm tra quyền thiết bị)', 'Xem dmesg, quyền thiết bị (RDONLY/WRONLY)'],
  ['No such device or address', 'Node /dev tồn tại nhưng không có cdev đăng ký với số đó', 'Kiểm tra cdev_add; số major trong ls -l /dev/x có khớp /proc/devices'],
  ['probe không được gọi', 'compatible không khớp (lỗi chính tả), status = "disabled", overlay chưa được nạp (sai tên trong uEnv.txt), driver thiếu of_match_table', '<code>ls /sys/firmware/devicetree/base</code>; <code>ls /sys/bus/platform/devices</code>; so chuỗi compatible từng ký tự'],
  ['probe trả -EBUSY khi xin GPIO', 'Chân đang bị driver khác giữ', '<code>cat /sys/kernel/debug/gpio</code> xem chủ của chân'],
  ['Kernel oops / panic', 'Con trỏ NULL, dùng con trỏ user trực tiếp, giải phóng 2 lần', 'Đọc dòng "PC is at …" trong log serial; dùng <code>addr2line</code>/<code>gdb</code> với file .ko để tìm dòng code'],
  ['error: too many arguments to function class_create', 'Kernel ≥ 6.4 bỏ tham số THIS_MODULE', '<code>class_create("tên")</code>; xem <a href="#hw-port">Sửa code repo cho kernel mới</a>'],
  ['initialization of … remove … from incompatible pointer type', 'Kernel ≥ 6.11: platform .remove trả về void', 'Đổi kiểu hàm remove thành <code>void</code>, bỏ <code>return 0</code>'],
  ['make: /lib/modules/…/build: No such file or directory', 'Chưa cài headers đúng kernel đang chạy', '<code>sudo apt install linux-headers-$(uname -r)</code>; vừa nâng cấp kernel thì reboot trước'],
  ['Không có gì trên console khi pr_info', 'console_loglevel thấp hơn KERN_INFO', 'Xem bằng dmesg, hoặc <code>echo 8 &gt; /proc/sys/kernel/printk</code>']
])}
<h2>Cheat sheet API</h2>
${table(['Việc', 'API'], [
  ['Module', 'module_init, module_exit, MODULE_LICENSE, __init, __exit, module_param, EXPORT_SYMBOL_GPL'],
  ['Log', 'pr_info/pr_err/pr_debug, dev_info/dev_err/dev_dbg, pr_fmt'],
  ['Số thiết bị', 'alloc_chrdev_region, unregister_chrdev_region, MAJOR, MINOR, MKDEV'],
  ['Char device', 'cdev_init, cdev_add, cdev_del, struct file_operations'],
  ['/dev và sysfs', 'class_create, class_destroy, device_create, device_create_with_groups, device_destroy, device_unregister'],
  ['User ↔ kernel', 'copy_to_user, copy_from_user, get_user, put_user'],
  ['Lỗi', 'IS_ERR, PTR_ERR, ERR_PTR, -ENOMEM, -EINVAL, -EFAULT, -EPERM, -EBUSY'],
  ['Platform', 'platform_driver_register, module_platform_driver, platform_device_register, dev_get_platdata, dev_set_drvdata, dev_get_drvdata'],
  ['Device tree', 'of_match_table, of_match_ptr, of_match_device, of_property_read_u32/string/bool, for_each_available_child_of_node'],
  ['Bộ nhớ', 'kmalloc, kzalloc, krealloc, kfree, devm_kzalloc, vmalloc'],
  ['Sysfs', 'DEVICE_ATTR, DEVICE_ATTR_RW/RO/WO, struct attribute_group, sysfs_create_group, sysfs_streq, kstrtol'],
  ['GPIO', 'devm_gpiod_get, devm_fwnode_gpiod_get, gpiod_direction_output/input, gpiod_set_value, gpiod_get_value'],
  ['Đồng bộ', 'DEFINE_MUTEX, mutex_lock_interruptible, mutex_unlock, spin_lock_irqsave']
])}
<h2>Đi tiếp sau khóa học</h2>
<ul>
<li>Ngắt (interrupt): <code>devm_request_irq</code>, threaded IRQ, nút nhấn GPIO.</li>
<li>Đọc thanh ghi trực tiếp: <code>devm_platform_ioremap_resource</code>, <code>readl/writel</code>.</li>
<li>Driver I2C/SPI (cảm biến), subsystem IIO, input, regmap.</li>
<li>Hàng đợi chờ (wait queue), poll/select, workqueue, timer.</li>
<li>Sách: <i>Linux Device Drivers, 3rd ed.</i> (miễn phí online, hơi cũ), <i>Linux Device Driver Development</i> (John Madieu), tài liệu <code>Documentation/driver-api/</code> trong mã nguồn kernel.</li>
</ul>
`,
  prac: {
    quiz: [
      { q: 'insmod báo "Invalid module format". Kiểm tra gì đầu tiên?', a: ['Quyền root', 'vermagic của module so với uname -r', 'Dung lượng thẻ SD', 'Cáp serial'], ok: 1 },
      { q: 'Driver dùng hàm EXPORT_SYMBOL_GPL nhưng thiếu MODULE_LICENSE("GPL"). Kết quả?', a: ['Chạy bình thường', 'insmod lỗi Unknown symbol', 'Lỗi biên dịch', 'Kernel panic'], ok: 1 },
      { q: 'Board treo sau khi insmod. Xem log ở đâu?', a: ['ssh', 'Cáp serial (console UART0)', 'Không xem được', '/var/log trên host'], ok: 1 },
      { q: 'probe không được gọi dù dtb có node. Bước kiểm tra nào KHÔNG giúp ích?', a: ['ls /sys/firmware/devicetree/base', 'ls /sys/bus/platform/devices', 'So chuỗi compatible', 'Tăng baudrate serial'], ok: 3 }
    ],
    cards: [
      { q: 'Debug một kernel oops thế nào?', a: '<p>Đọc thông điệp: loại lỗi (NULL pointer dereference), "PC is at hàm+offset/kích thước [module]", call trace, giá trị thanh ghi. Dùng <code>gdb x.ko</code> → <code>list *(hàm+0x24)</code> hoặc addr2line để ra dòng code. Bật CONFIG_DEBUG_INFO, dùng dynamic debug, KASAN cho lỗi bộ nhớ.</p>', lv: 'nâng cao' },
      { q: 'vermagic là gì?', a: '<p>Chuỗi trong module ghi phiên bản kernel và các tùy chọn quan trọng (SMP, preempt, modversions…) lúc build. Kernel từ chối nạp nếu không khớp → "Invalid module format". Vì vậy module phải build với cây nguồn/headers đúng của kernel đang chạy.</p>' },
      { q: 'EXPORT_SYMBOL và EXPORT_SYMBOL_GPL?', a: '<p>Đưa hàm/biến vào bảng ký hiệu kernel để module khác dùng. Bản _GPL chỉ cho module có giấy phép tương thích GPL dùng.</p>' },
      { q: 'Kể các cách giao tiếp giữa user space và driver.', a: '<p>Char device (read/write/ioctl/mmap/poll), sysfs, procfs, debugfs, netlink, uevent, configfs.</p>', lv: 'trung bình' },
      { q: 'Ngữ cảnh ngắt (interrupt context) có những hạn chế gì?', a: '<p>Không được ngủ: không mutex, không GFP_KERNEL, không copy_to_user, không msleep. Phải xử lý nhanh; việc dài chuyển sang threaded IRQ, workqueue hoặc tasklet.</p>', lv: 'trung bình' }
    ]
  }
});

/* ======================================================================= */
L.push({ id: 'on-tap', part: 'Ôn tập', title: 'Ôn tập: thẻ phỏng vấn và bài thi', num: false,
  sub: 'Toàn bộ câu hỏi phỏng vấn của khóa học dạng thẻ lật, và bài thi trắc nghiệm ngẫu nhiên 15 câu.',
  html: () => window.reviewPage(), after: root => window.reviewAfter(root) });
})();
