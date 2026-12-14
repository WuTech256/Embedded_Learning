// SPDX-License-Identifier: GPL-2.0
/*
 * Bài tập 2: char driver chỉ đọc. Đọc /dev/bt02 nhận về một câu chào.
 */
#include <linux/module.h>
#include <linux/fs.h>
#include <linux/cdev.h>
#include <linux/device.h>
#include <linux/uaccess.h>
#include <linux/version.h>

/* kernel 6.4 bỏ tham số THIS_MODULE của class_create() */
#if LINUX_VERSION_CODE >= KERNEL_VERSION(6, 4, 0)
#define BT_CLASS_CREATE(name)	class_create(name)
#else
#define BT_CLASS_CREATE(name)	class_create(THIS_MODULE, name)
#endif

static const char msg[] = "Hello from bt02!\n";

static dev_t devnum;
static struct cdev bt_cdev;
static struct class *bt_class;
static struct device *bt_device;

static ssize_t bt02_read(struct file *filp, char __user *buf, size_t count, loff_t *f_pos)
{
	size_t len = sizeof(msg) - 1;	/* không gửi ký tự '\0' cuối chuỗi */

	//<< TODO 1: đọc từ *f_pos: hết dữ liệu → 0; cắt count; copy_to_user (lỗi → -EFAULT); cập nhật *f_pos
	if (*f_pos >= len)
		return 0;
	if (count > len - *f_pos)
		count = len - *f_pos;
	if (copy_to_user(buf, msg + *f_pos, count))
		return -EFAULT;
	*f_pos += count;
	return count;
	//>> return 0;
}

static const struct file_operations bt02_fops = {
	.owner = THIS_MODULE,
	.read  = bt02_read,
};

static int __init bt02_init(void)
{
	int ret;

	//<< TODO 2: alloc_chrdev_region → cdev_init/cdev_add → BT_CLASS_CREATE("bt02_class") → device_create "bt02"; lỗi thì goto
	ret = alloc_chrdev_region(&devnum, 0, 1, "bt02");
	if (ret < 0)
		return ret;

	cdev_init(&bt_cdev, &bt02_fops);
	ret = cdev_add(&bt_cdev, devnum, 1);
	if (ret < 0)
		goto unreg_chrdev;

	bt_class = BT_CLASS_CREATE("bt02_class");
	if (IS_ERR(bt_class)) {
		ret = PTR_ERR(bt_class);
		goto del_cdev;
	}

	bt_device = device_create(bt_class, NULL, devnum, NULL, "bt02");
	if (IS_ERR(bt_device)) {
		ret = PTR_ERR(bt_device);
		goto destroy_class;
	}
	//>>

	pr_info("bt02: loaded, device number %d:%d\n", MAJOR(devnum), MINOR(devnum));
	return 0;

	//<< TODO 3: các nhãn dọn dẹp, theo thứ tự ngược với lúc tạo, cuối cùng return ret
destroy_class:
	class_destroy(bt_class);
del_cdev:
	cdev_del(&bt_cdev);
unreg_chrdev:
	unregister_chrdev_region(devnum, 1);
	return ret;
	//>>
}

static void __exit bt02_exit(void)
{
	//<< TODO 4: hủy theo thứ tự ngược: device_destroy, class_destroy, cdev_del, unregister_chrdev_region
	device_destroy(bt_class, devnum);
	class_destroy(bt_class);
	cdev_del(&bt_cdev);
	unregister_chrdev_region(devnum, 1);
	//>>
	pr_info("bt02: unloaded\n");
}

module_init(bt02_init);
module_exit(bt02_exit);
MODULE_LICENSE("GPL");
MODULE_DESCRIPTION("Bai tap 2: read-only char driver");
