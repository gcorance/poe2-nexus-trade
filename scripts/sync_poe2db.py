#!/usr/bin/env python3
"""
POE2 Nexus Trade - Full Upstream Data Sync Script (v1.3.2)

Syncs all offline/hot-update dictionaries directly from upstream sources:
  1. Official POE2 Trade2 Stats APIs (International + Tencent CN):
       - https://www.pathofexile.com/api/trade2/data/stats
       - https://poe.game.qq.com/api/trade2/data/stats
     -> Updates data/poe2-stat-cn.json (stat ID <-> EN/CN templates)
  2. poe2db.tw Item Names (/us, /cn, /tw) matched by canonical href slugs:
     -> Updates data/poe2-names.json & data/poe2-names-tw.json
  3. poe2db.tw Per-Category Modifiers & Exact T1..Tn Tier Tables (/us):
     -> Matches each modifier template to official explicit.stat_* IDs
     -> Updates data/poe2tiers.json (including per-category `lt` overrides)
        and data/poe2-classes.json (valid affix pool per equipment category)
  4. Hot-Update Manifests:
     -> Updates data/manifest-data.json & update-manifest.json with SHA-256 hashes

Usage:
    python3 scripts/sync_poe2db.py --out ./data --repo gcorance/poe2-nexus-trade
    python3 scripts/sync_poe2db.py --only stats
    python3 scripts/sync_poe2db.py --only tiers --delay 0.5
"""
import argparse
import datetime
import hashlib
import json
import os
import re
import time
import urllib.error
import urllib.request
from bs4 import BeautifulSoup

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept": "application/json, text/html;q=0.9, */*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9,zh-CN;q=0.8",
}

TRADE_STATS_INTL = "https://www.pathofexile.com/api/trade2/data/stats"
TRADE_STATS_CN = "https://poe.game.qq.com/api/trade2/data/stats"

# Pages for item name slug-matching (/us, /cn, /tw)
NAME_PAGES = [
    "Claws", "Daggers", "One_Hand_Swords", "One_Hand_Axes", "One_Hand_Maces",
    "Spears", "Flails", "Two_Hand_Swords", "Two_Hand_Axes", "Two_Hand_Maces",
    "Bows", "Crossbows", "Wands", "Sceptres", "Staves", "Quarterstaves",
    "Talismans", "Helmets", "Body_Armours", "Gloves", "Boots", "Shields",
    "Bucklers", "Foci", "Quivers", "Amulets", "Rings", "Belts", "Jewels",
    "Waystones", "Tablets", "Skill_Gems", "Support_Gems", "Spirit_Gems",
    "Runes", "Soul_Cores", "Unique_item",
]

# POE2 equipment category -> poe2db.tw/us/<Page> modifier pages
CATEGORY_MOD_PAGES = {
    "weapon.claw": ["Claws"],
    "weapon.dagger": ["Daggers"],
    "weapon.onesword": ["One_Hand_Swords"],
    "weapon.oneaxe": ["One_Hand_Axes"],
    "weapon.onemace": ["One_Hand_Maces"],
    "weapon.spear": ["Spears"],
    "weapon.flail": ["Flails"],
    "weapon.twosword": ["Two_Hand_Swords"],
    "weapon.twoaxe": ["Two_Hand_Axes"],
    "weapon.twomace": ["Two_Hand_Maces"],
    "weapon.warstaff": ["Quarterstaves"],
    "weapon.staff": ["Staves"],
    "weapon.bow": ["Bows"],
    "weapon.crossbow": ["Crossbows"],
    "weapon.wand": ["Wands"],
    "weapon.sceptre": ["Sceptres"],
    "weapon.talisman": ["Talismans"],
    "armour.helmet": ["Helmets_str", "Helmets_dex", "Helmets_int", "Helmets_str_dex", "Helmets_str_int", "Helmets_dex_int"],
    "armour.chest": ["Body_Armours_str", "Body_Armours_dex", "Body_Armours_int", "Body_Armours_str_dex", "Body_Armours_str_int", "Body_Armours_dex_int"],
    "armour.gloves": ["Gloves_str", "Gloves_dex", "Gloves_int", "Gloves_str_dex", "Gloves_str_int", "Gloves_dex_int"],
    "armour.boots": ["Boots_str", "Boots_dex", "Boots_int", "Boots_str_dex", "Boots_str_int", "Boots_dex_int"],
    "armour.shield": ["Shields_str", "Shields_str_dex", "Shields_str_int"],
    "armour.buckler": ["Bucklers"],
    "armour.focus": ["Foci"],
    "armour.quiver": ["Quivers"],
    "accessory.amulet": ["Amulets"],
    "accessory.ring": ["Rings"],
    "accessory.belt": ["Belts"],
    "jewel": ["Ruby", "Emerald", "Sapphire"],
    "flask.life": ["Life_Flasks"],
    "flask.mana": ["Mana_Flasks"],
    "flask.charm": ["Charms"],
    "map.waystone": ["Waystones_low_tier", "Waystones_mid_tier", "Waystones_top_tier"],
    "map.tablet": ["Precursor_Tablet"],
}

NUM_RE = re.compile(r"[+-]?\d+(?:\.\d+)?")
RANGE_RE = re.compile(r"\(\s*([+-]?\d+(?:\.\d+)?)\s*[-–—~]\s*([+-]?\d+(?:\.\d+)?)\s*\)")


def http_get(url: str, timeout: int = 25, retries: int = 2) -> bytes:
    last_err = None
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read()
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            last_err = exc
            if attempt < retries:
                time.sleep(1.0 * (attempt + 1))
    raise last_err


def http_get_json(url: str, timeout: int = 25) -> dict:
    raw = http_get(url, timeout=timeout)
    return json.loads(raw.decode("utf-8", errors="ignore"))


def norm_template(text: str) -> str:
    """Normalize a mod text template for exact matching against official Trade2 stats."""
    s = str(text or "").strip()
    s = RANGE_RE.sub("#", s)
    s = NUM_RE.sub("#", s)
    s = re.sub(r"\+#", "#", s)
    s = re.sub(r"\s+", " ", s).strip().lower()
    return s


def loose_template(text: str) -> str:
    """Looser template stripping (Local) / punctuation differences."""
    s = norm_template(text)
    s = re.sub(r"\(local\)", "", s)
    s = re.sub(r"[^a-z0-9#% ]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def parse_number(s: str):
    v = float(s)
    return int(v) if v.is_integer() else v


def extract_tier_bounds(mod_text: str):
    """
    Extract numeric roll bounds from a poe2db modifier text line.
    Returns (min_val, max_val) where:
      - Standard single range: "(57-61)% increased ..." -> (57, 61)
      - Single fixed value: "+4 to Level of all Projectile Skills" -> (4, 4)
      - Dual range (Adds X to Y Damage): "Adds (72-81) to (110-123) Cold Damage" -> ([72, 81], [110, 123])
      - No numeric value -> (None, None)
    """
    ranges = RANGE_RE.findall(mod_text)
    if len(ranges) >= 2:
        a0, a1 = parse_number(ranges[0][0]), parse_number(ranges[0][1])
        b0, b1 = parse_number(ranges[1][0]), parse_number(ranges[1][1])
        return [a0, a1], [b0, b1]
    if len(ranges) == 1:
        return parse_number(ranges[0][0]), parse_number(ranges[0][1])
    nums = NUM_RE.findall(mod_text)
    if len(nums) >= 2 and re.search(r"\bto\b", mod_text, re.I):
        a, b = parse_number(nums[0]), parse_number(nums[1])
        return [a, a], [b, b]
    if len(nums) >= 1:
        v = parse_number(nums[0])
        return v, v
    return None, None


def tier_sort_key(item: dict):
    """Sort tiers from highest (T1) to lowest (Tn)."""
    mn, mx = item["min"], item["max"]
    if isinstance(mn, list) and isinstance(mx, list):
        val = (mn[0] + mn[1] + mx[0] + mx[1]) / 4.0
    elif mn is not None and mx is not None:
        val = (mn + mx) / 2.0
    elif mn is not None:
        val = float(mn)
    else:
        val = 0.0
    return (val, item.get("ilvl", 0))


# ==================== 1. Official Trade2 Stats API Sync ====================
def sync_trade_stats(out_dir: str) -> dict:
    """
    Fetch official Trade2 stats from International + Tencent CN APIs,
    update data/poe2-stat-cn.json, and return lookup indices for tier matching.
    """
    stat_path = os.path.join(out_dir, "poe2-stat-cn.json")
    existing_rows = {}
    if os.path.exists(stat_path):
        with open(stat_path, "r", encoding="utf-8") as f:
            for r in json.load(f).get("rows", []):
                if isinstance(r, list) and len(r) >= 3:
                    existing_rows[r[0]] = [r[0], r[1], r[2]]

    en_by_id = {}
    cn_by_id = {}

    try:
        intl_data = http_get_json(TRADE_STATS_INTL)
        for grp in intl_data.get("result", []):
            for e in grp.get("entries", []):
                if e.get("id") and e.get("text"):
                    en_by_id[e["id"]] = e["text"]
        print(f"[OK] Official EN stats API: {len(en_by_id)} entries")
    except Exception as exc:
        print(f"[WARN] Official EN stats API failed (using local cache): {exc}")

    try:
        cn_data = http_get_json(TRADE_STATS_CN)
        for grp in cn_data.get("result", []):
            for e in grp.get("entries", []):
                if e.get("id") and e.get("text"):
                    cn_by_id[e["id"]] = e["text"]
        print(f"[OK] Official CN stats API: {len(cn_by_id)} entries")
    except Exception as exc:
        print(f"[WARN] Official CN stats API failed (using local cache): {exc}")

    added, updated = 0, 0
    all_ids = set(existing_rows.keys()) | set(en_by_id.keys()) | set(cn_by_id.keys())
    for sid in all_ids:
        old = existing_rows.get(sid)
        en_txt = en_by_id.get(sid) or (old[1] if old else "")
        cn_txt = cn_by_id.get(sid) or (old[2] if old else "")
        if not en_txt and not cn_txt:
            continue
        if old is None:
            existing_rows[sid] = [sid, en_txt, cn_txt or en_txt]
            added += 1
        else:
            if (en_txt and en_txt != old[1]) or (cn_txt and cn_txt != old[2]):
                existing_rows[sid] = [sid, en_txt or old[1], cn_txt or old[2]]
                updated += 1

    if added or updated:
        today = datetime.datetime.utcnow().strftime("%Y-%m-%d")
        payload = {
            "meta": {
                "built": today,
                "sources": [TRADE_STATS_INTL, TRADE_STATS_CN],
                "count": len(existing_rows),
            },
            "rows": [existing_rows[k] for k in sorted(existing_rows.keys())],
        }
        with open(stat_path, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
        print(f"[OK] Updated poe2-stat-cn.json: total={len(existing_rows)}, +{added} new, ~{updated} updated")
    else:
        print(f"[INFO] poe2-stat-cn.json unchanged ({len(existing_rows)} rows)")

    # Build explicit-first EN template -> statId lookup maps for poe2db tier matching
    exact_map = {}
    loose_map = {}
    # Sort so explicit.* takes priority over crafted/enchant/implicit
    sorted_ids = sorted(
        existing_rows.keys(),
        key=lambda x: (0 if x.startswith("explicit.") else 1, x),
    )
    for sid in sorted_ids:
        en_txt = existing_rows[sid][1]
        if not en_txt:
            continue
        k1 = norm_template(en_txt)
        k2 = loose_template(en_txt)
        if k1 and k1 not in exact_map:
            exact_map[k1] = sid
        if k2 and k2 not in loose_map:
            loose_map[k2] = sid

    return {"exact": exact_map, "loose": loose_map, "rows": existing_rows}


# ==================== 2. poe2db.tw Item Names Sync ====================
def fetch_slug_map(lang_prefix: str, page: str) -> dict:
    url = f"https://poe2db.tw/{lang_prefix}/{page}"
    html = http_get(url, timeout=20).decode("utf-8", errors="ignore")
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


def sync_item_names(out_dir: str, delay: float):
    cn_map, tw_map = {}, {}
    for page in NAME_PAGES:
        try:
            us = fetch_slug_map("us", page)
            cn = fetch_slug_map("cn", page)
            tw = fetch_slug_map("tw", page)
            for slug, en_name in us.items():
                if slug in cn:
                    cn_map[en_name] = cn[slug]
                if slug in tw:
                    tw_map[en_name] = tw[slug]
            print(f"[OK] Names {page}: us={len(us)}, cn={len(cn)}, tw={len(tw)}")
            time.sleep(delay)
        except Exception as exc:
            print(f"[WARN] Names {page} skipped: {exc}")

    today = datetime.datetime.utcnow().strftime("%Y.%m.%d.%H")
    for fname, mapping in [("poe2-names.json", cn_map), ("poe2-names-tw.json", tw_map)]:
        path = os.path.join(out_dir, fname)
        existing = {}
        if os.path.exists(path):
            with open(path, "r", encoding="utf-8") as f:
                existing = json.load(f).get("m", {})
        existing.update(mapping)
        payload = {"meta": {"built": today, "source": "https://poe2db.tw/", "count": len(existing)}, "m": existing}
        with open(path, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
    print(f"[OK] Synced poe2-names.json & poe2-names-tw.json (+{len(cn_map)} CN / +{len(tw_map)} TW)")


# ==================== 3. poe2db.tw Per-Category Modifiers & Tiers Sync ====================
def parse_poe2db_mod_page(html: str) -> list:
    """
    Parse modifier tiers from a poe2db.tw/us/<Page> HTML document.
    Supports both poe2db's embedded ModifiersCalc JSON (`new Modifiers({...})` / `baseitem`)
    and rendered HTML modal/table fallback.
    Returns list of dicts: {text, ilvl, side ('p'|'s'|''), min, max}
    """
    entries = []

    # Strategy A: Extract embedded JSON arrays used by poe2db ModifiersCalc (`"normal":[{...}]` or `ModGenerationTypeID`)
    for m in re.finditer(r"new\s+Modifiers\s*\(\s*(\{.+?\})\s*\)\s*;", html, re.S):
        try:
            blob = json.loads(m.group(1))
            for bucket in ("normal", "base", "prefix", "suffix", "mods"):
                arr = blob.get(bucket)
                if not isinstance(arr, list):
                    continue
                for row in arr:
                    if not isinstance(row, dict):
                        continue
                    raw_txt = BeautifulSoup(str(row.get("str") or row.get("text") or ""), "html.parser").get_text(" ", strip=True)
                    if not raw_txt:
                        continue
                    ilvl = int(row.get("Level") or row.get("ilvl") or 0)
                    gen = str(row.get("ModGenerationTypeID") or row.get("side") or "").lower()
                    side = "p" if gen in ("1", "prefix", "p") else ("s" if gen in ("2", "suffix", "s") else "")
                    mn, mx = extract_tier_bounds(raw_txt)
                    entries.append({"text": raw_txt, "ilvl": ilvl, "side": side, "min": mn, "max": mx})
        except Exception:
            pass

    if entries:
        return entries

    # Strategy B: Parse HTML modifier tables (Prefix / Suffix panels & tier modals)
    soup = BeautifulSoup(html, "html.parser")
    for panel in soup.select(".card, .modal, .tab-pane, table"):
        hdr = panel.find(["h5", "h4", ".card-header"])
        hdr_txt = hdr.get_text(" ", strip=True).lower() if hdr else ""
        panel_side = "p" if "prefix" in hdr_txt else ("s" if "suffix" in hdr_txt else "")
        for tr in panel.select("tbody tr"):
            tds = [td.get_text(" ", strip=True) for td in tr.find_all("td")]
            if len(tds) < 2:
                continue
            # Typical poe2db tier table columns: [Name, iLvl, Stat Text, Weight] or [Stat Text, iLvl]
            ilvl = 0
            mod_text = ""
            for cell in tds:
                if re.fullmatch(r"\d{1,3}", cell) and 1 <= int(cell) <= 100 and ilvl == 0:
                    ilvl = int(cell)
                elif len(cell) > len(mod_text) and re.search(r"[A-Za-z]{3,}", cell):
                    mod_text = cell
            if not mod_text or ilvl == 0:
                continue
            mn, mx = extract_tier_bounds(mod_text)
            if mn is None and mx is None:
                continue
            entries.append({"text": mod_text, "ilvl": ilvl, "side": panel_side, "min": mn, "max": mx})

    return entries


def sync_poe2db_tiers(out_dir: str, stat_index: dict, delay: float):
    tiers_path = os.path.join(out_dir, "poe2tiers.json")
    classes_path = os.path.join(out_dir, "poe2-classes.json")

    tiers_data = {"built": "", "patch": "", "ids": {}}
    if os.path.exists(tiers_path):
        with open(tiers_path, "r", encoding="utf-8") as f:
            tiers_data = json.load(f)
    tier_ids = tiers_data.setdefault("ids", {})

    classes_data = {"meta": {}, "classes": {}}
    if os.path.exists(classes_path):
        with open(classes_path, "r", encoding="utf-8") as f:
            classes_data = json.load(f)
    cls_map = classes_data.setdefault("classes", {})

    exact_map = stat_index["exact"]
    loose_map = stat_index["loose"]
    updated_stats = 0

    for cat_id, pages in CATEGORY_MOD_PAGES.items():
        cat_buckets = {}  # stat_id -> list of {ilvl, min, max, side}
        for page in pages:
            url = f"https://poe2db.tw/us/{page}"
            try:
                html = http_get(url, timeout=25).decode("utf-8", errors="ignore")
                parsed = parse_poe2db_mod_page(html)
                for item in parsed:
                    sid = exact_map.get(norm_template(item["text"])) or loose_map.get(loose_template(item["text"]))
                    if not sid:
                        continue
                    cat_buckets.setdefault(sid, []).append(item)
                time.sleep(delay)
            except Exception as exc:
                print(f"[WARN] Tiers {cat_id}/{page} skipped: {exc}")

        if not cat_buckets:
            continue

        # Merge valid stat bare IDs into poe2-classes.json
        cls_rec = cls_map.setdefault(cat_id, {"all": []})
        existing_bare = set(cls_rec.get("all", []))

        for sid, raw_list in cat_buckets.items():
            bare = sid.split(".", 1)[1] if "." in sid else sid
            existing_bare.add(bare)

            # Deduplicate by (ilvl, min, max) and sort descending to assign T1..Tn
            dedup = {}
            side = ""
            for r in raw_list:
                if r["side"] and not side:
                    side = r["side"]
                key = (r["ilvl"], json.dumps(r["min"]), json.dumps(r["max"]))
                if key not in dedup:
                    dedup[key] = r
            ordered = sorted(dedup.values(), key=tier_sort_key, reverse=True)
            rows = [[idx + 1, r["ilvl"], r["min"], r["max"]] for idx, r in enumerate(ordered)]
            if not rows:
                continue

            rec = tier_ids.setdefault(sid, {})
            if side and not rec.get("sd"):
                rec["sd"] = side
            lt = rec.setdefault("lt", {})
            lt[cat_id] = rows
            # Update default `t` if missing or previously had nulls
            old_t = rec.get("t") or []
            if not old_t or any(x[2] is None or x[3] is None for x in old_t if isinstance(x, list) and len(x) >= 4):
                rec["t"] = rows
            updated_stats += 1

        cls_rec["all"] = sorted(existing_bare)
        print(f"[OK] Tiers {cat_id}: matched {len(cat_buckets)} stats")

    today = datetime.datetime.utcnow().strftime("%Y-%m-%d")
    tiers_data["built"] = today
    with open(tiers_path, "w", encoding="utf-8") as f:
        json.dump(tiers_data, f, ensure_ascii=False, separators=(",", ":"))
    with open(classes_path, "w", encoding="utf-8") as f:
        json.dump(classes_data, f, ensure_ascii=False, separators=(",", ":"))
    print(f"[OK] Saved poe2tiers.json ({len(tier_ids)} stats, {updated_stats} category updates) & poe2-classes.json")


def merge_offline_poe2_json(out_dir: str, poe2_json_path: str):
    """Optional helper: merge a local poe2.json dump's per-category `lt` tiers into data/poe2tiers.json."""
    with open(poe2_json_path, "r", encoding="utf-8") as f:
        poe2 = json.load(f)
    tiers_path = os.path.join(out_dir, "poe2tiers.json")
    cur = {"built": "", "patch": "", "ids": {}}
    if os.path.exists(tiers_path):
        with open(tiers_path, "r", encoding="utf-8") as f:
            cur = json.load(f)
    ids = cur.setdefault("ids", {})
    merged = 0
    for g in poe2.get("groups", []):
        for item in g.get("items", []):
            if not isinstance(item, dict) or not item.get("id"):
                continue
            sid, t, lt, sd = item["id"], item.get("t"), item.get("lt"), item.get("sd")
            if not t and not lt:
                continue
            rec = ids.setdefault(sid, {})
            old_t = rec.get("t") or []
            if t and (not old_t or any(r[2] is None or r[3] is None for r in old_t if isinstance(r, list) and len(r) >= 4)):
                rec["t"] = t
            if sd and not rec.get("sd"):
                rec["sd"] = sd
            if lt:
                rec["lt"] = lt
            merged += 1
    cur["built"] = datetime.datetime.utcnow().strftime("%Y-%m-%d")
    with open(tiers_path, "w", encoding="utf-8") as f:
        json.dump(cur, f, ensure_ascii=False, separators=(",", ":"))
    print(f"[OK] Merged {merged} stats from {poe2_json_path} into poe2tiers.json (total {len(ids)})")


def write_manifests(out_dir: str, repo: str, branch: str, ext_ver: str):
    today = datetime.datetime.utcnow().strftime("%Y.%m.%d.%H")
    # Update data/manifest-data.json
    md_path = os.path.join(out_dir, "manifest-data.json")
    with open(md_path, "w", encoding="utf-8") as f:
        json.dump({"dataVersion": today, "built": today}, f, ensure_ascii=False, indent=2)

    base_raw = f"https://raw.githubusercontent.com/{repo}/{branch}/data"
    manifest = {
        "extensionVersion": ext_ver,
        "dataVersion": today,
        "changelog": f"上游自动同步更新 (poe2db.tw + 官方市集 stats, {today})",
        "downloadUrl": f"https://github.com/{repo}/releases/latest/download/poe2-nexus-trade.zip",
        "dataBaseUrl": base_raw,
        "files": {},
    }
    sync_files = [
        "poe2-names.json",
        "poe2-names-tw.json",
        "poe2-stat-cn.json",
        "poe2-tw.json",
        "poe2-classes.json",
        "poe2-base-bank.json",
        "poe2-pools.json",
        "poe2tiers.json",
        "poe2-site-cn.json",
        "poe2-uniques.json",
    ]
    for fn in sync_files:
        p = os.path.join(out_dir, fn)
        if os.path.exists(p):
            with open(p, "rb") as f:
                h = hashlib.sha256(f.read()).hexdigest()[:16]
            manifest["files"][fn] = {"url": f"{base_raw}/{fn}", "sha256": h}

    with open("update-manifest.json", "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print(f"[OK] Wrote data/manifest-data.json & update-manifest.json (ext=v{ext_ver}, data={today})")


def detect_ext_version() -> str:
    if os.path.exists("manifest.json"):
        try:
            with open("manifest.json", "r", encoding="utf-8") as f:
                return json.load(f).get("version", "1.3.2")
        except Exception:
            pass
    return "1.3.2"


def main():
    ap = argparse.ArgumentParser(description="POE2 Nexus Trade upstream data sync (poe2db.tw + official Trade2 APIs)")
    ap.add_argument("--out", default="data", help="Output directory for JSON files")
    ap.add_argument("--repo", default="gcorance/poe2-nexus-trade", help="GitHub owner/repo")
    ap.add_argument("--branch", default="main", help="GitHub branch")
    ap.add_argument("--ext-ver", default="", help="Extension version (defaults to manifest.json version)")
    ap.add_argument("--only", choices=["all", "stats", "names", "tiers"], default="all", help="Which dataset(s) to sync")
    ap.add_argument("--delay", type=float, default=0.35, help="Delay in seconds between poe2db requests")
    ap.add_argument("--merge-poe2-json", default="", help="Optional local poe2.json file to merge per-category tiers from")
    args = ap.parse_args()

    os.makedirs(args.out, exist_ok=True)
    ext_ver = args.ext_ver or detect_ext_version()

    if args.merge_poe2_json:
        merge_offline_poe2_json(args.out, args.merge_poe2_json)

    stat_index = None
    if args.only in ("all", "stats", "tiers"):
        stat_index = sync_trade_stats(args.out)

    if args.only in ("all", "names"):
        sync_item_names(args.out, args.delay)

    if args.only in ("all", "tiers"):
        sync_poe2db_tiers(args.out, stat_index, args.delay)

    write_manifests(args.out, args.repo, args.branch, ext_ver)


if __name__ == "__main__":
    main()
