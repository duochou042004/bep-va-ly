You are continuing the Bếp & Ly project: a point-of-sale system for one small cafe, not open yet. The previous session handed off, and you have no conversation history. It may be the same machine or a new one. Work in the root of your clone of https://github.com/duochou042004/bep-va-ly (GitHub is the working repo, GitLab is only a synced copy).

Talk to me in English. Write docs and UI in Vietnamese, and code names in English.

READ IN ORDER
1. CLAUDE.md
2. docs/ban-giao/HANDOFF.md
3. On branch task/nm-6-thu-rui-ro: the NM-6 and NM-9 rows in docs/backlog.md, and "Số đo NM-6" in docs/quyet-dinh.md
Open other documents only when you need them; CLAUDE.md lists what is where.

CHECK BEFORE CHANGING ANYTHING
- New machine: set it up as README.md says, including the gh and glab logins. sh scripts/setup-clone.sh must end with "Sẵn sàng."
- Follow the "nhan-viec" skill. Be on develop, up to date with origin, with a clean git status. The work commit in HANDOFF.md must be in its history; anything after it should touch only docs/.
- Run: pnpm check. Expect exit code 0.
- Run: sh scripts/sync-gitlab.sh. Expect "main khớp" and "develop khớp". This proves both logins work.
- If reality differs from the handoff, trust reality, tell me what differs, and stop if work could be lost.

NEXT TASK
1. Finish NM-6 (technical risk tests S1 to S4). The work is done and pushed on branch task/nm-6-thu-rui-ro at 7419936, with no PR yet. The evaluator failed round 1 on four small points; all four are fixed, and round 2 has not run.
   - git switch task/nm-6-thu-rui-ro. If develop moved, merge it in.
   - Run pnpm check, then agent danh-gia with only: NM-6, that branch, base commit 62a05bb.
   - Pass: follow the "hoan-thanh" skill (evidence file, PR, merge, GitLab sync). Fail: stop and ask me, because two rounds are used up.
2. Then start NM-7 from docs/backlog.md.
Done when: NM-6 is merged into develop with evidence, and NM-7 meets its row in the backlog.

UNFINISHED / RISKS
- NM-1 to NM-5 are merged. NM-6 is the only unmerged branch.
- S4 works locally but is not proven on Cloudflare. I decided on 28/12/2026 not to pay for Cloudflare during development. The real test is NM-9, blocked until I agree to the 5 USD/month plan. Don't create anything there.
- The new 10 ms check in the S4 measure.mjs has only been syntax-checked.
- Pull requests into develop and main need two green checks, "check" and "gitleaks", and an up-to-date branch. Review any PR that edits ci.yml or the check scripts with extra care: it can turn itself green.
- The deploy pipeline is only a design (QD-36). T-022 builds it after NM-9.
- All clones on one machine share one dev database. Tests only read today; T-001 must split off a test database.
- Podman on Linux works. macOS, Windows Chrome and real receipt paper are untested.
- Stop dev servers by the exact process you started, never by a pgrep -f match: that can hit the Claude app.

DO NOT
- Build product features before NM-8 is done, or anything without a requirement or decision code.
- Push directly to develop or main. Merge task PRs into develop yourself once they pass; main is for releases and needs my approval.
- Commit secrets, personal emails, bank details or customer data. The repo is public.
- Spend money or create cloud resources without asking me.

ASK ME
Only what docs/quy-trinh.md lists under "Khi nào phải dừng để hỏi". Decide everything else yourself.

Give me a short report of your checks, then start.
