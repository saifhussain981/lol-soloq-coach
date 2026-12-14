from __future__ import annotations

import os
from urllib.parse import quote

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

load_dotenv()

app = FastAPI(title="LoL Solo/Duo Post-Match Coach")
app.mount("/static", StaticFiles(directory="static"), name="static")

PLATFORM_TO_ROUTING = {
    "BR1": "americas", "LA1": "americas", "LA2": "americas", "NA1": "americas",
    "EUW1": "europe", "EUN1": "europe", "TR1": "europe", "RU": "europe",
    "KR": "asia", "JP1": "asia",
    "OC1": "sea", "PH2": "sea", "SG2": "sea", "TH2": "sea", "TW2": "sea", "VN2": "sea",
}
VALID_PLATFORMS = sorted(PLATFORM_TO_ROUTING)
QUEUE_SOLO_DUO = 420


@app.get("/")
async def index():
    return FileResponse("static/index.html")


def riot_key() -> str:
    key = os.getenv("RIOT_API_KEY", "").strip()
    if not key or key == "replace_me":
        raise HTTPException(
            status_code=400,
            detail="Add your Riot development key to the local .env file first.",
        )
    return key


async def riot_get(client: httpx.AsyncClient, base: str, path: str, params=None):
    try:
        response = await client.get(
            f"https://{base}.api.riotgames.com{path}",
            params=params,
            headers={"X-Riot-Token": riot_key()},
        )
    except httpx.RequestError as exc:
        raise HTTPException(status_code=502, detail="Could not reach Riot's API. Check your connection and try again.") from exc

    if response.status_code == 401:
        raise HTTPException(status_code=401, detail="Riot rejected the key. Check that it is current; development keys expire every 24 hours.")
    if response.status_code == 403:
        raise HTTPException(status_code=403, detail="Riot denied this request. Confirm the key is valid and the endpoint is available to it.")
    if response.status_code == 404:
        raise HTTPException(status_code=404, detail="Riot ID or match data was not found. Check the spelling, tag, and platform.")
    if response.status_code == 429:
        raise HTTPException(status_code=429, detail="Riot rate limit reached. Wait briefly before trying again.")
    if response.is_error:
        raise HTTPException(status_code=502, detail=f"Riot API returned HTTP {response.status_code}.")
    return response.json()


def coaching_prompts(stats: dict) -> list[str]:
    tips = []
    role = stats["role"]
    if stats["deaths"] >= 8:
        tips.append("You died 8+ times. Review the deaths before objectives and look for a safer reset or earlier exit.")
    if stats["minutes"] >= 15 and role in {"TOP", "MIDDLE", "BOTTOM"} and stats["cs_per_min"] < 5:
        tips.append("Lane farm was below 5 CS/min. Check whether you missed safe waves while moving between plays.")
    elif stats["minutes"] >= 15 and role == "JUNGLE" and stats["cs_per_min"] < 4:
        tips.append("Jungle farm was below 4 CS/min. Review camp clears and whether you lost camps while making plays.")
    if stats["kill_participation"] is not None and stats["kill_participation"] < 0.45:
        tips.append("Kill participation was under 45%. Review whether you could have joined key fights or traded elsewhere.")
    vision_target = 0.8 if role == "UTILITY" else 0.5
    if stats["vision_score"] < stats["minutes"] * vision_target:
        if role == "UTILITY":
            tips.append("Support vision score was low for the game length. Review ward coverage and control wards before major objectives.")
        else:
            tips.append("Vision score was low for the game length. Review vision coverage before major objectives.")
    if not tips:
        tips.append("No obvious flag from these basic stats. Review the timeline around objectives to find one specific improvement.")
    return tips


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

    key = riot_key()
    region = PLATFORM_TO_ROUTING[platform]
    timeout = httpx.Timeout(20.0)
    async with httpx.AsyncClient(timeout=timeout, headers={"X-Riot-Token": key}) as client:
        encoded_name = quote(game_name.strip(), safe="")
        encoded_tag = quote(tag_line.strip(), safe="")
        account_response = await client.get(
            f"https://{region}.api.riotgames.com/riot/account/v1/accounts/by-riot-id/{encoded_name}/{encoded_tag}"
        )
        if account_response.status_code == 401:
            raise HTTPException(status_code=401, detail="Riot rejected the key. Check that it is current; development keys expire every 24 hours.")
        if account_response.status_code == 404:
            raise HTTPException(status_code=404, detail="Riot ID not found. Check the game name, tag, and platform.")
        if account_response.status_code == 429:
            raise HTTPException(status_code=429, detail="Riot rate limit reached. Wait briefly before trying again.")
        if account_response.is_error:
            raise HTTPException(status_code=502, detail=f"Riot Account-V1 returned HTTP {account_response.status_code}.")
        account = account_response.json()
        puuid = account["puuid"]

        match_ids = await riot_get(
            client,
            region,
            f"/lol/match/v5/matches/by-puuid/{puuid}/ids",
            {"queue": QUEUE_SOLO_DUO, "start": 0, "count": count},
        )
        matches = []
        for match_id in match_ids:
            match = await riot_get(client, region, f"/lol/match/v5/matches/{match_id}")
            info = match["info"]
            participant = next((p for p in info["participants"] if p["puuid"] == puuid), None)
            if not participant:
                continue
            minutes = max(info.get("gameDuration", 0) / 60, 1)
            team_kills = sum(p["kills"] for p in info["participants"] if p["teamId"] == participant["teamId"])
            cs = participant.get("totalMinionsKilled", 0) + participant.get("neutralMinionsKilled", 0)
            role = (participant.get("teamPosition") or participant.get("individualPosition") or "UNKNOWN").upper()
            stats = {
                "match_id": match_id,
                "champion": participant.get("championName", "Unknown"),
                "champion_id": participant.get("championId"),
                "role": role,
                "win": participant.get("win", False),
                "kills": participant.get("kills", 0),
                "deaths": participant.get("deaths", 0),
                "assists": participant.get("assists", 0),
                "gold_earned": participant.get("goldEarned", 0),
                "cs": cs,
                "cs_per_min": round(cs / minutes, 1),
                "vision_score": participant.get("visionScore", 0),
                "minutes": round(minutes, 1),
                "kill_participation": round((participant.get("kills", 0) + participant.get("assists", 0)) / team_kills, 2) if team_kills else None,
                "game_start": info.get("gameStartTimestamp"),
            }
            stats["coaching"] = coaching_prompts(stats)
            matches.append(stats)

    return {
        "player": f"{account.get('gameName', game_name)}#{account.get('tagLine', tag_line)}",
        "platform": platform,
        "queue": "Ranked Solo/Duo",
        "matches": matches,
    }
