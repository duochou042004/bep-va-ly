#!/bin/sh
# Chuẩn bị một bản clone mới. Chạy lại nhiều lần cũng không sao.
set -e
cd "$(git rev-parse --show-toplevel)"
git config core.hooksPath .githooks
git remote get-url gitlab >/dev/null 2>&1 || git remote add gitlab https://gitlab.com/duochou042004/bep-va-ly.git

thieu=""
for c in git node pnpm dotnet gh glab gitleaks; do
  command -v "$c" >/dev/null 2>&1 || thieu="$thieu $c"
done
if command -v docker >/dev/null 2>&1; then may=docker
elif command -v podman >/dev/null 2>&1; then may=podman
else may=""; thieu="$thieu docker-hoặc-podman"; fi
[ -n "$may" ] && echo "Container: $may"
if [ -n "$thieu" ]; then echo "THIẾU:$thieu. Cài rồi chạy lại script này." >&2; exit 1; fi

# Repo công khai: email commit phải là noreply. Chỉ đặt cho riêng repo này.
la_noreply() { case "$(git config user.email)" in *@users.noreply.github.com) return 0 ;; *) return 1 ;; esac; }
if ! la_noreply; then
  e=$(gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"' 2>/dev/null) || e=""
  case "$e" in *@users.noreply.github.com) git config user.email "$e" ;; esac
fi
if ! la_noreply; then
  echo "Chưa đặt được email noreply. Chạy 'gh auth login' rồi chạy lại script này." >&2
  exit 1
fi
echo "Sẵn sàng."
