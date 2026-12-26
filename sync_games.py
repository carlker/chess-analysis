#!/usr/bin/env python3
"""Fetch new chess.com games for the Game Analysis app.
Usage: python3 sync_games.py '{"player-one": 0, "player-two": 1798000000}'
(username key -> end_time of the newest game already stored, 0 = none)
Prints JSON: {"games": [{"path": ..., "data": {...}}], "state": {key: {"lastEnd": n, "checked": ms}}}
"""
import json, re, sys, time, urllib.request

UA = {"User-Agent": "GameReview personal app"}
BACKFILL = 25


def get(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))


def tag(pgn, name):
    m = re.search(r'\[' + name + r' "([^"]*)"\]', pgn)
    return m.group(1) if m else ""


def main():
    last = json.loads(sys.argv[1])
    out = {"games": [], "state": {}, "errors": []}
    for key, last_end in last.items():
        try:
            archives = get(f"https://api.chess.com/pub/player/{key}/games/archives").get("archives", [])
            games = []
            for url in archives[-2:]:
                games += get(url).get("games", [])
            games = [g for g in games if g.get("pgn") and g.get("rules", "chess") == "chess"]
            games.sort(key=lambda g: g.get("end_time", 0))
            new = [g for g in games if g.get("end_time", 0) > (last_end or 0)]
            if not last_end:
                new = new[-BACKFILL:]
            newest = last_end or 0
            for g in new:
                pgn = g["pgn"]
                gid = (g.get("url", "").rstrip("/").split("/")[-1]) or g.get("uuid", "")
                gid = re.sub(r"[^A-Za-z0-9_\-]", "_", gid)
                out["games"].append({
                    "path": f"players/{key}/games/{gid}",
                    "data": {
                        "pgn": pgn,
                        "link": tag(pgn, "Link") or g.get("url", ""),
                        "end": g.get("end_time", 0),
                        "white": g.get("white", {}).get("username", ""),
                        "black": g.get("black", {}).get("username", ""),
                        "whiteElo": str(g.get("white", {}).get("rating", "")),
                        "blackElo": str(g.get("black", {}).get("rating", "")),
                        "result": tag(pgn, "Result"),
                        "timeClass": g.get("time_class", ""),
                        "tc": g.get("time_control", ""),
                    },
                })
                newest = max(newest, g.get("end_time", 0))
            out["state"][key] = {"lastEnd": newest, "checked": int(time.time() * 1000)}
        except Exception as e:  # keep going for the other players
            out["errors"].append(f"{key}: {e}")
            out["state"][key] = {"lastEnd": last_end or 0, "checked": int(time.time() * 1000)}
    print(json.dumps(out))


if __name__ == "__main__":
    main()
