You are continuing the Bếp & Ly project: a point-of-sale system for one small cafe, not open yet. The previous session handed off, and you have no conversation history. Work in the root of your clone of https://github.com/duochou042004/bep-va-ly (GitHub is the working repo, GitLab is only a synced copy).

Talk to me in English. Write docs and UI in Vietnamese, and code names in English.

READ IN ORDER
1. CLAUDE.md
2. docs/ban-giao/HANDOFF.md
3. The NM-3 row in docs/backlog.md
Open other documents only when you need them; CLAUDE.md lists what is where.

CHECK BEFORE CHANGING ANYTHING
- Follow the "nhan-viec" skill. On a new clone, first run: sh scripts/setup-clone.sh. Expect: "Sẵn sàng."
- Be on develop, up to date with origin, with a clean git status. The work commit in HANDOFF.md must be in its history; anything after it should touch only docs/.
- Run: node scripts/check-docs.mjs. Expect a line starting with "ĐẠT".
- If reality differs from the handoff, trust reality, tell me what differs, and stop if work could be lost.

NEXT TASK
NM-3: architecture, data model and API contract.
Start by creating branch task/nm-3-kien-truc from develop. Then:
1. Extend docs/du-lieu-api.md: columns, types, keys, constraints, indexes, tenant and store separation, endpoints, error codes, realtime events, and a table mapping every requirement in docs/dac-ta.md to its tables and endpoints. Describe the sample data set.
2. Extend docs/kien-truc.md: component and module boundaries, and the data flow of one order from tap to completed.
3. Design the case where the server saved an order but the POS lost the reply and already printed the ticket, so the drink is not made twice (QD-20, OF-2b). Also check BH-7e, BH-8d, HT-2c, CA-2e, CA-3b and OF-1b against the model.
Done when: every requirement has a table and an API that serve it with no extra table needed, the lost-reply case has a design, and the evaluator agent passes the task.

UNFINISHED / RISKS
- No unfinished code. NM-1 and NM-2 are merged.
- I approved the tap flow (QD-28), not the look. Real screens follow QD-29 from T-003. The sketch in spikes/ is throwaway.
- There is no CI until NM-5, so run the checks yourself before merging.
- Cloudflare Containers may not suit us (QD-21). It gets tested in NM-6.
- The invoice and tax rules still need an accountant to confirm them.

DO NOT
- Build product features before NM-8 is done, or anything without a requirement or decision code.
- Push directly to develop or main. Merge task PRs into develop yourself once they pass; main is for releases and needs my approval.
- Commit secrets, personal emails, bank details or customer data. The repo is public.
- Spend money or create cloud resources without asking me.

ASK ME
Only what docs/quy-trinh.md lists under "Khi nào phải dừng để hỏi". Decide everything else yourself.

Give me a short report of your checks, then start.
