# Code tham khảo đi kèm

Hai repo dưới đây được chép sẵn vào đây để người học không phải clone thêm.
Khóa học đọc code từ đây (`tools/build-data.py`) và các bài học trỏ tới đây.

| Thư mục | Nguồn | Commit | Giấy phép |
|---|---|---|---|
| `linux-device-driver-1/` | https://github.com/niekiran/linux-device-driver-1 | `54e818e345cc507730fe02008749f89eda262121` (2025-07-09) | Repo không có file LICENSE; mọi file driver khai báo `MODULE_LICENSE("GPL")` |
| `EmbeddedLinuxBBB/` | https://github.com/niekiran/EmbeddedLinuxBBB | `f1da4b3c254bb2fb06210d770f2a77e8738e33d2` (2024-11-07) | GPLv3 (`EmbeddedLinuxBBB/LICENSE`) |

## Đã bỏ bớt (để repo nhẹ, khoảng 11 MB thay vì 146 MB)

- `linux-device-driver-1/LINUX-DEVICE-DRIVER-COURSE-PPT.pdf`: slide bài giảng.
- `linux-device-driver-1/downloads/`: image dựng sẵn cho kernel cũ (đã lỗi thời, khóa học hướng dẫn dùng image Debian mới).
- `EmbeddedLinuxBBB/pre-built-images/`: uImage, initramfs, u-boot cũ (chỉ giữ 2 file `uEnv.txt`).
- `EmbeddedLinuxBBB/Project_Src/.metadata/`, `RemoteSystemsTempFiles/`, mọi thư mục `Debug/`, file `*.o`, `*.so`: dữ liệu Eclipse và file nhị phân ARM build sẵn.
- `EmbeddedLinuxBBB/course_resources/**/*.zip`, `java_installation_guide/`, `notes/.compilation_commands.swp`.
- `EmbeddedLinuxBBB/Docs_n_datasheets/AM335x_techincal_reference_manual.pdf` (19 MB) và `AM335x_data_sheet.pdf`: tải bản mới nhất tại https://www.ti.com/product/AM3358#tech-docs

## Đã sửa

- `EmbeddedLinuxBBB/Project_Src/lcd_news/src/lcd_news.c`: thay API key của newsapi.org bằng `YOUR_API_KEY`.

Muốn bản đầy đủ: `git clone` hai link trên.
