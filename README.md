# LoL Solo/Duo Post-Match Coach

A small local prototype for Summoner's Rift ranked solo/duo (queue 420). It looks up a Riot ID, loads recent matches, and displays basic post-game stats plus cautious, data-based coaching prompts.

## Current scope

- Riot ID (`GameName#TAG`) and platform selection
- Recent ranked solo/duo match history
- KDA, result, champion portrait, role, local match date/time, gold earned, CS, CS/minute, vision score, and match length
- Starter coaching prompts based on observable stats, with farm targets adapted for lane and jungle roles and omitted for support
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
- **Gold:** show gold earned and, in a later step, gold difference at 10/15 minutes from match timeline data.
- **Participation:** show kill participation and suggest checking whether the player could join fights sooner.
- **Vision:** use a higher vision target for support and prompt a review of ward coverage around objectives.

## Next milestone

Use Match-V5 timeline data to add gold difference at 10 and 15 minutes, then refine coaching prompts with objective and game-state context. Riot ID lookup uses Account-V1 regional routing; match history and details use Match-V5 routing. The implementation requests queue 420 only.
