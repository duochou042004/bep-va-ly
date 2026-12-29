#!/bin/bash
# Để Wrangler 4.177 dùng được Podman 5.8 khi build. Hai chỗ lệch với Docker:
# cờ --provenance không có trong Podman, và Dockerfile được gửi qua socket mà Podman không mở lại được bằng /dev/stdin.
set -o pipefail
args=()
for a in "$@"; do [[ $a == --provenance* ]] || args+=("$a"); done
if [[ $1 == build ]]; then cat | podman "${args[@]}"; else exec podman "${args[@]}"; fi
