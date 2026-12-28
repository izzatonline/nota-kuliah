# Nota Kuliah: UI/UX audit

Audited on 2026-12-28 against `main` (42d227d), running locally with `npm run dev`.

**How it was checked.** I read the page and component code, then used the app in a browser at 1024×768 (desktop) and
375×812 (phone), in light and dark themes: landing page, an episode page and its tabs, the episode and series quiz, search,
Doa, Tokoh, Tempat and Simpanan. Contrast, text sizes and touch-target sizes were measured in the page, not estimated.

**Not checked.** Real phones, a screen reader, the installed PWA and offline reading, landscape, the sirah timeline dialog,
the print handout, the English notes, and load speed. Findings marked *(from code)* were read in the source but not
reproduced on screen.

## Summary

The reading experience itself is strong: the notes follow the video, dark mode is well done, search is fast, and the quiz
feedback is clear. The weak points are around it: **getting around the site on a phone, the order of the landing page,
the eleven-tab episode page, and text and buttons that are too small**. Fixing the first six items below would change how
the app feels more than any new feature.

| # | Finding | Where | Effort |
|---|---------|-------|--------|
| 1 | No way to reach the collections from the header on a phone, and no links between them on any screen | Landing, all catalogue pages | Medium |
| 2 | The series list is 5 screens down the landing page on a phone | Landing | Small |
| 3 | Eleven tabs in one scrolling row; the open tab is not in the URL | Episode | Medium |
| 4 | Text of 10 and 11 px everywhere; buttons of 28 to 32 px | Whole app | Small |
| 5 | No sign of which episodes you have read; a series has no page of its own | Sidebar, series | Medium |
| 6 | The same content shown two or three times on the desktop episode page | Episode | Small |
| 7 | A quiz in progress is lost without warning; "watch this part" leaves the app | Quiz | Small |
| 8 | Smaller items: labels, errors, empty states, headings, the timeline button | Various | Small each |

## 1. Navigation

**1.1 A phone has no menu.** On the landing page the links to Doa, Tokoh, Kitab, Ayat, Istilah and Tempat are hidden below
768 px (`hidden md:inline-flex` in [landing-page.tsx:186](../src/pages/landing-page.tsx:186)), and nothing replaces them. A
phone visitor has only search, saved, language and theme, and must scroll to the six cards near the bottom. Tempat is
hidden until 1280 px, so most laptops never show it either.

**1.2 Catalogue pages are dead ends.** `PageShell` ([page-shell.tsx](../src/components/page-shell.tsx)) has the logo,
search, saved, language and theme, and no links. From Tokoh the only way to Kitab is back through the home page. This is
true at every width.

**1.3 Five different top bars.** The landing page, `PageShell`, the Doa page (its own copy), the quiz page and the episode
page each build their header separately, so they drift: the quiz header has no search, only the landing page has the
collection links.

*Suggested fix.* One shared header component with the collection links, and on a phone either a menu sheet or a bottom
bar with four items (Utama, Siri, Koleksi, Simpanan). This removes 1.1, 1.2 and 1.3 together.

## 2. Landing page

**2.1 The order suits a first visit, not a return visit.** The page runs: hero, daily lesson, "Kenapa Nota Kuliah?",
latest, most watched, six collection cards, then the series. On a phone the series list starts 4,300 px down a 5,900 px
page. Most visits will be people coming back to keep reading. Move the series list to directly after the daily lesson,
and move "Kenapa Nota Kuliah?" to the bottom or drop it for visitors who already have a "continue" card.

**2.2 "Nota terbaru" is one card in a three-column grid**, with a heading and a badge that say the same thing. Show the
three latest, or fold the single card into the hero.

**2.3 Quizzes are not mentioned** except as a count on the series cards. With 85 quizzes this is the most hidden feature
on the site. A seventh card, or a line in the hero, would do.

**2.4 Four actions compete at the top**: continue, start with the latest, see all episodes, and the timeline. When the
continue card is shown, make it the only filled button and turn "Mula dengan nota terbaru" into an outline.

**2.5 The timeline button is the loudest thing on every screen it appears on.** Its gold light circles without stopping,
both in the hero and in the sidebar, where it out-shouts the episode list. Run the animation once on load or on hover.

## 3. Episode page

**3.1 Eleven tabs in one row.** At 1024 px three and a half are visible; on a phone two and a half. Kuiz is last, so a
reader must scroll the row to the end to find it. Options, from least to most work: a fade on the cut-off edge so the row
reads as scrollable; a "Lagi" menu holding the less-used tabs; or grouping Kitab, Tokoh, Tempat and Istilah under one
"Rujukan" tab, which brings the row down to seven.

**3.2 The open tab is not in the address.** After opening Dalil the URL is still `/sirah-impak-sosial/ep41`. A refresh
returns to Topik utama, the back button leaves the episode, and a copied link cannot point at a tab. Put it in the query
(`?tab=dalil`), as the item links already do with `?i=`.

**3.3 Desktop shows things twice.** The chapter list under the video and the default "Topik utama" tab are the same list
side by side. The episode title appears in the top bar, on the video and as the page heading, and at 1024 px two of those
are cut to "Bertemu…". Open on Ringkasan at desktop widths (the chapter list is already on the left), and drop the title
from the top bar when the heading is visible.

**3.4 The bell is unexplained.** It turns the "ustaz just mentioned…" toasts on and off, but it is an icon with a tooltip
only, and a bell usually means notifications from the site. A short label on first use, or moving it into the share/more
menu as "Papar sebutan semasa kuliah", would be clearer.

**3.5 The mind map is wider than its box** at 1024 px and the right-hand branches are cut off. It scrolls sideways
([mindmap.tsx:81](../src/components/mindmap.tsx:81)), but nothing shows that. Add an edge fade or a "fit" button.

**3.6 Episodes in the sidebar are buttons, not links** ([episode-list.tsx:108](../src/components/episode-list.tsx:108)).
They cannot be opened in a new tab or long-pressed to copy. Render them as links.

## 4. Progress and the series

**4.1 The app remembers what you opened, and does not show it.** `markVisited` and `saveTime` store every episode and its
position, but the sidebar shows only "Kuiz" and "Nota" badges. Since all 85 episodes now have notes, the "Nota" badge
says nothing. Replace it with reading state: not started, a thin progress bar, or a tick when finished.

**4.2 A series has no page.** `/sirah-impak-sosial` redirects straight into an episode. A simple series page (description,
"12 of 49 read", continue button, timeline, quiz, episode list) would give the landing cards somewhere to go and give
the reader a sense of the whole.

**4.3 Saved items and progress live in one browser.** The saved page says so, which is good. An export and import of one
file would let someone move from phone to laptop without accounts. Lower priority.

## 5. Readability and touch

**5.1 Small text.** The episode page had 172 pieces of text below 12 px on screen at once; the code has 35 uses of
`text-[10px]` and `text-[11px]`. These are timestamps, badges, counts and section labels. Readers of lecture notes
include older people on phones. Make 12 px the floor.

**5.2 Small buttons.** Measured on a phone: save and share on cards 28×28, the sidebar button 28×28, search and saved
32×32, previous and next chapter 32×32, the MS/EN switch 24 px tall. The usual minimum is 44. The padding can grow
without the icons growing.

**5.3 One contrast failure.** The gold "Kuiz" badge is 4.34:1 at 10 px (needs 4.5:1). Everything else measured passed in
both themes. Darken `--gold` slightly in the light theme or enlarge the badge text.

**5.4 No text-size control.** For long reading and Arabic text, a small A−/A+ control on the notes column (kept in the
browser like the theme) would help more readers than most features.

## 6. Quiz

**6.1 Leaving loses the round silently.** There is no check when a reader taps an episode in the sidebar, "Kembali ke
nota" or the back button mid-quiz *(from code: no guard in the quiz components)*. Ask before leaving once the first
answer is in, or keep the round in session storage.

**6.2 "Tonton bahagian ini" opens YouTube in a new tab.** The app's whole idea is notes beside the video. Link to the
episode page at that time (`/slug/ep?t=394`) instead, which already works for shared links.

**6.3 Hover looks like a selection on touch.** After tapping "Mula", the fourth answer was shaded because the pointer was
over it. On a phone a hover style stays after a tap, so an option can look chosen before anything is picked. Apply the
hover style only on devices that hover (`@media (hover: hover)`).

## 7. Smaller items

- **English labels in the Malay interface.** "Toggle Sidebar", "Close" and "More" are hard-coded in
  [sidebar.tsx:290](../src/components/ui/sidebar.tsx:290), `sheet.tsx` and `breadcrumb.tsx`. Screen-reader users hear
  them. Route them through `t()`.
- **Raw error text.** If notes fail to load, the page prints the exception message
  ([series-page.tsx:315](../src/pages/series-page.tsx:315)) with no retry. Show a plain sentence and a "Cuba lagi"
  button; offline is the likely cause.
- **Empty saved page has no next step.** It explains the star, but offers no link. Add "Buka nota terbaru".
- **The episode page has one heading.** Only the `h1`; the tab panels have none, so heading navigation finds nothing.
  Give each panel's title an `h2`.
- **No "skip to content" link**, which matters on the episode page where the sidebar comes first.
- **Tokoh A–Z row** is very small on a phone; let it scroll sideways with larger letters.
- **Repeated code.** The six collection cards on the landing page are one block pasted six times
  ([landing-page.tsx:289](../src/pages/landing-page.tsx:289)), and gold is written both as `text-gold` and as
  `text-[hsl(var(--gold))]`. Not visible to readers, but it is how the headers drifted apart.

## What works well

Keep these as they are.

- Notes that follow playback: the "sedang dibincang" card, the dot on tabs being discussed, and the mention toasts.
- Dark mode: every pairing measured passes contrast, and the map tiles are dimmed to match.
- Search: fast, grouped by kind, opens the exact card.
- Quiz feedback: right and wrong marked with words and icons as well as colour, with the explanation underneath.
- Honest labels: "Teks perlu disemak" on unverified hadith, "Daripada kuliah", and where saved items are kept.
- Audio mode and the resume card on a phone.
- Reduced-motion is respected throughout; every button has a name; the page language follows the MS/EN switch.

## Suggested order

**Step 1 was done on 2026-12-28** (branch `fix/ux-small-fixes`): 5.1, 5.2, 5.3, 6.2, 6.3, 2.5, the translated labels, the
notes error with a retry, and a link on the empty saved page. 
**Steps 2 and 3 were done on 2026-12-28** (branch `feat/landing-order-and-nav`): the landing page order (2.1 to 2.4) and
one shared header with a phone menu (section 1). The quiz page and the episode page keep their own top bars. 
**Step 4 was done on 2026-12-28** (branch `feat/episode-tabs`): the open tab is in the address (`?tab=`), Kitab, Tokoh,
Zaman sirah, Tempat and Istilah sit under one "Rujukan" tab (eleven tabs became seven), and wide screens open on
Ringkasan. 
**The first half of step 5 was done on 2026-12-28** (branch `feat/reading-progress`): the sidebar shows each episode's
reading state in place of the "Nota" badge (4.1). 
**The second half of step 5 was done on 2026-12-28** (branch `feat/series-page`): each series has its own page at
`/:slug` (4.2). 
**Step 6 was done on 2026-12-28** (branch `feat/text-size-and-quiz-resume`): a text-size control with three sizes (5.4),
and a quiz round that is kept and can be resumed instead of a warning on leaving (6.1). Every numbered step is now done.

**The smaller items were done on 2026-12-28** (branch `fix/audit-small-items`): a hidden `h2` for each tab panel, a skip
link, larger Tokoh letters on a phone, a label and an explanation for the bell (3.4), an edge fade on the mind map (3.5),
sidebar episodes as links (3.6), and export and import of saved cards, progress and quiz scores as one file (4.3).
Found on the way: the top bar and the search bars of the catalogue pages were meant to stay in view and did not, because
the page wrapper had `overflow-y-auto`. That is fixed too. Nothing from this audit is open.

1. **A day of small fixes:** text floor of 12 px and 44 px targets (5.1, 5.2), gold contrast (5.3), translated labels,
   error and empty states, hover on touch (6.3), quiz link (6.2), calm the timeline button (2.5).
2. **Landing reorder** (2.1 to 2.4): mostly moving existing sections.
3. **Shared header with phone navigation** (section 1).
4. **Tabs:** URL state first (3.2), then reduce or group (3.1), then the desktop default (3.3).
5. **Reading progress in the sidebar, then a series page** (4.1, 4.2).
6. **Text-size control** (5.4) and quiz leave guard (6.1).
