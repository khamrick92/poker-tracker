(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.TableStakesLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function getPayouts(players, buyIn) {
    const entries = players.reduce((sum, player) => sum + player.buyIns, 0);
    const pot = entries * buyIn;
    const maxBuyIns = players.length ? Math.max(...players.map(player => player.buyIns)) : 0;
    const second = players.length >= 2 ? Math.min(pot, maxBuyIns * buyIn) : 0;
    return { entries, pot, maxBuyIns, second, first: pot - second };
  }

  function getChipBreakdown(target, denominations) {
    const denoms = denominations.filter(d => d <= target);
    if (!denoms.length) return null;
    const gcd = (a, b) => b ? gcd(b, a % b) : a;
    const common = denoms.reduce(gcd);
    if (target % common !== 0) return null;

    const scaledTarget = target / common;
    const scaled = denoms.map(d => d / common);
    const maxChips = 70;
    const minChips = Math.min(20, Math.ceil(target / Math.max(...denoms)));
    let states = new Map([["0:0", { score: 0, counts: [], value: 0, chips: 0 }]]);

    scaled.forEach((denom, index) => {
      const next = new Map();
      for (const item of states.values()) {
        const maxCount = Math.min(24, Math.floor((scaledTarget - item.value) / denom), maxChips - item.chips);
        for (let count = 0; count <= maxCount; count++) {
          const value = item.value + count * denom;
          const chips = item.chips + count;
          const usageReward = count > 0 ? 17 : 0;
          const countPenalty = count > 0 ? Math.abs(count - 8) * 0.7 : 0;
          const highChipPenalty = index === scaled.length - 1 && count > 4 ? (count - 4) * 2 : 0;
          const candidate = {
            score: item.score + usageReward - countPenalty - highChipPenalty,
            counts: [...item.counts, count], value, chips
          };
          const key = `${value}:${chips}`;
          if (!next.has(key) || next.get(key).score < candidate.score) next.set(key, candidate);
        }
      }
      states = next;
    });

    let best = null;
    for (const candidate of states.values()) {
      if (candidate.value !== scaledTarget) continue;
      const chipPenalty = Math.abs(candidate.chips - 40) * 1.25 + (candidate.chips < minChips ? (minChips - candidate.chips) * 4 : 0);
      const finalScore = candidate.score - chipPenalty;
      if (!best || finalScore > best.score) best = { score: finalScore, counts: candidate.counts };
    }
    if (!best) return null;
    return denoms.map((denomination, i) => ({ denomination, count: best.counts[i] })).filter(item => item.count > 0);
  }

  return { getPayouts, getChipBreakdown };
});
