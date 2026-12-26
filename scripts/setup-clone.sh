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

case "$(git config user.email)" in
  *@users.noreply.github.com) ;;
  *) echo "CHÚ Ý: repo công khai, email commit hiện không phải noreply. Đặt lại bằng:"
     echo "  git config user.email <id>+<tên>@users.noreply.github.com" ;;
esac
[ -n "$may" ] && echo "Container: $may"
if [ -n "$thieu" ]; then echo "THIẾU:$thieu" >&2; exit 1; fi
echo "Sẵn sàng."
