# Plan v14 · demo note

Year 1 now starts for real on **Saturday 12 Dec 2026 (day 1)** and ends on **Sunday 12 Dec 2027 (day 366)**. Source of truth:
`docs/prompts/plan-v14.md` (the message "TRAZO v14 · ARRANQUE REAL", saved as it came, plus the decisions taken while applying it).
All screenshots come from a fresh install on a 390 × 844 phone with a fixed clock, so nothing is logged yet (the "behind" labels
are the delay alert working on an empty log).

## What changed, in one look

| Area | v13 | v14 |
|---|---|---|
| Year 1 | 29 Nov 2026 → 29 Nov 2027 | **12 Dec 2026 → 12 Dec 2027**, same 20 blocks in the same order, same capacity per template |
| PetrIA | ~55 h counted as done before the start | 138.5 h left from 12 Dec; everything else dated before 12 Dec counts as zero (saved in a backup, with "Deshacer") |
| Secondary apps | 11 + Pilots from 26 Aug | 12 + Pilots from 2 Oct: **Draftly is #3** (after Hangar, before HandyX); the next ones move 3 weeks later |
| Routine | one routine, wake 05:00 | **four default routines**: 5 / 6 / 7 / 8 am (bedtime 21:30 / 22:30 / 23:30 / 00:30), 5 am active by default |
| Every night | nothing | the close asks "¿A qué hora arrancás mañana? 5 / 6 / 7 / 8"; no answer = the last one |
| Tools | — | `preview-sandbox` on 6 Feb (Draftly v3.0 needs it) and `rag-cite` ~18 Aug, marked "a confirmar" |
| Milestones | 28 Feb / 31 May / 30 Jun / 31 Aug / 29 Nov | moved 13 days: 13 Mar / 13 Jun / 13 Jul / 13 Sep / 12 Dec |
| PetrIA hours check | one-time prompt | retired (the 138.5 h are the baseline now) |

## Day 1 · Saturday 12 Dec 2026 (project week, weekend)

Buen día now lists the four routines, with the 5 am one marked. "Así queda tu día" opens the whole day as it will be.

![Buen día, four routines](01-buen-dia-cuatro-rutinas.png)
![So the day looks](01b-buen-dia-asi-queda-el-dia.png)

| Time | Block |
|---|---|
| 05:00 – 08:00 | PetrIA v1.1 (3 h) |
| 08:00 – 09:30 | Abi + walk |
| 09:30 – 14:30 | PetrIA v1.1 (5 h; 30 min of it is "clean the house" → **7.5 h net** for the day) |
| 14:30 – 16:30 | Background block, 2 h: JulIA v1.0 (review) + Alawys v0.1 (built in the same block until 18 Dec) |
| 16:30 – 20:30 | Friends and family |
| 20:30 – 21:30 | The close: recall 20 min · Anki 15 · 2-min English 15 · read tomorrow's lesson 10 |
| 21:30 | Sleep (the last task of the close is "pick tomorrow's hour: 5, 6, 7 or 8 am") |

![Today, day 1](02-hoy-dia-1-sabado.png)
![Plan card, day 1](02b-hoy-tarjeta-plan-dia-1.png)

**The nightly question** appears when the close starts (20:30) and not before. Changing the routine changes no plan date.

![The close, with the question](03-hoy-cierre-que-hora-arrancas-manana.png)
![The question](03b-hoy-grupo-manana.png)

## Week 1 · Sat 12 → Fri 18 Dec 2026 (5 am routine)

PetrIA v1.1 runs the whole week (the calendar closes it on 19 Dec; the doc says 18 Dec, ±1 day). Project week = 42.5 h net of the
principal track + 14 h of the shared background block (2 h a day) + Alawys v0.1.

| Day | Principal track (net) | Background 2 h (14:30–16:30) | Rest of the day |
|---|---|---|---|
| Sat 12 · day 1 | PetrIA 7.5 h | JulIA v1.0 + Alawys v0.1 | Abi + walk · friends and family 16:30–20:30 · close |
| Sun 13 · day 2 | PetrIA 7.5 h | JulIA v1.0 + Alawys v0.1 | same, and the **weekly review** 20:30–21:00 (hours per track, videos, weight) before recall and English |
| Mon 14 · day 3 | PetrIA 5.5 h (05:00–08:30 and 12:00–14:30) | JulIA v1.0 + Alawys v0.1 | Abi + run 08:30 · work block 10:00–12:00 · job search 16:30–17:30 · training 17:30–20:30 (Push) · close |
| Tue 15 · day 4 | PetrIA 5.5 h | JulIA v1.0 + Alawys v0.1 | same, training Pull |
| Wed 16 · day 5 | PetrIA 5.5 h | JulIA v1.0 + Alawys v0.1 | same, training Legs, Abi walks fast |
| Thu 17 · day 6 | PetrIA 5.5 h | JulIA v1.0 + Alawys v0.1 | same, training Upper |
| Fri 18 · day 7 | PetrIA 5.5 h | JulIA v1.0 + Alawys v0.1 (last day of v0.1) | same, training Lower, Abi walks fast |

(The training days are the Push / Pull / Legs / Upper / Lower week set in v13; yours may differ if you changed it.)

![Today, Sunday 13 Dec](04-hoy-domingo-13-dic.png)
![Today, Monday 14 Dec](05-hoy-lunes-14-dic-semana-de-proyecto.png)

## The year

**Plan → "El año"** with the new dates, the **timeline** at the start (week 1) and at the end, with the **7-day consolidation
6 → 12 Dec 2027**. The last block, P8 AdversarIA, ends on 5 Dec; the consolidation absorbs any delay and never goes below 3 days.

![Plan, El año](06-plan-el-ano.png)
![Timeline, week 1](07-linea-de-tiempo-semana-1.png)
![Timeline, the end of the year](08-linea-de-tiempo-cierre-12-dic-2027.png)

**Background tracks.** JulIA 12 Dec–1 Jan · Hangar 2–22 Jan · **Draftly 23 Jan–12 Feb** · HandyX 13 Feb–5 Mar · Clip Studio
6–26 Mar · Roofy 27 Mar–16 Apr · Amazon v2 · Stripe v2 · Uber v2 · Notion v2 · Spotify v2 · Cursor v2 (to 1 Oct) · Pilots
2 Oct–12 Dec 2027. The handover reminder for JulIA is on 31 Dec (1 Jan is a day off).

![De fondo](09-de-fondo-apps-secundarias.png)

**Quarterly review** on 13 Mar (also 13 Jun, 13 Sep and 12 Dec). Weight points: 97 kg on 13 Mar, 84 on 13 Jun, 80 on 13 Jul.

![Quarterly review](10-revision-trimestral-13-mar.png)

## The routines

Ajustes → Rutinas del día lists the four defaults first (24 day routines: 4 presets × project/window week × weekday, Saturday,
Sunday). The 8 am one is "para días de recuperación": its close crosses midnight, so on those days the question appears from 23:00.

![Ajustes, default routines](11-ajustes-rutinas-por-defecto.png)
![8 am routine](12-rutina-8-am-recuperacion.png)

## Migration

First open after the update: what was ticked, published or shifted before 12 Dec on Year 1 blocks (except PetrIA and P0) is moved
to a backup, and the notice says what was left out. "Deshacer" brings it all back. Logged hours, notes, leads and posts are not touched.

![Migration notice](13-migracion-aviso-con-deshacer.png)

## Checks

`npm run roadmap:check` · `npm run typecheck` · `npm test` (1250+ tests pass) · `npm run build` · `npm run peso` (inside the 290 KB cap) ·
`npm run v2:revision` (no failures; it now runs on Mon 14 Dec 2026) · `npm run a11y` (no violations).

## Decisions worth knowing

- v14 wins where it differs from v13 (presets instead of the single routine, Draftly #3, dates). Nothing of v13 was removed.
- The plan's own origin (`T0`) stays on Monday 16 Nov 2026, so plan weeks and bimesters still count from there (the Plan card on day 1
  says "semana 4 de 9" for that reason). The day counter does count from 12 Dec: day 1 is the 12th. Moving T0 would shift every date.
- Milestone dates were moved 13 days as written (13 Jun and 13 Sep). Ask: keep the original 31 May / 31 Aug instead?
- "Earlier progress = zero" is a reversible backup, not a delete.
- With the 8 am preset, the close after midnight belongs to the next calendar day, so those 30 minutes cannot be ticked on the previous day's screen.
- Tool `rag-cite` is marked "a confirmar": the doc says ~18 Aug but not sure.
