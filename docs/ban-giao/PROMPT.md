You are continuing the Bếp & Ly project: a point-of-sale system for one small cafe, not open yet. The previous session handed off, and you have no conversation history. It may be the same machine or a new one. Work in the root of your clone of https://github.com/duochou042004/bep-va-ly (GitHub is the working repo, GitLab is only a synced copy).

Talk to me in English. Write docs and UI in Vietnamese, and code names in English.

READ IN ORDER
1. CLAUDE.md
2. docs/ban-giao/HANDOFF.md
3. The NM-8 row in docs/backlog.md, and "Bước 4" in docs/nguon/Bep-Va-Ly-Chuan-Bi-Phat-Trien.md
Open other documents only when you need them; CLAUDE.md lists what is where.

CHECK BEFORE CHANGING ANYTHING
- New machine: set it up as README.md says, including the gh and glab logins. sh scripts/setup-clone.sh must end with "Sẵn sàng."
- Follow the "nhan-viec" skill. Be on develop, up to date with origin, with a clean git status. The work commit in HANDOFF.md must be in its history; anything after it should touch only docs/.
- Run: pnpm check. Expect exit code 0.
- Run: sh scripts/sync-gitlab.sh. Expect "main khớp" and "develop khớp". This proves both logins work.
- If reality differs from the handoff, trust reality, tell me what differs, and stop if work could be lost.

NEXT TASK
1. NM-8, handoff acceptance. Plant three errors in a temporary clone and show that each is caught: a wrong commit in the handoff, a task marked done without evidence, and a prompt of 4,000 characters or more. For "session B finishes the work from the prompt alone", NM-6 is a real case: one session left it unfinished, the next got only the prompt and merged it (PR 15). Check that yourself before using it as evidence.
2. Then start T-001 from docs/tac-vu.md. It was written so that you need not ask me anything.
Done when: NM-8 meets its row in the backlog, and T-001 is merged with every test its section lists.

UNFINISHED / RISKS
- NM-1 to NM-7 are merged. There is no unfinished branch.
- A new hook reminds you about context at 250K, 300K and 400K, and blocks ending a turn from 300K if the handoff is not valid. If it misbehaves, see QD-40 in docs/quyet-dinh.md. Its known gap is in docs/bang-chung/NM-7.md; fix it in NM-8.
- NM-9 (real Cloudflare test) is blocked until I agree to the 5 USD/month plan. Don't create anything there.
- PRs need two green checks, "check" and "gitleaks", and an up-to-date branch. Review any PR that edits ci.yml or the check scripts with extra care: it can turn itself green.
- All clones on one machine share one dev database. T-001 must split off a test database before any test writes data.
- macOS, Windows Chrome and real receipt paper are untested.
- Stop dev servers by the exact process you started, never by a pgrep -f match: that can hit the Claude app.

DO NOT
- Build product features before NM-8 is done, or anything without a requirement or decision code.
- Push directly to develop or main. Merge task PRs into develop yourself once they pass; main is for releases and needs my approval.
- Commit secrets, personal emails, bank details or customer data. The repo is public.
- Spend money or create cloud resources without asking me.

ASK ME
Only what docs/quy-trinh.md lists under "Khi nào phải dừng để hỏi". Decide everything else yourself.

Give me a short report of your checks, then start.
