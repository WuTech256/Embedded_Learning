// SPDX-License-Identifier: GPL-2.0
/*
 * Đăng ký 2 platform device "bt07-dev" kèm platform data (giống pcd_device_setup.c).
 * File này cho sẵn, không cần sửa.
 */
#include <linux/module.h>
#include <linux/platform_device.h>
#include "bt07.h"

static struct bt07_pdata pdata[] = {
	{ .size = 512,  .serial = "BT07AAA" },
	{ .size = 1024, .serial = "BT07BBB" },
};

static void bt07_release(struct device *dev)
{
	pr_info("bt07_setup: %s released\n", dev_name(dev));
}

static struct platform_device bt07_devs[] = {
	{ .name = "bt07-dev", .id = 0, .dev = { .platform_data = &pdata[0], .release = bt07_release } },
	{ .name = "bt07-dev", .id = 1, .dev = { .platform_data = &pdata[1], .release = bt07_release } },
};

static int __init bt07_setup_init(void)
{
	int i, ret;

	for (i = 0; i < ARRAY_SIZE(bt07_devs); i++) {
		ret = platform_device_register(&bt07_devs[i]);
		if (ret) {
			while (--i >= 0)
				platform_device_unregister(&bt07_devs[i]);
			return ret;
		}
	}
	pr_info("bt07_setup: %zu devices registered\n", ARRAY_SIZE(bt07_devs));
	return 0;
}

static void __exit bt07_setup_exit(void)
{
	int i;

	for (i = ARRAY_SIZE(bt07_devs) - 1; i >= 0; i--)
		platform_device_unregister(&bt07_devs[i]);
}

module_init(bt07_setup_init);
module_exit(bt07_setup_exit);
MODULE_LICENSE("GPL");
MODULE_DESCRIPTION("Bai tap 7: platform devices");
