// SPDX-License-Identifier: GPL-2.0
/*
 * Bài tập 8: đọc thuộc tính của thiết bị (org,size, org,device-serial-num, org,perm).
 * Dùng API device_property_*: cùng một code đọc được thuộc tính từ device tree (BBB)
 * lẫn từ software node (bt08_setup trên PC).
 */
#include <linux/module.h>
#include <linux/platform_device.h>
#include <linux/property.h>
#include <linux/mod_devicetable.h>
#include <linux/slab.h>

#define BT08_DEFAULT_SIZE 256

struct bt08_cfg {
	u32 size;
	const char *serial;
	u32 perm;
};

static int bt08_parse(struct device *dev, struct bt08_cfg *cfg)
{
	int ret;

	//<< TODO 1: đọc chuỗi "org,device-serial-num" (device_property_read_string); thiếu → dev_err và trả lỗi
	ret = device_property_read_string(dev, "org,device-serial-num", &cfg->serial);
	if (ret) {
		dev_err(dev, "missing org,device-serial-num\n");
		return ret;
	}
	//>>

	//<< TODO 2: đọc "org,size" (device_property_read_u32); thiếu → dev_warn và dùng BT08_DEFAULT_SIZE
	if (device_property_read_u32(dev, "org,size", &cfg->size)) {
		dev_warn(dev, "missing org,size, using %d\n", BT08_DEFAULT_SIZE);
		cfg->size = BT08_DEFAULT_SIZE;
	}
	//>>

	//<< TODO 3: đọc "org,perm"; thiếu → lỗi; khác 0x01, 0x10, 0x11 → dev_err và -EINVAL
	ret = device_property_read_u32(dev, "org,perm", &cfg->perm);
	if (ret) {
		dev_err(dev, "missing org,perm\n");
		return ret;
	}
	if (cfg->perm != 0x01 && cfg->perm != 0x10 && cfg->perm != 0x11) {
		dev_err(dev, "invalid org,perm 0x%02x\n", cfg->perm);
		return -EINVAL;
	}
	//>>
	return 0;
}

static int bt08_probe(struct platform_device *pdev)
{
	struct device *dev = &pdev->dev;
	struct bt08_cfg *cfg;
	int ret;

	cfg = devm_kzalloc(dev, sizeof(*cfg), GFP_KERNEL);
	if (!cfg)
		return -ENOMEM;

	ret = bt08_parse(dev, cfg);
	if (ret)
		return ret;

	platform_set_drvdata(pdev, cfg);
	dev_info(dev, "probe: serial=%s size=%u perm=0x%02x\n", cfg->serial, cfg->size, cfg->perm);
	return 0;
}

/* Ghép bằng device tree trên BBB ... */
static const struct of_device_id bt08_of_ids[] = {
	{ .compatible = "org,bt08" },
	{ }
};
MODULE_DEVICE_TABLE(of, bt08_of_ids);

/* ... và bằng tên khi chạy với bt08_setup trên PC */
static const struct platform_device_id bt08_ids[] = {
	{ .name = "bt08-dev" },
	{ }
};
MODULE_DEVICE_TABLE(platform, bt08_ids);

static struct platform_driver bt08_driver = {
	.probe    = bt08_probe,
	.id_table = bt08_ids,
	.driver   = {
		.name           = "bt08",
		.of_match_table = bt08_of_ids,
	},
};
module_platform_driver(bt08_driver);

MODULE_LICENSE("GPL");
MODULE_DESCRIPTION("Bai tap 8: device properties");
