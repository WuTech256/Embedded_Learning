/*
 * fio — công cụ nhỏ để test driver ký tự trong máy ảo của lab.
 * Mỗi thao tác in một dòng, lỗi in tên errno (ENOMEM, EINVAL, ...)
 * để script test so sánh được.
 *
 *   fio [-r|-w|-rw] FILE OP...
 *     w=TEXT     một lần write() chuỗi TEXT          → "write N" | "write ERR ENOMEM"
 *     f=N,C      ghi N byte ký tự C, lặp tới khi xong → mỗi lần write() một dòng
 *     r=N        một lần read() tối đa N byte        → "read N: <text>"
 *     a=K        đọc tới EOF, mỗi lần K byte         → "all N: <text>"
 *     s=OFF      lseek(OFF, SEEK_SET)                → "seek OFF" | "seek ERR EINVAL"
 *     e=OFF      lseek(OFF, SEEK_END)
 *     p=MS       nghỉ MS mili giây
 * Mã thoát: 0 = mọi thao tác thành công, 1 = có thao tác lỗi, 2 = open lỗi.
 */
#include <errno.h>
#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>

static const char *ename(int e)
{
	switch (e) {
	case EPERM: return "EPERM";     case ENOENT: return "ENOENT";
	case EINTR: return "EINTR";     case EIO: return "EIO";
	case ENXIO: return "ENXIO";     case EBADF: return "EBADF";
	case EAGAIN: return "EAGAIN";   case ENOMEM: return "ENOMEM";
	case EACCES: return "EACCES";   case EFAULT: return "EFAULT";
	case EBUSY: return "EBUSY";     case ENODEV: return "ENODEV";
	case EINVAL: return "EINVAL";   case ENOSPC: return "ENOSPC";
	case ESPIPE: return "ESPIPE";   case ENOTTY: return "ENOTTY";
	case ERANGE: return "ERANGE";   case ENOSYS: return "ENOSYS";
	default: return "E?";
	}
}

static void show(const char *tag, const char *buf, ssize_t n)
{
	printf("%s %zd: ", tag, n);
	for (ssize_t i = 0; i < n; i++) {
		unsigned char c = buf[i];
		if (c == '\n') fputs("\\n", stdout);
		else if (c == 0) fputs("\\0", stdout);
		else if (c < 32 || c > 126) printf("\\x%02x", c);
		else putchar(c);
	}
	putchar('\n');
}

int main(int argc, char **argv)
{
	int flags = O_RDWR, i = 1, fd, bad = 0;

	if (argc > 1 && argv[1][0] == '-') {
		if (!strcmp(argv[1], "-r")) flags = O_RDONLY;
		else if (!strcmp(argv[1], "-w")) flags = O_WRONLY;
		i++;
	}
	if (i >= argc) {
		fprintf(stderr, "dùng: fio [-r|-w|-rw] FILE OP...\n");
		return 2;
	}
	fd = open(argv[i], flags);
	if (fd < 0) {
		printf("open ERR %s\n", ename(errno));
		return 2;
	}
	for (i++; i < argc; i++) {
		char op = argv[i][0], *v = argv[i] + 2;
		static char buf[65536];
		ssize_t n;
		off_t o;

		if (argv[i][1] != '=') {
			fprintf(stderr, "thao tác lạ: %s\n", argv[i]);
			return 2;
		}
		switch (op) {
		case 'w':
			n = write(fd, v, strlen(v));
			if (n < 0) { printf("write ERR %s\n", ename(errno)); bad = 1; }
			else printf("write %zd\n", n);
			break;
		case 'f': {
			long left = strtol(v, NULL, 0);
			char *c = strchr(v, ',');

			memset(buf, c ? c[1] : 'x', sizeof(buf));
			while (left > 0) {
				n = write(fd, buf, left > (long)sizeof(buf) ? (long)sizeof(buf) : left);
				if (n < 0) { printf("write ERR %s\n", ename(errno)); bad = 1; break; }
				printf("write %zd\n", n);
				if (n == 0) break;
				left -= n;
			}
			break;
		}
		case 'r':
			n = read(fd, buf, atoi(v) > (int)sizeof(buf) ? (int)sizeof(buf) : atoi(v));
			if (n < 0) { printf("read ERR %s\n", ename(errno)); bad = 1; }
			else show("read", buf, n);
			break;
		case 'a': {
			int k = atoi(v) > 0 ? atoi(v) : 64;
			size_t tot = 0;

			while (tot + k <= sizeof(buf) && (n = read(fd, buf + tot, k)) > 0)
				tot += n;
			if (n < 0) { printf("read ERR %s\n", ename(errno)); bad = 1; }
			show("all", buf, tot);
			break;
		}
		case 's':
		case 'e':
			o = lseek(fd, strtol(v, NULL, 0), op == 's' ? SEEK_SET : SEEK_END);
			if (o < 0) { printf("seek ERR %s\n", ename(errno)); bad = 1; }
			else printf("seek %ld\n", (long)o);
			break;
		case 'p': {
			struct timespec ts = { atoi(v) / 1000, (atoi(v) % 1000) * 1000000L };
			nanosleep(&ts, NULL);
			break;
		}
		default:
			fprintf(stderr, "thao tác lạ: %s\n", argv[i]);
			return 2;
		}
		fflush(stdout);
	}
	close(fd);
	return bad;
}
