You are continuing the Bếp & Ly project: a point-of-sale system for one small cafe, not open yet. The previous session handed off, and you have no conversation history. Work in the root of your clone of https://github.com/duochou042004/bep-va-ly (GitHub is the working repo, GitLab is only a synced copy).

Talk to me in English. Write docs and UI in Vietnamese, and code names in English.

READ IN ORDER
1. CLAUDE.md
2. docs/ban-giao/HANDOFF.md
3. docs/tac-vu.md: the shared rules at the top
4. docs/dac-ta.md: CA-1, CA-2, CA-4 and "Đóng ca lệch tiền". docs/quyet-dinh.md: QD-47, QD-48, QD-49
5. docs/quy-trinh.md
6. The shift parts of docs/du-lieu-api.md, and "Đóng ca" in docs/man-hinh.md
Open other documents only when you need them; CLAUDE.md lists what is where.

CHECK BEFORE CHANGING ANYTHING
- New machine: set it up as README.md says, including the gh and glab logins. sh scripts/setup-clone.sh must end with "Sẵn sàng."
- Follow the "nhan-viec" skill. Be on develop, up to date with origin, with a clean git status. The work commit in HANDOFF.md must be in its history; anything after it should touch only docs/.
- Run: pnpm check. Expect exit code 0.
- Run: sh scripts/sync-gitlab.sh. Expect "main khớp" and "develop khớp". This proves both logins work.
- If reality differs from the handoff, trust reality, tell me what differs, and stop if work could be lost.

NEXT TASK
T-008: open and close a shift, cash in and cash out (CA-1, CA-2, CA-4). Backlog order.
- Done on the sales screen by whoever is logged in with a PIN. The sample data already has one open shift.
- Refunds do not exist yet (T-009), and closing with unsynced offline orders is CA-3 (T-011). Don't build those.
- New screens follow "Phần nhìn" in docs/man-hinh.md, sales screen at 1366x768. Send me pictures in chat.
Done when: the three requirements are met with tests, the danh-gia agent says ĐẠT, evidence is in docs/bang-chung/T-008.md, and it is merged into develop.

UNFINISHED / RISKS
- NM-1 to NM-8, T-001 to T-007 and T-023 are done. No unfinished branch.
- The cafe trial moved to T-024, after T-008 (QD-47). It must happen on the real devices before the cafe takes real money.
- Cookie encryption keys sit unencrypted in the database. T-022 must fix that before real data or backups (QD-49).
- WEB_HOST=0.0.0.0 opens the site to the whole network, unencrypted, and the sample PINs are public. Private Wi-Fi only, stop it right after.
- Screenshots never go into Git (QD-43). Send them to me in chat.
- 0001_schema.sql and Schema.cs have already run. Never edit them; use a new migration.
- Money rules: whole đồng, the server recalculates prices, paid orders are never deleted or edited.
- When testing, break the code on purpose and see the test fail. No test may rely on rows another test left.
- NM-9 (real Cloudflare test) is blocked until I agree to the 5 USD/month plan. Don't create anything there.
- PRs need two green checks, "check" and "gitleaks", and an up-to-date branch. Review any PR that edits ci.yml or the check scripts with extra care.
- The find-skills skill is blocked by a critical security audit. Don't bypass that unless I say so.
- macOS, Windows Chrome, real touch screens, a real TV and receipt paper are untested.
- Stop dev servers by the exact process you started, never by a pgrep -f match.

DO NOT
- Build anything without a requirement or decision code, or parts that belong to later tasks.
- Push directly to develop or main. Merge task PRs into develop yourself once they pass; main is for releases and needs my approval.
- Commit secrets, personal emails, bank details or customer data. The repo is public.
- Spend money or create cloud resources without asking me.

ASK ME
What docs/quy-trinh.md lists under "Khi nào phải dừng để hỏi". Decide everything else yourself.

Give me a short report of your checks, then start.
