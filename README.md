# Nota Kuliah

Notes you read while you listen. Open a lecture from YouTube next to a page that shows what the speaker is
discussing right now: topics, dalil, books and scholars mentioned, where it sits in the Prophet's life, lessons, and a
mind map. Every timestamp in the notes jumps the embedded YouTube player to that moment.

The first series is **Sirah Impak Sosial** by Ustaz Azlan Shah NK.

## Principles

- **Notes only.** The app never hosts or redistributes a speaker's audio or transcript. Lectures play from YouTube's own
  embedded player, so views and ads still go to the channel.
- **Transcripts are scratch work.** They stay in `private/` (git-ignored) and exist only to generate notes.
- **Say where things come from.** Quran text and translation come from a Quran source. Hadith text that has not been
  verified is flagged. Anything that is not from the lecture, such as suggested reading, is labelled.
- Please get the speaker's blessing before publishing notes for their lectures publicly.

## Run the app

```bash
npm install
npm run dev
```

Pages: `/` is the landing page, `/<series>` opens a series at its newest notes, `/<series>/<episode>` opens one episode, for
example `/sirah-impak-sosial/ep41`. The app reads `public/series/index.json` (list of series),
`public/series/<series>/index.json` (episodes) and `public/series/<series>/<ep>/notes.json` (the notes). `npm run dev` and `npm run build` first run `npm run search-index`, which writes `public/search/<lang>.json` (generated, not committed) for the Cmd/Ctrl+K search; after editing notes while the dev server runs, run it again. When you deploy,
the host must serve `index.html` for unknown paths (a single-page-app rewrite). `public/_redirects` covers Cloudflare Pages (the site is hosted there).

## Add an episode

One command turns a YouTube lecture into notes:

```bash
python3 scripts/pipeline.py run https://www.youtube.com/watch?v=VIDEO_ID
```

For another series add `--series-slug my-series --series "My Series"`. Work files go to `private/<series>/<ep>/`.

| Stage        | What happens                                                                                 |
| ------------ | -------------------------------------------------------------------------------------------- |
| `fetch`      | Downloads the audio (`yt-dlp`) and converts it (`ffmpeg`). Audio is deleted after step 2.    |
| `transcribe` | Whisper large-v3 (`whisper.cpp`) with a check for repetition loops and gaps. Retries in chunks. |
| `draft`      | Writes the prompt (`scripts/prompts/notes.md` plus the transcript). You ask Claude in the app to write the notes JSON from it. |
| `build`      | Looks up each quote to get an exact timestamp, fetches Quran text, validates, writes the notes. |

The `draft` stage needs no CLI and no API key. The pipeline stops after writing `private/<ep>/draft.prompt.md` and tells you
what to say to Claude in the app (or use the `add-episode` skill in this repo to do the whole flow in one go):

> Write private/sirah-impak-sosial/ep42/draft.json from private/sirah-impak-sosial/ep42/draft.prompt.md

Then run `python3 scripts/pipeline.py build ep42`. Claude never writes timestamps. It quotes the transcript and the build
step finds the time, so a quote that cannot be found is reported instead of silently producing a wrong timestamp.

For hands-off automation you can use `--backend claude-cli`, which calls `claude -p`.

Each stage can run alone (`fetch`, `transcribe`, `draft`, `build`), and finished stages are skipped. Useful flags:
`--force` to redo a stage, `--backend claude-cli` to automate the notes step, `--out file.json` to write somewhere else without
touching the index, `--strict` to fail on any warning, `--keep-audio` to keep the audio.

### Requirements

```bash
brew install yt-dlp ffmpeg whisper-cpp   # macOS
python3 scripts/pipeline.py model        # downloads the Whisper model (about 3 GB) to ~/.cache/nota-kuliah
```

Python 3.9 or newer, standard library only. To write the notes you need any Claude you can chat with.

### Add or refresh a series

This also records YouTube view counts, which the landing page uses for "most watched".


```bash
python3 scripts/build_index.py sirah-impak-sosial "https://www.youtube.com/playlist?list=PLAYLIST_ID"
```

A playlist listing has no upload dates. The episode pages give Google each video's upload date and the channel's address
(video structured data), so fill them in afterwards. They come from YouTube's own metadata, read with `yt-dlp`:

```bash
python3 scripts/upload_dates.py          # every series; only episodes that have no date yet
```


## Add a quiz

Every episode has a quiz next to its notes: `public/series/<series>/<ep>/quiz.json` (Malay) and an optional `quiz.en.json`
overlay (English text only, keyed by id, like `notes.en.json`). Questions are written from the episode's `notes.json`, never from
the transcript. The series quiz needs no extra file: it draws from the episode quizzes.

1. Write 8 to 12 questions: mostly `mcq`, a few `tf`, one `order` or `match`, and one or two application questions. Each question
   has a `source` such as `lessons:l2` or `glossary:g1` so it traces back to the notes, and a `t` (seconds) that links to the lecture.
2. Do not ask about a hadith that is `verified: false`. For an episode with a `careNote`, ask about the lessons only.
3. Check it: `python3 scripts/quiz.py check <series>/<ep>` (omit the argument to check every quiz). The English overlay is checked too.
   `python3 scripts/quiz.py skeleton <series>/<ep>` prints the Malay text to translate.
4. Set `hasQuiz` in the series index: `python3 scripts/quiz.py index <series>`.
5. Commit one episode per commit: `feat(quiz): add Ep N quiz for <series>`.

The full design is in [docs/QUIZ_PLAN.md](docs/QUIZ_PLAN.md).

## Review before publishing

The pipeline gives a good draft, not a finished work. Before sharing notes, read them against the video, check the
hadith entries marked "Teks perlu disemak" (run `python3 scripts/hadith_checklist.py` to list them all in
[docs/hadith-review.md](docs/hadith-review.md)), and check any numbers or statistics the speaker quoted.

## English notes

An episode's English notes live in `notes.en.json` beside `notes.json`. It holds only translated text, keyed by the same
ids, so a translation can never change a timestamp, Arabic text or source. Quran translations stay as fetched.
`python3 scripts/english_notes.py skeleton ep5` prints the text to translate and
`python3 scripts/english_notes.py check` validates every overlay. Episodes without one show Malay, with a notice.

## Project layout

```
src/                 React app (Vite, React Router, Tailwind, shadcn/ui)
scripts/pipeline.py  the pipeline
scripts/prompts/     the prompt that tells Claude what notes to write
public/series/       series list, one index.json per series, one notes.json per episode, optional notes.en.json (published)
data/quran-cache.json  Quran text fetched so far (public text)
private/             audio and transcripts, per series (git-ignored)
```

See [ROADMAP.md](ROADMAP.md) for what is planned and [CONTRIBUTING.md](CONTRIBUTING.md) for how to help, including the commit message style (Conventional Commits).
