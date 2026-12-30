You are continuing the Bếp & Ly project: a point-of-sale system for one small cafe, not open yet. The previous session handed off, and you have no conversation history. Work in the root of your clone of https://github.com/duochou042004/bep-va-ly (GitHub is the working repo, GitLab is only a synced copy).

Talk to me in English. Write docs and UI in Vietnamese, and code names in English.

READ IN ORDER
1. CLAUDE.md
2. docs/ban-giao/HANDOFF.md
3. In docs/tac-vu.md: the shared rules at the top and the T-005 section
4. README.md, the section "Dùng thử tại quán"
5. docs/bang-chung/T-005.md
Open other documents only when you need them; CLAUDE.md lists what is where.

CHECK BEFORE CHANGING ANYTHING
- New machine: set it up as README.md says, including the gh and glab logins. sh scripts/setup-clone.sh must end with "Sẵn sàng."
- Follow the "nhan-viec" skill. Be on develop, up to date with origin, with a clean git status. The work commit in HANDOFF.md must be in its history; anything after it should touch only docs/.
- Run: pnpm check. Expect exit code 0.
- Run: sh scripts/sync-gitlab.sh. Expect "main khớp" and "develop khớp". This proves both logins work.
- If reality differs from the handoff, trust reality, tell me what differs, and stop if work could be lost.

NEXT TASK
The T-005 trial at the cafe, Sunday morning, 3 January 2027. The software (TV screen /display, auto-complete of ready orders) is merged. Help me set up the three screens, sell 10 sample orders with no real money, and note: taps per order, mis-taps, time for an order to reach the KDS, and whether the TV numbers are readable from a distance.
Done when: the results are in docs/bang-chung/T-005.md, T-005 is "xong", and its section in docs/tac-vu.md is removed. Then agree the next task with me; the backlog says T-006.
If it is before the trial, ask me what I want. Don't start T-006 on your own.

UNFINISHED / RISKS
- NM-1 to NM-8, T-001 to T-004 and T-023 are done. No unfinished branch. I got screenshots of the TV and the small T-023 changes but have not commented on them yet.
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
The trial results, and what docs/quy-trinh.md lists under "Khi nào phải dừng để hỏi". Decide everything else yourself.

Give me a short report of your checks, then start.
