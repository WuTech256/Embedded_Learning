kclear; x 'insmod bt03.ko'; showk
expect "insmod thành công, có /dev/bt03" '[ $RC -eq 0 ] && [ -c /dev/bt03 ]'

step "Ghi rồi đọc lại"
x '/lab/fio /dev/bt03 "w=hello bbb" s=0 r=9'
expect "ghi rồi seek về 0 đọc lại được \"hello bbb\"" 'has "read 9: hello bbb"'
x '/lab/fio /dev/bt03 s=100 w=XYZ s=100 r=3'
expect "ghi/đọc ở offset 100" 'has "read 3: XYZ"'
x '/lab/fio -r /dev/bt03 r=9'
expect "dữ liệu còn sau khi đóng rồi mở lại" 'has "read 9: hello bbb"'

step "Biên của bộ nhớ 512 byte"
x '/lab/fio -w /dev/bt03 f=600,x'
expect "ghi 600 byte: lần đầu nhận 512, lần sau ENOMEM" 'has "write 512" && has "write ERR ENOMEM"'
x '/lab/fio -r /dev/bt03 s=510 r=10'
expect "đọc ở offset 510 chỉ trả 2 byte" 'has "read 2: xx"'
x '/lab/fio -r /dev/bt03 s=512 r=10'
expect "đọc ở cuối trả 0 (EOF)" 'has "read 0:"'

step "lseek"
x '/lab/fio -r /dev/bt03 e=0 e=-12'
expect "SEEK_END 0 → 512, SEEK_END -12 → 500" 'has "seek 512" && has "seek 500"'
x '/lab/fio -r /dev/bt03 s=600'
expect "seek 600 bị EINVAL" 'has "seek ERR EINVAL"'
x '/lab/fio -r /dev/bt03 s=-1'
expect "seek -1 bị EINVAL" 'has "seek ERR EINVAL"'
unload bt03
finish
