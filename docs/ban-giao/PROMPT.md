You are continuing the Bếp & Ly project: a point-of-sale system for one small cafe, not open yet. The previous session handed off, and you have no conversation history. It may be the same machine or a new one. Work in the root of your clone of https://github.com/duochou042004/bep-va-ly (GitHub is the working repo, GitLab is only a synced copy).

Talk to me in English. Write docs and UI in Vietnamese, and code names in English.

READ IN ORDER
1. CLAUDE.md
2. docs/ban-giao/HANDOFF.md
3. In docs/tac-vu.md: the shared rules at the top and the T-005 section
4. docs/man-hinh.md, all of it
Open other documents only when you need them; CLAUDE.md lists what is where.

CHECK BEFORE CHANGING ANYTHING
- New machine: set it up as README.md says, including the gh and glab logins. sh scripts/setup-clone.sh must end with "Sẵn sàng."
- Follow the "nhan-viec" skill. Be on develop, up to date with origin, with a clean git status. The work commit in HANDOFF.md must be in its history; anything after it should touch only docs/.
- Run: pnpm check. Expect exit code 0.
- Run: sh scripts/sync-gitlab.sh. Expect "main khớp" and "develop khớp". This proves both logins work.
- If reality differs from the handoff, trust reality, tell me what differs, and stop if work could be lost.

NEXT TASK
First, T-023 (new look of /pos and /kds). It is finished on task/t-023-phan-nhin (PR 27) and I approved the screenshots, but it is NOT merged: danh-gia failed it three times, and the fix limit is used up. The last failure was one wrong number in docs/man-hinh.md, fixed in e47d334 but not reviewed again. Ask me: one more review of a67bd65..e47d334 only, or merge on my exception? Do not merge before I answer. Then update the branch from develop, record the result, mark it "xong", merge and sync GitLab.
Then T-005: the TV call screen and auto-complete, in the new look. Its trial at the cafe needs me, so finish the software, then stop and arrange it.
Done when: T-023 is merged, and T-005 is merged with the trial arranged.

UNFINISHED / RISKS
- NM-1 to NM-8 and T-001 to T-004 are done and merged. The only unfinished branch is task/t-023-phan-nhin. Its evidence file lists small changes made after I approved the screenshots; show me those.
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
The T-023 question above, and what docs/quy-trinh.md lists under "Khi nào phải dừng để hỏi". Decide everything else yourself.

Give me a short report of your checks, then start.
