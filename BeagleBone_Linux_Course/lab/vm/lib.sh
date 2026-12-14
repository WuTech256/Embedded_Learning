# Thư viện cho script test chạy trong máy ảo (busybox sh).
P=0; F=0; OUT=; RC=0
pass() { P=$((P+1)); echo "[PASS] $*"; }
fail() { F=$((F+1)); echo "[FAIL] $*"; }
step() { echo; echo "== $*"; }
# x 'lệnh': in lệnh, chạy, lưu output vào $OUT và mã thoát vào $RC
x() {
	echo "# $1"
	OUT=$(timeout 15 sh -c "$1" 2>&1); RC=$?
	[ -n "$OUT" ] && echo "$OUT" | head -40 | cut -c1-200 | sed 's/^/  /'
	if [ $RC -eq 143 ] || [ $RC -eq 124 ]; then echo "  (quá 15 giây, đã dừng lệnh: đọc/ghi không bao giờ kết thúc?)"
	elif [ $RC -ne 0 ]; then echo "  (mã thoát $RC)"; fi
	return 0
}
klog() { dmesg | sed 's/^\[[^]]*\] //' | grep -v 'taint\|signature and/or'; }
kclear() {
	if dmesg | grep -q 'Oops\|BUG:\|Call Trace'; then
		fail "kernel báo lỗi (oops), xem dmesg:"; dmesg | tail -30 | sed 's/^/  dmesg| /'
	fi
	dmesg -c >/dev/null 2>&1
}
showk() { klog | cut -c1-200 | sed 's/^/  dmesg| /'; }
expect() { d=$1; shift; if eval "$*"; then pass "$d"; else fail "$d"; fi; }
has() { echo "$OUT" | grep -qF -- "$1"; }
khas() { klog | grep -qF -- "$1"; }
loaded() { grep -q "^$1 " /proc/modules; }
unload() { for m in "$@"; do loaded $m && rmmod $m 2>/dev/null; done; return 0; }
finish() { kclear; echo; echo "@@RESULT pass=$P fail=$F"; }
