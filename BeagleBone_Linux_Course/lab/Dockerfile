# Môi trường lab: Debian 13 (trixie), kernel 6.12 + headers cùng phiên bản,
# QEMU để khởi động chính kernel đó và nạp module bạn build.
FROM debian:trixie
ENV DEBIAN_FRONTEND=noninteractive LAB_IN_CONTAINER=1 LAB_HOST=0.0.0.0
RUN set -eux; \
    arch="$(dpkg --print-architecture)"; \
    case "$arch" in \
      amd64) qemu=qemu-system-x86 ;; \
      arm64) qemu=qemu-system-arm ;; \
      *) echo "Chưa hỗ trợ kiến trúc $arch"; exit 1 ;; \
    esac; \
    apt-get update; \
    apt-get install -y --no-install-recommends \
      build-essential bc bison flex libelf-dev kmod cpio gzip \
      busybox-static python3 device-tree-compiler \
      "linux-image-$arch" "linux-headers-$arch" "$qemu"; \
    rm -rf /var/lib/apt/lists/*; \
    ls /lib/modules/*/build/Makefile /boot/vmlinuz-*
WORKDIR /course
EXPOSE 8000
CMD ["python3", "lab/server.py"]
