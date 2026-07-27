## Puzzle Archive Foundation — Top5ob5

Add permanent, immutable sequential numbering per game and a protected internal admin archive. No public archive, no paywall, no gameplay changes.

### 1. Current architecture (verified)

- Puzzle content lives in separate event tables: `povezave_events`, `casovnica_events`, `vijuga_events`, `planinka_events`, plus `daily_song` (Odmev) and `song_pool`.
- `daily_puzzles` maps a `puzzle_date` to event IDs per game (`*_event_id` columns) + `quote_id`. Odmev is stored in `daily_song` by date.
- Scheduling paths: `adminSetDailyEvent`, `adminAutoAssignEvent`, `adminAutoPlanAll`, `adminBulkImportEvents` (via `UniversalImporter`). Auto-assign already skips dates already filled for that game (no double-scheduling), and tracks `usedIds` per game to avoid re-scheduling the same event — this remains the source of truth for the "no game event scheduled more than once" rule.
- Daily rows are NOT overwritten: `daily_puzzles` is keyed by `puzzle_date` and each day inserts a new row; yesterday's row is preserved. Event rows are permanent.

Conclusion: architecture B (separate tables). Least disruptive path is a central registry that references any of the four event tables + `daily_song`.

### 2. Database changes (single migration)

**`puzzle_archive_entries`** — central registry
- `id uuid pk`, `game_type text` (enum-checked: povezave|casovnica|vijuga|planinka|odmev), `puzzle_id text` (uuid for event tables; `itunes_track_id` string for odmev), `puzzle_number int NOT NULL CHECK (>0)`, `publication_date date NULL`, `status text` (draft|scheduled|published|archived|unpublished), `title text`, `theme text`, `first_published_at timestamptz`, `deleted_at timestamptz`, `created_at`, `updated_at`.
- `UNIQUE(game_type, puzzle_number)`, `UNIQUE(game_type, puzzle_id)`.
- RLS: no anon/authenticated access; only `service_role` (all admin fns already use service-role client behind `requireAdmin`).

**`puzzle_number_counters`**
- `game_type text pk`, `last_number int NOT NULL DEFAULT 0`, `updated_at timestamptz`.
- Seeded with all 5 game types at 0.

**RPC `assign_puzzle_number(p_game_type, p_puzzle_id, p_publication_date)`** (SECURITY DEFINER, plpgsql, transactional):
1. If an entry exists for `(game_type, puzzle_id)` → return existing number (and update `publication_date`/`status`/`first_published_at` if newly scheduled/published).
2. Else `UPDATE puzzle_number_counters SET last_number = last_number + 1 WHERE game_type = $1 RETURNING last_number` (row lock ⇒ concurrency-safe).
3. Insert into `puzzle_archive_entries` with returned number.
4. Return `{ puzzle_number, first_time: bool }`.

**Backfill (inside same migration, deterministic):**
- For each game, gather event rows with `EXISTS(daily_puzzles where <col>=id)`, ordered by `MIN(puzzle_date) ASC, created_at ASC, id ASC`. Assign #001, #002 … via `assign_puzzle_number`.
- Odmev: `daily_song` rows ordered by `puzzle_date ASC`.
- Initialise `puzzle_number_counters.last_number` to the max assigned per game. Report counts.

### 3. Assignment integration points (server-side only)

All in `src/lib/admin.functions.ts` — after any successful write, call the RPC:

- `adminSetDailyEvent` (assigns/clears event for a date) → after successful update, call `assign_puzzle_number(game, eventId, date)` and set `status='scheduled'` (or `published` if date ≤ today Ljubljana).
- `adminAutoAssignEvent` → same after assignment.
- `adminAutoPlanAll` → call RPC per assigned event.
- `adminSetDailySong` (Odmev) + `daily_song` upsert path → call RPC with `itunes_track_id` as puzzle_id.
- Import (`adminBulkImportEvents`) inserts events but does NOT assign numbers (drafts stay unnumbered until scheduled). Confirms the spec.
- `getDailyBundle` (public read path) reads assigned number from `puzzle_archive_entries` for that day's event IDs and returns them to the client (no writes). If a number is missing (edge case for a legacy day), it will not be shown.

Editing an event never changes its number (uniqueness on `puzzle_id`). Duplicating an event creates a new row with a new `id` → will receive a fresh number on next schedule. Soft-delete: introduce optional `status='unpublished'` and `deleted_at` set on removal instead of hard delete from admin UI (guard added to any current delete paths — none currently exist for events, so no code deletion path to remove).

### 4. Auto-scheduler no-double-book (already correct, hardened)

`adminAutoAssignEvent` and `adminAutoPlanAll` already track `usedIds` and skip events already scheduled. Plan adds:
- A pre-check that queries `puzzle_archive_entries` for `status IN ('scheduled','published')` for the given `puzzle_id`; if present, skip. This is the durable guarantee across resets.

### 5. Frontend — subtle number display

- New util `src/lib/puzzle-number.ts`: `formatPuzzleNumber(n) => "#" + String(n).padStart(3,"0")` (no truncation above 999).
- Extend `getDailyBundle` return type with `numbers: { povezave?: number; casovnica?: number; vijuga?: number; planinka?: number; odmev?: number }`.
- `src/components/GameShell.tsx` (or the game header block in `igra.$game.tsx`): render `GAME · #043` as small uppercase sans-serif metadata under the puzzle title, using the game's accent color at low emphasis. No changes to home-page cards (kept clean per prior direction).
- `src/components/ResultModal.tsx`: append `"{GameName} #043"` to the completion header. No change to share-grid text logic.

### 6. Internal admin archive

- New route `src/routes/admin.arhiv.tsx` (behind existing `adminStatus` gate, same as other admin routes).
- New server fn `adminListArchive({ game?, status?, from?, to?, q?, sort })` → paginated read from `puzzle_archive_entries` joined with event tables for `title`/`theme`. Includes `total` count per filter.
- UI: single table with columns Igra, #Number, Naslov/Tema, Datum, Status, Ustvarjeno, Predogled. Tabs for the 5 games + "Vse". Search, date range, status filter, sort by number/date. "Predogled" opens existing `/admin/preview/:game?date=…` route (read-only, no stats).
- No public nav link. No route under `/arhiv/*` yet (reserved conceptually).

### 7. Types

`src/lib/game-types.ts` (or extend existing `game-config.ts`): export `GameType` union and `PuzzleArchiveEntry` type. Update `admin.functions.ts` and `games.functions.ts` to use it.

### 8. Security

- `puzzle_archive_entries` and `puzzle_number_counters`: RLS on, no policies for anon/authenticated. Only service-role client (admin fns) can read/write.
- Public `getDailyBundle` still uses service-role fetch on the server; it only returns the integer number for the current day's puzzle — safe.
- `assign_puzzle_number` is `SECURITY DEFINER` with fixed `search_path = public`.

### 9. Validation

Manual checks after apply:
1. Backfill report: rows counted per game and highest number matches counter.
2. Auto-plan a batch → each event lands on its own day, receives sequential number.
3. Publishing same event twice → same number.
4. Edit an event → number unchanged.
5. Duplicate event via import → fresh number on schedule.
6. Two concurrent `assign_puzzle_number` calls in psql → different numbers (row lock).
7. Non-admin GET `/admin/arhiv` → redirected to login; server fn rejects without cookie/token.
8. UI shows `#001`, `#043`, `#1000` correctly.
9. Yesterday's `daily_puzzles` row remains after 05:00 rollover (already the case).

### 10. Deliverables report (after run)

Will report: tables/fields created, counts per game, assigned range per game, updated code paths, and next-number per game.

### Technical section

Files touched:
- new migration (archive tables + RPC + backfill)
- `src/lib/puzzle-number.ts` (new)
- `src/lib/game-types.ts` (new)
- `src/lib/admin.functions.ts` (assign calls + `adminListArchive`)
- `src/lib/games.functions.ts` (`getDailyBundle` returns `numbers`)
- `src/routes/admin.arhiv.tsx` (new)
- `src/routes/admin.index.tsx` (add "Arhiv" link)
- `src/routes/igra.$game.tsx` and/or `src/components/GameShell.tsx` (metadata line)
- `src/components/ResultModal.tsx` (append number)

No changes to games' gameplay, timers, RLS on user tables, share grids, or existing data.
