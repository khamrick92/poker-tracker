# Table Stakes

A phone-first poker night companion for tracking players, fixed-price buy-ins, chip stacks, and first/second-place payouts. It does not deal cards or manage gameplay.

## Payout rule

- Pot = total number of entries × fixed buy-in.
- Second place = highest entry count held by any player × fixed buy-in.
- First place = pot − second-place prize.
- With fewer than two players, the full pot is shown as the first-place prize.

Example: at $20 per entry, players with 3, 2, and 1 entries create a $120 pot. Second place receives $60 and first place receives $60.

## Run locally

Serve this folder with any static web server and open it in a browser. For example:

```powershell
python -m http.server 4173
```

Then visit `http://localhost:4173`. When published to any HTTPS static host, the app can be added to a phone's home screen and will work offline after its first successful load.

## Test

```powershell
node logic.test.js
```

Game state is stored only in the current browser using local storage.
