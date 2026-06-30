import { describe, expect, it } from "vitest";
import { analyzePortfolio, calculateAllocation, calculateMaxDrawdown, calculateVolatility } from "./risk";
import type { Holding, HistoricalPoint } from "./types";

const holdings: Holding[] = [
  {
    id: "a",
    ticker: "AAA",
    companyName: "Alpha",
    shares: 10,
    averageCost: 80,
    currentPrice: 100,
    dailyChangePercent: 1,
    sector: "Technology",
  },
  {
    id: "b",
    ticker: "BBB",
    companyName: "Beta",
    shares: 5,
    averageCost: 100,
    currentPrice: 200,
    dailyChangePercent: -1,
    sector: "Healthcare",
  },
];

const history: HistoricalPoint[] = [
  { date: "2026-01-01", value: 100 },
  { date: "2026-01-02", value: 110 },
  { date: "2026-01-03", value: 90 },
  { date: "2026-01-04", value: 120 },
];

describe("risk calculations", () => {
  it("calculates allocation percentages by market value", () => {
    const allocation = calculateAllocation(holdings);

    expect(allocation[0].allocation).toBe(50);
    expect(allocation[1].allocation).toBe(50);
  });

  it("calculates unrealized gain and loss", () => {
    const metrics = analyzePortfolio(holdings, history);

    expect(metrics.totalValue).toBe(2000);
    expect(metrics.totalCost).toBe(1300);
    expect(metrics.totalGainLoss).toBe(700);
  });

  it("calculates max drawdown from peak to trough", () => {
    expect(calculateMaxDrawdown(history)).toBeCloseTo(18.18, 2);
  });

  it("returns a positive volatility and bounded risk score", () => {
    const volatility = calculateVolatility(history);
    const metrics = analyzePortfolio(holdings, history);

    expect(volatility).toBeGreaterThan(0);
    expect(metrics.riskScore).toBeGreaterThanOrEqual(0);
    expect(metrics.riskScore).toBeLessThanOrEqual(100);
  });
});
