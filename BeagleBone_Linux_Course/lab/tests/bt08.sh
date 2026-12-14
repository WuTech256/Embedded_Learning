D=/sys/bus/platform/drivers/bt08
kclear; x 'insmod bt08_setup.ko && insmod bt08_drv.ko'; showk
expect "insmod cả 2 thành công" '[ $RC -eq 0 ]'
x "ls $D"
expect "bt08-dev.0 đủ thuộc tính → probe OK (serial BT08AAA)" "[ -e $D/bt08-dev.0 ] && khas serial=BT08AAA"
expect "bt08-dev.1 thiếu org,size → cảnh báo, dùng mặc định, vẫn gắn" "[ -e $D/bt08-dev.1 ] && khas 'missing org,size'"
expect "bt08-dev.2 thiếu serial → probe lỗi, không gắn" "[ ! -e $D/bt08-dev.2 ] && khas 'missing org,device-serial-num'"
unload bt08_drv bt08_setup
finish
