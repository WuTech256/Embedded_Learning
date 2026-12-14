kclear; x 'insmod bt06.ko'; showk
x 'ls -l /dev/bt06-*'
expect "tạo đủ /dev/bt06-0, -1, -2" '[ -c /dev/bt06-0 ] && [ -c /dev/bt06-1 ] && [ -c /dev/bt06-2 ]'

step "bt06-0: chỉ đọc"
x '/lab/fio -w /dev/bt06-0 w=hi'
expect "mở để ghi bị EPERM" 'has "open ERR EPERM"'
x '/lab/fio -r /dev/bt06-0 r=4'
expect "mở để đọc được" '[ $RC -eq 0 ]'

step "bt06-1: chỉ ghi"
x '/lab/fio -r /dev/bt06-1 r=4'
expect "mở để đọc bị EPERM" 'has "open ERR EPERM"'
x '/lab/fio -w /dev/bt06-1 w=hello'
expect "ghi được" 'has "write 5"'

step "bt06-2: đọc và ghi"
x '/lab/fio /dev/bt06-2 w=abc s=0 r=3'
expect "ghi rồi đọc lại \"abc\"" 'has "read 3: abc"'
x '/lab/fio /dev/bt06-2 f=300,z'
expect "bộ nhớ 256 byte: ghi 300 nhận 256 rồi ENOMEM" 'has "write 256" && has "ENOMEM"'
x '/lab/fio /dev/bt06-1 w=Q'
x '/lab/fio -r /dev/bt06-2 r=1'
expect "mỗi thiết bị có bộ nhớ riêng (ghi bt06-1 không đổi bt06-2)" 'has "read 1: z"'

step "Gỡ module"
x 'rmmod bt06'
expect "gỡ xong 3 file thiết bị biến mất" '! ls /dev/bt06-* >/dev/null 2>&1'
unload bt06
finish
