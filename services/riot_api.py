from __future__ import annotations

import os
from urllib.parse import quote

import httpx
from dotenv import load_dotenv
from fastapi import HTTPException

load_dotenv()

PLATFORM_TO_ROUTING = {
    "BR1": "americas", "LA1": "americas", "LA2": "americas", "NA1": "americas",
    "EUW1": "europe", "EUN1": "europe", "TR1": "europe", "RU": "europe",
    "KR": "asia", "JP1": "asia",
    "OC1": "sea", "PH2": "sea", "SG2": "sea", "TH2": "sea", "TW2": "sea", "VN2": "sea",
}
VALID_PLATFORMS = sorted(PLATFORM_TO_ROUTING)
QUEUE_SOLO_DUO = 420


def riot_key() -> str:
    key = os.getenv("RIOT_API_KEY", "").strip()
    if not key or key == "replace_me":
        raise HTTPException(
            status_code=400,
            detail="Add your Riot development key to the local .env file first.",
        )
    return key


def raise_for_riot_error(response: httpx.Response, endpoint: str) -> None:
    if response.status_code == 401:
        raise HTTPException(status_code=401, detail="Riot rejected the key. Check that it is current; development keys expire every 24 hours.")
    if response.status_code == 403:
        raise HTTPException(status_code=403, detail="Riot denied this request. Confirm the key is valid and the endpoint is available to it.")
    if response.status_code == 404:
        raise HTTPException(status_code=404, detail="Riot ID or match data was not found. Check the spelling, tag, and platform.")
    if response.status_code == 429:
        raise HTTPException(status_code=429, detail="Riot rate limit reached. Wait briefly before trying again.")
    if response.is_error:
        raise HTTPException(status_code=502, detail=f"Riot {endpoint} returned HTTP {response.status_code}.")


async def riot_get(client: httpx.AsyncClient, region: str, path: str, params=None):
    try:
        response = await client.get(f"https://{region}.api.riotgames.com{path}", params=params)
    except httpx.RequestError as exc:
        raise HTTPException(status_code=502, detail="Could not reach Riot's API. Check your connection and try again.") from exc
    raise_for_riot_error(response, "API")
    return response.json()


async def account_by_riot_id(client: httpx.AsyncClient, region: str, game_name: str, tag_line: str) -> dict:
    encoded_name = quote(game_name, safe="")
    encoded_tag = quote(tag_line, safe="")
    try:
        response = await client.get(
            f"https://{region}.api.riotgames.com/riot/account/v1/accounts/by-riot-id/{encoded_name}/{encoded_tag}"
        )
    except httpx.RequestError as exc:
        raise HTTPException(status_code=502, detail="Could not reach Riot's API. Check your connection and try again.") from exc
    if response.status_code == 404:
        raise HTTPException(status_code=404, detail="Riot ID not found. Check the game name, tag, and platform.")
    raise_for_riot_error(response, "Account-V1")
    return response.json()
