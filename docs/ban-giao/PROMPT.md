You are continuing the Bếp & Ly project: a point-of-sale system for one small cafe, not open yet. The previous session handed off, and you have no conversation history. It may be the same machine or a new one. Work in the root of your clone of https://github.com/duochou042004/bep-va-ly (GitHub is the working repo, GitLab is only a synced copy).

Talk to me in English. Write docs and UI in Vietnamese, and code names in English.

READ IN ORDER
1. CLAUDE.md
2. docs/ban-giao/HANDOFF.md
3. In docs/tac-vu.md: the shared rules at the top and the T-004 section
4. docs/man-hinh.md: "KDS", "Chuẩn giao diện", "Phần nhìn"
5. "Trạng thái đơn", "Mất phản hồi mà đã in phiếu" and "Realtime" in docs/kien-truc.md, and "Đơn đang làm", "Mã lỗi" and "Sự kiện realtime" in docs/du-lieu-api.md
Open other documents only when you need them; CLAUDE.md lists what is where.

CHECK BEFORE CHANGING ANYTHING
- New machine: set it up as README.md says, including the gh and glab logins. sh scripts/setup-clone.sh must end with "Sẵn sàng."
- Follow the "nhan-viec" skill. Be on develop, up to date with origin, with a clean git status. The work commit in HANDOFF.md must be in its history; anything after it should touch only docs/.
- Run: pnpm check. Expect exit code 0.
- Run: sh scripts/sync-gitlab.sh. Expect "main khớp" and "develop khớp". This proves both logins work.
- If reality differs from the handoff, trust reality, tell me what differs, and stop if work could be lost.

NEXT TASK
T-004: the kitchen screen (KDS) at /kds with realtime updates. Requirements KD-1 and KD-3, decision QD-30. An order sold at /pos must show within 2 seconds, and items or whole orders can be marked done and undone. Include the small /pos fix listed in the T-004 section. Send me screenshots.
Done when: T-004 is merged with every test its section lists. If context is still under 250K, go on to T-005; its trial at the cafe needs me, so stop there and arrange it.

UNFINISHED / RISKS
- NM-1 to NM-8 and T-001 to T-003 are merged. There is no unfinished branch.
- The look of /pos is NOT approved: I find it raw and treat it as a working draft. The tap flow is approved. Reuse the look for now; do not start a redesign unless I ask.
- Screenshots never go into Git (QD-43). Send them to me in chat.
- When the API changes, commit the regenerated apps/web/openapi.json.
- 0001_schema.sql and Schema.cs have already run. Never edit them; change tables or grants with a new migration.
- Money rules: whole đồng, the server recalculates prices, paid orders are never deleted or edited.
- When testing, break the code on purpose and see the test fail. API tests run in an order that changes with the build path, so no test may rely on rows another test left.
- Selling works only in Development until T-006: the seller is a fixed sample person (QD-42).
- NM-9 (real Cloudflare test) is blocked until I agree to the 5 USD/month plan. Don't create anything there.
- PRs need two green checks, "check" and "gitleaks", and an up-to-date branch. Review any PR that edits ci.yml or the check scripts with extra care: it can turn itself green.
- The find-skills skill is not installed: its installer blocks it over a critical security audit. Don't bypass that unless I say so.
- macOS, Windows Chrome, real touch screens and receipt paper are untested.
- Stop dev servers by the exact process you started, never by a pgrep -f match: that can hit the Claude app.

DO NOT
- Build anything without a requirement or decision code, or parts that belong to later tasks.
- Push directly to develop or main. Merge task PRs into develop yourself once they pass; main is for releases and needs my approval.
- Commit secrets, personal emails, bank details or customer data. The repo is public.
- Spend money or create cloud resources without asking me.

ASK ME
Only what docs/quy-trinh.md lists under "Khi nào phải dừng để hỏi". Decide everything else yourself.

Give me a short report of your checks, then start.
