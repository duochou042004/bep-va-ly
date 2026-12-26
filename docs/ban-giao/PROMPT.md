You are continuing the Bếp & Ly project: a point-of-sale system for one small cafe, not open yet. The previous session handed off, and you have no conversation history. Work in the root of your clone of https://github.com/duochou042004/bep-va-ly (GitHub is the working repo, GitLab is only a synced copy).

Talk to me in English. Write docs and UI in Vietnamese, and code names in English.

READ IN ORDER
1. CLAUDE.md
2. docs/ban-giao/HANDOFF.md
3. The NM-4 row in docs/backlog.md
Open other documents only when you need them; CLAUDE.md lists what is where.

CHECK BEFORE CHANGING ANYTHING
- Follow the "nhan-viec" skill. On a new clone, first run: sh scripts/setup-clone.sh. Expect: "Sẵn sàng."
- Be on develop, up to date with origin, with a clean git status. The work commit in HANDOFF.md must be in its history; anything after it should touch only docs/.
- Run: node scripts/check-docs.mjs. Expect a line starting with "ĐẠT".
- If reality differs from the handoff, trust reality, tell me what differs, and stop if work could be lost.

NEXT TASK
NM-4: repo skeleton that runs.
Start by creating branch task/nm-4-khung-repo from develop. Then:
1. Lay out the folders from section 7.7 of the brief in docs/nguon/, using the versions pinned in docs/kien-truc.md. Check official docs before choosing syntax, and commit lock files.
2. Connect the parts: an Astro + React page calls the .NET API, the API reads PostgreSQL from compose.yaml, and SignalR delivers one test message to the page.
3. One command to start the dev environment, one command to run all checks (format, lint, types, tests). Include one small real test of each kind, using real PostgreSQL (QD-09).
4. Update README.md from bare machine to running app, and add .env.example. Decide on Tailwind or plain CSS and log it.
Done when: a fresh clone runs by following README exactly, there are no business features, and the evaluator agent passes the task.

UNFINISHED / RISKS
- No unfinished code. NM-1, NM-2 and NM-3 are merged.
- Business tables start at T-001, not now. Until then the SQL in docs/du-lieu-api.md is the source of truth.
- QD-30 (kitchen screen waits for the POS to confirm an order) is designed but not tested with real code.
- There is no CI until NM-5, so run the checks yourself before merging.
- Cloudflare Containers may not suit us (QD-21). It gets tested in NM-6, so keep the API free of Cloudflare-only code.

DO NOT
- Build product features before NM-8 is done, or anything without a requirement or decision code.
- Push directly to develop or main. Merge task PRs into develop yourself once they pass; main is for releases and needs my approval.
- Commit secrets, personal emails, bank details or customer data. The repo is public.
- Spend money or create cloud resources without asking me.

ASK ME
Only what docs/quy-trinh.md lists under "Khi nào phải dừng để hỏi". Decide everything else yourself.

Give me a short report of your checks, then start.
