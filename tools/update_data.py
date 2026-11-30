#!/usr/bin/env python3
"""Regenerate data.js (and download any missing icons) from helldivers.wiki.gg.

Run from the repository root:  python3 tools/update_data.py

The wiki stores stratagems in a Cargo table named "Stratagems"; this script
queries it, keeps the stratagems a player can bring in a loadout, and groups
them by where they are unlocked (ship modules, a warbond, or campaigns).
"""
import json
import os
import re
import urllib.parse
import urllib.request

API = "https://helldivers.wiki.gg/api.php"
UA = {"User-Agent": "Mozilla/5.0 (stratagem-randomizer data updater)"}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

TYPES = {
    "Support Weapon": "support", "Backpack": "backpack", "Vehicle": "vehicle",
    "Orbital": "orbital", "Eagle": "eagle", "Sentry": "sentry", "Emplacement": "emplacement",
}
SHIP_MODULES = {"Patriotic Administration Center", "Engineering Bay", "Hangar", "Hanger",
                "Bridge", "Orbital Cannons", "Robotics Workshop"}
EVENT_ONLY = {"Liberty Day"}  # novelty stratagems not selectable in normal loadouts

# Release order of warbonds (from https://helldivers.wiki.gg/wiki/Warbonds).
# Warbonds not listed here are appended after these, in alphabetical order.
WARBOND_ORDER = [
    "Steeled Veterans", "Cutting Edge", "Democratic Detonation", "Polar Patriots",
    "Viper Commandos", "Freedom's Flame", "Chemical Agents", "Truth Enforcers",
    "Urban Legends", "Servants of Freedom", "Borderline Justice", "Masters of Ceremony",
    "Force of Law", "Control Group", "Dust Devils", "Python Commandos", "Redacted Regiment",
    "Siege Breakers", "Entrenched Division", "Exo Experts", "Ironclad Democracy",
    "Scope of Authority", "Obedient Democracy Support Troopers", "Righteous Revenants",
    "Castellan's Creed",
]


def get(params):
    url = API + "?" + urllib.parse.urlencode(params)
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA)) as r:
        return json.load(r)


def source_of(raw):
    m = re.search(r"\[\[([^\]|#]+)", raw)
    s = m.group(1) if m else re.sub(r"<[^>]+>", "", raw)
    s = re.sub(r"\s+", " ", s.replace("_", " ").replace("’", "'")).strip()
    if s in SHIP_MODULES:
        return "ship"
    if s == "Campaigns":
        return "campaign"
    if s in EVENT_ONLY:
        return None
    return re.sub(r" (Premium|Legendary) Warbond$", "", s)


def icon_name(image):
    return re.sub(r"[^A-Za-z0-9.-]+", "-", image.replace(" Stratagem Icon Background", "")).lower()


def main():
    rows = get({
        "action": "cargoquery", "tables": "Stratagems", "limit": "500", "format": "json",
        "fields": "_pageName=page,image,source,stratagem_type,traits",
        "where": '_pageName NOT RLIKE "/[a-z]+$"',
    })["cargoquery"]

    items = []
    for r in rows:
        t = r["title"]
        kind = TYPES.get(t["stratagem type"])
        src = source_of(t["source"]) if kind else None
        if not kind or not src:
            continue
        traits = [x.replace(" ", "") for x in t["traits"].split("&nbsp;&bull;&nbsp;")]
        items.append({
            "name": t["page"], "type": kind, "source": src,
            "icon": icon_name(t["image"]), "image": t["image"],
            "bp": kind == "backpack" or (kind == "support" and "Backpack" in traits),
        })

    order = list(TYPES.values())
    items.sort(key=lambda x: (order.index(x["type"]), x["name"]))
    warbonds = {i["source"] for i in items} - {"ship", "campaign"}
    known = [w for w in WARBOND_ORDER if w in warbonds]
    new = sorted(warbonds - set(WARBOND_ORDER))
    if new:
        print("New warbonds (add them to WARBOND_ORDER for release order):", new)
    groups = ([{"id": "ship", "name": "Ship Modules (base game)"}]
              + [{"id": w, "name": w} for w in known + new]
              + [{"id": "campaign", "name": "Campaign / Major Order rewards"}])

    # Download icons that are not in icons/ yet.
    icon_dir = os.path.join(ROOT, "icons")
    os.makedirs(icon_dir, exist_ok=True)
    missing = sorted({i["image"] for i in items if not os.path.exists(os.path.join(icon_dir, i["icon"]))})
    for k in range(0, len(missing), 45):
        pages = get({"action": "query", "prop": "imageinfo", "iiprop": "url", "format": "json",
                     "formatversion": "2", "titles": "|".join("File:" + m for m in missing[k:k + 45])})
        for p in pages["query"]["pages"]:
            if "imageinfo" not in p:
                print("No icon on the wiki for", p["title"])
                continue
            req = urllib.request.Request(p["imageinfo"][0]["url"], headers=UA)
            with urllib.request.urlopen(req) as r, open(os.path.join(icon_dir, icon_name(p["title"][5:])), "wb") as f:
                f.write(r.read())
            print("Downloaded", p["title"])

    for i in items:
        del i["image"]
    with open(os.path.join(ROOT, "data.js"), "w", encoding="utf-8") as f:
        f.write('// Generated from helldivers.wiki.gg (Cargo table "Stratagems").\n')
        f.write("window.STRATAGEM_DATA = " + json.dumps({"groups": groups, "stratagems": items},
                                                        indent=1, ensure_ascii=False) + ";\n")
    print(f"Wrote data.js: {len(items)} stratagems in {len(groups)} groups.")


if __name__ == "__main__":
    main()
