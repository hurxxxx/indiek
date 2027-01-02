# indiek

**Music from Korea, worth sharing.**

An independent music magazine introducing Korean musicians to listeners around the world. New artists and songs join a selection that follows personal taste across genres, labels and levels of fame.

[Visit indiek.com](https://indiek.com)

## Features

- Reported song stories and listening features, with source notes and an open invitation for contributor pitches.
- A searchable A–Z artist directory, with band/solo filters, introductions, listening notes and release information in English.
- Short listening guides, related recommendations and page-specific sharing cards.
- Official YouTube videos and live performances, with Apple Music release links.
- One shared YouTube player: a centered listening window on desktop and a bottom dock on mobile, moving beside the page in short landscape views. Mobile playback starts without a popup; use YouTube’s fullscreen control for a larger view. Internal navigation, including Back and Forward, keeps playback running. Selecting another song uses the same player; closing it, reloading or leaving ends playback.
- Listening guides, artist and song search, and tracks saved in your browser with direct playback from Saved. Saved and search use independently scrolling lists with fixed controls. Saved remembers your place, highlights the current track and closes when a song is selected. Play all starts at the beginning of the first saved track and enables Auto-next. Previous/Next and Auto-next stay within reach. Auto-next follows the displayed order and stops after the last song. If the browser blocks playback, press play in the video.
- Listener polls (choose songs, results after voting closes) and a reader request form for songs or artists to cover, through the optional participation API. If it is unavailable, those controls hide and the pages still play and save.
- Responsive pages with keyboard navigation and reduced-motion support.

Built with HTML, CSS and JavaScript. Pages are generated as static files and need no application server or database. An optional Rust service in `api/` accepts listener-poll votes and reader requests; pages, playback and Saved never depend on it. “Agree & play” combines YouTube consent, connection and the first playback request. Later selections use “Play” during the same page session; if the browser blocks playback, use the video’s play button. Reloading resets this choice. Optional Matomo statistics use first-party cookies after explicit consent to measure visits, returning browsers and listening interactions. A compact cookie banner covers both cookies and statistics, with Cookie settings in the footer to change the choice; local previews are excluded.

Home opens with **New on indiek**, followed by a rotating artist feature, two short artist introductions and the full listening list. The lead [Story](https://indiek.com/stories/) follows the artist section, and themed guides appear as compact links further down. The four update cards mix new artists, songs, stories and guides with substantial additions to existing pages. [Artists](https://indiek.com/artists/) holds the complete catalogue; [Guides](https://indiek.com/notes/first-listens/) offers themed ways to explore it. Each story, artist, song and guide has its own shareable, directly loadable URL. Small JavaScript navigation keeps the shared player alive between these static pages, with no routing framework. Directory searches and filters stay in place during internal navigation.

## Getting started

Requires Node.js 22+ and Python 3 with Pillow (including WebP support). There are no npm dependencies. Install Pillow in a Python virtual environment with `python3 -m pip install Pillow` if it is not already available. The optional [participation API](#participation-api) needs Rust 1.94+ with `cargo`.

```sh
git clone https://github.com/hurxxxx/indiek.git
cd indiek
npm run dev
```

Open [localhost:4173](http://127.0.0.1:4173). After editing files, run `npm run build:preview` and refresh the page. If the server is already running, rebuilding is enough.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Build and serve the local preview, including ready home updates |
| `npm run build:preview` | Rebuild the local preview in `dist/` without restarting the server |
| `npm run build` | Generate the publication build in `dist/`; omit unpublished home updates |
| `npm run check` | Check catalogue behavior, pages, links and assets; also runs the API tests when `cargo` is installed. The test files must finish within 180 s: past that, `scripts/time-limit.mjs` stops all their processes and the check fails |
| `npm run serve` | Serve `dist/` with the production Content-Security-Policy and proxy `/api/` to a local participation API |
| `npm run images` | Generate responsive images; requires Pillow with WebP support |
| `npm run catalogue -- status` | Inspect catalogue expansion candidates, batches and the review ledger |
| `npm run promotion -- status` | Inspect the optional social publisher without posting |
| `npm run promotion:remote -- check` | Check the shared publisher's official APIs and public catalogue without posting |
| `npm run editorial -- status` | Inspect magazine scheduling and the current issue |
| `cargo run --manifest-path api/Cargo.toml` | Run the participation API on `127.0.0.1:8787` (needs a built `dist/`) |

The publication build dates each sitemap entry (`<lastmod>`) with the Korea-time day its title, description, structured data or main content last changed, carrying dates forward from the committed `dist/sitemap.xml`. Commit `dist/` with its source so those dates stay accurate. A daily job on the automation server resubmits a changed sitemap and checks index status through the Search Console API ([deployment notes](deploy/README.md#search-console-점검)).

## Contributing

Content lives in `content/`, templates and browser code in `site/`, and build tools in `scripts/`. Edit these sources and include the rebuilt `dist/` files with your changes.

### Artists and tracks

`content/catalogue.json` uses `schemaVersion: 2`. It is the authoring source; a database or backend stack is not required. `scripts/catalogue.mjs` validates relationships and supplies resolved records to the build, editorial publisher and page checker.

- `artists` holds each artist once: a stable `id`, name and aliases, introduction, biography, sources, page publication dates and `primaryTrackId`. `moreTracks` remains a list of external listening links; `performances` holds full sessions that use the shared player but stay outside Saved and song counts.
- `tracks` holds each introduced song once, with its own stable `id` and `artistId`, title, release, cover, description, recording and guide tags. Multiple songs may refer to one artist. Do not copy artist biography or identity fields into tracks. `videoType` sets the default recording label (live performance, official music video, official lyric video or official audio); add a plain `videoLabel` only when that default would misdescribe the video, such as an artist’s own unofficial music video.
- Optional `featuredArtistIds` links a song to other catalogue artists who feature on it. Their pages show the collaboration with the original song’s play/save ID; the main song links back to each guest’s own selection. Search includes the guests’ names and returns both artists for the shared song. The collaboration remains one song in Saved, guides and the Listening Room.
- `editorPickTrackId` preserves the legacy track excluded from Saved; it does not control the home recommendation. `featuredArtists.id` references an artist and supplies shared photographs for the directory and artist pages. Home-specific copy and image overrides live in `content/home.json`. Guides reference songs through `trackIds`, with context-specific `trackNotes` and `trackDetails`; `nextArtistId`, `featuredArtistId` and `cardImageArtistId` reference artists.

To add a song to an existing artist, add a track with a new ID and that artist’s `artistId`; supply its recording, release, sources and automatic guide classification. Keep `primaryTrackId` unless deliberately changing the page’s opening selection. A new artist also needs an artist entry pointing to its first track. The build rejects duplicate IDs, missing artists or primary tracks, invalid guide references, unclassified songs and playback ID collisions. Video metadata validation does not establish embeddability; new recordings still require an actual player check.

Each introduced track has `lyricNotes`: a `heading`, `themes`, English `paragraphs` and a lyric `source` (`url`, `label`, `language`). An instrumental piece sets `"instrumental": true`; its `lyricNotes` are music notes from a release note or review (the `source`), shown as "Inside the music", and its titles say "music notes" instead of "lyrics meaning". Optional `backgroundSources` use the same source shape for attributed artist context. Commentary is the default: follow the [lyric commentary criteria](skills/indiek-editorial/references/editing.md#lyric-commentary) for a clear, measured explanation grounded in the lyrics. An `excerpt` (`korean`, `english`, `note`) is optional and used only when a brief quotation helps. Translation is a separate, explicitly requested task. Research and exact-draft reviews are linked from [the lyric content guide](docs/lyrical-themes.md). The opening song keeps `#lyrics`; additional songs use `#lyrics-<track-id>`.

Song pages show the shared-player button, credits and release, background with its sources, the lyric notes, three similar songs by other artists (an editor’s suggestion from a curated guide first, then shared themed guides, each with its reason) and a short artist summary. A song page is indexed only when it has `credits`, an Apple Music `source`, a `listeningNote` with a cited source in `extraSources` or `lyricNotes.backgroundSources`, and `lyricNotes`. Until then it is `noindex` and left out of the sitemap, and the artist page keeps the full song section; once complete, the artist page keeps the old anchors with a short entry linking to the song page. Never fill a gap with placeholder text. `node scripts/song-pages.mjs` prints each song’s status and missing fields.

An explicitly requested, supplied English adaptation can use `lyricNotes.translation` with a plain-text `label` and `stanzas` array. Newlines preserve verse lines; blank lines separate stanzas. `paragraphs` may be empty when an adaptation is present, so explanatory prose is not mandatory. Keep its supplied-text provenance in the editorial research record and distinguish it from an official translation. An adaptation indiek wrote on request follows the same rule, with the request and lyric source in the research record and its own stanza-by-stanza check. `npm run catalogue -- review` leaves the adaptation out of the reviewers' prompts, since their rules forbid translations in catalogue prose, but the content hash still covers it, so editing it calls for a new review.

Artists and the hero use one entry per artist. The Listening Room, search and automatic guides include every introduced song; an artist-directory song search returns its artist once. The introductory guide’s follow-on list supplies one primary song for each artist absent from its curated selection. Artist pages render additional songs using the existing track layout, with separate play/save controls and anchors; a repeated release cover appears once per page.

Preserve existing artist IDs, track IDs and the `indiek-saved-v1` storage key. Historical track IDs such as `ydbb` remain song IDs even though they match an artist ID; never reassign an old ID to another song. The opening song uses `/artists/<artist-id>/#listen`, additional songs use `#track-<track-id>`, and full sessions keep their existing anchors. Each track also has a `slug` for its song page, `/artists/<artist-id>/<slug>/`: the official English title in lowercase ASCII words joined by hyphens, without apostrophes or featuring credits (`Don’t feel sad` → `dont-feel-sad`). Slugs must be unique within an artist and do not change once published. The generated `records` and `editorPick` views in `dist/catalogue.js` are outputs, not a second editing source. `npm run build && npm run check` also tests a multi-song catalogue in an isolated temporary build.

### Catalogue expansion

`npm run catalogue` (`scripts/catalogue-pipeline/`) grows the catalogue in reviewed batches, using the same Codex research, independent review and content-hash approval as the magazine runner. It writes local files only; committing, pushing and deploying stay separate steps. Entry rules are in the [catalogue reference](skills/indiek-editorial/references/catalogue.md).

1. **Candidates.** `candidates research [--pass N] [lens…]` asks research lenses (overseas communities, drama OSTs, the band scene, links to existing artists, awards, critics and experimental music, EBS Space Gonggam performers, streaming popularity, R&B and folk singers) for artists with opened evidence pages. `candidates enrich` adds Deezer fan counts and confirms an English Apple Music artist page; `candidates import-search <export.csv>` loads a Search Console queries export. `candidates score` writes the ranked list to `editorial/catalogue/candidates.md` with each score's components. The score favours independent recognition and links to the existing scene over popularity: recognition counts only awards, juried programmes, festivals, critics and press, never storefront, chart or self-published pages. Weights and budgets are in `editorial/catalogue/config.json`.
2. **Approval.** The user approves a batch: `approve <batch-id> <candidate-id>…`. Nothing enters the catalogue without it.
3. **Preparation.** `prepare <batch-id>` researches each approved artist (primary song grade A, further songs grade B), confirms the exact song on Apple Music (US) through the iTunes lookup API, and checks YouTube candidates until one is official and actually plays: the oEmbed channel must be the artist's own channel, its Topic channel or a label, broadcaster or live series listed with its basis in `editorial/catalogue/official-channels.json`, and the video must advance in headless Chrome inside the site's own embed (`node scripts/catalogue-pipeline/playback.mjs <videoId>` runs the same check). The pipeline fetches every cited page itself, with the fetcher the evidence check uses, and gives the text to the writer and reviewers in the prompt only; page text, including lyrics, is never saved. A writer drafts the entries, deterministic lint rejects invented first-person experience, stock praise, long lyric quotations and missing grade fields, and separate fact and editorial reviews must approve the exact entries; every cited page must yield literal evidence on a fresh fetch. Reviews block only what would misinform a reader or break an entry rule (a contradicted or unsupported fact, an interpretation stated as fact, invented experience, generic prose, a missing grade requirement); interpretive nuance, spelling-evidence requests, the editorial genre label and wording preferences are recorded as non-blocking notes in the ledger and printed by `apply` for the human sample. A revision changes only the passages the findings name, and its editorial re-review blocks only unresolved earlier findings and rule breaches. Rejections retry within the version budget: an editorial or first fact rejection redrafts from the same research, and a second fact rejection in a row or a primary song with no official, playable recording researches the artist again. `prepare <batch-id> [artist-id…] --retry` gives exhausted artists a fresh budget, and redoes a named artist that is approved but not yet applied. Working state is in `editorial/catalogue/state/` (not committed).
4. **Apply.** `apply <batch-id>` re-checks playback, downloads the Apple Music release artwork with its `content/image-rights.json` record, appends the artist and tracks, records each song in `editorial/catalogue/ledger.json` (reviewed content hash, cited sources, release lookup, playback check) and marks a reproducible 10–20% sample for human review. Then run `npm run build && npm run check` and review the pages on desktop and mobile. New artists have no `editorial.published` date yet; on the day the batch is actually deployed, set it for each new artist so the pages enter New on indiek (editorial dates are outside the reviewed hash).

Grade A songs meet the song-page index rule; grade B songs (credits, sourced background, official recording, short introduction and English Apple Music link) stay `noindex` until lyric notes are added and reviewed. To upgrade one, add its `lyricNotes` with the lyric source page, set the song's `grade` to `A` in the ledger and run `npm run catalogue -- review <track-id>`; a song without a published lyric source stays grade B. The checks hold pipeline songs to their ledger: editing a reviewed field, the recording or a grade requirement fails `npm run check` until the entry is reviewed again. `scripts/catalogue-checklist.test.mjs` and `scripts/check.py` cover the catalogue-wide items of the [content checklist](AGENTS.md#콘텐츠-변경-시-함께-확인): English and Korean search, filters, US Apple Music links, Topic audio, quotation limits, hard-coded totals, sources and credits, artist-page sources, featured-artist links and the promotion catalogue.

### Home composition

`content/home.json` is the home editing source (`schemaVersion: 1`). The site still builds static HTML; no backend stack is needed. `title` and `description` supply home metadata and the home page’s `WebSite` structured data. The ordered `sections` array controls placement; each entry has a stable `id`, a registered `type`, `enabled` and `copy`. Change copy, reorder entries or set `enabled: false` without editing templates. Counts and content facts come from the catalogue, not hand-maintained copy.

| Section type | Selection and editing |
| --- | --- |
| `masthead` | Brand introduction and short lines in `copy`; `\n` gives a line break. |
| `updates` | Heading and introduction in `copy`; items still follow [Home updates](#home-updates). |
| `story` | All eligible articles, including Listener Stories, stay on the homepage in descending order of first publication in Korea. A matching `storyId` keeps a full cover at its date. With `null`, the latest eligible story gets that treatment, skipping the artist special and reader submissions. Month links jump to the corresponding entries. `copy.musicLink` points to the Listening Room. |
| `special` | A one-artist feature: `artistId`, a published `storyId` about that artist, up to six of the artist's `trackIds` with shared-player and save buttons, and a credited `image` with `alt` and `position`. Copy needs `eyebrow`, `title`, `deck`, `link` and `artistLink`. Use `layout: "compact"` to put the introduction and song controls side by side on desktop while keeping all tracks visible on mobile. Place it immediately after `story` in the configuration to show its full layout at its publication date inside the magazine. Elsewhere it keeps its configured slot. The photo is reserved before hero images and the article is omitted from automatic news summaries and regular article cards. To pause the feature for editing, disable the section and set the story to `draft`. The section keeps its settings for republication. When disabled with an unlisted story, its artist also stays out of home updates, the hero, spotlights and Listening Room until the review ends. |
| `discover` | `features` sets the preferred artist order and home `title`/`deck`; unlisted artists append automatically. Optional image overrides use `image`, `alt`, `kind` and `position`, with existing media metadata and credits. Add to `spotlightArtistIds` without replacing earlier artists. The first two appear beside the carousel and subsequent introductions follow below. Up to three links lead to lyric notes, full sessions, stories or further songs. `trackOrder` puts selected songs first in the Listening Room, followed by all remaining songs. |
| `directory` | Invitation copy; the link and full artist count are automatic. |
| `pick` | `trackId` selects any catalogue song. Optional `copy.description` is home-only; omitted values use the song description. Release details and save eligibility follow the selected song. This never changes `editorPickTrackId`, song IDs or existing Saved entries. |
| `guides` | `guideOrder` puts selected public guides first; the rest append. `layout: "links"` shows the compact home list; `"cards"` restores illustrated cards. Copy and membership remain with each guide. |
| `closing` | Home closing text and About link label. |

To take a story out of the magazine while keeping it eligible for New on indiek, add its ID to `updatesOnlyStoryIds` in `content/home.json`. The original date and four-item limit still apply. An older announcement for this story stays out of the magazine. Use `excludedStoryIds` only when the story should also disappear from New on indiek. Both lists omit the story from artist spotlights and preserve its page, Stories listing, search and sitemap entry. Use one list per story and clear any conflicting cover or special selection.

Each current type appears at most once because its design has singleton controls and anchors. Sections may be omitted or disabled; legacy `/#discover`, `/#records`, `/#editors-pick`, `/#notes` and `/#about` then retain useful directory/guide/About links. Hiding the masthead retains an accessible page heading. Hidden configurations are still validated; remove an obsolete reference when deleting its source content.

Hero decks allow only `<em>` emphasis; other copy is plain text, never layout HTML. Hero images take priority, then the lead story, pick and guide cards. A guide whose preferred cover is already used selects an unused cover from its own members, preserving other guides' available preferred covers first. If no member cover remains, its image is omitted; check every card in the preview and add a distinct credited artist photo to free a cover when needed. Story/pick covers already used elsewhere are omitted, regardless of section order. Duplicate hero photos require a different credited image. New artists and songs still enter the full hero/Listening Room automatically; these are not limited to the preferred IDs.

For a new home photo, add the source asset and its entry in `content/image-rights.json`, reference it in the home feature, and run `npm run images` before building. Image preparation includes home-only overrides, including hidden configurations.

For a new visual section, add its validation/resolution/rendering entry in `scripts/home.mjs` and its markup under `site/templates/home/` (or a dedicated renderer), then style it in `site/styles.css`. Layout, responsive behavior and interaction belong to those files; they are not fixed by the JSON format. Reuse catalogue IDs and the common player. Keep the wrapper `site/templates/home.html` independent of section designs. Add coverage for new selection rules and update `scripts/check.py` if a new section adds catalogue output checks.

Run `npm run build && npm run check`, then inspect desktop and mobile. The checks include isolated builds with reordered/hidden sections and changed recommendations; the production configuration is never modified by those tests. `npm run build:preview` also uses this configuration while including ready update announcements.

### Magazine and guides

For a local cover proof, run `npm run build:preview -- --story=<draft-id> --cover` in an isolated copy with the draft’s credited images and media variants. To show two covers together, pass two different `--story=<draft-id>` arguments with `--cover`. Drafts appear before the dated stories, without a publication date. The first of two drafts appears on the left on desktop and above the second on mobile. All eligible stories keep their relative order and their existing feature treatments. Serve that copy on loopback with `npm run serve`. Each proof appears in the home magazine, Stories and local search. Its page uses `noindex` and stays out of New on indiek, the sitemap and promotion. Omitting `--cover` keeps the proof accessible only at its own path. Keep the public pin in `content/home.json` unchanged and keep private originals out of public assets.

For a feature on individual singles, `edition.type` is `singles`. Match each single heading to a story recording by title, order and anchor. Give it a release date, US Apple Music album URL, credited sleeve and notes. A profile follows the singles. Optional scene links point to timestamps on that single’s YouTube video.

Magazine articles live in `content/stories/`, with bylines in `content/authors.json`. One article supplies its Stories page, home feature, search entry, sitemap entry and sharing card. Drafts stay private. For artist and label reviews, choose a short, readable final slug before sharing the first link. Use the same canonical `/stories/<slug>/` throughout review and publication. A story with `status: published` and `unlisted: true` is accessible to anyone with that URL. It carries `noindex` and stays out of discovery and promotion. When approved for public listing, remove the flag and set the actual publication date. Enable its home feature if desired. Published text must have matching factual and editorial reviews; editing the title, body, sources or metadata invalidates that approval. The [editorial skill](skills/indiek-editorial/SKILL.md) covers research and editing, while `editorial/topics.json` holds future angles. Article data records what has actually been published. A story can add a `listening` list of catalogue track IDs and verified YouTube recordings. Every item uses the shared player. In-body `image` blocks use the same responsive images and credits as story covers. A `links` block (`heading`, `items` of `label`, `url` and optional `note`) lists outbound https pages such as streaming services, the artist's channels or books, or indiek paths such as a song page's `#lyrics`. A story recording may add a `label` when its format needs a more exact description than `videoType`, such as an artist's own unofficial video. A Listener Story is bylined to its contributor from `content/authors.json`; the author's `bio` appears under the byline, followed by the story's optional `contributorNote`, which says which parts indiek added.

Curated guides use 3–5 catalogue tracks with an editorial note for each. Guides marked `draft` are excluded from public pages and browser data. Optional `seoTitle` and `seoDescription` set a guide's search title and meta description; cards, sharing images and the on-page heading keep `title` and `description`. Artist search results use the artist’s name, Korean name, up to two songs and the artist introduction. The `MusicGroup` and `MusicRecording` data link each recording to its indexed song page or to its existing artist-page anchor. Song pages add `MusicRecording` and `BreadcrumbList` data. Search titles describe the material available for each song, such as lyric notes, an English adaptation or background on the recording. Sharing cards keep the shorter `Artist — Song` title so existing cards and scheduled posts are unaffected. Add a real `editorial.published` date when a page is released to include it in home updates; preparation dates are not publication dates.

### Home updates

Newly published artist pages, stories and guides enter **New on indiek** automatically. For a new song on an existing page, lyric notes, a live session or another substantial addition, add an announcement to `content/updates.json`. This file can also supply more specific wording for a new artist, as with gongwon and Yebit.

Each announcement has a stable `id`, `status`, `kind`, local `path`, `title` and a brief `description` saying what was added. Supported kinds are `artist`, `song`, `lyrics`, `live`, `story`, `guide`, `poll` and `update`; a `poll` announcement links a published poll page, which never enters the list without one. Link to the relevant page or section, such as `/artists/gongwon/#lyrics`. New videos still belong in the catalogue and use the common player; announcements do not create extra tracks or players.

- `draft` is omitted from every build. Use `ready` for an announcement to review locally; it appears only in `build:preview` and `dev`, without a publication date.
- On actual release, set `status` to `published` and record `published` as `YYYY-MM-DD`. A newly released target page also needs its own first publication date. For additions to older pages whose first publication date is unknown, record the announcement date without inventing an original date. Future dates are excluded, including from previews.
- The four quick links sort by announcement or original publication date. An explicit announcement wins a same-day tie. Only the newest announcement for each page appears here. Use `includeWithFeature: true` to opt a featured story into these links.
- Keep previously featured public content reachable from home as new items arrive. The magazine shows each eligible article once, newest first, with ID as the tie-breaker. The article order ignores edit dates and recording release dates. Artist, track and guide links remain in their regular home sections. Past announcements with no other home link, including poll pages and distinct section links, appear alongside the dated stories. Preserve old announcement paths unless a release is withdrawn or explicitly removed.
- Keep first publication dates unchanged. Fixing a typo or changing `updated` does not create an announcement. Add an entry when there is something worth returning to, and describe that change directly.
- Home announcements do not change social publishing schedules.

Before deployment, use `npm run build` to replace the local preview output. `build:preview` is for local review, not deployment.

Run `npm run build && npm run check`, then check the affected pages on desktop and mobile. Follow the [repository guidelines](AGENTS.md) when adding artists or songs so related sections stay in sync. Magazine scheduling and hosting details are in the [deployment guide](deploy/README.md).

The optional publisher in `scripts/promotion/` gives a newly published story priority in the daily social slot, then selects existing lyric commentary, song background or a listening guide. Posts explain one concrete detail and link its indiek page; external concert announcements are no longer the automatic fallback. Artist notes and guides alternate when eligible, with a 28-day page repeat window. Scheduled posts and explicitly requested immediate shares use the official Threads and Instagram APIs. Local requests call the same server publisher through `promotion:remote`, keeping credentials, the queue and publication history in one place. Exact captions receive separate platform reviews and use the site's original typographic cards. It runs separately from the website and follows the shared [social writing guide](promotion/voice.md). Commands, scheduling, authorization and recovery are covered in the [deployment guide](deploy/README.md#sns-자동-게시). Actual attempts are recorded in the [promotion log](docs/promotion.md).

### Participation API

`api/` is a Rust crate (axum, tokio, sqlx with SQLite) for the features that need to write: the year-end listener poll and reader requests for song or artist commentary. Static pages remain the whole site. Browser code that calls the API must treat it as optional: send requests only after the page has rendered, use a short timeout, and on any error or non-2xx response hide counts or show a short "try later" message. Never block navigation, playback or Saved on it. Nginx answers `/api/` with JSON 503 while the service is down.

```sh
cargo test --manifest-path api/Cargo.toml
cargo run --manifest-path api/Cargo.toml             # serve on 127.0.0.1:8787
cargo run --manifest-path api/Cargo.toml -- check    # validate dist/catalogue.js and content/polls.json
cargo run --manifest-path api/Cargo.toml -- --help   # backup, cleanup and request review commands
```

| Endpoint | Body or result |
| --- | --- |
| `GET /api/health` | Database status and counts of public tracks, artists and polls |
| `POST /api/polls/{id}/votes` | `{"token": "…", "choices": ["track-id"]}` → `201`; a token that already voted gets `409 already_voted` |
| `GET /api/polls/{id}/results` | `state` (`upcoming`, `open`, `closed`), `ballots`, and `results` (`[{"id", "votes"}]`, or `null` while hidden); cached for a few seconds |
| `POST /api/requests` | `{"type": "song" \| "artist", "trackId"?, "artistId"?, "text"?}` → `202`; stored for review, never published by the API |

Errors are `{"error": "<code>"}` with a matching status (`400`, `404`, `409`, `415`, `422`, `429` with `Retry-After`, `503`). Posts from other origins are refused.

Track and artist IDs come from the built `dist/catalogue.js`; the service rereads it (and the poll file) within 30 seconds of a change and keeps the previous version if the new one is invalid. Polls live in `content/polls.json` (`schemaVersion: 1`): `id`, `status` (`draft` stays hidden, `published`, or `closed` to stop early), `opensAt` and `closesAt` (RFC 3339 with offset), `choiceKind` (`track` or `artist`), optional `choiceIds` (otherwise every public track or artist), `maxChoices` (1–10) and `resultsVisibility` (`after-close` by default, or `live`). Every choice must exist in the built catalogue. `title` and other display fields are ignored by the API. `listeners-picks-2026` has its approved settings (10 December 12:00 to 1 January 00:00 KST, up to three songs, results after closing) and stays `draft` until publication is approved; set `status` to `published` to publish its page with the same deployment.

The browser side is `site/participation.mjs`, started by `app.js` on each page load and internal navigation:

- **Poll pages** `/polls/<id>/` are built from `content/polls.json` for every poll that is not `draft`; `title`, `description` and `intro` are page copy. `npm run build:preview` also renders drafts (`noindex`, marked as a preview) for review; `npm run build` removes them, and `npm run check` fails if a draft page is left in `dist/`. The page lists every choice A–Z with the shared-player button, Save and a link to the song. Checkboxes and the send button appear only after `GET …/results` says the poll is open; results appear once the API returns them. The browser creates a random token of at least 128 bits (`crypto.getRandomValues`, base64url) when it first votes and keeps it, with a voted flag, under `indiek-polls-v1` in local storage; the API uses no cookies or accounts. A repeated token gets `409 already_voted`, shown as “already voted”.
- **Requests** use `/request/`; artist and song pages link to it with `?artist=<id>` or `?track=<id>` to preselect the choice. The form appears after `GET /api/health` answers, accepts a catalogue ID and/or up to 140 characters of plain text, and checks the API’s text rules first (links, email addresses and phone numbers are refused; there is no contact field). Nothing about a request is stored in the browser.
- Any timeout (6 s for reads, 10 s for writes), network error or non-2xx response hides the controls or keeps the user’s input with a short “try again” message. Votes and requests are not sent to Matomo. The privacy notice’s `#participation` section must match what the API stores; retention details are in the [deployment guide](deploy/README.md#참여-api).

To try the flows locally, build a preview, run the API with a test copy of the poll file (for example `"status": "published"` and an `opensAt` in the past) and serve the site through the proxy:

```sh
npm run build:preview
INDIEK_API_POLLS=/tmp/polls-test.json INDIEK_API_DB=/tmp/indiek-api-test.sqlite3 \
  INDIEK_API_ALLOWED_ORIGINS=http://127.0.0.1:4173 cargo run --manifest-path api/Cargo.toml
npm run serve        # http://127.0.0.1:4173, /api/ → 127.0.0.1:8787 (JSON 503 when the API is stopped)
```

The API rereads the poll file within 30 seconds, so editing the test copy switches between upcoming, open and closed. Stop the API to see the fallback. Run `npm run build` before committing.

All SQL is in `api/src/db.rs` and `api/migrations/`, written as standard SQL (`ON CONFLICT` upserts, `$n` placeholders) so a later PostgreSQL move stays contained. Settings are `INDIEK_API_BIND`, `INDIEK_API_DB`, `INDIEK_API_SITE_DIR`, `INDIEK_API_POLLS`, `INDIEK_API_ALLOWED_ORIGINS` and `INDIEK_API_RESULTS_CACHE_SECONDS`; local defaults use this checkout and `api/data/` (ignored by Git). `npm run check` runs `cargo test` when `cargo` is on PATH; set `INDIEK_SKIP_API_TESTS=1` to skip it.

## Credits and contact

Music, photographs and release artwork belong to their respective rights holders. Content sources and image-rights records are maintained in `content/`; source credit is not permission to reuse an asset. Font licences are included in `dist/assets/`.

For corrections, questions or image removal requests, contact [hello@indiek.com](mailto:hello@indiek.com).
