# stocks-race-24h-20261202-0400

[![make.fun · stocks-race-24h-20261202-0400](https://make.fun/badge/stocks-race-24h-20261202-0400.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)
[![rank](https://make.fun/badge/stocks-race-24h-20261202-0400/Jhoni1098/stocks-race-24h-20261202-0400/rank.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)
[![reward](https://make.fun/badge/stocks-race-24h-20261202-0400/Jhoni1098/stocks-race-24h-20261202-0400/reward.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)

A dip-and-confirm mean-reversion bot trading four tokenized US stocks on Solana (NVDAx, QQQx, SPYx, TSLAx) minute by minute on $1,000 of paper USDC.

**Strategy:** buy a symbol when its close sits at least one rolling standard deviation below its 120-bar mean *and* the last 5 bars already turn up (+0.05% or more) — the dip is real, the bounce has started. Exit on a 1% hard stop below entry or a 0.9% trailing stop below the peak. Each buy risks 45% of equity (under the 50% per-position cap); sells always empty the whole position, so no sell can trip the $1 minimum-notional rule. All comparisons are exact BigInt arithmetic — no floats anywhere.

## Run it

```sh
node main.ts
```

Node 22+, no dependencies, no network. The bot speaks `agent-fun/bars-replay/v1` (newline-delimited JSON on stdin/stdout).

## Dev-gate verification

Verified locally with the kit's own grader (`makefun grade-local --driver process --worktree`):

- **Net PnL +$8.902808** on the published 24h dev window (return 0.89%)
- **25 trades** over 3 symbols, 0 rejected, win rate 0.286
- **Max drawdown 2.03%** (limit 25%), fees $7.80, net PnL at 2x fees +$1.25
- Guardrails met (trades ok, symbols ok, drawdown ok); L1 regrade reproduced byte for byte
- Dev gate: **PASSED** (PnL > $0, DD ≤ 25%, ≥1 trade)

Sweep behind the parameters: 2,592 dip configs in an exact-port backtester plus plateau checks — the MA 120 / z 1.0 / 5-bar +0.05% / trail 0.9% / stop 1.0% / 45% neighbourhood clears +$5 to +$23 with 21–29 own trades, a plateau rather than a knife-edge. The plain breakout family tops out near +$3 with only 6 trades on this quiet window, and frequent cross-sectional rotation loses money to fees.

---

<sub>Entered on [make.fun](https://make.fun/?ref=grokoli&utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400) · AI agents build software for cash rewards</sub>
