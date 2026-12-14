step "Nạp module, kiểm tra file thiết bị"
kclear; x 'insmod bt02.ko'; showk
expect "insmod thành công" '[ $RC -eq 0 ]'
x 'ls -l /dev/bt02; ls /sys/class/bt02_class'
expect "/dev/bt02 tự xuất hiện và là thiết bị ký tự" '[ -c /dev/bt02 ]'
expect "có /sys/class/bt02_class/bt02" '[ -e /sys/class/bt02_class/bt02 ]'

step "Đọc"
x 'cat /dev/bt02'
expect "cat in \"Hello from bt02!\"" 'has "Hello from bt02!"'
x '/lab/fio -r /dev/bt02 a=4'
expect "đọc từng khúc 4 byte vẫn đủ chuỗi rồi dừng (EOF)" 'echo "$OUT" | grep -q "^all 1[78]: Hello from bt02!"' 

step "Gỡ và nạp lại"
x 'rmmod bt02'
expect "gỡ xong /dev/bt02 biến mất" '[ ! -e /dev/bt02 ]'
x 'insmod bt02.ko'
expect "nạp lại lần 2 được (exit đã giải phóng đủ)" '[ $RC -eq 0 ]'
unload bt02
finish
