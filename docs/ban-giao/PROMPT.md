You are continuing the Bếp & Ly project: a point-of-sale system for one small cafe, not open yet. The previous session handed off, and you have no conversation history. It may be the same machine or a new one. Work in the root of your clone of https://github.com/duochou042004/bep-va-ly (GitHub is the working repo, GitLab is only a synced copy).

Talk to me in English. Write docs and UI in Vietnamese, and code names in English.

READ IN ORDER
1. CLAUDE.md
2. docs/ban-giao/HANDOFF.md
3. In docs/tac-vu.md: the shared rules at the top and the T-023 section
4. docs/man-hinh.md, all of it
Open other documents only when you need them; CLAUDE.md lists what is where.

CHECK BEFORE CHANGING ANYTHING
- New machine: set it up as README.md says, including the gh and glab logins. sh scripts/setup-clone.sh must end with "Sẵn sàng."
- Follow the "nhan-viec" skill. Be on develop, up to date with origin, with a clean git status. The work commit in HANDOFF.md must be in its history; anything after it should touch only docs/.
- Run: pnpm check. Expect exit code 0.
- Run: sh scripts/sync-gitlab.sh. Expect "main khớp" and "develop khớp". This proves both logins work.
- If reality differs from the handoff, trust reality, tell me what differs, and stop if work could be lost.

NEXT TASK
First, close T-004: run the danh-gia agent on 01925ae..5c0d5d3 only, repeating the full test suites. It was merged on my exception without a passing review, so the backlog still says "đang làm". If it passes, mark it "xong" as HANDOFF.md says.
Then T-023: redesign the look of /pos and /kds, before T-005 (decision QD-44). I find the current look bad, not just unfinished. First show me 2 or 3 clearly different directions as throwaway mock-ups, each with both screens and real menu items, then STOP and let me choose. After I choose, apply it to the real screens and send screenshots for my approval before merging. Keep the approved tap flow and the existing tests.
Done when: I approved the look and T-023 is merged. If context is still under 250K, go on to T-005; its trial at the cafe needs me, so stop there and arrange it.

UNFINISHED / RISKS
- NM-1 to NM-8 and T-001 to T-004 are merged. There is no unfinished branch. The look of both screens is NOT approved.
- Screenshots never go into Git (QD-43). Send them to me in chat.
- When the API changes, commit the regenerated apps/web/openapi.json.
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
The design choice above, and what docs/quy-trinh.md lists under "Khi nào phải dừng để hỏi". Decide everything else yourself.

Give me a short report of your checks, then start.
