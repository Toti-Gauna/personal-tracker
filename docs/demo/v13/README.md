# Plan v13 · demo note

One-year plan: 29 Nov 2026 → 29 Nov 2027. Source of truth: `docs/prompts/plan-v13.md`.
All screenshots come from a fresh install on a 390 × 844 phone with a fixed clock, so nothing is logged yet: PetrIA and the principal
track show as behind (that is the delay alert working), and the videos shown were typed in for the demo.

## What changed, in one look

| Area | v12.4 | v13 |
|---|---|---|
| Schedule | 69 blocks to Dec 2028 | 20 items to 29 Nov 2027; the rest is parked in a Year 2 backlog (50 blocks, same order, no dates, nothing deleted) |
| Capacity | 10 h weekdays / 11 h weekends, background taken out of them | Project week 5.5 / 7.5 h = 42.5 h per week; window week 4.5 h every day = 31.5 h |
| Background | 1 h per track | One shared 2 h block per day (1 h each with two tracks, 2 h with one, back to the principal with none) |
| Apps | 10 secondary apps | 11 apps (Hangar is new, second) + Pilots from 26 Aug 2027 |
| Slots | 23 | 8 (build = first 7 days, sell = the rest) |
| Routine | wake 04:00 | wake 05:00, six new day routines (project / window × weekday, Saturday, Sunday) |
| Branches | one plan | BASE and **Modo empleo** (~29 h per week, with a diff and an undo) |

The re-spread engine places each block on whole days from its remaining hours, skips 25 Dec and 1 Jan, and shrinks the Consolidation
(7 days, minimum 3). With the new capacities it reproduces all 19 end dates of the doc (a test checks it).

## Screens

**Today · project week (Mon 14 Dec 2026).** The day follows the project template: 05:30 principal 3 h, Abi + run, Tsoft, principal 3 h,
the background block (only JulIA is running, so it gets the full 2 h), job search, training 18:00–21:00 and the 21:00–22:00 close.

![Today, project week](01-hoy-semana-de-proyecto.png)
![Plan card, project week](01b-hoy-tarjeta-plan-proyecto.png)

**Today · window week (Tue 12 Jan 2027).** "Semana de ventana · 4,5 h netas", the video task of the day ("Subir hoy: …", Tuesday and
Thursday), and both tracks in the background strip (HandyX v1.0 and slot #1 in its sell phase). The delay alert now says that the
background hours only come back when both tracks are paused.

![Today, window week](02-hoy-semana-de-ventana-y-video.png)
![Plan card, window week and video](02b-hoy-tarjeta-plan-ventana-y-video.png)

**Today · weight checkpoint (Sun 28 Feb 2027).** 97 kg checkpoint (110 → 97 → 84 → 80), plus the Sunday weigh-in.

![Weight checkpoint](03-hoy-punto-de-control-de-peso.png)
![Plan card, weight](03b-hoy-tarjeta-plan-peso.png)

**Plan → "El año".** New group with the PetrIA hours check, Videos, the quarterly review, Modo empleo, Interview invite, the window
hours and the Year 2 page.

![Plan, El año](04-plan-el-ano.png)

**Videos.** Two a week (Tuesday and Thursday). Each video goes idea → recorded → edited → uploaded → fixed, with platform, date,
link and views (typed by hand).

![Videos](05-videos.png)

**Quarterly review** (28 Feb, 31 May, 31 Aug, 29 Nov). Weight against the target, applications, interviews, offers, videos and hours
per track. 31 May checks the first offer; 31 Aug checks the signed contract.

![Quarterly review](06-revision-trimestral.png)

**Modo empleo.** Pick the start date of the job: capacity drops to 29 h per week, the sheet shows what drops first (brand and
job-search window, then certifications from the last to the first) and the dates that change. Nothing moves until you confirm, and
"Volver al plan base" restores the previous dates.

![Modo empleo](07-modo-empleo.png)

**Interview invite → Mejora 48h.** Company, role and date create the 48 h checklist (recon, one improved flow, private link + 90 s
video + 1 page, show it at the end) with the rules ("concepto no oficial", public information only…).

![Interview invite](08-interview-invite.png)
![Mejora 48h](09-mejora-48h.png)

**Year 2 backlog.** What did not fit in Year 1, grouped by phase, in the old order and with no dates.

![Year 2](10-anio-2.png)

**PetrIA hours (one-time check).** The plan counts ~55 h done on 21–28 Nov. The app counts what is logged in those days and, if it is
less, offers to add the difference as manual hours (never automatic).

![PetrIA hours](11-horas-de-petria.png)

**Sunday review.** The weekly review adds the videos of the week against the goal of 2 and the weight, and explains the shared 2 h
background block.

![Sunday review](12-revision-del-domingo.png)
![Sunday review, background group](12b-revision-del-domingo-fondo-videos-peso.png)

**Timeline** (lanes, the two days off shaded, window blocks distinct) and **slot #8** (build 24–30 Sep, sell 1 Oct–8 Nov).

![Timeline](13-linea-de-tiempo.png)
![Slot build and sell](14-slot-build-y-venta.png)

**Migration notice.** First open after the update: old shifts cleared, weight goal moved from 95 to 80 kg and the training week set
to Push / Pull / Legs (only if they were still the factory ones). Everything is saved and "Deshacer" brings it back.

![Migration notice](15-migracion-aviso-con-deshacer.png)

## Checks

`npm run roadmap:check` · `npm run typecheck` · `npm test` (all pass) · `npm run build` · `npm run peso` (inside the 290 KB cap;
the Year 2 backlog loads only when its page opens) · `npm run v2:revision` (no failures; the three new pages are in the list) ·
`npm run a11y` (no violations).

## Decisions worth knowing

- P0 (Constelación v1, with your goals) and PetrIA v0 (archived) were not touched: they stay where they were.
- The two answers that came back unselected (booked exams, PetrIA hours) are handled by the app: a booked exam is kept and flagged if it
  falls outside its window; the PetrIA hours check is the one-time prompt above.
- T+2 / T+12 / T+18 are review dates: 31 May, 31 Aug and 29 Nov 2027.
- Phase 1 and the stage start on 21 Nov (PetrIA keeps its start), not 29 Nov, so PetrIA shows as the active block before the plan starts.
- In Modo empleo, the blocks that drop are listed in the Year 2 page; the calendar keeps their old dates (the diff is applied to the
  blocks that stay).
- The yearly goal in the goals list is still titled "Llegar a 95 kg entrenando 6 días" (the title is the goal's identity on your phone);
  its progress uses the new 80 kg target.
