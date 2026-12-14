/* Chương trình user space thử ioctl của bt04. Build: gcc bt04_app.c -o bt04_app */
#include <stdio.h>
#include <fcntl.h>
#include <unistd.h>
#include <sys/ioctl.h>
#include "bt04.h"

int main(void)
{
	int fd, size = 0, fill = 'A';
	char buf[9] = { 0 };

	fd = open("/dev/bt04", O_RDWR);
	if (fd < 0) {
		perror("open /dev/bt04");
		return 1;
	}

	if (ioctl(fd, BT04_GET_SIZE, &size) < 0) {
		perror("BT04_GET_SIZE");
		return 1;
	}
	printf("size        = %d\n", size);

	if (ioctl(fd, BT04_FILL, &fill) < 0) {
		perror("BT04_FILL");
		return 1;
	}
	lseek(fd, 0, SEEK_SET);
	if (read(fd, buf, 8) < 0)
		perror("read");
	printf("after FILL  = \"%s\"\n", buf);

	if (ioctl(fd, BT04_CLEAR) < 0) {
		perror("BT04_CLEAR");
		return 1;
	}
	lseek(fd, 0, SEEK_SET);
	if (read(fd, buf, 8) < 0)
		perror("read");
	printf("after CLEAR = %d %d %d ...\n", buf[0], buf[1], buf[2]);

	if (ioctl(fd, _IO(BT04_MAGIC, 9)) < 0)
		perror("lenh la (mong doi loi)");

	close(fd);
	return 0;
}
