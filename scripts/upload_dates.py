"""Fill in each episode's `uploadedAt` and each series' `channelUrl` in public/series/<slug>/index.json.

Usage: python3 scripts/upload_dates.py [slug ...] [--force]

Both values come from YouTube's own metadata for the video, read with yt-dlp (nothing is downloaded). They feed the
video structured data scripts/prerender.mjs writes: Google asks for uploadDate and for the creator's address.
Episodes that already have a date are skipped unless --force is given. scripts/pipeline.py records the same values
for a new episode, so this is for older episodes and for ones scripts/build_index.py has just listed.
"""
import argparse
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from pipeline import need, uploaded_at, video_info

SERIES = Path(__file__).resolve().parent.parent / "public/series"


def fill(slug, force=False, fetch=video_info):
    """Returns how many episodes were filled in. Stops if the videos of one series sit on different channels."""
    path = SERIES / slug / "index.json"
    index = json.loads(path.read_text())
    todo = [e for e in index["episodes"] if force or not e.get("uploadedAt")]
    if not todo and index["series"].get("channelUrl"):
        return 0
    # The channel address has to come from a video, so read at least one.
    with ThreadPoolExecutor(4) as pool:
        infos = list(pool.map(lambda e: fetch(e["youtubeId"]), todo or index["episodes"][:1]))
    channels = {i.get("channel_url") for i in infos} - {None}
    known = index["series"].get("channelUrl")
    if len(channels | ({known} if known else set())) > 1:
        raise SystemExit(f"{slug}: videos are on more than one channel, set series.channelUrl by hand: {sorted(channels)}")
    filled = 0
    for e, info in zip(todo, infos):
        when = uploaded_at(info)
        if when is None:
            print(f"{slug}/{e['id']}: YouTube gave no upload date")
            continue
        # Put the date beside the other facts about the video, before the notes fields.
        entry = {}
        for k, v in e.items():
            if k != "uploadedAt":
                entry[k] = v
            if k == "views":
                entry["uploadedAt"] = when
        entry.setdefault("uploadedAt", when)
        e.clear()
        e.update(entry)
        filled += 1
    if channels and not known:
        series = {}
        for k, v in index["series"].items():
            series[k] = v
            if k == "playlist":
                series["channelUrl"] = channels.pop()
        index["series"] = series
    path.write_text(json.dumps(index, ensure_ascii=False, indent=1))
    return filled


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("slugs", nargs="*")
    ap.add_argument("--force", action="store_true", help="read the date again for episodes that already have one")
    args = ap.parse_args()
    need("yt-dlp", "brew install yt-dlp")
    for slug in args.slugs or json.loads((SERIES / "index.json").read_text())["series"]:
        print(f"{slug}: {fill(slug, args.force)} upload dates filled in")
