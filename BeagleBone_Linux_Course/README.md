# Lộ trình Embedded Linux và device driver với BeagleBone Black

Khóa học tương tác bằng tiếng Việt, chạy hoàn toàn trong trình duyệt. Có một BeagleBone Black ảo (terminal, LED, LCD 16x2) để thực hành khi chưa có board, và hướng dẫn từng bước cho board thật với Debian 12, kernel 6.x.

## Mở khóa học

Không cần cài gì: tải thư mục này về rồi mở `index.html` bằng trình duyệt (Chrome, Edge, Firefox).

```bash
git clone https://github.com/WuTech256/Embedded_Learning.git
cd Embedded_Learning/BeagleBone_Linux_Course
xdg-open index.html        # Linux; macOS: open index.html; Windows: bấm đúp vào file
```

Tiến độ học, code bài tập và file tạo trên board ảo được lưu trong trình duyệt (localStorage).

## Lộ trình 9 chặng

| Chặng | Nội dung | Cần board? |
|---|---|---|
| 1 | Làm quen Linux và board: kernel/user space, sơ đồ board, nối dây, nút bấm, tạo file | Không |
| 2 | Cho board thật chạy Debian: ghi thẻ, serial, ssh, mạng | Cần |
| 3 | Dùng phần cứng từ user space: LED, libgpiod, nút nhấn, LED 7 đoạn, LCD, I2C | Board ảo làm được phần lớn |
| 4 | Kernel module, printk, build module trên board | Không |
| 5 | Character driver: cdev, VFS, read/write/lseek, ioctl, mutex, nhiều thiết bị | Không |
| 6 | Platform bus, device tree, overlay, devm_* | Board ảo; board thật cho overlay |
| 7 | Device model, sysfs, gpiolib, pinctrl, driver LCD 16x2 | Board ảo; board thật để nối dây |
| 8 | Chạy cả 8 driver trên BBB, tra lỗi | Cần |
| 9 | Bên dưới hệ điều hành: boot AM335x, U-Boot, kernel, TFTP/NFS, BusyBox, Buildroot | Cần |

Mỗi bài có giải thích cho người mới, lệnh chạy trên board ảo, trắc nghiệm, thẻ câu hỏi phỏng vấn; 10 bài tập tự viết driver có kiểm tra tự động.

## Cấu trúc thư mục

| File | Nội dung |
|---|---|
| `index.html`, `style.css` | Trang chính |
| `sim.js` | BeagleBone ảo: kernel giả lập, VFS, sysfs, device tree, GPIO, LCD, các lệnh shell |
| `app.js`, `widgets.js`, `figs.js` | Giao diện, terminal, widget minh họa, hình vẽ board |
| `lessons-1.js` … `lessons-6.js` | Nội dung bài học |
| `exercises.js`, `exercises-data.js` | Bài tập code |
| `roadmap.js` | Sắp xếp bài thành lộ trình 9 chặng |
| `src-data.js`, `src-data2.js` | Code của hai repo tham khảo, để đọc trong trang "Source code" |
| `src-ex/` | Lời giải bài tập (đánh dấu vùng TODO bằng `//<< TODO` … `//>>`) |
| `tools/build-data.py` | Sinh `exercises-data.js`, `src-data*.js` và build thử bài tập với kernel headers |

Sinh lại dữ liệu sau khi sửa bài tập:

```bash
git clone https://github.com/niekiran/linux-device-driver-1.git /tmp/ldd1
git clone https://github.com/niekiran/EmbeddedLinuxBBB.git /tmp/elbbb
python3 tools/build-data.py --repo /tmp/ldd1 --repo2 /tmp/elbbb \
        --test /lib/modules/$(uname -r)/build --work /tmp/ldd-test
```

## Nguồn và giấy phép

- Code driver mẫu: [niekiran/linux-device-driver-1](https://github.com/niekiran/linux-device-driver-1) (GPL).
- Code ứng dụng, ghi chú Embedded Linux: [niekiran/EmbeddedLinuxBBB](https://github.com/niekiran/EmbeddedLinuxBBB) (GPLv3).
- Một phần nội dung phái sinh từ tài liệu của BHARATI SOFTWARE theo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0); nội dung bài học ở đây cũng chia sẻ theo CC BY-SA 4.0.
- Hình vẽ board là sơ đồ minh họa, vị trí linh kiện chỉ tương đối: đối chiếu với chữ in trên board và [docs.beagleboard.org](https://docs.beagleboard.org/boards/beaglebone/black/).
