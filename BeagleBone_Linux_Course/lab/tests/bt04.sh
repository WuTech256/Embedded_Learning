kclear; x 'insmod bt04.ko'; showk
expect "insmod thành công, có /dev/bt04" '[ $RC -eq 0 ] && [ -c /dev/bt04 ]'

step "Chạy bt04_app (user space gọi ioctl)"
x '/lab/bt04_app'
expect "BT04_GET_SIZE trả 512" 'has "size        = 512"'
expect "BT04_FILL ghi đầy chữ A" 'has AAAAAAAA'
expect "BT04_CLEAR xóa về 0" 'has "after CLEAR = 0 0 0"'
expect "lệnh ioctl lạ bị từ chối bằng ENOTTY" 'has "Inappropriate ioctl"'

step "read/write/lseek vẫn đúng"
x '/lab/fio /dev/bt04 w=abc s=0 r=3 s=600'
expect "ghi/đọc và seek sai bị EINVAL" 'has "read 3: abc" && has "seek ERR EINVAL"'
unload bt04
finish
