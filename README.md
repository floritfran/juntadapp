# JuntadApp

Mobile app to organize meetups (juntadas): split expenses and keep track of board/card game scores. Offline-first, local persistence, built for fast use during the meetup itself.

## Stack

- Expo SDK 58 (React Native, TypeScript strict)
- Expo Router (file-based navigation, typed routes)
- expo-sqlite (local database with versioned migrations)
- expo-crypto (UUIDs), dayjs (dates)
- react-native-svg + react-native-reanimated (ephemeral ruleta picker)
- Jest + jest-expo (babel-preset-expo transform; no ts-jest), ESLint (`eslint-config-expo`)
- No state/form/schema library: forms use local React state and explicit validation (`zod` remains only transitively via the ESLint plugin, not in app code)

## Features (so far)

- People and friend groups management (create, edit name/members, soft delete)
- Search people by name (case- and accent-insensitive) in every people list, with a clear (X) button in the search field
- Create a juntada with participants (manual or from a saved group)
- Search juntadas by name and filter them by any month/year and participating friends (searchable list; all selected participants must be in the juntada)
- Close a juntada when the meetup is over and reopen it later; closed juntadas are read-only (no new or edited expenses, payments or matches)
- Delete a juntada with confirmation; its expenses, registered payments and all played games are removed with it (people and groups are kept)
- Edit a juntada's name and participants; choose whether existing expenses are re-split equally among the new participants (custom exact/percentage splits are reset; not available once a payment has been registered). Unsaved edits are confirmed before leaving. People who paid an expense cannot be removed from the participant list; people who only owe a share can, and balances are recalculated when existing expenses are updated
- Record expenses: payer, amount, participants and split mode (equal, exact amounts or percentages)
- Edit an existing expense; settlements and totals recompute automatically
- Settle a debt: register a payment between two people that cancels the pending transfer
- Settle every pending transfer at once with a single confirmation ("Saldar todo")
- Split expenses equally (deterministic integer remainder), by exact amounts or by percentages (0–100% with two decimals); exact totals and 100% are validated, and percentage shares round deterministically so they always add up to the expense total
- Settlement: direct payments or debt minimization (default)
- Share the settlement summary (total + pending transfers) as plain text to WhatsApp or any app
- Juntadas list with date, participants, total spent and a "Cerrada" badge for closed ones
- Ephemeral random picker (Azar tab): switch between a free-text spinning wheel (remove the last winner to spin again), a "fingers on screen" mode with a 5-second countdown, and a "Grupos" mode that splits typed names into balanced random groups (at least 2, with a "Volver a generar" reroll). Ruleta and Grupos offer a "Cargar rápido" modal to append people from saved groups or active juntadas without duplicates; Azar state is never stored
- Light/dark theme that follows the device color scheme
- Haptic feedback on game actions (score, undo, finish) and other confirmations
- Long lists and player pickers are virtualized (`FlatList`/`SectionList`) for smooth scrolling
- SQLite persistence with migrations
- Casual games section (Juegos tab): start any game without a juntada using saved people or creating a new person on the spot (names are unique); finish it like in a juntada and delete it with the trash icon when you no longer need it
- Games started from a juntada only offer that juntada's active participants as players; deleted people disappear from every player picker
- Games module (per juntada, multiple matches per game, live scorer + stored history):
  - Truco: team score to 30 (15 malas + 15 buenas), 1v1/2v2/3v3 with team assignment, one form with a points input per team per hand, undo last hand
  - Generala: one play per player (the turn passes to the next player after each entry), standard Argentine sheet (upper bonus 35 at 63+, fixed lower values), tachar any box, editable entries
  - Skull King: 10 rounds of one card per player each (round N deals N cards), bid + tricks per player, automatic scoring (exact bid 0 = 10 x round, exact bid N = 20 x N, miss = -10 per unit, missed 0 bid = -10 x round), combat bonus presets and free +/- bonuses, round history with undo
  - FIFA: 1v1 tournament with manually entered goals, in Liga (round-robin with standings and automatic next fecha; configurable matches per opponent, infinite by default) or Copa (single elimination with byes, penalty winners for ties and automatic champion), with undo last match (clears cup advancement when the next round is still pending)
  - Chin Chon: all players start at 0; each round adds its points (or −10 for the round winner), scores are shown from lowest to highest, anyone above 100 is out, and the match ends with the last player standing or the lowest score (you can finish early or keep playing with the remaining players)
  - Bingo: one card per match owned by a single player; choose rows and columns (with the total cells shown), type every cell, save the card, then tap cells to mark them (background changes), edit the card at any time, and get a notice when the first horizontal line or the full bingo is completed

## Download (APK)

Latest Android build: [Google Drive folder](https://drive.google.com/drive/folders/1DPqvbT7XfL8JSFiTTsCJ9n_8GMVHz1lJ)

## Requirements

- Node 22+, npm (migration tests use `node:sqlite`)
- Expo Go (iOS/Android) or an emulator

## Install and run

```bash
npm install
npm start          # dev server; scan the QR code with Expo Go
npm run android
npm run ios
```

## Scripts

| Script                  | Description                     |
| ----------------------- | ------------------------------- |
| `npm start`             | Start the Expo dev server       |
| `npm run android`/`ios` | Run on Android/iOS              |
| `npm test`              | Unit tests (domain + migrations) |
| `npm run typecheck`     | TypeScript check (`--noEmit`)   |
| `npm run lint`          | ESLint over the whole project   |

Run `npm test`, `npm run lint` and `npm run typecheck` before finishing any task.

## Project structure

```
src/app            - Expo Router screens (every file is a route)
src/domain         - pure business logic, unit tested, no RN/Expo imports
src/infrastructure - SQLite migrations + repositories, id generator
src/ui             - theme, formatters, shared components
tests/domain       - domain unit tests
tests/infrastructure - SQLite migration tests (node:sqlite, in-memory)
```

Architecture: `UI (src/app) -> repositories (src/infrastructure/persistence) -> domain (src/domain)`.

## Conventions

- Money in integer ARS (no cents)
- Code and technical docs in English; UI text in Spanish
- Business logic lives in `src/domain` with tests, never inside components
- Soft deletes preserve historical data
- Read `CONTEXT.md` before starting work; keep it updated when decisions change

## Adding a new game

See `CONTEXT.md` → "How To Add A New Game": pure rules in `src/domain/games/<game>/` + tests, then a scorer UI inside the Juegos tab of the juntada detail.
