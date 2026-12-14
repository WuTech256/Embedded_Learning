// SPDX-License-Identifier: GPL-2.0
/*
 * Bài tập 3: hoàn thiện pseudo char driver: viết write() và lseek().
 * Bộ nhớ của thiết bị là một mảng 512 byte trong RAM (giống pcd.c của khóa học).
 */
#include <linux/module.h>
#include <linux/fs.h>
#include <linux/cdev.h>
#include <linux/device.h>
#include <linux/uaccess.h>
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

static ssize_t bt03_read(struct file *filp, char __user *buf, size_t count, loff_t *f_pos)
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

static ssize_t bt03_write(struct file *filp, const char __user *buf, size_t count, loff_t *f_pos)
{
	//<< TODO 1: hết chỗ → -ENOMEM; cắt count; copy_from_user (lỗi → -EFAULT); cập nhật *f_pos; trả count
	if (*f_pos >= DEV_MEM_SIZE)
		return -ENOMEM;
	if (count > DEV_MEM_SIZE - *f_pos)
		count = DEV_MEM_SIZE - *f_pos;
	if (copy_from_user(dev_buf + *f_pos, buf, count))
		return -EFAULT;
	*f_pos += count;
	return count;
	//>> return -ENOSYS;
}

static loff_t bt03_lseek(struct file *filp, loff_t off, int whence)
{
	loff_t newpos;

	//<< TODO 2: tính newpos theo SEEK_SET/SEEK_CUR/SEEK_END; ngoài 0..DEV_MEM_SIZE → -EINVAL; lưu vào filp->f_pos
	switch (whence) {
	case SEEK_SET:
		newpos = off;
		break;
	case SEEK_CUR:
		newpos = filp->f_pos + off;
		break;
	case SEEK_END:
		newpos = DEV_MEM_SIZE + off;
		break;
	default:
		return -EINVAL;
	}
	if (newpos < 0 || newpos > DEV_MEM_SIZE)
		return -EINVAL;
	filp->f_pos = newpos;
	return newpos;
	//>> return -EINVAL;
}

static const struct file_operations bt03_fops = {
	.owner  = THIS_MODULE,
	.read   = bt03_read,
	.write  = bt03_write,
	.llseek = bt03_lseek,
};

static int __init bt03_init(void)
{
	int ret;

	ret = alloc_chrdev_region(&devnum, 0, 1, "bt03");
	if (ret < 0)
		return ret;
	cdev_init(&bt_cdev, &bt03_fops);
	ret = cdev_add(&bt_cdev, devnum, 1);
	if (ret < 0)
		goto unreg_chrdev;
	bt_class = BT_CLASS_CREATE("bt03_class");
	if (IS_ERR(bt_class)) {
		ret = PTR_ERR(bt_class);
		goto del_cdev;
	}
	bt_device = device_create(bt_class, NULL, devnum, NULL, "bt03");
	if (IS_ERR(bt_device)) {
		ret = PTR_ERR(bt_device);
		goto destroy_class;
	}
	pr_info("bt03: loaded (%d bytes)\n", DEV_MEM_SIZE);
	return 0;

destroy_class:
	class_destroy(bt_class);
del_cdev:
	cdev_del(&bt_cdev);
unreg_chrdev:
	unregister_chrdev_region(devnum, 1);
	return ret;
}

static void __exit bt03_exit(void)
{
	device_destroy(bt_class, devnum);
	class_destroy(bt_class);
	cdev_del(&bt_cdev);
	unregister_chrdev_region(devnum, 1);
	pr_info("bt03: unloaded\n");
}

module_init(bt03_init);
module_exit(bt03_exit);
MODULE_LICENSE("GPL");
MODULE_DESCRIPTION("Bai tap 3: write and lseek");
