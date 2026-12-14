# Lộ trình Embedded Linux và device driver với BeagleBone Black

Khóa học tương tác bằng tiếng Việt, chạy hoàn toàn trong trình duyệt. Có một BeagleBone Black ảo (terminal, LED, LCD 16x2) để thực hành khi chưa có board, và hướng dẫn từng bước cho board thật với Debian 12, kernel 6.x.

## Bắt đầu

Mọi thứ đã nằm sẵn trong thư mục này: bài học, board ảo, code gốc của 2 repo tham khảo (`third_party/`) và lab build/chạy driver thật. Chỉ cần clone một lần:

```bash
git clone https://github.com/WuTech256/Embedded_Learning.git
cd Embedded_Learning/BeagleBone_Linux_Course
```

Có 3 mức, chọn mức hợp với máy bạn:

| Mức | Cần cài | Cách mở | Được gì |
|---|---|---|---|
| 1. Chỉ trình duyệt | Không | Mở `index.html` (Windows: nhấp đúp) | Bài học, board ảo, kiểm tra code tĩnh |
| 2. Lab trên máy bạn | Docker ([Docker Desktop](https://www.docker.com/products/docker-desktop/) cho Windows/macOS, [Docker Engine](https://docs.docker.com/engine/install/) cho Linux) | `./start.sh` (Windows: nhấp đúp `start.bat`) | Thêm nút **Build và chạy thật**: build `.ko` bằng gcc + kernel headers thật, nạp vào máy ảo QEMU, chạy test tự động |
| 3. Lab trên GitHub Codespaces | Tài khoản GitHub | Trang repo → **Code → Codespaces → Create codespace** | Như mức 2, không cài gì trên máy |

Lần đầu chạy `start.sh`/`start.bat` tải image Docker khoảng 400 MB (Debian 13, kernel 6.12, headers, QEMU), sau đó trình duyệt tự mở http://localhost:8000. Tiến độ học, code bài tập và file trên board ảo được lưu trong trình duyệt (localStorage).

### Windows

1. Cài [Git for Windows](https://git-scm.com/download/win) và [Docker Desktop](https://www.docker.com/products/docker-desktop/) (trình cài tự bật WSL2).
2. Clone repo như trên (Git Bash hoặc PowerShell). File `.gitattributes` giữ đúng ký tự xuống dòng LF cho script, nên không cần chỉnh `core.autocrlf`.
3. Mở Docker Desktop, đợi nó báo đang chạy, rồi nhấp đúp `start.bat`.

Docker Desktop trên Windows và macOS không có KVM cho container, nên máy ảo chạy giả lập (TCG): mỗi lần chạy bài tập mất khoảng 20–60 giây thay vì 5–15 giây trên Linux có KVM.

### Dùng lab từ terminal

```bash
./start.sh info                          # kernel, QEMU, có KVM không
./start.sh test bt03 ~/ldd-bt/bt03       # chạy test bài bt03 với code trong thư mục của bạn
./start.sh shell ~/ldd-bt/bt03           # build rồi mở shell trong máy ảo: insmod, cat /dev/..., dmesg
```

Trên Windows thay `./start.sh` bằng `start.bat`.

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
| `lab/` | Lab: `Dockerfile`, `lab.sh` (build, tạo initramfs, chạy QEMU), `server.py` (phục vụ trang và nút "Build và chạy thật"), `tests/btNN.sh` (test chạy trong máy ảo), `vm/` (init, thư viện test, công cụ `fio`) |
| `start.sh`, `start.bat` | Mở khóa học kèm lab (Linux/macOS, Windows) |
| `third_party/` | Bản sao 2 repo tham khảo, xem `third_party/VENDORED.md` |

Sinh lại dữ liệu sau khi sửa bài tập (đọc code từ `third_party/`, không cần clone):

```bash
python3 tools/build-data.py
./start.sh test bt01                     # chạy test với lời giải trong src-ex/bt01
```

## Lab hoạt động thế nào

1. Trang gửi code bạn viết tới `server.py` (`POST /api/run`, chỉ nhận yêu cầu từ chính trang khóa học).
2. `lab.sh` chép code vào thư mục tạm, build bằng `make -C /lib/modules/<kernel>/build M=... modules`.
3. Tạo initramfs nhỏ gồm busybox, module vừa build, công cụ `fio` và script test của bài.
4. Khởi động QEMU với chính kernel Debian có headers đó, nạp module và chạy test, in `[PASS]`/`[FAIL]`. Driver làm kernel panic hoặc treo thì chỉ máy ảo dừng (giới hạn 90 giây với KVM, 300 giây khi giả lập), máy bạn không sao.

BT10 cần GPIO thật của BBB: lab chỉ kiểm tra build, nạp và gỡ module. Với board thật, xem chặng 8 của lộ trình.

## Nguồn và giấy phép

- Code driver mẫu: [niekiran/linux-device-driver-1](https://github.com/niekiran/linux-device-driver-1) (các file khai báo `MODULE_LICENSE("GPL")`; repo không có file LICENSE riêng).
- Code ứng dụng, ghi chú Embedded Linux: [niekiran/EmbeddedLinuxBBB](https://github.com/niekiran/EmbeddedLinuxBBB) (GPLv3).
- Một phần nội dung phái sinh từ tài liệu của BHARATI SOFTWARE theo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0); nội dung bài học ở đây cũng chia sẻ theo CC BY-SA 4.0.
- Hình vẽ board là sơ đồ minh họa, vị trí linh kiện chỉ tương đối: đối chiếu với chữ in trên board và [docs.beagleboard.org](https://docs.beagleboard.org/boards/beaglebone/black/).
