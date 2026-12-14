/* Phần 4: Platform bus, device tree, overlay, bộ nhớ */
(function () {
const { code, sh, run, note, warn, board, pc, defs, steps, flow, table, W, toc } = H;
const L = window.LESSONS;

/* ======================================================================= */
L.push({
  id: 'platform', part: 'Phần 4 · Platform & Device tree', title: 'Platform bus, platform device và platform driver',
  sub: 'Tách "thông tin phần cứng" ra khỏi "code driver": thêm thiết bị mới mà không phải sửa driver (004_pcd_platform_driver).',
  html: `
${toc([['pl-why', 'Vì sao cần'], ['pl-bus', 'Bus, device, driver'], ['pl-dev', 'Đăng ký device'], ['pl-drv', 'Đăng ký driver'], ['pl-probe', 'probe & remove'], ['pl-lab', 'Thực hành']])}
<h2 id="pl-why">Vấn đề của driver ở phần 3</h2>
<p>Trong <code>pcd_n.c</code>, kích thước, quyền, số serial của 4 thiết bị được <b>viết cứng</b> trong driver. Muốn thêm thiết bị thứ 5 hoặc đổi kích thước → phải sửa và biên dịch lại driver. Với phần cứng thật cũng vậy: cùng một chip I2C có thể nằm ở địa chỉ khác nhau trên mỗi board.</p>
<p>Linux giải quyết bằng <b>device model</b>: tách thành 3 thứ độc lập:</p>
${defs([
  ['Bus', 'Đường nối CPU với thiết bị: I2C, SPI, USB, PCI… Mỗi loại bus có một <b>bus driver</b> trong kernel biết cách liệt kê thiết bị và ghép thiết bị với driver.'],
  ['Device', 'Mô tả <b>một thiết bị cụ thể</b>: nó ở đâu, dùng tài nguyên gì (địa chỉ thanh ghi, ngắt, GPIO, kích thước bộ nhớ…).'],
  ['Driver', 'Code biết <b>cách điều khiển</b> một loại thiết bị. Một driver có thể phục vụ nhiều device.']
])}
<h2 id="pl-bus">Platform bus: bus "ảo" cho thiết bị không tự khai báo được</h2>
<p>USB, PCI là bus <b>tự dò được</b> (discoverable): cắm vào, thiết bị tự báo "tôi là ai" (vendor ID, product ID). Nhưng các khối ngoại vi nằm sẵn trong SoC (UART, I2C controller, GPIO, timer… của AM335x) nối thẳng vào bus nội bộ, không có cách nào tự báo danh tính. Kernel phải được <b>cho biết trước</b> chúng tồn tại.</p>
<p>Linux gom các thiết bị loại này vào một bus ảo gọi là <b>platform bus</b>. Thiết bị trên đó gọi là <b>platform device</b>, driver của chúng là <b>platform driver</b>.</p>
${table(['Cách khai báo platform device', 'Ghi chú'], [['1. Viết code C (board file, hoặc module như <code>pcd_device_setup.c</code>)', 'Cách cũ trên ARM, trước 3.x. Bài này dùng để hiểu nguyên lý.'], ['2. <b>Device tree</b>', 'Cách hiện đại trên ARM: mô tả phần cứng bằng file .dts, kernel đọc lúc boot và tự tạo platform device (bài sau).'], ['3. ACPI', 'Trên PC x86.']])}
<p>Mỗi khi có device hoặc driver mới đăng ký, <b>bus core</b> chạy hàm <code>match</code> giữa nó và các driver/device còn lại. Khớp → gọi <code>probe()</code> của driver, truyền device vào. Thứ tự đăng ký không quan trọng: device đăng ký trước sẽ nằm chờ tới khi driver xuất hiện, và ngược lại.</p>
${W('busmatch')}
<p>Hàm match của platform bus (<code>platform_match</code> trong drivers/base/platform.c) thử lần lượt:</p>
${steps(['<b>driver_override</b> (ép tay qua sysfs, ít dùng).', '<b>Device tree</b>: so <code>compatible</code> của node với <code>driver.of_match_table</code>.', '<b>ACPI</b>.', '<b>id_table</b>: so tên device với từng tên trong <code>driver.id_table</code>.', '<b>Tên</b>: so tên device với <code>driver.driver.name</code>.'])}

<h2 id="pl-dev">Bước 1: đăng ký platform device (pcd_device_setup.c)</h2>
${code(String.raw`/* platform.h: dữ liệu riêng của nền tảng — thứ thay đổi theo từng board */
struct pcdev_platform_data {
	int size;
	int perm;
	const char *serial_number;
};

struct pcdev_platform_data pcdev_pdata[] = {
	[0] = {.size = 512,  .perm = RDWR,   .serial_number = "PCDEVABC1111"},
	[1] = {.size = 1024, .perm = RDWR,   .serial_number = "PCDEVXYZ2222"},
	[2] = {.size = 128,  .perm = RDONLY, .serial_number = "PCDEVXYZ3333"},
	[3] = {.size = 32,   .perm = WRONLY, .serial_number = "PCDEVXYZ4444"}
};

void pcdev_release(struct device *dev)
{
	pr_info("Device released \n");
}

struct platform_device platform_pcdev_1 = {
	.name = "pcdev-A1x",                 /* tên dùng để ghép với driver */
	.id = 0,                             /* → tên đầy đủ "pcdev-A1x.0" */
	.dev = {
		.platform_data = &pcdev_pdata[0],
		.release = pcdev_release         /* bắt buộc: gọi khi device bị giải phóng */
	}
};
/* ... platform_pcdev_2 (pcdev-B1x), _3 (pcdev-C1x), _4 (pcdev-D1x) ... */

static int __init pcdev_platform_init(void)
{
	platform_add_devices(platform_pcdevs, ARRAY_SIZE(platform_pcdevs));
	/* hoặc platform_device_register(&platform_pcdev_1); ... */
	pr_info("Device setup module loaded \n");
	return 0;
}

static void __exit pcdev_platform_exit(void)
{
	platform_device_unregister(&platform_pcdev_1);
	/* ... */
	pr_info("Device setup module unloaded \n");
}`, '004_pcd_platform_driver/pcd_device_setup.c')}
${warn('Quên .release', '<p>Nếu <code>struct device</code> không có hàm <code>release</code>, khi unregister kernel in cảnh báo lớn: <i>"Device \'pcdev-A1x.0\' does not have a release() function, it is broken and must be fixed"</i>.</p>')}

<h2 id="pl-drv">Bước 2: đăng ký platform driver</h2>
${code(String.raw`enum pcdev_names { PCDEVA1X, PCDEVB1X, PCDEVC1X, PCDEVD1X };

struct device_config { int config_item1; int config_item2; };
struct device_config pcdev_config[] = {      /* cấu hình riêng theo từng biến thể */
	[PCDEVA1X] = {.config_item1 = 60, .config_item2 = 21},
	[PCDEVB1X] = {.config_item1 = 50, .config_item2 = 22},
	[PCDEVC1X] = {.config_item1 = 40, .config_item2 = 23},
	[PCDEVD1X] = {.config_item1 = 30, .config_item2 = 24}
};

struct platform_device_id pcdevs_ids[] = {
	[0] = {.name = "pcdev-A1x", .driver_data = PCDEVA1X},
	[1] = {.name = "pcdev-B1x", .driver_data = PCDEVB1X},
	[2] = {.name = "pcdev-C1x", .driver_data = PCDEVC1X},
	[3] = {.name = "pcdev-D1x", .driver_data = PCDEVD1X},
	{ } /* phần tử rỗng đánh dấu hết bảng — bắt buộc! */
};

struct platform_driver pcd_platform_driver = {
	.probe    = pcd_platform_driver_probe,
	.remove   = pcd_platform_driver_remove,
	.id_table = pcdevs_ids,
	.driver = {
		.name = "pseudo-char-device"
	}
};

static int __init pcd_platform_driver_init(void)
{
	/* alloc_chrdev_region(&pcdrv_data.device_num_base, 0, MAX_DEVICES, "pcdevs"); */
	/* class_create(THIS_MODULE, "pcd_class"); */
	platform_driver_register(&pcd_platform_driver);
	pr_info("pcd platform driver loaded\n");
	return 0;
}`, '004_pcd_platform_driver/pcd_platform_driver.c')}
<p>Driver không biết có bao nhiêu thiết bị. Nó chỉ chuẩn bị chung (vùng số thiết bị, class) và chờ bus gọi probe cho từng thiết bị khớp. Có thể viết gọn init/exit chỉ gồm đăng ký driver bằng macro <code>module_platform_driver(pcd_platform_driver);</code>.</p>

<h2 id="pl-probe">probe() và remove()</h2>
<p><code>probe</code> được gọi <b>một lần cho mỗi device khớp</b>. Nhiệm vụ: lấy thông tin phần cứng, cấp phát dữ liệu riêng, khởi tạo thiết bị, đăng ký với subsystem (ở đây là cdev + /dev). Trả về 0 nếu nhận thiết bị, mã lỗi âm nếu không.</p>
${code(String.raw`int pcd_platform_driver_probe(struct platform_device *pdev)
{
	int ret;
	struct pcdev_private_data *dev_data;
	struct pcdev_platform_data *pdata;

	pr_info("A device is detected\n");

	/* 1. Lấy platform data mà người đăng ký device đã gắn vào */
	pdata = (struct pcdev_platform_data*)dev_get_platdata(&pdev->dev);
	if(!pdata){
		pr_info("No platform data available\n");
		return -EINVAL;
	}

	/* 2. Cấp phát dữ liệu riêng — devm_: tự giải phóng khi device bị gỡ */
	dev_data = devm_kzalloc(&pdev->dev, sizeof(*dev_data), GFP_KERNEL);
	if(!dev_data){
		pr_info("Cannot allocate memory \n");
		return -ENOMEM;
	}

	/* 3. Lưu con trỏ vào device để remove() lấy lại */
	dev_set_drvdata(&pdev->dev, dev_data);

	dev_data->pdata.size = pdata->size;
	dev_data->pdata.perm = pdata->perm;
	dev_data->pdata.serial_number = pdata->serial_number;
	pr_info("Device serial number = %s\n", dev_data->pdata.serial_number);
	pr_info("Device size = %d\n", dev_data->pdata.size);
	pr_info("Device permission = %d\n", dev_data->pdata.perm);

	/* driver_data trong id_table → biết đây là biến thể nào */
	pr_info("Config item 1 = %d\n", pcdev_config[pdev->id_entry->driver_data].config_item1);
	pr_info("Config item 2 = %d\n", pcdev_config[pdev->id_entry->driver_data].config_item2);

	/* 4. Bộ nhớ của thiết bị, kích thước lấy từ platform data */
	dev_data->buffer = devm_kzalloc(&pdev->dev, dev_data->pdata.size, GFP_KERNEL);

	/* 5. Số thiết bị + cdev + /dev/pcdev-<id> */
	dev_data->dev_num = pcdrv_data.device_num_base + pdev->id;
	cdev_init(&dev_data->cdev, &pcd_fops);
	dev_data->cdev.owner = THIS_MODULE;
	ret = cdev_add(&dev_data->cdev, dev_data->dev_num, 1);
	if(ret < 0){
		pr_err("Cdev add failed\n");
		return ret;
	}
	pcdrv_data.device_pcd = device_create(pcdrv_data.class_pcd, NULL, dev_data->dev_num, NULL, "pcdev-%d", pdev->id);
	if(IS_ERR(pcdrv_data.device_pcd)){
		pr_err("Device create failed\n");
		ret = PTR_ERR(pcdrv_data.device_pcd);
		cdev_del(&dev_data->cdev);
		return ret;
	}
	pcdrv_data.total_devices++;
	pr_info("Probe was successful\n");
	return 0;
}

int pcd_platform_driver_remove(struct platform_device *pdev)
{
	struct pcdev_private_data *dev_data = dev_get_drvdata(&pdev->dev);
	device_destroy(pcdrv_data.class_pcd, dev_data->dev_num);
	cdev_del(&dev_data->cdev);
	pcdrv_data.total_devices--;
	pr_info("A device is removed\n");
	return 0;     /* không cần kfree: devm_ lo */
}`, 'probe / remove (rút gọn)')}
${table(['Hàm', 'Ý nghĩa'], [['<code>dev_get_platdata(dev)</code>', 'Lấy <code>dev->platform_data</code> (thông tin board gắn vào device).'], ['<code>dev_set_drvdata(dev, p)</code> / <code>dev_get_drvdata(dev)</code>', 'Gắn / lấy lại con trỏ dữ liệu riêng của driver cho device này. Thường set trong probe, get trong remove và các hàm khác.'], ['<code>pdev->id_entry</code>', 'Con trỏ tới phần tử trong id_table đã khớp → <code>driver_data</code> cho biết biến thể.'], ['<code>pdev->id</code>', 'Số id lúc đăng ký (0, 1, 2…). Dùng làm minor ở đây.']])}

<h2 id="pl-lab">Thực hành trên board ảo</h2>
<p>Nạp driver trước, device sau (rồi thử đảo thứ tự): mọi thứ vẫn khớp.</p>
${run('sudo ./unload_all.sh', 'sudo insmod pcd_platform_driver.ko', 'sudo insmod pcd_device_setup.ko', 'dmesg | tail -n 30', 'ls /sys/bus/platform/drivers/pseudo-char-device', 'ls -l /dev/pcdev*')}
${run('echo "hello platform" > /dev/pcdev-0', 'cat /dev/pcdev-0', 'echo "x" > /dev/pcdev-2', 'sudo rmmod pcd_device_setup', 'dmesg | tail -n 10')}
<p>Gỡ <code>pcd_device_setup</code>: với mỗi device, bus gọi <code>remove()</code> của driver ("A device is removed") rồi gọi <code>release</code> ("Device released").</p>
${pc('<p>Thư mục 004 có thể build cho PC (<code>make host</code>) — platform bus có trên mọi Linux, kể cả x86. Thử <code>sudo insmod pcd_platform_driver.ko</code>, <code>sudo insmod pcd_device_setup.ko</code> rồi <code>dmesg</code>.</p>')}
${board(sh(String.raw`# trên BBB, trong ~/ldd/custom_drivers/004_pcd_platform_driver
make host                              # ra pcd_platform_driver.ko và pcd_device_setup.ko
sudo insmod pcd_platform_driver.ko
sudo insmod pcd_device_setup.ko        # thứ tự nào cũng được: bus tự ghép
sudo dmesg | tail -n 30
ls /sys/bus/platform/drivers/pseudo-char-device/
sudo rmmod pcd_device_setup && sudo rmmod pcd_platform_driver`), 'Trên board thật')}
<p>Kernel ≥ 6.11: hàm <code>pcd_platform_driver_remove</code> phải trả về <code>void</code>. Xem <a href="#hw-port">Sửa code repo cho kernel mới</a>.</p>
`,
  prac: {
    missions: [
      { t: 'Nạp cả <code>pcd_platform_driver.ko</code> và <code>pcd_device_setup.ko</code> (thứ tự tùy bạn) và thấy "Probe was successful".', ck: S => S.loaded('pcd_platform_driver') && S.loaded('pcd_device_setup') && S.hasLog('Probe was successful') },
      { t: 'Thấy cả 4 file <code>/dev/pcdev-0…3</code>.', ck: S => ['pcdev-0', 'pcdev-1', 'pcdev-2', 'pcdev-3'].every(S.devExists) },
      { t: 'Gỡ <code>pcd_device_setup</code> và thấy cả "A device is removed" lẫn "Device released".', ck: S => S.hasLog('A device is removed') && S.hasLog('Device released') }
    ],
    quiz: [
      { q: 'Vì sao các khối ngoại vi trong SoC (UART, I2C controller…) cần platform bus?', a: ['Vì chúng chạy chậm', 'Vì chúng không tự khai báo danh tính được (không discoverable)', 'Vì chúng dùng USB', 'Vì chúng không cần driver'], ok: 1 },
      { q: 'Driver được nạp trước, device đăng ký sau. Chuyện gì xảy ra?', a: ['Device không bao giờ được probe', 'Khi device đăng ký, bus core thử match với các driver đã có → probe', 'Phải rmmod rồi insmod lại driver', 'Kernel báo lỗi'], ok: 1 },
      { q: 'Thứ tự ưu tiên match của platform bus?', a: ['Tên → id_table → device tree', 'Device tree (compatible) → ACPI → id_table → tên driver', 'id_table → tên → device tree', 'Chỉ dùng tên'], ok: 1 },
      { q: 'probe() được gọi bao nhiêu lần khi 4 device khớp một driver?', a: ['1', '4', '0 tới khi mở /dev', 'Tùy số minor'], ok: 1 },
      { q: 'Quên phần tử rỗng { } ở cuối id_table thì?', a: ['Không sao', 'Bus core đọc tràn ra ngoài mảng khi tìm (lỗi khó đoán, có thể crash)', 'Lỗi biên dịch', 'Driver chỉ khớp device đầu tiên'], ok: 1 }
    ],
    order: [
      { title: 'Sắp xếp những việc trong probe()', items: ['Lấy platform data (dev_get_platdata)', 'Cấp phát dữ liệu riêng (devm_kzalloc)', 'dev_set_drvdata', 'Cấp bộ nhớ thiết bị theo size', 'cdev_init + cdev_add', 'device_create → /dev/pcdev-N', 'return 0'] }
    ],
    cloze: [
      { title: 'Khai báo platform driver', code: String.raw`struct platform_device_id pcdevs_ids[] = {
	{.name = "pcdev-A1x", .driver_data = PCDEVA1X},
	{.name = "pcdev-B1x", .driver_data = PCDEVB1X},
	[[{ }]]
};

struct platform_driver pcd_platform_driver = {
	.[[probe]]    = pcd_platform_driver_probe,
	.[[remove]]   = pcd_platform_driver_remove,
	.[[id_table]] = pcdevs_ids,
	.driver = { .name = "pseudo-char-device" }
};

[[module_platform_driver]](pcd_platform_driver);` },
      { title: 'Lấy lại dữ liệu riêng trong remove', code: String.raw`int pcd_platform_driver_remove(struct platform_device *pdev)
{
	struct pcdev_private_data *dev_data = [[dev_get_drvdata]](&pdev->dev);
	device_destroy(pcdrv_data.class_pcd, dev_data->dev_num);
	[[cdev_del]](&dev_data->cdev);
	return 0;
}` }
    ],
    cards: [
      { q: 'Platform device và platform driver là gì?', a: '<p>Platform device: thiết bị không tự dò được (thường là ngoại vi trong SoC), được khai báo bằng code, device tree hoặc ACPI. Platform driver: driver đăng ký với platform bus, cung cấp probe/remove và bảng match (of_match_table, id_table, tên).</p>' },
      { q: 'Probe được gọi khi nào? Làm gì trong probe?', a: '<p>Khi bus core thấy device và driver khớp (lúc đăng ký cái sau). Trong probe: đọc tài nguyên (platform data, DT, IRQ, vùng nhớ), cấp phát dữ liệu riêng, khởi tạo phần cứng, đăng ký với subsystem (cdev, input, net…), lưu drvdata. Trả lỗi nếu không phục vụ được thiết bị.</p>' },
      { q: 'Tại sao nên tách device khỏi driver?', a: '<p>Một driver dùng lại cho nhiều board/nhiều thiết bị; thông tin phần cứng (địa chỉ, ngắt, GPIO) nằm ở mô tả board (DT). Đổi board không phải sửa driver; driver không chứa giá trị cứng.</p>' },
      { q: 'probe trả -EPROBE_DEFER nghĩa là gì?', a: '<p>Tài nguyên cần thiết (GPIO controller, clock, regulator…) chưa sẵn sàng vì driver của nó chưa probe. Kernel đưa device vào danh sách chờ và thử probe lại sau khi có driver khác probe thành công.</p>', lv: 'nâng cao' },
      { q: 'Khác biệt giữa platform_data, driver_data (trong id_table) và drvdata?', a: '<p>platform_data: thông tin board do người khai báo device cung cấp (dev->platform_data). driver_data trong id_table: giá trị driver tự gắn cho từng biến thể để biết thiết bị thuộc loại nào. drvdata: con trỏ dữ liệu riêng mà driver gắn vào device lúc chạy (dev_set_drvdata).</p>', lv: 'trung bình' }
    ]
  }
});

/* ======================================================================= */
L.push({
  id: 'devtree', part: 'Phần 4 · Platform & Device tree', title: 'Device tree',
  sub: 'Mô tả phần cứng bằng file văn bản thay vì code C. Viết node cho pcdev, đọc thuộc tính trong driver (005_pcd_platform_driver_dt).',
  html: `
${toc([['dt-what', 'Device tree là gì'], ['dt-syn', 'Cú pháp'], ['dt-files', 'dts, dtsi, dtb'], ['dt-match', 'Match bằng compatible'], ['dt-api', 'Đọc thuộc tính'], ['dt-lab', 'Phòng thí nghiệm']])}
<h2 id="dt-what">Device tree là gì?</h2>
<p>Device tree (DT) là một <b>cấu trúc dữ liệu dạng cây</b> mô tả phần cứng không tự dò được: CPU, bộ nhớ, các bus, ngoại vi, chân GPIO… Bootloader (u-boot) nạp file nhị phân <b>.dtb</b> vào RAM và truyền địa chỉ cho kernel. Lúc boot, kernel đọc cây, và với mỗi node có <code>compatible</code> (và <code>status = "okay"</code>) ở cấp phù hợp, nó tạo một <b>platform device</b>.</p>
<p>Lợi ích: một kernel chạy được trên nhiều board, chỉ cần dtb khác nhau. Không còn board file C cho mỗi board.</p>

<h2 id="dt-syn">Cú pháp</h2>
${code(String.raw`/dts-v1/;                         /* phiên bản cú pháp */

/ {                               /* node gốc */
	model = "TI AM335x BeagleBone Black";
	compatible = "ti,am335x-bone-black", "ti,am33xx";

	pcdev1: pcdev-1 {             /* nhãn: tên-node@địa-chỉ-đơn-vị (nếu có) */
		compatible = "pcdev-E1x", "pcdev-A1x";   /* danh sách chuỗi */
		org,size = <512>;                        /* số 32 bit (cell) */
		org,device-serial-num = "PCDEV1ABC123";  /* chuỗi */
		org,perm = <0x11>;
	};
};

&pcdev1 {                         /* tham chiếu node theo nhãn để bổ sung/sửa */
	status = "disabled";
};`, 'cú pháp cơ bản')}
${defs([
  ['Node', 'Đại diện một thiết bị hoặc một bus. Tên dạng <code>tên@địa-chỉ</code>, vd <code>i2c@4802a000</code>. Node có thể chứa node con.'],
  ['Property', 'Cặp <code>tên = giá trị;</code>. Giá trị có thể là chuỗi <code>"abc"</code>, danh sách chuỗi, cell 32 bit <code>&lt;1 2 0x3&gt;</code>, mảng byte <code>[01 02]</code>, tham chiếu <code>&lt;&amp;gpio2 2 0&gt;</code>, hoặc rỗng (thuộc tính boolean: có mặt là true).'],
  ['Label (nhãn)', '<code>pcdev1:</code> đặt tên ngắn cho node để chỗ khác tham chiếu bằng <code>&amp;pcdev1</code>. Khi biên dịch, tham chiếu trong cell được đổi thành <b>phandle</b> (số nhận diện node).'],
  ['compatible', 'Thuộc tính quan trọng nhất: chuỗi để <b>ghép với driver</b>. Quy ước <code>"hãng,model"</code>. Danh sách xếp từ cụ thể nhất tới chung nhất.'],
  ['status', '<code>"okay"</code> (bật) hoặc <code>"disabled"</code> (kernel bỏ qua node, không tạo device).'],
  ['Thuộc tính tự đặt', 'Nên có tiền tố hãng, vd <code>org,size</code>, để không đụng thuộc tính chuẩn. Thuộc tính chuẩn: reg, interrupts, clocks, *-gpios, pinctrl-*, …']
])}

<h2 id="dt-files">dts, dtsi, dtb và nơi chúng nằm</h2>
${table(['File', 'Là gì'], [['<code>.dtsi</code>', 'File được include: mô tả phần chung. Vd <code>am33xx.dtsi</code> mô tả SoC AM335x (do TI cung cấp), <code>am335x-bone-common.dtsi</code> phần chung của các board Bone.'], ['<code>.dts</code>', 'File cho một board cụ thể, include các dtsi. Vd <code>am335x-boneblack.dts</code>.'], ['<code>.dtb</code>', 'Bản nhị phân do <b>dtc</b> (device tree compiler) tạo ra, u-boot nạp nó.'], ['<code>.dtbo</code>', 'Overlay nhị phân (bài sau).']])}
<p>Trong kernel: <code>arch/arm/boot/dts/</code> (từ 6.5 là <code>arch/arm/boot/dts/ti/omap/</code>). Khóa học thêm file <code>am335x-boneblack-lddcourse.dtsi</code> và include nó ở cuối <code>am335x-boneblack.dts</code>:</p>
${sh(String.raw`# trong am335x-boneblack.dts
#include "am335x-boneblack-lddcourse.dtsi"

# biên dịch lại chỉ dtb
make ARCH=arm CROSS_COMPILE=arm-linux-gnueabihf- am335x-boneblack.dtb
# kết quả: arch/arm/boot/dts/am335x-boneblack.dtb → chép vào phân vùng BOOT của thẻ SD`)}
<p>Kernel phơi cây đã nạp ra <code>/sys/firmware/devicetree/base</code> (và symlink <code>/proc/device-tree</code>): mỗi node là một thư mục, mỗi property là một file nhị phân.</p>
${run('ls /sys/firmware/devicetree/base', 'ls /sys/firmware/devicetree/base/pcdev-1', 'cat /sys/firmware/devicetree/base/pcdev-1/compatible', 'hexdump -C /sys/firmware/devicetree/base/pcdev-1/org,size')}
<p>Số 512 = 0x200 được lưu dạng <b>big-endian</b> 32 bit: <code>00 00 02 00</code>. Chuỗi kết thúc bằng byte 0; danh sách chuỗi là các chuỗi nối tiếp.</p>

<h2 id="dt-match">Ghép driver bằng compatible</h2>
${code(String.raw`struct of_device_id org_pcdev_dt_match[] = {
	{.compatible = "pcdev-A1x", .data = (void*)PCDEVA1X},
	{.compatible = "pcdev-B1x", .data = (void*)PCDEVB1X},
	{.compatible = "pcdev-C1x", .data = (void*)PCDEVC1X},
	{.compatible = "pcdev-D1x", .data = (void*)PCDEVD1X},
	{ } /* kết thúc bảng */
};
MODULE_DEVICE_TABLE(of, org_pcdev_dt_match);   /* để modprobe/udev tự nạp module khi thấy device */

struct platform_driver pcd_platform_driver = {
	.probe = pcd_platform_driver_probe,
	.remove = pcd_platform_driver_remove,
	.id_table = pcdevs_ids,                     /* vẫn giữ: hỗ trợ cả cách cũ */
	.driver = {
		.name = "pseudo-char-device",
		.of_match_table = of_match_ptr(org_pcdev_dt_match)
	}
};`, '005_pcd_platform_driver_dt/pcd_platform_driver_dt.c')}
<p><code>of_match_ptr(x)</code> trả về <code>x</code> nếu kernel bật <code>CONFIG_OF</code>, ngược lại trả NULL — giúp driver biên dịch được cả trên hệ không dùng DT.</p>
<p>Node <code>pcdev-1</code> có <code>compatible = "pcdev-E1x", "pcdev-A1x"</code>: driver không biết "pcdev-E1x", nhưng khớp chuỗi thứ hai "pcdev-A1x". Đó là lý do danh sách compatible đi từ cụ thể tới chung: thiết bị mới vẫn chạy được với driver cũ tương thích.</p>

<h2 id="dt-api">Đọc thuộc tính trong probe</h2>
${code(String.raw`struct pcdev_platform_data* pcdev_get_platdata_from_dt(struct device *dev)
{
	struct device_node *dev_node = dev->of_node;   /* node DT của device này */
	struct pcdev_platform_data *pdata;

	if(!dev_node)
		return NULL;    /* device không đến từ DT (vd từ pcd_device_setup) */

	pdata = devm_kzalloc(dev, sizeof(*pdata), GFP_KERNEL);
	if(!pdata){
		dev_info(dev, "Cannot allocate memory\n");
		return ERR_PTR(-ENOMEM);
	}
	if(of_property_read_string(dev_node, "org,device-serial-num", &pdata->serial_number)){
		dev_info(dev, "Missing serial number property\n");
		return ERR_PTR(-EINVAL);
	}
	if(of_property_read_u32(dev_node, "org,size", &pdata->size)){
		dev_info(dev, "Missing size property\n");
		return ERR_PTR(-EINVAL);
	}
	if(of_property_read_u32(dev_node, "org,perm", &pdata->perm)){
		dev_info(dev, "Missing permission property\n");
		return ERR_PTR(-EINVAL);
	}
	return pdata;
}

int pcd_platform_driver_probe(struct platform_device *pdev)
{
	struct device *dev = &pdev->dev;
	const struct of_device_id *match;
	struct pcdev_platform_data *pdata;
	int driver_data;

	dev_info(dev, "A device is detected\n");

	match = of_match_device(of_match_ptr(org_pcdev_dt_match), dev);
	if(match){                                    /* device từ DT */
		pdata = pcdev_get_platdata_from_dt(dev);
		if(IS_ERR(pdata))
			return PTR_ERR(pdata);
		driver_data = (long)match->data;
	}else{                                        /* device từ code C */
		pdata = (struct pcdev_platform_data*)dev_get_platdata(dev);
		driver_data = pdev->id_entry->driver_data;
	}
	/* ... phần còn lại như bài 004, minor = pcdrv_data.total_devices ... */
}`, 'probe hỗ trợ cả DT và platform data')}
${table(['API (linux/of.h)', 'Làm gì'], [['<code>of_property_read_u32(np, "tên", &amp;val)</code>', 'Đọc số 32 bit. Trả 0 nếu thành công, -EINVAL nếu thiếu, -ENODATA/-EOVERFLOW nếu sai kích thước.'], ['<code>of_property_read_string(np, "tên", &amp;str)</code>', 'Lấy con trỏ tới chuỗi (nằm trong vùng DT, không cần cấp phát).'], ['<code>of_property_read_bool(np, "tên")</code>', 'true nếu thuộc tính có mặt.'], ['<code>of_property_read_u32_array()</code>, <code>of_property_count_strings()</code>…', 'Đọc mảng, đếm phần tử.'], ['<code>device_property_read_u32(dev, …)</code>', 'API "thống nhất" (linux/property.h): dùng được cả với DT và ACPI.'], ['<code>of_match_device()</code> / <code>of_device_get_match_data(dev)</code>', 'Lấy phần tử bảng đã khớp / lấy luôn <code>.data</code>.'], ['<code>for_each_child_of_node()</code>, <code>of_get_child_count()</code>', 'Duyệt node con (dùng ở bài GPIO).']])}
${note('Ràng buộc (binding)', '<p>Mỗi driver chính thức có tài liệu <b>binding</b> trong <code>Documentation/devicetree/bindings/</code> mô tả node phải có những thuộc tính nào (nay viết bằng YAML để kiểm tra tự động). Khi viết node cho phần cứng có sẵn driver, hãy đọc binding trước.</p>')}

<h2 id="dt-lab">Phòng thí nghiệm device tree</h2>
<p>Dưới đây là dts của board ảo. Thử: đổi <code>org,size</code>, xóa <code>org,perm</code> của một node (probe sẽ báo "Missing permission property"), đặt <code>status = "disabled";</code>, đổi compatible thành chuỗi lạ. Bấm "dtc" để xem phân tích, "Nạp" để board ảo khởi động lại với dtb mới, rồi nạp driver:</p>
${W('dtlab')}
${run('sudo ./unload_all.sh', 'sudo insmod pcd_platform_driver_dt.ko', 'dmesg | tail -n 24', 'ls /sys/bus/platform/drivers/pseudo-char-device', 'ls -l /dev/pcdev*')}
${board('<p>Với image Debian mới không cần build lại dtb: viết 4 node pcdev thành một <b>overlay</b> (<code>BB-LDD-PCDEV.dts</code>), biên dịch ngay trên board bằng <code>dtc -@</code>, khai báo trong <code>/boot/uEnv.txt</code> (<code>uboot_overlay_addr4=…</code>), reboot. File overlay đầy đủ và các bước: <a href="#hw-dt">Device tree trên image mới</a>.</p>', 'Trên board thật')}
`,
  prac: {
    missions: [
      { t: 'Xem thuộc tính <code>org,size</code> của pcdev-1 dạng hex (<code>hexdump</code>).', ck: S => S.hist.some(h => /hexdump.*devicetree.*org,size/.test(h)) },
      { t: 'Nạp <code>pcd_platform_driver_dt.ko</code> và thấy 4 thiết bị được probe từ device tree.', ck: S => S.loaded('pcd_platform_driver_dt') && S.klog.filter(e => /Probe was successful/.test(e.m)).length >= 4 },
      { t: 'Dùng phòng thí nghiệm: xóa một thuộc tính bắt buộc để probe báo "Missing … property".', ck: S => S.hasLog(/Missing (serial number|size|permission) property/) }
    ],
    quiz: [
      { q: 'Ai đọc device tree và tạo platform device?', a: ['u-boot', 'Kernel lúc boot (of_platform_populate)', 'udev', 'Driver trong probe'], ok: 1 },
      { q: 'org,size = <512>; lưu trong dtb dưới dạng byte nào?', a: ['00 02 00 00', '00 00 02 00', '02 00', '"512"'], ok: 1, why: 'Cell 32 bit, big-endian.' },
      { q: 'compatible = "pcdev-E1x", "pcdev-A1x"; driver chỉ có "pcdev-A1x". Kết quả?', a: ['Không khớp', 'Khớp nhờ chuỗi thứ hai', 'Lỗi biên dịch dtc', 'Khớp nhưng probe lỗi'], ok: 1 },
      { q: 'of_match_ptr(tbl) trả gì khi CONFIG_OF tắt?', a: ['tbl', 'NULL', 'Lỗi biên dịch', '-ENODEV'], ok: 1 },
      { q: 'Node có status = "disabled". Driver tương ứng?', a: ['Vẫn được probe', 'Không có platform device nào được tạo, nên không probe', 'Probe trả -ENODEV', 'Kernel panic'], ok: 1 },
      { q: 'File nào mô tả SoC AM335x, do nhà sản xuất cung cấp?', a: ['am335x-boneblack.dts', 'am33xx.dtsi', 'am335x-boneblack.dtb', 'uEnv.txt'], ok: 1 }
    ],
    cloze: [
      { title: 'Node device tree cho pcdev', code: String.raw`pcdev3: pcdev-3 {
	[[compatible]] = "pcdev-C1x";
	org,size = [[<256>]];
	org,device-serial-num = [["PCDEV3ABC789"]];
	org,perm = <0x11>;
};` },
      { title: 'Đọc thuộc tính trong driver', code: String.raw`struct device_node *dev_node = dev->[[of_node]];
if ([[of_property_read_string]](dev_node, "org,device-serial-num", &pdata->serial_number))
	return ERR_PTR(-EINVAL);
if ([[of_property_read_u32]](dev_node, "org,size", &pdata->size))
	return ERR_PTR(-EINVAL);` },
      { title: 'Bảng match', code: String.raw`struct [[of_device_id]] org_pcdev_dt_match[] = {
	{.compatible = "pcdev-A1x", .data = (void*)PCDEVA1X},
	{ }
};
...
.driver = {
	.name = "pseudo-char-device",
	.[[of_match_table]] = of_match_ptr(org_pcdev_dt_match)
}` }
    ],
    bug: [
      { title: 'dtc báo lỗi cú pháp. Dòng nào?', code: String.raw`/ {
	pcdev2: pcdev-2 {
		compatible = "pcdev-B1x";
		org,size = 1024;
		org,device-serial-num = "PCDEV2ABC456";
		org,perm = <0x11>;
	};
};`, bad: [4], why: 'Số phải nằm trong ngoặc nhọn: org,size = <1024>;' }
    ],
    cards: [
      { q: 'Device tree là gì và vì sao ARM Linux dùng nó?', a: '<p>Cấu trúc dữ liệu mô tả phần cứng không tự dò được, truyền từ bootloader cho kernel dưới dạng dtb. Trước đây mỗi board ARM có board file C trong kernel → mã nguồn phình to, khó bảo trì. DT tách mô tả phần cứng ra ngoài, một kernel chạy được nhiều board.</p>' },
      { q: 'dts, dtsi, dtb, dtbo khác nhau thế nào?', a: '<p>dtsi: phần dùng chung để include (SoC, họ board). dts: mô tả board cụ thể. dtb: nhị phân do dtc biên dịch, bootloader nạp. dtbo: overlay nhị phân để vá dtb lúc boot/lúc chạy.</p>' },
      { q: 'Thuộc tính compatible dùng để làm gì? Quy ước đặt tên?', a: '<p>Để ghép node với driver (of_match_table). Dạng "hãng,thiết-bị", danh sách xếp từ cụ thể đến chung để driver cũ vẫn khớp được thiết bị mới.</p>' },
      { q: 'phandle là gì?', a: '<p>Số nhận diện duy nhất của một node. Khi viết &lt;&amp;gpio2 2 0&gt;, dtc thay &amp;gpio2 bằng phandle của node gpio2; kernel dùng nó để tìm node được tham chiếu.</p>', lv: 'trung bình' },
      { q: 'Driver hỗ trợ cả DT và platform data thế nào?', a: '<p>Trong probe dùng of_match_device()/dev->of_node để biết device đến từ DT; nếu có thì đọc thuộc tính bằng of_property_read_*, nếu không thì dùng dev_get_platdata(). Đặt cả of_match_table và id_table trong driver.</p>' },
      { q: '#address-cells, #size-cells và reg nghĩa là gì?', a: '<p>Node cha khai báo #address-cells và #size-cells = số cell 32 bit cho địa chỉ và kích thước trong thuộc tính reg của node con. Vd với 1/1, <code>reg = &lt;0x4804c000 0x1000&gt;</code> là vùng thanh ghi 4KB bắt đầu ở 0x4804c000. Driver lấy bằng platform_get_resource()/devm_platform_ioremap_resource().</p>', lv: 'nâng cao' }
    ]
  }
});

/* ======================================================================= */
L.push({
  id: 'overlay', part: 'Phần 4 · Platform & Device tree', title: 'Device tree overlay',
  sub: 'Vá dtb chính mà không sửa nó: bật/tắt/sửa node cho từng "cape" (bo mạch gắn thêm).',
  html: `
<h2>Vì sao cần overlay?</h2>
<p>BBB có thể gắn thêm <b>cape</b> (bo mạch mở rộng, vd cape LCD cảm ứng). dtb chính <code>am335x-boneblack.dtb</code> chỉ mô tả board, không mô tả cape. Có hai cách thêm phần cứng của cape:</p>
${table(['Cách', 'Đánh giá'], [['1. Sửa thẳng dts chính, biên dịch lại dtb', 'Không khuyến khích: mỗi tổ hợp cape lại cần một dtb khác.'], ['2. <b>Overlay</b> (.dtbo): một "bản vá" áp lên dtb chính', 'Khuyến khích: mỗi cape một file, bootloader áp đúng cái cần. Dùng để thêm node, sửa thuộc tính, cấu hình chân.']])}
<h2>Định dạng overlay</h2>
${code(String.raw`/dts-v1/;
/plugin/;                       /* đánh dấu đây là overlay */

/ {
	fragment@0 {                /* mỗi fragment vá một node */
		target = <&pcdev1>;     /* node đích, theo nhãn trong dtb chính */
		__overlay__ {           /* nội dung trộn vào node đích */
			status = "disabled";
		};
	};

	fragment@1 {
		target = <&pcdev3>;
		__overlay__ {
			org,size = <1048>;                       /* ghi đè giá trị cũ */
			org,device-serial-num = "PCDEV4XXXXXX";
		};
	};
};`, 'overlays/005_pcd_platform_driver_dt/PCDEV0.dts (ý chính)')}
<p>Thuộc tính trong <code>__overlay__</code> trùng tên sẽ <b>ghi đè</b>, tên mới sẽ được <b>thêm</b>; node con mới được thêm vào. Có thể dùng <code>target-path = "/pcdev-1";</code> thay cho <code>target</code>. Cú pháp mới gọn hơn (dtc ≥ 1.5): <code>&amp;pcdev1 { status = "disabled"; };</code> ngay trong file có <code>/plugin/;</code>.</p>
<h2>Thử trên board ảo</h2>
<p>Overlay này: tắt pcdev-1, pcdev-2 và đổi size + serial của pcdev-3. Nạp overlay (board ảo khởi động lại), rồi nạp driver và kiểm tra:</p>
${W('dtlab', { overlay: true })}
${run('sudo ./unload_all.sh', 'sudo insmod pcd_platform_driver_dt.ko', 'dmesg | grep -i "serial\\|size"', 'ls -l /dev/pcdev*')}
<h2>Biên dịch và nạp trên board thật</h2>
<p>Trên image Debian của BeagleBoard, <b>U-Boot</b> (bootloader, xem bài <a href="#el-boot">Quá trình khởi động</a>) đọc file <code>/boot/uEnv.txt</code>, nạp dtb chính của board, rồi áp lần lượt các file <code>.dtbo</code> được liệt kê ở <code>uboot_overlay_addr0…7</code> trước khi khởi động kernel. dtb của image đã được biên dịch với <code>-@</code> nên có sẵn node <code>__symbols__</code> cho overlay tìm nhãn.</p>
${steps(['Viết file overlay .dts (vd PCDEV0.dts) ngay trên board.', 'Biên dịch: <code>dtc -@ -I dts -O dtb -o PCDEV0.dtbo PCDEV0.dts</code> (<code>-@</code> để giữ thông tin nhãn/symbol).', 'Chép .dtbo vào thư mục overlay của image, thêm một dòng <code>uboot_overlay_addrN=</code> vào <code>/boot/uEnv.txt</code>.', 'Reboot, kiểm tra node mới trong <code>/proc/device-tree</code> rồi nạp driver.'])}
${board(sh(String.raw`sudo apt install device-tree-compiler        # thường có sẵn
dtc -@ -I dts -O dtb -o PCDEV0.dtbo PCDEV0.dts
sudo cp /boot/uEnv.txt /boot/uEnv.txt.bak      # sao lưu trước khi sửa
sudo cp PCDEV0.dtbo /boot/dtbs/$(uname -r)/overlays/   # image cũ hơn: /lib/firmware/
sudo nano /boot/uEnv.txt
#   enable_uboot_overlays=1
#   uboot_overlay_addr4=PCDEV0.dtbo        (viết theo đúng dạng các dòng mẫu trong file)
sudo reboot
ls /proc/device-tree/ | grep pcdev
sudo insmod pcd_platform_driver_dt.ko && dmesg | tail`), 'Nạp overlay qua /boot/uEnv.txt')}
${warn('Board không boot sau khi sửa uEnv.txt?', '<p>Cắm cáp serial để xem U-Boot báo lỗi gì (thường là sai tên file .dtbo hoặc overlay tham chiếu nhãn không có). Sửa bằng cách boot từ thẻ khác, hoặc tháo thẻ ra đọc trên PC và chép lại <code>uEnv.txt.bak</code>. Chi tiết, đường dẫn đặt file và cách khôi phục: <a href="#hw-dt">Device tree trên image mới</a>.</p>')}
`,
  prac: {
    missions: [
      { t: 'Nạp overlay PCDEV0 trên board ảo.', ck: S => S.overlays.length > 0 },
      { t: 'Sau khi có overlay, nạp driver DT và thấy kích thước mới 1048 của pcdev-3.', ck: S => S.overlays.length > 0 && S.hasLog('Device size = 1048') }
    ],
    quiz: [
      { q: 'Dòng nào bắt buộc để dtc hiểu file là overlay?', a: ['/dts-v1/;', '/plugin/;', '/overlay/;', '#include "overlay.h"'], ok: 1 },
      { q: 'Trong fragment, target = <&pcdev3> cho biết?', a: ['Tên file đích', 'Node trong dtb chính sẽ bị vá, tìm theo nhãn pcdev3', 'Driver sẽ nhận overlay', 'Địa chỉ RAM'], ok: 1 },
      { q: 'fdt apply báo không tìm thấy nhãn. Nguyên nhân thường gặp?', a: ['Thiếu /plugin/', 'dtb chính biên dịch không có -@ (không có __symbols__)', 'Thẻ SD hỏng', 'Thiếu MODULE_LICENSE'], ok: 1 },
      { q: 'Overlay đặt org,size = <1048> cho node đã có org,size = <256>. Kết quả?', a: ['Lỗi trùng thuộc tính', 'Giá trị mới 1048 ghi đè', 'Giữ 256', 'Có cả hai'], ok: 1 }
    ],
    cloze: [
      { title: 'Viết overlay tắt pcdev-3 (như PCDEV1.dts trong repo)', code: String.raw`/dts-v1/;
[[/plugin/;]]

/ {
	fragment@0 {
		[[target]] = <&pcdev3>;
		[[__overlay__]] {
			status = [["disabled"]];
		};
	};
};` }
    ],
    order: [
      { title: 'Áp overlay trên board thật', items: ['Viết PCDEV0.dts', 'dtc -@ -I dts -O dtb -o PCDEV0.dtbo PCDEV0.dts', 'Chép PCDEV0.dtbo vào thư mục overlays', 'Thêm uboot_overlay_addr4=PCDEV0.dtbo vào /boot/uEnv.txt', 'sudo reboot', 'Kiểm tra /proc/device-tree rồi insmod driver'] }
    ],
    cards: [
      { q: 'Device tree overlay là gì, dùng khi nào?', a: '<p>Bản vá (.dtbo) áp lên dtb chính để thêm/sửa/tắt node mà không sửa dtb gốc. Dùng cho cape/HAT/bo mở rộng, bật tắt ngoại vi, đổi cấu hình chân theo từng ứng dụng.</p>' },
      { q: 'Cấu trúc của một overlay?', a: '<p>/dts-v1/; /plugin/; rồi node gốc chứa các fragment@N; mỗi fragment có target (phandle qua nhãn) hoặc target-path, và node __overlay__ chứa thuộc tính/node con trộn vào đích.</p>' },
      { q: 'Vai trò của __symbols__ và __fixups__?', a: '<p>dtb chính (biên dịch với -@) có node __symbols__ ánh xạ nhãn → đường dẫn node. Overlay có __fixups__ liệt kê chỗ tham chiếu nhãn chưa biết; khi apply, u-boot/kernel tra __symbols__ để điền phandle đúng.</p>', lv: 'nâng cao' }
    ]
  }
});

/* ======================================================================= */
L.push({
  id: 'memory', part: 'Phần 4 · Platform & Device tree', title: 'Cấp phát bộ nhớ trong kernel và devm_*',
  sub: 'kmalloc, kzalloc, kfree, krealloc và API quản lý tài nguyên tự động (resource managed).',
  html: `
<h2>kmalloc và kfree</h2>
${code(String.raw`#include <linux/slab.h>

void *kmalloc(size_t size, gfp_t flags);   /* trả NULL nếu thất bại */
void kfree(const void *objp);              /* kfree(NULL) không làm gì */

struct bar *k;
k = kmalloc(sizeof(*k), GFP_KERNEL);
if (!k)
	return -ENOMEM;
/* ... */
kfree(k);`, 'include/linux/slab.h')}
${defs([
  ['Liên tục về vật lý', 'Vùng nhớ kmalloc trả về liên tục trong RAM thật (cần cho DMA). Nên dùng cho đối tượng nhỏ hơn một trang (4 KiB); vùng lớn khó tìm được chỗ liên tục.'],
  ['vmalloc', 'Cấp vùng lớn chỉ liên tục về <b>địa chỉ ảo</b>, các trang vật lý rời rạc. Chậm hơn, không dùng cho DMA.'],
  ['GFP_KERNEL', 'Cấp phát bình thường, <b>có thể ngủ</b> chờ giải phóng bộ nhớ. Chỉ dùng trong ngữ cảnh tiến trình (probe, open, read…).'],
  ['GFP_ATOMIC', '<b>Không ngủ</b>, có thể dùng vùng dự trữ khẩn cấp. Dùng trong trình xử lý ngắt, khi giữ spinlock.'],
  ['GFP_NOWAIT', 'Không ngủ, không dùng vùng dự trữ.']
])}
${table(['Hàm', 'Khác gì'], [['<code>kzalloc(size, flags)</code>', 'Như kmalloc nhưng <b>điền 0</b>. Nên dùng mặc định.'], ['<code>kcalloc(n, size, flags)</code>, <code>kmalloc_array()</code>', 'Cấp mảng n phần tử, kiểm tra tràn số khi nhân.'], ['<code>krealloc(p, new_size, flags)</code>', 'Đổi kích thước, giữ nội dung. p = NULL → như kmalloc; new_size = 0 → giải phóng.'], ['<code>kzfree(p)</code> / <code>kfree_sensitive(p)</code>', 'Xóa về 0 trước khi giải phóng (dữ liệu nhạy cảm). Tên mới từ 5.10.']])}
<h3>Vì sao nên kzalloc?</h3>
${code(String.raw`struct bar { int a; int b; char *name; };

struct bar *pbar = kmalloc(sizeof(*pbar), GFP_KERNEL);
bar_processing_fun(pbar);

void bar_processing_fun(struct bar *pbar)
{
	if (!(pbar->name))
		/* cấp bộ nhớ cho name */;
	else
		memcpy(pbar->name, "name", 5);   /* name là rác (không phải NULL) → crash */
}`, 'ví dụ: kmalloc không xóa vùng nhớ')}
<p>kmalloc không xóa vùng nhớ, nên <code>pbar->name</code> chứa giá trị rác, không bằng NULL. Với kzalloc, mọi trường đều 0/NULL ngay từ đầu.</p>

<h2>API quản lý tài nguyên: devm_*</h2>
<p>Hàm <code>devm_</code> ("device managed") cấp phát tài nguyên <b>gắn với một struct device</b>. Kernel ghi nhớ nó trong danh sách devres của device, và tự giải phóng khi: probe thất bại, hoặc driver bị gỡ khỏi device (remove xong). Không cần kfree, không cần goto dọn dẹp.</p>
${table(['Cấp phát thường', 'Bản devm_'], [['kmalloc / kfree', 'devm_kmalloc, devm_kzalloc'], ['gpiod_get / gpiod_put', 'devm_gpiod_get'], ['request_irq / free_irq', 'devm_request_irq'], ['ioremap / iounmap', 'devm_ioremap, devm_platform_ioremap_resource'], ['clk_get / clk_put', 'devm_clk_get']])}
${code(String.raw`int pcd_platform_driver_probe(struct platform_device *pdev)
{
	dev_data = devm_kzalloc(&pdev->dev, sizeof(*dev_data), GFP_KERNEL);
	if (!dev_data)
		return -ENOMEM;
	dev_data->buffer = devm_kzalloc(&pdev->dev, dev_data->pdata.size, GFP_KERNEL);
	if (!dev_data->buffer)
		return -ENOMEM;          /* dev_data tự được giải phóng — không rò rỉ */
	/* ... */
}

int pcd_platform_driver_remove(struct platform_device *pdev)
{
	/* KHÔNG cần kfree(dev_data->buffer); kfree(dev_data); */
}`, 'devm trong 004/005')}
${warn('Đừng lẫn lộn', '<p>Không gọi <code>kfree()</code> trên vùng nhớ cấp bằng <code>devm_kzalloc()</code> — sẽ bị giải phóng hai lần. Nếu muốn giải phóng sớm, dùng <code>devm_kfree(dev, p)</code>. Và chỉ dùng devm_ trong luồng probe/remove của một device (không dùng trong init của module khi chưa có device).</p>')}
<p>Danh sách đầy đủ: <code>Documentation/driver-api/driver-model/devres.rst</code>.</p>
${board(sh(String.raw`# trên BBB: theo dõi bộ nhớ kernel khi nạp/gỡ driver nhiều lần
grep -E "MemFree|Slab" /proc/meminfo
sudo grep -E "^kmalloc-(512|1k|2k)" /proc/slabinfo
for i in 1 2 3 4 5; do sudo insmod pcd_platform_driver_dt.ko && sudo rmmod pcd_platform_driver_dt; done
sudo grep -E "^kmalloc-(512|1k|2k)" /proc/slabinfo     # dùng devm_* đúng thì số object không tăng dần`), 'Trên board thật')}
`,
  prac: {
    quiz: [
      { q: 'Trong trình xử lý ngắt cần cấp bộ nhớ. Dùng cờ nào?', a: ['GFP_KERNEL', 'GFP_ATOMIC', 'GFP_USER', 'Không cần cờ'], ok: 1, why: 'Ngắt không được ngủ; GFP_KERNEL có thể ngủ.' },
      { q: 'kmalloc thất bại trả về?', a: ['ERR_PTR(-ENOMEM)', 'NULL', '-1', 'Gây panic'], ok: 1 },
      { q: 'Vùng nhớ devm_kzalloc trong probe được giải phóng khi nào?', a: ['Khi gọi kfree', 'Khi probe thất bại hoặc khi driver tách khỏi device (sau remove)', 'Khi rmmod luôn luôn', 'Không bao giờ'], ok: 1 },
      { q: 'Cần 1 MB bộ đệm, không dùng DMA. Chọn?', a: ['kmalloc', 'vmalloc (hoặc kvmalloc)', 'Biến cục bộ trên stack', 'kzalloc với GFP_ATOMIC'], ok: 1, why: 'Stack kernel chỉ 8KB (ARM 32) — không bao giờ đặt mảng lớn trên stack.' }
    ],
    bug: [
      { title: 'Có lỗi giải phóng bộ nhớ. Dòng nào?', code: String.raw`int my_probe(struct platform_device *pdev)
{
	struct my_data *d = devm_kzalloc(&pdev->dev, sizeof(*d), GFP_KERNEL);
	if (!d)
		return -ENOMEM;
	platform_set_drvdata(pdev, d);
	return 0;
}
int my_remove(struct platform_device *pdev)
{
	struct my_data *d = platform_get_drvdata(pdev);
	kfree(d);
	return 0;
}`, bad: [12], why: 'd được cấp bằng devm_ nên kernel tự giải phóng; kfree thêm là double free.' },
      { title: 'Rò rỉ bộ nhớ ở đâu?', code: String.raw`static int __init my_init(void)
{
	buf = kmalloc(512, GFP_KERNEL);
	if (!buf)
		return -ENOMEM;
	ret = alloc_chrdev_region(&devno, 0, 1, "my");
	if (ret < 0)
		return ret;
	return 0;
}`, bad: [8], why: 'Khi alloc_chrdev_region lỗi phải kfree(buf) trước khi return (dùng goto dọn dẹp).' }
    ],
    cloze: [
      { title: 'Cấp phát an toàn', code: String.raw`struct bar *k = [[kzalloc]](sizeof(*k), [[GFP_KERNEL]]);
if ([[!k]])
	return [[-ENOMEM]];
/* ... */
[[kfree]](k);` }
    ],
    cards: [
      { q: 'kmalloc và vmalloc khác nhau thế nào?', a: '<p>kmalloc: liên tục vật lý, nhanh, dùng cho vùng nhỏ và DMA. vmalloc: chỉ liên tục ảo, ghép từ nhiều trang rời rạc, chậm hơn (cần sửa bảng trang), dùng cho vùng lớn, không dùng cho DMA, có thể ngủ.</p>' },
      { q: 'GFP_KERNEL và GFP_ATOMIC khác nhau thế nào?', a: '<p>GFP_KERNEL có thể ngủ để thu hồi bộ nhớ, chỉ dùng ở process context. GFP_ATOMIC không ngủ, dùng trong ngắt/softirq/khi giữ spinlock, dễ thất bại hơn.</p>' },
      { q: 'Ưu điểm của các API devm_*?', a: '<p>Tài nguyên gắn với vòng đời device, tự giải phóng khi probe lỗi hoặc khi remove → code ngắn, ít goto, tránh rò rỉ. Lưu ý thứ tự giải phóng là ngược với thứ tự cấp, xảy ra sau remove().</p>' },
      { q: 'Stack của kernel lớn bao nhiêu? Hệ quả?', a: '<p>Nhỏ, cố định: thường 8KB trên ARM 32 bit, 16KB trên x86_64. Không đặt mảng/struct lớn làm biến cục bộ, không đệ quy sâu; dùng kmalloc thay thế.</p>', lv: 'trung bình' }
    ]
  }
});
})();
