from __future__ import annotations

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from services.match_service import load_ranked_solo_duo_matches
from services.riot_api import PLATFORM_TO_ROUTING, VALID_PLATFORMS

app = FastAPI(title="LoL Solo/Duo Post-Match Coach")
app.mount("/static", StaticFiles(directory="static"), name="static")


@app.get("/")
async def index():
    return FileResponse("static/index.html")


@app.get("/api/matches")
async def recent_solo_duo_matches(
    riot_id: str = Query(min_length=3, max_length=64),
    platform: str = Query(default="EUW1"),
    count: int = Query(default=5, ge=1, le=10),
):
    platform = platform.upper().strip()
    if platform not in PLATFORM_TO_ROUTING:
        raise HTTPException(status_code=400, detail=f"Choose a supported platform: {', '.join(VALID_PLATFORMS)}.")
    if "#" not in riot_id:
        raise HTTPException(status_code=400, detail="Enter your Riot ID as GameName#TAG.")
    game_name, tag_line = riot_id.rsplit("#", 1)
    if not game_name.strip() or not tag_line.strip():
        raise HTTPException(status_code=400, detail="Enter both parts of your Riot ID as GameName#TAG.")

    account, matches = await load_ranked_solo_duo_matches(
        game_name.strip(), tag_line.strip(), platform, count
    )
    return {
        "player": f"{account.get('gameName', game_name)}#{account.get('tagLine', tag_line)}",
        "platform": platform,
        "queue": "Ranked Solo/Duo",
        "matches": matches,
    }
