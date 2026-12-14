// SPDX-License-Identifier: GPL-2.0
/*
 * Bài tập 6: một driver quản lý 3 thiết bị với quyền khác nhau.
 *   /dev/bt06-0  chỉ đọc
 *   /dev/bt06-1  chỉ ghi
 *   /dev/bt06-2  đọc và ghi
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

#define NDEV		3
#define DEV_MEM_SIZE	256
#define PERM_RD		0x01
#define PERM_WR		0x10

struct bt_dev {
	char buf[DEV_MEM_SIZE];
	int perm;
	struct cdev cdev;
};

static struct bt_dev devs[NDEV] = {
	[0] = { .perm = PERM_RD },
	[1] = { .perm = PERM_WR },
	[2] = { .perm = PERM_RD | PERM_WR },
};

static dev_t base;
static struct class *bt_class;

static int bt06_open(struct inode *inode, struct file *filp)
{
	struct bt_dev *dev = NULL;

	//<< TODO 1: tìm struct bt_dev chứa inode->i_cdev bằng container_of
	dev = container_of(inode->i_cdev, struct bt_dev, cdev);
	//>>

	//<< TODO 2: mở để đọc (FMODE_READ) mà thiếu PERM_RD, hoặc để ghi (FMODE_WRITE) mà thiếu PERM_WR → -EPERM
	if ((filp->f_mode & FMODE_READ) && !(dev->perm & PERM_RD))
		return -EPERM;
	if ((filp->f_mode & FMODE_WRITE) && !(dev->perm & PERM_WR))
		return -EPERM;
	//>>

	//<< TODO 3: lưu dev vào filp->private_data cho read/write dùng
	filp->private_data = dev;
	//>>
	pr_info("bt06: open minor %d ok\n", MINOR(inode->i_rdev));
	return 0;
}

static ssize_t bt06_read(struct file *filp, char __user *buf, size_t count, loff_t *f_pos)
{
	struct bt_dev *dev = filp->private_data;

	if (!dev)
		return -ENODEV;
	if (*f_pos >= DEV_MEM_SIZE)
		return 0;
	if (count > DEV_MEM_SIZE - *f_pos)
		count = DEV_MEM_SIZE - *f_pos;
	if (copy_to_user(buf, dev->buf + *f_pos, count))
		return -EFAULT;
	*f_pos += count;
	return count;
}

static ssize_t bt06_write(struct file *filp, const char __user *buf, size_t count, loff_t *f_pos)
{
	struct bt_dev *dev = filp->private_data;

	if (!dev)
		return -ENODEV;
	if (*f_pos >= DEV_MEM_SIZE)
		return -ENOMEM;
	if (count > DEV_MEM_SIZE - *f_pos)
		count = DEV_MEM_SIZE - *f_pos;
	if (copy_from_user(dev->buf + *f_pos, buf, count))
		return -EFAULT;
	*f_pos += count;
	return count;
}

static const struct file_operations bt06_fops = {
	.owner = THIS_MODULE,
	.open  = bt06_open,
	.read  = bt06_read,
	.write = bt06_write,
};

static int __init bt06_init(void)
{
	struct device *d;
	int ret, i;

	ret = alloc_chrdev_region(&base, 0, NDEV, "bt06");
	if (ret < 0)
		return ret;

	bt_class = BT_CLASS_CREATE("bt06_class");
	if (IS_ERR(bt_class)) {
		ret = PTR_ERR(bt_class);
		goto unreg_chrdev;
	}

	for (i = 0; i < NDEV; i++) {
		cdev_init(&devs[i].cdev, &bt06_fops);
		devs[i].cdev.owner = THIS_MODULE;
		ret = cdev_add(&devs[i].cdev, base + i, 1);
		if (ret < 0)
			goto undo;
		d = device_create(bt_class, NULL, base + i, NULL, "bt06-%d", i);
		if (IS_ERR(d)) {
			ret = PTR_ERR(d);
			cdev_del(&devs[i].cdev);
			goto undo;
		}
	}
	pr_info("bt06: %d devices created\n", NDEV);
	return 0;

undo:
	while (--i >= 0) {
		device_destroy(bt_class, base + i);
		cdev_del(&devs[i].cdev);
	}
	class_destroy(bt_class);
unreg_chrdev:
	unregister_chrdev_region(base, NDEV);
	return ret;
}

static void __exit bt06_exit(void)
{
	int i;

	for (i = 0; i < NDEV; i++) {
		device_destroy(bt_class, base + i);
		cdev_del(&devs[i].cdev);
	}
	class_destroy(bt_class);
	unregister_chrdev_region(base, NDEV);
	pr_info("bt06: unloaded\n");
}

module_init(bt06_init);
module_exit(bt06_exit);
MODULE_LICENSE("GPL");
MODULE_DESCRIPTION("Bai tap 6: multiple devices, container_of, permissions");
