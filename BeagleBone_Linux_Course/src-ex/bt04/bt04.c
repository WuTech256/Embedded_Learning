// SPDX-License-Identifier: GPL-2.0
/*
 * Bài tập 4: thêm ioctl cho pseudo char driver.
 * Mã lệnh nằm trong bt04.h, dùng chung với chương trình bt04_app.c.
 */
#include <linux/module.h>
#include <linux/fs.h>
#include <linux/cdev.h>
#include <linux/device.h>
#include <linux/uaccess.h>
#include <linux/string.h>
#include <linux/version.h>
#include "bt04.h"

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

static ssize_t bt04_read(struct file *filp, char __user *buf, size_t count, loff_t *f_pos)
{
	if (*f_pos >= DEV_MEM_SIZE)
		return 0;
	if (count > DEV_MEM_SIZE - *f_pos)
		count = DEV_MEM_SIZE - *f_pos;
	if (copy_to_user(buf, dev_buf + *f_pos, count))
		return -EFAULT;
	*f_pos += count;
	return count;
}

static ssize_t bt04_write(struct file *filp, const char __user *buf, size_t count, loff_t *f_pos)
{
	if (*f_pos >= DEV_MEM_SIZE)
		return -ENOMEM;
	if (count > DEV_MEM_SIZE - *f_pos)
		count = DEV_MEM_SIZE - *f_pos;
	if (copy_from_user(dev_buf + *f_pos, buf, count))
		return -EFAULT;
	*f_pos += count;
	return count;
}

static loff_t bt04_lseek(struct file *filp, loff_t off, int whence)
{
	loff_t newpos;

	switch (whence) {
	case SEEK_SET: newpos = off; break;
	case SEEK_CUR: newpos = filp->f_pos + off; break;
	case SEEK_END: newpos = DEV_MEM_SIZE + off; break;
	default: return -EINVAL;
	}
	if (newpos < 0 || newpos > DEV_MEM_SIZE)
		return -EINVAL;
	filp->f_pos = newpos;
	return newpos;
}

static long bt04_ioctl(struct file *filp, unsigned int cmd, unsigned long arg)
{
	int val;

	//<< TODO 1: switch theo cmd: CLEAR → memset 0; GET_SIZE → put_user; FILL → get_user, kiểm tra 0..255, memset; lệnh lạ → -ENOTTY
	switch (cmd) {
	case BT04_CLEAR:
		memset(dev_buf, 0, DEV_MEM_SIZE);
		return 0;
	case BT04_GET_SIZE:
		return put_user(DEV_MEM_SIZE, (int __user *)arg);
	case BT04_FILL:
		if (get_user(val, (int __user *)arg))
			return -EFAULT;
		if (val < 0 || val > 255)
			return -EINVAL;
		memset(dev_buf, val, DEV_MEM_SIZE);
		return 0;
	default:
		return -ENOTTY;
	}
	//>> return -ENOTTY;
}

static const struct file_operations bt04_fops = {
	.owner          = THIS_MODULE,
	.read           = bt04_read,
	.write          = bt04_write,
	.llseek         = bt04_lseek,
	//<< TODO 2: gắn hàm ioctl vào file_operations
	.unlocked_ioctl = bt04_ioctl,
	//>>
};

static int __init bt04_init(void)
{
	int ret;

	ret = alloc_chrdev_region(&devnum, 0, 1, "bt04");
	if (ret < 0)
		return ret;
	cdev_init(&bt_cdev, &bt04_fops);
	ret = cdev_add(&bt_cdev, devnum, 1);
	if (ret < 0)
		goto unreg_chrdev;
	bt_class = BT_CLASS_CREATE("bt04_class");
	if (IS_ERR(bt_class)) {
		ret = PTR_ERR(bt_class);
		goto del_cdev;
	}
	bt_device = device_create(bt_class, NULL, devnum, NULL, "bt04");
	if (IS_ERR(bt_device)) {
		ret = PTR_ERR(bt_device);
		goto destroy_class;
	}
	pr_info("bt04: loaded\n");
	return 0;

destroy_class:
	class_destroy(bt_class);
del_cdev:
	cdev_del(&bt_cdev);
unreg_chrdev:
	unregister_chrdev_region(devnum, 1);
	return ret;
}

static void __exit bt04_exit(void)
{
	device_destroy(bt_class, devnum);
	class_destroy(bt_class);
	cdev_del(&bt_cdev);
	unregister_chrdev_region(devnum, 1);
	pr_info("bt04: unloaded\n");
}

module_init(bt04_init);
module_exit(bt04_exit);
MODULE_LICENSE("GPL");
MODULE_DESCRIPTION("Bai tap 4: ioctl");
