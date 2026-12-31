# Meny & Inköp

Shared household app for Irina and Patrik, deployed with GitHub Pages and backed by Supabase.

## Access

Each device enters the same randomly generated household code once. The browser remembers it until logout. The code is sent over HTTPS in `x-family-code`; database RLS checks its SHA-256 digest through a narrowly scoped function in the non-exposed `private` schema. The public Supabase key alone does not grant household access. Choosing Irina or Patrik labels the device; it is not authentication.

The household code is not committed to this repository. Do not replace it with a short PIN. `?view=1` does not bypass authentication or grant guest access. Read-only guest sharing is not implemented.

`database/family-access.sql` documents the applied access migration. It is an initial migration, not a repeatedly executable setup script. Its deployment placeholder must be replaced with a digest of a securely generated code. The private configuration table intentionally has no client RLS policy or client table grants.

All database calls check returned errors. Single-row updates/deletes check that a row was returned. Forms are cleared only after successful writes. The app reloads shared data when reopened or brought to the foreground; it does not claim background or continuous realtime synchronization.

## Verify

`tests/connection.cjs` runs integration checks against the configured live Supabase project using two independent DOM/storage sessions. It checks access denial, remembered login, shared shopping writes, purchase/undo, pantry, separate review fields, receipts, safe text rendering, logout and failed writes. Test rows are deleted and the original review fields restored in `finally`.

Run with Node 24, `jsdom@26.1.0`, and the SDK version referenced in `index.html`:

```sh
NODE_USE_ENV_PROXY=1 MATPLAN_SDK_FILE=/path/to/supabase.js MATPLAN_CODE_FILE=/private/path/to/code node tests/connection.cjs
```

The current shopping-to-pantry transfer remains a separate manual action. Automatic, atomic transfer and the other product requirements are separate work; a successful connection test does not mark them implemented.

## Household workflow update — 2026-12-05

The existing entry screen/client is extended by `app.js`, `app.css` and the civil-date module `calendar.js`.

- Idag: seasonal scene, rotating Swedish kitchen joke, today's shared plans, shopping count and cooked portions in the fridge. Four manual themes plus automatic season selection.
- Two recipe-matched illustrative images generated for the existing chicken/sweet-potato and salmon/asparagus recipes. Images are labelled Illustrationsbild; they do not prove a recipe was tested.
- One persisted total portion count per recipe. Ingredients and recipe-generated unpurchased shopping rows scale from the original recipe portion count; existing manual and purchased rows are preserved.
- Bought items create a separate linked pantry lot inside the same database transaction. A repeated check does not duplicate it. Undo removes only the linked lot. Purchased-item edits happen in Hemma. Edited pantry entries become independent of the purchase record.
- Tillagat saves a cooking run once, optional remaining portions per person/storage and approximate stock usage. Unknown amounts stay unknown and are flagged for correction. Freeze/thaw moves quantities transactionally; conflicting edits are rejected.
- Shared calendar: day/week/month, all-day/timed/multi-day events, daily/weekly/monthly/yearly series, end dates, series edits and atomic single-occurrence exceptions. Date/time inputs are Swedish civil time. Monthly day-31 recurrences skip months without that date.
- Public holidays are calculated from SFS 1989:253, including Sundays. Swedish traditions/selected theme days and all four Advent Sundays are separately labelled. These are not a claim that every possible unofficial theme day is included.
- Exact duplicate recipe/regular-shopping seed records are archived, not deleted. Separately entered active shopping rows remain intact.

Apply schema files in order: `family-access.sql`, `household-workflow.sql`, `workflow-actions.sql`. They document applied one-time migrations; do not replay them on the live database.

Additional checks: `node tests/calendar.cjs` and `MATPLAN_CODE_FILE=/private/path/to/code node tests/workflow.cjs`. The workflow test checks real transactional stock transfer/undo, idempotent cooking, stock deductions, preservation of portions across freeze/thaw, calendar exceptions and stale-update rejection. All test rows are removed.

Remaining product work includes: full weekly meal planning and structured ingredient aliases, receipt editing/photo import, names-day data, per-person favorites/ratings and richer recipe-specific preparation instructions. Existing recipes have not been independently cooking-tested. Do not treat this update as completing every master requirement.

## Photo provenance and layout correction

Generated meal illustrations have been removed from the current site at the user's request. The two seed recipes have no source URL and are now explicitly labelled unreviewed drafts. No unrelated source photo is substituted. Recipe changes require discussion before publication. Source ratings and preparation comments must be checked before recommending a recipe; a rating does not validate an adaptation.

The welcome panel and daily quote are compact and centered, with four native SVG seasonal scenes used for the page and panel backgrounds.

`family-portraits.sql` adds the RLS-protected `family_profiles` table. Mer → Era fotografier lets each household member choose a real JPEG/PNG/WebP photo. The browser center-crops/resizes it to 256 px and saves a JPEG data URL to the private household table; portraits are never published as GitHub assets. The database limits size and rejects active SVG/HTML. Images can be removed in settings. `tests/portraits.cjs` checks save/re-read, unauthenticated denial and rejection of unsupported formats, restoring the original value conditionally.

## Calendar and clarity update

`ux.js` adds a numeric HH:MM input (also accepts 1910), automatic end-date correction, weekday sets for a weekly series and shared per-person colors. `calendar-weekdays-colors.sql` adds the weekday array and RLS-protected calendar color settings. Existing single-weekday series remain compatible.

`archive-trial-stock.sql` records the user's explicit confirmation that the current shopping/stock entries were trials. They are archived rather than deleted; real calendar entries and portraits are preserved. Future household stock is not populated from old chat memories.

Shopping/stock rows are grouped for display without deleting contributions. Manual entry is below the list. The former destructive-looking hide action is now a read-only purchase history with an explicit restore action. Explanation text can be dismissed and re-enabled. Yogurt has a dedicated cup icon. Small original Swedish phrases and two verified traditional expressions are distributed as expandable discoveries; no celebrity authorship is invented.

All four themes now set a complete palette, including cards/buttons/surfaces, with illustrated page backgrounds. The calendar is placed before counters on Idag. Theme changes update both the stored setting and the local state.

The user now permits generated meal previews as a fallback, visibly labelled `AI-bild · inte ett foto` on cards and thumbnails. Two prior generated assets are reused under `ai-` filenames. This supersedes the earlier prohibition, while preserving preference for verified source photographs. Existing seed recipes remain labelled unreviewed drafts.

## Food playground and real household data

The food UI defaults to `Prova mat & inköp`: twenty sample products and two explicitly unreviewed recipe templates. `demo-store.js` implements a local food-only store; `experience.js` routes only food tables and the two cooking RPCs to it. Authentication, calendar events, portraits, colors and application settings always use the real Supabase client. Demo receipts and cooking runs never reach the live API. Reset only resets local examples. Switching to real food does not copy examples into production.

`mark-food-as-trial.sql` classifies prior food interactions with `is_demo=true`; calendar/photos remain untouched. Real food queries explicitly filter this flag. `inherit-trial-status.sql` propagates it to stock and cooked portions, including actions from older clients. Do not treat retained trial rows as real household history.

Collapsing a help text now leaves an in-place `Visa förklaring` control. Legacy hidden explanations migrate to this collapsed state. Theme selection previews a season for the session; Auto is the default on reopening. Calendar view controls are on the left, Idag on the right. Known literary quotations have author/work/source metadata and explicitly labelled original Swedish translations; own kitchen sayings remain distinct. The `fil`/`kycklingfilé` collision is fixed and dairy icons differ.

`node tests/demo-store.cjs` checks the local store independently. The mobile browser checks also watch outgoing food writes: testing examples must generate none. Real connection tests explicitly select real mode and create/delete their own recipe fixture rather than changing a household recipe.

Phone backgrounds use separate narrow repeating SVG patterns, so seasonal leaves/trees are not cropped off by landscape `cover` scaling. The welcome panel uses its own landscape scene. Viewport checks cover a 390 px phone width.

Daily phrases: `daily-lines.js` provides one sourced quotation/proverb plus two original humorous lines per Swedish civil day. Each entry has one placement across the whole app; reloads do not reroll the selection. The 21-day cycle contains 63 unique entries and at most one cooking-turn prompt on any day. Source details and Swedish proverb meanings open from the quotation author. `node tests/daily-lines.cjs` checks repeat gaps, unique placements, and dates across multiple years. The Chromium integration check also verifies day rollover removes stale DOM phrases.

Surprises use tiny inline fruit buttons and a dismissible popover; opening one does not change content height. `receipts.js` adds month selection, per-store recorded totals and manual receipt correction. Amounts accept Swedish decimal commas and sum in öre. Edits compare all editable original fields (including SQL NULL) in the update filter to reject stale writes without clearing the form. Receipts never populate pantry items. `node tests/receipts.cjs` covers parsing, month/store summaries and stale-write handling; live UI checks use only the isolated local food store.

Weekly planning: `weekly-ui.js` schedules each existing recipe card as one batch on one civil date and stores a shared weekly portion target (default 24). `planning.js` aggregates ingredient requirements with conservative aliases and explicit unit conversion, subtracting known pantry/open manual shopping once across the week. Unknown amounts and ingredient alternatives require review. Frozen ready meals are not subtracted. The preview updates only unbought week-linked purchases via the SECURITY INVOKER `sync_week_shopping` RPC; manual/bought rows survive, and a full active-data snapshot prevents stale recalculation. A short table write lock makes snapshot validation and replacement atomic. Manual edits detach a row from the plan. Planning does not decrement pantry; cooking uses the same aliases. A thaw hint appears only on the day before an explicitly scheduled dish with a matching frozen raw ingredient.

This is one batch/date per card, not a separate reusable recipe/batch catalog. Genuine recipe vetting, model-specific instructions, independent simultaneous batches and source-photo selection remain pending. Week targets/examples stay local in demo mode. Migrations are documented under `database/`; do not replay them. Checks: `node tests/planning.cjs`; the authenticated `tests/planning-connection.cjs` uses and removes only uniquely named `is_demo=true` fixtures. Browser checks cover date/target persistence, preview/repeat without duplicates, stock/manual preservation, small-screen layout and zero real food writes from demo actions.

Personal recipes: `recipe_preferences` stores separate favorites, 1–5 ratings and notes for Irina/Patrik. `origin_recipe_id` links independent recipe-card batches to shared preferences; `create_recipe_batch` is SECURITY INVOKER, inherits demo classification and uses a unique request UUID for idempotent retry. Original cooking runs/leftovers remain intact. Cards are addressed by IDs, including when titles match.

Expenses: explicit JSON receipt lines feed `expenses.js`; receipt totals remain authoritative, and unallocated cost is visible rather than invented product spend. The responsive dashboard drills into month, store, category and product over 1/3/12 months. Manual line editing compares the original JSON and total amount before saving. Local-only three-month examples are opt-in and not repeatedly inserted. Receipt photos/PDF/OCR remain pending. Tests include `tests/expenses.cjs` and authenticated fixture-only `tests/preferences-connection.cjs`.

`season-effects.js` adds lightweight SVG snowflakes, spring petals, summer flowers and autumn leaves in a fixed, inert, pointer-transparent layer. CSS transforms animate 14 accents on phones and 20 on larger screens; the layer never consumes layout space. A local Mer toggle persists the choice; reduced-motion preferences hide motion, and hidden tabs pause it. Seasonal previews update the shapes without restarting them on ordinary data refreshes.


Recorded savings: the expense dashboard sums only explicitly negative lines classified as `Rabatt`, separately from receipt totals and product drilldowns. Returns or lower prices without a discount line are not inferred as savings. Clicking the savings tile opens the discount rows within the selected period/store. The line editor explains not to subtract discounts twice; new local examples include a separate member discount while preserving the original receipt totals.


First real menu: authenticated startup checks whether a non-demo active recipe exists. Once per device, its first availability switches food views from local examples to real data, leaving the examples intact. After this transition, an explicit choice to use examples survives reopening. Initial weekly view selects the next planned week when the current one is empty; it does not overwrite later manual week navigation. Menu contents and household calendar entries remain in protected Supabase tables, not in this repository.


Meal order: active recipe cards and home suggestions are sorted by explicit planned date, with undated recipes last and deterministic title/ID tie breaking. Equal creation timestamps from a batch insert never determine meal order. Home suggestions show the saved date rather than telling the household to choose a date again.


Pantry imports preserve unknown quantities and use SQL NULL when storage was never stated. Hemma displays these in `Förvaring ej angiven`, and its editor preserves unknown storage until explicitly selected. Confirmed freezer products remain separate from unknown-location products. Household inventory is private Supabase data; it is not seeded in this public repository.

Nutrition: `nutrition.js` displays compact per-portion estimates when a recipe is expanded. Detailed assumptions remain stored privately; data attribution is in settings. Calculations stored privately with each recipe include ingredient gram assumptions and source nutrients, using Livsmedelsverket (CC BY 4.0) plus named manufacturer reference labels. Unknown mince allocations and unspecified fish weights are explicitly labelled reference examples. Actual household brands, cooking losses and matlåda weights are not claimed to be measured. A stored normalized ingredient/base-portion signature hides stale numbers after an edit; proportional planned-portion changes leave per-portion estimates unchanged. Demo values stay labelled examples. `node tests/nutrition.cjs` checks these boundaries.


Recipe clarity: the portion count is shown in its single editable control; the shopping button and recipe intro no longer repeat the same count/base count. Method tabs show method names; the time remains in the card badge. Optional method provenance/image notes live under `Om receptet & bilden`. The real teriyaki recipe now has separate concise and genuinely detailed procedures; household-specific recipes and dietary preferences remain private database data.


Advance preparation: optional `cooking_methods[].preparation` appears as a readable photo overlay before the recipe is expanded, and beside home suggestions when that recipe is featured. It does not create an extra standalone card. `detailed_by_default` lets recipes requiring more guidance open directly in their detailed instruction mode while preserving a short-mode toggle. Photo-source controls remain separate and readable on narrow screens.


Compact browsing: recipes initially show a photo and title; the title/photo expands controls and instructions. Nutrition and portions share a compact row, and one personal note field follows the selected user while retaining both separate ratings and notes. Bought products are available via purchase history rather than a second central list.

Manual ready food: apply `database/manual-ready-food.sql` after the existing cooking migrations. `add_ready_food` saves an independent box (owner, quantity, Kyl/Frys) without inventing a cooking run or consuming pantry stock. Request UUIDs prevent duplicates on retry; household RLS remains required. Local demo boxes stay local and unrelated manual foods never merge on freezing. Checks: `node tests/manual-ready-food.cjs`; the connection test requires `MATPLAN_CODE_FILE` and creates/removes only its uniquely named demo fixtures.


Recipe photo audience comes from `cooking_methods[0].audience` (Irina/Patrik/Gemensamt, default Gemensamt), and is inherited when a recipe batch copies methods. Expanded cards put personal favorites and the date on one compact line below nutrition/portion controls. The week planner offers read-only weekday lunch suggestions from current fridge boxes, allocating each owner’s available quantity only once. Freezer reserve, past days and weekends are excluded; nothing is reserved, consumed or saved as a meal plan. `node tests/lunch-proposals.cjs` checks those boundaries.


Actionable procedures: the real recipe instructions contain cooking actions rather than scheduling/source commentary. `recipe-directions.js` chooses short/detailed steps from the selected cooking method and falls back to the recipe-level steps for older cards. Method tabs show approximate total time. Sources open separately through `Källa`; photo provenance remains in its photo control. No cooking time is presented as a personal test of the household's exact appliance. `node tests/recipe-directions.cjs` covers independent methods and fallback.

Calendar alternate weeks: apply `database/calendar-biweekly.sql` to allow `biweekly` recurrence. It anchors alternate weeks to the Monday of the series start week, applies selected weekdays, honors exclusions and inclusive series end, and preserves multi-day occurrences. UI distinguishes single-day weekly, selected weekdays, and alternate-week patterns. Existing saved events are unchanged. `node tests/calendar.cjs` covers year/DST boundaries and exceptions. `tests/calendar-biweekly-connection.cjs` needs `MATPLAN_CODE_FILE`, tests save/readback and a one-occurrence edit, and removes only its unique temporary event titles.


Observed yield: `database/actual-cooking-yield.sql` adds nullable `cooking_runs.actual_portions` without interpreting historical planned counts as measured yield. The new `finish_cooking_batch` RPC records observed servings independently of recipe scaling, permits more leftovers than originally planned, validates leftovers against an explicitly supplied observed total, and rejects stale recipe/pantry input. Unknown yield stays NULL. Retrying a completed recipe returns its existing run without repeating stock consumption. The older RPC remains available to older clients. Demo mode intercepts the new action locally. Cooked-card nutrition remains labelled per recipe portion, not per measured leftover box. Tests: actual-yield.cjs and actual-yield-connection.cjs (unique is_demo fixtures only).

Model-specific controls: optional `cooking_methods[].appliance_steps` are shown in a small foldable button guide for the selected method; `appliance_manual_url` is accessible through recipe sources. These are instructions for a person operating the appliance, not remote appliance control.


Quick help: a small bell opens six concise Swedish accordion topics for existing recipe, leftovers, shopping and rating actions. It is hidden on the locked screen, has a 46px touch target and writes no data. The guide explains choosing how many portions to freeze/thaw, including an All shortcut. It does not advertise notifications or automatic weekly reservations.


Partial ready-food transfers: apply `database/partial-ready-food-transfer.sql`. The existing freeze/thaw action now opens a quantity dialog, default 1, with an All shortcut. `move_ready_food` atomically subtracts from the source and adds to the other location. Cooked food merges within cooking run/owner; manual food uses its own stable portion group, so unrelated foods with identical names never merge. Request UUIDs and transaction/batch locks prevent duplicate retries and serialize opposite transfers; stale source snapshots are rejected. The legacy whole-row RPC delegates to the same logic. Household RLS is retained; demo transfers remain local. Tests: ready-food-transfer.cjs and ready-food-transfer-connection.cjs (unique demo fixtures only).


Expense evidence: the dashboard offers 1/3/6/12 calendar-month periods, receipt/product completeness, clickable store totals and previous equal-length period comparisons of registered amounts. Missing months remain marked as no receipts; absent or incomplete product evidence is never treated as proven zero spending or savings. Unknown line amounts are excluded. Under/over-specified receipts are checked independently, so their errors cannot cancel into false completeness. Product comparisons require fully reconciled lines in both periods. `node tests/expense-evidence.cjs` covers month/year/leap boundaries, evidence gates, store sums and false-completeness cases.

Shelf check: `pantry-check.js` adds `Kolla kylen` in Hemma, one registered product at a time with `Finns`, `Lite`, `Slut`. `Finns` only clears `needs_check`; `Lite` stores `Lite kvar` with an unknown quantity; `Slut` archives the row, never deletes it. Each answer rejects stale rows by `updated_at` and can be undone in the dialog. Progress marks are local to the device for three days. No schema change. Check: `node tests/pantry-check.cjs`.
