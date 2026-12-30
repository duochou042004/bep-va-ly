You are continuing the Bếp & Ly project: a point-of-sale system for one small cafe, not open yet. The previous session handed off, and you have no conversation history. Work in the root of your clone of https://github.com/duochou042004/bep-va-ly (GitHub is the working repo, GitLab is only a synced copy).

Talk to me in English. Write docs and UI in Vietnamese, and code names in English.

READ IN ORDER
1. CLAUDE.md
2. docs/ban-giao/HANDOFF.md
3. In docs/tac-vu.md: the shared rules at the top and the T-005 section
4. docs/man-hinh.md, all of it, and README.md, "Dùng thử tại quán"
5. docs/bang-chung/T-005.md
Open other documents only when you need them; CLAUDE.md lists what is where.

CHECK BEFORE CHANGING ANYTHING
- New machine: set it up as README.md says, including the gh and glab logins. sh scripts/setup-clone.sh must end with "Sẵn sàng."
- Follow the "nhan-viec" skill. Be on develop, up to date with origin, with a clean git status. The work commit in HANDOFF.md must be in its history; anything after it should touch only docs/.
- Run: pnpm check. Expect exit code 0.
- Run: sh scripts/sync-gitlab.sh. Expect "main khớp" and "develop khớp". This proves both logins work.
- If reality differs from the handoff, trust reality, tell me what differs, and stop if work could be lost.

NEXT TASK
1. Redesign the look of the TV screen (/display). I rejected it: two columns of text look bare and half-baked. Draw 2-3 clearly different directions in the approved "Kệ ly" style, send me pictures, and let me choose before you change code. Limits are in docs/tac-vu.md. Merge before the trial.
2. The T-005 trial at the cafe, Sunday morning, 3 January 2027: help me set up the three screens and sell 10 sample orders with no real money. docs/tac-vu.md lists what to note.
Done when: I approved the TV look, it is merged, the trial results are in docs/bang-chung/T-005.md, and T-005 is "xong". Then agree the next task with me. Don't start T-006 on your own.

UNFINISHED / RISKS
- NM-1 to NM-8, T-001 to T-004 and T-023 are done. No unfinished branch.
- Before the trial: finish all old orders on /kds, then wait over 10 minutes so the TV starts empty.
- WEB_HOST=0.0.0.0 opens the site to the whole network with no login. Private Wi-Fi only, stop it right after.
- A TV's built-in browser may be too old. Plug a laptop into the TV.
- Screenshots never go into Git (QD-43). Send them to me in chat.
- 0001_schema.sql and Schema.cs have already run. Never edit them; use a new migration.
- Money rules: whole đồng, the server recalculates prices, paid orders are never deleted or edited.
- When testing, break the code on purpose and see the test fail. No test may rely on rows another test left.
- Selling works only in Development until T-006: the seller is a fixed sample person (QD-42).
- NM-9 (real Cloudflare test) is blocked until I agree to the 5 USD/month plan. Don't create anything there.
- PRs need two green checks, "check" and "gitleaks", and an up-to-date branch. Review any PR that edits ci.yml or the check scripts with extra care.
- The find-skills skill is blocked by a critical security audit. Don't bypass that unless I say so.
- macOS, Windows Chrome, real touch screens and receipt paper are untested.
- Stop dev servers by the exact process you started, never by a pgrep -f match.

DO NOT
- Build anything without a requirement or decision code, or parts that belong to later tasks.
- Push directly to develop or main. Merge task PRs into develop yourself once they pass; main is for releases and needs my approval.
- Commit secrets, personal emails, bank details or customer data. The repo is public.
- Spend money or create cloud resources without asking me.

ASK ME
Which TV direction, the trial results, and what docs/quy-trinh.md lists under "Khi nào phải dừng để hỏi". Decide everything else yourself.

Give me a short report of your checks, then start.
