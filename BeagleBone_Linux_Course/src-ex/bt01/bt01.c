// SPDX-License-Identifier: GPL-2.0
/*
 * Bài tập 1: module có tham số.
 * Nạp:  sudo insmod bt01.ko name=Linux times=3
 */
#include <linux/module.h>
#include <linux/moduleparam.h>

static char *name = "BeagleBone";
static int times = 1;

//<< TODO 1: khai báo name (charp) và times (int) là tham số module, quyền 0644, kèm MODULE_PARM_DESC
module_param(name, charp, 0644);
MODULE_PARM_DESC(name, "Ten de chao");
module_param(times, int, 0644);
MODULE_PARM_DESC(times, "So lan chao (1..10)");
//>>

static int __init bt01_init(void)
{
	int i;

	//<< TODO 2: times phải trong 1..10, sai thì pr_err và trả về -EINVAL
	if (times < 1 || times > 10) {
		pr_err("bt01: times=%d is out of range 1..10\n", times);
		return -EINVAL;
	}
	//>>

	//<< TODO 3: in "bt01: Hello <name> (<i>/<times>)" đúng times lần
	for (i = 1; i <= times; i++)
		pr_info("bt01: Hello %s (%d/%d)\n", name, i, times);
	//>>
	return 0;
}

static void __exit bt01_exit(void)
{
	pr_info("bt01: Good bye %s\n", name);
}

module_init(bt01_init);
module_exit(bt01_exit);
MODULE_LICENSE("GPL");
MODULE_DESCRIPTION("Bai tap 1: module parameters");
