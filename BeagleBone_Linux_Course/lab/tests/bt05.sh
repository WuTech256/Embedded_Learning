kclear; x 'insmod bt05.ko'; showk
expect "insmod thành công, có /dev/bt05" '[ $RC -eq 0 ] && [ -c /dev/bt05 ]'

step "2 tiến trình cùng ghi 512 byte (toàn A và toàn B), lặp 5 lần"
ok=0
for i in 1 2 3 4 5; do
	timeout 15 /lab/fio -w /dev/bt05 f=512,A >/dev/null & timeout 15 /lab/fio -w /dev/bt05 f=512,B >/dev/null & wait
	r=$(timeout 15 /lab/fio -r /dev/bt05 a=512)
	if echo "$r" | grep -Eq '^all 512: (A{512}|B{512})$'; then
		ok=$((ok+1)); echo "  lần $i: không xen kẽ ($(echo "$r" | cut -c10-17)...)"
	else
		echo "  lần $i: XEN KẼ → $(echo "$r" | cut -c10-80)..."
	fi
done
expect "cả 5 lần kết quả là toàn A hoặc toàn B (mutex giữ suốt hàm write)" '[ $ok -eq 5 ]'

step "Đọc và ghi đơn lẻ"
x '/lab/fio /dev/bt05 w=hello s=0 r=5 s=512 w=z'
expect "ghi/đọc đúng, ghi ở cuối bị ENOMEM" 'has "read 5: hello" && has "write ERR ENOMEM"'
unload bt05
finish
