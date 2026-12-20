#!/usr/bin/env python3
"""
Servidor ligero (solo librería estándar de Python) para:
  1. Servir los archivos estáticos de la aplicación.
  2. Obtener metadatos y portada de cualquier enlace/ID de YouTube (/api/song).
  3. Buscar y devolver letras sincronizadas (formato LRC) desde LRCLIB (/api/lyrics).

Uso:
  python server.py
  Abre http://localhost:8000
"""

from __future__ import annotations

import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

PORT = int(os.environ.get("PORT", "8000"))
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

USER_AGENT = "IDedicateToYou/1.0 (https://localhost)"

# Caché simple en memoria para evitar llamadas repetidas
_song_cache: dict[str, dict[str, Any]] = {}
_lyrics_cache: dict[str, dict[str, Any]] = {}

NOISE_PATTERNS = [
    r"\(\s*official\s+(music\s+)?video\s*\)",
    r"\[\s*official\s+(music\s+)?video\s*\]",
    r"\(\s*official\s+audio\s*\)",
    r"\[\s*official\s+audio\s*\]",
    r"\(\s*official\s+lyric\s+video\s*\)",
    r"\[\s*official\s+lyric\s+video\s*\]",
    r"\(\s*lyric(?:s)?\s*(?:video)?\s*\)",
    r"\[\s*lyric(?:s)?\s*(?:video)?\s*\]",
    r"\(\s*audio\s*\)",
    r"\[\s*audio\s*\]",
    r"\(\s*visualizer\s*\)",
    r"\[\s*visualizer\s*\]",
    r"\(\s*hd\s*\)",
    r"\[\s*hd\s*\]",
    r"\(\s*4k\s*\)",
    r"\[\s*4k\s*\]",
    r"\(\s*from\s+the\s+vault\s*\)",
    r"\(\s*taylor['’]s\s+version\s*\)",
    r"\(\s*remastered(?:\s+\d{4})?\s*\)",
    r"\(\s*sub\.?\s*español\s*\)",
    r"\[\s*sub\.?\s*español\s*\]",
    r"\(\s*español\s*\)",
    r"\(\s*traducida\s*\)",
    r"\bfeat\.?.*$",
    r"\bft\.?.*$",
]

LRC_LINE_RE = re.compile(r"^\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]\s*(.*)$")


def http_get_json(url: str, timeout: int = 10) -> Any:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read().decode("utf-8", errors="replace")
        return json.loads(raw)


def extract_video_id(value: str) -> str:
    value = (value or "").strip()
    if re.fullmatch(r"[A-Za-z0-9_-]{11}", value):
        return value
    parsed = urllib.parse.urlparse(value)
    host = (parsed.hostname or "").lower()
    if host in ("youtu.be", "www.youtu.be"):
        candidate = parsed.path.lstrip("/").split("/")[0]
        if re.fullmatch(r"[A-Za-z0-9_-]{11}", candidate):
            return candidate
    if "youtube.com" in host or "youtube-nocookie.com" in host:
        qs = urllib.parse.parse_qs(parsed.query)
        if "v" in qs and re.fullmatch(r"[A-Za-z0-9_-]{11}", qs["v"][0]):
            return qs["v"][0]
        parts = [p for p in parsed.path.split("/") if p]
        for idx, part in enumerate(parts):
            if part in ("embed", "shorts", "live", "v") and idx + 1 < len(parts):
                candidate = parts[idx + 1]
                if re.fullmatch(r"[A-Za-z0-9_-]{11}", candidate):
                    return candidate
    return ""


def clean_title_and_artist(raw_title: str, raw_author: str) -> tuple[str, str]:
    author = re.sub(r"\s*-\s*topic\s*$", "", raw_author or "", flags=re.IGNORECASE)
    author = re.sub(r"\s*vevo\s*$", "", author, flags=re.IGNORECASE).strip()

    title = (raw_title or "").strip()
    # Si el título trae formato "Artista - Canción", separar
    if " - " in title:
        left, right = title.split(" - ", 1)
        if left.strip() and right.strip():
            # Evita confundir títulos con guion interno cuando el canal no coincide
            if not author or left.lower() in author.lower() or author.lower() in left.lower() or len(left.split()) <= 4:
                author = left.strip()
                title = right.strip()

    for pattern in NOISE_PATTERNS:
        title = re.sub(pattern, "", title, flags=re.IGNORECASE)

    # Limpiar espacios duplicados y paréntesis vacíos
    title = re.sub(r"\(\s*\)|\[\s*\]", "", title)
    title = re.sub(r"\s{2,}", " ", title).strip(" -–—")
    return title or raw_title.strip(), author


def parse_lrc(lrc_text: str) -> list[dict[str, Any]]:
    lines: list[dict[str, Any]] = []
    for raw_line in (lrc_text or "").splitlines():
        m = LRC_LINE_RE.match(raw_line.strip())
        if not m:
            continue
        mins = int(m.group(1))
        secs = int(m.group(2))
        frac_str = m.group(3) or "0"
        # Normalizar milisegundos / centésimas
        if len(frac_str) == 1:
            frac = int(frac_str) / 10.0
        elif len(frac_str) == 2:
            frac = int(frac_str) / 100.0
        else:
            frac = int(frac_str[:3]) / 1000.0
        text = m.group(4).strip()
        if not text:
            continue
        time_sec = round(mins * 60 + secs + frac, 2)
        lines.append({"time": time_sec, "original": text, "translation": ""})
    lines.sort(key=lambda item: item["time"])
    return lines


def distribute_plain_lyrics(plain_text: str, duration: float) -> list[dict[str, Any]]:
    raw_lines = [ln.strip() for ln in (plain_text or "").splitlines() if ln.strip()]
    if not raw_lines:
        return []
    safe_duration = duration if duration and duration > 10 else max(len(raw_lines) * 4.0, 60.0)
    # Deja un pequeño margen de intro y outro
    start = min(4.0, safe_duration * 0.04)
    end = max(start + 5.0, safe_duration * 0.94)
    step = (end - start) / max(len(raw_lines), 1)
    return [
        {
            "time": round(start + i * step, 2),
            "original": line,
            "translation": "",
        }
        for i, line in enumerate(raw_lines)
    ]


def fetch_song_info(video_id: str) -> dict[str, Any]:
    if video_id in _song_cache:
        return _song_cache[video_id]

    oembed_url = (
        "https://www.youtube.com/oembed?url="
        + urllib.parse.quote(f"https://www.youtube.com/watch?v={video_id}", safe="")
        + "&format=json"
    )
    data = http_get_json(oembed_url, timeout=10)
    raw_title = data.get("title", "")
    raw_author = data.get("author_name", "")
    clean_title, clean_artist = clean_title_and_artist(raw_title, raw_author)

    result = {
        "videoId": video_id,
        "rawTitle": raw_title,
        "rawAuthor": raw_author,
        "title": clean_title,
        "artist": clean_artist,
        "thumbnails": [
            f"https://i.ytimg.com/vi/{video_id}/maxresdefault.jpg",
            f"https://i.ytimg.com/vi/{video_id}/sddefault.jpg",
            data.get("thumbnail_url") or f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg",
            f"https://i.ytimg.com/vi/{video_id}/mqdefault.jpg",
        ],
    }
    _song_cache[video_id] = result
    return result


def score_candidate(
    item: dict[str, Any], target_title: str, target_artist: str, target_duration: float
) -> float:
    score = 0.0
    if item.get("syncedLyrics"):
        score += 100.0
    elif item.get("plainLyrics"):
        score += 35.0
    else:
        return -1000.0

    cand_title = (item.get("trackName") or "").lower()
    cand_artist = (item.get("artistName") or "").lower()
    t_title = (target_title or "").lower()
    t_artist = (target_artist or "").lower()

    # Coincidencia de artista
    if t_artist and (t_artist in cand_artist or cand_artist in t_artist):
        score += 40.0

    # Coincidencia de palabras del título
    title_words = [w for w in re.findall(r"[a-z0-9áéíóúñ]+", t_title) if len(w) > 1]
    if title_words:
        hits = sum(1 for w in title_words if w in cand_title)
        score += 45.0 * (hits / len(title_words))

    # Penalizar versiones en vivo / acústicas si el video no dice serlo
    if "live" in cand_title and "live" not in t_title:
        score -= 22.0
    if "acoustic" in cand_title and "acoustic" not in t_title:
        score -= 18.0
    if "short film" in cand_title and "short film" not in t_title:
        score -= 20.0

    # Cercanía de duración (muy útil para diferenciar versiones)
    cand_dur = item.get("duration")
    if target_duration > 0 and isinstance(cand_dur, (int, float)) and cand_dur > 0:
        diff = abs(float(cand_dur) - target_duration)
        if diff <= 3:
            score += 55.0
        elif diff <= 8:
            score += 35.0
        elif diff <= 20:
            score += 15.0
        elif diff > 60:
            score -= 35.0

    return score


def search_lrclib(query: str) -> list[dict[str, Any]]:
    url = "https://lrclib.net/api/search?" + urllib.parse.urlencode({"q": query})
    data = http_get_json(url, timeout=12)
    return data if isinstance(data, list) else []


def fetch_lyrics(title: str, artist: str, duration: float) -> dict[str, Any]:
    cache_key = f"{artist.lower().strip()}|{title.lower().strip()}|{int(round(duration / 5))}"
    if cache_key in _lyrics_cache:
        return _lyrics_cache[cache_key]

    # Consultas de más específica a más general
    base_title = re.sub(r"\([^)]*\)|\[[^\]]*\]", "", title).strip()
    queries = []
    if artist and title:
        queries.append(f"{artist} {title}")
    if title:
        queries.append(title)
    if artist and base_title and base_title.lower() != title.lower():
        queries.append(f"{artist} {base_title}")
    if base_title and base_title.lower() != title.lower():
        queries.append(base_title)

    best_item = None
    best_score = -9999.0
    seen_ids: set[Any] = set()

    for query in queries:
        try:
            items = search_lrclib(query)
        except Exception:
            continue
        for item in items:
            item_id = item.get("id")
            if item_id in seen_ids:
                continue
            seen_ids.add(item_id)
            s = score_candidate(item, title, artist, duration)
            if s > best_score:
                best_score = s
                best_item = item
        # Si ya encontramos un candidato sincronizado excelente, no seguimos pidiendo
        if best_item and best_item.get("syncedLyrics") and best_score >= 210:
            break

    if not best_item:
        result = {
            "found": False,
            "synced": False,
            "source": "lrclib",
            "trackName": title,
            "artistName": artist,
            "lyrics": [],
        }
        _lyrics_cache[cache_key] = result
        return result

    synced_raw = best_item.get("syncedLyrics") or ""
    plain_raw = best_item.get("plainLyrics") or ""
    parsed_lyrics = parse_lrc(synced_raw)
    is_synced = len(parsed_lyrics) > 0

    if not is_synced and plain_raw:
        item_dur = float(best_item.get("duration") or 0)
        parsed_lyrics = distribute_plain_lyrics(plain_raw, duration or item_dur)

    result = {
        "found": len(parsed_lyrics) > 0,
        "synced": is_synced,
        "source": "lrclib",
        "trackName": best_item.get("trackName") or title,
        "artistName": best_item.get("artistName") or artist,
        "duration": best_item.get("duration"),
        "lyrics": parsed_lyrics,
    }
    _lyrics_cache[cache_key] = result
    return result


class DedicationHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def send_json(self, payload: dict[str, Any], status: int = 200) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        params = urllib.parse.parse_qs(parsed.query)

        if parsed.path == "/api/song":
            raw_id = params.get("id", [""])[0]
            video_id = extract_video_id(raw_id)
            if not video_id:
                self.send_json({"error": "ID o enlace de YouTube inválido"}, status=400)
                return
            try:
                info = fetch_song_info(video_id)
                self.send_json(info)
            except urllib.error.HTTPError as exc:
                self.send_json({"error": f"YouTube respondió HTTP {exc.code}"}, status=502)
            except Exception as exc:
                self.send_json({"error": f"No se pudo leer el video: {exc}"}, status=502)
            return

        if parsed.path == "/api/lyrics":
            title = params.get("title", [""])[0].strip()
            artist = params.get("artist", [""])[0].strip()
            try:
                duration = float(params.get("duration", ["0"])[0] or "0")
            except ValueError:
                duration = 0.0

            if not title:
                self.send_json({"error": "Falta el título de la canción"}, status=400)
                return

            try:
                data = fetch_lyrics(title, artist, duration)
                self.send_json(data)
            except Exception as exc:
                self.send_json({"error": f"No se pudo buscar la letra: {exc}"}, status=502)
            return

        super().do_GET()

    def log_message(self, format: str, *args: Any) -> None:
        # Log limpio en consola
        sys.stderr.write("[server] %s - %s\n" % (self.address_string(), format % args))


def main() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", PORT), DedicationHandler)
    print(f"Servidor iniciado en http://localhost:{PORT}")
    print("Presiona Ctrl+C para detenerlo.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServidor detenido.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
