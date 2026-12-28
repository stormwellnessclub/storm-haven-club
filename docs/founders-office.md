# The Founder's Office: living record

Update this file with every change to `/admin/founder`. It says what exists, how the parts depend on each other, what is not real yet, and what comes next.

## What it does

| Part | What a person can do | Code | Records |
| --- | --- | --- | --- |
| Overview | See the few things that matter, four chosen figures, the day | `OverviewPage`, `Figures`, `Sculpture` | `founder_figures()` |
| Calendar | Teaching, clients, shifts, own time, planned content and events in one place; clashes, tight changeovers and overload, each with a fix | `MyCalendar`, `founderOffice.ts` | `founder_my_schedule()`, `founder_private_items` |
| Thought inbox | Type or speak; words are split, sorted and placed only on approval | `InboxPage` | `founder_thoughts`, `founder_thought_parts` |
| Decisions | Facts, unknowns, choices, exact words, then yes, later or no | `DecisionsPage` | `founder_cases`, `founder_approvals` |
| Agents | Twenty agents by department, what each can see, what each was taught | `TeamPage`, `founderAgents.ts` | `founder_agent_runs`, `founder_memory` |
| Marketing | Campaigns, pieces, versions, approval, Campaign Studio drafts | `MarketingPage`, `CampaignDesk` | `campaign_plans`, `campaign_pieces`, `campaign_piece_versions` |
| My assistant | Shared work with stages, messages, files, review, access, taking back | `AssistantPage`, `Thread` | `founder_shared_*` |
| Personal brand | Storm Durant's own ideas and campaigns, apart from the club | `BrandPage`, `CampaignDesk brand="durant"` | same campaign tables, owner only |

## Rules that hold it together

- The database decides who sees what. The screen only hides what the database already refuses.
- A thought's original words never change. Every piece keeps its earlier words.
- An approval belongs to one version. Changed words need a new yes.
- Checks are SQL and free. AI runs only when a person asks, under the owner's daily limit.
- Agents cannot send, post, book, pay or change a member.
- The marketing portal should reuse `useCampaigns` and `CampaignDesk`. It must not get its own campaign tables.

## Adding to it

- **A check:** add a finder to `founder_run_checks()` in a new migration and its name to `FINDERS`.
- **An agent:** add its key to `AGENT_KEYS` and `JOBS` (rules.ts), `AGENTS` and `DEPARTMENTS` (founderAgents.ts), a mark in `AgentMark`, and the key to the database check.
- **Something an agent can look at:** add it to `SOURCES` and `ABOUT` (rules.ts) and to `founder_look()`. A test fails if the two disagree. Return totals, never names.
- **A page:** add a `PageKey`, an icon and a line in `FounderShell`.

## Not real yet

- The site cannot post to Instagram or read its results. A person posts and marks a piece as out.
- Outlook, Google Calendar and ad accounts are not connected. The calendar holds what the club site knows plus what the owner adds.
- Sorting on capture uses fixed rules, so it is instant and free. "Read it again with AI" handles harder dictation and has not been run against the live AI service.
- Agents work one request at a time. The marketing director hands work to specialists only when the owner presses it.
- Speaking uses the browser's own speech service and is missing in some browsers.
- Improvement means rules the owner teaches and approved words, not a model that trains itself.

## Kept, changed and retired

- **Kept:** events lists, personal list, pasted brand plan, payroll page, assistant access, finished replies with `founder-reply` and `membership-invite`, weekly class bars, live club curve, email results, all marketing specialists.
- **Changed:** the front page became Overview and Decisions; the marketing page became a campaign desk; one agent page serves every agent.
- **Retired:** the storm sky, the lit arches and the one-at-a-time letter deck, because the owner rejected those looks. What they did lives on in Decisions, Marketing and Agents.
- **Skipped as duplicates:** a second email or text sender (Campaign Studio exists), a second revenue figure (`revenue_ledger` exists), a second staff task system (Operations exists).

## Next, in order

1. Run each agent once for real and correct what it gets wrong.
2. Connect the owner's outside calendar, read only.
3. Let approved checks run each morning, once the owner agrees to a schedule.
4. Give the marketing portal the campaign desk.
5. Let one safe job run without asking, starting with something reversible, with a limit and a log.
