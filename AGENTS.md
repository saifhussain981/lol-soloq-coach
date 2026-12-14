# Repository guidance

## Working style

- Prefer the smallest clear implementation. Simplify where possible, keep code readable, and avoid unnecessary abstractions, boilerplate, or duplicate helpers.
- Use the language and patterns already present in the project: Python/FastAPI on the backend and plain JavaScript/CSS in the frontend.
- Keep the application entry point focused on HTTP routes and input validation. Put backend code in small modules grouped by responsibility, such as Riot/API and match-loading code under `services/` and coaching/stat analysis under `coaching/`.
- Avoid bloating a single file. Keep responsibilities clear, and add generic folders such as `utils/` or `functions/` only when they have a clear, useful purpose.
- Use existing dependencies and standard library features where practical. Do not add or upgrade dependencies without the user's permission; explain the need and suggest options first.
- Inspect the relevant code before changing it. Keep documentation accurate when behavior or setup changes.
- Do not add or run tests unless the user asks for testing or verification.

## Git workflow

- For now, keep work on the local `main` branch; do not create branches or pull requests unless the user asks.
- Never push code to remote `main` without the user's explicit approval.
- Never merge a branch or pull request without the user's explicit approval.
- Local edits and commits do not authorize a push or merge; ask before either remote action.

## Project context

- This is a local post-match coach for League of Legends Summoner's Rift ranked solo/duo (queue 420).
- The app displays K/D/A, gold, CS/min, vision score, match role and local date/time, champion portraits, and simple review prompts.
- Coaching prompts should account for role and available match context. Do not flag low CS for support; use more suitable thresholds for jungle and lane roles. Keep advice specific, explainable, and tied to observed match data.
- Riot API credentials belong in the local `.env` file and must stay on the backend. Never expose, log, or copy the key into source code or frontend responses.
- Champion portraits use Riot Data Dragon and should fail gracefully when its data or images are unavailable.
