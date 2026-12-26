#!/bin/sh
# Đẩy main, develop và tag từ GitHub sang GitLab. Không push ép.
set -e
cd "$(git rev-parse --show-toplevel)"
git fetch --quiet --tags origin main develop
git push gitlab refs/remotes/origin/main:refs/heads/main refs/remotes/origin/develop:refs/heads/develop
git push gitlab --tags
for b in main develop; do
  a=$(git rev-parse "refs/remotes/origin/$b")
  g=$(git ls-remote gitlab "refs/heads/$b" | cut -f1)
  [ "$a" = "$g" ] || { echo "LỆCH $b: GitHub $a, GitLab $g" >&2; exit 1; }
  echo "$b khớp: $a"
done
