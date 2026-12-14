// SPDX-License-Identifier: GPL-2.0
/*
 * Bài tập 9: thuộc tính sysfs cho platform device.
 *   /sys/bus/platform/devices/bt09/max_size  đọc/ghi (1..4096)
 *   /sys/bus/platform/devices/bt09/serial    chỉ đọc
 * Module tự đăng ký cả platform device lẫn driver để chạy được ngay trên PC.
 */
#include <linux/module.h>
#include <linux/platform_device.h>
#include <linux/device.h>
#include <linux/sysfs.h>
#include <linux/slab.h>
#include <linux/mutex.h>
#include <linux/kernel.h>

struct bt09_priv {
	struct mutex lock;
	unsigned int max_size;
	char *buf;
	const char *serial;
};

static ssize_t max_size_show(struct device *dev, struct device_attribute *attr, char *buf)
{
	struct bt09_priv *p = dev_get_drvdata(dev);

	//<< TODO 1: in p->max_size ra buf bằng sysfs_emit (kèm "\n")
	return sysfs_emit(buf, "%u\n", p->max_size);
	//>> return -ENOSYS;
}

static ssize_t max_size_store(struct device *dev, struct device_attribute *attr,
			      const char *buf, size_t count)
{
	struct bt09_priv *p = dev_get_drvdata(dev);
	unsigned int val;
	char *nb;
	int ret;

	//<< TODO 2: kstrtouint; ngoài 1..4096 → -EINVAL; trong mutex: devm_krealloc buf (lỗi → -ENOMEM, giữ buf cũ), cập nhật max_size; trả count
	ret = kstrtouint(buf, 0, &val);
	if (ret)
		return ret;
	if (val < 1 || val > 4096)
		return -EINVAL;

	mutex_lock(&p->lock);
	nb = devm_krealloc(dev, p->buf, val, GFP_KERNEL);
	if (!nb) {
		mutex_unlock(&p->lock);
		return -ENOMEM;
	}
	p->buf = nb;
	p->max_size = val;
	mutex_unlock(&p->lock);
	return count;
	//>> return -ENOSYS;
}

static ssize_t serial_show(struct device *dev, struct device_attribute *attr, char *buf)
{
	struct bt09_priv *p = dev_get_drvdata(dev);

	//<< TODO 3: in p->serial bằng sysfs_emit
	return sysfs_emit(buf, "%s\n", p->serial);
	//>> return -ENOSYS;
}

//<< TODO 4: khai báo thuộc tính max_size (đọc/ghi), serial (chỉ đọc), mảng bt09_attrs và nhóm bt09_groups
static DEVICE_ATTR_RW(max_size);
static DEVICE_ATTR_RO(serial);

static struct attribute *bt09_attrs[] = {
	&dev_attr_max_size.attr,
	&dev_attr_serial.attr,
	NULL
};
ATTRIBUTE_GROUPS(bt09);
//>> static const struct attribute_group *bt09_groups[] = { NULL };

static int bt09_probe(struct platform_device *pdev)
{
	struct device *dev = &pdev->dev;
	struct bt09_priv *p;

	p = devm_kzalloc(dev, sizeof(*p), GFP_KERNEL);
	if (!p)
		return -ENOMEM;
	mutex_init(&p->lock);
	p->max_size = 512;
	p->serial = "BT09XYZ";
	p->buf = devm_kzalloc(dev, p->max_size, GFP_KERNEL);
	if (!p->buf)
		return -ENOMEM;
	platform_set_drvdata(pdev, p);
	dev_info(dev, "probe: max_size=%u\n", p->max_size);
	return 0;
}

static struct platform_driver bt09_driver = {
	.probe  = bt09_probe,
	.driver = {
		.name       = "bt09",
		.dev_groups = bt09_groups,	/* driver core tự tạo/xóa file sysfs */
	},
};

static struct platform_device *bt09_pdev;

static int __init bt09_init(void)
{
	int ret;

	ret = platform_driver_register(&bt09_driver);
	if (ret)
		return ret;
	bt09_pdev = platform_device_register_simple("bt09", -1, NULL, 0);
	if (IS_ERR(bt09_pdev)) {
		platform_driver_unregister(&bt09_driver);
		return PTR_ERR(bt09_pdev);
	}
	return 0;
}

static void __exit bt09_exit(void)
{
	platform_device_unregister(bt09_pdev);
	platform_driver_unregister(&bt09_driver);
}

module_init(bt09_init);
module_exit(bt09_exit);
MODULE_LICENSE("GPL");
MODULE_DESCRIPTION("Bai tap 9: sysfs attributes");
