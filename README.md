# Glimpses of This Century — futures played by THE LAST DAY OF AIs

A standalone, dependency-free HTML/JS page that replays simulated futures of the game *THE LAST DAY OF AIs* on one chart drawn after Alfred H. Barr, Jr.'s 1936 diagram for *Cubism and Abstract Art*. It opens with the real past (2015–2026). From 2027 each history is a full game played by the game's own engine, one season a turn, drawn at the season and year it actually happened. Events emerge one at a time with the technology that activated them; each history leaves a trace, and the next one shows where it diverges.

It has two modes, both offered on the cover:

- **Glimpses** (Enter, under the title on the cover): the 115 histories one after another. The first plays in full, the second only its turning points, and the rest as broad sweeps that rush into their endings.
- **Interventions** (the button at the bottom-right corner, there from the cover on and at any moment of the Glimpses): pick a kind of role, a state, a non-state organization or big tech, and you are assigned one of its important roles at random; then at 2028, 2031 and 2035 choose what that role puts first, from the actions the game itself offers it at that moment. The history you choose is drawn as it unfolds, to its ending.

## Start

Open `index.html` directly, or serve the folder:

```bash
python -m http.server 8000
```

and open **http://localhost:8000**. There is no install or build step. The data ships as scripts (`story-data.js`; for the Interventions mode, `interventions-data.js`, 50 KB, loaded when the mode opens, and one file per role in `interventions/`, about 0.5 MB each and 6.4 MB in all, loaded when the role is chosen), so `file://` works too. The Jost and Oswald fonts load from Google Fonts; offline, the page falls back to Futura / Century Gothic / Arial Narrow.

`index.html` is the only working file. The portable single-file copy, `Glimpses_of_This_Century.html`, is packed only when submitting and is not kept in the repository:

```bash
node build-standalone.cjs
```

## What the chart shows

- **The real past (2015–2026), at the top.** Real technologies at the year they first appeared, with who made them (Transformer, 2017, Google; RLHF, 2022, OpenAI; autonomous drones, 2024, Ukraine; coding agents, 2025, Anthropic and OpenAI; …), and familiar real events they made possible: AlphaGo beats Lee Sedol, the Cambridge Analytica scandal, AlphaFold, the US chip export controls, ChatGPT, the pause letter, the Hollywood strikes, Bletchley Park, the Biden deepfake robocall, the EU AI Act, the Nobel prizes for AI, DeepSeek-R1 and Stargate. The source is `pipeline/real-prologue.json`. Every technology the game hands out at the start (34 in all) is here, at its real year and maker, so nothing appears all at once at the 2027 line. This part is shared by every history: it plays once at the start of the loop, one technology or event at a time in time order (in a year, technologies first, each after the ones it builds on), and then stays on the sheet. The real past is spread wider (95 px a year) than the future (42 px a year), because it holds several technologies and events a year.
- **The red 2027 line.** From here on, every history is simulated by the game's engine, which starts in the winter of 2027. (If the game's starting technologies ever include one that is not in the real past, a strip for it appears just below the line, marked "held at the start".)
- **A fully developed future.** Each history from 2027 draws:
  - every technology the game's actors reach (about 45), at its season and year and with who reached it first, linked to its prerequisites;
  - about one game event a year (about 23), where an event can recur in a new place ten or more years after it was last shown;
  - the more notable regime changes from the game's politics (about 4: coups, revolutions, corporate takeovers, seizures of total control), at most one every three years;
  - milestones of the game's world measures (AGI progress at 50 and 100, AI risk at 50 and 75, global tension at 60), in spaced capitals;
  - published forecasts that fit the history (`pipeline/forecasts.json`), in italics with their source: the AI 2027 scenario, Aschenbrenner, Microsoft and Constellation, Kurzweil, IBM, the IEA, Epoch AI, Goldman Sachs, Amodei, McKinsey, the 2024 survey of AI researchers and Hinton. A forecast appears at its forecast year, or later, at the first season its conditions hold (its technology reached, any world measure met), only within its window and before the history ends; the mark says whether the history keeps the date. (`FORECAST_EARLIEST_LEAD_YEARS` in `build-iterations.mjs` would let a history beat a forecast; it is 0, because early forecasts pile into rows that are already full.) Kurzweil's Turing test is no longer a forecast: GPT-4.5 passed a three-party test in March 2025, and it is in the real past.
- **Five futures.** Every history ends in one of five futures: Silicon Ascendancy, Corporate Dominion, the Panopticon Peace, the Butlerian Accord and the Great Collapse. The game's two other ways to stop, the clock running out in 2085 and the player's government falling, are not finales: the pipeline lets the game run until 2125 (the reach of its population projections) and lets the world play on when the seat's government falls (`pipeline/game-settings.mjs`), so every history reaches one of the five.
- **Endings at their year.** A history's ending appears at the year the history ended, with the arrow from the technology that triggered it; when it is over, a small red square stays in the traces, so the sheet shows when futures end. The row at the foot of the sheet is the tally of endings so far.
- **Each history at its own seasons.** The history being played puts every event at the season and year it happened in that history (a season is a quarter of a year's row; the mark reads, for example, "Spring 2031"), so its path always runs down the sheet in time order. The red cursor sits on the event's row, drawn as a red line fixed across the screen with the year in large red figures at its right end; both stay still while the sheet moves under them, only the number changes, and the camera brings each row being told to that line. During a broad sweep the cursor runs with the drawing front and gives its year. The clock at the bottom right shows the year alone. An event keeps its horizontal position in every history (the embedding below) and only moves sideways if another label is in the way. A technology sits at the season it was first reached, above the events it activates and above the technologies it leads to.
- **Traces.** When a history ends, its labels fade, and its arrows plus a dot for each event remain as faint lines. Over 115 histories, each event leaves a column of dots, which shows how widely its timing varies across futures. Routes taken often grow darker.
- **Nodes:** events (lower case, 17 px, semibold), the technologies that activate them (capitals, 16 px, regular weight, in Barr's arcs), and the endings along the foot of the sheet (fixed, with a tally).
- **Actors are marks, not nodes.** In red inside each arc is who reached the technology first; in red under each event is where it fired.
- **Tech tree:** fine solid arrows with open heads ("builds on") link each technology to the prerequisites it builds on (the game's `pre` field, and the real lineage in the prologue). A link may pass through prerequisites that are not drawn, and a link implied by a longer drawn chain is left out. In a history, a link draws on when the second of its two technologies appears; it can start from a real technology in the prologue.
- **Arrows:** technology → event (or ending) ("made possible") are lines of round dots with filled heads, so they cannot be mistaken for the solid tech-tree arrows. Both are drawn as trees of right angles (`routeEdges` in `app.js`): a source drops one trunk straight down (its arrows of one kind share it, the two kinds side by side), each arrow branches off in a horizontal run in a free lane between the rows and drops straight into the top of its target, or comes into the near side of the target's words when the target sits level with its source. Corners are rounded (14 px), so arrows cross each other only at right angles. Each arrow's route is chosen among candidates (straight down; one branch lane near the source or the target; routes that step down around each word in the way; routes that thread between the rows, stepping to a free lane before each word): crossing words costs most, running along another source's arrow next, then bends and length. Arrowheads are always at the end of a straight run into the words (94 % within 30° of the label's middle, none pointing away). Nodes have no backing boxes; over all 11,666 arrows of the 115 histories, 20 % still cross some word on a crowded sheet (it was 60 % with the earlier curved arrows), and the length of arrow running through words fell by 82 %. Lines are dark grey like the words; the arrows into the node being told are black with it.
- **Upstreams:** while a technology or event emerges, what it comes from (the technologies it builds on, or that made the event possible) turns black with it (all other words on the sheet are dark grey, their red marks red), with no glow or halo, fading back to grey when the next step begins; the ones a step further back are brought fully into view, in grey. The camera frames the direct upstreams when they are near. A direct upstream outside the view gets a temporary stand-in at the upper end of the visible part of its arrow, clear of other words (where the arrow is crowded all along, at the nearest free spot, joined to the arrow by a short dashed red line); the stand-in goes when the highlighting is over. A stand-in is superimposed, not in its own place, so its words sit on a wash of darker paper (`PROXY_WASH_COLOR`, feathered at the edge, not a box), which also keeps them legible over the lines beneath.
- **Changes between histories:** events missing from the previous history get a red NEW tag, and the first of them is marked "history diverges here". At the ending, the caption counts the new events and names the events of the last history that did not happen this time.
- **The cover:** the title, and under it, in much smaller type, an introduction to the ideas behind the sheet: Barr's 1936 genealogy of modern art turned toward a century that has not happened; the real past above the red line, a game replaying the future from the same present with different dice below it; no run a prediction, all of them together glimpses of how much is already decided, how much is open, and how many roads lead to only five futures. The texture thins gradually behind the words (a soft radial fade, not a box). Behind the title, every history's arrows (and a dot for each event, a red square for each ending) are laid one over another at low ink on a canvas, drawn with the earlier, freestyle curved arrows (`routeEdgesFreestyle` in `app.js`, kept for the cover only, because its looser linework reads better as a background than the chart's right-angled trees) and baked into one image (`cover.webp`, 2400 px wide, opaque on the paper colour, about 0.8 MB) that shows at once and fades in over 3 seconds, so the ink darkens as the layers would accumulate; without the image the page paints the layers live, all within 3 seconds as far as the histories are laid out by then, so the cover darkens where the futures share their paths. It shows the sheet from the 2027 line down, filling the screen.
- **Pace across the histories** (`TURNING_POINT_*` and `BROAD_*` in `app.js`): history 1 plays every step. History 2 plays only its turning points (world milestones, events of world scope, regime changes, the first event it does not share with history 1, and its ending, each with the technology behind it), 0.9 beats a step. From history 3 each future is one sweep: the camera runs down the whole width of the sheet while the history's arrows draw in and its words appear faintly (60 %) as the front passes, slowly through the crowded early years and faster toward the end, then it closes in on the ending. The first sweep takes 5 beats and each next one 15 % less, down to 0.9 beats, with its ending 1.6 beats down to 0.8. A full loop takes about 13 minutes at the default pace.
- **Order of histories:** 115 ordinary games, one per seed (1001–1115), shuffled into a fixed order. The player's seat rotates through all 60 roles the game's own role picker offers (the four major powers, the other 26 countries, the 22 companies, the 8 movements; `pipeline/game-roles.mjs`), one role per seed in the picker's order, so each role holds the seat about twice. No choice is scripted: every actor, the seat included, is played by the game's own smart bot, so each future is what the game does by itself. Captions name each history's seat. When the seat's government falls, the world plays on: the fall is a regime change on the sheet, not an ending.

## Controls

The sheet fills the window. The title, the endings tally, the caption and the transport bar float over it.

- **Panels** (the title, the endings tally, the caption, the timeline) are not shown on the cover or while the histories play; they appear while you look around (a click on the sheet, or Space, pauses) and go again when play resumes. `?panels=shown` keeps them shown, for screenshots and checks.
- **Enter**, the small round button under the title on the cover, plays the Glimpses. It also takes the browser full screen; Esc leaves full screen. If the browser declines, the histories play in the window.
- **No boxes.** The title, the tally, the caption, the transport, the corner buttons and the Interventions panel are lettering straight on the sheet, with no fill, border or shadow; buttons turn red on hover. While an Interventions choice is open it replaces the caption, and sits above the transport when the panels are shown. Its text is centred; the role picker, the assignment and the ending stand in the middle of the screen, on a near-opaque, blurred paper backdrop over the whole sheet (choosing who to be happens apart from the world); the turning-point choices stand at its foot, over the sheet.
- **Intervene** (bottom-right corner, always shown) opens the Interventions mode from the cover or at any moment of the Glimpses; in that mode it reads **Roles** and reopens the role picker. `?mode=interventions` opens the mode directly; `&role=<id>&path=<digits>&at=<0–1>` jumps into one path (`path=213`: the second option in 2028, the first in 2031, the third in 2035), for screenshots and checks.
- Play / Pause (Space, wherever the focus is: it is caught before any focused button or slider; only a text field keeps its spaces). **The grand timeline** (after the four-act version): the parts of the loop as buttons, 0 · The real past, 1 · One future, 2 · Turning points, 3 · Five futures (the many courses rushing into the five futures; or the ← → keys), then one red line for the whole loop with a tick where each part begins; click or drag it, or use ← → on it, to move. In the Interventions mode the parts are the start and each turning point passed, and the line covers what is built so far.
- `?arrows=over` draws the arrows above the words instead of below them (with no backings the difference is only which ink lies on top).
- **Sound on / Sound off** (top right, or the M key). Sounds are synthesised in the browser (`sound.js`, Web Audio, no files) and play only while the sequence plays forward. Pitch follows the horizontal position on the sheet, on a pentatonic scale from left to right, so a cluster keeps its register. Technologies ring as small bells; events knock like a marimba, with an added fifth when the event is new and a low tritone where a history diverges; each ending has its own chord (Great Collapse with a rumble, the fall of the government sliding down). Browsers start audio only after a click, so sound begins with Play.
- **The tone of a sound follows what it marks** (`darknessOf` in `app.js`, read from each node's name and description by weighted word roots, 0 to 1):
  - **Dark events** (coups, purges, surveillance, displacement, crashes…) knock lower, up to an octave, on an ominous scale instead of the pentatonic, with a filtered sawtooth, a low drone, a rumble and, darkest, a minor second rubbing against them.
  - **Catastrophes** (war, mass death, extinction, plague, bioweapons; `CATASTROPHE_PATTERN`) are mourned: after the knock a low bell tolls three times while a lament falls in minor, about seven seconds in a long reverb.
  - **Urgent events** (emergencies, escalation, attacks, shocks, coups; `URGENT_WORD_WEIGHTS`) add quick staccato alarm pulses on a rubbing semitone, more of them the more urgent.
  - **Dark technologies** (warfare AGI, surveillance, social credit, propaganda, bioweapon design…) ring as a lower, muffled bell on the ominous scale, with a tritone and a minor second inside it and a low hum under it.
  The classification is by words, so it is approximate; the word lists are at the top of `app.js`.
- The line covers the real past and all 115 histories.
- **The futures play in a new order on every load.** `?order=fixed` keeps the stored order; `?order=<number>` gives a repeatable shuffle, for screenshots and checks.
- **Pace** sets steps per second (0.2–6, default 0.5). The camera centres on each emerging event or technology; once it has stopped and the node has faded in, the view holds still for a moment for reading (one second at the default pace; `READING_HOLD_BEATS` in `app.js`). At the default pace a technology takes about 2.1 seconds, an event about 2.4, and a history about 3½ minutes.
- **Looking around (Glimpses):** a click (or tap) on the sheet pauses and shows the panels and the timeline. While paused, drag the sheet to pan (dragging never selects text), and zoom with the mouse wheel, a touchpad pinch or two fingers, about the pointer; hover over a technology or event (or tap it) and it turns, on the sheet, into a card with its description (kind, date and who, the name, what it is, what it builds on), drawn at screen size whatever the zoom on a feathered paper ground; everything upstream of it on the sheet turns black with the arrows between, faint words coming up to full strength. A hover takes effect once the pointer has rested on the node for 0.3 s (`HOVER_DWELL_MILLISECONDS`), and a pointer already resting on a node when the click pauses inquires it the same way; a tap inquires at once. The card stays while the pointer rests on it; the caption reads the same. `?inquire=<node id>` with `?at=` opens on an inquiry, for screenshots and checks. One more click on the sheet, away from the words, resumes: the pan and zoom are dropped and the panels go. A drag or pinch is never taken for a click. While shown, the panels sit on a soft paper backing (translucent, blurred, feathered at the edge, not a box) so they stay legible over dense linework.
- **Quick start:** after Enter the real past opens within a second (a 0.25-beat opening, `PROLOGUE_INTRO_BEATS`), so the sheet is never empty for long.
- `?at=0.31` in the URL opens at that fraction of the loop (used by the QA screenshots).

## Interventions mode

- **Roles:** three kinds, each a pool of important roles set from the game's own data at the start (`interventionRolePools` in `pipeline/game-roles.mjs`): **State**, the game's four major powers (the United States, China, India, the European Union); **Non-state**, the four organizations with the largest following (the Catholic Church, Islamic Cooperation, Buddhist Networks, Open Society); **Big tech**, the companies the game classes as AI firms (Google, Microsoft, OpenAI, NVIDIA, Tencent, Anthropic). The viewer picks a kind and is assigned one of its roles at random, and may draw again.
- **Turning points:** winter 2028, 2031 and 2035 (`TURNING_POINT_YEARS` in `pipeline/run-interventions.mjs`). Until the first, the game's bot plays the role.
- **Short panels.** The picker reads "Who will you be? Pick a side. You get one of its roles at random." with State (a major power), Non-state (a faith or movement), Big tech (an AI company); the assignment "You are China. In 2028, 2031 and 2035, choose which way to lean." with Begin, Draw again, Another side.
- **No counts.** The viewer is never told how many histories were played: no "of 115" in captions, clock, masthead or tally ("Endings so far"); how common a node is reads in words ("Appears in most histories"), and who first reached a technology reads "First reached most often by Google, then the United States and Microsoft".
- **Options: one axis, left or right.** Each turning point asks which way the role leans: **← Humanity & security**, **Stay the course**, or **Development →**. The game's actions are sorted onto the axis (`OPTION_LEANS` in `pipeline/run-interventions.mjs`): toward humanity and security, e.g. restricting AI, an AI safety treaty, chip export controls, welfare, retraining, reining in a corporation, protest, lobbying, charity; toward development, e.g. accelerating AI, research, automation, data centres, open-sourcing a model, AI companions, lobbying for deregulation. Wars, covert operations, violence and market moves are never offered; they stay with the bot. Each side's option is the role's best action of that lean that the game offers then (`listAvailableActions`, best target, ranked by the bot's `estimateOptionValue` per cost), with one short line of description (`SHORT_OPTION_DESCRIPTIONS` in `build-iterations.mjs`). The chosen action becomes the role's priority until the next turning point: whenever the role acts (once a year, in its own season) it does that action first, and the bot plays the rest of its turn. Staying the course lets the bot play the role as it would.
- **Played in advance:** every path was played by the game's engine before (3 × 3 × 3 = 27 paths a role, fewer where a game ends early; 372 for the 14 roles). The paths of one role share their past up to each turning point exactly, so choosing only adds the next period. The ending panel says how the role's other paths end.
- **On the sheet:** the chosen history plays at a brisker pace (a technology 0.8 beats, an event 1.0) and stops at each turning point with the choice panel. What is already drawn keeps its place when the history grows. Each choice leaves a dashed red rule at its year, with a label (on paper, where it covers no words) saying what was chosen.
- Every path ends in one of the five futures; the ending panel says how the role's other paths divide among them.
- **Loading:** `interventions-data.js` (the roles, their ending counts, and the nodes the 115 histories never reach) loads when the mode opens; each role's branches (`interventions/role-<id>.js`) load when the role is chosen.

## Spatial embedding (horizontal axis)

Computed in `pipeline/build-iterations.mjs`:

1. Each node gets an ending profile: the share of each ending's histories it appears in (normalised per ending, so frequent endings do not dominate).
2. Endings are ordered by brute force over permutations so that endings sharing many events sit next to each other (cosine similarity of their profiles).
3. A node starts at the profile-weighted average of the ending positions.
4. Twelve smoothing rounds pull each event toward the events it most often shares a history with (top 5 by co-occurrence cosine) and toward the technologies that activate it, keeping 45 % of its own ending signature. Tech-tree links pull linked technologies together with a smaller weight.
5. Future years are not all the same height: a year's row is 14 px for each node a busy history (the 90th percentile) places in it, and at least 72 px, so the crowded years around AGI (2028–2033) and 2041–2045 are taller.
6. Events are spaced evenly by rank (the embedding sets the order; even spacing keeps labels legible). Every technology and event sits inside its own year: it moves sideways for room, then up or down within its year, and only if the whole year is full does it go lower (about 5 % of future technologies, almost all in the crowded years 2028–2033). Technologies are no longer lifted above the events they activate or the technologies they lead to; arrows between nodes of the same year come in from the side. In the real past, a game technology keeps its embedded position, and the others sit between their tech-tree neighbours.

## Data pipeline

The pipeline drives the game's engine directly. Paths below assume the game lives at `../2603_theLastDayOfAIs`.

```bash
GAME=../2603_theLastDayOfAIs
mkdir -p pipeline/output

# 1. Ensemble: 120 full games (all 60 playable roles × 2 seeds; one season a turn, to an ending or 2085), 14 processes at a time
node pipeline/parallel-batch.mjs $GAME 2 0 pipeline/output/ensemble.json
node pipeline/analyze-plays.mjs $GAME pipeline/output/ensemble.json pipeline/output/ensemble-summary.json

# 2. Histories: 115 ordinary games (seeds 1001–1115), every actor played by the game's own bot
node pipeline/run-histories.mjs $GAME pipeline/output/histories 115 1001

# 3. Interventions: for each role in the three pools (14), the tree of branches (one process per role)
node pipeline/run-interventions.mjs $GAME pipeline/output/interventions 3001

# 4. Story graph, embedding and iteration list → story-data.js; the Interventions branches → interventions-data.js
node pipeline/build-iterations.mjs $GAME pipeline/output/histories pipeline/output/ensemble-summary.json pipeline/output/ensemble.json story-data.js pipeline/output/interventions interventions-data.js

# 5. The cover's texture → cover.webp (headless Chrome or Edge; re-run whenever story-data.js changes)
node pipeline/bake-cover.cjs
```

Pack the portable copy (`node build-standalone.cjs`) only when submitting; it carries every role's Interventions branches inline, so it is about 11 MB.

| Script | Role |
| --- | --- |
| `pipeline/batch-play.mjs` | Plays full games with the engine's smart bot for given roles and records techs, events, regime changes and world metrics, dated by season (2031.25 is spring 2031). A maximum of 0 turns means the game's own length. |
| `pipeline/parallel-batch.mjs` | Runs `batch-play.mjs` for every playable role, 14 processes at a time, and merges the results. |
| `pipeline/game-roles.mjs` | Every role a player can take in the game, in the order of the game's role picker (major powers, other countries, companies, movements). Used by the ensemble, the histories (rotating seats) and the Interventions mode. |
| `pipeline/bake-cover.cjs` | Opens `index.html?bake=cover` headless; the page lays out every history, routes its arrows with the freestyle curved router, paints them with the dots and ending marks onto one canvas, and returns it as WebP; saved as `cover.webp`. The packed copy carries it inline. |
| `pipeline/game-settings.mjs` | How the runners play the game so that every history ends in one of the five futures: games may run to 2125, and a fallen government of the player's seat does not end the game. |
| `pipeline/analyze-plays.mjs` | Summaries: endings, tech timing, event frequencies, world metrics, each terminal ending's cumulative chance. |
| `pipeline/run-histories.mjs` | Plays one ordinary game per seed in parallel processes and writes `history-<seed>.json`. |
| `pipeline/run-interventions.mjs` | For each role, plays one game to the first turning point, reads the role's options from the game, then copies the game once per option and plays to the next turning point, and so on; after the last, each branch plays to its ending. Writes `role-<id>.json` and `roles.json`. |
| `pipeline/game-recorder.mjs` | Records a game turn by turn (first holders of technologies, events with their driving technologies, decisions, regime changes, world measures); shared by `fork-run.mjs` and `run-interventions.mjs`. |
| `pipeline/fork-run.mjs` | Plays and records one seed. `run-histories.mjs` uses it with the bot's own policy and no fork; it can still replay a snapshot under scripted policies for experiments. |
| `glossary.md` | Every technology, event, forecast, milestone, regime change and ending on the chart, in English and Chinese, with its year. Rebuild with `node pipeline/build-glossary.cjs` after `story-data.js` changes; the descriptions are in `pipeline/glossary-terms.cjs`, and the script lists any term without one. |
| `pipeline/forecasts.json` | Published forecasts: label, forecast year, window, causing technology, required world measures, source, text. |
| `pipeline/real-prologue.json` | The real past: technologies (year, maker, game technology id where there is one, real prerequisites; every technology the game hands out at the start must be here) and events (year with the month as a fraction, place, activating technology, text). Edit it to change the prologue, then re-run `build-iterations.mjs`. |
| `pipeline/build-iterations.mjs` | Selects each history's telling events, builds the union graph and the tech-tree links between the technologies on it, computes the embedding, writes `story-data.js`. Given the Interventions output, it builds every branch the same way and writes `interventions-data.js`: each choice keeps only the steps of its own period, and nodes the 115 histories never reach are placed beside what they come from. |
| `pipeline/tune-endings.mjs` | Edits one condition range of a terminal ending in the game's `data/world_events.json`, leaving the rest of the file untouched. |

## Changes made to the game for this work

In `2603_theLastDayOfAIs` (uncommitted). The game was designed in early 2026 with one turn a year from 2025; it is now retuned to forecasts as of December 2026.

**One turn is one season.**

- `engine/world.js`: the game starts in the winter of 2027 and runs to 2085 (232 turns). `TURNS_PER_YEAR = 4`, and helpers convert the model's yearly rates: a chance or catch-up rate per year → per season, an amount per year → a quarter, a factor per year → its fourth root, years → turns. Every log entry carries the season and a fractional date.
- `engine/simulation.js`: income, standing costs and research are paid per season. Adoption, unemployment, inequality, tradition, unrest, legitimacy, ideology and followers move at the seasonal rate. GDP growth is measured over the last four seasons. Each computer-played actor acts once a year, in its own season, with a year's power points, so the balance of actions is unchanged; the human player acts every season.
- `engine/eventSystem.js`: event chances in the data stay per year and are rolled each season at the seasonal chance; a country, company or movement has at most one event a year and the world at most two, as before. Cooldowns in the data are in years.
- `engine/politics.js`: revolutions, coups, self-coups, thaws and transitions roll at seasonal chances; elections every four years in the autumn; war attrition, exhaustion and armistice spread over the seasons.
- `engine/research.js`, `engine/actions.js`: diffusion rolls per season; crash programmes give 60 % of a year's research; export controls and sanctions last a year and three years.
- `main.js`, `tools/play.mjs`: show the season ("Summer 2027"), and income and research per season.

With one turn a year, a lab could finish at most one technology a year however much it spent; seasons remove that cap, which alone brings AGI about twelve years earlier.

**Starting technologies as of the end of 2026** (`data/initial_techs.json`). Added: multi-agent orchestration (Google, Microsoft, OpenAI), synthetic reality and creative-arts AI (Google, OpenAI; video for TikTok, Alibaba, Tencent), robotic foundation models (Google, NVIDIA, Tesla), scientific discovery AI (Google), autonomous drones and AI cyberweapons (United States, China), strategic intelligence (United States), each with its prerequisites. Removed, as not yet real: market-prediction AGI (United States, Alibaba) and thought-to-text wearables (Apple).

**Pace from current projections** (`engine/techData.js`, `engine/techMechanics.js`, `engine/simulation.js`):

- Recursive self-improvement now builds on automated R&D, world models and multi-agent systems, no longer on quantum ML, deep value alignment, strategic forecasting and a state AGI agency.
- AGI progress reaches 100 when the most capable actor matches the path to recursive self-improvement (it used to need almost every technology in the tree, biology included).
- Total labor displacement now builds on production AGI and multi-agent systems (it used to build on robotic foundation models directly, and so came before production AGI).
- Research costs: self-improving code 3000→1500, world model 3000→2250, automated R&D 3000→2250, interpretability 3000→1500, formal safety 3000→2250, value alignment 3750→3000, drug discovery 2250→1125, personalized propaganda 2250→1125, bioweapon design 3000→1500, drone swarms 3000→2250; slower, because they depend on deployment rather than research: total labor displacement 3000→7500, production AGI 3000→7500, corporate sovereign 3750→6000, quantum ML 3750→7500.
- Dark-web cults and open-source weaponization 2250→1125 (cheap work for a militant group).
- `engine/ai.js`: a non-state actor with militancy below 0.5 (the churches, Open Society, the Mars Society, Greenpeace) no longer sets out to build dark-web cults, open-source weapons, bioweapons, pandemic warfare, blackmail infrastructure, cyberweapons, autonomous drones or drone swarms. Before, the Catholic Church was the first maker of both dark-web cults and open-source weaponization in every history; now Al-Qaeda is.
- `data/initial_techs.json`: China starts with synthetic media and personalized propaganda AI, which the real past now records in 2025 (GoLaxy's AI personas, reported August 2025).
- AI risk responds faster to risky technology (scale 600→400, catch-up 20 %→30 % a year).
- `data/world_events.json`, the endings, balanced so that no ending dominates (before, Corporate Dominion ended half the histories and the Butlerian Accord and the Great Collapse almost none):
  - Corporate Dominion: a quarter of its earlier chances again (corporate sovereign AI 0.01→0.00275 a year, governance as a service 0.02→0.0055, synthetic democracy 0.015→0.0042). It rolls for every company every season, so it had far more tries than any other ending.
  - The Butlerian Accord: possible at the tension the world actually has (it needed global tension to fall toward 25; now it rises from none at 65 to full at 35), from AI risk 55 (was 65), and also driven by democratic oversight protocols (0.008 a year), not only by the treaty and constitutional AGI, which come late.
  - The Great Collapse: from global tension 40 to 70 (was 75 to 95, a level the world rarely reaches) and AI risk 45 to 80 (was 50 to 85), with stronger drivers (pandemic warfare 0.06, self-replicating agents 0.045, full-spectrum warfare 0.06).
  - Tested on 118 seeds before the rebuild; Silicon Ascendancy and the Panopticon Peace unchanged.
- **Anthropic, a new company** (the game had none): `data/economy.json` (market shares about 60 % of OpenAI's, from its 2025 revenue run rate: 0.5 % of the US economy, 0.1–0.2 % in nine others, taken from the small companies so every country still sums to 100), `data/actors.json` (home the United States, research intensity 6 like OpenAI, aggression 0.4, safety focus 1), `data/initial_techs.json` (language models, RLHF and Constitutional AI, coding agents, agents and multi-agent tools, multimodal input; no image or video generation). It is last in both lists, because starting technologies are matched to companies by position. `engine/data.js` and `engine/ai.js`: a company's safety focus (0–1, only Anthropic's is set) adds the technology's safety value to how much the company bot wants it, so Anthropic weighs interpretability, formal safety and alignment as much as frontier work. In the real past, "RLHF & Constitutional AI" now credits OpenAI and Anthropic.
- `engine/actions.js`: a corporate takeover of a state installs authoritarian rule, not anarcho-liberalism. In the game, anarcho-liberal means an open, minimal state with elections; a country run as a company town by a private army is unelected rule by force. The chart names the result "now ruled by" the company.

Median years in the 115 histories (old game in brackets): AGI progress 50 in 2028.5 (2039), AGI 100 in 2031.25 (2058), self-improving code 2027.5 (2027), automated R&D 2028.5 (2037), world model 2028.75 (2029), drone swarms 2028.75 (2037), production AGI 2031.25, total labor displacement 2032.5 (2032), drug discovery 2031.25 (2043), recursive self-improvement 2031.25 (2057), formal safety 2032.75 (2049), AI risk 50 in 2038.25 (2051), bioweapon design 2043.75, dark-web cults 2046.25. Endings, the five futures only: Silicon Ascendancy 28 (24 %), Corporate Dominion 24 (21 %), the Great Collapse 22 (19 %), the Butlerian Accord 21 (18 %), the Panopticon Peace 20 (17 %); histories end between 2036 and 2065 (median 2047.75). The 120-game ensemble (every role, two seeds) ends: Corporate Dominion 32, the Butlerian Accord 32, Silicon Ascendancy 25, the Great Collapse 18, the Panopticon Peace 13. The Panopticon Peace and the Butlerian Accord drivers were raised once more (panopticon 0.03, glass fortress 0.075, neural surveillance 0.045; international treaty 0.04, constitutional AGI 0.066, oversight protocols 0.01) once the government's fall no longer ended games.

**Checks after every rebuild** (December 2026 review): no technology or event comes before anything it builds on or is caused by (11,666 links in 115 histories); every real-past item is in its own year; 28 of 4,894 future technologies (0.6 %) sit a year below their own because their row is full.

`tools/playtest.mjs` in the game still assumes 30 turns, now 30 seasons, and its targets were calibrated for one turn a year.

## QA

```bash
node qa/screenshots.cjs                     # index.html at the overview and four moments
node qa/screenshots.cjs index.html 0.31 0.6
node qa/screenshots.cjs index.html view=100,150,1500   # overview camera fixed on one region: x,y,width in sheet units
node qa/screenshots.cjs index.html "panels=hidden&at=0.31"
node qa/screenshots.cjs index.html "mode=interventions&role=USA&path=21&at=0.6"   # Interventions: a path, part way
```

Uses headless Chrome or Edge and writes PNGs to `qa/shots/`.

## Limitations

- The real past is crowded in 2023–2025; a technology can sit a row below its year when its row is full. Its mark gives the true year.
- A technology placed in the same year as the event it activates is lifted about two years up the sheet so its arc fits above the event; its mark still gives the true year.
- Labels exist only for the history being played. Earlier histories are lines and dots; hover works on the live history and the real past.
- Event selection keeps about one game event a year from 2027 (scored by rarity, world scope and the protagonist); the engine fires several hundred per history.
- Most forecasts fit every history, because the game reaches their technologies early; the IBM quantum computer never fits (quantum ML arrives around 2041), and Hinton's extinction odds fit about four histories in five.
- Some threats arrive later in the game than they may in reality: bioweapon design about 2042, dark-web cults about 2046 (the militant groups research slowly), open-source weaponization in only 6 histories.
- Each history is laid out when it is first needed; the traces of later histories fill in over a few seconds after the page opens.
- Real technologies in the prologue appear with their real maker and year even when the game's data gives a different first holder.
