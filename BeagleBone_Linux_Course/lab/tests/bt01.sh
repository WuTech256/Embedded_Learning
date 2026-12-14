step "Nạp module với name=Linux times=3"
kclear; x 'insmod bt01.ko name=Linux times=3'; showk
expect "insmod thành công" '[ $RC -eq 0 ]'
expect "in đúng 3 dòng \"bt01: Hello Linux (i/3)\"" '[ $(klog | grep -c "bt01: Hello Linux (./3)") -eq 3 ]'
x 'cat /sys/module/bt01/parameters/name /sys/module/bt01/parameters/times'
expect "tham số đọc được trong /sys/module/bt01/parameters" 'has Linux && has 3'
x 'ls -l /sys/module/bt01/parameters'
expect "quyền tham số là 0644 (-rw-r--r--)" '[ $(echo "$OUT" | grep -c -- "-rw-r--r--") -eq 2 ]'
kclear; x 'rmmod bt01'; showk
expect "rmmod in \"Good bye Linux\"" 'khas "Good bye Linux"'

step "times=20 nằm ngoài 1..10 phải bị từ chối"
kclear; x 'insmod bt01.ko times=20'; showk
expect "insmod báo lỗi" '[ $RC -ne 0 ]'
expect "module không bị nạp" '! loaded bt01'
unload bt01
finish
