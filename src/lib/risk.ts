import type { Holding, HistoricalPoint, PortfolioRiskMetrics, RiskLevel } from "./types";

const round = (value: number, decimals = 2) => Number(value.toFixed(decimals));

export function calculateAllocation(holdings: Holding[]) {
  const totalValue = holdings.reduce((sum, holding) => sum + holding.shares * holding.currentPrice, 0);

  return holdings.map((holding) => ({
    ...holding,
    marketValue: holding.shares * holding.currentPrice,
    costBasis: holding.shares * holding.averageCost,
    unrealizedGain: holding.shares * (holding.currentPrice - holding.averageCost),
    unrealizedGainPercent:
      holding.averageCost > 0 ? ((holding.currentPrice - holding.averageCost) / holding.averageCost) * 100 : 0,
    allocation: totalValue > 0 ? ((holding.shares * holding.currentPrice) / totalValue) * 100 : 0,
  }));
}

export function calculateDailyReturns(history: HistoricalPoint[]) {
  return history.slice(1).map((point, index) => {
    const previous = history[index].value;
    return previous > 0 ? (point.value - previous) / previous : 0;
  });
}

export function calculateVolatility(history: HistoricalPoint[]) {
  const returns = calculateDailyReturns(history);
  if (returns.length < 2) return 0;
  const mean = returns.reduce((sum, value) => sum + value, 0) / returns.length;
  const variance = returns.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (returns.length - 1);
  return Math.sqrt(variance) * Math.sqrt(252) * 100;
}

export function calculateMaxDrawdown(history: HistoricalPoint[]) {
  let peak = history[0]?.value ?? 0;
  let maxDrawdown = 0;

  for (const point of history) {
    peak = Math.max(peak, point.value);
    if (peak > 0) {
      maxDrawdown = Math.min(maxDrawdown, (point.value - peak) / peak);
    }
  }

  return Math.abs(maxDrawdown) * 100;
}

export function calculateValueAtRisk(totalValue: number, annualizedVolatility: number) {
  const dailyVolatility = annualizedVolatility / 100 / Math.sqrt(252);
  return totalValue * dailyVolatility * 1.65;
}

function classifyRisk(score: number): RiskLevel {
  if (score < 25) return "Low";
  if (score < 50) return "Moderate";
  if (score < 75) return "High";
  return "Very High";
}

export function analyzePortfolio(holdings: Holding[], history: HistoricalPoint[]): PortfolioRiskMetrics {
  const analyzedHoldings = calculateAllocation(holdings);
  const totalValue = analyzedHoldings.reduce((sum, holding) => sum + holding.marketValue, 0);
  const totalCost = analyzedHoldings.reduce((sum, holding) => sum + holding.costBasis, 0);
  const totalGainLoss = totalValue - totalCost;
  const dailyChange = analyzedHoldings.reduce(
    (sum, holding) => sum + holding.marketValue * (holding.dailyChangePercent / 100),
    0,
  );
  const largest = [...analyzedHoldings].sort((a, b) => b.allocation - a.allocation)[0];
  const largestAllocation = largest?.allocation ?? 0;
  const sectorCount = new Set(analyzedHoldings.map((holding) => holding.sector)).size;
  const diversificationScore = holdings.length === 0 ? 0 : Math.min(100, holdings.length * 13 + sectorCount * 8);
  const concentrationRisk = Math.min(100, largestAllocation * 1.35 + Math.max(0, 5 - holdings.length) * 7);
  const annualizedVolatility = calculateVolatility(history);
  const maxDrawdown = calculateMaxDrawdown(history);
  const valueAtRisk95 = calculateValueAtRisk(totalValue, annualizedVolatility);
  const volatilityRisk = Math.min(100, annualizedVolatility * 2.1);
  const drawdownRisk = Math.min(100, maxDrawdown * 2.4);
  const diversificationRisk = Math.max(0, 100 - diversificationScore);
  const riskScore = Math.min(
    100,
    concentrationRisk * 0.33 + volatilityRisk * 0.28 + drawdownRisk * 0.23 + diversificationRisk * 0.16,
  );
  const riskLevel = classifyRisk(riskScore);
  const riskBreakdown = [
    {
      name: "Concentration",
      score: round(concentrationRisk),
      explanation: "Measures how much of the portfolio depends on the largest position.",
    },
    {
      name: "Volatility",
      score: round(volatilityRisk),
      explanation: "Estimates how much the portfolio value may fluctuate over a year.",
    },
    {
      name: "Drawdown",
      score: round(drawdownRisk),
      explanation: "Looks at the largest peak-to-trough decline in the available price history.",
    },
    {
      name: "Diversification",
      score: round(diversificationRisk),
      explanation: "Penalizes portfolios with few holdings or narrow sector exposure.",
    },
  ];
  const mainRiskFactor = [...riskBreakdown].sort((a, b) => b.score - a.score)[0]?.name ?? "Concentration";
  const suggestedReview =
    mainRiskFactor === "Diversification"
      ? "Review whether your holdings span enough companies and sectors."
      : mainRiskFactor === "Concentration"
        ? "Review how much the largest position drives portfolio outcomes."
        : "Review how recent swings could affect short-term cash needs.";

  return {
    totalValue: round(totalValue),
    totalCost: round(totalCost),
    totalGainLoss: round(totalGainLoss),
    totalGainLossPercent: totalCost > 0 ? round((totalGainLoss / totalCost) * 100) : 0,
    dailyChange: round(dailyChange),
    largestHolding: largest?.ticker ?? "N/A",
    largestAllocation: round(largestAllocation),
    concentrationRisk: round(concentrationRisk),
    diversificationScore: round(diversificationScore),
    annualizedVolatility: round(annualizedVolatility),
    maxDrawdown: round(maxDrawdown),
    valueAtRisk95: round(valueAtRisk95),
    riskScore: round(riskScore),
    riskLevel,
    holdings: analyzedHoldings.map((holding) => ({
      ...holding,
      marketValue: round(holding.marketValue),
      costBasis: round(holding.costBasis),
      unrealizedGain: round(holding.unrealizedGain),
      unrealizedGainPercent: round(holding.unrealizedGainPercent),
      allocation: round(holding.allocation),
    })),
    riskBreakdown,
    summary: `Your portfolio is ${riskLevel.toLowerCase()} risk because ${mainRiskFactor.toLowerCase()} is the largest contributor to the current score.`,
    mainRiskFactor,
    suggestedReview,
  };
}
