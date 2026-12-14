/* Dữ liệu cấu hình (platform data) dùng chung cho bt07_setup và bt07_drv */
#ifndef BT07_H
#define BT07_H

struct bt07_pdata {
	int size;		/* kích thước bộ nhớ của thiết bị */
	const char *serial;	/* số serial */
};

#endif
