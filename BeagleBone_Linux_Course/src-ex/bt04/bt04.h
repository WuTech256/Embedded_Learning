/* Mã lệnh ioctl dùng chung cho driver bt04 và chương trình bt04_app */
#ifndef BT04_H
#define BT04_H

#ifdef __KERNEL__
#include <linux/ioctl.h>
#else
#include <sys/ioctl.h>
#endif

#define BT04_MAGIC	'B'
#define BT04_CLEAR	_IO(BT04_MAGIC, 0)		/* xóa bộ nhớ thiết bị về 0 */
#define BT04_GET_SIZE	_IOR(BT04_MAGIC, 1, int)	/* đọc kích thước bộ nhớ */
#define BT04_FILL	_IOW(BT04_MAGIC, 2, int)	/* tô cả bộ nhớ bằng một byte */

#endif
