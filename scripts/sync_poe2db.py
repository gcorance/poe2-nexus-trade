#!/usr/bin/env python3
"""
POE2 Nexus Trade - poe2db.tw Data Sync Script
Fetches latest English (/us), Simplified Chinese (/cn), and Traditional Chinese (/tw)
item names from https://poe2db.tw/ by matching canonical href slugs, then outputs
ready-to-host data/poe2-names.json, data/poe2-names-tw.json, and update-manifest.json
for zero-reload GitHub / custom-URL hot updates.

Usage:
    python3 scripts/sync_poe2db.py --out ./data --repo gcorance/poe2-nexus-trade
"""
import argparse
import datetime
import hashlib
import json
import os
import re
import time
import urllib.request
from bs4 import BeautifulSoup

PAGES = [
    "Claws", "Daggers", "One_Hand_Swords", "One_Hand_Axes", "One_Hand_Maces",
    "Spears", "Flails", "Two_Hand_Swords", "Two_Hand_Axes", "Two_Hand_Maces",
    "Bows", "Crossbows", "Wands", "Sceptres", "Staves", "Quarterstaves",
    "Helmets", "Body_Armours", "Gloves", "Boots", "Shields", "Bucklers",
    "Foci", "Quivers", "Amulets", "Rings", "Belts", "Jewels",
    "Waystones", "Tablets", "Skill_Gems", "Support_Gems", "Spirit_Gems",
    "Runes", "Soul_Cores", "Unique_item"
]

HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) POE2NexusSync/1.0"}


def fetch_slug_map(lang_prefix: str, page: str) -> dict:
    url = f"https://poe2db.tw/{lang_prefix}/{page}"
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20) as resp:
        html = resp.read().decode("utf-8", errors="ignore")
    soup = BeautifulSoup(html, "html.parser")
    out = {}
    for a in soup.select("a[href]"):
        href = a.get("href", "")
        text = a.get_text(" ", strip=True)
        if not text or len(text) > 80:
            continue
        m = re.match(rf"^/{lang_prefix}/([A-Za-z0-9_'\-]+)$", href)
        if m:
            slug = m.group(1)
            if slug not in out:
                out[slug] = text
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="data", help="Output directory for JSON files")
    ap.add_argument("--repo", default="gcorance/poe2-nexus-trade", help="GitHub owner/repo")
    ap.add_argument("--branch", default="main", help="GitHub branch")
    ap.add_argument("--ext-ver", default="1.2.0", help="Extension version")
    args = ap.parse_args()

    os.makedirs(args.out, exist_ok=True)
    cn_map, tw_map = {}, {}

    for page in PAGES:
        try:
            us = fetch_slug_map("us", page)
            cn = fetch_slug_map("cn", page)
            tw = fetch_slug_map("tw", page)
            for slug, en_name in us.items():
                if slug in cn:
                    cn_map[en_name] = cn[slug]
                if slug in tw:
                    tw_map[en_name] = tw[slug]
            print(f"[OK] {page}: us={len(us)}, cn={len(cn)}, tw={len(tw)}")
            time.sleep(0.35)
        except Exception as exc:
            print(f"[WARN] {page} skipped: {exc}")

    today = datetime.datetime.utcnow().strftime("%Y.%m.%d.%H")
    for fname, mapping in [("poe2-names.json", cn_map), ("poe2-names-tw.json", tw_map)]:
        path = os.path.join(args.out, fname)
        existing = {}
        if os.path.exists(path):
            with open(path, "r", encoding="utf-8") as f:
                existing = json.load(f).get("m", {})
        existing.update(mapping)
        payload = {"meta": {"built": today, "source": "https://poe2db.tw/", "count": len(existing)}, "m": existing}
        with open(path, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))

    # Generate update-manifest.json
    base_raw = f"https://raw.githubusercontent.com/{args.repo}/{args.branch}/data"
    manifest = {
        "extensionVersion": args.ext_ver,
        "dataVersion": today,
        "changelog": f"poe2db.tw 自动同步更新 ({today})",
        "downloadUrl": f"https://github.com/{args.repo}/releases/latest/download/poe2-nexus-trade.zip",
        "dataBaseUrl": base_raw,
        "files": {}
    }
    for fn in ["poe2-names.json", "poe2-names-tw.json", "poe2-stat-cn.json", "poe2-tw.json", "poe2-classes.json", "poe2-pools.json", "poe2tiers.json", "poe2-site-cn.json", "poe2-uniques.json"]:
        p = os.path.join(args.out, fn)
        if os.path.exists(p):
            with open(p, "rb") as f:
                h = hashlib.sha256(f.read()).hexdigest()[:16]
            manifest["files"][fn] = {"url": f"{base_raw}/{fn}", "sha256": h}

    with open("update-manifest.json", "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print(f"Done! Wrote updated dictionaries and update-manifest.json (version {today}).")


if __name__ == "__main__":
    main()
