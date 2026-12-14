echo "bt10 cần GPIO thật (P8/P9 của BBB) và device tree overlay, máy ảo PC không có."
echo "Ở đây chỉ kiểm tra module build được, nạp/gỡ được và đăng ký driver."
kclear; x 'insmod bt10.ko'; showk
expect "insmod thành công" '[ $RC -eq 0 ]'
expect "driver bt10 có trong /sys/bus/platform/drivers" '[ -d /sys/bus/platform/drivers/bt10 ]'
x 'rmmod bt10'
expect "rmmod thành công" '[ $RC -eq 0 ]'
unload bt10
finish
