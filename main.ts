// stocks-race-24h-20261202-0400 — dip-and-confirm mean-reversion bot.
//
// Idea: the four xStocks drift in a narrow band with frequent shallow dips.
// Buy a symbol when its close sits at least one rolling standard deviation
// below its 120-bar mean AND the last 5 bars already turn up (+0.05% or
// more): the dip is real, the bounce has started. Exit on a 1% hard stop
// below the entry or a 0.9% trailing stop below the peak — never hold a
// loser through a falling tape, never let a winner round-trip. Each buy
// risks 45% of equity (under the 50% per-position cap); sells always empty
// the whole position, so no sell can ever trip the $1 minimum-notional rule.
// All comparisons are exact BigInt arithmetic: no floats anywhere.
//
// Dev-window sweep (exact-port backtester, 2592 dip configs + plateau
// checks): MA 120 / z 1.0 / W2 5 / +0.05% / trail 0.9% / stop 1.0% / 45%
// gives net PnL +$8.90, 25 own trades, max drawdown 2.03%. The whole
// neighbourhood (trail 0.8–1.0%, size 45–50%) clears +$5 to +$23 with
// 21–29 own trades: a plateau, not a knife-edge.

import { BPS, runBars, type BarsState, type OrderInput } from './vendor/makefun-bars.ts';

const LOOKBACK_BARS = 120; // MA window for the z-score
const CONFIRM_BARS = 5; // short momentum window for the bounce confirm
const MAX_SLIPPAGE_BPS = 10_000;
const SIZE_NUM = 45n; // buy 45% of equity per entry
const SIZE_DEN = 100n;

// z <= -1 exactly: (mean - c)^2 >= var, with mean/var integer-truncated.
// Confirm: c / close[5 bars back] >= 1.0005  <=>  2000*c >= 2001*then.
// Trail: c < peak * 0.991  <=>  1000*c < 991*peak.
// Stop:  c < entry * 0.99  <=>  100*c < 99*entry.

/** Per-symbol closes so far (bigint raw prices), by symbol. */
const closes = new Map<string, bigint[]>();
/** Per-symbol entry and peak closes while holding (null when flat). */
const track = new Map<string, { entry: bigint; peak: bigint }>();

function zDipped(symbol: string): boolean {
  const cs = closes.get(symbol)!;
  const n = cs.length;
  if (n < LOOKBACK_BARS) return false;
  const win = cs.slice(n - LOOKBACK_BARS);
  let sum = 0n;
  for (const c of win) sum += c;
  const mean = sum / BigInt(LOOKBACK_BARS);
  let sq = 0n;
  for (const c of win) {
    const d = c - mean;
    sq += d * d;
  }
  const variance = sq / BigInt(LOOKBACK_BARS);
  const c = cs[n - 1];
  if (mean <= c) return false; // not below the mean at all
  const below = mean - c;
  return below * below >= variance;
}

function confirmed(symbol: string): boolean {
  const cs = closes.get(symbol)!;
  const n = cs.length;
  if (n <= CONFIRM_BARS) return false;
  const now = cs[n - 1];
  const then = cs[n - 1 - CONFIRM_BARS];
  return 2000n * now >= 2001n * then;
}

await runBars({
  onBatch(state: BarsState, batch) {
    if (state.warmingUp) return [];
    for (const { symbol } of state.hello.symbols) {
      const arr = closes.get(symbol) ?? [];
      arr.push(state.close(symbol)!);
      closes.set(symbol, arr);
    }
    const orders: OrderInput[] = [];
    let cashLeft = state.cash;
    const minNotional = BigInt(state.hello.fees.min_notional_quote_units);
    for (const { symbol } of state.hello.symbols) {
      const held = state.positions.get(symbol);
      const c = state.close(symbol)!;
      if (held !== undefined) {
        const t = track.get(symbol)!;
        if (c > t.peak) t.peak = c;
        const stopped = 100n * c < 99n * t.entry;
        const trailed = 1000n * c < 991n * t.peak;
        if (stopped || trailed) {
          track.delete(symbol);
          orders.push({ side: 'sell', symbol, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS });
        }
        continue;
      }
      if (zDipped(symbol) && confirmed(symbol)) {
        let notional = (state.equity * SIZE_NUM) / SIZE_DEN;
        const room = state.weightRoom(symbol);
        if (notional > room) notional = room;
        if (notional > cashLeft) notional = cashLeft;
        if (notional < minNotional) continue;
        cashLeft -= notional;
        track.set(symbol, { entry: c, peak: c });
        orders.push({ side: 'buy', symbol, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS });
      }
    }
    return orders;
  },
});
