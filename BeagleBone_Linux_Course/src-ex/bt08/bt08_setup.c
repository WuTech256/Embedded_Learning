// SPDX-License-Identifier: GPL-2.0
/*
 * Tạo 3 platform device "bt08-dev" kèm thuộc tính (property) giống trong device tree,
 * để chạy bài tập 8 trên PC không có device tree. File này cho sẵn, không cần sửa.
 * Trên BBB có thể thay module này bằng overlay (xem đề bài).
 */
#include <linux/module.h>
#include <linux/platform_device.h>
#include <linux/property.h>

static const struct property_entry dev0_props[] = {
	PROPERTY_ENTRY_U32("org,size", 512),
	PROPERTY_ENTRY_STRING("org,device-serial-num", "BT08AAA"),
	PROPERTY_ENTRY_U32("org,perm", 0x11),
	{ }
};

static const struct property_entry dev1_props[] = {	/* thiếu org,size */
	PROPERTY_ENTRY_STRING("org,device-serial-num", "BT08BBB"),
	PROPERTY_ENTRY_U32("org,perm", 0x01),
	{ }
};

static const struct property_entry dev2_props[] = {	/* thiếu số serial */
	PROPERTY_ENTRY_U32("org,size", 128),
	PROPERTY_ENTRY_U32("org,perm", 0x10),
	{ }
};

static const struct property_entry *props[] = { dev0_props, dev1_props, dev2_props };
static struct platform_device *pdevs[ARRAY_SIZE(props)];

static int __init bt08_setup_init(void)
{
	int i, ret;

	for (i = 0; i < ARRAY_SIZE(props); i++) {
		struct platform_device_info info = {
			.name       = "bt08-dev",
			.id         = i,
			.properties = props[i],
		};

		pdevs[i] = platform_device_register_full(&info);
		if (IS_ERR(pdevs[i])) {
			ret = PTR_ERR(pdevs[i]);
			while (--i >= 0)
				platform_device_unregister(pdevs[i]);
			return ret;
		}
	}
	pr_info("bt08_setup: %zu devices registered\n", ARRAY_SIZE(props));
	return 0;
}

static void __exit bt08_setup_exit(void)
{
	int i;

	for (i = ARRAY_SIZE(props) - 1; i >= 0; i--)
		platform_device_unregister(pdevs[i]);
}

module_init(bt08_setup_init);
module_exit(bt08_setup_exit);
MODULE_LICENSE("GPL");
MODULE_DESCRIPTION("Bai tap 8: platform devices with properties");
