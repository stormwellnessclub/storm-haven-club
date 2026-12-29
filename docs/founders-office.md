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
| Assistant's own Today page, `/executive-assistant` | Briefing, priorities, steps, messages, follow-up times, calendar, one idea, next event, recap to the owner | `pages/ExecutiveAssistant`, `components/assistant/`, `lib/executive.ts` | same `founder_shared_*` records; `steps` and `follow_up_at` added in 0313 |
| Settings, Team Access | Invite, send again, cancel, suspend, remove, set seven permissions, View as Assistant | `TeamAccess`, `pages/AssistantInvite`, `founder-invite` | `founder_access`, `founder_invites`, `founder_permissions` (0314) |
| Records behind a number | Every figure, trend point, bar and count opens the records it was made from, with the same days; each record opens in its own admin page | `RecordsPanel`, `lib/founderRecords`, `useFounderRecords` | `founder_records()` (0316), owner only |
| Going out and coming back | "Back to your dashboard" on staff pages returns to the same page, days, words searched and height | `BackToDashboard`, `lib/founderReturn`, `useKept` | this browser tab only |
| System health, `?page=health` | Whether each department and connection answers, when each last had a record, four accuracy checks, and pages or panels that failed | `HealthPage` | `founder_health()`, `founder_note_problem()` (0316), owner only |
| Calendar privacy | Five levels for each entry, each kind of time and each set of repeats; share times; preview; answer requests | `PrivacyFields`, `PrivacySheet`, `lib/founderPrivacy`, `useFounderCalendar` | `founder_calendar_rules`, `founder_series`, `founder_open_times`, `founder_proposals` (0317) |
| Assistant, Calendar | What the owner shares, their own work, club events; ask for a time, ask to move, change collaborative entries | `assistant/CalendarPage` | `founder_calendar()`, `founder_propose()`, `founder_calendar_change()` (0317) |
| Assistant, My Work | Seven groups, repeating tasks, waiting on someone, offer to take over; the owner answers offers on My assistant, the task and Decisions | `assistant/WorkPage`, `TaskRow`, `NewTask`, `WorkDrawer`, `lib/executive` | `founder_shared_items` repeat, waiting and offer fields (0315) |

## Rules that hold it together

- The assistant is never staff. `founder_access` is their only access; an email with a staff role can't be invited or accept, and Settings warns if one is added later.
- Every assistant rule asks `founder_can(module, level)`. A new shared table or function must ask it too. Money, payroll, HR, thoughts and settings have no module, so they can't be switched on.
- An invitation link is stored only as a fingerprint, works once, lasts 7 days, and never changes an existing password.
- View as Assistant opens in its own tab and sends `x-founder-view`. The database then answers the owner as the assistant and refuses changes. Read through `founderDb`, never `supabase`, on those pages.
- Everything on the owner's calendar starts completely private. A hidden kind of time beats every other choice.
- The assistant reads the owner's calendar only through `founder_calendar()`. Asking for a time answers `yes`, `taken` or `limit` and nothing else. Hidden time is widened to whole hours and tries are limited, so asking can't find where something begins or ends. Never return a reason, a name or an exact edge.
- A new number needs an entry in `RECORDS` and in `founder_records()`, using the same filter as `founder_figures()`. A test compares the two.
- A figure that can't be read is null and says so. Never show it as zero.
- `siteLinks.test.ts` fails when any link in the site points to a page that does not exist.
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

- Not live until the owner publishes: the assistant's account, Today, My Work and Calendar, records behind numbers, System health and calendar privacy. They need migrations 0313 to 0317, `founder-invite` and the new `send-email`. No real invitation has been sent.
- The assistant's other pages (Storm's office, Events, Creative studio, Messages, Mentor and guides) are not built.
- Private calendar entries have no attachments, so "approved attachments" in the Shared level is not built.
- Repeats made before 0317 are separate entries. Each can be set alone, not together.
- System health says when a part last had a record. It can't tell that a quiet part is broken when nothing was supposed to happen.
- A follow-up time moves a task to the top of the page when it comes due. It does not send a text or email.
- The site cannot post to Instagram or read its results. A person posts and marks a piece as out.
- Outlook, Google Calendar and ad accounts are not connected. The calendar holds what the club site knows plus what the owner adds.
- Sorting on capture uses fixed rules, so it is instant and free. "Read it again with AI" handles harder dictation and has not been run against the live AI service.
- Agents work one request at a time. The marketing director hands work to specialists only when the owner presses it.
- Speaking uses the browser's own speech service and is missing in some browsers.
- Improvement means rules the owner teaches and approved words, not a model that trains itself.

## My Work rules

- Each task sits in one group, checked in the order in `groupOfWork`.
- Finishing a repeating task, or sending it for review, writes the next one in the database, once. Missed days are skipped. Opening it again removes the next one unless someone touched it. Only the person who set a repeat, or the owner, can stop it.
- The assistant can't assign the owner's work to themself. They offer, and only the owner's yes hands it over. Reply-only and private work can't be offered on.

## Kept, changed and retired

- **Kept:** events lists, personal list, pasted brand plan, payroll page, finished replies with `founder-reply` and `membership-invite`, weekly class bars, live club curve, email results, all marketing specialists.
- **Changed:** the front page became Overview and Decisions; the marketing page became a campaign desk; one agent page serves every agent.
- **Retired:** choosing an assistant from the staff list, because a staff login can open club money elsewhere; the storm sky, the lit arches and the one-at-a-time letter deck, because the owner rejected those looks. What they did lives on in Decisions, Marketing and Agents.
- **Skipped as duplicates:** a second email or text sender (Campaign Studio exists), a second revenue figure (`revenue_ledger` exists), a second staff task system (Operations exists).

## Next, in order

1. Run each agent once for real and correct what it gets wrong.
2. Connect the owner's outside calendar, read only.
3. Let approved checks run each morning, once the owner agrees to a schedule.
4. Give the marketing portal the campaign desk.
5. Let one safe job run without asking, starting with something reversible, with a limit and a log.
