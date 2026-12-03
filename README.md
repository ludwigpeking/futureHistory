# Glimpses of This Century — futures played by THE LAST DAY OF AIs

A standalone, dependency-free HTML/JS page that replays simulated futures of the game *THE LAST DAY OF AIs* on one chart drawn after Alfred H. Barr, Jr.'s 1936 diagram for *Cubism and Abstract Art*. It opens with the real past (2015–2026). From 2027 each history is a full game played by the game's own engine, one season a turn, drawn at the season and year it actually happened. Events emerge one at a time with the technology that activated them; each history leaves a trace, and the next one shows where it diverges.

It has two modes, both offered on the cover:

- **Glimpses** (the red title on the cover): the 115 histories one after another. The first plays in full, the second only its turning points, and the rest as broad sweeps that rush into their endings.
- **Interventions** (the button at the bottom-right corner, there from the cover on and at any moment of the Glimpses): choose any of the 60 roles the game lets a player take (every country, company and movement), then at 2028, 2031 and 2035 choose what that role puts first, from the actions the game itself offers it at that moment. The history you choose is drawn as it unfolds, to its ending.

## Start

Open `index.html` directly, or serve the folder:

```bash
python -m http.server 8000
```

and open **http://localhost:8000**. There is no install or build step. The data ships as scripts (`story-data.js`; for the Interventions mode, `interventions-data.js`, 50 KB, loaded when the mode opens, and one file per role in `interventions/`, about 0.5 MB each and 27 MB in all, loaded when the role is chosen), so `file://` works too. The Jost and Oswald fonts load from Google Fonts; offline, the page falls back to Futura / Century Gothic / Arial Narrow.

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
- **Endings at their year.** A history's ending appears at the year the history ended, with the arrow from the technology that triggered it; when it is over, a small red square stays in the traces, so the sheet shows when futures end. The row at the foot of the sheet is only the tally of endings so far.
- **Each history at its own seasons.** The history being played puts every event at the season and year it happened in that history (a season is a quarter of a year's row; the mark reads, for example, "Spring 2031"), so its path always runs down the sheet in time order. The red cursor sits on the event's row, with the year in large red type at its right end (moved left along the line where words are in the way; no backing). During a broad sweep the cursor runs with the drawing front and gives its year. The clock at the bottom right shows the year alone. An event keeps its horizontal position in every history (the embedding below) and only moves sideways if another label is in the way. A technology sits at the season it was first reached, above the events it activates and above the technologies it leads to.
- **Traces.** When a history ends, its labels fade, and its arrows plus a dot for each event remain as faint lines. Over 115 histories, each event leaves a column of dots, which shows how widely its timing varies across futures. Routes taken often grow darker.
- **Nodes:** events (lower case, 17 px, semibold), the technologies that activate them (capitals, 16 px, regular weight, in Barr's arcs), and the endings along the foot of the sheet (fixed, with a tally).
- **Actors are marks, not nodes.** In red inside each arc is who reached the technology first; in red under each event is where it fired.
- **Tech tree:** fine solid arrows with open heads ("builds on") link each technology to the prerequisites it builds on (the game's `pre` field, and the real lineage in the prologue). A link may pass through prerequisites that are not drawn, and a link implied by a longer drawn chain is left out. In a history, a link draws on when the second of its two technologies appears; it can start from a real technology in the prologue.
- **Arrows:** technology → event (or ending) ("made possible") are lines of round dots with filled heads, so they cannot be mistaken for the solid tech-tree arrows. Arrows are spline chains that leave a node straight down and detour around words, choosing the side that crosses fewer other labels. An arrow that comes from above enters a label through its top, arriving along its own direction but never more than 40° from straight down; one that comes mostly from the side (more than 2.2 px across for each px down), level, or from below enters the near side of the words at their middle, arriving level. Either way a short straight piece (14 px) in the arrival direction carries the head, so the head lines up with its line and points into the label (checked over all 11,765 arrows: none points away; 64 % within 30° of the label's middle, the rest within 60° but for 0.1 %). Anything that cannot get around passes under a paper backing that hugs each line of words (one small rectangle per line, so blank paper beside a short line never hides an arrow).
- **Upstreams:** while a technology or event emerges, what it comes from (the technologies it builds on, or that made the event possible) is fully visible and glows faintly red; the ones a step further back glow more faintly still. The camera frames the direct upstreams when they are near. A direct upstream outside the view gets a temporary stand-in at the upper end of the visible part of its arrow, clear of other words (where the arrow is crowded all along, at the nearest free spot, joined to the arrow by a short dashed red line); the stand-in goes when the highlighting is over.
- **Changes between histories:** events missing from the previous history get a red NEW tag, and the first of them is marked "history diverges here". At the ending, the caption counts the new events and names the events of the last history that did not happen this time.
- **The cover:** behind the title, every history's arrows (and a dot for each event, a red square for each ending) are laid one over another at low ink on a canvas, all of them within 3 seconds of the page opening (several layers per tick when the schedule runs ahead; the histories are laid out in longer slices while the cover is up), so the cover darkens where the futures share their paths. It shows the sheet from the 2027 line down, filling the screen.
- **Pace across the histories** (`TURNING_POINT_*` and `BROAD_*` in `app.js`): history 1 plays every step. History 2 plays only its turning points (world milestones, events of world scope, regime changes, the first event it does not share with history 1, and its ending, each with the technology behind it), 0.9 beats a step. From history 3 each future is one sweep: the camera runs down the whole width of the sheet while the history's arrows draw in and its words appear faintly (60 %) as the front passes, slowly through the crowded early years and faster toward the end, then it closes in on the ending. The first sweep takes 5 beats and each next one 15 % less, down to 0.9 beats, with its ending 1.6 beats down to 0.8. A full loop takes about 13 minutes at the default pace.
- **Order of histories:** 115 ordinary games, one per seed (1001–1115), shuffled into a fixed order. The player's seat rotates through all 60 roles the game's own role picker offers (the four major powers, the other 26 countries, the 22 companies, the 8 movements; `pipeline/game-roles.mjs`), one role per seed in the picker's order, so each role holds the seat about twice. No choice is scripted: every actor, the seat included, is played by the game's own smart bot, so each future is what the game does by itself. Captions name each history's seat; "The Government Falls" (the player's country overthrown) names it too, and only a country can lose it.

## Controls

The sheet fills the window. The title, the endings tally, the caption and the transport bar float over it.

- The panels are **hidden by default**. **Show panels / Hide panels** (top right, or the H key) toggles them all at once; the choice is remembered in this browser. `?panels=shown` opens with them shown, `?panels=hidden` forces them off.
- **The title** (the big red "Glimpses of This Century" in the middle of the opening sheet) is the play button. It also takes the browser full screen; Esc leaves full screen. If the browser declines, the histories play in the window.
- **Intervene** (bottom-right corner, always shown) opens the Interventions mode from the cover or at any moment of the Glimpses; in that mode it reads **Roles** and reopens the role picker. `?mode=interventions` opens the mode directly; `&role=<id>&path=<digits>&at=<0–1>` jumps into one path (`path=213`: the second option in 2028, the first in 2031, the third in 2035), for screenshots and checks.
- Play / Pause (Space). **The grand timeline** (after the four-act version): the parts of the loop as buttons, 0 · The real past, 1 · One future, 2 · Turning points, 3 · The landscape (or the ← → keys), then one red line for the whole loop with a tick where each part begins; click or drag it, or use ← → on it, to move. In the Interventions mode the parts are the start and each turning point passed, and the line covers what is built so far.
- `?arrows=over` draws the arrows on top of the words instead of under their paper backings (trial version; the routing still steers around words where it can).
- **Sound on / Sound off** (top right, or the M key). Sounds are synthesised in the browser (`sound.js`, Web Audio, no files) and play only while the sequence plays forward. Pitch follows the horizontal position on the sheet, on a pentatonic scale from left to right, so a cluster keeps its register. Technologies ring as small bells; events knock like a marimba, with an added fifth when the event is new and a low tritone where a history diverges; each ending has its own chord (Great Collapse with a rumble, the fall of the government sliding down). Browsers start audio only after a click, so sound begins with Play.
- The line covers the real past and all 115 histories.
- **The futures play in a new order on every load.** `?order=fixed` keeps the stored order; `?order=<number>` gives a repeatable shuffle, for screenshots and checks.
- **Pace** sets steps per second (0.2–6, default 0.5). The camera centres on each emerging event or technology; once it has stopped and the node has faded in, the view holds still for a moment for reading (one second at the default pace; `READING_HOLD_BEATS` in `app.js`). At the default pace a technology takes about 2.1 seconds, an event about 2.4, and a history about 3½ minutes.
- Hovering a name while paused explains it: for the real past, what happened; for a technology, what it builds on.
- `?at=0.31` in the URL opens at that fraction of the loop (used by the QA screenshots).

## Interventions mode

- **Roles:** all 60 roles the game's role picker offers, grouped as countries, companies and movements (`pipeline/game-roles.mjs`).
- **Turning points:** winter 2028, 2031 and 2035 (`TURNING_POINT_YEARS` in `pipeline/run-interventions.mjs`). Until the first, the game's bot plays the role.
- **Options:** at each turning point, the actions the game offers that role then (`listAvailableActions`), each at its best target, ranked by the game's own bot by its estimated value per cost (`estimateOptionValue`); the best three from different categories are offered, each with the game's own one-line description of the action. The chosen action becomes the role's priority until the next turning point: whenever the role acts (once a year, in its own season) it does that action first, and the bot plays the rest of its turn.
- **Played in advance:** every path was played by the game's engine before (3 × 3 × 3 = 27 paths a role, fewer where a game ends early; 1,586 in all). The paths of one role share their past up to each turning point exactly, so choosing only adds the next period. The ending panel says how the role's other paths end.
- **On the sheet:** the chosen history plays at a brisker pace (a technology 0.8 beats, an event 1.0) and stops at each turning point with the choice panel. What is already drawn keeps its place when the history grows. Each choice leaves a dashed red rule at its year, with a label (on paper, where it covers no words) saying what was chosen.
- The texts of the endings name the viewer's role; for a company or a movement, "The Government Falls" reads "Your Role Is Ousted".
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

# 3. Interventions: for each of the 60 playable roles, the tree of branches (one process per role, 14 at a time)
node pipeline/run-interventions.mjs $GAME pipeline/output/interventions 3001

# 4. Story graph, embedding and iteration list → story-data.js; the Interventions branches → interventions-data.js
node pipeline/build-iterations.mjs $GAME pipeline/output/histories pipeline/output/ensemble-summary.json pipeline/output/ensemble.json story-data.js pipeline/output/interventions interventions-data.js
```

Pack the portable copy (`node build-standalone.cjs`) only when submitting; it carries every role's Interventions branches inline, so it is about 31 MB.

| Script | Role |
| --- | --- |
| `pipeline/batch-play.mjs` | Plays full games with the engine's smart bot for given roles and records techs, events, regime changes and world metrics, dated by season (2031.25 is spring 2031). A maximum of 0 turns means the game's own length. |
| `pipeline/parallel-batch.mjs` | Runs `batch-play.mjs` for every playable role, 14 processes at a time, and merges the results. |
| `pipeline/game-roles.mjs` | Every role a player can take in the game, in the order of the game's role picker (major powers, other countries, companies, movements). Used by the ensemble, the histories (rotating seats) and the Interventions mode. |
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

Median years in the 115 histories (old game in brackets): AGI progress 50 in 2028.5 (2039), AGI 100 in 2031.25 (2058), self-improving code 2027.5 (2027), automated R&D 2028.5 (2037), world model 2028.75 (2029), drone swarms 2028.75 (2037), production AGI 2031.25, total labor displacement 2032.5 (2032), drug discovery 2031.25 (2043), recursive self-improvement 2031.25 (2057), formal safety 2032.75 (2049), AI risk 50 in 2038.25 (2051), bioweapon design 2044, dark-web cults 2046.25. Endings: Silicon Ascendancy 27 (23 %), Corporate Dominion 26 (23 %), the Great Collapse 24 (21 %), the Butlerian Accord 14 (12 %), the player's government falls 13 (11 %), the Panopticon Peace 11 (10 %); histories end between 2035 and 2065 (median 2047.5). The 120-game ensemble (every role, two seeds) ends: Corporate Dominion 28, the Butlerian Accord 25, Silicon Ascendancy 24, the Great Collapse 17, the player ousted 15, the Panopticon Peace 11. Anthropic, new to the game, is first to a technology in many histories (synthetic democracy and self-replicating agents in 31 each, the AGI-managed UBI engine in 30, corporate sovereign AGI in 27).

**Checks after every rebuild** (December 2026 review): no technology or event comes before anything it builds on or is caused by (11,713 links in 115 histories); every real-past item is in its own year; 23 of 4,909 future technologies (0.5 %) sit a year below their own because their row is full.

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
