# Rift Review Roadmap

This roadmap covers the next improvements to the local ranked solo/duo post-match coach. Work through the phases in order so new visualizations and prompts build on data we have checked.

## Current foundation

- Riot ID lookup for Summoner's Rift ranked solo/duo (queue 420)
- K/D/A, gold earned, CS/min, vision score, role, local match date/time, and champion portrait
- Role-aware farm and vision prompts
- Match-V5 timeline context, including approximate gold difference against the opposing player in the same role at 10 and 15 minutes
- A prompt when the player dies within 60 seconds before the enemy takes a major neutral objective
- A per-match endgame scoreboard for both teams, including champion portraits, role icons, item builds, K/D/A, CS, gold, damage, and vision score
- Separate Review prompts and Advanced stats dropdowns, with timeline charts under Advanced stats
- Backend modules grouped under `services/` and `coaching/`
- Frontend modules split by lookup, match cards, charts, theme, and formatting

## Progress

- Timeline chart views are implemented for gold, champion damage, CS, and XP, with markers for major objectives.
- Forest, Light Analyst, and Dark Studio themes are available in the UI; the selected theme is saved in the browser.
- League position SVGs are used for role icons in scoreboard rows and Advanced stats; they currently load from CommunityDragon and require an internet connection.
- The 10/15 minute gold-versus-role stats are in the Advanced stats dropdown. A dedicated Advanced Info screen can be considered if the section grows.
- Real-match timeline and prompt review is the next validation step. Check chart values and event markers across several roles before tuning coaching thresholds.

## 1. Review timeline accuracy

Use several recent matches, including different roles and games with objective fights, to check:

- Whether the 10 and 15 minute gold comparisons match the nearest available timeline frame and the correct opposing role
- Whether unavailable comparisons are clearly shown instead of guessed
- Whether the objective prompt only appears when the death precedes an enemy objective take within the 60 second window
- Whether frame timestamps and event markers line up with the match timeline

Record examples where a prompt feels misleading and adjust the rules from evidence. Riot's [Match-V5 reference](https://developer.riotgames.com/apis#match-v5/GET_getTimeline) describes the timeline endpoint and data shape.

## 2. Validate and refine match charts

Charts are implemented for gold, champion damage, CS, and XP. Validate their values and presentation using real matches before adding more metrics.

1. **Gold over time:** verify the player and opposing same-role lines and 10/15 minute markers. Consider an optional team-gold comparison if it proves useful.
2. **Damage over time:** verify per-frame champion damage from timeline `damageStats` and the final player-versus-role comparison.
3. **Farm and experience:** verify CS and XP progression, keeping role context visible, especially for support and jungle.

Use frame timestamps rather than assuming each frame represents an exact minute. Check the available data and frame gaps before drawing a line; show missing values as gaps. Keep exact numbers available on hover or in a compact accessible summary. The first version can use SVG/CSS already available in the project. Ask before adding a charting dependency.

## 3. Compare a few UI directions

Create two or three local visual options using the same match and chart content, then choose one before polishing it:

- **Refined dark:** keep the current dark forest feel, improve contrast, simplify card borders, and use one clear accent color for results and chart series.
- **Light analyst:** warm light background, dark navy text, restrained teal/blue charts, and a compact match summary above the charts.
- **Dark studio:** charcoal background with a restrained cyan/coral palette, more chart space, and a denser match-history list.

Compare desktop and mobile layouts. Make role, result, date, and chart units easy to scan; use color alongside labels or markers so the charts remain understandable without relying on color alone.

The actual League role icons are now in use for Top, Jungle, Mid, ADC, and Support. Consider hosting these assets locally if external asset availability becomes a concern; no icon package is needed.

## 4. Define an Advanced Info view

The current Advanced stats dropdown contains match stats and timeline charts. Before expanding it into a separate screen, decide which additional metrics belong there and how they should be grouped. Candidate content:

- Gold difference against the opposing role at 10 and 15 minutes
- Gold, damage, CS, and XP timeline charts
- Timeline objective markers and related review prompts
- Additional context supported by Match-V5 data that is useful when reviewing a selected match

Once the content is agreed, move the 10/15 minute gold comparisons off the main match card and into this view.

## 5. Refine coaching prompts

- Calibrate gold-lead thresholds against real examples by role and timing.
- Keep each prompt tied to a visible statistic, event, or chart point.
- Prefer one specific review question over several overlapping suggestions.
- Keep role-aware farm expectations; never treat support CS as a lane-farming failure.
- Treat timeline gaps or missing role data as unavailable evidence, not as a negative result.

## 6. Explore match replay viewing

Investigate whether the app can help open or play a replay for one of the player's matches. Check Riot-supported replay access, local replay files and client behavior, and any relevant API or policy constraints before designing the feature. Do not promise direct replay playback from match data unless a supported method is confirmed. A first useful version could offer an open-replay action when a local replay is available, with clear instructions when it is not.

## 7. Polish and maintain

- Keep loading, rate-limit, missing-timeline, and API-key error states clear.
- Check that charts remain readable on narrow screens and have a text summary for accessibility.
- Watch the additional Match-V5 requests as chart data expands; consider simple local caching only if repeat lookups become slow or rate-limited.
- Keep modules small and responsibility-focused. Avoid new dependencies unless their value is clear and the user approves.

## Suggested order

1. Review timeline values and prompts on several real matches.
2. Verify the implemented gold, damage, CS, and XP charts against those matches.
3. Compare the available UI themes and choose any refinements.
4. Replace the temporary role initials with actual in-game icons.
5. Define the Advanced Info contents, then move the 10/15 minute gold stats there.
6. Tune coaching prompts using the validated charts and match examples.
7. Explore replay access after confirming a supported local playback path.

Keep changes local unless the user explicitly approves a push or merge.
