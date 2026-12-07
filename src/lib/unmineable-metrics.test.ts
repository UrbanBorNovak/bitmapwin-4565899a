import { describe, expect, it } from "vitest";
import { algorithmRates, minedAssets, rigEfficiency, withdrawalProgress } from "./unmineable-metrics";
describe("pool metrics", () => {
  const row = { coin: "XMR", name: "Monero", amount: "0.01061937", amount_mined: "0.01061937", amount_referral: "0", min_withdrawal_threshold: "0.03", is_active: true };
  it("allows only public balance fields and preserves decimal amounts", () => {
    expect(minedAssets([{ ...row, email: "private", address: "private", ip: "private" }])).toEqual([{ coin: "XMR", name: "Monero", balance: "0.01061937", mined: "0.01061937", referral: "0", active: true, threshold: "0.03" }]);
  });
  it("computes progress per coin without summing currencies", () => {
    const asset = minedAssets([row])[0];
    expect(asset).toBeDefined();
    if (!asset) throw new Error("Missing asset");
    expect(withdrawalProgress(asset)).toBeCloseTo(35.3979);
    expect(withdrawalProgress({ ...asset, balance: "0.04" })).toBe(100);
    expect(withdrawalProgress({ ...asset, threshold: null })).toBeNull();
  });
  it("invalid or absent amounts never become fake zero balances", () => {
    expect(minedAssets([{ ...row, amount: undefined }, { ...row, amount: "NaN" }])).toEqual([]);
  });
  it("hashrates combine only within one algorithm and exclude offline workers", () => {
    expect(algorithmRates([{ algorithm: "randomx", hashrate: 9000, online: true }, { algorithm: "randomx", hashrate: 500, online: true }, { algorithm: "pearlpow", hashrate: 87000000000000, online: true }, { algorithm: "randomx", hashrate: 100, online: false }])).toEqual([{ algorithm: "randomx", hashrate: 9500 }, { algorithm: "pearlpow", hashrate: 87000000000000 }]);
  });
  it("efficiency uses watts over hashrate and refuses missing inputs", () => {
    const e = rigEfficiency(10000, 100, 0.2);
    expect(e?.joulesPerKh).toBe(10);
    expect(e?.hashPerWatt).toBe(100);
    expect(e?.dailyKwh).toBeCloseTo(2.4);
    expect(e?.dailyCost).toBeCloseTo(0.48);
    expect(rigEfficiency(0, 100, 0.2)).toBeNull();
    expect(rigEfficiency(10000, 0, 0.2)).toBeNull();
    expect(rigEfficiency(10000, 100, Number.NaN)?.dailyCost).toBeNull();
  });
});
