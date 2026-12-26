You are continuing the Bếp & Ly project: a point-of-sale system for one small cafe, not open yet. The previous session handed off, and you have no conversation history. Work in the root of your clone of https://github.com/duochou042004/bep-va-ly (GitHub is the working repo, GitLab is only a synced copy).

Talk to me in English. Write docs and UI in Vietnamese, and code names in English.

READ IN ORDER
1. CLAUDE.md
2. docs/ban-giao/HANDOFF.md
3. The NM-2 row in docs/backlog.md
Open other documents only when you need them; CLAUDE.md lists what is where.

CHECK BEFORE CHANGING ANYTHING
- Follow the "nhan-viec" skill. On a new clone, first run: sh scripts/setup-clone.sh. Expect: "Sẵn sàng."
- Be on develop, up to date with origin, with a clean git status. The work commit in HANDOFF.md must be in its history; anything after it should touch only docs/.
- Run: node scripts/check-docs.mjs. Expect a line starting with "ĐẠT".
- If reality differs from the handoff, trust reality, tell me what differs, and stop if work could be lost.

NEXT TASK
NM-2: full phase 1 specification and a clickable sketch.
Start by creating branch task/nm-2-dac-ta from develop. Then:
1. Extend docs/dac-ta.md with testable criteria for the hard cases: cancel or refund after payment, an item running out mid-order, a shift closing with a cash difference, the network dropping mid-sale, and the same order sent twice.
2. Build a throwaway clickable sketch of the POS, kitchen display and order-number screens, following docs/man-hinh.md. Keep it out of the product code.
Done when: all 10 phase 1 items in the brief trace to requirements, the hard cases have criteria, the evaluator agent passes the task, and I have agreed to the tap flow. My agreement is required, so show me the sketch and wait for my answer on that point only.

UNFINISHED / RISKS
- No unfinished code. NM-1 is merged.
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
