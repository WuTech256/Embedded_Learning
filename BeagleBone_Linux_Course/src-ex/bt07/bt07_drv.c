// SPDX-License-Identifier: GPL-2.0
/*
 * Bài tập 7: platform driver cho thiết bị "bt07-dev".
 * Viết probe() và remove(). Dữ liệu cấu hình lấy từ platform data (bt07.h).
 */
#include <linux/module.h>
#include <linux/platform_device.h>
#include <linux/mod_devicetable.h>
#include <linux/slab.h>
#include <linux/version.h>
#include "bt07.h"

/* kernel 6.11 đổi kiểu trả về của platform_driver.remove thành void */
#if LINUX_VERSION_CODE >= KERNEL_VERSION(6, 11, 0)
#define BT_REMOVE_T		void
#define BT_REMOVE_RETURN	return
#else
#define BT_REMOVE_T		int
#define BT_REMOVE_RETURN	return 0
#endif

struct bt07_priv {
	int size;
	const char *serial;
	char *buf;
};

static int bt07_probe(struct platform_device *pdev)
{
	struct device *dev = &pdev->dev;
	struct bt07_pdata *pdata;
	struct bt07_priv *priv;

	//<< TODO 1: lấy platform data bằng dev_get_platdata; không có → dev_err và trả -EINVAL
	pdata = dev_get_platdata(dev);
	if (!pdata) {
		dev_err(dev, "no platform data\n");
		return -EINVAL;
	}
	//>> return -ENODEV;

	//<< TODO 2: devm_kzalloc cho priv và cho buf (pdata->size byte); thiếu bộ nhớ → -ENOMEM; chép size, serial
	priv = devm_kzalloc(dev, sizeof(*priv), GFP_KERNEL);
	if (!priv)
		return -ENOMEM;
	priv->buf = devm_kzalloc(dev, pdata->size, GFP_KERNEL);
	if (!priv->buf)
		return -ENOMEM;
	priv->size = pdata->size;
	priv->serial = pdata->serial;
	//>>

	//<< TODO 3: lưu priv vào thiết bị bằng platform_set_drvdata
	platform_set_drvdata(pdev, priv);
	//>>
	dev_info(dev, "probe: size=%d serial=%s\n", priv->size, priv->serial);
	return 0;
}

static BT_REMOVE_T bt07_remove(struct platform_device *pdev)
{
	//<< TODO 4: lấy priv bằng platform_get_drvdata rồi dev_info "remove: serial=..." (không cần kfree vì đã dùng devm)
	struct bt07_priv *priv = platform_get_drvdata(pdev);

	dev_info(&pdev->dev, "remove: serial=%s\n", priv->serial);
	//>>
	BT_REMOVE_RETURN;
}

static const struct platform_device_id bt07_ids[] = {
	{ .name = "bt07-dev" },
	{ }
};
MODULE_DEVICE_TABLE(platform, bt07_ids);

static struct platform_driver bt07_driver = {
	.probe    = bt07_probe,
	.remove   = bt07_remove,
	.id_table = bt07_ids,
	.driver   = {
		.name = "bt07",
	},
};
module_platform_driver(bt07_driver);

MODULE_LICENSE("GPL");
MODULE_DESCRIPTION("Bai tap 7: platform driver probe/remove");
