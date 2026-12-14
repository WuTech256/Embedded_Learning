#!/usr/bin/env bash
# Lab build/chạy driver thật: build module bằng kernel headers rồi nạp vào một
# máy ảo QEMU chạy đúng kernel đó. Thường chạy trong container (xem Dockerfile),
# start.sh và server.py gọi script này giúp bạn.
#
#   lab.sh info                 xem kernel, QEMU, có KVM không
#   lab.sh build DIR            build module trong DIR (make -C KDIR M=DIR)
#   lab.sh test btNN [DIR]      build DIR (mặc định: lời giải src-ex/btNN) rồi chạy test tự động
#   lab.sh shell [DIR...]       build các DIR rồi mở shell trong máy ảo để tự insmod/thử
set -u
LAB=$(cd "$(dirname "$0")" && pwd)
COURSE=$(dirname "$LAB")
CACHE=${LAB_CACHE:-/tmp/ldd-lab-cache}
KVER=${LAB_KVER:-$(ls /lib/modules 2>/dev/null | sort -V | tail -1)}
KDIR=${KDIR:-/lib/modules/$KVER/build}
VMLINUZ=${LAB_VMLINUZ:-/boot/vmlinuz-$KVER}
BUSYBOX=${LAB_BUSYBOX:-$(command -v busybox || true)}
TIMEOUT=${LAB_TIMEOUT:-}
mkdir -p "$CACHE"
TMPS=()
cleanup() { [ -n "${LAB_KEEP:-}" ] && return 0; [ ${#TMPS[@]} -gt 0 ] && rm -rf -- "${TMPS[@]}"; return 0; }
trap cleanup EXIT

die() { echo "@@ERROR $*"; exit 3; }

qemu_setup() {
	case $(uname -m) in
	x86_64)  QEMU=qemu-system-x86_64;  CON=ttyS0;   MACH=(-M pc) ;;
	aarch64) QEMU=qemu-system-aarch64; CON=ttyAMA0; MACH=(-M virt) ;;
	*) die "chưa hỗ trợ máy $(uname -m)" ;;
	esac
	if [ -r /dev/kvm ] && [ -w /dev/kvm ]; then
		ACCEL=(-accel kvm -cpu host); KVM=1; : "${TIMEOUT:=90}"
	else
		ACCEL=(-accel tcg); KVM=0; : "${TIMEOUT:=300}"
		[ "$(uname -m)" = aarch64 ] && ACCEL+=(-cpu max)
	fi
}

check_env() {
	[ -n "$KVER" ] && [ -d "$KDIR" ] || die "không thấy kernel headers ở $KDIR (chạy trong container lab: ./start.sh)"
	command -v make >/dev/null && command -v gcc >/dev/null || die "thiếu make/gcc"
}

cmd_info() {
	qemu_setup
	echo "kernel   : $KVER"
	echo "headers  : $KDIR $( [ -d "$KDIR" ] && echo OK || echo THIẾU)"
	echo "vmlinuz  : $VMLINUZ $( [ -r "$VMLINUZ" ] && echo OK || echo THIẾU)"
	echo "busybox  : ${BUSYBOX:-THIẾU}"
	echo "qemu     : $(command -v $QEMU || echo THIẾU)"
	echo "kvm      : $( [ $KVM = 1 ] && echo có '(nhanh)' || echo 'không (dùng TCG, chậm hơn nhưng vẫn chạy)')"
}

# build_dir DIR: build mọi module + *_app.c trong DIR
build_dir() {
	local d=$1 f objs=
	echo "@@STEP build $(basename "$d")"
	# Không có Makefile/Kbuild: tự tạo Kbuild với mọi file .c có module_init/module_*_driver
	if [ ! -f "$d/Makefile" ] && [ ! -f "$d/Kbuild" ]; then
		for f in "$d"/*.c; do
			[ -e "$f" ] && grep -Eq 'module_init|module_[a-z0-9_]+_driver\(' "$f" && objs="$objs $(basename "${f%.c}").o"
		done
		[ -n "$objs" ] || { echo "Không thấy file module (.c có module_init) trong thư mục."; echo "@@BUILD-FAIL"; return 1; }
		echo "obj-m :=$objs" > "$d/Kbuild"
		echo "(không có Makefile, dùng Kbuild: obj-m :=$objs)"
	fi
	echo "\$ make -C $KDIR M=\$PWD modules"
	make -C "$KDIR" M="$d" modules 2>&1 | sed -u -e "s|$d/||g" -e "s|$d|.|g"
	if [ "${PIPESTATUS[0]}" != 0 ] || ! ls "$d"/*.ko >/dev/null 2>&1; then
		echo "@@BUILD-FAIL"
		return 1
	fi
	for f in "$d"/*_app.c; do
		[ -e "$f" ] || continue
		echo "\$ gcc -static -O2 -Wall -o $(basename "${f%.c}") $(basename "$f")"
		gcc -static -O2 -Wall -o "${f%.c}" "$f" 2>&1 | sed -u -e "s|$d/||g"
		[ -x "${f%.c}" ] || { echo "@@BUILD-FAIL"; return 1; }
	done
	echo "@@BUILD-OK $(cd "$d" && ls *.ko | tr '\n' ' ')"
}

fio_bin() {
	if [ ! -x "$CACHE/fio" ] || [ "$LAB/vm/fio.c" -nt "$CACHE/fio" ]; then
		gcc -static -O2 -o "$CACHE/fio" "$LAB/vm/fio.c" || die "không build được fio"
	fi
	echo "$CACHE/fio"
}

# make_initrd OUT TEST_SCRIPT DIR... : gom busybox + init + module vào initramfs
make_initrd() {
	local out=$1 test=$2 r d f
	shift 2
	[ -x "$BUSYBOX" ] || die "thiếu busybox (gói busybox-static)"
	r=$(mktemp -d "$CACHE/root.XXXX") || die "không tạo được thư mục tạm"
	TMPS+=("$r")
	mkdir -p "$r/bin" "$r/lab"
	cp "$BUSYBOX" "$r/bin/busybox"
	cp "$LAB/vm/init" "$r/init"
	chmod 755 "$r/init"
	cp "$(fio_bin)" "$r/lab/fio"
	cp "$LAB/vm/lib.sh" "$r/lab/lib.sh"
	for d in "$@"; do
		for f in "$d"/*.ko "$d"/*_app; do [ -e "$f" ] && cp "$f" "$r/lab/"; done
	done
	if [ -n "$test" ]; then
		{ echo '. /lab/lib.sh'; cat "$test"; } > "$r/lab/test.sh"
	fi
	(cd "$r" && find . | cpio -o -H newc --quiet | gzip -1) > "$out" || die "không tạo được initramfs"
	rm -rf "$r"
}

run_vm() { # run_vm INITRD interactive(0/1)
	qemu_setup
	command -v $QEMU >/dev/null || die "thiếu $QEMU"
	[ -r "$VMLINUZ" ] || die "không đọc được $VMLINUZ"
	local args=("${MACH[@]}" "${ACCEL[@]}" -m 512 -smp 2 -no-reboot -nic none
		-kernel "$VMLINUZ" -initrd "$1"
		-append "console=$CON loglevel=2 panic=-1 rdinit=/init")
	if [ "$2" = 1 ]; then
		echo "Khởi động máy ảo (thoát: gõ poweroff, hoặc Ctrl+A rồi X)..."
		$QEMU "${args[@]}" -nographic
	else
		timeout --foreground "$TIMEOUT" $QEMU "${args[@]}" -display none -serial stdio -monitor none </dev/null
	fi
}

cmd_build() {
	check_env
	[ -d "${1:-}" ] || die "dùng: lab.sh build DIR"
	build_dir "$(cd "$1" && pwd)"
}

cmd_test() {
	check_env
	local id=${1:-} src=${2:-} w log res
	[[ $id =~ ^bt[0-9][0-9]$ ]] && [ -f "$LAB/tests/$id.sh" ] || die "không có test cho '$id'"
	[ -n "$src" ] || src=$COURSE/src-ex/$id
	[ -d "$src" ] || die "không thấy thư mục $src"
	w=$(mktemp -d "$CACHE/$id.XXXX") || die "không tạo được thư mục tạm"
	TMPS+=("$w")
	cp -r "$src"/. "$w"/
	# file lời giải có dấu //<< //>> vẫn build được (chỉ là chú thích)
	build_dir "$w" || exit 1
	echo "@@STEP vm $KVER"
	qemu_setup
	command -v $QEMU >/dev/null || die "thiếu $QEMU (hãy chạy trong container lab: ./start.sh)"
	[ -r "$VMLINUZ" ] || die "không đọc được $VMLINUZ"
	make_initrd "$w/initrd.gz" "$LAB/tests/$id.sh" "$w"
	echo "\$ $QEMU -kernel vmlinuz-$KVER -initrd initrd.gz ($( [ $KVM = 1 ] && echo KVM || echo TCG, không có KVM nên chậm hơn))"
	log=$w/vm.log
	run_vm "$w/initrd.gz" 0 | sed -u 's/\r$//' | tee "$log" | sed -un '/@@LAB-BOOT-OK/,$p'
	res=$(grep -o '@@RESULT pass=[0-9]* fail=[0-9]*' "$log" | tail -1)
	if [ -z "$res" ]; then
		echo
		echo "Máy ảo dừng giữa chừng (kernel panic, treo, hoặc quá ${TIMEOUT}s). 40 dòng cuối của console:"
		tail -40 "$log"
		echo "@@RESULT pass=0 fail=1 crashed"
		exit 2
	fi
	case $res in *fail=0) exit 0 ;; *) exit 1 ;; esac
}

cmd_shell() {
	check_env
	local dirs=() d w
	for d in "$@"; do
		[ -d "$d" ] || die "không thấy thư mục $d"
		w=$(mktemp -d "$CACHE/sh.XXXX") || die "không tạo được thư mục tạm"
		TMPS+=("$w")
		cp -r "$d"/. "$w"/
		build_dir "$w" || exit 1
		dirs+=("$w")
	done
	w=$(mktemp -d "$CACHE/shell.XXXX") || die "không tạo được thư mục tạm"
	TMPS+=("$w")
	make_initrd "$w/initrd.gz" "" "${dirs[@]}"
	run_vm "$w/initrd.gz" 1
}

case ${1:-} in
info)  cmd_info ;;
build) shift; cmd_build "$@" ;;
test)  shift; cmd_test "$@" ;;
shell) shift; cmd_shell "$@" ;;
*) sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; exit 1 ;;
esac
