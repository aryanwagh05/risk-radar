import { getMockHistory, getQuoteFallback } from "./mock-data";
import { withTimeout } from "./security";
import type { HistoricalPoint, Holding } from "./types";

const secondsPerDay = 24 * 60 * 60;

function stooqSymbol(ticker: string) {
  return ticker.toLowerCase().includes(".") ? ticker.toLowerCase() : `${ticker.toLowerCase()}.us`;
}

function parseCsv(text: string) {
  const [headerLine, ...rows] = text.trim().split(/\r?\n/);
  const headers = headerLine.split(",");
  return rows.map((row) => {
    const values = row.split(",");
    return Object.fromEntries(headers.map((header, index) => [header, values[index]]));
  });
}

async function getFinnhubQuote(ticker: string) {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) throw new Error("Finnhub key missing");

  const quoteUrl = new URL("https://finnhub.io/api/v1/quote");
  quoteUrl.searchParams.set("symbol", ticker.toUpperCase());
  quoteUrl.searchParams.set("token", apiKey);

  const profileUrl = new URL("https://finnhub.io/api/v1/stock/profile2");
  profileUrl.searchParams.set("symbol", ticker.toUpperCase());
  profileUrl.searchParams.set("token", apiKey);

  const timeout = withTimeout(8_000);
  const [quoteResponse, profileResponse] = await Promise.all([
    fetch(quoteUrl, { next: { revalidate: 60 }, signal: timeout.signal }),
    fetch(profileUrl, { next: { revalidate: 3600 }, signal: timeout.signal }),
  ]).finally(timeout.clear);
  const quote = await quoteResponse.json();
  const profile = profileResponse.ok ? await profileResponse.json() : {};
  const currentPrice = Number(quote.c);
  const previousClose = Number(quote.pc);

  if (!Number.isFinite(currentPrice) || currentPrice <= 0) {
    throw new Error("Finnhub quote unavailable");
  }

  return {
    ticker: ticker.toUpperCase(),
    companyName: String(profile.name ?? getQuoteFallback(ticker).companyName),
    currentPrice,
    dailyChangePercent: Number.isFinite(previousClose) && previousClose > 0 ? ((currentPrice - previousClose) / previousClose) * 100 : 0,
    sector: String(profile.finnhubIndustry ?? getQuoteFallback(ticker).sector),
    source: "finnhub",
  };
}

async function getFinnhubHistory(ticker: string) {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) throw new Error("Finnhub key missing");

  const to = Math.floor(Date.now() / 1000);
  const from = to - 190 * secondsPerDay;
  const url = new URL("https://finnhub.io/api/v1/stock/candle");
  url.searchParams.set("symbol", ticker.toUpperCase());
  url.searchParams.set("resolution", "D");
  url.searchParams.set("from", String(from));
  url.searchParams.set("to", String(to));
  url.searchParams.set("token", apiKey);

  const timeout = withTimeout(8_000);
  const response = await fetch(url, { next: { revalidate: 3600 }, signal: timeout.signal }).finally(timeout.clear);
  const data = await response.json();

  if (data.s !== "ok" || !Array.isArray(data.t) || !Array.isArray(data.c)) {
    throw new Error("Finnhub history unavailable");
  }

  const points: HistoricalPoint[] = data.t
    .map((timestamp: number, index: number) => ({
      date: new Date(timestamp * 1000).toISOString().slice(0, 10),
      value: Number(data.c[index]),
    }))
    .filter((point: HistoricalPoint) => Number.isFinite(point.value) && point.value > 0)
    .slice(-180);

  if (points.length < 30) {
    throw new Error("Finnhub history unavailable");
  }

  return points;
}

async function getYahooChart(ticker: string) {
  const timeout = withTimeout(8_000);
  const response = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=6mo&interval=1d`, {
    next: { revalidate: 300 },
    signal: timeout.signal,
  }).finally(timeout.clear);
  const data = await response.json();
  const result = data?.chart?.result?.[0];
  const meta = result?.meta;
  const timestamps = result?.timestamp as number[] | undefined;
  const closes = result?.indicators?.quote?.[0]?.close as Array<number | null> | undefined;
  const currentPrice = Number(meta?.regularMarketPrice);

  if (!Number.isFinite(currentPrice) || currentPrice <= 0 || !timestamps || !closes) {
    throw new Error("Yahoo chart unavailable");
  }

  const points: HistoricalPoint[] = timestamps
    .map((timestamp, index) => ({
      date: new Date(timestamp * 1000).toISOString().slice(0, 10),
      value: Number(closes[index]),
    }))
    .filter((point) => Number.isFinite(point.value) && point.value > 0);

  if (points.length < 30) {
    throw new Error("Yahoo history unavailable");
  }

  const previousClose = points.at(-2)?.value ?? points.at(-1)?.value ?? currentPrice;
  const dailyChangePercent = previousClose > 0 ? ((currentPrice - previousClose) / previousClose) * 100 : 0;

  return {
    quote: {
      ticker: String(meta?.symbol ?? ticker).toUpperCase(),
      companyName: String(meta?.longName ?? meta?.shortName ?? getQuoteFallback(ticker).companyName),
      currentPrice,
      dailyChangePercent,
      sector: getQuoteFallback(ticker).sector,
      source: "yahoo-delayed",
    },
    points,
  };
}

async function getStooqQuote(ticker: string) {
  const timeout = withTimeout(8_000);
  const response = await fetch(`https://stooq.com/q/l/?s=${stooqSymbol(ticker)}&f=sd2t2ohlcv&h&e=csv`, {
    next: { revalidate: 300 },
    signal: timeout.signal,
  }).finally(timeout.clear);
  const [quote] = parseCsv(await response.text());
  const close = Number(quote?.Close);
  const open = Number(quote?.Open);

  if (!Number.isFinite(close) || close <= 0) {
    throw new Error("Stooq quote unavailable");
  }

  const dailyChangePercent = Number.isFinite(open) && open > 0 ? ((close - open) / open) * 100 : 0;
  const fallback = getQuoteFallback(ticker);

  return {
    ticker: ticker.toUpperCase(),
    companyName: fallback.companyName,
    currentPrice: close,
    dailyChangePercent,
    sector: fallback.sector,
    source: "stooq-delayed",
  };
}

async function getStooqHistory(ticker: string) {
  const timeout = withTimeout(8_000);
  const response = await fetch(`https://stooq.com/q/d/l/?s=${stooqSymbol(ticker)}&i=d`, {
    next: { revalidate: 3600 },
    signal: timeout.signal,
  }).finally(timeout.clear);
  const rows = parseCsv(await response.text());
  const points = rows
    .map((row) => ({ date: row.Date, value: Number(row.Close) }))
    .filter((point) => point.date && Number.isFinite(point.value) && point.value > 0)
    .slice(-180);

  if (points.length < 30) {
    throw new Error("Stooq history unavailable");
  }

  return points;
}

export async function getStockQuote(ticker: string) {
  const normalized = ticker.toUpperCase();
  const apiKey = process.env.MARKET_DATA_API_KEY;

  try {
    return await getFinnhubQuote(normalized);
  } catch {
    // Continue to delayed chart providers, then Alpha Vantage/fallback.
  }

  try {
    return (await getYahooChart(normalized)).quote;
  } catch {
    // Continue to other providers.
  }

  try {
    return await getStooqQuote(normalized);
  } catch {
    // Continue to Alpha Vantage if configured, then high-quality fallback data.
  }

  if (!apiKey) {
    return { ...getQuoteFallback(normalized), source: "fallback" };
  }

  try {
    const url = new URL("https://www.alphavantage.co/query");
    url.searchParams.set("function", "GLOBAL_QUOTE");
    url.searchParams.set("symbol", normalized);
    url.searchParams.set("apikey", apiKey);
    const timeout = withTimeout(8_000);
    const response = await fetch(url, { next: { revalidate: 300 }, signal: timeout.signal }).finally(timeout.clear);
    const data = await response.json();
    const quote = data["Global Quote"];
    const price = Number(quote?.["05. price"]);
    const changePercent = Number(String(quote?.["10. change percent"] ?? "0").replace("%", ""));

    if (!Number.isFinite(price) || price <= 0) {
      return { ...getQuoteFallback(normalized), source: "fallback" };
    }

    return {
      ticker: normalized,
      companyName: normalized,
      currentPrice: price,
      dailyChangePercent: Number.isFinite(changePercent) ? changePercent : 0,
      sector: "Market Data",
      source: "alpha-vantage",
    };
  } catch {
    return { ...getQuoteFallback(normalized), source: "fallback" };
  }
}

export async function getHistoricalSeries(ticker = "SPY") {
  const apiKey = process.env.MARKET_DATA_API_KEY;

  try {
    return { points: await getFinnhubHistory(ticker.toUpperCase()), source: "finnhub" };
  } catch {
    // Continue to delayed chart providers, then Alpha Vantage/fallback.
  }

  try {
    return { points: (await getYahooChart(ticker.toUpperCase())).points, source: "yahoo-delayed" };
  } catch {
    // Continue to other providers.
  }

  try {
    return { points: await getStooqHistory(ticker), source: "stooq-delayed" };
  } catch {
    // Continue to Alpha Vantage if configured, then deterministic fallback history.
  }

  if (!apiKey) {
    return { points: getMockHistory(ticker.charCodeAt(0)), source: "fallback" };
  }

  try {
    const url = new URL("https://www.alphavantage.co/query");
    url.searchParams.set("function", "TIME_SERIES_DAILY");
    url.searchParams.set("symbol", ticker.toUpperCase());
    url.searchParams.set("apikey", apiKey);
    const timeout = withTimeout(8_000);
    const response = await fetch(url, { next: { revalidate: 3600 }, signal: timeout.signal }).finally(timeout.clear);
    const data = await response.json();
    const series = data["Time Series (Daily)"] as Record<string, { "4. close": string }> | undefined;

    if (!series) {
      return { points: getMockHistory(ticker.charCodeAt(0)), source: "fallback" };
    }

    const points = Object.entries(series)
      .slice(0, 120)
      .map(([date, value]) => ({ date, value: Number(value["4. close"]) }))
      .filter((point) => Number.isFinite(point.value))
      .reverse();

    return { points: points.length > 10 ? points : getMockHistory(ticker.charCodeAt(0)), source: "alpha-vantage" };
  } catch {
    return { points: getMockHistory(ticker.charCodeAt(0)), source: "fallback" };
  }
}

export async function refreshPortfolioMarketData(holdings: Holding[]) {
  const refreshedHoldings = await Promise.all(
    holdings.map(async (holding) => {
      const quote = await getStockQuote(holding.ticker);
      return {
        ...holding,
        companyName: holding.companyName || quote.companyName,
        currentPrice: quote.currentPrice,
        dailyChangePercent: quote.dailyChangePercent,
        sector: quote.sector,
      };
    }),
  );

  const histories = await Promise.all(
    refreshedHoldings.map(async (holding) => {
      const history = await getHistoricalSeries(holding.ticker);
      return { holding, history };
    }),
  );

  const usableHistories = histories.filter(({ history }) => history.points.length > 0);
  const dates = usableHistories[0]?.history.points.map((point) => point.date) ?? getMockHistory(7).map((point) => point.date);
  const portfolioHistory: HistoricalPoint[] = dates.map((date, index) => {
    const value = usableHistories.reduce((sum, { holding, history }) => {
      const points = history.points;
      const point = points[Math.min(index, points.length - 1)];
      const latest = points[points.length - 1]?.value || holding.currentPrice;
      const currentPositionValue = holding.shares * holding.currentPrice;
      return sum + (latest > 0 ? currentPositionValue * (point.value / latest) : currentPositionValue);
    }, 0);

    return { date, value: Math.round(value) };
  });

  const liveSources = histories.filter(({ history }) => history.source !== "fallback").length;

  return {
    holdings: refreshedHoldings,
    history: portfolioHistory,
    source: liveSources > 0 ? "live" : "fallback",
    updatedAt: new Date().toISOString(),
    message:
      liveSources > 0
        ? "Using delayed market data where available."
        : "Using fallback market data because live quote/history providers were unavailable.",
  };
}
