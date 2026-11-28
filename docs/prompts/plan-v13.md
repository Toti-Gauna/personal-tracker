# TRAZO — PLAN UPDATE v13 (1-year plan · 29 Nov 2026 → 29 Nov 2027 · replaces v12.4)

## What this is
I'm Ignacio. This prompt brings Trazo from v12.4 to v13. It is the single source of truth for "Year 1" of a longer roadmap and REPLACES v12.4 and every addendum before it. Some parts may already be in the app, others not: reconcile everything against this prompt.
- Everything from v12.2/v12.4 that this prompt doesn't mention stays as is: project detail texts (puesto, descripción, problema, valor, diferencial, herramientas, stack, papers, peso en entrevistas), Imán checklist, safety checklist, posts, habits, decks, study method, cert day logic, math milestones, cert plans V1–V8, English E#1–E#4 contents.
- What changes: capacity and routine (two weekly templates), all dates, the new Hangar app, windows (new 3 h + 2 h block structure with job search and video production), the 8 commercial slots of year 1, tools dates, life-goal checkpoints, reminders, two plan branches.
- Everything dated after 29 Nov 2027 moves to "Year 2" (section 9). Do NOT delete it: park it as "Year 2 backlog" with its old order and no dates.
- Talk to me in English and correct my English.

## Rules (read before touching anything)
1. FIRST explore what's loaded now and explain back, briefly and visually (a small diagram + a table): the diff between the app and this prompt (items added, removed, moved to Year 2; dates that change; hours that change).
2. Ask me only what's genuinely ambiguous, then wait for my "go" before writing code.
3. Never delete my progress: logged hours, ticks, recall history, notes, leads, posts. Keep "roadmap v7 (archived)" and "PetrIA v0 (archived)". The old paused Handyx area and clipping data stay untouched.
4. Reuse existing components and entities; new ones only where the current model can't hold the data.
5. Dates are local time, America/Argentina/Buenos_Aires. Weekdays = Mon–Fri.
6. One PR, small commits, demo note with screenshots of every changed view, tests for: capacity per day and per template (project week vs window week), the re-spread engine, absorbers (min 3 days), whole-day rounding per block, slot build/sell phases, the Imán and "needed by" gates, the two plan branches.

## 1. Capacity and routine
Wake 05:00 · sleep 22:00. Two weekly templates, chosen by what the principal track is doing: PROJECT week or WINDOW week (cert, English, math, brand/job search).

### 1.1 PROJECT week
- Weekdays: 05:30–08:30 principal · 08:30–10:00 Abi + run/walk · 10:00–12:00 Tsoft (pomodoro 1 h 40 / 20) · 12:00–15:00 principal · 15:00–17:00 secondary + commercial (background) · 17:00–18:00 job search (20 min applications, 20 min emails/messages, 20 min next-day post) · 18:00–21:00 training · 21:00–22:00 close.
- Weekends: 05:30–08:30 principal · 08:30–10:00 Abi + walk · 10:00–17:00 principal/background · 17:00–21:00 friends/family · Sunday 20:30 weekly review.
- Principal capacity: 5.5 h Mon–Fri / 7.5 h weekends = 42.5 h/week.

### 1.2 WINDOW week
- Weekdays: 05:30–08:30 TOPIC block 1 (3 h) · 08:30–10:00 Abi + run/walk · 10:00–12:00 Tsoft · 12:00–14:00 TOPIC block 2 (2 h; includes ~30 min of house cleaning) · 14:00–16:00 secondary + commercial (background) · 16:00–17:00 job search 1 h (20 min CVs, 20 min emails/messages, 20 min prepare post) · 17:00–18:00 VIDEOS 1 h (record) · 18:00–21:00 training · 21:00–22:00 close.
- Weekends: 05:30–08:30 TOPIC 3 h · 08:30–10:00 Abi + walk · 10:00–12:00 TOPIC 2 h · 12:00–15:00 VIDEOS 3 h (record, edit, upload, fix; with Claude and Clip Studio) · 15:00–17:00 secondary + commercial · 17:00–21:00 friends/family · Sunday 20:30 weekly review.
- TOPIC = the window's content: English (E#), cert (V#), math (W#), or brand/job search. Planned net capacity 4.5 h/day every day (31.5 h/week). Video production: 11 h/week (1 h Mon–Fri + 3 h per weekend day).
- If the 12:00–14:00 block yields 5 h net and cleaning moves elsewhere, window capacity becomes 5 h/day (cushion +3 weeks, Math W3 returns to Year 1). Track actual net hours per block and suggest this change after 3 weeks.

### 1.3 Shared rules
- Background time comes OUT of the day, never after it. Secondary and commercial share the 14:00–16:00 (window) or 15:00–17:00 (project) block; when neither is active that time goes back to the principal track.
- Extra: 5–11 Dec 2026, 1 h/day of PetrIA goes to Alawys v0.1.
- Fixed days off: 25 Dec 2026 and 1 Jan 2027. Whole-day rounding per block.
- Delays: absorbers in order Consolidation → stage closes → final close, minimum 3 days each. Booked exams never move. If a cert's mocks are < 85% or a math window is behind its milestones, suggest pausing that window's commercial hour. Suggestions only; nothing moves without my confirmation.
- Sunday review adds: review time vs target, video output (target 2 videos/week), weight, Claude usage % (I type it; threshold 85% → suggest pausing commercial first, then secondary).
- Training: Mon Push, Tue Pull, Wed Legs, Thu Upper, Fri Lower; run Mon/Tue/Thu, brisk walk Wed/Fri.

### 1.4 Two plan branches
- BASE (default, no new job): the schedule below.
- "Modo empleo": when I mark "offer signed" with a start date, capacity drops to ~29 h/week. Re-spread automatically and suggest what drops FIRST: brand/job-search windows, certs, Math W3. Show the diff and wait for my confirmation.
- Milestones are REVIEW deadlines, not predictions: first offer before 31 May 2027; signed USD 3–5k before 31 Aug 2027. Quarterly reviews: 28 Feb, 31 May, 31 Aug, 29 Nov 2027.

## 2. Life goals (checkpoints in Today and Sunday review)
- Weight: 110 kg → 97 (28 Feb 2027) → 84 (31 May) → 80 (30 Jun). ~1 kg/week; weigh-in every Sunday. If I ask for a faster pace, suggest a medical check-up first.
- Economic: first offer before 31 May; signed contract USD 3–5k before 31 Aug; emergency fund = 3 months of expenses.
- Personal: Abi time every morning 08:30–10:00; weekend friends/family 17:00–21:00.
- Quarterly review page: weight, applications, interviews, offers, videos published, hours by track.

## 3. Track rules
- Tracks: principal (foreground), secondary (my own apps), commercial (brand showcases), open-source tools (Alawys + @alawys/*).
- Secondary apps: built by Claude Code in the background, each in its own repo; weekly versions (heavy "v2" apps: 4 weeks = v1.0 week 1 · v2.0 week 2 · v3.0 weeks 3–4).
- Commercial slots: days 1–7 = build; later days = SELL (pitch to the brand + 10 similar businesses, each tracked as a lead: name, date, channel, status). Slots of 7 days or less = build only. Brand-pick reminder 14 days before each slot ("regional brand for clients, or big brand for noise?"); brief reminder 7 days before.
- "<Company> v2" names only in posts and pitches. Every repo has its own name and design, no logos, label "concepto no oficial, sin relación con la marca", simulated data labelled as simulated, no login or payment flow imitating the real brand.
- Foreground review (checkbox that blocks "done") for anything touching money, personal data, security or smart contracts.
- Crypto only on testnet; real payments only via Mercado Pago. Voice agents disclose AI and recording; no voice cloning. Spotify v2 and Clip Studio: open-licence or permitted media only; official APIs only. Load tests never hit the real LLM API.
- Imán gate (8 points, steps 1–3 of the post series before publishing): v3.0 of every principal and secondary app; the single release of every commercial slot; Alawys v1.0.

## 4. Personal brand and videos (feeds the window VIDEOS blocks)
- Goal: build in public + positioning from "technical dev" to "dev for clients". Platforms: LinkedIn and YouTube; shorts from Feb 2027.
- Series: build in public (JulIA, Hangar, HandyX); "dev técnico → dev para clientes"; The Lean Startup; Blue Ocean Strategy; project demos.
- Target 2 videos/week. Each window produces a batch published until the next window. Jan 2027 batch edited by hand/Remotion; from Feb 2027 shorts are cut with Clip Studio v1.0 (ready ~1 Feb).
- Video tracker: idea → recorded → edited → uploaded → fixed, with platform, date, link, views (I type them).

## 5. "Mejora 48h" protocol (after an interview invitation)
- Recon 30 min (public info only) → one improved flow built with Alawys/agents in the secondary/commercial block → private link + 90 s video + 1 page → show it at the end of the interview.
- Rules: public info only, no scraping or probing, no their code or logos, label "concepto no oficial", never publish with their brand without permission.
- Trazo: an "Interview invite" button that creates the 48 h checklist with those rules.

## 6. Open source: Alawys + tools (Year 1 dates)
- Alawys = create-alawys + @alawys/*, MIT, personal account, npm with 2FA and --provenance.
  - v0.1 · 5–11 Dec 2026 · presets web-next, mern, petria; agents pack; Docker; CI; .env.example; gitleaks.
  - v0.2 · 16 Jan 2027 · preset vitalia (.NET + Azure).
  - v1.0 LAUNCH · 1 Feb 2027 · Imán gate. Metric: tokens and minutes per scaffold, Claude vs Alawys.
  - v2.0 · 13 Aug 2027 · inside Constelación: add agents / add mcp / @alawys/mcp (+ ask-widget).
- Every project from VitalIA on starts with "0.1 · Arranque" generated with Alawys. Secondary apps from Hangar on and every commercial slot from #1 are generated with Alawys (JulIA is not).
- Tools: max ONE new tool per project. kind = extracted (published when a second item needs it: "needed by") or standalone. Checklist: tests · README · example · semver · provenance. One Thursday post per tool.
  - bkt (standalone) · 16 Dec 2026
  - showcase-kit (extracted: Aquasol → Cinemacenter) · 8 Feb 2027
  - captions (extracted: JulIA → Clip Studio) · 10 Feb 2027
  - seat-picker (extracted: Cinemacenter → miboletería) · 3 Mar 2027
  - voice-agent (extracted: PetrIA voice-gateway → McDonald's) · 18 Apr 2027
  - mcp-ar v1 · 31 May 2027
  - sgp4-wasm (Antena) · 28 Jul 2027
  - preview-sandbox (extracted: Hangar → Cursor v2) · 11 Aug 2027
  - notify · 4 Sep 2027
  - chatbot-scan · 22 Nov 2027
  - Year 2: llm-router, evals-action, usage-meter, tour3d, mcp-ar v2.
- Open source page: package, version, kind, origin, needed by, date, downloads (I type them), link.

## 7. COMPLETE PRINCIPAL SCHEDULE (BASE branch)
Kinds: P = project (project template), C = cert, E = English, M = math, J = brand/job search (window template). Hours are net planned hours.
1. PetrIA · P · 138.5 h left (~55 h done) · 29 Nov–22 Dec 2026 · 1.1 →5 Dec · 2.0 6–13 Dec · 3.0 14–22 Dec
2. Cert V1 · C · 42 h · 23 Dec–3 Jan 2027
3. English E#1 · E · 54 h · 4–15 Jan
4. VitalIA · P · 102 h · 16 Jan–1 Feb · 1.0 16–19 · 1.1 20–24 · 2.0 25–28 · 3.0 29 Jan–1 Feb
5. Cert V2 · C · 47 h · 2–12 Feb
6. English E#2 · E · 54 h · 13–24 Feb
7. Math W1 · M · 206 h · 25 Feb–11 Apr · Aritmética 25 Feb–6 Mar (41 h) · Álgebra 7–19 Mar (62 h) · Trig+Geom 20–26 Mar (31 h) · Prob y est 27 Mar–11 Apr (72 h)
8. Cert V3 · C · 82 h · 12–30 Apr
9. English E#3 · E · 54 h · 1–12 May
10. AgrIA · P · 115 h · 13–31 May · 1.0 13–17 · 1.1 18–23 · 2.0 24–27 · 3.0 28–31
11. Cert V4 · C · 82 h · 1–19 Jun
12. English E#4 + Cambridge C1 · E · 54 h · 20 Jun–1 Jul
13. Antena · P · 160 h · 2–28 Jul · 1.0 2–9 · 1.1 10–15 · 2.0 16–20 · 3.0 21–28
14. Brand/job search E#5 + interviews · J · 30 h · 29 Jul–4 Aug
15. Constelación · P · 50 h · 5–13 Aug · 2.0 5–8 · 2.1 9–13
16. PetrIA Guard · P · 130 h · 14 Aug–4 Sep · 1.0 14–20 · 1.1 21–24 · 2.0 25–30 · 3.0 31 Aug–4 Sep
17. Cert V8 · C · 82 h · 5–23 Sep
18. Math W2 · M · 205 h · 24 Sep–8 Nov · Dif 24 Sep–5 Oct (51 h) · Int 6–14 Oct (41 h) · MML2 15–23 Oct (41 h) · MML4+10 24 Oct–1 Nov (41 h) · MML5+7 2–8 Nov (31 h)
19. AdversarIA · P · 85 h · 9–22 Nov · 1.0 9–12 · 1.1 13–15 · 2.0 16–20 · 3.0 21–22
20. Consolidation + external test · 23–29 Nov 2027 (7-day absorber)
Phases: 1 AI Full-stack (29 Nov–24 Feb) · 2 ML Engineer (25 Feb–1 Jul) · 3 Systems/Realtime (2 Jul–13 Aug) · 4 DevSecOps/Platform (14 Aug–23 Sep) · 5 Math for ML + AI Security (24 Sep–22 Nov).
Per-project detail stays from v12.2/v12.4.

## 8. SECONDARY APPS and COMMERCIAL SLOTS
### 8.1 Secondary apps (own repo each; fixed calendar)
1. JulIA · 26 Nov–16 Dec 2026 · v1.0 26 Nov–2 Dec · v2.0 3–9 Dec [personal data] · v3.0 10–16 Dec [smart contracts] · tool bkt.
2. HANGAR (new; working name, recommended; alternatives Escuadra, Tándem, Cabina, Fragua; domain/npm/trademark availability NOT verified) · 17 Dec 2026–6 Jan 2027 · platform for programmers like Teams/Discord with Claude Code integrated: channels and threads → tickets → Claude Code sessions (user's own API key) in isolated containers → live compiled preview (sandbox, shared hot reload) → PR; calls (LiveKit); Jira-like board with GitHub sync. v1.0 17–23 Dec (workspaces, channels, threads, WebSocket chat) · v2.0 24–30 Dec (Claude Code sessions per thread, live preview sandbox) [security: isolated execution, no secrets] · v3.0 31 Dec–6 Jan (calls, board + GitHub sync, hardening) [security, personal data]. Stack: Next.js/TS, Node WebSockets, Claude Agent SDK, Postgres + Redis, gVisor containers, LiveKit. Tool: @alawys/preview-sandbox.
3. HandyX · 7–27 Jan 2027 · v1.0 7–13 · v2.0 14–20 · v3.0 21–27 [money, security, smart contracts].
4. Clip Studio · 28 Jan–17 Feb · v1.0 28 Jan–3 Feb · v2.0 4–10 Feb · v3.0 11–17 Feb.
5. Roofy · 18 Feb–10 Mar · v1.0 18–24 Feb · v2.0 25 Feb–3 Mar [personal data] · v3.0 4–10 Mar [money, security].
Heavy "v2" apps (4 weeks):
6. Amazon v2 · 11 Mar–7 Apr · v1.0 11–17 Mar · v2.0 18–24 Mar · v3.0 25 Mar–7 Apr [payments, personal data].
7. Stripe v2 · 8 Apr–5 May · v1.0 8–14 Apr · v2.0 15–21 Apr · v3.0 22 Apr–5 May [money, security, smart contracts, every version].
8. Uber v2 · 6 May–2 Jun · v1.0 6–12 May · v2.0 13–19 May · v3.0 20 May–2 Jun [personal data/location].
9. Notion v2 · 3–30 Jun · v1.0 3–9 Jun · v2.0 10–16 Jun · v3.0 17–30 Jun [personal data, permissions].
10. Spotify v2 · 1–28 Jul · v1.0 1–7 Jul · v2.0 8–14 Jul · v3.0 15–28 Jul.
11. Cursor v2 · 29 Jul–25 Aug · v1.0 29 Jul–4 Aug · v2.0 5–11 Aug · v3.0 12–25 Aug [security]. Uses its own evals (@alawys/evals-action moves to Year 2).
- From 26 Aug 2027 the secondary track becomes "pilots" (external test of what's built).
- Stack, targets and feature details of apps 3–11 stay as in v12.4.

### 8.2 Commercial slots (Year 1 = 8; build = first 7 days)
#1 23 Dec 2026–15 Jan 2027 · build 23–29 Dec · Aquasol / water parks · host Cert V1 + E#1
#2 2–24 Feb · build 2–8 Feb · Cinemacenter · host Cert V2 + E#2
#3 25 Feb–11 Apr · build 25 Feb–3 Mar · miboletería · host Math W1
#4 12 Apr–12 May · build 12–18 Apr · McDonald's (voice) · host Cert V3 + E#3
#5 1 Jun–1 Jul · build 1–7 Jun · Supermarkets · host Cert V4 + E#4
#6 29 Jul–4 Aug · build only · SportClub / gyms · host E#5
#7 5–23 Sep · build 5–11 Sep, sell 12–23 · Car dealerships · host Cert V8
#8 24 Sep–8 Nov · build 24–30 Sep, sell 1 Oct–8 Nov · Balnearios · host Math W2
- Slot details (builds, wow, reuses, tools) stay as in v12.4. Pipeline per slot: planned → building → review → published → pitched; leads per slot. Slots #9 (Teatros) and later move to Year 2.

## 9. Moved to Year 2 (parked, no dates)
AeroScan, AgrIA Sat, AeroScan Edge, Antena Ops, multiplatform week, Cert V5 (AWS DVA + Terraform), Cert V6 (Security+/GHAS), Cert V7 (CKA/OTel), English/Brand E#6, Math W3, Databricks (optional), commercial slots #9+, Stage 2 cybersecurity (Bóveda, Asedio, Vigía), tools llm-router/evals-action/usage-meter/tour3d/mcp-ar v2. Order preserved.

## 10. Reminders (one-off; replace all older ones)
- 5 Dec 2026: PC arrives → Alawys v0.1 (1 h/day from PetrIA until 11 Dec).
- Brand pick (14 days before) / brief (7 days before): #1 9 Dec / 16 Dec · #2 19 Jan / 26 Jan · #3 11 Feb / 18 Feb · #4 29 Mar / 5 Apr · #5 18 May / 25 May · #6 15 Jul / 22 Jul · #7 22 Aug / 29 Aug · #8 10 Sep / 17 Sep.
- Secondary handovers: 16 Dec, 6 Jan, 27 Jan, 17 Feb, 10 Mar, 7 Apr, 5 May, 2 Jun, 30 Jun, 28 Jul, 25 Aug 2027.
- 6 Dec 2026: ask me whether the background review block is enough.
- Weigh-ins every Sunday; checkpoints 28 Feb (97), 31 May (84), 30 Jun (80).
- Quarterly reviews: 28 Feb, 31 May, 31 Aug, 29 Nov 2027. 31 May: first-offer check. 31 Aug: signed-offer check.
- Exams: book Cambridge C1 for the E#4 window (20 Jun–1 Jul); every other exam on the day the previous block starts (keep any booking I already made).
- After 3 weeks of the window template: ask me for real net hours per block (decide 4.5 vs 5 h/day).

## 11. Views (changes only)
1. Today: which template applies (project/window), the day's blocks with times, the "in background" strip (secondary app + version, commercial slot + phase), video task of the day, weight checkpoint.
2. Timeline: lanes principal, secondary, commercial + tool markers; days off shaded; window blocks visually distinct.
3. Videos page (section 4) and Commercial page (pipeline + leads).
4. Open source page (section 6).
5. Sunday review additions (1.3) and quarterly review page (section 2).
6. "Modo empleo" toggle (1.4) and "Interview invite" button (section 5).

## Answers (28 Nov 2026)

Rule 2 questions and the answers that came back ("go"):

1. Booked exams: the answer arrived with both options still in brackets (nothing chosen). Handling that works for either case: the app keeps every booking already saved (`plan.reservas`) untouched and flags a booked exam that falls outside its window (for example one on 16–18 Dec against Cert V1 on 23 Dec–3 Jan); exams not booked yet are placed inside their window.
2. PetrIA hours: also arrived unchosen, with "check first what is already logged to avoid double counting". The app can't be read from here (the data lives on the phone), so the app itself checks once: it counts the PetrIA hours logged from 21 to 28 Nov (focus plus manual hours) and, if they are under ~55 h, offers to add the missing difference as manual hours, with the numbers on screen. Nothing is added automatically.
3. Daily habits: the 21:00–22:00 close holds recall (20 min), Anki (15), 2-min English + learning.md (15) and read-tomorrow; PR review stays inside the project block. The four items add up to 65 min in a 60 min close, so read-tomorrow is 10 min (editable).

Defaults accepted:
- Weekend background 15:00–17:00.
- Pilots count as an active secondary track.
- Modo empleo = 3 h Mon–Fri + 7 h weekends.
- Videos publish Tue and Thu.
- PetrIA keeps its start on 21 Nov (its ~55 h stay in the history); the baseline from today is the 138.5 h left.
- Old deadlines stay.
- T+2 / T+12 / T+18 milestones become review deadlines.
- The delay alert stays.
- Cleared shifts come back with a backup and "Deshacer".
