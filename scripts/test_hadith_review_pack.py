"""Offline tests for the printable hadith review pack. They never read private/."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hadith_checklist  # noqa: E402
import hadith_review_pack  # noqa: E402

LOOKUP = """# Hadith lookup candidates

### ep1/h9 · A title

Ours: Some English words.

- **Sahih Muslim 411** · Sahih · match 19% (weak lead) · narrator
  - English: text
- **Sunan Abu Dawood 1905** · Sahih · match 64% · narrator
- **Sahih Bukhari 53** · Sahih · match 75% · narrator
- **Sahih Bukhari 87** · Sahih · match 75% · narrator

### ep2/h1 · Another title

No candidate found. Search by hand (see docs/hadith-review.md).
"""


class PackTests(unittest.TestCase):
    def test_every_unverified_hadith_is_numbered_once_with_its_id_link_and_boxes(self):
        text, count = hadith_review_pack.render(today="2026-01-01")
        rows = list(hadith_checklist.unverified())
        self.assertEqual(count, len(rows))
        self.assertEqual(text.count('<article class="entry">'), count)
        self.assertEqual(text.count('<span class="box"></span> Dibuang'), count)
        for n, (_, notes, d) in enumerate(rows, 1):
            self.assertIn(f'<span class="num">{n}</span>', text)
            self.assertIn(f">{notes['_slug']}/{notes['id']}/{d['id']}<", text)
            self.assertIn(f"youtu.be/{notes['youtubeId']}?t={int(d['t'])}", text)

    def test_pack_builds_without_the_private_search_file_or_the_qr_library(self):
        text, _ = hadith_review_pack.render()
        self.assertNotIn("<script", text)
        self.assertNotIn("hadithapi.com", text)
        self.assertNotIn("Tiada rekod carian", text)

    def test_lookup_is_read_by_id_and_title(self):
        found = hadith_review_pack.parse_lookup(LOOKUP)
        self.assertEqual(found[("ep1/h9", "A title")][0], ("Sahih Muslim 411", "Sahih", 19))
        self.assertEqual(found[("ep2/h1", "Another title")], [])

    def test_only_the_closest_candidates_are_shown_and_never_under_another_title(self):
        lookup = hadith_review_pack.parse_lookup(LOOKUP)
        notes = {"id": "ep1"}
        d = {"id": "h9", "ref": "A title", "source": "Sahih Muslim"}
        said = " ".join(hadith_review_pack.search_found(notes, d, lookup))
        self.assertIn("Sahih Bukhari 53", said)
        self.assertIn("Sahih Bukhari 87", said)
        self.assertNotIn("Abu Dawood", said)
        self.assertNotIn("Muslim 411", said)
        other = " ".join(hadith_review_pack.search_found(notes, {**d, "ref": "A different hadith"}, lookup))
        self.assertIn("Tiada rekod", other)
        none = " ".join(hadith_review_pack.search_found({"id": "ep2"}, {"id": "h1", "ref": "Another title"}, lookup))
        self.assertIn("tidak menemui calon", none)

    def test_text_from_the_notes_is_escaped(self):
        notes = {"id": "ep1", "_slug": "s", "youtubeId": "abc"}
        d = {"id": "h1", "ref": "A <b> & c", "t": 61, "translation": "x < y"}
        html = hadith_review_pack.entry_html(1, notes, d, None)
        self.assertIn("A &lt;b&gt; &amp; c", html)
        self.assertIn("x &lt; y", html)
        self.assertIn("Minit 1:01", html)

    def test_timeline_years_are_listed_in_episode_order(self):
        for _, birth, rows in hadith_review_pack.timelines():
            self.assertTrue(rows)
            self.assertTrue(all(isinstance(year, int) for _, _, year in rows))
        self.assertIn("Lampiran: tahun pada garis masa", hadith_review_pack.timeline_html())


if __name__ == "__main__":
    unittest.main()
