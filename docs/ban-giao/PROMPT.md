You are continuing the Bếp & Ly project: a point-of-sale system for one small cafe, not open yet. The previous session handed off, and you have no conversation history. Work in the root of your clone of https://github.com/duochou042004/bep-va-ly (GitHub is the working repo, GitLab is only a synced copy).

Talk to me in English. Write docs and UI in Vietnamese, and code names in English.

READ IN ORDER
1. CLAUDE.md
2. docs/ban-giao/HANDOFF.md
3. The NM-5 row in docs/backlog.md
Open other documents only when you need them; CLAUDE.md lists what is where.

CHECK BEFORE CHANGING ANYTHING
- Follow the "nhan-viec" skill. On a new clone, first run: sh scripts/setup-clone.sh. Expect: "Sẵn sàng."
- Be on develop, up to date with origin, with a clean git status. The work commit in HANDOFF.md must be in its history; anything after it should touch only docs/.
- Set up the machine as README.md says, then run: pnpm check. Expect exit code 0.
- If reality differs from the handoff, trust reality, tell me what differs, and stop if work could be lost.

NEXT TASK
NM-5: CI on GitHub, required checks, deploy design.
Start by creating branch task/nm-5-ci from develop. Then:
1. Add a GitHub Actions workflow for PRs into develop and main that runs the same "pnpm check" as a dev machine, with real PostgreSQL (QD-09), plus a gitleaks scan. Check official docs for syntax, pin action versions, and use minimal token permissions.
2. Make those checks required in the GitHub rulesets for develop and main.
3. Open a PR that is wrong on purpose, prove GitHub blocks the merge, save the evidence, then close it.
4. Design the deploy and rollback pipeline in docs/van-hanh.md. Design only: do not deploy or create cloud resources.
5. Do the three small fixes named in the NM-5 backlog row (pre-merge-commit hook, and two in setup-clone.sh).
Done when: the wrong PR was blocked with evidence, the three fixes work, and the evaluator agent passes the task.

UNFINISHED / RISKS
- No unfinished code. NM-1 to NM-4 are merged.
- Business tables start at T-001, not now. Until then the SQL in docs/du-lieu-api.md is the source of truth.
- All clones on one machine share one dev database, and the API tests use it too. They only read today; T-001 must split off a test database.
- Podman, macOS and installing tools on a truly bare machine are untested. CI will be the first clean machine.
- Stop dev servers by the exact process you started, never by a pgrep -f match: that can hit the Claude app.
- QD-30 and Cloudflare Containers (QD-21) are still untested. Keep the API free of Cloudflare-only code.

DO NOT
- Build product features before NM-8 is done, or anything without a requirement or decision code.
- Push directly to develop or main. Merge task PRs into develop yourself once they pass; main is for releases and needs my approval.
- Commit secrets, personal emails, bank details or customer data. The repo is public.
- Spend money or create cloud resources without asking me.

ASK ME
Only what docs/quy-trinh.md lists under "Khi nào phải dừng để hỏi". Decide everything else yourself.

Give me a short report of your checks, then start.
