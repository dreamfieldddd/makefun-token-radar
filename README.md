[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/dreamfieldddd/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/dreamfieldddd/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

# makefun-token-radar

A token launch radar: it reads a sealed DefiLlama snapshot of 758 protocols and ranks the ones that record no token yet by an implied value — what a token would be worth if the protocol's record stayed as it is — with a concrete farm plan for every row.

## The model (radar-2)

`implied = TVL × category multiple × growth multiplier × maturity multiplier × reach multiplier`

- **Category multiple** — what tokenised peers in the same DefiLlama category capitalise TVL at (DEXes 0.50×, lending 0.45×, services 0.20×, default 0.25×). The full table is in `lib/model.ts` and stated on the dashboard.
- **Growth** — the 7-day TVL change, weighted 0.6 and clamped to −50%…+100%, floored so one bad week cannot take a value below 0.55×.
- **Maturity** — 0.65 + 0.35 × min(age, 1460 days)/1460: up to four years of operating with no token.
- **Reach** — +5% per additional chain served, capped at 1.30×.

No protocol name is special-cased; one function scores every row, and the dashboard recomputes each row in the page so a reader can check the arithmetic. Protocols that already have a token are never ranked — they are shown separately at the market's own market cap.

## The board

226 rows: all 40 watchlist protocols (TVL ≥ $50M, no token recorded, not a wrapped/staked product of a trading token) plus 186 early finds below the floor. Every row carries a tier (Established / Emerging / Early) and a 6-step farm plan with costs and times, generated from the protocol's own category, chains, TVL and age.

## Running it

Node.js 22+, standard library only:

```
node main.ts --input <snapshot.json|directory>   # writes board.json, data.js, dashboard/, screenshots/, dossier.json to /output (or $MAKEFUN_OUTPUT_DIR)
```

The dashboard is fully offline: `dashboard/index.html` + `app.css` + `app.js` render `../data.js` with search, category/chain/tier filters, a watchlist toggle, four sort orders, a per-protocol detail view, and a separate already-trading view.

## Screenshots

The three dashboard screenshots live in `shots-src/` as base64 text (`.jpg.b64`) because this repository is pushed through a text-only channel that cannot carry binary files. `main.ts` decodes them into real JPEGs in `/output/screenshots/` on every run, so the graded output holds exactly the images shown in the dossier.
