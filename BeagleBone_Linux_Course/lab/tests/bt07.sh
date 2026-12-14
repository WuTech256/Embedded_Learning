D=/sys/bus/platform/drivers/bt07
step "Nạp setup (tạo device) rồi nạp driver"
kclear; x 'insmod bt07_setup.ko && insmod bt07_drv.ko'; showk
expect "insmod cả 2 thành công" '[ $RC -eq 0 ]'
expect "probe chạy cho bt07-dev.0 và bt07-dev.1" 'khas "bt07-dev.0: probe" && khas "bt07-dev.1: probe"'
x "ls $D"
expect "driver bt07 gắn với cả 2 device" "[ -e $D/bt07-dev.0 ] && [ -e $D/bt07-dev.1 ]"

step "Gỡ driver, rồi gỡ setup"
kclear; x 'rmmod bt07_drv'; showk
expect "remove chạy cho cả 2 device" '[ $(klog | grep -c "remove: serial=") -eq 2 ]'
kclear; x 'rmmod bt07_setup'; showk
expect "device được giải phóng (release)" 'khas "bt07-dev.0 released"'

step "Đổi thứ tự: driver trước, device sau"
kclear; x 'insmod bt07_drv.ko && insmod bt07_setup.ko'; showk
expect "probe vẫn chạy khi device đến sau" 'khas "bt07-dev.1: probe"'
unload bt07_drv bt07_setup
finish
