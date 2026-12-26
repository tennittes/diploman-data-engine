#!/usr/bin/env python3
"""
Diploman Times - Central 3-Vertical Blogger Publisher
File: publish_diploman_times.py
"""

import argparse
import base64
import datetime
import glob
import io
import json
import os
import re
import subprocess
import textwrap
import time
import urllib.error
import urllib.request

from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build

try:
    from PIL import Image, ImageDraw, ImageFont
    PIL_AVAILABLE = True
except ImportError:
    PIL_AVAILABLE = False

DIPLOMAN_TIMES_URL = "https://www.diplomantimes.com"

VERTICAL_HOMEPAGE_URLS = {
    "governancescore": "https://governancescore.diplomantimes.com/",
    "policingintel": "https://policingintel.diplomantimes.com/",
    "footballtally": "https://footballtally.diplomantimes.com/",
}
SUBDOMAIN_HOMEPAGE_URLS = {
    "governancescore": "https://governancescore.diplomantimes.com/",
    "policingintel": "https://policingintel.diplomantimes.com/",
    "footballtally": "https://footballtally.diplomantimes.com/",
}

# Strict publication priority order:
# Subdomains:  1. Football Tally (06:00 WAT / 05:00 UTC)
#              2. Policing Intel (07:00 WAT / 06:00 UTC)
#              3. Governance Score (08:00 WAT / 07:00 UTC)
# Main Domain: 1. Football Tally (09:00 WAT / 08:00 UTC)
#              2. Policing Intel (10:00 WAT / 09:00 UTC)
#              3. Governance Score (11:00 WAT / 10:00 UTC)
VERTICAL_PUBLISH_ORDER = {
    "footballtally": 1,
    "policingintel": 2,
    "governancescore": 3,
}

VERTICAL_CONFIG = {
    "footballtally": {
        "label": "Football Tally",
        "default_alt": "Diploman Times Football Tally Standings",
        "aria_label": "Diploman Times Football Tally Analytics",
        "social_cta": "Read the full multi-league telemetry brief:",
        "subdomain_window_wat": "06:00-06:59 WAT",
        "subdomain_window_utc": "05:00-05:59 UTC",
        "subdomain_after_utc": "05:00:00",
        "main_window_wat": "09:00-09:59 WAT",
        "main_window_utc": "08:00-08:59 UTC",
        "main_after_utc": "08:00:00",
    },
    "policingintel": {
        "label": "Policing Intel",
        "default_alt": "Diploman Times Policing Intel Telemetry",
        "aria_label": "Diploman Times Policing Intelligence",
        "social_cta": "Read the full 37-jurisdiction brief:",
        "subdomain_window_wat": "07:00-07:59 WAT",
        "subdomain_window_utc": "06:00-06:59 UTC",
        "subdomain_after_utc": "06:00:00",
        "main_window_wat": "10:00-10:59 WAT",
        "main_window_utc": "09:00-09:59 UTC",
        "main_after_utc": "09:00:00",
    },
    "governancescore": {
        "label": "Governance Score",
        "default_alt": "Diploman Times Governance Score Telemetry",
        "aria_label": "Diploman Times Governance Policy Intelligence",
        "social_cta": "Read the full 37-jurisdiction brief:",
        "subdomain_window_wat": "08:00-08:59 WAT",
        "subdomain_window_utc": "07:00-07:59 UTC",
        "subdomain_after_utc": "07:00:00",
        "main_window_wat": "11:00-11:59 WAT",
        "main_window_utc": "10:00-10:59 UTC",
        "main_after_utc": "10:00:00",
    },
}

LEAGUE_THEME_PALETTE = {
    "PL": {"name": "Premier League", "accent": "#38bdf8", "badge_bg": "#0c4a6e"},
    "PD": {"name": "La Liga", "accent": "#fb923c", "badge_bg": "#7c2d12"},
    "SA": {"name": "Serie A", "accent": "#34d399", "badge_bg": "#064e3b"},
    "BL1": {"name": "Bundesliga", "accent": "#f87171", "badge_bg": "#7f1d1d"},
    "FL1": {"name": "Ligue 1", "accent": "#a78bfa", "badge_bg": "#4c1d95"},
    "DED": {"name": "Eredivisie", "accent": "#f97316", "badge_bg": "#7c2d12"},
    "PPL": {"name": "Primeira Liga", "accent": "#10b981", "badge_bg": "#065f46"},
    "BSA": {"name": "Brasileirão Série A", "accent": "#facc15", "badge_bg": "#713f12"},
    "8-LEAGUE": {"name": "8-League Telemetry", "accent": "#38bdf8", "badge_bg": "#0c4a6e"},
}

ALLOWED_VERTICALS = set(VERTICAL_CONFIG.keys())

GOVERNOR_ALIASES = {
    "otti": "Abia",
    "fintiri": "Adamawa",
    "umo eno": "Akwa Ibom",
    "eno": "Akwa Ibom",
    "soludo": "Anambra",
    "bala mohammed": "Bauchi",
    "mohammed": "Bauchi",
    "diri": "Bayelsa",
    "alia": "Benue",
    "zulum": "Borno",
    "otu": "Cross River",
    "oborevwori": "Delta",
    "nwifuru": "Ebonyi",
    "okpebholo": "Edo",
    "oyebanji": "Ekiti",
    "mbah": "Enugu",
    "wike": "FCT",
    "yahaya": "Gombe",
    "uzodimma": "Imo",
    "namadi": "Jigawa",
    "uba sani": "Kaduna",
    "abba kabir yusuf": "Kano",
    "yusuf": "Kano",
    "radda": "Katsina",
    "nasir idris": "Kebbi",
    "idris": "Kebbi",
    "ododo": "Kogi",
    "abdulrazaq": "Kwara",
    "sanwo-olu": "Lagos",
    "sule": "Nasarawa",
    "bago": "Niger",
    "abiodun": "Ogun",
    "aiyedatiwa": "Ondo",
    "adeleke": "Osun",
    "makinde": "Oyo",
    "mutfwang": "Plateau",
    "fubara": "Rivers",
    "ahmad aliyu": "Sokoto",
    "aliyu": "Sokoto",
    "kefas": "Taraba",
    "buni": "Yobe",
    "lawal": "Zamfara",
}


def _env(name):
    return os.environ.get(name)


def is_allowed_vertical(item):
    if not isinstance(item, dict):
        return False
    return str(item.get("vertical", "")).strip().lower() in ALLOWED_VERTICALS


def get_google_credentials():
    creds = Credentials(
        token=None,
        refresh_token=_env("BLOGGER_REFRESH_TOKEN"),
        token_uri="https://oauth2.googleapis.com/token",
        client_id=_env("BLOGGER_CLIENT_ID"),
        client_secret=_env("BLOGGER_CLIENT_SECRET"),
        scopes=["https://www.googleapis.com/auth/blogger"],
    )
    return creds


def get_blogger_service():
    return build("blogger", "v3", credentials=get_google_credentials())


def upload_png_to_github_cdn(png_bytes, filename_slug="diploman-chart.png"):
    """
    Uploads a generated PNG chart to the dedicated public GitHub media repo via the
    GitHub Contents REST API and returns a permanent https://cdn.jsdelivr.net/gh/...
    URL so Blogger thumbnails and Telegram previews render the exact chart.
    """
    gh_token = str(_env("MEDIA_GITHUB_TOKEN") or _env("GITHUB_TOKEN") or "").strip()
    media_repo = str(_env("MEDIA_GITHUB_REPO") or "").strip()
    if not gh_token or not media_repo or "/" not in media_repo:
        print("[chart-cdn] MEDIA_GITHUB_TOKEN or MEDIA_GITHUB_REPO not set; cannot upload hosted chart.")
        return None

    date_prefix = datetime.datetime.now(datetime.timezone.utc).strftime("%Y/%m")
    repo_path = f"charts/{date_prefix}/{filename_slug}"
    api_url = f"https://api.github.com/repos/{media_repo}/contents/{repo_path}"
    b64_content = base64.b64encode(png_bytes).decode("ascii")

    headers = {
        "Authorization": f"Bearer {gh_token}",
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "DiplomanTimes-Publisher/1.0",
    }

    existing_sha = None
    try:
        get_req = urllib.request.Request(api_url, headers=headers, method="GET")
        with urllib.request.urlopen(get_req, timeout=10) as resp:
            existing_data = json.loads(resp.read().decode("utf-8"))
            existing_sha = existing_data.get("sha")
    except urllib.error.HTTPError as e:
        if e.code != 404:
            print(f"[chart-cdn] Lookup warning for {repo_path}: HTTP {e.code}")
    except Exception as e:
        print(f"[chart-cdn] Lookup warning for {repo_path}: {e}")

    payload_dict = {
        "message": f"chore(media): upload chart {filename_slug}",
        "content": b64_content,
        "branch": "main",
    }
    if existing_sha:
        payload_dict["sha"] = existing_sha

    try:
        put_req = urllib.request.Request(
            api_url,
            data=json.dumps(payload_dict).encode("utf-8"),
            headers=headers,
            method="PUT",
        )
        with urllib.request.urlopen(put_req, timeout=20) as resp:
            if resp.status in (200, 201):
                cdn_url = f"https://cdn.jsdelivr.net/gh/{media_repo}@main/{repo_path}"
                print(f"[chart-cdn] Hosted chart image -> {cdn_url}")
                return cdn_url
            print(f"[chart-cdn] Unexpected HTTP status {resp.status} uploading {repo_path}")
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8", errors="replace")
        print(f"[chart-cdn] Warning: GitHub media upload HTTP {e.code}: {err_body}")
    except Exception as e:
        print(f"[chart-cdn] Warning: GitHub media upload failed ({e}).")
    return None


def _load_font(size, bold=False):
    if not PIL_AVAILABLE:
        return None
    font_candidates = (
        [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
            "arialbd.ttf",
        ]
        if bold
        else [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
            "arial.ttf",
        ]
    )
    for path in font_candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size=size)
            except Exception:
                continue
    return ImageFont.load_default()


def _compact_chart_label(text, max_len=22):
    clean = re.sub(
        r"campeonato brasileiro s[ée]rie a",
        "Brasileirão",
        str(text or ""),
        flags=re.IGNORECASE,
    )
    clean = re.sub(
        r"campeonato brasileiro",
        "Brasileirão",
        clean,
        flags=re.IGNORECASE,
    ).strip()
    if len(clean) <= max_len:
        return clean
    return clean[: max_len - 1].rstrip() + "…"


def _extract_chart_rows_from_item(item):
    img_meta = item.get("featured_image") if isinstance(item.get("featured_image"), dict) else {}
    chart_mode = str(img_meta.get("chart_mode") or "").strip().lower()
    angle_id = str(item.get("angle_id") or img_meta.get("angle_id") or "").strip()
    angle_family = str(item.get("angle_family") or "").strip().lower()
    league_code = str(item.get("league_code") or img_meta.get("league_code") or "").strip().upper()

    is_cross_league = (
        chart_mode == "cross_league"
        or league_code == "8-LEAGUE"
        or angle_id in ("11", "28")
        or "cross_league" in angle_family
    )

    structured_bars = img_meta.get("chart_bars")
    if isinstance(structured_bars, list) and structured_bars:
        parsed_bars = []
        for bar in structured_bars:
            if not isinstance(bar, dict):
                continue
            raw_lbl = str(bar.get("label") or bar.get("club") or "").strip()
            dft_val = bar.get("dft_pts")
            std_val = bar.get("std_pts")
            if raw_lbl and dft_val is not None and std_val is not None:
                parsed_bars.append(
                    (_compact_chart_label(raw_lbl), float(std_val), float(dft_val))
                )
            if len(parsed_bars) >= 8:
                break
        if parsed_bars:
            return parsed_bars

    rows = []
    table_html = str(item.get("table_html") or "")
    known_leagues = {
        "premier league", "la liga", "serie a", "bundesliga", "ligue 1",
        "eredivisie", "primeira liga", "brasileirão", "brasileirao",
        "campeonato brasileiro serie a", "campeonato brasileiro série a",
        "pl", "pd", "sa", "bl1", "fl1", "ded", "ppl", "bsa",
    }

    if table_html:
        tables = re.findall(r"<table[^>]*>(.*?)</table>", table_html, flags=re.IGNORECASE | re.DOTALL)
        for tbl in tables:
            header_cells = re.findall(r"<th[^>]*>(.*?)</th>", tbl, flags=re.IGNORECASE | re.DOTALL)
            clean_headers = [
                re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", h)).strip().lower()
                for h in header_cells
            ]
            is_overview_tbl = any("competition" in h for h in clean_headers) and any(
                "dft leader" in h for h in clean_headers
            )
            is_club_tbl = any(h in ("club", "team") for h in clean_headers) and any(
                "dft" in h for h in clean_headers
            )

            if not is_cross_league and is_overview_tbl:
                continue
            if is_cross_league and not is_overview_tbl and len(tables) > 1:
                continue

            std_col_idx = next((i for i, h in enumerate(clean_headers) if "std" in h or "standard" in h), None)
            dft_col_idx = next((i for i, h in enumerate(clean_headers) if "dft" in h or "index" in h), None)
            club_col_idx = next((i for i, h in enumerate(clean_headers) if h in ("club", "team")), None)

            tr_blocks = re.findall(r"<tr[^>]*>(.*?)</tr>", tbl, flags=re.IGNORECASE | re.DOTALL)
            seen_clubs = set()
            for tr in tr_blocks:
                cells = re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", tr, flags=re.IGNORECASE | re.DOTALL)
                if len(cells) < 3:
                    continue
                clean_cells = [re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", c)).strip() for c in cells]
                if any(h in clean_cells[0].lower() for h in ("rank", "pos", "club", "team", "code", "tier", "#")):
                    if not re.fullmatch(r"#?\d+", clean_cells[0]):
                        continue

                if is_overview_tbl and is_cross_league:
                    lg_code = re.sub(r"[^A-Z0-9]", "", clean_cells[0].upper())
                    dft_cell = clean_cells[dft_col_idx] if dft_col_idx is not None and dft_col_idx < len(clean_cells) else clean_cells[2]
                    std_cell = clean_cells[std_col_idx] if std_col_idx is not None and std_col_idx < len(clean_cells) else clean_cells[3]
                    dft_m = re.match(r"^(.+?)\s*\((\d+(?:\.\d+)?)\s*pts?\)", dft_cell, flags=re.IGNORECASE)
                    std_m = re.search(r"\((\d+(?:\.\d+)?)\s*pts?\)", std_cell, flags=re.IGNORECASE)
                    if dft_m:
                        c_name = dft_m.group(1).strip()
                        dft_val = float(dft_m.group(2))
                        std_val = float(std_m.group(1)) if std_m else dft_val
                        lbl = f"{c_name} ({int(round(dft_val))} pts)" if lg_code else c_name
                        rows.append((_compact_chart_label(lbl), std_val, dft_val))
                    if len(rows) >= 8:
                        break
                    continue

                club_name = ""
                if is_club_tbl and club_col_idx is not None and club_col_idx < len(clean_cells):
                    club_name = re.sub(r"\s*\([A-Z]{0,4}\)\s*$", "", clean_cells[club_col_idx]).strip()
                else:
                    for idx, val in enumerate(clean_cells):
                        if idx == 0 and re.fullmatch(r"#?\d+\.?", val):
                            continue
                        cleaned_text = re.sub(r"\s*\([A-Z]{0,4}\)\s*$", "", re.sub(r"^\d+\.\s*", "", val)).strip()
                        if (
                            re.search(r"[A-Za-z]{2,}", cleaned_text)
                            and cleaned_text.lower() not in known_leagues
                            and not cleaned_text.lower().startswith(("dft ", "std "))
                        ):
                            club_name = cleaned_text
                            break

                std_pts, dft_pts = None, None
                if std_col_idx is not None and dft_col_idx is not None and max(std_col_idx, dft_col_idx) < len(clean_cells):
                    sm = re.search(r"(-?\d+(?:\.\d+)?)", clean_cells[std_col_idx])
                    dm = re.search(r"(-?\d+(?:\.\d+)?)", clean_cells[dft_col_idx])
                    if sm and dm:
                        std_pts, dft_pts = float(sm.group(1)), float(dm.group(1))

                if club_name and std_pts is not None and dft_pts is not None and club_name.lower() not in seen_clubs:
                    seen_clubs.add(club_name.lower())
                    rows.append((_compact_chart_label(f"{club_name} ({int(round(dft_pts))} pts)"), std_pts, dft_pts))
                if len(rows) >= 8:
                    break

            if rows:
                break

    story_paras = item.get("story_body") if isinstance(item.get("story_body"), list) else []
    full_story = "\n".join(str(p) for p in story_paras if p)

    if not rows and is_cross_league:
        cross_matches = re.finditer(
            r"\b([A-Z]{2,3}\d?):\s*([^(,]+?)\s*\((\d+(?:\.\d+)?)\s*DFT\s*/\s*([^)]*?)\b(\d+(?:\.\d+)?)\s*STD\)",
            full_story,
        )
        for m in cross_matches:
            lg_code = m.group(1).strip()
            dft_club = m.group(2).strip()
            dft_val = float(m.group(3))
            std_val = float(m.group(5))
            label = f"{dft_club} [{lg_code}]"
            rows.append((_compact_chart_label(label), std_val, dft_val))
            if len(rows) >= 8:
                break

    if not rows and full_story:
        seen = set()
        podium_matches = re.finditer(
            r"\b\d+\.\s*([A-Za-zÀ-ÖØ-öø-ÿ0-9\s\.\-&']+?)\s*\(([^)]*\b\d+\s*(?:DFT|STD)[^)]*)\)",
            full_story,
        )
        for m in podium_matches:
            c_name = m.group(1).strip(" -–—:,.")
            metrics = m.group(2)
            dft_m = re.search(r"(\d+(?:\.\d+)?)\s*DFT", metrics, flags=re.IGNORECASE)
            std_m = re.search(r"(\d+(?:\.\d+)?)\s*STD", metrics, flags=re.IGNORECASE)
            if c_name and c_name.lower() not in seen and dft_m and std_m:
                dft_v, std_v = float(dft_m.group(1)), float(std_m.group(1))
                rows.append((_compact_chart_label(f"{c_name} ({int(round(dft_v))} pts)"), std_v, dft_v))
                seen.add(c_name.lower())
            if len(rows) >= 8:
                break

        if 0 < len(rows) < 8:
            extra_matches = re.finditer(
                r"\b([A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ0-9\s\.\-&']{1,24}?)\s*\(([^)]*(?:\b\d+\s*STD\s*vs\.?\s*\d+\s*DFT|\b\d+\s*DFT,\s*\d+\s*STD)[^)]*)\)",
                full_story,
            )
            for m in extra_matches:
                c_name = m.group(1).strip(" -–—:,.")
                c_name = re.sub(
                    r"^(?:belong to|sit|led by|at|with|and|while|whereas)\s+",
                    "",
                    c_name,
                    flags=re.IGNORECASE,
                ).strip()
                metrics = m.group(2)
                std_m = re.search(r"(\d+(?:\.\d+)?)\s*STD", metrics, flags=re.IGNORECASE)
                dft_m = re.search(r"(\d+(?:\.\d+)?)\s*DFT", metrics, flags=re.IGNORECASE)
                if (
                    c_name
                    and len(c_name) >= 2
                    and c_name.lower() not in seen
                    and c_name.lower() not in known_leagues
                    and dft_m
                    and std_m
                ):
                    dft_v, std_v = float(dft_m.group(1)), float(std_m.group(1))
                    rows.append((_compact_chart_label(f"{c_name} ({int(round(dft_v))} pts)"), std_v, dft_v))
                    seen.add(c_name.lower())
                if len(rows) >= 8:
                    break

    if not rows:
        club = str(item.get("club") or "Spotlight Club").strip()
        combined = f"{item.get('lead_narrative', '')} {full_story}"
        club_specific = re.search(
            rf"{re.escape(club)}[^(]{{0,25}}\(([^)]*\b\d+\s*(?:DFT|STD)[^)]*)\)",
            combined,
            flags=re.IGNORECASE,
        )
        if club_specific:
            metrics = club_specific.group(1)
            dft_m = re.search(r"(\d+(?:\.\d+)?)\s*DFT", metrics, flags=re.IGNORECASE)
            std_m = re.search(r"(\d+(?:\.\d+)?)\s*STD", metrics, flags=re.IGNORECASE)
            dft_val = float(dft_m.group(1)) if dft_m else 20.0
            std_val = float(std_m.group(1)) if std_m else dft_val
        else:
            dft_m = re.search(r"\b(\d+)\s*DFT\b", combined, flags=re.IGNORECASE)
            std_m = re.search(r"\b(\d+)\s*STD\b", combined, flags=re.IGNORECASE)
            dft_val = float(dft_m.group(1)) if dft_m else 20.0
            std_val = float(std_m.group(1)) if std_m else dft_val
        rows.append((_compact_chart_label(f"{club} ({int(round(dft_val))} pts)"), std_val, dft_val))

    return rows[:8]


def generate_football_tally_chart_png(item, run_date=None, is_subdomain=False):
    if not PIL_AVAILABLE:
        return None

    img_meta = item.get("featured_image") if isinstance(item.get("featured_image"), dict) else {}
    league_code = str(item.get("league_code") or img_meta.get("league_code") or "PL").strip().upper()
    palette = LEAGUE_THEME_PALETTE.get(
        league_code, {"name": "Football Tally Telemetry", "accent": "#38bdf8", "badge_bg": "#0c4a6e"}
    )
    league_name = str(item.get("league_name") or palette["name"]).strip()
    spotlight_club = str(item.get("club") or img_meta.get("club") or "").strip()
    human_date = format_human_date(run_date or item.get("run_date_utc") or "")
    channel_tag = "DIPLOMAN FOOTBALL TALLY" if is_subdomain else "DIPLOMAN TIMES • FOOTBALL TALLY"

    raw_title = replace_iso_dates_in_text(
        str(item.get("title") or f"{league_name}: {spotlight_club} Telemetry"), run_date
    )

    rows = _extract_chart_rows_from_item(item)
    row_count = max(1, len(rows))

    base_height = 630
    extra_height = max(0, (row_count - 6) * 28)   # 8 rows -> 686px instead of 718px
    width, height = 1200, base_height + extra_height
    
    img = Image.new("RGB", (width, height), "#07101f")
    draw = ImageDraw.Draw(img)

    for gx in range(0, width, 60):
        draw.line([(gx, 0), (gx, height)], fill="#0d1b33", width=1)
    for gy in range(0, height, 60):
        draw.line([(0, gy), (width, gy)], fill="#0d1b33", width=1)
    draw.rectangle([(0, 0), (width, 8)], fill=palette["accent"])

    font_tag = _load_font(15, bold=True)
    font_meta = _load_font(16, bold=True)
    font_title = _load_font(30, bold=True)
    font_sub = _load_font(16, bold=False)
    font_row = _load_font(18, bold=True)
    font_val = _load_font(16, bold=True)

    tag_bbox = draw.textbbox((0, 0), channel_tag, font=font_tag)
    tag_w = tag_bbox[2] - tag_bbox[0]
    badge_right = int(56 + tag_w + 32)
    draw.rounded_rectangle([(56, 36), (badge_right, 72)], radius=6, fill=palette["badge_bg"], outline=palette["accent"], width=2)
    draw.text((72, 45), channel_tag, fill="#f8fafc", font=font_tag)
    meta_text = f"{league_name.upper()} [{league_code}]  •  {human_date.upper()}"
    draw.text((1144, 45), meta_text, fill="#94a3b8", font=font_meta, anchor="ra")

    wrapped = textwrap.wrap(raw_title, width=62)[:2]
    y_cursor = 94
    for line in wrapped:
        draw.text((56, y_cursor), line, fill="#ffffff", font=font_title)
        y_cursor += 38

    panel_top = y_cursor + 16
    panel_bottom = height - 42
    draw.rounded_rectangle(
        [(56, panel_top), (1144, panel_bottom)],
        radius=14,
        fill="#0b172c",
        outline="#1e293b",
        width=2,
    )

    legend_y = panel_top + 18
    draw.text((82, legend_y), "DFT INDEX PTS vs. STANDARD TABLE PTS", fill="#cbd5e1", font=font_tag)
    draw.rectangle([(780, legend_y + 2), (798, legend_y + 16)], fill="#10b981")
    draw.text((806, legend_y), "DFT Index Pts", fill="#94a3b8", font=font_sub)
    draw.rectangle([(950, legend_y + 2), (968, legend_y + 16)], fill=palette["accent"])
    draw.text((976, legend_y), "Standard Pts", fill="#94a3b8", font=font_sub)

    max_pts = max([max(std_p, dft_p) for _, std_p, dft_p in rows] + [10.0])

    bar_area_left = 335
    bar_area_right = 1045
    max_bar_w = bar_area_right - bar_area_left
    max_label_px = bar_area_left - 102
    start_y = panel_top + 50
    panel_inner_bottom = panel_bottom - 10
    available_h = max(1, panel_inner_bottom - start_y)
    row_step = min(52, max(36, (available_h - 24) // row_count)) if row_count > 1 else available_h

    for idx, (club_label, std_pts, dft_pts) in enumerate(rows):
        ry = start_y + idx * row_step
        is_spotlight = bool(spotlight_club and spotlight_club.lower() in club_label.lower())
        if is_spotlight:
            draw.rounded_rectangle(
                [(72, ry - 4), (1126, ry + 36)],
                radius=8,
                fill="#132644",
                outline=palette["accent"],
                width=1,
            )

        label_color = palette["accent"] if is_spotlight else "#f1f5f9"
        row_text = f"{idx + 1}. {club_label}"
        while (
            len(row_text) > 8
            and (draw.textbbox((0, 0), row_text, font=font_row)[2] - draw.textbbox((0, 0), row_text, font=font_row)[0])
            > max_label_px
        ):
            row_text = row_text[:-2].rstrip() + "…"
        draw.text((86, ry + 8), row_text, fill=label_color, font=font_row)

        dft_w = max(8, int((dft_pts / max_pts) * max_bar_w))
        draw.rounded_rectangle([(bar_area_left, ry + 2), (bar_area_left + dft_w, ry + 15)], radius=4, fill="#10b981")
        draw.text((bar_area_left + dft_w + 10, ry - 1), f"{int(round(dft_pts))} DFT", fill="#34d399", font=font_val)

        std_w = max(8, int((std_pts / max_pts) * max_bar_w))
        draw.rounded_rectangle(
            [(bar_area_left, ry + 19), (bar_area_left + std_w, ry + 32)],
            radius=4,
            fill=palette["accent"],
        )
        draw.text((bar_area_left + std_w + 10, ry + 16), f"{int(round(std_pts))} STD", fill="#cbd5e1", font=font_val)

    draw.text((1144, height - 24), "footballtally.diplomantimes.com", fill="#64748b", font=font_sub, anchor="ra")

    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()

def _is_transient_connection_error(err):
    if isinstance(err, (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, TimeoutError)):
        return True
    err_str = str(err).lower()
    return any(
        token in err_str
        for token in (
            "broken pipe",
            "errno 32",
            "connection reset",
            "connection aborted",
            "eof occurred",
            "timed out",
            "remote end closed connection",
        )
    )


def _insert_blogger_post_with_retry(body, is_draft, title, max_attempts=3, blog_id_env="BLOGGER_BLOG_ID"):
    blog_id = _env(blog_id_env)
    if not blog_id:
        raise ValueError(f"Missing required environment variable: {blog_id_env}")
    for attempt in range(1, max_attempts + 1):
        try:
            service = get_blogger_service()
            return (
                service.posts()
                .insert(blogId=blog_id, body=body, isDraft=is_draft)
                .execute(num_retries=3)
            )
        except Exception as err:
            if _is_transient_connection_error(err) and attempt < max_attempts:
                backoff_sec = attempt * 5
                print(
                    f"[retry] Transient connection error publishing '{title}' "
                    f"(attempt {attempt}/{max_attempts}): {err}. Reconnecting in {backoff_sec}s..."
                )
                time.sleep(backoff_sec)
                continue
            raise


def _parse_iso_utc(iso_str):
    if not iso_str:
        return None
    try:
        clean = str(iso_str).strip()
        if clean.endswith("Z"):
            clean = clean[:-1] + "+00:00"
        dt = datetime.datetime.fromisoformat(clean)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=datetime.timezone.utc)
        return dt.astimezone(datetime.timezone.utc)
    except Exception:
        return None


def get_live_post_state_for_utc_date(service, target_utc_date, blog_id_env="BLOGGER_BLOG_ID"):
    """
    Queries the latest Blogger posts in a single read to return:
      1) already_live: set of vertical keys published on target_utc_date (YYYY-MM-DD)
      2) latest_published_dt: most recent live post UTC datetime on target_utc_date
      3) live_titles: normalized set of recent post titles for duplicate guarding
    """
    already_live = set()
    latest_published_dt = None
    live_titles = set()
    blog_id = _env(blog_id_env)
    if not blog_id:
        return already_live, latest_published_dt, live_titles
    try:
        res = service.posts().list(blogId=blog_id, maxResults=25, fetchBodies=False).execute(num_retries=3)
        for post in res.get("items", []):
            p_title = str(post.get("title") or "").strip().lower()
            if p_title:
                live_titles.add(p_title)
            pub_raw = str(post.get("published", ""))
            if not pub_raw.startswith(target_utc_date):
                continue
            pub_dt = _parse_iso_utc(pub_raw)
            if pub_dt and (latest_published_dt is None or pub_dt > latest_published_dt):
                latest_published_dt = pub_dt
            labels = [str(lbl).strip().lower() for lbl in post.get("labels", [])]
            for v_key, v_cfg in VERTICAL_CONFIG.items():
                if v_cfg["label"].lower() in labels:
                    already_live.add(v_key)
    except Exception as e:
        print(f"Warning: Could not verify existing live posts via Blogger API ({blog_id_env}): {e}")
    return already_live, latest_published_dt, live_titles


def optimize_blogger_images(html_content):
    """Forces Blogger image CDN URLs to an optimized width (s720) with WebP compression (-rw)."""
    if not html_content:
        return html_content
    pattern = r"(https?://blogger\.googleusercontent\.com/img/[^/]+/)s\d+((-[a-zA-Z0-9\-_]+)*)(/)"
    replacement = r"\1s720-rw\2\4"
    return re.sub(pattern, replacement, html_content)


def format_human_date(iso_date_str):
    """Formats YYYY-MM-DD as 'Dec 3, 2026' without leading zero on day."""
    try:
        dt = datetime.datetime.strptime(str(iso_date_str).strip()[:10], "%Y-%m-%d")
        return f"{dt.strftime('%b')} {dt.day}, {dt.year}"
    except Exception:
        return str(iso_date_str)


def replace_iso_dates_in_text(text, fallback_iso_date=None):
    """Replaces YYYY-MM-DD date strings in report prose with 'Mon D, YYYY'."""
    if not text:
        return text
    result = re.sub(
        r"\b(\d{4})-(\d{2})-(\d{2})\b",
        lambda m: format_human_date(m.group(0)),
        str(text),
    )
    if not result and fallback_iso_date:
        return format_human_date(fallback_iso_date)
    return result


def _load_registry_file(filename, search_roots=None):
    candidates = [filename]
    for root in search_roots or []:
        for rel in (filename, os.path.join("config", filename), os.path.join("data", filename)):
            candidates.append(os.path.join(root, rel))

    for registry_path in candidates:
        if os.path.exists(registry_path):
            try:
                with open(registry_path, "r", encoding="utf-8") as f:
                    loaded = json.load(f)
                    if isinstance(loaded, list):
                        normalized = {}
                        for entry in loaded:
                            if isinstance(entry, dict):
                                k = (
                                    entry.get("state")
                                    or entry.get("jurisdiction")
                                    or entry.get("entity")
                                    or entry.get("name")
                                )
                                if k:
                                    normalized[str(k).strip()] = entry
                        if normalized:
                            return normalized
                    elif isinstance(loaded, dict):
                        for wrapper_key in ("governors", "commissioners", "jurisdictions"):
                            if isinstance(loaded.get(wrapper_key), dict):
                                return loaded[wrapper_key]
                        return loaded
            except Exception as e:
                print(f"Warning: Could not parse {registry_path}: {e}")
    return {}


def load_governors_registry(search_roots=None):
    return _load_registry_file("governors-registry.json", search_roots=search_roots)


def load_commissioners_registry(search_roots=None):
    return _load_registry_file("commissioners-registry.json", search_roots=search_roots)


def is_image_url_working(url, timeout=2.0):
    """Tests if an image URL is reachable and returns HTTP 200 (blocks legacy GitHub code-repo paths)."""
    if not url or not str(url).startswith("http"):
        return False
    if "raw.githubusercontent.com" in url or "github.com/" in url:
        return False
    try:
        req = urllib.request.Request(
            url,
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"},
            method="HEAD",
        )
        with urllib.request.urlopen(req, timeout=timeout) as response:
            if response.status == 200:
                return True
    except Exception:
        pass
    try:
        req = urllib.request.Request(
            url,
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"},
        )
        with urllib.request.urlopen(req, timeout=timeout) as response:
            return response.status == 200
    except Exception:
        return False


def extract_state_from_item(item, registry, v_key="governancescore"):
    raw_state = item.get("stateName") or item.get("state") or item.get("jurisdiction")
    if raw_state:
        cleaned = str(raw_state).strip()
        if cleaned.lower() == "fct abuja":
            cleaned = "FCT"
        for s_name in registry.keys():
            if s_name.lower() == cleaned.lower():
                return s_name
        return cleaned

    title_text = (item.get("headline") or item.get("title") or "").lower()
    lead_text = (item.get("lead_narrative") or "").lower()

    for search_text in (title_text, lead_text):
        if not search_text:
            continue
        earliest_pos = len(search_text) + 1
        matched_state = None

        if v_key == "governancescore":
            for alias, state_name in GOVERNOR_ALIASES.items():
                m = re.search(rf"\b{re.escape(alias)}\b", search_text)
                if m and m.start() < earliest_pos:
                    earliest_pos = m.start()
                    matched_state = state_name

        for s_name in sorted(registry.keys(), key=len, reverse=True):
            m = re.search(rf"\b{re.escape(s_name.lower())}\b", search_text)
            if m and m.start() < earliest_pos:
                earliest_pos = m.start()
                matched_state = s_name

        if matched_state:
            return matched_state

    return "Unknown"


def resolve_vertical_labels(item):
    v_key = str(item.get("vertical", "")).strip().lower()
    v_cfg = VERTICAL_CONFIG[v_key]
    provided = item.get("labels")
    if isinstance(provided, list) and len(provided) > 0:
        labels = [
            str(lbl).strip()
            for lbl in provided
            if lbl
            and not re.fullmatch(r"angle\s*\d+", str(lbl).strip(), flags=re.IGNORECASE)
            and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(lbl).strip())
        ]
    else:
        labels = ["News Report", "Diploman Times", v_cfg["label"]]
    if v_cfg["label"] not in labels:
        labels.append(v_cfg["label"])
    return labels


def build_social_excerpt(item, share_url=None, default_url=None):
    """Builds or updates a ready-to-paste social excerpt with the resolved article URL."""
    v_key = str(item.get("vertical", "")).strip().lower()
    v_cfg = VERTICAL_CONFIG.get(v_key, {})
    title = str(item.get("title") or f"Diploman Times {v_cfg.get('label', 'Report')}").strip()
    summary = str(item.get("summary") or "").strip()
    fallback_url = default_url or DIPLOMAN_TIMES_URL
    target = str(
        share_url
        or item.get("url")
        or item.get("permalink")
        or item.get("target_url")
        or fallback_url
    ).strip()
    cta = v_cfg.get("social_cta") or "Read the full brief:"

    existing = item.get("social_excerpt")
    if isinstance(existing, str) and existing.strip():
        updated = re.sub(
            r"(https?://\S+)\s*$",
            target,
            existing.strip(),
        )
        if updated != existing.strip():
            return updated
        if target not in existing:
            return f"{existing.strip()}\n\n{cta} {target}"
        return existing.strip()

    parts = [p for p in (title, summary, f"{cta} {target}") if p]
    return "\n\n".join(parts)


def send_telegram_alert(text, max_attempts=4):
    """Posts the finalized social excerpt to the configured Telegram channel with retries."""
    token = str(_env("TELEGRAM_BOT_TOKEN") or "").strip()
    chat_id = str(_env("TELEGRAM_CHAT_ID") or "").strip()
    if not token or not chat_id:
        print("[telegram] Skipped: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID not configured.")
        return False

    if chat_id.isdigit() and chat_id.startswith("100"):
        chat_id = f"-{chat_id}"

    api_url = f"https://api.telegram.org/bot{token}/sendMessage"
    payload = json.dumps(
        {
            "chat_id": chat_id,
            "text": text,
            "disable_web_page_preview": False,
        }
    ).encode("utf-8")

    headers = {
        "Content-Type": "application/json",
        "User-Agent": "DiplomanTimes-Publisher/1.0",
    }

    for attempt in range(1, max_attempts + 1):
        req = urllib.request.Request(
            api_url,
            data=payload,
            headers=headers,
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                body = json.loads(resp.read().decode("utf-8"))
                if body.get("ok"):
                    msg_id = body.get("result", {}).get("message_id")
                    print(f"[telegram] Posted excerpt to {chat_id} (message_id={msg_id})")
                    return True
                print(f"[telegram] API returned non-ok response: {body}")
                return False
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8", errors="replace")
            if e.code == 429 and attempt < max_attempts:
                retry_after = 5
                try:
                    err_json = json.loads(err_body)
                    retry_after = max(1, int(err_json.get("parameters", {}).get("retry_after", 5)))
                except Exception:
                    pass
                print(
                    f"[telegram] HTTP 429 rate limit on attempt {attempt}/{max_attempts}; "
                    f"retrying in {retry_after}s..."
                )
                time.sleep(retry_after)
                continue
            print(f"[telegram] HTTP {e.code} error: {err_body}")
            return False
        except Exception as e:
            is_transient = _is_transient_connection_error(e) or isinstance(e, urllib.error.URLError)
            if is_transient and attempt < max_attempts:
                backoff_sec = 2 ** (attempt - 1)
                print(
                    f"[telegram] Transient error sending alert (attempt {attempt}/{max_attempts}): {e}. "
                    f"Retrying in {backoff_sec}s..."
                )
                time.sleep(backoff_sec)
                continue
            print(f"[telegram] Warning: Failed to send Telegram alert: {e}")
            return False

    return False


def build_news_report_html(item, governors_registry=None, commissioners_registry=None, is_subdomain=False):
    v_key = str(item.get("vertical", "")).strip().lower()
    v_cfg = VERTICAL_CONFIG[v_key]
    run_date = item.get("run_date_utc")
    governors_registry = governors_registry or {}
    commissioners_registry = commissioners_registry or {}

    url_map = SUBDOMAIN_HOMEPAGE_URLS if is_subdomain else VERTICAL_HOMEPAGE_URLS
    homepage_url = url_map.get(v_key, f"{DIPLOMAN_TIMES_URL}/")

    html_parts = []
    img_src = ""
    img_alt = replace_iso_dates_in_text(v_cfg["default_alt"], run_date)
    target_url = homepage_url
    aria_label = v_cfg["aria_label"]

    queue_img_src = ""
    if "featured_image" in item and isinstance(item["featured_image"], dict):
        img = item["featured_image"]
        target_url = img.get("target_url") or homepage_url
        queue_img_src = img.get("src", "")
        raw_alt = img.get("alt") or item.get("title") or v_cfg["default_alt"]
        img_alt = replace_iso_dates_in_text(raw_alt, run_date)
        aria_label = img.get("aria_label") or v_cfg["aria_label"]

    if v_key == "footballtally":
        png_bytes = generate_football_tally_chart_png(item, run_date=run_date, is_subdomain=is_subdomain)
        if png_bytes:
            scope_prefix = "sub" if is_subdomain else "main"
            item_slug = re.sub(r"[^a-z0-9\-]+", "-", str(item.get("id") or "ftb-chart").lower()).strip("-")
            ts_tag = datetime.datetime.now(datetime.timezone.utc).strftime("%H%M%S")
            cdn_url = upload_png_to_github_cdn(png_bytes, filename_slug=f"{scope_prefix}-{item_slug}-{ts_tag}.png")
            if cdn_url:
                img_src = cdn_url
                if not isinstance(item.get("featured_image"), dict):
                    item["featured_image"] = {}
                item["featured_image"]["src"] = img_src
                item["featured_image"]["alt"] = img_alt
                item["featured_image"]["target_url"] = target_url
            else:
                # Avoid embedding massive base64 data URIs that break Blogger thumbnails/OG scrapers.
                print("[chart-cdn] Skipping inline base64 fallback; falling back to queue/homepage image if valid.")
                if queue_img_src and is_image_url_working(queue_img_src):
                    img_src = queue_img_src
    elif queue_img_src and is_image_url_working(queue_img_src):
        img_src = queue_img_src
    elif v_key == "policingintel" and commissioners_registry:
        state_name = extract_state_from_item(item, commissioners_registry, v_key=v_key)
        reg = commissioners_registry.get(
            state_name,
            {
                "executive": "Commissioner of Police",
                "title": "Commissioner of Police",
                "src": "",
                "alt": f"{state_name} State Commissioner of Police",
                "aria_label": v_cfg["aria_label"],
            },
        )
        img_src = (
            reg.get("src")
            or reg.get("image_url")
            or reg.get("imageUrl")
            or reg.get("photo_url")
            or reg.get("url")
            or reg.get("image")
            or ""
        )
        img_alt = replace_iso_dates_in_text(
            reg.get("alt") or f"{state_name} State Commissioner of Police",
            run_date,
        )
        aria_label = reg.get("aria_label") or v_cfg["aria_label"]
        if not img_src:
            print(f"[img-debug] vertical={v_key} resolved_state={state_name!r} reg_keys={len(commissioners_registry)}")
    elif v_key == "governancescore" and governors_registry:
        state_name = extract_state_from_item(item, governors_registry, v_key=v_key)
        reg = (
            governors_registry.get(state_name)
            or (governors_registry.get("FCT Abuja") if state_name == "FCT" else None)
            or {
                "executive": "Executive Office",
                "title": "Gov.",
                "src": "",
                "alt": f"{state_name} Executive Office",
                "aria_label": v_cfg["aria_label"],
            }
        )
        img_src = (
            reg.get("src")
            or reg.get("image_url")
            or reg.get("imageUrl")
            or reg.get("photo_url")
            or reg.get("url")
            or reg.get("image")
            or ""
        )
        img_alt = replace_iso_dates_in_text(
            reg.get("alt") or f"{state_name} Executive Office", run_date
        )
        aria_label = reg.get("aria_label") or v_cfg["aria_label"]
        if not img_src:
            print(f"[img-debug] vertical={v_key} resolved_state={state_name!r} reg_keys={len(governors_registry)}")
    elif v_key in ("governancescore", "policingintel"):
        print(f"[img-debug] vertical={v_key} registry empty (queue_img_src={queue_img_src!r})")

    if img_src:
        html_parts.append(
            textwrap.dedent(
                f"""
        <figure class="post-featured-image-container" style="box-sizing: border-box; margin: 0px 0px 8px; padding: 0px; position: relative; width: 100%;">
          <a href="{target_url}" aria-label="{aria_label}" style="display: block; margin: 0px; padding: 0px; text-decoration: none;">
            <img alt="{img_alt}" border="0" src="{img_src}" style="border: 0px; display: block; height: auto; margin: 0px; padding: 0px; width: 100%;" />
          </a>
        </figure>
        """
            ).strip()
        )

    if "lead_narrative" in item and item["lead_narrative"]:
        formatted_lead = replace_iso_dates_in_text(item["lead_narrative"], run_date)
        html_parts.append(
            textwrap.dedent(
                f"""
        <p style="font-size: 15px; line-height: 1.8; color: #334155; margin-bottom: 12px; font-weight: 500;">
          {formatted_lead}
        </p>
        <!--more-->
        """
            ).strip()
        )

    if "editorial_notice" in item and item["editorial_notice"]:
        notice_text = str(item["editorial_notice"]).replace("EDITORIAL NOTICE:", "").strip()
        formatted_notice = replace_iso_dates_in_text(notice_text, run_date)
        html_parts.append(
            textwrap.dedent(
                f"""
        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #173730; padding: 10px 14px; margin: 16px 0 24px 0; border-radius: 4px; font-size: 12px; color: #475569;">
          <strong>EDITORIAL NOTICE:</strong> {formatted_notice}
        </div>
        """
            ).strip()
        )

    if "story_body" in item and isinstance(item["story_body"], list):
        for p in item["story_body"]:
            if p and str(p).strip():
                formatted_p = replace_iso_dates_in_text(p, run_date)
                html_parts.append(
                    textwrap.dedent(
                        f"""
            <p style="font-size: 15px; line-height: 1.8; color: #334155; margin-bottom: 18px;">
              {formatted_p}
            </p>
            """
                    ).strip()
                )

    if "table_html" in item and item["table_html"]:
        html_parts.append(str(item["table_html"]).strip())

    html_parts.append(
        textwrap.dedent(
            f"""
    <div style="display: flex; justify-content: flex-end; margin: 28px 0;">
      <a href="{homepage_url}" target="_top" style="display: inline-flex; align-items: center; justify-content: center; background-color: #ffffff; color: #193731; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 10.5px; font-weight: 800; letter-spacing: 0.5px; text-transform: uppercase; text-decoration: none; padding: 6px 14px; border-radius: 4px; border: 1px solid #cbd5e1; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05); white-space: nowrap; transition: all 0.15s ease;">
        Back To Homepage →
      </a>
    </div>
    """
        ).strip()
    )

    raw_html = "\n\n".join(html_parts)
    return optimize_blogger_images(raw_html)


def _get_item_schedule_date(item):
    run_date = str(item.get("run_date_utc") or "").strip()[:10]
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", run_date):
        return run_date
    publish_after = str(item.get("publish_after_utc") or "").strip()[:10]
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", publish_after):
        return publish_after
    return ""


def _resolve_effective_publish_after(item, sched_date, is_subdomain=False):
    v_key = str(item.get("vertical") or "").strip().lower()
    v_cfg = VERTICAL_CONFIG.get(v_key, {})
    item_dt = _parse_iso_utc(item.get("publish_after_utc"))

    if not sched_date:
        return item_dt

    default_time = (
        v_cfg.get("subdomain_after_utc", "05:00:00")
        if is_subdomain
        else v_cfg.get("main_after_utc", "08:00:00")
    )
    floor_dt = _parse_iso_utc(f"{sched_date}T{default_time}Z")

    if item_dt and floor_dt:
        return max(item_dt, floor_dt)
    return floor_dt or item_dt


def _is_item_due(
    item,
    today_utc,
    now_utc=None,
    respect_publish_after=False,
    is_subdomain=False,
    target_date=None,
):
    if not is_allowed_vertical(item) or item.get("published", False):
        return False

    sched_date = _get_item_schedule_date(item)

    if target_date:
        if sched_date != target_date:
            return False
    else:
        if sched_date and sched_date > today_utc:
            return False
        status = str(item.get("status") or "").strip().lower()
        if status == "scheduled_future" and not sched_date:
            return False

    if respect_publish_after and now_utc is not None:
        effective_after_dt = _resolve_effective_publish_after(item, sched_date, is_subdomain=is_subdomain)
        if effective_after_dt and now_utc < effective_after_dt:
            return False
    return True


def _derive_month_folder_from_date(date_str):
    try:
        dt = datetime.datetime.strptime(str(date_str).strip()[:10], "%Y-%m-%d")
        return f"{dt.strftime('%b').lower()}{dt.year}"
    except Exception:
        return None


def find_queue_file_in_repo(
    repo_dir,
    override_folder=None,
    today_utc=None,
    now_utc=None,
    respect_publish_after=True,
    queue_filename="news-queue.json",
    is_subdomain=False,
    target_date=None,
):
    """Locates the active queue file inside a given repository directory."""
    now = now_utc or datetime.datetime.now(datetime.timezone.utc)
    today_str = today_utc or now.strftime("%Y-%m-%d")

    derived_folder = _derive_month_folder_from_date(target_date) if target_date else None
    month_key = now.strftime("%b").lower()
    current_month_folder = override_folder or derived_folder or f"{month_key}{now.year}"

    dynamic_target = os.path.join(repo_dir, current_month_folder, queue_filename)
    root_target = os.path.join(repo_dir, queue_filename)

    def has_due_unpublished(path):
        try:
            with open(path, "r", encoding="utf-8") as f:
                content = json.load(f)
                items = content.get("newsReports", []) if isinstance(content, dict) else content
                return any(
                    _is_item_due(
                        item,
                        today_str,
                        now_utc=now,
                        respect_publish_after=respect_publish_after,
                        is_subdomain=is_subdomain,
                        target_date=target_date,
                    )
                    for item in items
                )
        except Exception:
            return False

    # Prefer the target/current month folder first when target_date or override_folder is set.
    if (target_date or override_folder) and os.path.exists(dynamic_target) and has_due_unpublished(dynamic_target):
        return dynamic_target
    if os.path.exists(root_target) and has_due_unpublished(root_target):
        return root_target
    if os.path.exists(dynamic_target) and has_due_unpublished(dynamic_target):
        return dynamic_target

    all_queues = sorted(
        glob.glob(os.path.join(repo_dir, "**", queue_filename), recursive=True),
        key=lambda p: (os.path.getmtime(p) if os.path.exists(p) else 0.0, p),
        reverse=True,
    )
    for q_path in all_queues:
        if has_due_unpublished(q_path):
            return q_path

    if os.path.exists(dynamic_target):
        return dynamic_target
    if os.path.exists(root_target):
        return root_target
    return all_queues[0] if all_queues else None


def _sync_item_fields_into_disk_queue(queue_file_path, local_data):
    """
    Re-reads the latest queue file from disk after a git pull and merges updated
    status/publication metadata by item ID so concurrent workflow commits never conflict.
    """
    local_items = local_data.get("newsReports", []) if isinstance(local_data, dict) else local_data
    updates_by_id = {
        str(entry["id"]): entry
        for entry in (local_items or [])
        if isinstance(entry, dict) and entry.get("id") and entry.get("published")
    }

    try:
        with open(queue_file_path, "r", encoding="utf-8") as f:
            disk_data = json.load(f)
    except Exception:
        disk_data = local_data

    payload = disk_data if isinstance(disk_data, dict) else {"newsReports": disk_data}
    disk_items = payload.get("newsReports", [])
    if isinstance(disk_items, list):
        for entry in disk_items:
            if not isinstance(entry, dict):
                continue
            eid = str(entry.get("id") or "")
            if eid in updates_by_id:
                src = updates_by_id[eid]
                for field in (
                    "published",
                    "status",
                    "skipped_duplicate_daily",
                    "queued_at_utc",
                    "published_utc_date",
                    "published_at_utc",
                    "published_url",
                    "blogger_draft",
                    "blogger_post_id",
                    "url",
                    "permalink",
                    "social_excerpt",
                    "featured_image",
                ):
                    if field in src:
                        entry[field] = src[field]

    with open(queue_file_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)


def save_and_push_repo_queue(repo_dir, queue_file_path, data, is_subdomain=False):
    """Writes updated queue JSON immediately and pushes back to its Git repository safely."""
    payload = data if isinstance(data, dict) else {"newsReports": data}
    with open(queue_file_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)
    print(f"Updated queue state in {queue_file_path}")
    commit_msg = (
        "auto: mark published subdomain dispatches [skip ci]"
        if is_subdomain
        else "auto: mark published briefs on Diploman Times [skip ci]"
    )
    try:
        rel_path = os.path.relpath(queue_file_path, repo_dir)
        subprocess.run(["git", "-C", repo_dir, "config", "user.name", "github-actions[bot]"], check=True)
        subprocess.run(
            ["git", "-C", repo_dir, "config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com"],
            check=True,
        )
        subprocess.run(["git", "-C", repo_dir, "add", rel_path], check=True)
        status = subprocess.run(
            ["git", "-C", repo_dir, "status", "--porcelain"], capture_output=True, text=True, check=True
        )
        if status.stdout.strip():
            subprocess.run(
                ["git", "-C", repo_dir, "commit", "-m", commit_msg],
                check=True,
            )
            rebase_res = subprocess.run(
                ["git", "-C", repo_dir, "pull", "--rebase", "--autostash"],
                capture_output=True,
                text=True,
            )
            if rebase_res.returncode != 0:
                print(f"[git] Rebase conflict in {repo_dir}; resolving via JSON state merge...")
                subprocess.run(["git", "-C", repo_dir, "rebase", "--abort"], check=False)
                subprocess.run(["git", "-C", repo_dir, "reset", "--hard", "origin/HEAD"], check=True)
                _sync_item_fields_into_disk_queue(queue_file_path, payload)
                subprocess.run(["git", "-C", repo_dir, "add", rel_path], check=True)
                subprocess.run(["git", "-C", repo_dir, "commit", "-m", commit_msg], check=True)

            subprocess.run(["git", "-C", repo_dir, "push"], check=True)
            print(f"[git] Pushed queue update to {repo_dir} ({rel_path})")
        else:
            print(f"[git] No changes to commit in {repo_dir} ({rel_path})")
    except Exception as e:
        print(f"[git] Warning: Could not push update for {repo_dir}: {e}")


def _global_candidate_sort_key(candidate):
    """
    Orders candidates strictly by:
      1. Oldest elapsed schedule date first (so backlog clears chronologically across days)
      2. Vertical priority within each day: footballtally (1) -> policingintel (2) -> governancescore (3)
      3. list_index
    """
    item = candidate["item"]
    v_key = str(item.get("vertical") or "").strip().lower()
    priority = VERTICAL_PUBLISH_ORDER.get(v_key, 99)
    run_date = _get_item_schedule_date(item)
    return (_parse_sort_num(run_date), priority, candidate.get("list_index", 0))


def _sleep_with_heartbeat(seconds_to_wait, reason_label):
    """Sleeps in 60-second chunks so GitHub Actions logs show live countdown progress."""
    remaining = int(round(seconds_to_wait))
    if remaining <= 0:
        return
    print(f"[stagger] Waiting {remaining}s ({remaining / 60:.1f} min) before publishing {reason_label}...")
    while remaining > 0:
        step = min(60, remaining)
        time.sleep(step)
        remaining -= step
        if remaining > 0 and remaining % 300 == 0:
            print(f"[stagger] {remaining // 60} min remaining until {reason_label}...")


def publish_across_repos(
    repo_dirs,
    publish_all=False,
    limit=3,
    target_folder=None,
    vertical="all",
    is_draft=False,
    max_per_vertical_daily=1,
    stagger_minutes=0,
    respect_publish_after=True,
    blog_id_env="BLOGGER_BLOG_ID",
    queue_filename="news-queue.json",
    target_date=None,
):
    requested_vertical = str(vertical or "all").strip().lower()
    if requested_vertical != "all" and requested_vertical not in ALLOWED_VERTICALS:
        raise ValueError(
            f"Unsupported vertical '{vertical}'. Allowed: governancescore, policingintel, footballtally, all"
        )

    clean_target_date = None
    if target_date and str(target_date).strip():
        clean_target_date = str(target_date).strip()[:10]
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", clean_target_date):
            raise ValueError(
                f"Invalid --target-date '{target_date}'. Expected YYYY-MM-DD (e.g. 2026-12-14)."
            )

    is_subdomain = (
        str(blog_id_env or "BLOGGER_BLOG_ID").strip() != "BLOGGER_BLOG_ID"
        or "subdomain" in str(queue_filename or "").lower()
    )

    if "subdomain" in str(queue_filename or "").lower() and str(blog_id_env or "").strip() == "BLOGGER_BLOG_ID":
        print(
            "[WARN] queue_filename is a subdomain queue ('%s') but --blog-id-env is still 'BLOGGER_BLOG_ID'! "
            "Pass your subdomain Blog ID env var (e.g., --blog-id-env GOVERNANCE_BLOG_ID) so subdomain dispatches "
            "do not collide with main-domain posts." % queue_filename
        )

    now_utc = datetime.datetime.now(datetime.timezone.utc)
    today_utc = now_utc.strftime("%Y-%m-%d")
    effective_check_date = clean_target_date or today_utc

    if clean_target_date:
        print(f"[backlog-mode] Filtering strictly to scheduled date: {clean_target_date} UTC")

    governors_registry = load_governors_registry(search_roots=repo_dirs)
    commissioners_registry = load_commissioners_registry(search_roots=repo_dirs)
    print(
        f"[registry] Loaded governors={len(governors_registry)} keys, "
        f"commissioners={len(commissioners_registry)} keys (target={blog_id_env}, queue={queue_filename})"
    )

    vertical_slot_counts = {}
    live_post_titles_today = set()
    last_live_post_dt = None

    if not is_draft:
        state_service = get_blogger_service()
        already_live, last_live_post_dt, live_post_titles_today = get_live_post_state_for_utc_date(
            state_service, effective_check_date, blog_id_env=blog_id_env
        )

        for v_key in already_live:
            print(
                f"[info] {VERTICAL_CONFIG[v_key]['label']} already has a live post published on {effective_check_date} UTC "
                f"in {blog_id_env}."
            )
        if last_live_post_dt:
            print(
                f"[stagger] Most recent live post on {effective_check_date} ({blog_id_env}) "
                f"was at {last_live_post_dt.isoformat()}."
            )

    repo_contexts = {}
    unified_candidates = []

    for repo_dir in repo_dirs:
        if not os.path.isdir(repo_dir):
            print(f"Skipping missing repo directory: {repo_dir}")
            continue

        queue_path = find_queue_file_in_repo(
            repo_dir,
            override_folder=target_folder,
            today_utc=today_utc,
            now_utc=now_utc,
            respect_publish_after=respect_publish_after,
            queue_filename=queue_filename,
            is_subdomain=is_subdomain,
            target_date=clean_target_date,
        )
        if not queue_path:
            print(f"No {queue_filename} found in {repo_dir}")
            continue

        print(f"Scanning queue: {queue_path}")
        try:
            with open(queue_path, "r", encoding="utf-8") as f:
                data = json.load(f)
        except Exception as e:
            print(f"Error reading {queue_path}: {e}")
            continue

        if isinstance(data, dict) and "newsReports" in data:
            items = data["newsReports"]
        elif isinstance(data, list):
            items = data
        else:
            items = []

        repo_contexts[repo_dir] = {
            "repo_dir": repo_dir,
            "queue_path": queue_path,
            "data": data,
        }

        for entry in items:
            if (
                is_allowed_vertical(entry)
                and entry.get("published")
                and not entry.get("skipped_duplicate_daily")
            ):
                v_k = str(entry.get("vertical", "")).strip().lower()
                s_date = _get_item_schedule_date(entry) or str(entry.get("published_utc_date") or today_utc)
                slot_key = (v_k, s_date)
                vertical_slot_counts[slot_key] = vertical_slot_counts.get(slot_key, 0) + 1

        held_future_count = 0
        for idx, entry in enumerate(items):
            if not is_allowed_vertical(entry) or entry.get("published", False):
                continue
            v_key = str(entry.get("vertical", "")).strip().lower()
            if requested_vertical != "all" and v_key != requested_vertical:
                continue

            if not _is_item_due(
                entry,
                today_utc,
                now_utc=now_utc,
                respect_publish_after=respect_publish_after,
                is_subdomain=is_subdomain,
                target_date=clean_target_date,
            ):
                held_future_count += 1
                sched_date = _get_item_schedule_date(entry) or "unspecified"
                eff_dt = _resolve_effective_publish_after(entry, sched_date, is_subdomain=is_subdomain)
                publish_after_str = (
                    eff_dt.strftime("%Y-%m-%dT%H:%M:%SZ")
                    if eff_dt
                    else (entry.get("publish_after_utc") or "none")
                )
                reason = (
                    f"target_date={clean_target_date}"
                    if clean_target_date and sched_date != clean_target_date
                    else f"effective_publish_after={publish_after_str}, now={now_utc.strftime('%Y-%m-%dT%H:%M:%SZ')}"
                )
                print(
                    f"[hold] Holding {entry.get('vertical')} brief '{entry.get('title')}' "
                    f"(run_date={sched_date} UTC, {reason})."
                )
                continue

            unified_candidates.append(
                {
                    "repo_dir": repo_dir,
                    "item": entry,
                    "list_index": idx,
                }
            )

        if held_future_count:
            print(f"[queue] {held_future_count} brief(s) held in {queue_path}.")

    if not unified_candidates:
        scope_label = f"target_date={clean_target_date}" if clean_target_date else f"{today_utc} UTC"
        print(f"[queue] No due unpublished items found in {queue_filename} across checked repos for {scope_label}.")
        return

    unified_candidates.sort(key=_global_candidate_sort_key)

    print(
        "[plan] Ordered publication queue: "
        + " -> ".join(
            f"{VERTICAL_CONFIG[str(c['item'].get('vertical')).strip().lower()]['label']} "
            f"[{_get_item_schedule_date(c['item']) or today_utc}] ('{c['item'].get('title')}')"
            for c in unified_candidates
        )
    )

    total_published = 0
    cap_logged_slots = set()
    stagger_seconds = max(0, int(stagger_minutes) * 60)

    for candidate in unified_candidates:
        if not publish_all and total_published >= limit:
            print(f"[stop] Reached run limit ({limit}); remaining unpublished items left in queue.")
            break

        repo_dir = candidate["repo_dir"]
        ctx = repo_contexts[repo_dir]
        item = candidate["item"]
        v_key = str(item.get("vertical", "")).strip().lower()
        v_cfg = VERTICAL_CONFIG[v_key]
        sched_date = _get_item_schedule_date(item) or today_utc
        slot_key = (v_key, sched_date)
        title_norm = str(item.get("title") or "").strip().lower()

        is_exact_title_live = bool(title_norm and title_norm in live_post_titles_today)
        if vertical_slot_counts.get(slot_key, 0) >= max_per_vertical_daily or is_exact_title_live:
            if is_draft:
                if slot_key not in cap_logged_slots:
                    cap_logged_slots.add(slot_key)
                    print(f"[guard] Slot cap ({max_per_vertical_daily}) reached for {v_cfg['label']} ({sched_date}) in draft mode; skipping '{item.get('title')}'")
                continue
            item["published"] = True
            item["status"] = "skipped_duplicate_daily"
            item["skipped_duplicate_daily"] = True
            item["published_utc_date"] = today_utc
            save_and_push_repo_queue(repo_dir, ctx["queue_path"], ctx["data"], is_subdomain=is_subdomain)
            print(f"[guard] Skipped duplicate {v_cfg['label']} queued item for {sched_date} UTC: '{item.get('title')}'")
            continue

        if not is_draft and stagger_seconds > 0 and last_live_post_dt is not None:
            current_dt = datetime.datetime.now(datetime.timezone.utc)
            elapsed = (current_dt - last_live_post_dt).total_seconds()
            wait_needed = stagger_seconds - elapsed
            if wait_needed > 0:
                _sleep_with_heartbeat(wait_needed, f"{v_cfg['label']} ('{item.get('title')}')")

        title = item.get("title", f"Diploman Times {v_cfg['label']} Report")
        labels = resolve_vertical_labels(item)

        if item.get("type") in ("news_report", "scored_brief", "subdomain_dispatch") or "lead_narrative" in item:
            content = build_news_report_html(
                item,
                governors_registry=governors_registry,
                commissioners_registry=commissioners_registry,
                is_subdomain=is_subdomain,
            )
        else:
            content = optimize_blogger_images(item.get("content", "<p>No content provided.</p>"))

        body = {
            "kind": "blogger#post",
            "title": title,
            "content": content,
            "labels": labels,
        }

        try:
            result = _insert_blogger_post_with_retry(
                body=body,
                is_draft=is_draft,
                title=title,
                max_attempts=3,
                blog_id_env=blog_id_env,
            )
            post_url = result.get("url")
            published_now_dt = datetime.datetime.now(datetime.timezone.utc)
            published_now_iso = published_now_dt.strftime("%Y-%m-%dT%H:%M:%SZ")

            vertical_slot_counts[slot_key] = vertical_slot_counts.get(slot_key, 0) + 1
            if title_norm:
                live_post_titles_today.add(title_norm)
            total_published += 1
            last_live_post_dt = published_now_dt
            print(f"[{total_published}] [{v_cfg['label']}] Published ({blog_id_env}) at {published_now_iso}: '{title}' -> {post_url}")

            item["published"] = not is_draft
            item["status"] = "draft" if is_draft else "published"
            if not item.get("queued_at_utc"):
                item["queued_at_utc"] = published_now_iso
            item["published_utc_date"] = today_utc
            item["published_at_utc"] = published_now_iso
            item["published_url"] = post_url
            item["blogger_draft"] = bool(is_draft)
            item["blogger_post_id"] = result.get("id")
            if post_url:
                item["url"] = post_url
                item["permalink"] = post_url

            default_site_url = SUBDOMAIN_HOMEPAGE_URLS.get(v_key, DIPLOMAN_TIMES_URL) if is_subdomain else DIPLOMAN_TIMES_URL
            item["social_excerpt"] = build_social_excerpt(item, share_url=post_url, default_url=default_site_url)
            print(f"[social_excerpt]\n{item['social_excerpt']}\n---")

            if not is_draft:
                send_telegram_alert(item["social_excerpt"])

            save_and_push_repo_queue(repo_dir, ctx["queue_path"], ctx["data"], is_subdomain=is_subdomain)

        except urllib.error.HTTPError as post_err:
            err_body = post_err.read().decode("utf-8", errors="replace") if hasattr(post_err, "read") else ""
            print(f"Error: HTTP {post_err.code} publishing '{title}' ({blog_id_env}): {err_body or post_err}")
            if post_err.code == 429:
                print("Rate limit reached (429). Halting remaining batch execution.")
                break
            continue
        except Exception as post_err:
            err_msg = str(post_err)
            print(f"Error: Failed to publish '{title}' ({blog_id_env}): {err_msg}")
            if "429" in err_msg or "rateLimitExceeded" in err_msg:
                print("Rate limit reached (429). Halting remaining batch execution.")
                break
            continue

    print(f"Done. Total briefs deployed ({blog_id_env}) across verticals on {today_utc} UTC: {total_published}")


def _parse_sort_num(date_str):
    digits = re.sub(r"\D", "", str(date_str or ""))
    return int(digits) if digits else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Central Diploman Times 3-Vertical Blogger Publisher")
    parser.add_argument(
        "--repo-dirs",
        nargs="+",
        default=["."],
        help="List of checked-out repository directories containing queue JSON files",
    )
    parser.add_argument("--publish-all", action="store_true", help="Publish every pending item across all queues")
    parser.add_argument("--limit", type=int, default=3, help="Max total posts per run across all 3 verticals (default: 3)")
    parser.add_argument("--month-folder", type=str, default=None, help="Optional month folder override (e.g. dec2026)")
    parser.add_argument(
        "--target-date",
        type=str,
        default=None,
        help="Optional specific UTC schedule date (YYYY-MM-DD) to publish exclusively for orderly backlog clearing",
    )
    parser.add_argument(
        "--vertical",
        type=str,
        default="all",
        choices=["all", "governancescore", "policingintel", "footballtally"],
        help="Deploy all three ('all') or one specific vertical",
    )
    parser.add_argument(
        "--stagger-minutes",
        type=int,
        default=0,
        help="Minimum minutes between consecutive live posts across verticals (default: 0)",
    )
    parser.add_argument(
        "--respect-publish-after",
        action="store_true",
        default=True,
        help="Hold items until current UTC time >= publish_after_utc (enabled by default)",
    )
    parser.add_argument(
        "--ignore-publish-after",
        action="store_true",
        help="Override publish_after_utc gate and publish immediately",
    )
    parser.add_argument("--draft", action="store_true", help="Create posts as Blogger drafts instead of live posts")
    parser.add_argument(
        "--blog-id-env",
        type=str,
        default="BLOGGER_BLOG_ID",
        help="Environment variable holding target Blogger Blog ID (default: BLOGGER_BLOG_ID)",
    )
    parser.add_argument(
        "--queue-filename",
        type=str,
        default="news-queue.json",
        help="Queue JSON filename to read in each repo (default: news-queue.json)",
    )

    args = parser.parse_args()
    publish_across_repos(
        repo_dirs=args.repo_dirs,
        publish_all=args.publish_all,
        limit=args.limit,
        target_folder=args.month_folder,
        vertical=args.vertical,
        is_draft=args.draft,
        stagger_minutes=args.stagger_minutes,
        respect_publish_after=not args.ignore_publish_after,
        blog_id_env=args.blog_id_env,
        queue_filename=args.queue_filename,
        target_date=args.target_date,
    )
