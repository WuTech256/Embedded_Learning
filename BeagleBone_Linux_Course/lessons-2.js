/* Phần 3: Character driver */
(function () {
const { code, sh, run, note, warn, board, pc, defs, steps, flow, table, W, toc } = H;
const L = window.LESSONS;

/* ======================================================================= */
L.push({
  id: 'chardev', part: 'Phần 3 · Character driver', title: 'Số thiết bị, cdev và file thiết bị',
  sub: 'Ba việc driver phải làm để lời gọi open("/dev/pcd") của ứng dụng tìm được đúng tới code của bạn.',
  html: `
${toc([['c-goal', 'Mục tiêu'], ['c-num', 'Major & minor'], ['c-alloc', 'alloc_chrdev_region'], ['c-cdev', 'cdev_init / cdev_add'], ['c-udev', 'class & device_create'], ['c-api', 'Bảng API']])}
<h2 id="c-goal">Bài tập lớn: pseudo character driver</h2>
<p>Ta sẽ viết driver cho một <b>thiết bị giả</b>: thật ra chỉ là một mảng 512 byte trong RAM. Không cần phần cứng, nhưng mọi bước giống hệt driver thật. Driver phải hỗ trợ đọc, ghi và di chuyển vị trí (seek), và kiểm tra được bằng <code>echo</code>, <code>cat</code>, <code>dd</code> hay chương trình C.</p>
<p>Để lời gọi từ ứng dụng tìm đến driver, cần nối 4 mắt xích:</p>
${steps(['<b>Tạo số thiết bị</b> (device number) cho thiết bị.', '<b>Đăng ký char device với VFS</b> (cdev_init + cdev_add): "số thiết bị này do bộ hàm (file operations) này xử lý".', '<b>Tạo file thiết bị</b> trong /dev (class_create + device_create, để udev tự tạo).', '<b>Viết các hàm file operations</b>: open, release, read, write, llseek.'])}

<h2 id="c-num">Số major và minor</h2>
<p>Mỗi file thiết bị mang một cặp số <b>major:minor</b>. Kernel dùng nó để biết file này thuộc driver nào:</p>
${defs([['Major', 'Xác định <b>driver</b>. Ví dụ mọi RTC dùng chung một driver → cùng major 4.'], ['Minor', 'Xác định <b>thiết bị cụ thể</b> mà driver đó quản lý: /dev/rtc0 = 4:0, /dev/rtc1 = 4:1, …'], ['VFS (Virtual File System)', 'Lớp trong kernel giúp mọi loại file (file thường, thư mục, file thiết bị) được truy cập bằng cùng các system call open/read/write. Khi bạn open một file thiết bị, VFS nhìn major:minor để chuyển tiếp tới đúng driver.']])}
${flow(['<b>/dev/rtc0</b>4:0', '<b>VFS</b>major 4 → driver RTC', '<b>Driver RTC</b>minor 0 → RTC thứ nhất'])}
<p>Trong kernel, số thiết bị có kiểu <code>dev_t</code> (32 bit, u32): <b>12 bit cao là major, 20 bit thấp là minor</b>. Dùng macro trong <code>linux/kdev_t.h</code>: <code>MAJOR(dev)</code>, <code>MINOR(dev)</code>, <code>MKDEV(major, minor)</code>.</p>
${W('devt')}

<h2 id="c-alloc">Xin số thiết bị: alloc_chrdev_region</h2>
${code(String.raw`int alloc_chrdev_region(dev_t *dev,          /* [ra] số thiết bị đầu tiên được cấp */
                        unsigned baseminor,    /* minor bắt đầu, thường là 0 */
                        unsigned count,        /* cần bao nhiêu minor (bao nhiêu thiết bị) */
                        const char *name);     /* tên, sẽ hiện trong /proc/devices */

dev_t device_number;
alloc_chrdev_region(&device_number, 0, 7, "eeprom");
/* ví dụ: được cấp 127:0, 127:1, ... 127:6 (số major tùy máy) */`, 'include/linux/fs.h')}
<p>"Dynamically" nghĩa là kernel tự chọn một major còn trống — tránh đụng hàng với driver khác (cách cũ <code>register_chrdev_region</code> tự chọn số cứng nên dễ xung đột). Vì vậy số major mỗi máy một khác; trên board ảo là 248.</p>
${run('sudo ./unload_all.sh', 'cat /proc/devices | head -n 12', 'sudo insmod pcd.ko', 'cat /proc/devices | grep pcd', 'dmesg | grep "Device number"')}

<h2 id="c-cdev">Đăng ký với VFS: cdev_init và cdev_add</h2>
<p><code>struct cdev</code> là đại diện của một char device trong kernel. Hai bước:</p>
${code(String.raw`struct cdev pcd_cdev;

/* file operations: bảng các hàm của driver */
struct file_operations pcd_fops = {
	.open    = pcd_open,
	.release = pcd_release,
	.read    = pcd_read,
	.write   = pcd_write,
	.llseek  = pcd_lseek,
	.owner   = THIS_MODULE
};

cdev_init(&pcd_cdev, &pcd_fops);        /* gắn fops vào cdev */
pcd_cdev.owner = THIS_MODULE;
cdev_add(&pcd_cdev, device_number, 1);  /* đăng ký: số device_number (1 minor) do cdev này xử lý */`, 'Đăng ký char device')}
${defs([
  ['Designated initializer (.open = ...)', 'Cú pháp C99: gán theo <b>tên trường</b>, không cần đúng thứ tự, trường không ghi sẽ là NULL/0. Kernel dùng kiểu này khắp nơi vì <code>struct file_operations</code> có rất nhiều trường.'],
  ['THIS_MODULE', 'Macro (linux/export.h) trả về con trỏ tới <code>struct module</code> của chính module bạn. Gán vào <code>.owner</code> để kernel <b>tăng bộ đếm tham chiếu</b> khi có ai đang mở file — nhờ vậy không thể <code>rmmod</code> module khi file thiết bị còn đang được dùng.']
])}

<h2 id="c-udev">Tạo file thiết bị tự động: class_create và device_create</h2>
<p>Có thể tạo file thiết bị bằng tay (<code>mknod /dev/pcd c 248 0</code>), nhưng cách hiện đại là để <b>udev</b> tạo. udevd là chương trình user space lắng nghe <b>uevent</b> từ kernel; khi nhận uevent, nó tìm file <code>dev</code> (chứa "major:minor") trong <code>/sys/class/...</code> và tạo node tương ứng trong /dev. Driver chỉ cần xuất thông tin lên <b>sysfs</b>:</p>
${flow(['<b>class_create</b>tạo /sys/class/pcd_class', '<b>device_create</b>tạo /sys/class/pcd_class/pcd/dev = "248:0", phát uevent', '<b>udevd</b>đọc file dev', '<b>/dev/pcd</b>được tạo'])}
${code(String.raw`struct class *class_pcd;
struct device *device_pcd;

class_pcd  = class_create(THIS_MODULE, "pcd_class");                   /* /sys/class/pcd_class */
device_pcd = device_create(class_pcd, NULL, device_number, NULL, "pcd"); /* /sys/class/pcd_class/pcd + /dev/pcd */
/* tham số device_create: class, device cha, dev_t, dữ liệu riêng (drvdata), tên (định dạng kiểu printf) */`, 'include/linux/device.h')}
${run('ls /sys/class/pcd_class', 'ls /sys/class/pcd_class/pcd', 'cat /sys/class/pcd_class/pcd/dev', 'cat /sys/class/pcd_class/pcd/uevent', 'ls -l /dev/pcd')}
${note('Ghi chú phiên bản kernel', '<p>Từ kernel 6.4, <code>class_create()</code> chỉ còn một tham số: <code>class_create("pcd_class")</code>. Khóa học dùng 4.14/5.4 nên vẫn có <code>THIS_MODULE</code>. Nếu bạn build trên PC Ubuntu mới, sửa dòng này.</p>')}

<h2 id="c-api">Bảng API tạo / hủy</h2>
${table(['Bước', 'Tạo (trong init)', 'Hủy (trong exit, thứ tự ngược)', 'Header'], [
  ['Số thiết bị', '<code>alloc_chrdev_region()</code>', '<code>unregister_chrdev_region()</code>', 'linux/fs.h'],
  ['Đăng ký VFS', '<code>cdev_init()</code>, <code>cdev_add()</code>', '<code>cdev_del()</code>', 'linux/cdev.h'],
  ['Class (sysfs)', '<code>class_create()</code>', '<code>class_destroy()</code>', 'linux/device.h'],
  ['File thiết bị', '<code>device_create()</code>', '<code>device_destroy()</code>', 'linux/device.h'],
  ['Chép dữ liệu', '<code>copy_to_user()</code>, <code>copy_from_user()</code>', '', 'linux/uaccess.h']
])}
`,
  prac: {
    missions: [
      { t: 'Nạp <code>pcd.ko</code> và tìm số major của nó trong <code>/proc/devices</code>.', ck: S => S.loaded('pcd') && S.hist.some(h => /proc\/devices/.test(h)) },
      { t: 'Đọc file <code>dev</code> trong sysfs mà udev dùng để tạo /dev/pcd.', ck: S => S.hist.some(h => /cat\s+\/sys\/class\/pcd_class\/pcd\/dev/.test(h)) },
      { t: 'Xem <code>ls -l /dev/pcd</code> và so sánh major:minor với file dev ở trên.', ck: S => S.hist.some(h => /ls\s+-l.*\/dev\/pcd/.test(h)) }
    ],
    quiz: [
      { q: 'dev_t trên Linux chia bit như thế nào?', a: ['16 bit major, 16 bit minor', '12 bit major, 20 bit minor', '8 bit major, 24 bit minor', '20 bit major, 12 bit minor'], ok: 1 },
      { q: 'Hàm nào khiến /dev/pcd xuất hiện?', a: ['alloc_chrdev_region()', 'cdev_add()', 'device_create() (udev tạo node sau khi nhận uevent)', 'class_create()'], ok: 2, why: 'device_create xuất thông tin "dev" lên sysfs và phát uevent; udevd đọc và mknod /dev/pcd.' },
      { q: 'Bạn quên gọi cdev_add() nhưng vẫn có /dev/pcd. cat /dev/pcd sẽ báo gì?', a: ['Không có lỗi, in ra rỗng', 'No such device or address (ENXIO)', 'Permission denied', 'Kernel panic'], ok: 1, why: 'Lúc open, chrdev_open tra số thiết bị trong bảng cdev, không thấy → -ENXIO.' },
      { q: 'Vì sao nên đặt .owner = THIS_MODULE?', a: ['Để module chạy nhanh hơn', 'Để kernel giữ tham chiếu module khi file đang mở, chặn rmmod lúc đang dùng', 'Bắt buộc để biên dịch', 'Để udev biết tên module'], ok: 1 },
      { q: 'Muốn quản lý 4 thiết bị bằng một lần cấp số thì gọi?', a: ['alloc_chrdev_region(&dev, 0, 4, "pcdevs")', 'alloc_chrdev_region(&dev, 4, 0, "pcdevs")', 'gọi alloc_chrdev_region 4 lần với count = 1', 'MKDEV(4, 0)'], ok: 0 }
    ],
    order: [
      { title: 'Thứ tự trong hàm init của pcd.c', items: ['alloc_chrdev_region()', 'cdev_init()', 'cdev_add()', 'class_create()', 'device_create()'] },
      { title: 'Thứ tự trong hàm cleanup', desc: 'Hủy theo thứ tự ngược lại với lúc tạo.', items: ['device_destroy()', 'class_destroy()', 'cdev_del()', 'unregister_chrdev_region()'] }
    ],
    cloze: [
      { title: 'Lấy major/minor và tạo file thiết bị', code: String.raw`ret = alloc_chrdev_region(&device_number, 0, 1, "pcd_devices");
pr_info("Device number <major>:<minor> = %d:%d\n",
        [[MAJOR]](device_number), [[MINOR]](device_number));

[[cdev_init]](&pcd_cdev, &pcd_fops);
pcd_cdev.owner = [[THIS_MODULE]];
cdev_add(&pcd_cdev, device_number, [[1]]);

class_pcd = [[class_create]](THIS_MODULE, "pcd_class");
device_pcd = device_create(class_pcd, NULL, [[device_number]], NULL, "pcd");` }
    ],
    cards: [
      { q: 'Major number và minor number dùng để làm gì?', a: '<p>Major xác định driver xử lý file thiết bị; minor để driver phân biệt các thiết bị nó quản lý. Kernel dùng cặp này (dev_t) để tìm struct cdev đã đăng ký khi file được mở.</p>' },
      { q: 'Cấp số thiết bị tĩnh (register_chrdev_region) và động (alloc_chrdev_region) khác nhau thế nào?', a: '<p>Tĩnh: bạn chọn major cố định, có thể xung đột với driver khác và không chạy được trên mọi hệ thống. Động: kernel chọn major trống, an toàn; nhược điểm là major thay đổi mỗi lần nạp nên cần udev (hoặc đọc /proc/devices) để tạo node.</p>' },
      { q: 'udev hoạt động thế nào để tạo /dev node?', a: '<p>Driver gọi device_create → kernel tạo thư mục trong /sys/class/&lt;class&gt;/&lt;dev&gt; với file <code>dev</code> (major:minor) và gửi uevent qua netlink. udevd nhận, áp dụng rules (tên, quyền, owner, symlink) và mknod trong /dev. Khi device_destroy, uevent "remove" khiến udev xóa node.</p>', lv: 'trung bình' },
      { q: 'struct cdev là gì? Quan hệ với file_operations?', a: '<p>Là cấu trúc kernel đại diện cho một char device: chứa con trỏ tới file_operations, owner, dev_t và số minor. cdev_init gắn fops; cdev_add đưa nó vào bảng cdev_map theo dev_t để VFS tìm thấy khi open.</p>' },
      { q: 'misc device là gì, khi nào dùng thay cho cdev?', a: '<p><code>misc_register()</code> đăng ký thiết bị dùng chung major 10 với minor động, tự tạo node trong /dev. Tiện cho driver chỉ có một thiết bị đơn giản: không cần tự alloc_chrdev_region, cdev_add, class_create.</p>', lv: 'nâng cao' }
    ]
  }
});

/* ======================================================================= */
L.push({
  id: 'vfs', part: 'Phần 3 · Character driver', title: 'VFS: inode, file và file operations',
  sub: 'Hiểu kernel làm gì từ lúc ứng dụng gọi open() tới khi hàm open của driver chạy — và ý nghĩa từng tham số của read/write/llseek.',
  html: `
<h2>Hai đối tượng quan trọng: inode và file</h2>
<div class="grid2">
  <div><h4>struct inode</h4><p>Thông tin <b>về một file</b> (không phải nội dung): loại, quyền, chủ sở hữu, số inode… Mỗi file có đúng <b>một</b> inode. Với file thiết bị, <code>i_rdev</code> chứa số thiết bị, <code>i_cdev</code> trỏ tới cdev.</p><p>Inode được tạo trong RAM khi file được tạo (udev/mknod) và được lưu lại trên đĩa với file thường.</p></div>
  <div><h4>struct file</h4><p>Ghi lại <b>một lần mở file</b> của một tiến trình. Mỗi lần open tạo một file object mới, chỉ tồn tại trong RAM tới khi đóng.</p><p>Chứa <code>f_pos</code> (vị trí đọc/ghi hiện tại), <code>f_mode</code> (mở để đọc/ghi), <code>f_op</code> (bảng hàm), <code>private_data</code> (chỗ để driver gắn dữ liệu riêng).</p></div>
</div>
<p>Vì nhiều tiến trình có thể cùng mở một file, <b>vị trí f_pos phải nằm trong file object chứ không nằm trong inode</b> — mỗi người đọc có con trỏ đọc riêng.</p>
${W('openflow')}
<p>Tóm tắt 2 thời điểm:</p>
${table(['Khi file thiết bị được tạo', 'Khi tiến trình gọi open()'], [['1. udev/mknod tạo file<br>2. inode được tạo, <code>i_rdev</code> = số thiết bị<br>3. <code>i_fop</code> = <code>def_chr_fops</code> (fops mặc định)', '1. Tạo file object<br>2. <code>file->f_op = inode->i_fop</code> (fops mặc định)<br>3. Gọi <code>chrdev_open()</code><br>4. Tìm cdev theo <code>i_rdev</code>, gán <code>inode->i_cdev</code><br>5. <code>file->f_op = cdev->ops</code> (fops thật của driver)<br>6. Gọi <code>file->f_op->open()</code> — hàm open của bạn']])}
<p>(Chi tiết đầy đủ trong "Understanding the Linux Kernel" bản 3, trang 524, mục "The open() System Call".)</p>

<h2>Các hàm trong file_operations</h2>
${code(String.raw`int     (*open)   (struct inode *inode, struct file *filp);
int     (*release)(struct inode *inode, struct file *filp);
ssize_t (*read)   (struct file *filp, char __user *buff, size_t count, loff_t *f_pos);
ssize_t (*write)  (struct file *filp, const char __user *buff, size_t count, loff_t *f_pos);
loff_t  (*llseek) (struct file *filp, loff_t offset, int whence);`, 'include/linux/fs.h (trích)')}
${table(['Hàm', 'Gọi khi', 'Driver làm gì', 'Trả về'], [
  ['<b>open</b>', 'open() trên file thiết bị', 'Khởi tạo thiết bị nếu cần, kiểm tra lỗi, <b>kiểm tra quyền</b> (O_RDONLY/O_WRONLY/O_RDWR), xác định thiết bị qua minor, chuẩn bị dữ liệu riêng (<code>filp->private_data</code>). Không bắt buộc: không có open thì open luôn thành công.', '0 hoặc mã lỗi âm'],
  ['<b>release</b>', 'close() lần cuối (khi bộ đếm tham chiếu f_count về 0)', 'Làm ngược lại open: đưa thiết bị về trạng thái mặc định (vd lại chế độ tiết kiệm điện), giải phóng thứ open đã cấp phát.', '0 hoặc mã lỗi âm'],
  ['<b>read</b>', 'read(fd, buf, count)', 'Đọc tối đa <code>count</code> byte từ vị trí <code>*f_pos</code>, chép sang user, tăng <code>*f_pos</code>.', 'Số byte đã đọc; <b>0 = hết dữ liệu (EOF)</b>; âm = lỗi. Trả ít hơn count không phải là lỗi.'],
  ['<b>write</b>', 'write(fd, buf, count)', 'Ghi tối đa <code>count</code> byte vào vị trí <code>*f_pos</code>, tăng <code>*f_pos</code>.', 'Số byte đã ghi hoặc mã lỗi âm'],
  ['<b>llseek</b>', 'lseek(fd, off, whence)', 'Tính và cập nhật <code>filp->f_pos</code> theo whence.', 'Vị trí mới hoặc mã lỗi âm']
])}
${defs([
  ['__user', 'Macro đánh dấu con trỏ đến từ user space. GCC bỏ qua nó, nhưng công cụ kiểm tra <b>sparse</b> dùng nó để bắt lỗi. Ý nghĩa: <b>không bao giờ</b> dereference trực tiếp con trỏ này trong kernel (nó có thể sai, trỏ vào vùng chưa map, hoặc là mưu đồ tấn công). Luôn dùng <code>copy_to_user</code> / <code>copy_from_user</code>.'],
  ['SEEK_SET / SEEK_CUR / SEEK_END', 'whence của llseek: đặt f_pos = off; f_pos = f_pos + off; f_pos = kích thước + off.'],
  ['ssize_t, size_t, loff_t', 'size_t: số không âm (kích thước). ssize_t: có dấu (để trả được lỗi âm). loff_t: số 64 bit có dấu cho vị trí trong file.']
])}
`,
  prac: {
    quiz: [
      { q: 'Vị trí đọc/ghi hiện tại (f_pos) được lưu ở đâu?', a: ['struct inode', 'struct file', 'struct cdev', 'struct file_operations'], ok: 1, why: 'Mỗi lần open có vị trí riêng, nên f_pos nằm trong file object.' },
      { q: 'Hàm read của driver trả về 0 có nghĩa là gì?', a: ['Lỗi', 'Đọc thành công 0 byte, hết dữ liệu (EOF)', 'Cần đọc lại', 'Thiết bị bận'], ok: 1 },
      { q: 'Tại sao không được viết *buff = x với buff là char __user *?', a: ['Vì cú pháp sai', 'Vì con trỏ user space không đáng tin: có thể không hợp lệ, chưa được map hoặc nhắm vào vùng nhớ kernel', 'Vì sẽ chậm', 'Được, không sao'], ok: 1 },
      { q: 'release được gọi khi nào?', a: ['Mỗi lần gọi close()', 'Khi tham chiếu cuối cùng tới file object được đóng', 'Khi rmmod', 'Khi đọc hết dữ liệu'], ok: 1, why: 'Sau fork()/dup(), nhiều fd có thể chia sẻ một file object; release chỉ chạy khi f_count về 0.' },
      { q: 'Ai thay def_chr_fops bằng fops thật của driver trong file object?', a: ['udev', 'chrdev_open()', 'Hàm open của driver', 'glibc'], ok: 1 }
    ],
    order: [
      { title: 'Sắp xếp các bước khi gọi open("/dev/pcd")', items: ['Tạo struct file mới', 'file->f_op = inode->i_fop (def_chr_fops)', 'Gọi chrdev_open()', 'Tìm cdev theo inode->i_rdev, gán inode->i_cdev', 'file->f_op = cdev->ops', 'Gọi pcd_open(inode, filp)', 'Trả fd về user space'] }
    ],
    cloze: [
      { title: 'Viết đúng prototype các hàm file operations', code: String.raw`int pcd_open(struct [[inode]] *inode, struct [[file]] *filp);
ssize_t pcd_read(struct file *filp, char [[__user]] *buff, size_t count, [[loff_t]] *f_pos);
loff_t pcd_lseek(struct file *filp, loff_t offset, int [[whence]]);` }
    ],
    cards: [
      { q: 'Phân biệt struct inode và struct file.', a: '<p>inode: mô tả file (metadata), một inode cho mỗi file, dùng chung giữa mọi tiến trình. file: mô tả một phiên mở file (f_pos, f_mode, f_flags, f_op, private_data), mỗi lần open một cái, chỉ trong RAM.</p>' },
      { q: 'Khi user gọi read(fd, buf, 100) trên một char device, chuyện gì xảy ra trong kernel?', a: '<p>sys_read → tra fd ra struct file → vfs_read kiểm tra quyền và FMODE_READ → gọi file->f_op->read(filp, buf, 100, &filp->f_pos) → driver chép dữ liệu bằng copy_to_user và cập nhật f_pos → giá trị trả về đi ngược lại thành kết quả của read().</p>', lv: 'trung bình' },
      { q: 'filp->private_data dùng để làm gì?', a: '<p>Chỗ để driver gắn dữ liệu riêng cho một phiên mở (thường là con trỏ tới struct thiết bị, tìm được trong open bằng container_of). Các hàm read/write sau đó lấy lại từ filp mà không cần biến toàn cục.</p>' },
      { q: 'ioctl dùng khi nào? Khác read/write thế nào?', a: '<p>ioctl (unlocked_ioctl) dùng cho các lệnh điều khiển không phải luồng dữ liệu: đặt baudrate, đọc trạng thái, cấu hình… Có mã lệnh (tạo bằng _IO/_IOR/_IOW/_IOWR) và một tham số. read/write dành cho dữ liệu tuần tự.</p>', lv: 'nâng cao' }
    ]
  }
});

/* ======================================================================= */
L.push({
  id: 'pcd', part: 'Phần 3 · Character driver', title: 'Viết pseudo character driver',
  sub: 'Toàn bộ driver 002pseudo_char_driver/pcd.c, giải thích từng phần, rồi kiểm tra trên board ảo.',
  html: `
${toc([['p-code', 'Code đầy đủ'], ['p-read', 'read'], ['p-write', 'write'], ['p-seek', 'llseek'], ['p-copy', 'copy_to/from_user'], ['p-err', 'Xử lý lỗi'], ['p-lab', 'Thực hành'], ['p-lock', 'Đồng bộ (mutex)']])}
<h2 id="p-code">Code của driver</h2>
${code(String.raw`#include<linux/module.h>
#include<linux/fs.h>
#include<linux/cdev.h>
#include<linux/device.h>
#include<linux/kdev_t.h>
#include<linux/uaccess.h>

#undef pr_fmt
#define pr_fmt(fmt) "%s : " fmt,__func__

#define DEV_MEM_SIZE 512

char device_buffer[DEV_MEM_SIZE];   /* "bộ nhớ của thiết bị" */
dev_t device_number;
struct cdev pcd_cdev;
struct class *class_pcd;
struct device *device_pcd;

ssize_t pcd_read(struct file *filp, char __user *buff, size_t count, loff_t *f_pos)
{
	pr_info("Read requested for %zu bytes \n",count);
	pr_info("Current file position = %lld\n",*f_pos);

	/* Adjust the 'count' */
	if((*f_pos + count) > DEV_MEM_SIZE)
		count = DEV_MEM_SIZE - *f_pos;

	/*copy to user */
	if(copy_to_user(buff,&device_buffer[*f_pos],count)){
		return -EFAULT;
	}

	/*update the current file postion */
	*f_pos += count;

	pr_info("Number of bytes successfully read = %zu\n",count);
	pr_info("Updated file position = %lld\n",*f_pos);
	return count;
}

ssize_t pcd_write(struct file *filp, const char __user *buff, size_t count, loff_t *f_pos)
{
	pr_info("Write requested for %zu bytes\n",count);
	pr_info("Current file position = %lld\n",*f_pos);

	if((*f_pos + count) > DEV_MEM_SIZE)
		count = DEV_MEM_SIZE - *f_pos;

	if(!count){
		pr_err("No space left on the device \n");
		return -ENOMEM;
	}

	if(copy_from_user(&device_buffer[*f_pos],buff,count)){
		return -EFAULT;
	}

	*f_pos += count;
	pr_info("Number of bytes successfully written = %zu\n",count);
	pr_info("Updated file position = %lld\n",*f_pos);
	return count;
}

int pcd_open(struct inode *inode, struct file *filp)
{
	pr_info("open was successful\n");
	return 0;
}

int pcd_release(struct inode *inode, struct file *flip)
{
	pr_info("release was successful\n");
	return 0;
}

struct file_operations pcd_fops=
{
	.open = pcd_open,
	.release = pcd_release,
	.read = pcd_read,
	.write = pcd_write,
	.owner = THIS_MODULE
};

static int __init pcd_driver_init(void)
{
	int ret;

	ret = alloc_chrdev_region(&device_number,0,1,"pcd_devices");
	if(ret < 0){
		pr_err("Alloc chrdev failed\n");
		goto out;
	}
	pr_info("Device number <major>:<minor> = %d:%d\n",MAJOR(device_number),MINOR(device_number));

	cdev_init(&pcd_cdev,&pcd_fops);
	pcd_cdev.owner = THIS_MODULE;
	ret = cdev_add(&pcd_cdev,device_number,1);
	if(ret < 0){
		pr_err("Cdev add failed\n");
		goto unreg_chrdev;
	}

	class_pcd = class_create(THIS_MODULE,"pcd_class");
	if(IS_ERR(class_pcd)){
		pr_err("Class creation failed\n");
		ret = PTR_ERR(class_pcd);
		goto cdev_del;
	}

	device_pcd = device_create(class_pcd,NULL,device_number,NULL,"pcd");
	if(IS_ERR(device_pcd)){
		pr_err("Device create failed\n");
		ret = PTR_ERR(device_pcd);
		goto class_del;
	}

	pr_info("Module init was successful\n");
	return 0;

class_del:
	class_destroy(class_pcd);
cdev_del:
	cdev_del(&pcd_cdev);
unreg_chrdev:
	unregister_chrdev_region(device_number,1);
out:
	pr_info("Module insertion failed\n");
	return ret;
}

static void __exit pcd_driver_cleanup(void)
{
	device_destroy(class_pcd,device_number);
	class_destroy(class_pcd);
	cdev_del(&pcd_cdev);
	unregister_chrdev_region(device_number,1);
	pr_info("module unloaded\n");
}

module_init(pcd_driver_init);
module_exit(pcd_driver_cleanup);
MODULE_LICENSE("GPL");
MODULE_AUTHOR("Kiran Nayak");
MODULE_DESCRIPTION("A pseudo character driver");`, 'custom_drivers/002pseudo_char_driver/pcd.c (rút gọn phần lseek)')}
${warn('Một chi tiết thú vị trong repo', '<p>Hàm <code>pcd_lseek</code> có trong file, nhưng <code>pcd_fops</code> của bản 002 <b>quên gán <code>.llseek = pcd_lseek</code></b>. Khi <code>.llseek</code> là NULL, kernel dùng <code>no_llseek</code> và lseek trả lỗi <code>ESPIPE</code> ("Illegal seek"). Board ảo mô phỏng đúng điều này — bạn sẽ thấy ở phần thực hành. Bản 003 đã sửa.</p>')}

<h2 id="p-read">Thuật toán read</h2>
${steps(['So <code>*f_pos + count</code> với <code>DEV_MEM_SIZE</code>. Nếu vượt, cắt bớt: <code>count = DEV_MEM_SIZE - *f_pos</code>.', 'Chép <code>count</code> byte từ bộ nhớ thiết bị sang buffer của user: <code>copy_to_user()</code>.', 'Tăng <code>*f_pos</code> thêm <code>count</code>.', 'Trả về số byte đã đọc (hoặc lỗi). Khi <code>*f_pos</code> đã ở cuối, count = 0 → trả 0 = EOF.'])}
${W('fpos', { size: 32 })}

<h2 id="p-write">Thuật toán write</h2>
<p>Giống read nhưng chiều ngược lại (<code>copy_from_user</code>). Khác biệt: nếu sau khi điều chỉnh mà <code>count == 0</code> (bộ nhớ đầy) thì trả lỗi <code>-ENOMEM</code> để báo hết chỗ. (Theo quy ước chuẩn nên dùng <code>-ENOSPC</code>, nhưng khóa học dùng ENOMEM — bạn sẽ thấy "Cannot allocate memory".)</p>

<h2 id="p-seek">Thuật toán llseek</h2>
${code(String.raw`loff_t pcd_lseek(struct file *filp, loff_t offset, int whence)
{
	loff_t temp;
	switch(whence)
	{
		case SEEK_SET:
			if((offset > DEV_MEM_SIZE) || (offset < 0))
				return -EINVAL;
			filp->f_pos = offset;
			break;
		case SEEK_CUR:
			temp = filp->f_pos + offset;
			if((temp > DEV_MEM_SIZE) || (temp < 0))
				return -EINVAL;
			filp->f_pos = temp;
			break;
		case SEEK_END:
			temp = DEV_MEM_SIZE + offset;
			if((temp > DEV_MEM_SIZE) || (temp < 0))
				return -EINVAL;
			filp->f_pos = temp;
			break;
		default:
			return -EINVAL;
	}
	return filp->f_pos;
}`, 'pcd_lseek')}

<h2 id="p-copy">copy_to_user và copy_from_user</h2>
${code(String.raw`unsigned long copy_to_user(void __user *to, const void *from, unsigned long n);   /* kernel → user */
unsigned long copy_from_user(void *to, const void __user *from, unsigned long n); /* user → kernel */
/* Trả về 0 nếu thành công, hoặc SỐ BYTE CHƯA CHÉP ĐƯỢC. Khác 0 → trả -EFAULT. */`, 'include/linux/uaccess.h')}
<p>Hai hàm này vừa chép dữ liệu, vừa <b>kiểm tra con trỏ user có hợp lệ</b> (thuộc vùng nhớ của tiến trình). Con trỏ sai thì không chép; gặp địa chỉ sai giữa chừng thì chỉ chép được một phần. Bộ nhớ thiết bị nằm trong kernel (không bị swap), còn buffer user có thể đang bị swap ra đĩa — copy_*_user xử lý được cả chuyện đó (có thể ngủ chờ nạp trang).</p>
<p>Mã lỗi chuẩn (<code>include/uapi/asm-generic/errno-base.h</code>) thường dùng: <code>EPERM</code> 1, <code>ENOENT</code> 2, <code>EIO</code> 5, <code>ENXIO</code> 6, <code>ENOMEM</code> 12, <code>EACCES</code> 13, <code>EFAULT</code> 14, <code>EBUSY</code> 16, <code>EEXIST</code> 17, <code>ENODEV</code> 19, <code>EINVAL</code> 22, <code>ENOSPC</code> 28. Driver trả về <b>số âm</b> (vd <code>-EFAULT</code>); glibc đổi thành -1 và đặt <code>errno</code>.</p>

<h2 id="p-err">Xử lý lỗi bằng goto và con trỏ lỗi</h2>
<p>Trong init, nếu bước 3 hỏng thì phải hủy bước 2 và 1 (thứ tự ngược). Kernel dùng mẫu <b>goto tới nhãn dọn dẹp</b>: các nhãn xếp theo thứ tự ngược với lúc tạo, nhảy vào nhãn nào thì chạy từ đó xuống hết. Gọn, không lặp code, và là phong cách chuẩn trong kernel.</p>
<p>Nhiều hàm kernel trả về <b>con trỏ</b> nhưng khi lỗi lại mã hóa mã lỗi vào chính con trỏ (một giá trị trong vùng địa chỉ cao không hợp lệ). Dùng macro trong <code>include/linux/err.h</code>:</p>
${defs([['IS_ERR(ptr)', 'true nếu ptr là con trỏ lỗi.'], ['PTR_ERR(ptr)', 'lấy mã lỗi (số âm) ra từ con trỏ lỗi.'], ['ERR_PTR(err)', 'ngược lại: biến mã lỗi thành con trỏ lỗi để trả về từ hàm của bạn.']])}
${warn('Đừng so sánh với NULL', '<p><code>class_create()</code>, <code>device_create()</code> không trả NULL khi lỗi mà trả con trỏ lỗi. Viết <code>if (!class_pcd)</code> là sai — phải dùng <code>IS_ERR()</code>. Ngược lại <code>kmalloc()</code> trả NULL khi lỗi.</p>')}

<h2 id="p-lab">Thực hành trên board ảo</h2>
<p>Nạp driver rồi ghi, đọc, xem log. Lệnh đầu tiên chạy script <code>unload_all.sh</code> có sẵn trên board ảo: nó gỡ mọi module của khóa học còn nạp từ bài trước (xem nội dung bằng <code>cat unload_all.sh</code>). Hãy chạy nó mỗi khi chuyển bài, vì nhiều driver trong khóa học cùng tạo class <code>pcd_class</code> và sẽ đụng nhau.</p>
${run('sudo ./unload_all.sh', 'sudo insmod pcd.ko', 'ls -l /dev/pcd', 'echo "Hello from user space" > /dev/pcd', 'cat /dev/pcd', 'dmesg | tail -n 14')}
<p>Để ý <code>cat</code> gọi read <b>hai lần</b>: lần đầu nhận 512 byte, lần hai nhận 0 (EOF) thì dừng. Mỗi lệnh echo/cat là một lần open → read/write → release riêng, nên f_pos luôn bắt đầu từ 0.</p>
<p>Giờ ghi tràn: <code>dd</code> ghi 600 byte vào thiết bị 512 byte.</p>
${run('dd if=/dev/zero of=/dev/pcd bs=600 count=1', 'dmesg | tail -n 9')}
<p>Lần write đầu được cắt còn 512 byte; dd thử ghi tiếp 88 byte còn lại thì f_pos đã ở cuối → <code>-ENOMEM</code>. Cuối cùng thử seek (driver 002 thiếu <code>.llseek</code>):</p>
${run('echo "ABCDEFGHIJ" > /dev/pcd', 'dd if=/dev/pcd bs=1 count=4 skip=3', 'dd if=/dev/zero of=/dev/pcd bs=1 count=1 seek=5')}
<p><code>skip</code> vẫn chạy được vì dd tự đọc bỏ khi seek thất bại; còn <code>seek</code> báo <b>Illegal seek</b>. Thử gỡ module khi vẫn có file đang mở? Không gỡ được (<code>Module pcd is in use</code>) nhờ <code>.owner = THIS_MODULE</code>.</p>
${board(sh(String.raw`# trên BBB (image Debian mới, đã cài linux-headers-$(uname -r))
cd ~/ldd/custom_drivers/002pseudo_char_driver
make host                                  # kernel ≥ 6.4: sửa class_create trước (xem bài Sửa code repo cho kernel mới)
sudo insmod pcd.ko
echo "Hello" | sudo tee /dev/pcd           # "sudo echo … > /dev/pcd" không chạy: > do shell của user mở
sudo cat /dev/pcd
sudo dmesg | tail -n 20
sudo rmmod pcd`), 'Trên board thật')}
<p>Toàn bộ các bước trên BBB thật, kèm kết quả mong đợi: <a href="#hw-labs">Chạy lần lượt 001 → 008 trên board</a>.</p>
${pc('<p>Driver này chạy được trên PC: <code>make host</code> trong <code>002pseudo_char_driver</code>, rồi <code>sudo insmod pcd.ko</code>. Với kernel ≥ 6.4 sửa <code>class_create(THIS_MODULE, "pcd_class")</code> thành <code>class_create("pcd_class")</code>.</p>')}

<h2 id="p-lock">Thêm: đồng bộ với mutex (pcd_lock.c)</h2>
<p>Hai tiến trình cùng ghi một lúc có thể đè dữ liệu của nhau và làm sai f_pos. Repo có <code>pcd_lock.c</code> bảo vệ vùng găng bằng <b>mutex</b>:</p>
${code(String.raw`static DEFINE_MUTEX(pcd_mutex_lock);

ssize_t pcd_write(struct file *filp, const char __user *buff, size_t count, loff_t *f_pos)
{
	/* spin_lock(&pcd_spin_lock); -- KHÔNG hợp vì vùng găng có thể ngủ (copy_from_user) */
	if(mutex_lock_interruptible(&pcd_mutex_lock))
		return -ERESTARTSYS;     /* bị tín hiệu (Ctrl+C) đánh thức khi đang chờ khóa */
	/* ... điều chỉnh count, copy_from_user, cập nhật f_pos ... */
	mutex_unlock(&pcd_mutex_lock);
	return count;
}`, 'custom_drivers/002pseudo_char_driver/pcd_lock.c (ý chính)')}
<p>Quy tắc: vùng găng có thể <b>ngủ</b> (copy_*_user, kmalloc GFP_KERNEL, chờ I/O) → dùng <b>mutex</b>. Vùng găng ngắn, không ngủ, hoặc trong ngắt → dùng <b>spinlock</b>.</p>
`,
  prac: {
    missions: [
      { t: 'Ghi một chuỗi vào <code>/dev/pcd</code> rồi đọc lại đúng chuỗi đó.', ck: S => { const m = S.memOf('pcd'); return m && m.buf[0] !== 0 && S.hasLog('pcd_read : Number of bytes successfully read'); } },
      { t: 'Gây ra lỗi "No space left on the device" (ghi quá 512 byte).', ck: S => S.hasLog('No space left on the device') },
      { t: 'Gây ra lỗi "Illegal seek" bằng <code>dd ... seek=</code> trên /dev/pcd.', ck: S => S.hist.some(h => /dd .*of=\/dev\/pcd\b.*seek=/.test(h)) && S.loaded('pcd') },
      { t: 'Gỡ <code>pcd</code> sạch sẽ (kiểm tra <code>/dev/pcd</code> biến mất).', ck: S => S.hasLog('pcd_driver_cleanup : module unloaded') && !S.devExists('pcd') }
    ],
    quiz: [
      { q: 'f_pos = 500, user yêu cầu read 100 byte, DEV_MEM_SIZE = 512. Driver trả về?', a: ['100', '12', '0', '-EINVAL'], ok: 1, why: 'count được cắt còn 512 − 500 = 12.' },
      { q: 'copy_to_user trả về 5. Nghĩa là?', a: ['Đã chép 5 byte', 'Còn 5 byte chưa chép được → nên trả -EFAULT', 'Lỗi số 5 (EIO)', 'Thành công'], ok: 1 },
      { q: 'lseek(fd, -10, SEEK_END) trên thiết bị 512 byte cho f_pos bằng?', a: ['-10', '10', '502', '522'], ok: 2 },
      { q: 'class_create thất bại. Kiểm tra đúng là?', a: ['if (class_pcd == NULL)', 'if (IS_ERR(class_pcd)) ret = PTR_ERR(class_pcd);', 'if (class_pcd < 0)', 'if (!class_pcd) ret = -ENOMEM;'], ok: 1 },
      { q: 'Trong pcd_write dùng spinlock thay mutex quanh copy_from_user có vấn đề gì?', a: ['Không vấn đề', 'copy_from_user có thể ngủ (page fault) — không được ngủ khi giữ spinlock', 'Spinlock chậm hơn', 'Spinlock không dùng được trong module'], ok: 1 }
    ],
    cloze: [
      { title: 'Hoàn thiện pcd_read', code: String.raw`ssize_t pcd_read(struct file *filp, char __user *buff, size_t count, loff_t *f_pos)
{
	if ((*f_pos + count) > DEV_MEM_SIZE)
		count = [[DEV_MEM_SIZE - *f_pos]];

	if ([[copy_to_user]](buff, &device_buffer[*f_pos], count))
		return [[-EFAULT]];

	[[*f_pos += count]];
	return [[count]];
}` },
      { title: 'Hoàn thiện nhánh SEEK_CUR của pcd_lseek', code: String.raw`case SEEK_CUR:
	temp = [[filp->f_pos + offset]];
	if ((temp > DEV_MEM_SIZE) || (temp < 0))
		return [[-EINVAL]];
	filp->f_pos = temp;
	break;` }
    ],
    order: [
      { title: 'Sắp xếp các nhãn dọn dẹp trong pcd_driver_init (từ trên xuống)', desc: 'Nhảy vào nhãn nào thì chạy từ đó xuống tới return.', items: ['class_del: class_destroy(class_pcd);', 'cdev_del: cdev_del(&pcd_cdev);', 'unreg_chrdev: unregister_chrdev_region(device_number,1);', 'out: pr_info("Module insertion failed\\n"); return ret;'] }
    ],
    bug: [
      { title: 'Driver này đôi khi làm sập kernel. Tìm dòng sai.', code: String.raw`ssize_t pcd_write(struct file *filp, const char __user *buff, size_t count, loff_t *f_pos)
{
	if ((*f_pos + count) > DEV_MEM_SIZE)
		count = DEV_MEM_SIZE - *f_pos;
	if (!count)
		return -ENOMEM;
	memcpy(&device_buffer[*f_pos], buff, count);
	*f_pos += count;
	return count;
}`, bad: [7], why: 'Không được dùng memcpy với con trỏ user space. Con trỏ sai hoặc trang đang bị swap sẽ gây oops. Phải dùng copy_from_user và trả -EFAULT nếu thất bại.' },
      { title: 'Lỗi tràn bộ nhớ ẩn ở đâu?', code: String.raw`ssize_t pcd_read(struct file *filp, char __user *buff, size_t count, loff_t *f_pos)
{
	if (*f_pos + count > DEV_MEM_SIZE)
		count = DEV_MEM_SIZE;
	if (copy_to_user(buff, &device_buffer[*f_pos], count))
		return -EFAULT;
	*f_pos += count;
	return count;
}`, bad: [4], why: 'Phải cắt count = DEV_MEM_SIZE − *f_pos. Viết count = DEV_MEM_SIZE thì khi f_pos > 0 sẽ đọc vượt khỏi device_buffer (lộ dữ liệu kernel).' }
    ],
    cards: [
      { q: 'Vì sao phải dùng copy_to_user/copy_from_user thay vì memcpy?', a: '<p>Con trỏ user không đáng tin và có thể không nằm trong RAM. copy_*_user kiểm tra địa chỉ thuộc user space (access_ok), xử lý page fault an toàn qua bảng exception, và trả số byte chưa chép được. memcpy với con trỏ user sai có thể gây oops hoặc lỗ hổng bảo mật (đọc/ghi vào vùng kernel).</p>' },
      { q: 'Giải thích mẫu goto trong hàm init của kernel.', a: '<p>Mỗi bước khởi tạo thất bại nhảy tới nhãn hủy phần đã làm trước đó; các nhãn xếp ngược thứ tự tạo nên chạy liên tiếp xuống dưới. Tránh lặp code và lồng if sâu, dễ đúng hơn.</p>' },
      { q: 'IS_ERR, PTR_ERR, ERR_PTR hoạt động thế nào?', a: '<p>Kernel dành 4095 địa chỉ cao nhất (−MAX_ERRNO…−1) làm "con trỏ lỗi". ERR_PTR(-ENOMEM) ép mã lỗi thành con trỏ; IS_ERR kiểm tra con trỏ có nằm trong vùng đó; PTR_ERR ép ngược lại thành long. Nhờ vậy một hàm trả được hoặc con trỏ hợp lệ, hoặc mã lỗi cụ thể.</p>', lv: 'trung bình' },
      { q: 'Mutex và spinlock khác nhau thế nào? Khi nào dùng cái nào?', a: '<p>Mutex: tiến trình chờ sẽ <b>ngủ</b>; chỉ dùng trong ngữ cảnh được ngủ (process context); vùng găng được phép ngủ. Spinlock: chờ bằng cách <b>quay vòng</b>, không ngủ; dùng cho vùng găng rất ngắn, dùng được trong ngắt (spin_lock_irqsave); không được ngủ khi giữ spinlock.</p>', lv: 'trung bình' },
      { q: 'read của driver trả về ít hơn count có sao không?', a: '<p>Không phải lỗi. Ứng dụng (cat, dd, fread) phải lặp lại đến khi đủ hoặc nhận 0 (EOF). Driver nên trả số byte thật sự có.</p>' },
      { q: 'Tại sao echo/cat luôn đọc ghi từ đầu thiết bị?', a: '<p>Mỗi lệnh là một lần open mới → file object mới với f_pos = 0. Muốn ghi tiếp thì phải seek (dd seek=) hoặc giữ fd mở trong chương trình.</p>' }
    ]
  }
});

/* ======================================================================= */
L.push({
  id: 'multi', part: 'Phần 3 · Character driver', title: 'Nhiều thiết bị, container_of và quyền truy cập',
  sub: 'Một driver quản lý 4 thiết bị với kích thước và quyền khác nhau (003_pseudo_char_driver_multiple/pcd_n.c).',
  html: `
<h2>Bài toán</h2>
<p>Một driver <code>pcdrv</code> quản lý 4 thiết bị <code>/dev/pcdev-1…4</code>. Chỉ có <b>một bộ</b> hàm open/read/write/release/llseek cho cả 4, nên driver phải tự biết người dùng đang truy cập thiết bị nào.</p>
${table(['Thiết bị', 'Kích thước', 'Quyền', 'Số serial'], [['pcdev-1', '1024', 'RDONLY (chỉ đọc)', 'PCDEV1XYZ123'], ['pcdev-2', '512', 'WRONLY (chỉ ghi)', 'PCDEV2XYZ123'], ['pcdev-3', '1024', 'RDWR', 'PCDEV3XYZ123'], ['pcdev-4', '512', 'RDWR', 'PCDEV4XYZ123']])}
<h2>Hai struct dữ liệu riêng</h2>
${code(String.raw`/* Dữ liệu riêng của MỖI thiết bị */
struct pcdev_private_data
{
	char *buffer;
	unsigned size;
	const char *serial_number;
	int perm;
	struct cdev cdev;          /* mỗi thiết bị có cdev riêng, NHÚNG bên trong struct */
};

/* Dữ liệu riêng của DRIVER */
struct pcdrv_private_data
{
	int total_devices;
	dev_t device_number;       /* số đầu tiên; thiết bị i có số device_number + i */
	struct class *class_pcd;
	struct device *device_pcd;
	struct pcdev_private_data pcdev_data[NO_OF_DEVICES];
};

#define RDONLY 0x01
#define WRONLY 0X10
#define RDWR   0x11`, 'pcd_n.c')}
<p>Trong init: <code>alloc_chrdev_region(&amp;dev, 0, 4, "pcdevs")</code> rồi lặp 4 lần: <code>cdev_init</code>, <code>cdev_add(…, device_number + i, 1)</code>, <code>device_create(…, "pcdev-%d", i+1)</code>.</p>

<h2>Open: tìm ra thiết bị bằng container_of</h2>
${code(String.raw`int pcd_open(struct inode *inode, struct file *filp)
{
	int ret, minor_n;
	struct pcdev_private_data *pcdev_data;

	minor_n = MINOR(inode->i_rdev);                     /* thiết bị nào? */
	pr_info("minor access = %d\n",minor_n);

	/* inode->i_cdev trỏ vào thành viên cdev NẰM TRONG struct pcdev_private_data */
	pcdev_data = container_of(inode->i_cdev, struct pcdev_private_data, cdev);

	filp->private_data = pcdev_data;                    /* để read/write/llseek dùng lại */

	ret = check_permission(pcdev_data->perm, filp->f_mode);
	(!ret)?pr_info("open was successful\n"):pr_info("open was unsuccessful\n");
	return ret;
}`, 'pcd_open của pcd_n.c')}
<p><b>container_of(ptr, type, member)</b>: biết địa chỉ một thành viên (<code>ptr</code>) nằm trong struct kiểu <code>type</code> có tên <code>member</code>, tính ra địa chỉ <b>đầu struct</b>. Công thức: <code>(type *)((char *)ptr - offsetof(type, member))</code>, với <code>offsetof</code> = khoảng cách byte từ đầu struct tới thành viên.</p>
${W('containerof')}
<p>Sau đó read/write chỉ việc lấy <code>filp->private_data</code> để biết buffer và size của đúng thiết bị — không cần biến toàn cục nữa.</p>

<h2>Kiểm tra quyền với f_mode</h2>
<p><code>filp->f_mode</code> có bit <code>FMODE_READ</code> và <code>FMODE_WRITE</code> (linux/fs.h) cho biết ứng dụng mở file để làm gì (từ cờ O_RDONLY=0, O_WRONLY=1, O_RDWR=2 của open):</p>
${code(String.raw`int check_permission(int dev_perm, int acc_mode)
{
	if(dev_perm == RDWR)
		return 0;
	/* chỉ đọc: phải có READ và không có WRITE */
	if( (dev_perm == RDONLY) && ( (acc_mode & FMODE_READ) && !(acc_mode & FMODE_WRITE) ) )
		return 0;
	/* chỉ ghi: phải có WRITE và không có READ */
	if( (dev_perm == WRONLY) && ( (acc_mode & FMODE_WRITE) && !(acc_mode & FMODE_READ) ) )
		return 0;
	return -EPERM;
}`, 'check_permission')}
<h2>Thực hành</h2>
${run('sudo ./unload_all.sh', 'sudo insmod pcd_n.ko', 'ls -l /dev/pcdev*', 'echo "Good morning" > /dev/pcdev-3', 'cat /dev/pcdev-3', 'echo "Good morning" > /dev/pcdev-1', 'cat /dev/pcdev-2', 'dmesg | grep -E "minor|open was"')}
<p>Nếu <code>pcd.ko</code> từ bài trước vẫn đang nạp, insmod pcd_n.ko sẽ thất bại vì cả hai cùng tạo class <code>pcd_class</code> ("File exists") — xem cảnh báo <code>sysfs: cannot create duplicate filename</code> trong dmesg. Gỡ pcd trước (<code>sudo rmmod pcd</code>, hoặc <code>sudo ./unload_all.sh</code> như nút đầu tiên ở trên).</p>
${pc('<p>Chạy được trên PC giống bài trước (<code>make host</code> trong <code>003_pseudo_char_driver_multiple</code>). Thư mục còn có <code>dev_read.c</code>: chương trình user space đọc N byte từ thiết bị — biên dịch bằng <code>gcc dev_read.c -o dev_read</code> (sửa đường dẫn thiết bị trong code cho khớp).</p>')}
${board(sh(String.raw`# trên BBB, trong ~/ldd/custom_drivers/003_pseudo_char_driver_multiple
make host
sudo insmod pcd_n.ko
ls -l /dev/pcdev-*
echo "Good morning" | sudo tee /dev/pcdev-3
sudo cat /dev/pcdev-3
echo "x" | sudo tee /dev/pcdev-1      # → Operation not permitted (RDONLY)
sudo dmesg | tail -n 15
sudo rmmod pcd_n`), 'Trên board thật')}
<p>Kernel ≥ 6.4: sửa <code>class_create</code> trước khi build. Danh sách các chỗ cần sửa: <a href="#hw-port">Sửa code repo cho kernel mới</a>.</p>
`,
  prac: {
    missions: [
      { t: 'Nạp <code>pcd_n.ko</code> và thấy 4 file /dev/pcdev-1…4.', ck: S => ['pcdev-1', 'pcdev-2', 'pcdev-3', 'pcdev-4'].every(S.devExists) && S.loaded('pcd_n') },
      { t: 'Ghi rồi đọc lại thành công trên một thiết bị RDWR.', ck: S => { const d = S.memOf('pcd_n', 2), e = S.memOf('pcd_n', 3); return ((d && d.buf[0]) || (e && e.buf[0])) && S.hasLog('pcd_read : Number of bytes successfully read'); } },
      { t: 'Bị từ chối (Operation not permitted) khi ghi vào thiết bị chỉ-đọc pcdev-1.', ck: S => S.hasLog(/minor access = 0/) && S.hasLog('open was unsuccessful') }
    ],
    quiz: [
      { q: 'Trong pcd_open, inode->i_cdev trỏ tới đâu?', a: ['Đầu struct pcdev_private_data', 'Thành viên cdev bên trong struct pcdev_private_data của thiết bị được mở', 'Biến toàn cục pcd_cdev', 'struct file'], ok: 1 },
      { q: 'echo "x" > /dev/pcdev-2 (WRONLY) mở file với f_mode gì và kết quả?', a: ['FMODE_READ, bị từ chối', 'FMODE_WRITE, thành công', 'FMODE_READ|FMODE_WRITE, bị từ chối', 'Không có f_mode'], ok: 1 },
      { q: 'offsetof(struct pcdev_private_data, cdev) trên ARM 32 bit bằng?', a: ['0', '4', '16', '52'], ok: 2, why: '4 thành viên trước nó, mỗi cái 4 byte: buffer, size, serial_number, perm.' },
      { q: 'Thiết bị thứ 3 có dev_t là?', a: ['device_number', 'device_number + 2', 'MKDEV(3, 0)', 'device_number * 3'], ok: 1 }
    ],
    cloze: [
      { title: 'Lấy dữ liệu riêng của thiết bị trong open', code: String.raw`pcdev_data = [[container_of]](inode->i_cdev, struct [[pcdev_private_data]], [[cdev]]);
filp->[[private_data]] = pcdev_data;` },
      { title: 'Đọc dữ liệu đúng thiết bị trong read', code: String.raw`struct pcdev_private_data *pcdev_data = (struct pcdev_private_data *)filp->[[private_data]];
int max_size = pcdev_data->[[size]];
if ((*f_pos + count) > max_size)
	count = max_size - *f_pos;
if (copy_to_user(buff, pcdev_data->[[buffer]] + (*f_pos), count))
	return -EFAULT;` }
    ],
    bug: [
      { title: 'Thiết bị chỉ-ghi vẫn cho phép mở để đọc. Dòng nào sai?', code: String.raw`int check_permission(int dev_perm, int acc_mode)
{
	if (dev_perm == RDWR)
		return 0;
	if ((dev_perm == RDONLY) && (acc_mode & FMODE_READ) && !(acc_mode & FMODE_WRITE))
		return 0;
	if ((dev_perm == WRONLY) && (acc_mode & FMODE_WRITE))
		return 0;
	return -EPERM;
}`, bad: [7], why: 'Thiếu điều kiện !(acc_mode & FMODE_READ): mở O_RDWR cũng có FMODE_WRITE nên lọt qua.' }
    ],
    cards: [
      { q: 'container_of hoạt động thế nào? Viết lại định nghĩa đơn giản.', a: '<p><code>#define container_of(ptr, type, member) ((type *)((char *)(ptr) - offsetof(type, member)))</code>. Bản thật trong kernel thêm kiểm tra kiểu. offsetof(TYPE, MEMBER) = <code>((size_t)&amp;((TYPE *)0)->MEMBER)</code>.</p>' },
      { q: 'Một driver quản lý nhiều thiết bị phân biệt chúng bằng cách nào?', a: '<p>Bằng minor number (MINOR(inode->i_rdev)) hoặc tốt hơn: nhúng struct cdev vào struct thiết bị và dùng container_of(inode->i_cdev, …) trong open, rồi lưu vào filp->private_data.</p>' },
      { q: 'O_RDONLY, O_WRONLY, O_RDWR liên hệ với f_mode thế nào?', a: '<p>O_ACCMODE (3) lấy 2 bit thấp của flags: 0 = RDONLY, 1 = WRONLY, 2 = RDWR. VFS chuyển thành bit FMODE_READ/FMODE_WRITE trong filp->f_mode để driver kiểm tra.</p>', lv: 'trung bình' },
      { q: 'Vì sao không nên dùng biến toàn cục cho dữ liệu thiết bị?', a: '<p>Không mở rộng được cho nhiều thiết bị, khó tái sử dụng, dễ lỗi đồng bộ. Gắn dữ liệu theo thiết bị (private data) qua container_of / dev_get_drvdata / filp->private_data là cách chuẩn.</p>' }
    ]
  }
});
})();
