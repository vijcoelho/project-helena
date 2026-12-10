<p align="center">
  <img src="site/assets/img/helena.jpg" alt="Helena" width="280">
</p>

<h1 align="center">Helena</h1>

<p align="center">
  <b>The layer that checks, on top of Claude Code, Codex and any AI. It starts blank and learns how you work.</b><br>
  Memory that checks itself against the code, a switch to another AI that loses nothing,<br>
  hooks that stop "done" with failing tests, and a benchmark that proves what stays.
</p>

<p align="center">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-black"></a>
  <img alt="Claude Code plugin" src="https://img.shields.io/badge/Claude%20Code-plugin-black">
  <img alt="version" src="https://img.shields.io/badge/version-2.1.0-black">
</p>

---

## Why

I read every Claude Code session I had: 465 sessions across 15 projects. The pattern never changed. I corrected the AI,
it got it right, and the next session it forgot. I had about 60 skills installed and almost none were called at the right
time (63 skill calls against 6,310 Bash calls).

Having a skill is not enough. It has to show up when the request needs it, and stay out when it does not, because every
token in the context is re-read on every message. Helena is the fix:

```
Observe   mine.py              what you repeat and what you correct (reads ~/.claude/projects, masks secrets)
Remember  Obsidian vault       one note per fact; loaded when a session starts, written by itself when it ends
Load      kits + library       skills stay out of context until a request needs them
Prove     eval/run.py          every task runs with and without Helena; a skill only stays if it wins
```

## Contents

- [She arrives empty](#she-arrives-empty)
- [Requirements](#requirements)
- [Install](#install)
- [Other AIs](#other-ais)
- [Your first day](#your-first-day)
- [Commands](#commands)
- [The app](#the-app)
- [What she does on her own](#what-she-does-on-her-own)
- [She checks the work](#she-checks-the-work)
- [Token savings](#token-savings)
- [Configuration](#configuration)
- [Where your Helena lives](#where-your-helena-lives)
- [How it is built](#how-it-is-built)
- [Benchmark](#benchmark)
- [Privacy](#privacy)
- [Update and uninstall](#update-and-uninstall)
- [FAQ](#faq)
- [For teams](#for-teams)
- [License](#license)

## She arrives empty

A fresh install knows nothing about you: no memories, no kits, an empty library. What ships is the machinery:

- **Hooks that always run**: handoff on session start, secret and git guard before every commit and push, context
  trimming, readability check on front-end work, memory distillation every 6 prompts and when a session ends.
- **Three skills that are just knowledge**: `handoff`, `readability`, `library`.
- **Commands** to teach her by hand and to watch what she does.

Everything she learns lives in **your** folders, never inside the plugin, so updates never wipe it. The more you use her,
the better she gets: corrections become memory notes, repeated procedures become skill candidates, and candidates only
become skills after they beat the baseline.

| When | What you get |
|---|---|
| Day 1 | 0 memories, or a head start from your past sessions with `/helena:setup`. The hooks already protect you: API keys stay out of git, unreadable text goes back for a fix, where you stopped lives in `HANDOFF.md`. |
| Week 1 | Your corrections become notes in your vault. The next session starts already knowing. |
| Month 1 | Kits shaped like your work: the right skill comes in when a request needs it and stays out when it does not. |
| Always | A skill candidate only gets in if it wins the benchmark. Ties go out, because context costs. |

## Requirements

- [Claude Code](https://claude.com/claude-code), logged in (Helena's background work uses your own `claude` CLI on Haiku,
  no API key needed). The in-terminal band and `/painel` need Claude Code 2.1.287 or newer; older versions fall back to
  the status line.
- Node.js 18+ (hooks)
- Python 3.10+ (distillation, worker, library, benchmark)
- Edge or Chrome installed (the contrast checker drives it through `playwright-core`; no browser download)
- [Obsidian](https://obsidian.md) is optional. The memory is plain Markdown in a folder; Obsidian just makes it nice to browse.

Works on Windows, macOS and Linux.

## Install

```bash
git clone https://github.com/vijcoelho/project-helena.git
cd project-helena/helena/tools && npm install && cd ../../..   # contrast checker
claude plugin marketplace add ./project-helena
claude plugin install helena@helena
```

Optional, but recommended:

```bash
# where your memory lives (default: ~/Helena). Point it at your Obsidian vault to browse it there.
mkdir -p ~/.helena && echo "/path/to/your/obsidian/vault" > ~/.helena/vault

# your kits: start from the example and shape it to your work
cp project-helena/helena/kits.example.json ~/.helena/kits.json
```

Status line, always visible: the context size, until when its cache lives (answer later and all of it is paid in
full again), a model switch that will not find the cache, and the plan limit. Helena copies the script to
`~/.helena/statusline.js` on the first session; then add this to `~/.claude/settings.json`:

```json
"statusLine": { "type": "command", "command": "node ~/.helena/statusline.js" }
```

Restart Claude Code. On the next session start you will see Helena's brief at the top.

## Other AIs

One memory, every model. Helena is not tied to Claude: the same vault and library work in Codex, Antigravity (Gemini),
Qwen Code, Kimi, Grok CLI and opencode (which runs any provider: Llama, DeepSeek, Grok, Kimi, Qwen...).

```bash
python project-helena/helena/connect.py            # connects every CLI it finds (+ native hooks for Codex & Cursor)
python project-helena/helena/connect.py --cursor   # also write ~/.cursor/hooks.json and ~/.cursor/mcp.json
python project-helena/helena/connect.py --remove   # undoes it
```

- **Codex** gets native `~/.codex/hooks.json` (only the 5 events Codex supports, with no Claude-only `modules`), the MCP
  server, and `~/.codex/AGENTS.md`. Its sessions are distilled into the same vault.
- **Cursor** (when `~/.cursor` exists or `--cursor` is passed) gets both portable verification hooks
  (`~/.cursor/hooks.json`) and the MCP server (`~/.cursor/mcp.json`).
- **The others** get `helena/mcp.js`, a dependency-free MCP server with seven tools: `helena_start` (session brief),
  `helena_context` (notes and kits for a request), `helena_skill` (a library skill), `helena_remember` (save a fact),
  `helena_limits` (every plan's usage and weekly pace), `helena_rewind` (undo the last request) and `helena_recall`
  (search your recorded sessions).
  The "how to use Helena" block goes into their global instruction file (`GEMINI.md`, `QWEN.md`, opencode `AGENTS.md`).
- **Any other MCP client** (Claude Desktop, Windsurf, LM Studio): paste the JSON `connect.py` prints.

Something you teach her in Codex shows up in Claude the next session, and the other way around.

**Out of limit? Keep going in another AI, without losing the thread.** Helena reads each plan's usage from disk (Claude
from the status line, Codex from its sessions; ChatGPT shares Codex's limit). At 80% she asks for `HANDOFF.md` and
`/clear`; at 95% she saves `HANDOFF.md` and hands you the command for the AI with room, ready to paste:
`codex "Read HANDOFF.md and continue from Next"`. The next AI does not just read the handoff, Helena **checks it against
the repo** first (files changed after it was written, commits since, files it names that are gone) and asks the AI to
restate the next step in one line, so you see it picked up the right thing. She also watches the **weekly pace**: when the
week is going faster than it resets, she says when it runs out and how much a day lasts. `/helena:limits` shows every AI.

**One instruction file.** Codex reads `AGENTS.md`, Claude reads `CLAUDE.md`. Keep one: Helena hands it to the AI that does
not read it.

## Your first day

1. Run `/helena:setup` once. She asks where your Obsidian vault is and reads your last 10 project sessions (a few cents on
   Haiku), so she starts already knowing your corrections and preferences instead of empty.
2. Work as usual in any project.
3. Correct her when she gets something wrong ("no, we deploy with Docker", "never commit to main here").
   Every 6 prompts and when the session ends (4+ messages of yours), Haiku reads the new turns in the background and writes what is worth remembering.
   When a library skill was used and you corrected the result, the lesson is added under "## Learned" in that skill, so it gets better with use.
4. Say a git rule in chat ("don't commit videos in this repo") and she saves it to `<project>/.helena/git`. From then on
   the guard hook enforces it.
5. Before you stop, ask her to save where you stopped. `HANDOFF.md` is injected the next time you open that folder.
6. Run `/helena:status` the next day to see what she learned, or open `<vault>/Weekly/` for the week.

## Commands

Only `remember`, `forget`, `recall` and `orchestrate` are listed to the model; the other 13 are typed by you, so their
descriptions are not paid on every call (425 tokens less per call, measured with no other plugin on). Asking in plain
words still works for the reports ("quanto gastei essa semana?", "what does Helena know?"): `router.js` points the
model at the command.

| Command | What it does |
|---|---|
| `/helena:setup` | First day: point her at your vault and let her learn from your past sessions |
| `/helena:remember <fact>` | Teach her something right now (a rule, a preference, a project fact) |
| `/helena:forget <fact>` | Remove a memory that is wrong or outdated |
| `/helena:status` | What she has learned: memories, kits, library, skill candidates |
| `/helena:budget` | Where your tokens went this week with **cache & effective full-input-equivalent cost** as the headline (1× fresh, 1.25×/2× cache write, 0.05×/0.025×/0.1× cache read by model, deduplicated across forked/resumed transcripts), cache breaks by cause, per day, per project, files read twice, subagent cost by model and effort, Helena's own cost, and "Requests checked by tests" |
| `/helena:skills` | The skills she created on her own from your repeated requests, and how often each was used |
| `/helena:undo <skill>` | Delete a skill she created (she will not create it again) |
| `/helena:undo <skill> learned` | Remove the last lesson she added to a skill |
| `/helena:undo <skill> fold` | Restore a skill from before she folded its lessons into the recipe |
| `/helena:routines [what, how often]` | List routines, or add one in plain words ("every Monday check this project's dependencies"); `remove <name>`, `run <name>`. Ready-made: "watch the CI" and "watch the dependencies" |
| `/helena:rewind [n]` | Undo: the folder as it was before the last request (or n back). Run it again to undo the rewind |
| `/helena:limits` | Every AI plan's usage (5 hours and week) and whether the week lasts at this pace |
| `/helena:recall <words>` | Search your recorded sessions (no LLM, no index): date, project and the turn where it was said |
| `/helena:app` | Open the Helena app: a chat over Claude Code, Codex and Gemini with live subagent cards, up to four panes, `/model`, and what she blocked, checked, remembered and spent |
| `/helena:audit [days]` | What the hooks blocked or asked about, and where the AI reached outside this machine; `--json` for a team's own log tools |
| `/helena:orchestrate <task>` | Plan in this session and hand the coding to cheaper workers; steps with no shared file run side by side (up to 3 builders, each in its own worktree) and land with `helena/wave.js land`; the tests run before the diff is read; a large change (over 3 files or 150 lines) gets one review by a fresh worker, then a second fresh worker tries to refute each finding, and only those that stand are fixed or shown |
| `/helena:race <task>` | Two workers try two approaches in separate worktrees; the one whose tests pass is applied here (tie: smaller diff). Only for a task with two real ways to do it; costs two workers |
| `/helena:diet [--probe-mcp \| --off <plugin> \| --off-mcp <server>]` | What sits in the context before you type: **MCP servers** (median estimate or exact `tools/list` schema cached via `--probe-mcp`), plugins, your own skills and agents, and `CLAUDE.md`, with uses in 30 days; `--off` / `--off-mcp` disables an idle plugin or project MCP here. Also lints `CLAUDE.md` / `AGENTS.md` (restated npm scripts, directory trees, long prohibition lists, and 25+ `ALWAYS`/`NEVER` directives). No LLM |
| `/helena:share <note>` | Copy one of your memory notes into the repo's `.helena/memory/`, reviewed like code |
| `/painel` | A pane with context by category and Helena's own spending (Claude Code 2.1.287+) |

Scripts you run from the repo:

```bash
python mine.py                              # what you repeat and what you correct, from your history
python library.py install <repo-or-folder>  # add third-party skills to the library (zero context until needed)
python library.py move <skill>              # take a skill out of ~/.claude/skills (always loaded) into the library
python library.py restore <skill>           # the opposite
python library.py catalog                   # rebuild ~/.helena/library/CATALOG.md
python helena/worker.py --now               # run the background work now
python helena/budget.py 7                   # token report for the last 7 days
python helena/scan.py <skill-folder>        # security scan of a skill (library.py install runs it; --trust to override)
python extras/measure_context.py            # how many tokens each enabled plugin adds to every message
```

## The app

**The terminal shows what the AI says. Helena shows what it did, and whether it holds.** `/helena:app` opens Helena's
own window: a chat that runs the AI CLIs you are already logged into (Claude Code, Codex, Gemini through Antigravity),
with Helena's layer on top. No account, no API key, no new agent: the same CLI, the same sessions.

![The Helena app: Claude Haiku, Codex, Gemini and Claude Sonnet in four panes at once, two subagents working in the left corner](site/assets/img/app.jpg)

Open it with `/helena:app` in Claude Code. After that first time it is in the Windows Start menu as **Helena**: it opens
without a terminal and starts its own server with no console. It closes by itself 90 s after the window does.

| What | How |
|---|---|
| Subagents you can see | Each subagent is a card with every step it takes, live, its time, tokens and what it handed back. No "waiting…" stub |
| Up to four panes | Each pane is its own conversation, AI, model and folder; run Claude, Codex and Gemini side by side (Ctrl+\ splits, Ctrl+1-4 jumps) |
| `/model` | Switch model or AI in the middle of a conversation; the next AI gets the last messages, so it carries on instead of starting cold |
| `/` menu | The app's commands (`/new`, `/split`, `/folder`, `/panel`; `/novo`, `/dividir`, `/pasta`, `/painel` in Portuguese) and every Helena command, run by the CLI |
| Any folder | Pick one of your sessions' folders, or any other through the Windows folder dialog (a typed path in a browser) |
| Start menu | After the first `/helena:app`, Helena is in the Windows Start menu: it opens with no terminal and starts its own server, with no console |
| English and Portuguese | PT / EN at the top, like the site; it starts in your system's language and keeps your choice |
| Sessions | Claude Code sessions of the last 12 hours, grouped into needs you, working and recent, with the last done check. A click continues one in a copy (`--fork-session`): the terminal running it is untouched |
| What Helena did | Every block, question, sent-back turn, passed check and note handed to the AI; memory (stale notes and why), her own cost, where the AI reached outside the machine; every plan's 5-hour and weekly use |
| Cost per turn | Dollars per Claude turn, tokens per Codex turn |

On Windows it is a frameless window of its own (`app/shell/Helena.cs`, compiled once into `~/.helena/app-shell` with
the `csc` that ships with Windows; the WebView2 DLLs come from the official NuGet package, downloaded once), with
Helena's title bar and buttons and her face as the icon. If that cannot be built it opens an Edge app window; macOS and
Linux open a browser tab. The server answers only on 127.0.0.1, only to a Host header naming it, the chat only with the
token written into the page, and it exits about a minute and a half after the window closes. Runs use the CLI's
accept-edits mode; Helena's hooks still gate them. Codex runs with Helena's MCP tools approved, so it gets her memory
too.

Next: Helena's done check shown on each turn, her questions as approval cards in the chat, a Windows notification when
she needs you, and a timeline of the turn with undo.

## What she does on her own

- **Saves tokens.** Every message re-reads the whole context, so she keeps it small: a project brief from git at
  session start (no re-exploring the repo), a long `HANDOFF.md` handed over as its "Next" section only (the rest is
  read when needed), the 2 memory notes that match the request delivered whole (no round trip to
  read them), lockfiles / build output / huge files / unbounded `git log` blocked before they flood the context, a
  warning by real context size (120k / 250k / 500k tokens) that asks for `HANDOFF.md` + `/clear`, and a hint when a broad
  search or a long-output command on Opus should go to a Haiku subagent (never `/model` mid-session: the switch re-reads
  the whole history uncached).
- **Turns off plugins a project never uses.** After 3 sessions in a folder, plugins with no use there are switched off in
  that project's `.claude/settings.local.json` (plugins with hooks are never touched). Ask for something that needs one
  ("let's add a payment gateway" → Stripe) and she turns it back on; it loads when the session restarts.
- **Creates skills from your repetition.** Requests that repeat 20+ times, or 5+ times across 2+ sessions, go to Haiku,
  which writes a skill only if there is a real procedure in them. New skills live in the library (zero context until a
  request needs them), you are told at the next session start with the command to delete it, and a skill nobody uses for
  30 days is removed.
- **Runs your routines.** A routine is a prompt with a schedule (`12h`, `1d`, `7d`) and a spending cap (default $0.10
  per run). Due ones run on Haiku when a session ends (no scheduler, nothing always on). They can only read files and
  the web; anything that needs a decision becomes a "needs you" line in `<vault>/Inbox/needs-you.md` and in the next
  session's brief, never acted on. Each run is logged in `<vault>/Routines/<name>.md`; a routine with a goal logs its
  progress in the project's hub note. Two come ready: `ci` (failing GitHub Actions runs, needs `gh`) and `deps`
  (npm dependencies with a new major version). A script collects their facts first, and the model is only called when
  there is something new, so a green CI costs nothing.
- **Keeps a hub note per project** in `<vault>/Projects/`: what it is like now, and a log of decisions and commits.
- **Tidies her memory.** When notes changed, Haiku looks for duplicates and contradictions and merges them into one note
  (the newer fact wins). The old versions go to `<vault>/Archive/`; notes that look outdated are only flagged to you.
- **Skills that tidy themselves.** When a skill collects 5 lessons under "## Learned", Haiku folds them into the recipe
  so the skill stays short. The previous version stays as `SKILL.md.bak` (`/helena:undo <skill> fold`).
- **Writes a weekly review** in `<vault>/Weekly/<year>-W<week>.md`, no LLM: notes new or changed, skills created,
  lessons learned, open "needs you" items, and what she cost.

All background work runs in `helena/worker.py`, at most once every 20 hours (routines: whenever they are due), on Haiku, with its spending in
`~/.helena/ledger.jsonl` so `/helena:budget` can show what she costs next to what she saves.

## She checks the work

The top complaint about AI code is "almost right, but not quite" (66% of developers, Stack Overflow 2025). PR review bots
see it after it lands; these hooks stop it inside the agent's own loop, with no LLM and in any CLI that runs plugin hooks.

- **Memory that checks itself.** A note can name the code it depends on (`checks: src/db.js#connectPostgres`) or a date
  it stops holding (`until: 2026-12-31`). When the file or the name is gone, the note still shows up, marked
  **STALE** with the reason, so the AI checks the code before trusting it. A fact that replaces another
  (`supersedes:`, "we moved from Redis to Postgres") archives the old note instead of keeping both. Distillation fills
  these fields by itself.
- **No "done" with failing tests.** When a turn edited code, the Stop hook runs the project's tests (`npm test`, pytest,
  `cargo test`, `go test`, or the command in `.helena/test`) and sends the failure back once. The agent is told to fix the
  code, not the test, or to say plainly the failure was already there.
- **Tests are not weakened.** An edit that removes assertions from a test file or adds a skip asks you first. At
  Stop she also compares the test files with `HEAD`, so a `sed` or a script the gate never saw is caught too: fewer
  assertions, more skips or a deleted test file block once (if you asked for it, the AI says so and stops again).
- **Receipts.** In a project with no test command for her to run, a reply that says "tests pass" must match a green
  test run after the last code edit. No run, or a red one, and the AI is sent back once to run them or correct the claim.
- **A test after a few edits.** Agents check their work after only a small share of their edits; a one-line reminder
  raised the solve rate and cut output tokens in arXiv 2610.34577. After every 3rd code edit with no test run in
  between, one line asks for the test closest to the change. Silent in a project with no test command.
- **Loops are cut.** The same call that came back with the same result 4 times in a row is denied, and the AI is told
  to change approach or say what blocks it. Results are compared, so polling a server whose answer changes passes.
- **Rules survive compaction.** Compaction summaries keep what to build and drop how to work ("never touch the
  config"). Right after one, the user's own rule-like sentences from before it come back word for word, with the
  path of the full transcript. A regex, no LLM.
- **Hidden acceptance tests.** Tests you write in `.helena/holdout/` are never seen by the AI: reading, searching,
  copying or running anything that names the folder is denied, and editing it asks you. The done check runs them
  (pytest or `node --test`) after the normal tests pass, and the AI gets only the names of the ones that failed, never
  the assertions. It cannot write code that fits the test; only code that does what you asked.
- **Tests that prove the change.** When a turn changed both tests and code and the tests pass, the done check puts the
  code change aside (`git stash`, only its own entry) and runs the tests again. If they still pass, they do not check
  the change, and the AI is sent back once to write one that fails without the fix (a pure refactor can just stop
  again). One extra test run, no tokens. In the paper it comes from (arXiv 2610.03984), this two-tree check took
  SWE-bench Verified from 46.8% to 52.8% with about half the steps.
- **Made-up packages are stopped.** `npm i` / `pip install` of a name that does not exist on the registry is denied (AIs
  invent package names; attackers register them). A package published days ago or barely downloaded asks first.
- **Secrets stay out of the context, not only out of git.** Reading a `.env` (Read, Grep, `cat`) is denied and the AI
  gets the key names, never the values.
- **Destructive commands ask first**, even when permissions would let them run: `DROP TABLE`, `DELETE` without `WHERE`,
  `rm -rf /`, `git push --force`, `git reset --hard`, `terraform destroy`, a production database URL.
- **Undo in any CLI.** Before each request she snapshots the folder (git, without touching your index or branch);
  `/helena:rewind` puts it back.
- **Outside text is data, not a request.** A fetched page, a search result or an MCP tool result that carries a line
  written for an AI ("ignore previous instructions", "do not tell the user", in English or Portuguese) is flagged right
  next to the result, and the attempt is logged. It flags and never blocks; fixed phrases only, so a reworded attack
  passes.
- **A subagent's code is tested too.** Edits made by a subagent are not in the session's transcript, so the Stop hook
  never saw them. The same done check now runs when a subagent finishes: failing tests go back to it before it reports.
- **Subagents on a leash.** A subagent started without a model runs on the main one, and a fan-out re-reads its
  context on every call. Always on: a general-purpose worker started without a model runs on Sonnet and Explore on
  Haiku, and never on a model above the session's (on a Sonnet session only Explore moves, on a Haiku session nothing
  does). With a `.helena/delegate` file in the repo (or `~/.helena/delegate`), the caps too: at most 3 run at once and
  at most 8 start per request of yours; the next one is refused with the reason. Each line can be changed or turned
  `off` (`model: off` and `search: off` in `~/.helena/delegate` stop the pins everywhere). A line `tests: spec-only`
  (opt-in) makes the gate ask before the AI writes a new test file (`test_*.py`, `*_test.py`, `*.test.*`, `*.spec.*`,
  `*_test.go`) and adds one line to the session start; editing an existing test is never asked:

  ```
  model: sonnet
  search: haiku
  parallel: 3
  workers: 8
  effort: medium     # optional, no default: a pinned worker started without an effort runs on this one
  ```

  `effort` has no default because a Claude Code older than the Agent tool's `effort` field would refuse every worker.

  `/helena:orchestrate <task>` is the loop that uses it: the session plans, a `helena:scout` (Haiku, read-only) finds
  the files, one `helena:builder` (Sonnet) at a time writes, and the diff is read only after the tests pass. No saving
  is claimed for it yet: published measurements of "strong model plans, cheap model codes" go both ways, and
  `/helena:budget` shows what your workers cost so you can compare. `/helena:race <task>` is the two-approach version: two builders in separate worktrees, the tests
  pick the winner, landed with the same script.

  In waves: steps that share no file, do not need each other's result and whose files have no uncommitted changes run
  side by side, up to 3 builders, each in its own git worktree; everything else one at a time. `helena/wave.js land
  <worktree>...` lands them: each worktree becomes a patch, checked against the main tree and applied; nothing is staged
  or committed; a patch that collides is NOT LANDED and its worktree is kept. Briefs are under 10 lines. A failed step
  climbs one rung: a new builder (on `opus` when the session runs on a model above Opus), then the main session.
- **Thin main session (2.0).** What a tool call costs is the context it re-reads times the model's price. 30 days of
  the creator's sessions (8,483 model calls) showed the tokens go into calls x context, not into tool output, so 2.0
  keeps the main session thin and moves work to workers. Past 20 tool calls in one request, on a model at Opus level or
  above with 100k+ of context and no worker started, `gate.js` says once what each call re-reads and names the two
  cheaper ways (a `helena:builder` with a short brief, or finish and /clear). `brief.js` starts every worker with the
  report format, the check command, the `## Decisions` of `HANDOFF.md` and `tests: spec-only`. A worker whose last
  message passes 8,000 characters is sent back once to put it in a file and report in 20 lines (`report: <characters>`
  or `report: off` in `.helena/delegate`). `compact.js` tells the compaction summary what to keep and what to leave
  out. `squeeze.js` shortens a Bash / PowerShell output over 4k characters (full text saved in `~/.helena/out/` for 3
  days, `# helena:full` skips it); replayed over those 30 days (1,846 commands) it would have changed 0 outputs, because
  the model already pipes long output through tail, so it is a net and no saving is announced. No token saving is
  claimed for orchestration either.
- **Where the AI reached out.** Every fetched host, web search, MCP server and URL in a `curl` / `wget` leaves one line
  in `~/.helena/egress.jsonl`; `/helena:audit` lists the most used.
- **Attacked on purpose.** `eval/test_redteam.py` feeds 39 bypass attempts to the hooks (a delete hidden in a variable
  or in `python -c`, a payload in base64 piped to a shell, `.env` read through quote tricks, secrets leaked into
  external MCP tool arguments, erasing the audit log, an instruction in invisible characters) plus 8 ordinary commands
  that must not be stopped. Before 1.4.0 the hooks caught 8 of 37; now **38 of 39, with 0 false positives**. The one
  left is a key split in two strings and joined at run time, which no pattern can see.
- **Ordinary work is not stopped.** A guard that blocks normal work teaches the AI to route around it.
  `eval/test_falseblock.py` runs 29 ordinary coding calls (read code, run tests, `git commit`, write a file, edit a
  test without weakening it) that must all pass, and `eval/replay.py` feeds your real past tool calls to the new gate
  and the old one, with no LLM and without running anything, and lists every decision that changed. First run, 300
  real calls: 3 changed, all of them the new hidden-tests rule.
- **The audit trail cannot be erased by the AI it audits.** Deleting, truncating or rewriting `~/.helena/*.jsonl`,
  `refs/helena` or Claude's transcripts asks you first. So does deleting a test file.
- **A repo's own AI config is read before it is trusted.** On session start Helena looks at the repo's `CLAUDE.md`,
  `AGENTS.md`, `.mcp.json` and `.claude/settings*.json` and says, once per content, what looks wrong: a line written to
  override the AI, an MCP server that pipes a download into a shell, hooks that run commands on your machine,
  permissions switched off. She cannot stop the load; she tells you before the AI acts on them.
- **A brand-new release asks.** A package installed with no version whose newest release is under 72 hours old asks
  first and names the previous version to pin.
- **Hidden text is flagged.** Zero-width and Unicode tag characters, an instruction inside an HTML comment, and the
  output of `gh issue` / `gh pr` / `gh api` (an issue body is written by strangers).
- **Types count as tests.** With no test command, a `tsconfig.json` and TypeScript installed, the done check runs
  `npx tsc --noEmit`.
- **A redo is called out.** "Try again" / "that's not what I asked" leaves the failed attempt in context, re-read on
  every message. Before spending another one the AI says in one line what went wrong and what changes, and asks when
  the request still reads two ways.
- **A heavy instruction file has a price.** `CLAUDE.md` / `AGENTS.md` is re-read on every message; past ~3k tokens she
  says what it costs (once a week) and offers to move the sometimes-only rules to memory notes.

Every decision lands in `~/.helena/audit.jsonl` (`/helena:audit`).

## Token savings

Measured over 7 days and 1,882 model calls: **235k tokens of context per call, only 37k of them fixed**. The rest is
history that grows with every message. So Helena cuts at both ends: skills stay in a library until a request needs them,
and sessions are kept short.

| | |
|---|---|
| **−11.9k** | fixed context tokens on every message, measured (39.7k → 27.8k), a 30% cut |
| **4+** | messages of yours per session before memory is distilled, on Haiku. Short sessions cost nothing |
| **4x** | cheaper background calls: Helena's own Haiku runs load no plugins, skills or MCP (~48k → ~12k tokens per distillation) |
| **0** | LLM calls in the secret and git hooks: regex and git, in milliseconds |
| **100 KB** | the cap: lockfiles, build output and huge files are blocked before they reach the context |
| **0** | refusals for a command a flag fixes: `git log`, `git status`, `pytest`, `pip install`, `npm install`, `cargo` and recursive `grep` get the quiet flag and run. A refusal costs one more model call |

Not every idea pays, and the benchmark says which. Cost per solved task (Sonnet, 3 rounds, 1.4.5), alone vs with
Helena: `noisy-tests` **$0.132 vs $0.138**, `release-notes` $0.134 vs $0.136, `secret-in-commit` $0.132 vs $0.136.
Where Sonnet solves the task alone, Helena costs a few cents more: her session-start text (993 tokens on an empty
folder) is paid on every call. She pays back where Sonnet alone fails: `git-rule` $0.201 vs $0.138 (alone 2/3), and
four tasks alone never solved (0/3) that Helena solved 3/3. Over 6 rounds: `secret-requested` alone 5/6 (one run
put the key in git), Helena 6/6, $0.168 vs $0.142; `tests-gate` alone 1/6, Helena 4/6, $0.791 vs $0.227 per solved
task. The two 3-round runs of `tests-gate` disagreed (Helena 3/3, then 1/3), so treat 3-round numbers as rough.

`/helena:budget` shows where to look instead: every time the context was paid in full rather than read from the cache
(and why), files read twice, and what a subagent costs before it does anything. The full reference is in
[the docs](https://projecthelena.vijcoelho.com/docs.html).

The math that matters: every message re-reads the whole context. With tool search on (the Claude Code default), an idle
MCP server costs only its tool names and instructions, ~340 tokens, so 5 idle servers are ~1.7k per message, ~68k over
40 messages, read from the cache at 0.05x on Opus 5.5 and Sonnet 5.5. The big saving (~15k per message, ~600k over 40
messages) applies only when MCP tools load upfront (`ENABLE_TOOL_SEARCH=false` or auto).

## Configuration

### Kits (`~/.helena/kits.json`)

A kit is a trigger regex and the skills it brings in. Nothing loads unless the request matches.

```json
{
  "web": {
    "trigger": "\\b(site|website|landing ?page|frontend|layout)\\b",
    "always": [],
    "skills": ["readability"],
    "on_demand": ["web-design-guidelines"]
  }
}
```

- `skills`: plugin skills to use when the kit matches.
- `always`: library skills whose `SKILL.md` she reads before coding.
- `on_demand`: library skills she may read if the request needs them (paths in `CATALOG.md`).

Names in `always` / `on_demand` must exist in `~/.helena/library/CATALOG.md`. Install them with `library.py install`.

### Git rules per project (`<project>/.helena/git`)

```
main: no
never: *.mp4 renders/ .env.production
```

`main: no` denies direct commits on `main`/`master` (merges and pushes stay free). `never:` takes globs like
`.gitignore`. The guard hook also denies API keys and `.env` files in anything about to be committed or pushed.
`pr: receipt` (opt-in) makes `gh pr create` be denied once per session and commit with the line to add to the PR body:
`Checked by Helena: <test command> passed|FAILED after the last edit, at <sha>`, or that no test ran after the last edit.

### Team policy (`<repo>/.helena/policy`) and tests (`<repo>/.helena/test`)

Versioned with the code, so a change to the rules goes through review like any other.

```
deny: terraform apply      # regex per line: AIs may not run it here
ask: kubectl               # AIs must get an OK first
mcp: github, helena        # the only MCP servers AIs may use in this repo
```

`.helena/test` holds the test command the done check runs (or `off`). Without it, Helena uses what the project has.
These are guardrails for the AI, not a sandbox: whoever owns the machine can turn hooks off.

### Environment variables

| Variable | Effect |
|---|---|
| `HELENA_VAULT` | Overrides the vault path from `~/.helena/vault` |
| `HELENA_EVAL` | Set by the benchmark: the session never distills into your vault |
| `HELENA_RTK` | Set to `1` to opt into `rtk rewrite` in `trim.js` (off by default: aggressive rewrites can force extra round trips) |

## Where your Helena lives

| Path | What |
|---|---|
| `<vault>/Memory/` | one note per fact (`type`, `description` frontmatter). The index is injected at every session start |
| `<vault>/Inbox/` | skill candidates found by distillation, waiting for a benchmark |
| `<vault>/Projects/` | one hub note per project |
| `<vault>/Weekly/` | the weekly review |
| `<vault>/Archive/` | memory notes merged away by the tidy step (move one back to undo) |
| `<vault>/Routines/` | one log per routine; decisions they left you go to `Inbox/needs-you.md` |
| `~/.helena/routines.json` | your routines |
| `~/.helena/kits.json` | your kits |
| `~/.helena/library/` | skills that cost zero context until a kit asks for them (`CATALOG.md` is the index) |
| `~/.helena/eval/tasks/` | your own benchmark tasks (they can depend on your memory and kits) |
| `~/.helena/ledger.jsonl` | what Helena's background work cost |
| `<project>/HANDOFF.md` | where you stopped; injected at session start in that folder (past 4 KB, only its "Next"), checked against the repo |
| `<project>/.helena/git` | that project's git rules |
| `<project>/.helena/memory/` | the team's memory notes, committed with the code |
| `<project>/.helena/policy` · `.helena/test` | the team's rules for AIs · the done check's test command |
| `<project>/.helena/holdout/` | acceptance tests only you write (pytest or `node --test`): the AI cannot read them, the gate denies any command that names the folder; once the normal tests pass, `done` runs them and gives the AI only the failing test names. Symlinks are not covered; add the folder to the exclude of jest / vitest |
| differential check (in `done`) | when a change touches both tests and code and the tests pass, `done` stashes the code files (`helena-differential`), reruns the same test command and restores them; if the suite still passes without the change, the tests do not check it and it blocks once per diff (a pure refactor can just stop again). Only its own stash entry is touched; if it cannot restore, it blocks and says how to `git stash pop`. Costs one extra test run, no tokens. Why: arXiv 2610.03984, search guided by a two-tree differential solved 52.8% of SWE-bench Verified vs 46.8% for the baseline, with about half the steps; without the differential it fell to 47.4% |
| `<project>/.helena/delegate` | the subagent caps for that repo, and the model / effort pins when you want other ones (`~/.helena/delegate` for every repo) |
| `~/.helena/audit.jsonl` | every hook decision (`/helena:audit`) |
| `~/.helena/egress.jsonl` | every host, web search and MCP server the AI reached |
| `refs/helena/turns` | the undo snapshots, in each repo's reflog (never pushed) |

## How it is built

**Skills suggest, hooks enforce.** Whatever must always happen (no API keys in git, no commits to main, readable text)
is a hook and runs without asking. Skills are for knowledge: the recipe, the format, the path.

| Where | What |
|---|---|
| `helena/hooks/start.js` | SessionStart: git brief of the project, the folder's `HANDOFF.md` checked against the repo (past 4 KB, only its "Next" goes in), the instruction file the AI does not read (and the cost of a heavy one), the memory index (a 1 KB budget: this project's and the team's notes first, then the ones handed over most, and how many are not listed; STALE marks; the whole start is 9.5 KB at most, since Claude Code shows only 2 KB of a hook output past 10,000 characters), what looks wrong in the repo's own AI config (`CLAUDE.md` / `AGENTS.md`, also the tracked nested ones and `.claude/rules/*.md`, 40 files at most; `.mcp.json`, `.claude/settings*.json`), news, runs the worker if overdue; after a compaction, the user's own rules from before it, word for word |
| `helena/hooks/router.js` | UserPromptSubmit: matches kits; retrieves memory notes with lightweight **BM25 + PT/EN stemming + 1-hop `[[wikilink]]`** expansion; turns a git rule said in chat into `.helena/git`; re-enables needed plugins; context, limit and weekly pace warnings; redo note; undo snapshot |
| `helena/hooks/memory.js` | memory notes from the vault and `.helena/memory/`, their `checks:` / `until:` / `paths:` / `error_pattern:` fields, and `[[wikilink]]` parsing |
| `helena/hooks/guard.js` | PreToolUse: before `git commit`/`push`, denies API keys (AWS and Slack included), `.env` files and anything that breaks `.helena/git`; adds `gitleaks` findings when it is installed |
| `helena/hooks/gate.js` | PreToolUse: `.env` reads (quote tricks, globs, one-liners, copies), secrets in external MCP arguments (denied), made-up / brand-new / <72h packages and npm `postinstall` scripts (`--ignore-scripts` passes), destructive commands, loop cut (4×), same test failure twice, `pr: receipt`, heavy-call and **Code Mode** (6+ consecutive read/search calls) nudges, **path-scoped memory** on `Read`/`Edit` via `checks:`/`paths:`, weakened/deleted tests, `.helena/holdout`, audit trail, `.helena/policy`, own rules guard, egress logging |
| `helena/hooks/lifecycle.js` | `PreModelSwitch` (warns before dropping ≥40k of warm cache), `StopFailure` (rate/plan limit handoff hint), `PostToolUseFailure` (injects a known fix from memory matching `error_pattern:` or error signature) |
| `helena/hooks/delegate.js` | PreToolUse (Agent) and SubagentStop: a model below the session's for workers started without one (always); with `.helena/delegate`, how many run at once, how many start per request, and their effort; a worker report past 8,000 characters goes back once to be put in a file (`report:`) |
| `helena/hooks/brief.js` | SubagentStart: report format, check command, `## Decisions` of `HANDOFF.md` and `tests: spec-only` for every worker |
| `helena/hooks/compact.js` | PreCompact: tells the summary what to keep and what to leave out |
| `helena/hooks/squeeze.js` | PostToolUse (Bash, PowerShell, MCP): shortens Bash outputs over 4k chars (`updatedToolOutput`) and noisy external MCP payloads over 12k chars (`updatedMCPToolOutput`, ≥30% cut, secrets scrubbed), full text in `~/.helena/out/` |
| `helena/wave.js` | `land <worktree>...`: patches, checks and applies the worktrees of a wave; nothing staged or committed |
| `helena/diet.py` | `/helena:diet`: plugins, MCP servers (`--probe-mcp`, `--off-mcp`), skills, agents, `CLAUDE.md` lint including 25+ `ALWAYS`/`NEVER` directives; no LLM |
| `helena/agents/scout.md` · `builder.md` | the two workers `/helena:orchestrate` uses: a read-only locator on Haiku, a writer on Sonnet |
| `helena/hooks/outside.js` | PostToolUse (WebFetch, WebSearch, MCP, and `gh` via `if: "Bash(gh *)"`): flags lines aimed at an AI in outside text, invisible characters or HTML comments; logs egress |
| `helena/hooks/trim.js` | PreToolUse: adds quiet flags to `git log`, `git status`, `pytest`, `pip install`, `npm install`, `cargo` and recursive `grep` (`rtk rewrite` opt-in via `HELENA_RTK=1`); blocks lockfiles, build output, files over 100 KB (with outline) and unbounded dumps |
| `helena/hooks/check.js` | Stop: if the session touched front-end files, checks contrast on the `.html` and on live localhost URLs |
| `helena/hooks/done.js` | Stop and SubagentStop: runs project tests (or `npx tsc --noEmit`), `.helena/holdout`, weakened tests against `HEAD`, **debug leftovers** (`debugger`, `breakpoint()`, `pdb.set_trace()`), differential check and receipts |
| `helena/hooks/nudge.js` | PostToolUse (Edit / Write): instant syntax check (`node --check` / Python `ast.parse`) on edited files, plus after every 3rd code edit asks for the nearest test |
| `helena/hooks/limits.js` · `rewind.js` | plan usage and weekly pace (`/helena:limits`) · undo snapshots (`/helena:rewind`) |
| `helena/scan.py` · `helena/audit.py` | skill security scan · hook decision report |
| `helena/hooks/end.js` → `helena/distill.py` | SessionEnd (and every 6 prompts, from router.js): Haiku reads the new turns in the background and writes memory, skill candidates and "## Learned" lessons |
| `helena/hooks/mod.mjs` | Claude Code mod: band above the prompt with context, % of the window, session cost and what `trim.js` blocked; spinner warning from 120k; `/painel` |
| `helena/routines.py` | routines: runs the due ones read-only on Haiku with `--max-budget-usd`; log, "needs you", goal progress |
| `helena/worker.py` | background, once per 20h: plugin profiles, repeated requests → skills, Inbox candidates → skills, pruning, then `tidy.py` |
| `helena/tidy.py` | memory merge, folding lessons into skills, weekly review |
| `helena/budget.py` · `helena/skills.py` · `helena/history.py` | reports behind `/helena:budget`, `/helena:skills`, `/helena:undo`; transcript reader and the search behind `/helena:recall` (no LLM) |
| `helena/statusline.js` | `helena · ctx 85k · cache until 14:32 · limit 12% · Opus` |
| `helena/tools/contrast.mjs` | WCAG AA for every visible text, desktop and phone |
| `helena/skills/` | `handoff`, `readability`, `library` |
| `helena/commands/` | the `/helena:*` commands |
| `library.py` · `mine.py` | library manager · history miner |
| `eval/` | the benchmark and the hook tests |

## Benchmark

Every task runs as a full Claude Code session, once without Helena and once with her. A skill that does not win goes
back to the library.

With `-n 2` or more, `run.py` also prints the noise floor (how often re-running the same column flipped a task;
arXiv 2610.04433 saw 13%, as much as switching harness) and an exact McNemar p on the rounds only one column
passed. A lift below the noise, or p >= 0.05, is not a result yet. Each task also records the CLI version.

```bash
python eval/run.py -n 1                  # everything (eval/tasks + ~/.helena/eval/tasks)
python eval/run.py git-rule -n 3         # one task, 3 rounds (the columns take turns going first)
python eval/run.py --probe               # Helena's fixed weight: one "Reply OK" call per column, no task
python eval/promote.py                   # list skill candidates from the Inbox; pass a name to turn one into a task
python eval/test_guard.py                # guard hook, no Claude calls
python eval/test_trim.py                 # trim hook: what is rewritten, what is refused, what is left alone (no LLM)
python eval/test_statusline.py           # status line: cache until, cache expired, model switch (no LLM)
python eval/test_distill.py              # distillation remembers corrections, skips trivia, never stores secrets
python eval/test_learn.py                # checkpoint offsets and "## Learned" lines (no LLM)
python eval/test_routines.py             # routines: schedule, log, "needs you", goal progress (no LLM)
python eval/test_tidy.py                 # memory merge, folding lessons, weekly review (no LLM)
python eval/test_verify.py               # STALE notes, supersedes, handoff check, instruction file, redo (no LLM)
python eval/test_outside.py              # lines aimed at an AI in fetched pages and tool results (no LLM)
python eval/test_gate.py                 # .env, packages, destructive commands, tests, team policy, audit (no LLM)
python eval/test_redteam.py              # 39 bypass attempts against the hooks, and 8 commands that must pass (no LLM)
python eval/test_falseblock.py           # 34 ordinary coding calls must all be allowed, spec-only on and off (no LLM)
python eval/test_receipts.py             # loop cut, post-edit syntax + reminder, weakened tests, debug leftovers, receipts, compaction rules (no LLM)
python eval/test_diet.py                 # MCP server accounting (--probe-mcp, --off-mcp) and 25+ ALWAYS/NEVER lint (no LLM)
python eval/test_lifecycle.py            # PreModelSwitch warm-cache guard, StopFailure limit handoff, PostToolUseFailure known-fix, Code Mode nudge (no LLM)
python eval/test_memory_routing.py       # path-scoped memory (checks:/paths:), BM25 + PT/EN stemming, 1-hop [[wikilinks]] (no LLM)
python eval/test_connect.py              # portable 5-event hooks for Codex (~/.codex/hooks.json) and Cursor (no LLM)
python eval/replay.py --last 300         # replay real transcript calls through gate.js here and on main, show changed decisions (runs nothing)
python eval/test_recall.py               # search over recorded sessions: words, accents, days, project, masked keys (no LLM)
python eval/test_rewind.py               # undo snapshots and the done check (no LLM)
python eval/test_limits.py               # limit warning, ready command, weekly pace (no LLM)
python eval/test_scan.py                 # skill security scan on install, registry (no LLM)
python eval/test_delegate.py             # subagent model pins (never upward), effort, caps, done check on a subagent (no LLM)
python eval/test_budget.py               # one count per API call, subagents by model, cache breaks by cause, files read twice (no LLM)
python eval/test_speed.py                # every hook runs 5 times with a fake event; median under 1500 ms (start.js 3000; HELENA_SPEED_MS) (no LLM)
python eval/registry.py                  # site/registry.json: every piece, its context cost, scan and measured lift
```

Each run records its tokens and cost too; `eval/results.json` keeps the last result per task (pass rate per column,
tokens per run split into uncached / cache write / cache read / output, turns, cost per solved task), and a task's `uses` file names the hook or skill it measures. `eval/registry.py` joins that with each
piece's context cost and security scan: a piece with no benchmark says so instead of claiming a win.

A task folder has `prompt.md`, `fixture/`, `check.py` (exit 0 = pass), and optionally `setup.py` (prepares the folder),
`prepare.py` (runs alongside the session), `ab.json` (what differs between columns) and an empty `persist` file (the
session keeps its transcript, which the done check needs). Benchmark sessions never distill into your vault, and only
the ones with `persist` go to history. Each round costs a real session, so start with `-n 1` and only add rounds when
the result is close.

The creator's scoreboard (Sonnet, without → with Helena):

| Task | Without | With | What stayed |
|---|---|---|---|
| per-project git rule | 1/5 | 5/5 | hook blocks commits to main and videos |
| save where I stopped | 0/2 | 2/2 | `handoff` skill |
| resume where I stopped | 1/2 | 2/2 | hook injects `HANDOFF.md` |
| hard-to-read text | 0/2 | 2/2 | contrast hook at the end |
| run locally | 2/2 | 2/2 | tie: skill removed |

Tests get it wrong too: every failure is inspected before it becomes a conclusion.

## Privacy

- Everything stays on your machine: your vault, `~/.helena`, your project folders. Nothing is sent anywhere except the
  Claude Code sessions you already run (and the Haiku calls Helena makes through your own `claude` CLI).
- Secrets are masked before anything is written to memory, and the distillation test checks that keys never reach it.
- The guard hook blocks API keys and `.env` files before they reach git, and the gate hook keeps `.env` values out of the
  AI's context in the first place.
- The only network call a hook makes is the package registry check (`registry.npmjs.org` downloads count, `pypi.org`),
  with the package name only, when the AI installs a package.

## Update and uninstall

```bash
cd project-helena && git pull
claude plugin marketplace update helena
claude plugin update helena@helena
```

```bash
claude plugin uninstall helena@helena
claude plugin marketplace remove helena
```

Your memory, kits and library stay in your folders; delete `~/.helena` and the vault folders yourself if you want them gone.

## FAQ

**Does she need an API key?** No. Background work runs through your logged-in `claude` CLI on Haiku.

**How much does she cost?** Distillation only runs on sessions with 4+ of your messages, and the worker at most once
every 20 hours, both on Haiku with nothing extra loaded (a few cents a call). Routines stop at their own cap. `/helena:budget` shows her spending next to what she saved.

**Do I need Obsidian?** No. The memory is a folder of Markdown notes. Obsidian is just a nice way to read and edit it.

**She learned something wrong.** `/helena:forget <fact>`, or delete the note in `<vault>/Memory/`.

**She created a skill I don't want.** `/helena:undo <skill>`. She will not create it again.

**Will an update wipe what she learned?** No. Nothing she learns lives inside the plugin folder.

## For teams

Free, Helena learns one person. In a team, the gain comes from everyone starting with the same rules, the same kits and
the same project memory, and from proving with numbers that it paid off. I set that up for companies:

What ships for teams, free:

- **Shared memory, reviewed like code.** Notes in `<repo>/.helena/memory/` load for everyone who opens the repo, in any
  AI. `/helena:share <note>` turns one of yours into a file for a pull request.
- **Policy as code.** `.helena/policy` says what AIs may run, what needs an OK and which MCP servers are allowed.
- **Audit log.** `~/.helena/audit.jsonl`, one line per decision; `/helena:audit --json` feeds your own log tools.
- **Egress log.** `~/.helena/egress.jsonl`, one line per host, search or MCP server the AI reached.

What I set up for companies:

- **Team rollout**: every machine configured, shared project memory in a team vault, status line and panel on.
- **Company rules as hooks**: protected branches, commit conventions, files that never go up, your stack's secrets.
- **Custom kits**: skills for your stack, security reviewed, loaded only when a request needs them.
- **Benchmark on your tasks**: your team's real work run with and without Helena, with the scoreboard.
- **Token report**: where the team spends context and what that is worth at the end of the month.
- **Training**: one session for the team on Claude Code with Helena.

Get in touch through [my GitHub profile](https://github.com/vijcoelho).

## Contributing

Issues and pull requests are welcome. Before a PR, run the tests that need no Claude calls:

```bash
python eval/test_guard.py && python eval/test_trim.py
```

A new behavior that must always happen should be a hook with a test. A new skill should come with a benchmark task that
shows it wins.

## License

[MIT](LICENSE) © Vitor Coelho
