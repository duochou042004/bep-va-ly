You are continuing the Bếp & Ly project: a point-of-sale system for one small cafe, not open yet. The previous session handed off, and you have no conversation history. It may be the same machine or a new one. Work in the root of your clone of https://github.com/duochou042004/bep-va-ly (GitHub is the working repo, GitLab is only a synced copy).

Talk to me in English. Write docs and UI in Vietnamese, and code names in English.

READ IN ORDER
1. CLAUDE.md
2. docs/ban-giao/HANDOFF.md
3. In docs/tac-vu.md: the shared rules at the top and the T-003 section
4. docs/man-hinh.md
5. "Dữ liệu trên máy bán hàng" in docs/kien-truc.md, and "Trạng thái máy bán hàng", "Tạo đơn" and "Mã lỗi" in docs/du-lieu-api.md
Open other documents only when you need them; CLAUDE.md lists what is where.

CHECK BEFORE CHANGING ANYTHING
- New machine: set it up as README.md says, including the gh and glab logins. sh scripts/setup-clone.sh must end with "Sẵn sàng."
- Follow the "nhan-viec" skill. Be on develop, up to date with origin, with a clean git status. The work commit in HANDOFF.md must be in its history; anything after it should touch only docs/.
- Run: pnpm check. Expect exit code 0.
- Run: sh scripts/sync-gitlab.sh. Expect "main khớp" and "develop khớp". This proves both logins work.
- If reality differs from the handoff, trust reality, tell me what differs, and stop if work could be lost.

NEXT TASK
T-003: the POS screen at /pos: pick items, take cash, plus GET /api/pos/state. Requirements BH-1, BH-3, BH-5, BH-7, decisions QD-29 and QD-30. T-002 already provides POST /api/orders and PUT /api/orders/{id}/confirmation.
Do the visual design steps in docs/man-hinh.md before the first screen. This is the first real UI, so send me screenshots.
Done when: T-003 is merged with every test its section lists. If context is still under 250K, go on to T-004.

UNFINISHED / RISKS
- NM-1 to NM-8, T-001 and T-002 are merged. There is no unfinished branch.
- 0001_schema.sql and Schema.cs have already run. Never edit them; change tables or grants with a new migration.
- Money rules: whole đồng, the server recalculates prices, paid orders are never deleted or edited.
- When testing, break the code on purpose and see the test fail. API tests run in an order that changes with the build path, so no test may rely on rows another test left.
- Selling works only in Development until T-006: the seller is a fixed sample person (QD-42).
- NM-9 (real Cloudflare test) is blocked until I agree to the 5 USD/month plan. Don't create anything there.
- PRs need two green checks, "check" and "gitleaks", and an up-to-date branch. Review any PR that edits ci.yml or the check scripts with extra care: it can turn itself green.
- The find-skills skill is not installed: its installer blocks it over a critical security audit. Don't bypass that unless I say so.
- macOS, Windows Chrome and real receipt paper are untested.
- Stop dev servers by the exact process you started, never by a pgrep -f match: that can hit the Claude app.

DO NOT
- Build anything without a requirement or decision code, or parts that belong to later tasks.
- Push directly to develop or main. Merge task PRs into develop yourself once they pass; main is for releases and needs my approval.
- Commit secrets, personal emails, bank details or customer data. The repo is public.
- Spend money or create cloud resources without asking me.

ASK ME
Only what docs/quy-trinh.md lists under "Khi nào phải dừng để hỏi". Decide everything else yourself.

Give me a short report of your checks, then start.
