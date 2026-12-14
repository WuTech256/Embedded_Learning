// SPDX-License-Identifier: GPL-2.0
/*
 * Bài tập 10: driver LED nhấp nháy bằng gpiod + delayed work.
 * Device tree (overlay bt10-led.dts) khai báo node compatible "org,bt10-led"
 * với thuộc tính led-gpios. Điều khiển qua /sys/bus/platform/devices/bt10_led/period_ms
 * (0 = tắt, >= 50 = chu kỳ nhấp nháy tính bằng ms).
 */
#include <linux/module.h>
#include <linux/platform_device.h>
#include <linux/mod_devicetable.h>
#include <linux/gpio/consumer.h>
#include <linux/workqueue.h>
#include <linux/jiffies.h>
#include <linux/device.h>
#include <linux/slab.h>
#include <linux/kernel.h>

struct bt10_priv {
	struct gpio_desc *led;
	struct delayed_work work;
	unsigned int period_ms;		/* 0 = không nhấp nháy */
	bool on;
};

static void bt10_blink(struct work_struct *w)
{
	struct bt10_priv *p = container_of(to_delayed_work(w), struct bt10_priv, work);

	//<< TODO 2: đảo p->on, ghi ra LED bằng gpiod_set_value; nếu period_ms > 0 thì hẹn chạy lại sau period_ms
	p->on = !p->on;
	gpiod_set_value(p->led, p->on);
	if (p->period_ms)
		schedule_delayed_work(&p->work, msecs_to_jiffies(p->period_ms));
	//>>
}

static ssize_t period_ms_show(struct device *dev, struct device_attribute *attr, char *buf)
{
	struct bt10_priv *p = dev_get_drvdata(dev);

	return sysfs_emit(buf, "%u\n", p->period_ms);
}

static ssize_t period_ms_store(struct device *dev, struct device_attribute *attr,
			       const char *buf, size_t count)
{
	struct bt10_priv *p = dev_get_drvdata(dev);
	unsigned int val;
	int ret;

	ret = kstrtouint(buf, 0, &val);
	if (ret)
		return ret;
	if (val && val < 50)
		return -EINVAL;

	//<< TODO 3: cancel_delayed_work_sync; lưu period_ms; > 0 → schedule_delayed_work ngay; = 0 → tắt LED
	cancel_delayed_work_sync(&p->work);
	p->period_ms = val;
	if (val) {
		schedule_delayed_work(&p->work, 0);
	} else {
		p->on = false;
		gpiod_set_value(p->led, 0);
	}
	//>>
	return count;
}
static DEVICE_ATTR_RW(period_ms);

static struct attribute *bt10_attrs[] = {
	&dev_attr_period_ms.attr,
	NULL
};
ATTRIBUTE_GROUPS(bt10);

/* chạy tự động khi driver gỡ khỏi thiết bị (đăng ký bằng devm_add_action_or_reset) */
static void bt10_stop(void *data)
{
	struct bt10_priv *p = data;

	cancel_delayed_work_sync(&p->work);
	gpiod_set_value(p->led, 0);
}

static int bt10_probe(struct platform_device *pdev)
{
	struct device *dev = &pdev->dev;
	struct bt10_priv *p;
	int ret;

	p = devm_kzalloc(dev, sizeof(*p), GFP_KERNEL);
	if (!p)
		return -ENOMEM;

	//<< TODO 1: lấy GPIO "led" (thuộc tính led-gpios) bằng devm_gpiod_get, đầu ra mức thấp; lỗi → return dev_err_probe(...)
	p->led = devm_gpiod_get(dev, "led", GPIOD_OUT_LOW);
	if (IS_ERR(p->led))
		return dev_err_probe(dev, PTR_ERR(p->led), "cannot get led gpio\n");
	//>>

	INIT_DELAYED_WORK(&p->work, bt10_blink);
	platform_set_drvdata(pdev, p);

	ret = devm_add_action_or_reset(dev, bt10_stop, p);
	if (ret)
		return ret;

	dev_info(dev, "ready: echo 500 > period_ms\n");
	return 0;
}

static const struct of_device_id bt10_of_ids[] = {
	{ .compatible = "org,bt10-led" },
	{ }
};
MODULE_DEVICE_TABLE(of, bt10_of_ids);

static struct platform_driver bt10_driver = {
	.probe  = bt10_probe,
	.driver = {
		.name           = "bt10",
		.of_match_table = bt10_of_ids,
		.dev_groups     = bt10_groups,
	},
};
module_platform_driver(bt10_driver);

MODULE_LICENSE("GPL");
MODULE_DESCRIPTION("Bai tap 10: GPIO LED blink");
