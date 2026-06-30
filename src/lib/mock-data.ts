import type { Holding, HistoricalPoint } from "./types";

export const mockQuotes: Record<string, Omit<Holding, "id" | "shares" | "averageCost">> = {
  AAPL: {
    ticker: "AAPL",
    companyName: "Apple Inc.",
    currentPrice: 214.78,
    dailyChangePercent: 0.82,
    sector: "Technology",
  },
  MSFT: {
    ticker: "MSFT",
    companyName: "Microsoft Corp.",
    currentPrice: 489.12,
    dailyChangePercent: 0.45,
    sector: "Technology",
  },
  NVDA: {
    ticker: "NVDA",
    companyName: "NVIDIA Corp.",
    currentPrice: 146.65,
    dailyChangePercent: 1.94,
    sector: "Semiconductors",
  },
  TSLA: {
    ticker: "TSLA",
    companyName: "Tesla Inc.",
    currentPrice: 184.32,
    dailyChangePercent: -1.28,
    sector: "Consumer Discretionary",
  },
  AMZN: {
    ticker: "AMZN",
    companyName: "Amazon.com Inc.",
    currentPrice: 221.44,
    dailyChangePercent: 0.38,
    sector: "Consumer Discretionary",
  },
  GOOGL: {
    ticker: "GOOGL",
    companyName: "Alphabet Inc.",
    currentPrice: 176.91,
    dailyChangePercent: -0.14,
    sector: "Communication Services",
  },
  SPY: {
    ticker: "SPY",
    companyName: "SPDR S&P 500 ETF",
    currentPrice: 612.84,
    dailyChangePercent: 0.26,
    sector: "Broad Market ETF",
  },
};

export const demoHoldings: Holding[] = [
  {
    id: "demo-aapl",
    ticker: "AAPL",
    companyName: "Apple Inc.",
    shares: 18,
    averageCost: 168.2,
    currentPrice: mockQuotes.AAPL.currentPrice,
    dailyChangePercent: mockQuotes.AAPL.dailyChangePercent,
    sector: mockQuotes.AAPL.sector,
  },
  {
    id: "demo-msft",
    ticker: "MSFT",
    companyName: "Microsoft Corp.",
    shares: 7,
    averageCost: 402.5,
    currentPrice: mockQuotes.MSFT.currentPrice,
    dailyChangePercent: mockQuotes.MSFT.dailyChangePercent,
    sector: mockQuotes.MSFT.sector,
  },
  {
    id: "demo-nvda",
    ticker: "NVDA",
    companyName: "NVIDIA Corp.",
    shares: 42,
    averageCost: 92.1,
    currentPrice: mockQuotes.NVDA.currentPrice,
    dailyChangePercent: mockQuotes.NVDA.dailyChangePercent,
    sector: mockQuotes.NVDA.sector,
  },
  {
    id: "demo-spy",
    ticker: "SPY",
    companyName: "SPDR S&P 500 ETF",
    shares: 10,
    averageCost: 538.4,
    currentPrice: mockQuotes.SPY.currentPrice,
    dailyChangePercent: mockQuotes.SPY.dailyChangePercent,
    sector: mockQuotes.SPY.sector,
  },
  {
    id: "demo-tsla",
    ticker: "TSLA",
    companyName: "Tesla Inc.",
    shares: 8,
    averageCost: 216.7,
    currentPrice: mockQuotes.TSLA.currentPrice,
    dailyChangePercent: mockQuotes.TSLA.dailyChangePercent,
    sector: mockQuotes.TSLA.sector,
  },
];

export function getMockHistory(seed = 1, days = 120): HistoricalPoint[] {
  const points: HistoricalPoint[] = [];
  let value = 100000 + seed * 1250;
  const start = new Date();
  start.setDate(start.getDate() - days);

  for (let index = 0; index < days; index += 1) {
    const wave = Math.sin((index + seed) / 7) * 0.008;
    const cycle = Math.cos((index + seed) / 19) * 0.006;
    const drift = 0.0009;
    const shock = index % 37 === 0 ? -0.026 : 0;
    value *= 1 + wave + cycle + drift + shock;
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    points.push({ date: date.toISOString().slice(0, 10), value: Math.round(value) });
  }

  return points;
}

export function getQuoteFallback(ticker: string) {
  const normalized = ticker.toUpperCase();
  return (
    mockQuotes[normalized] ?? {
      ticker: normalized,
      companyName: `${normalized} Corp.`,
      currentPrice: 100 + normalized.charCodeAt(0) * 0.71,
      dailyChangePercent: ((normalized.charCodeAt(0) % 7) - 3) / 2,
      sector: "Unclassified",
    }
  );
}
