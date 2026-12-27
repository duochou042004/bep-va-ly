You are continuing the Bếp & Ly project: a point-of-sale system for one small cafe, not open yet. The previous session handed off, and you have no conversation history. This is probably a new device. Work in the root of your clone of https://github.com/duochou042004/bep-va-ly (GitHub is the working repo, GitLab is only a synced copy).

Talk to me in English. Write docs and UI in Vietnamese, and code names in English.

READ IN ORDER
1. CLAUDE.md
2. docs/ban-giao/HANDOFF.md
3. The NM-6 row in docs/backlog.md
Open other documents only when you need them; CLAUDE.md lists what is where.

CHECK BEFORE CHANGING ANYTHING
- Set up the machine as README.md says, including the gh and glab logins. sh scripts/setup-clone.sh must end with "Sẵn sàng."
- Follow the "nhan-viec" skill. Be on develop, up to date with origin, with a clean git status. The work commit in HANDOFF.md must be in its history; anything after it should touch only docs/.
- Run: pnpm check. Expect exit code 0.
- Run: sh scripts/sync-gitlab.sh. Expect "main khớp" and "develop khớp". This proves both logins work.
- If reality differs from the handoff, trust reality, tell me what differs, and stop if work could be lost.

NEXT TASK
NM-6: technical risk tests S1 to S4. Questions and pass thresholds are in docs/van-hanh.md, section "Thử rủi ro kỹ thuật".
Start by creating branch task/nm-6-thu-rui-ro from develop. Then:
1. S1: sell offline, then sync. 200 orders with random network cuts and lost responses. None lost, none doubled, and each order has only one preparation path (QD-30, docs/kien-truc.md).
2. S2: 80mm Vietnamese receipt rendered to an image, all accents correct with long names. Real paper stays "chưa kiểm chứng".
3. S3: an HTTPS page calling localhost in current Chrome. Permission asked once, kept after a restart, still works offline.
4. S4: Cloudflare Containers. Prepare it, then ask me before creating any resource. Cap: 10 USD.
Keep test code in spikes/, separate from product code. Write measurements and conclusions in docs/quyet-dinh.md.
Done when: every test has measurements and a conclusion, and the evaluator agent passes the task.

UNFINISHED / RISKS
- No unfinished code. NM-1 to NM-5 are merged.
- Pull requests into develop and main need two green checks, "check" and "gitleaks", and an up-to-date branch. Review any PR that edits ci.yml or the check scripts with extra care: it can turn itself green.
- The deploy pipeline is only a design (QD-36). T-022 builds it after S4.
- All clones on one machine share one dev database. Tests only read today; T-001 must split off a test database.
- Podman and macOS are untested.
- Stop dev servers by the exact process you started, never by a pgrep -f match: that can hit the Claude app.

DO NOT
- Build product features before NM-8 is done, or anything without a requirement or decision code.
- Push directly to develop or main. Merge task PRs into develop yourself once they pass; main is for releases and needs my approval.
- Commit secrets, personal emails, bank details or customer data. The repo is public.
- Spend money or create cloud resources without asking me.

ASK ME
Only what docs/quy-trinh.md lists under "Khi nào phải dừng để hỏi". Decide everything else yourself.

Give me a short report of your checks, then start.
