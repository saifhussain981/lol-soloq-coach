from __future__ import annotations

import httpx
from fastapi import HTTPException

from coaching.match_analysis import build_match_stats
from services.riot_api import PLATFORM_TO_ROUTING, QUEUE_SOLO_DUO, account_by_riot_id, riot_get, riot_key


async def load_ranked_solo_duo_matches(game_name: str, tag_line: str, platform: str, count: int) -> tuple[dict, list[dict]]:
    region = PLATFORM_TO_ROUTING[platform]
    timeout = httpx.Timeout(20.0)
    headers = {"X-Riot-Token": riot_key()}

    async with httpx.AsyncClient(timeout=timeout, headers=headers) as client:
        account = await account_by_riot_id(client, region, game_name, tag_line)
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
            try:
                timeline = await riot_get(client, region, f"/lol/match/v5/matches/{match_id}/timeline")
            except HTTPException as exc:
                if exc.status_code != 404:
                    raise
                timeline = {"info": {"frames": []}}

            stats = build_match_stats(match, timeline, puuid)
            if stats:
                matches.append(stats)

    return account, matches
