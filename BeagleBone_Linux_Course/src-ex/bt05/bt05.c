// SPDX-License-Identifier: GPL-2.0
/*
 * Bài tập 5: bảo vệ bộ nhớ thiết bị bằng mutex.
 * write() cố tình chép từng khúc 16 byte và nghỉ giữa các khúc, để hai tiến trình
 * ghi cùng lúc dễ chen vào nhau. Thêm mutex để mỗi lần ghi trọn vẹn.
 */
#include <linux/module.h>
#include <linux/fs.h>
#include <linux/cdev.h>
#include <linux/device.h>
#include <linux/uaccess.h>
#include <linux/mutex.h>
#include <linux/delay.h>
#include <linux/minmax.h>
#include <linux/version.h>

#if LINUX_VERSION_CODE >= KERNEL_VERSION(6, 4, 0)
#define BT_CLASS_CREATE(name)	class_create(name)
#else
#define BT_CLASS_CREATE(name)	class_create(THIS_MODULE, name)
#endif

#define DEV_MEM_SIZE 512

static char dev_buf[DEV_MEM_SIZE];
static dev_t devnum;
static struct cdev bt_cdev;
static struct class *bt_class;
static struct device *bt_device;

//<< TODO 1: khai báo một mutex tĩnh tên bt_lock
static DEFINE_MUTEX(bt_lock);
//>>

static ssize_t bt05_read(struct file *filp, char __user *buf, size_t count, loff_t *f_pos)
{
	ssize_t ret;

	//<< TODO 2: khóa bt_lock bằng mutex_lock_interruptible, bị ngắt → -ERESTARTSYS
	if (mutex_lock_interruptible(&bt_lock))
		return -ERESTARTSYS;
	//>>

	if (*f_pos >= DEV_MEM_SIZE) {
		ret = 0;
		goto out;
	}
	if (count > DEV_MEM_SIZE - *f_pos)
		count = DEV_MEM_SIZE - *f_pos;
	if (copy_to_user(buf, dev_buf + *f_pos, count)) {
		ret = -EFAULT;
		goto out;
	}
	*f_pos += count;
	ret = count;
out:
	//<< TODO 3: mở khóa (mọi đường ra đều đi qua đây)
	mutex_unlock(&bt_lock);
	//>>
	return ret;
}

static ssize_t bt05_write(struct file *filp, const char __user *buf, size_t count, loff_t *f_pos)
{
	size_t done = 0, n;
	ssize_t ret;

	//<< TODO 4: khóa bt_lock giống read
	if (mutex_lock_interruptible(&bt_lock))
		return -ERESTARTSYS;
	//>>

	if (*f_pos >= DEV_MEM_SIZE) {
		ret = -ENOMEM;
		goto out;
	}
	if (count > DEV_MEM_SIZE - *f_pos)
		count = DEV_MEM_SIZE - *f_pos;

	/* chép từng khúc 16 byte, nghỉ 0.5–1 ms giữa các khúc */
	while (done < count) {
		n = min_t(size_t, 16, count - done);
		if (copy_from_user(dev_buf + *f_pos + done, buf + done, n)) {
			ret = -EFAULT;
			goto out;
		}
		done += n;
		usleep_range(500, 1000);
	}
	*f_pos += done;
	ret = done;
out:
	//<< TODO 5: mở khóa
	mutex_unlock(&bt_lock);
	//>>
	return ret;
}

static const struct file_operations bt05_fops = {
	.owner = THIS_MODULE,
	.read  = bt05_read,
	.write = bt05_write,
};

static int __init bt05_init(void)
{
	int ret;

	ret = alloc_chrdev_region(&devnum, 0, 1, "bt05");
	if (ret < 0)
		return ret;
	cdev_init(&bt_cdev, &bt05_fops);
	ret = cdev_add(&bt_cdev, devnum, 1);
	if (ret < 0)
		goto unreg_chrdev;
	bt_class = BT_CLASS_CREATE("bt05_class");
	if (IS_ERR(bt_class)) {
		ret = PTR_ERR(bt_class);
		goto del_cdev;
	}
	bt_device = device_create(bt_class, NULL, devnum, NULL, "bt05");
	if (IS_ERR(bt_device)) {
		ret = PTR_ERR(bt_device);
		goto destroy_class;
	}
	pr_info("bt05: loaded\n");
	return 0;

destroy_class:
	class_destroy(bt_class);
del_cdev:
	cdev_del(&bt_cdev);
unreg_chrdev:
	unregister_chrdev_region(devnum, 1);
	return ret;
}

static void __exit bt05_exit(void)
{
	device_destroy(bt_class, devnum);
	class_destroy(bt_class);
	cdev_del(&bt_cdev);
	unregister_chrdev_region(devnum, 1);
	pr_info("bt05: unloaded\n");
}

module_init(bt05_init);
module_exit(bt05_exit);
MODULE_LICENSE("GPL");
MODULE_DESCRIPTION("Bai tap 5: mutex");
