<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep shared homepage navigation and section-heading composition in dedicated components so later visual phases reuse one responsive structure.
- Keep homepage presentation reference-faithful while deriving dates, progress, games, archive items, and availability only from live sources; omit unsupported sections rather than mocking them.
- Keep homepage daily games and desktop-only stats in sibling columns, with the banner and extra games spanning both; this preserves the prototype's reading order across screen sizes.
- Keep game welcome, rules, result presentation, and sharing in shared adapters/components so all current and future games use one flow.
- Streak moment modals are queued in browser storage and shown only outside game screens; never interrupt an active game.
- Kraljice puzzles are generated deterministically from the puzzle date with a uniqueness check (src/lib/kraljice.ts); keep engine separate from the /kraljice view.
- Kraljice uses shared welcome/rules adapters with a shared homepage icon; derive Auto-X separately from manual marks so undo and stored progress remain unchanged.
- All game types reuse GameWelcome and ResultModal/GameCompletion; adapt real metrics and restored results in route-level presentation without changing puzzle engines or saved-result formats.

- Promotions, seasonal mode and extra-game access live as one JSON row (key "promo") in site_config, merged with defaults in src/lib/promo-config.ts; why: admin edits apply instantly without schema changes per offer.
- All game pages live under /igra/ (static children beat /igra/$game); legacy short URLs stay as 301 redirect routes so old shares keep working.
- Editorial shelves (collections) and per-puzzle title overrides live in site_config key "shelves" (src/lib/shelves.ts); generated games get deterministic auto-titles; why: admin edits apply instantly without schema changes.

- Hint UI lives only in src/components/HintButton.tsx (ShellHint reads GameShell context); why: one look and one 10 s recharge across all games.

- GameHeader and GameFrame own non-Odmev game navigation and fixed-footer presentation; why: typography and accessible controls stay consistent without shrinking puzzle content.
- Game animation keyframes load from global CSS, and prepareGameAssets decodes game art/fonts from the welcome screen; why: transitions do not depend on first-use downloads.

- The nightly fill (src/lib/readiness.server.ts) reuses a puzzle by inserting a COPY and never clears or deletes an older day; why: unique indexes allow one use per row, and the archive must keep what it published.
- Mozaik boards are generated from the puzzle date (src/lib/mozaik.ts) with every layer in pairs, so any order of play can clear the board; keep the engine separate from the /igra/mozaik view.

- The weekly editorial import stages suggestions in top5_editorial_queue (payload = import only, review_state = editor only) and writes to the schedule solely through the insert-if-empty SQL functions in src/lib/editorial-queue.server.ts; why: imports stay idempotent and can never replace, move or delete a scheduled puzzle (contract: docs/uredniska-cakalnica.md).

- Extra games share src/components/extra/ExtraGamePage.tsx (welcome, timer, hints, saved state, result) and are registered once in src/lib/extra/games.ts; why: home, archive, shelves, stats and admin read the same list, so a new game is one entry plus a board.
- Editorial extra puzzles (nit, stopnice, lestvica, cvetober) live only in the extra_puzzles table and show solely on days with an approved row; never commit their content, because this repository is public and would reveal future answers.
- Subscription is off while promo.billing.enabled is false: isLocked() in src/lib/billing/access.ts is the single rule for browser and server, and nothing may mention a subscription to players in that state.
- Extra-game results are recorded once, in ResultModal, to extra_results; a failed send is retried from localStorage when the statistics page opens.
- Recurring server work runs as App Workflows under src/lib/workflows (one folder per workflow, schedules in index.ts) that call existing *.server.ts functions directly; why: no database cron and no token-guarded HTTP hop.
