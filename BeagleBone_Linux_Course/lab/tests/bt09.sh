D=/sys/devices/platform/bt09
kclear; x 'insmod bt09.ko'; showk
expect "insmod thành công" '[ $RC -eq 0 ]'
x "ls -l $D/max_size $D/serial"
expect "có max_size (rw-r--r--) và serial (r--r--r--)" 'has "-rw-r--r--" && has "-r--r--r--"'
x "cat $D/max_size $D/serial"
expect "max_size = 512, serial = BT09XYZ" 'has 512 && has BT09XYZ'

step "Ghi max_size"
x "echo 1024 > $D/max_size && cat $D/max_size"
expect "ghi 1024 được" 'has 1024 && [ $RC -eq 0 ]'
x "echo 0 > $D/max_size"
expect "ghi 0 bị từ chối" '[ $RC -ne 0 ]'
x "echo 5000 > $D/max_size"
expect "ghi 5000 bị từ chối" '[ $RC -ne 0 ]'
x "echo abc > $D/max_size"
expect "ghi chữ bị từ chối" '[ $RC -ne 0 ]'
x "cat $D/max_size"
expect "giá trị vẫn là 1024 sau các lần ghi sai" 'has 1024'
x "echo X > $D/serial"
expect "serial chỉ đọc: ghi bị từ chối" '[ $RC -ne 0 ]'

step "Gỡ module"
x 'rmmod bt09'
expect "gỡ xong thư mục device biến mất" "[ ! -e $D ]"
unload bt09
finish
