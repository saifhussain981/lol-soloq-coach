# LoL Solo/Duo Post-Match Coach

A small local prototype for Summoner's Rift ranked solo/duo (queue 420). It looks up a Riot ID, loads recent matches, and displays basic post-game stats plus cautious, data-based coaching prompts.

## Code layout

- `app.py` defines the FastAPI routes and validates lookup input.
- `services/match_service.py` coordinates account, match, and timeline lookups.
- `services/riot_api.py` handles Riot routing, the local API key, HTTP requests, and API errors.
- `coaching/match_analysis.py` turns match and timeline data into stats and coaching prompts.
- `static/app.js` handles match lookup and status messages.
- `static/match-cards.js` renders matches and handles chart selection.
- `static/charts.js` renders timeline charts; `static/theme.js` handles theme selection; `static/formatters.js` contains shared display formatting.
- `static/styles.css` contains the layout, chart styling, and selectable themes.

## Current scope

- Riot ID (`GameName#TAG`) and platform selection
- Recent ranked solo/duo match history
- KDA, result, champion portrait, role, local match date/time, gold earned, CS, CS/minute, vision score, and match length
- Timeline gold difference against the opposing player in the same role at approximately 10 and 15 minutes
- Per-match timeline charts for gold, champion damage, CS, and XP, with major objective markers
- Three selectable visual themes: Forest, Light Analyst, and Dark Studio
- Starter coaching prompts based on observable stats and timeline events, with farm targets adapted for lane and jungle roles and omitted for support
- API key stays on the local backend in `.env`; it is never sent to the browser

## Run locally

1. Install Python 3.11 or newer.
2. In this folder, create and activate a virtual environment:

   ```powershell
   py -m venv .venv
   .venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```

3. Copy `.env.example` to `.env` and add your Riot development key. Do not share or commit `.env`.
4. Start the app:

   ```powershell
   uvicorn app:app --reload
   ```

5. Open http://127.0.0.1:8000.

Riot development keys expire every 24 hours. Get one by signing into the [Riot Developer Portal](https://developer.riotgames.com/). The app reports common API errors without printing the key. Champion portraits load from Riot Data Dragon and fall back to initials if unavailable.

## First coaching ideas

The initial prompts are deliberately simple and should be treated as hypotheses, not authoritative coaching:

- **Deaths:** flag unusually high deaths and suggest reviewing the deaths before major objectives.
- **Farm:** compare CS/minute against a modest target for lane roles, use a lower target for jungle, and skip the farm prompt for support.
- **Gold:** compare the player's gold with the opposing player in the same role near 10/15 minutes. The app uses the closest timeline frame within 45 seconds of each target.
- **Objective deaths:** flag a death shortly before the enemy secures a dragon, Baron, Rift Herald, or Void Grubs, then prompt a replay review of the contest.
- **Participation:** show kill participation and suggest checking whether the player could join fights sooner.
- **Vision:** use a higher vision target for support and prompt a review of ward coverage around objectives.

## Next milestone

Refine timeline prompt thresholds and review language against real match examples. Timeline data comes from Match-V5; the implementation requests queue 420 only. Riot ID lookup uses Account-V1 regional routing, while match history, details, and timeline use Match-V5 routing.
