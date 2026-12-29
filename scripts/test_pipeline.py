"""Offline tests for the notes pipeline.

Run: python3 -m unittest discover -s scripts -p "test_*.py" -v

They cover the parts that decide whether notes can be trusted: finding timestamps from quotes,
spotting a broken transcript, and assembling notes. Nothing here touches the network.
"""
import json
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parent))
import pipeline  # noqa: E402


def segs(*items):
    """items are (start_seconds, text); each segment lasts 2 seconds."""
    return [(s, s + 2.0, t) for s, t in items]


TRANSCRIPT = segs(
    (0, "Alhamdulillah segala puji"),
    (10, "Kemudian Nabi SAW sampai ke Sidratul Muntaha"),
    (20, "Jibril AS tidak boleh melepasi had"),
    (30, "Aku mohon dengan semua nama yang kau miliki"),
    (120, "Sidratul Muntaha disebut sekali lagi di sini"),
)


class LocatorTests(unittest.TestCase):
    def setUp(self):
        self.loc = pipeline.Locator(TRANSCRIPT)

    def test_exact_quote_gives_its_time(self):
        self.assertEqual(self.loc.find("x", "Jibril AS tidak boleh melepasi", "0:20"), 20)

    def test_punctuation_and_case_are_ignored(self):
        self.assertEqual(self.loc.find("x", "jibril, AS tidak boleh MELEPASI had!", None), 20)

    def test_repeated_quote_uses_the_hint_to_pick_the_right_one(self):
        self.assertEqual(self.loc.find("x", "Sidratul Muntaha", "2:00"), 120)
        self.assertEqual(self.loc.find("x", "Sidratul Muntaha", "0:10"), 10)

    def test_single_letter_cannot_match_inside_a_word(self):
        # a one-word quote is ignored and the hint is used instead
        self.assertEqual(self.loc.find("x", "x", "0:30"), 30)
        self.assertTrue(any("shorter than 2 words" in how for _, _, how in self.loc.report))

    def test_fuzzy_match_near_the_hint_recovers_a_typo(self):
        t = self.loc.find("x", "Jibril AS tidak boleh melepasi hadd", "0:20")
        self.assertEqual(t, 20)
        self.assertTrue(any("fuzzy" in how for _, _, how in self.loc.report))

    def test_missing_quote_falls_back_to_the_hint_and_is_reported(self):
        self.assertEqual(self.loc.find("x", "kata yang tiada langsung", "0:45"), 45)
        self.assertTrue(any("used approx" in how for _, _, how in self.loc.report))

    def test_no_quote_and_no_hint_gives_nothing(self):
        self.assertIsNone(self.loc.find("x", None, None))


class TranscriptCheckTests(unittest.TestCase):
    def test_a_healthy_transcript_passes(self):
        good = segs(*[(i * 5, f"ayat nombor {i} dibincangkan") for i in range(100)])
        self.assertEqual(pipeline.check_transcript(good, 500), [])

    def test_a_repetition_loop_is_flagged(self):
        loop = segs((0, "mula"), *[(i * 3, "Jauh lebih bosan daripada diri sendiri.") for i in range(1, 60)])
        problems = pipeline.check_transcript(loop, 190)
        self.assertTrue(any("repeats" in p for p in problems))

    def test_a_transcript_that_stops_early_is_flagged(self):
        short = segs(*[(i * 5, f"baris {i} yang berbeza") for i in range(20)])
        self.assertTrue(any("only reaches" in p for p in pipeline.check_transcript(short, 1000)))

    def test_a_long_silence_is_flagged(self):
        gap = segs((0, "satu"), (10, "dua"), (400, "tiga"), (410, "empat"))
        self.assertTrue(any("gap" in p for p in pipeline.check_transcript(gap, 420)))


class MisreadCapitalITests(unittest.TestCase):
    def test_puts_back_the_capital_i(self):
        self.assertEqual(pipeline.fix_misread_i("(laitu) kebiasaan aman"), ("(Iaitu) kebiasaan aman", ["laitu"]))
        self.assertEqual(pipeline.fix_misread_i("yatim piatu, lalu la memberikan"), ("yatim piatu, lalu Ia memberikan", ["la"]))
        self.assertEqual(pipeline.fix_misread_i("lalah Tuhan Nabi lbrahim"), ("Ialah Tuhan Nabi Ibrahim", ["lalah", "lbrahim"]))

    def test_leaves_real_words_alone(self):
        for text in ("lalu lain lagi, laki-laki yang lalai", "la'nat", "Allah, malaikat dan kalam", "Ia berkata: Iaitu"):
            self.assertEqual(pipeline.fix_misread_i(text), (text, []))

    def test_the_stored_translations_have_no_misread_capital_i(self):
        cache = json.loads(pipeline.QURAN_CACHE.read_text())
        bad = {ref: found for ref, v in cache.items() if (found := pipeline.fix_misread_i(v["translation"])[1])}
        self.assertEqual(bad, {})


class HelperTests(unittest.TestCase):
    def test_video_id_from_a_url_and_a_bare_id(self):
        self.assertEqual(pipeline.video_id("https://www.youtube.com/watch?v=NszXGwmnv-I&list=PL1"), "NszXGwmnv-I")
        self.assertEqual(pipeline.video_id("https://youtu.be/NszXGwmnv-I"), "NszXGwmnv-I")
        self.assertEqual(pipeline.video_id("NszXGwmnv-I"), "NszXGwmnv-I")

    def test_clean_title_drops_series_and_speaker_parts(self):
        raw = "Ep 42: Solat Teras Keseimbangan Hidup | Sirah Impak Sosial | Ustaz Azlan Shah NK"
        self.assertEqual(pipeline.clean_title(raw), "Solat Teras Keseimbangan Hidup")

    def test_clean_title_drops_the_kanak_kanak_suffix_and_series_names(self):
        self.assertEqual(pipeline.clean_title("Ep 4 | Kelahiran dan Penyusuan Nabi Muhammad SAW (Kanak-kanak)"), "Kelahiran dan Penyusuan Nabi Muhammad SAW")
        self.assertEqual(pipeline.clean_title("Ep 1 | Serangan Tentera Bergajah | Sirah Nabi Muhammad SAW (Kanak-kanak)"), "Serangan Tentera Bergajah")
        self.assertEqual(pipeline.clean_title("Ep 23: Kisah Hamzah RA Memeluk Islam | Siri Sirah Kanak-kanak | Ustaz Azlan Shah NK"), "Kisah Hamzah RA Memeluk Islam")

    def test_clean_title_keeps_every_part_of_an_unnumbered_episode(self):
        raw = "Prolog | Sirah Impak Sosial | Kehidupan Nabi Muhammad SAW"
        self.assertEqual(pipeline.clean_title(raw), "Prolog: Kehidupan Nabi Muhammad SAW")
        self.assertEqual(pipeline.clean_title("Prolog"), "Prolog")

    def test_surah_lectures_keep_their_subtitle_and_get_an_id_from_the_surah(self):
        self.assertEqual(pipeline.clean_title("Ep 2: Surah Al-Hujurat | Sempadan Privasi & Maruah | Ustaz Azlan Shah NK"), "Surah Al-Hujurat: Sempadan Privasi & Maruah")
        raw = "Surah Al-Balad: Pedoman Al-Quran Hadapi Krisis | Tadabbur Impak Sosial | Ustaz Azlan Shah NK"
        self.assertEqual(pipeline.clean_title(raw), "Surah Al-Balad: Pedoman Al-Quran Hadapi Krisis")
        self.assertEqual(pipeline.episode_id(raw, "MXICObpYdhg"), "al-balad")
        self.assertEqual(pipeline.episode_id("Surah Al-Ma’un: Krisis Ibadah", "x"), "al-maun")
        self.assertEqual(pipeline.episode_id("Ep 2: Surah Al-Hujurat | X", "x"), "ep2")
        self.assertEqual(pipeline.episode_id("Prolog | Sirah", "abc"), "prolog-abc")

    def test_strip_bismillah_only_from_the_first_verse_of_other_surahs(self):
        bismillah = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ"
        self.assertEqual(pipeline.strip_bismillah("112:1", bismillah + " قُلْ هُوَ ٱللَّهُ أَحَدٌ"), "قُلْ هُوَ ٱللَّهُ أَحَدٌ")
        # the API spells it with a shadda before some surahs
        self.assertEqual(pipeline.strip_bismillah("97:1", "بِّسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ إِنَّآ أَنزَلْنَٰهُ"), "إِنَّآ أَنزَلْنَٰهُ")
        self.assertEqual(pipeline.strip_bismillah("1:1", bismillah), bismillah)
        self.assertEqual(pipeline.strip_bismillah("9:1", "بَرَآءَةٌ مِّنَ ٱللَّهِ"), "بَرَآءَةٌ مِّنَ ٱللَّهِ")
        self.assertEqual(pipeline.strip_bismillah("27:30", "إِنَّهُۥ مِن سُلَيْمَٰنَ"), "إِنَّهُۥ مِن سُلَيْمَٰنَ")

    def test_extract_json_handles_fences_and_chatter(self):
        self.assertEqual(pipeline.extract_json('```json\n{"a": 1}\n```'), {"a": 1})
        self.assertEqual(pipeline.extract_json('Berikut notanya: {"a": 2} selesai'), {"a": 2})
        with self.assertRaises(ValueError):
            pipeline.extract_json("tiada json di sini")

    def test_blocks_text_marks_blocks_with_minutes_and_seconds(self):
        text = pipeline.blocks_text(segs((0, "satu"), (50, "dua"), (3725, "tiga")))
        self.assertEqual(text.splitlines()[0], "[0:00] satu")
        self.assertTrue(text.splitlines()[-1].startswith("[62:05]"))


class ListGapTests(unittest.TestCase):
    NAMED = segs(
        (0, "Nabi bertemu dengan 6 orang pemuda"),
        (4, "As'ad Ibn Zurarah, Auf Ibn Harith, Rafi' Ibn Malik"),
        (8, "Qutbah, Uqbah dan Jabir bin Abdillah bin Ri'ab"),
    )

    def test_warns_when_a_counted_list_of_names_is_only_partly_in_the_notes(self):
        warnings = pipeline.list_gaps(self.NAMED, [{"t": 4}, {"t": 8}])
        self.assertEqual(len(warnings), 1)
        self.assertIn("only 2", warnings[0])

    def test_quiet_when_every_named_person_is_in_the_notes(self):
        self.assertEqual(pipeline.list_gaps(self.NAMED, [{"t": 4}] * 6), [])

    def test_a_bare_count_without_names_is_ignored(self):
        self.assertEqual(pipeline.list_gaps(segs((0, "Kita baru enam orang sahaja"), (5, "dan teruskan")), []), [])


class AssembleTests(unittest.TestCase):
    """The draft-to-notes step, with the Quran lookup replaced so no network is needed."""

    QURAN = {
        "53:9": {"surah": "An-Najm", "surahArabic": "x", "ayah": 9, "arabic": "فَكَانَ قَابَ قَوْسَيْنِ", "translation": "terjemahan"},
    }

    def setUp(self):
        self.original_fetch = pipeline.fetch_quran
        pipeline.fetch_quran = lambda refs: {r: self.QURAN[r] for r in refs if r in self.QURAN}
        self.meta = {"id": "ep9", "youtubeId": "abcdefghijk", "number": 9, "title": "Ujian", "duration": 200}
        self.args = SimpleNamespace(speaker="Ustaz", series="Siri")
        self.loc = pipeline.Locator(TRANSCRIPT)

    def tearDown(self):
        pipeline.fetch_quran = self.original_fetch

    def draft(self, **extra):
        base = {
            "summary": "ringkasan", "keyPoints": ["a", "b", "c"],
            "chapters": [{"title": "Satu", "summary": "s", "at": "Alhamdulillah segala puji", "approx": "0:00"}],
            "dalil": [], "books": [], "suggested": [], "people": [], "lessons": [], "glossary": [],
            "sirah": {"era": "e", "summary": "s", "events": []},
            "mindmap": {"label": "akar", "detail": "d", "at": "Alhamdulillah segala puji", "approx": "0:00", "children": []},
        }
        base.update(extra)
        return base

    def test_quran_items_get_exact_text_from_the_source_not_the_draft(self):
        d = self.draft(dalil=[{"kind": "quran", "quran": "53:9", "context": "c", "at": "Jibril AS tidak boleh", "approx": "0:20"}])
        notes, _ = pipeline.assemble(d, self.meta, self.loc, self.args)
        verse = notes["dalil"][0]
        self.assertEqual(verse["arabic"], self.QURAN["53:9"]["arabic"])
        self.assertTrue(verse["verified"])
        self.assertEqual(verse["t"], 20)

    def test_unknown_quran_reference_is_dropped_with_a_warning(self):
        d = self.draft(dalil=[{"kind": "quran", "quran": "99:999", "context": "c", "at": "Jibril AS tidak boleh", "approx": "0:20"}])
        notes, warnings = pipeline.assemble(d, self.meta, self.loc, self.args)
        self.assertEqual(notes["dalil"], [])
        self.assertTrue(any("99:999" in w for w in warnings))

    def test_same_verse_twice_keeps_the_first_mention(self):
        item = {"kind": "quran", "quran": "53:9", "context": "c"}
        d = self.draft(dalil=[{**item, "at": "Sidratul Muntaha disebut sekali lagi", "approx": "2:00"},
                              {**item, "at": "Jibril AS tidak boleh", "approx": "0:20"}])
        notes, warnings = pipeline.assemble(d, self.meta, self.loc, self.args)
        self.assertEqual(len(notes["dalil"]), 1)
        self.assertEqual(notes["dalil"][0]["t"], 20)
        self.assertTrue(any("listed twice" in w for w in warnings))

    def test_hadith_is_never_marked_verified(self):
        d = self.draft(dalil=[{"kind": "hadith", "ref": "Hadis", "translation": "t", "context": "c",
                               "at": "Jibril AS tidak boleh", "approx": "0:20"}])
        notes, _ = pipeline.assemble(d, self.meta, self.loc, self.args)
        self.assertFalse(notes["dalil"][0]["verified"])
        self.assertEqual(notes["dalil"][0]["narrator"], "Tidak disebut dalam kuliah")

    def test_dua_keys_are_kept_and_a_new_one_is_reported(self):
        d = self.draft(dalil=[
            {"kind": "quran", "quran": "53:9", "context": "c", "dua": "yunus", "at": "Jibril AS tidak boleh", "approx": "0:20"},
            {"kind": "hadith", "ref": "Doa baru", "translation": "t", "context": "c", "dua": "doa-baru",
             "at": "Sidratul Muntaha disebut sekali lagi", "approx": "2:00"},
            {"kind": "hadith", "ref": "Bukan doa", "translation": "t", "context": "c", "at": "Kemudian Nabi SAW sampai", "approx": "0:10"},
        ])
        notes, warnings = pipeline.assemble(d, self.meta, self.loc, self.args)
        self.assertEqual([x.get("dua") for x in notes["dalil"]], [None, "yunus", "doa-baru"])
        self.assertTrue(all("_i" not in x for x in notes["dalil"]))
        self.assertTrue(any("doa-baru" in w and "data/duas.json" in w for w in warnings))
        self.assertFalse(any("'yunus'" in w for w in warnings))

    def test_person_keys_are_kept_and_a_new_one_is_reported(self):
        known = next(iter(pipeline.known_people()))
        d = self.draft(people=[
            {"name": "Satu", "person": known, "role": "r", "context": "c", "at": "Jibril AS tidak boleh", "approx": "0:20"},
            {"name": "Dua", "person": "orang-baru", "role": "r", "context": "c", "at": "Kemudian Nabi SAW sampai", "approx": "0:10"},
            {"name": "Tiga", "role": "r", "context": "c", "at": "Aku mohon dengan semua nama", "approx": "0:30"},
        ])
        notes, warnings = pipeline.assemble(d, self.meta, self.loc, self.args)
        self.assertEqual({p["name"]: p.get("person") for p in notes["people"]}, {"Satu": known, "Dua": "orang-baru", "Tiga": None})
        self.assertTrue(any("orang-baru" in w and "data/people.json" in w for w in warnings))
        self.assertFalse(any(repr(known) in w for w in warnings))

    def test_book_keys_are_kept_and_a_new_one_is_reported(self):
        known = next(iter(pipeline.known_books()))
        d = self.draft(books=[
            {"title": "Satu", "book": known, "kind": "Buku", "context": "c", "at": "Jibril AS tidak boleh", "approx": "0:20"},
            {"title": "Dua", "book": "buku-baru", "kind": "Buku", "context": "c", "at": "Kemudian Nabi SAW sampai", "approx": "0:10"},
            {"title": "Tiga", "kind": "Buku", "context": "c", "at": "Aku mohon dengan semua nama", "approx": "0:30"},
        ], suggested=[{"title": "Empat", "book": known, "kind": "Buku", "context": "c"}])
        notes, warnings = pipeline.assemble(d, self.meta, self.loc, self.args)
        self.assertEqual({b["title"]: b.get("book") for b in notes["books"]}, {"Satu": known, "Dua": "buku-baru", "Tiga": None, "Empat": known})
        self.assertEqual(list(notes["books"][0])[:3], ["id", "title", "book"])
        self.assertTrue(any("buku-baru" in w and "data/books.json" in w for w in warnings))
        self.assertFalse(any(repr(known) in w for w in warnings))

    def test_place_keys_are_kept_and_a_new_one_is_reported(self):
        known = next(iter(pipeline.known_places()))
        d = self.draft(places=[
            {"name": "Satu", "place": known, "context": "c", "at": "Jibril AS tidak boleh", "approx": "0:20"},
            {"name": "Dua", "place": "tempat-baru", "context": "c", "at": "Kemudian Nabi SAW sampai", "approx": "0:10"},
            {"name": "Tiga", "context": "c", "at": "Aku mohon dengan semua nama", "approx": "0:30"},
        ])
        notes, warnings = pipeline.assemble(d, self.meta, self.loc, self.args)
        self.assertEqual({p["name"]: p.get("place") for p in notes["places"]}, {"Satu": known, "Dua": "tempat-baru", "Tiga": None})
        self.assertEqual([p["id"] for p in notes["places"]], ["pl2", "pl1", "pl3"])  # in lecture order, ids as drafted
        self.assertTrue(any("tempat-baru" in w and "data/places.json" in w for w in warnings))
        self.assertFalse(any(repr(known) in w for w in warnings))
        self.assertNotIn("places", pipeline.assemble(self.draft(), self.meta, self.loc, self.args)[0])

    def test_first_chapter_always_starts_at_zero_and_the_last_ends_at_the_duration(self):
        d = self.draft(chapters=[
            {"title": "A", "summary": "", "at": "Kemudian Nabi SAW sampai", "approx": "0:10"},
            {"title": "B", "summary": "", "at": "Aku mohon dengan semua nama", "approx": "0:30"},
        ])
        notes, _ = pipeline.assemble(d, self.meta, self.loc, self.args)
        self.assertEqual(notes["chapters"][0]["start"], 0)
        self.assertEqual(notes["chapters"][0]["end"], 30)
        self.assertEqual(notes["chapters"][-1]["end"], self.meta["duration"])

    def test_care_note_text_comes_from_the_reviewed_file_only(self):
        notes, _ = pipeline.assemble(self.draft(careNote=True), self.meta, self.loc, self.args)
        reviewed = json.loads(pipeline.CARE_NOTE.read_text())
        self.assertEqual(notes["careNote"], reviewed)
        plain, _ = pipeline.assemble(self.draft(), self.meta, self.loc, self.args)
        self.assertNotIn("careNote", plain)


class VideoDataTests(unittest.TestCase):
    """The upload date and channel address that the video structured data needs (scripts/prerender.mjs)."""

    def test_uploaded_at_is_iso_8601_in_utc(self):
        self.assertEqual(pipeline.uploaded_at({"timestamp": 1726050069, "upload_date": "20240911"}), "2024-09-11T10:21:09+00:00")

    def test_uploaded_at_falls_back_to_the_day_and_never_makes_one_up(self):
        self.assertEqual(pipeline.uploaded_at({"upload_date": "20240911"}), "2024-09-11")
        self.assertIsNone(pipeline.uploaded_at({}))
        self.assertIsNone(pipeline.uploaded_at({"upload_date": "NA"}))

    def test_every_episode_has_an_upload_date_and_every_series_a_channel(self):
        from datetime import datetime
        series = Path(__file__).resolve().parent.parent / "public/series"
        for slug in json.loads((series / "index.json").read_text())["series"]:
            index = json.loads((series / slug / "index.json").read_text())
            self.assertRegex(index["series"].get("channelUrl", ""), r"^https://www\.youtube\.com/", slug)
            for e in index["episodes"]:
                with self.subTest(f"{slug}/{e['id']}"):
                    self.assertIn("uploadedAt", e, "run python3 scripts/upload_dates.py")
                    self.assertIsNotNone(datetime.fromisoformat(e["uploadedAt"]).tzinfo)


if __name__ == "__main__":
    unittest.main()
