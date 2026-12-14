from __future__ import annotations


def participant_role(participant: dict) -> str:
    for field in ("teamPosition", "individualPosition"):
        role = (participant.get(field) or "").upper()
        if role not in {"", "UNKNOWN", "INVALID"}:
            return role
    return "UNKNOWN"


def opposing_role_player(participants: list[dict], player: dict) -> dict | None:
    role = participant_role(player)
    return next((
        participant for participant in participants
        if participant.get("teamId") != player.get("teamId")
        and role != "UNKNOWN"
        and participant_role(participant) == role
    ), None)


def timeline_gold_differences(timeline: dict, participants: list[dict], player: dict) -> dict:
    player_id = player.get("participantId")
    opponent = opposing_role_player(participants, player)
    if player_id is None or opponent is None:
        return {"gold_diff_10": None, "gold_diff_10_at": None, "gold_diff_15": None, "gold_diff_15_at": None}

    frames = (timeline.get("info") or {}).get("frames", [])

    def difference_near(minute: int):
        target_ms = minute * 60_000
        closest = min(
            (frame for frame in frames if isinstance(frame.get("timestamp"), (int, float))),
            key=lambda frame: abs(frame["timestamp"] - target_ms),
            default=None,
        )
        if closest is None or abs(closest["timestamp"] - target_ms) > 45_000:
            return None, None
        participant_frames = closest.get("participantFrames", {})
        player_frame = participant_frames.get(str(player_id), {})
        opponent_frame = participant_frames.get(str(opponent.get("participantId")), {})
        player_gold = player_frame.get("totalGold")
        opponent_gold = opponent_frame.get("totalGold")
        if player_gold is None or opponent_gold is None:
            return None, None
        return player_gold - opponent_gold, round(closest["timestamp"] / 60_000, 1)

    gold_10, at_10 = difference_near(10)
    gold_15, at_15 = difference_near(15)
    return {"gold_diff_10": gold_10, "gold_diff_10_at": at_10, "gold_diff_15": gold_15, "gold_diff_15_at": at_15}


def timeline_chart_data(timeline: dict, participants: list[dict], player: dict) -> dict:
    player_id = player.get("participantId")
    player_team = player.get("teamId")
    opponent = opposing_role_player(participants, player)
    series = []
    objectives = []
    objective_names = {"DRAGON": "Dragon", "BARON_NASHOR": "Baron", "RIFTHERALD": "Rift Herald", "HORDE": "Void Grubs"}

    for frame in (timeline.get("info") or {}).get("frames", []):
        timestamp = frame.get("timestamp")
        if not isinstance(timestamp, (int, float)):
            continue
        frames = frame.get("participantFrames") or {}
        point = {"minute": round(timestamp / 60_000, 2)}
        for label, participant_id in (("player", player_id), ("opponent", opponent.get("participantId") if opponent else None)):
            participant_frame = frames.get(str(participant_id), {}) if participant_id is not None else {}
            damage = participant_frame.get("damageStats") or {}
            lane_cs = participant_frame.get("minionsKilled")
            jungle_cs = participant_frame.get("jungleMinionsKilled")
            point[f"{label}_gold"] = participant_frame.get("totalGold")
            point[f"{label}_damage"] = damage.get("totalDamageDoneToChampions")
            point[f"{label}_cs"] = lane_cs + jungle_cs if lane_cs is not None and jungle_cs is not None else None
            point[f"{label}_xp"] = participant_frame.get("xp")
        series.append(point)

        for event in frame.get("events") or []:
            name = objective_names.get(event.get("monsterType"))
            if event.get("type") == "ELITE_MONSTER_KILL" and name and event.get("killerTeamId") is not None:
                objectives.append({
                    "minute": round(event.get("timestamp", timestamp) / 60_000, 2),
                    "name": name,
                    "side": "player" if event["killerTeamId"] == player_team else "enemy",
                })
    return {"series": series, "objectives": objectives, "opponent_champion": opponent.get("championName") if opponent else None}


def death_before_enemy_objective_prompt(timeline: dict, player: dict) -> str | None:
    player_id = player.get("participantId")
    player_team = player.get("teamId")
    events = [
        event
        for frame in (timeline.get("info") or {}).get("frames", [])
        for event in frame.get("events", [])
    ]
    deaths = [
        event for event in events
        if event.get("type") == "CHAMPION_KILL" and event.get("victimId") == player_id
    ]
    objective_names = {
        "DRAGON": "dragon",
        "BARON_NASHOR": "Baron",
        "RIFTHERALD": "Rift Herald",
        "HORDE": "Void Grubs",
    }
    objectives = [
        event for event in events
        if event.get("type") == "ELITE_MONSTER_KILL"
        and event.get("killerTeamId") not in (None, player_team)
        and event.get("monsterType") in objective_names
    ]
    for objective in sorted(objectives, key=lambda event: event.get("timestamp", 0)):
        timestamp = objective.get("timestamp")
        if timestamp is None:
            continue
        nearby_deaths = [
            death for death in deaths
            if death.get("timestamp") is not None and 0 <= timestamp - death["timestamp"] <= 90_000
        ]
        if nearby_deaths:
            death = max(nearby_deaths, key=lambda event: event["timestamp"])
            seconds = round((timestamp - death["timestamp"]) / 1000)
            minute = round(timestamp / 60_000)
            objective_name = objective_names[objective["monsterType"]]
            return f"You died {seconds}s before the enemy secured {objective_name} around minute {minute}. Review whether your death or reset left your team without a contest."
    return None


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

    gold_diff = stats.get("gold_diff_15")
    gold_minute = 15
    if gold_diff is None:
        gold_diff = stats.get("gold_diff_10")
        gold_minute = 10
    if gold_diff is not None and gold_diff <= (-800 if gold_minute == 15 else -500):
        role_label = {"TOP": "top", "JUNGLE": "jungle", "MIDDLE": "mid", "BOTTOM": "ADC", "UTILITY": "support"}.get(role, "role")
        review_focus = {
            "TOP": "missed waves, trades, and reset timing",
            "MIDDLE": "missed waves, trades, and reset timing",
            "BOTTOM": "missed waves, trades, and reset timing",
            "JUNGLE": "camp clears, invades, and reset timing",
            "UTILITY": "early deaths, assist opportunities, and reset timing",
        }.get(role, "early trades and reset timing")
        tips.append(f"You were {abs(gold_diff):,}g behind the opposing {role_label} around {gold_minute} minutes. Review {review_focus}.")
    if stats.get("objective_death_prompt"):
        tips.append(stats["objective_death_prompt"])

    vision_target = 0.8 if role == "UTILITY" else 0.5
    if stats["vision_score"] < stats["minutes"] * vision_target:
        if role == "UTILITY":
            tips.append("Support vision score was low for the game length. Review ward coverage and control wards before major objectives.")
        else:
            tips.append("Vision score was low for the game length. Review vision coverage before major objectives.")
    if not tips:
        tips.append("No obvious flag from these basic stats. Review the timeline around objectives to find one specific improvement.")
    return tips


def endgame_scoreboard(info: dict, puuid: str) -> list[dict]:
    role_order = {"TOP": 0, "JUNGLE": 1, "MIDDLE": 2, "BOTTOM": 3, "UTILITY": 4}
    teams = []
    for team_id, side in ((100, "Blue side"), (200, "Red side")):
        team_players = [participant for participant in info["participants"] if participant.get("teamId") == team_id]
        team_players.sort(key=lambda participant: role_order.get(participant_role(participant), 5))
        team_info = next((team for team in info.get("teams", []) if team.get("teamId") == team_id), {})
        players = []
        for participant in team_players:
            game_name = participant.get("riotIdGameName") or participant.get("summonerName") or "Unknown player"
            tag_line = participant.get("riotIdTagline")
            items = [participant.get(f"item{slot}", 0) for slot in range(7)]
            players.append({
                "riot_id": f"{game_name}#{tag_line}" if tag_line else game_name,
                "champion": participant.get("championName", "Unknown"),
                "champion_id": participant.get("championId"),
                "role": participant_role(participant),
                "is_player": participant.get("puuid") == puuid,
                "kills": participant.get("kills", 0),
                "deaths": participant.get("deaths", 0),
                "assists": participant.get("assists", 0),
                "cs": participant.get("totalMinionsKilled", 0) + participant.get("neutralMinionsKilled", 0),
                "gold": participant.get("goldEarned", 0),
                "damage": participant.get("totalDamageDealtToChampions", 0),
                "vision": participant.get("visionScore", 0),
                "items": items,
            })
        team_kills = sum(player["kills"] for player in players)
        teams.append({"side": side, "win": team_info.get("win", False), "kills": team_kills, "players": players})
    return teams


def build_match_stats(match: dict, timeline: dict, puuid: str) -> dict | None:
    info = match["info"]
    participant = next((p for p in info["participants"] if p["puuid"] == puuid), None)
    if not participant:
        return None

    minutes = max(info.get("gameDuration", 0) / 60, 1)
    team_kills = sum(p["kills"] for p in info["participants"] if p["teamId"] == participant["teamId"])
    cs = participant.get("totalMinionsKilled", 0) + participant.get("neutralMinionsKilled", 0)
    opponent = opposing_role_player(info["participants"], participant)
    stats = {
        "match_id": match.get("metadata", {}).get("matchId"),
        "scoreboard": endgame_scoreboard(info, puuid),
        "champion": participant.get("championName", "Unknown"),
        "champion_id": participant.get("championId"),
        "role": participant_role(participant),
        "win": participant.get("win", False),
        "kills": participant.get("kills", 0),
        "deaths": participant.get("deaths", 0),
        "assists": participant.get("assists", 0),
        "gold_earned": participant.get("goldEarned", 0),
        "damage_to_champions": participant.get("totalDamageDealtToChampions"),
        "opponent_damage_to_champions": opponent.get("totalDamageDealtToChampions") if opponent else None,
        "opponent_champion": opponent.get("championName") if opponent else None,
        "cs": cs,
        "cs_per_min": round(cs / minutes, 1),
        "vision_score": participant.get("visionScore", 0),
        "minutes": round(minutes, 1),
        "kill_participation": round((participant.get("kills", 0) + participant.get("assists", 0)) / team_kills, 2) if team_kills else None,
        "game_start": info.get("gameStartTimestamp"),
    }
    stats.update(timeline_gold_differences(timeline, info["participants"], participant))
    stats["timeline_chart"] = timeline_chart_data(timeline, info["participants"], participant)
    stats["objective_death_prompt"] = death_before_enemy_objective_prompt(timeline, participant)
    stats["coaching"] = coaching_prompts(stats)
    return stats
