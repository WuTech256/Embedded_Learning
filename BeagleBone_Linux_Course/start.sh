#!/usr/bin/env bash
# Mở khóa học kèm lab build/chạy driver thật.
#   ./start.sh                     mở http://localhost:8000 (lần đầu tải image Docker vài phút)
#   ./start.sh test bt03 [DIR]     chạy test bài bt03 với code trong DIR (mặc định: lời giải)
#   ./start.sh shell [DIR]         build DIR rồi mở shell trong máy ảo để tự insmod
#   ./start.sh info                xem kernel/QEMU/KVM
set -eu
cd "$(dirname "$0")"
PORT=${PORT:-8000}
IMAGE=ldd-bbb-lab

# Đã ở trong container lab (Codespaces/devcontainer): chạy thẳng.
if [ -n "${LAB_IN_CONTAINER:-}" ]; then
	if [ $# -eq 0 ]; then exec python3 lab/server.py --port "$PORT"; fi
	exec bash lab/lab.sh "$@"
fi

if ! command -v docker >/dev/null 2>&1; then
	cat <<MSG
Chưa có Docker. Có 3 cách:
  1. Cài Docker (Linux: https://docs.docker.com/engine/install/ ,
     Windows/macOS: Docker Desktop https://www.docker.com/products/docker-desktop/ ), rồi chạy lại ./start.sh
  2. Mở repo trên GitHub Codespaces (Code → Codespaces → Create), không cần cài gì.
  3. Chỉ học với board ảo trong trình duyệt: mở file index.html (không build thật được).
MSG
	exit 1
fi
if ! docker info >/dev/null 2>&1; then
	echo "Docker chưa chạy (hoặc user chưa có quyền: sudo usermod -aG docker \$USER rồi đăng nhập lại)."
	exit 1
fi

if docker image inspect "$IMAGE" >/dev/null 2>&1; then
	docker build -q -t "$IMAGE" lab >/dev/null
else
	echo ">> Lần đầu: tạo image $IMAGE (Debian 13 + kernel headers + QEMU, tải khoảng 400 MB, vài phút)..."
	docker build -t "$IMAGE" lab
fi

RUN=(docker run --rm -v "$PWD":/course)
[ -t 0 ] && RUN+=(-it) || RUN+=(-i)
if [ -e /dev/kvm ]; then RUN+=(--device /dev/kvm); fi

if [ $# -gt 0 ]; then
	# Thư mục code của bạn (nếu có) được mount chỉ-đọc vào /work
	ARGS=("$@") d=
	case $1 in
	test)  if [ $# -ge 3 ]; then d=$3; ARGS=(test "$2" /work); fi ;;
	shell) if [ $# -ge 2 ]; then d=$2; ARGS=(shell /work); fi ;;
	esac
	if [ -n "$d" ]; then
		[ -d "$d" ] || { echo "Không thấy thư mục $d"; exit 1; }
		RUN+=(-v "$(cd "$d" && pwd)":/work:ro)
	fi
	exec "${RUN[@]}" "$IMAGE" bash lab/lab.sh "${ARGS[@]}"
fi

URL=http://localhost:$PORT/
( for _ in $(seq 60); do
	if curl -fs "${URL}api/ping" >/dev/null 2>&1; then
		{ command -v xdg-open && xdg-open "$URL"; } >/dev/null 2>&1 || { command -v open >/dev/null && open "$URL"; } || true
		break
	fi
	sleep 1
done ) &
echo ">> Mở $URL (Ctrl+C để dừng)"
exec "${RUN[@]}" -p "127.0.0.1:$PORT:8000" "$IMAGE"
