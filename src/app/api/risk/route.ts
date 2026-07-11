import { analyzePortfolio } from "@/lib/risk";
import { jsonResponse, normalizeTicker, rateLimit, readJson } from "@/lib/security";
import type { HistoricalPoint, Holding } from "@/lib/types";

export async function POST(request: Request) {
  const limited = rateLimit(request, { keyPrefix: "risk", limit: 60, windowMs: 60_000 });
  if (limited) return limited;

  const body = await readJson<{ holdings?: Holding[]; history?: HistoricalPoint[] }>(request, 200_000);
  if (body.error) return body.error;

  const holdings = body.data.holdings;
  const history = body.data.history;

  if (!Array.isArray(holdings) || holdings.length > 100 || !holdings.every(isSafeHolding)) {
    return jsonResponse({ error: "Holdings are invalid." }, { status: 400 });
  }

  if (!Array.isArray(history) || history.length > 500 || !history.every(isSafeHistoryPoint)) {
    return jsonResponse({ error: "History is invalid." }, { status: 400 });
  }

  return jsonResponse(analyzePortfolio(holdings, history));
}

function isSafeHolding(holding: Holding) {
  return Boolean(
    holding &&
      normalizeTicker(holding.ticker) &&
      Number.isFinite(holding.shares) &&
      holding.shares > 0 &&
      holding.shares <= 1_000_000 &&
      Number.isFinite(holding.averageCost) &&
      holding.averageCost > 0 &&
      holding.averageCost <= 1_000_000 &&
      Number.isFinite(holding.currentPrice) &&
      holding.currentPrice > 0 &&
      holding.currentPrice <= 1_000_000,
  );
}

function isSafeHistoryPoint(point: HistoricalPoint) {
  return Boolean(
    point &&
      /^\d{4}-\d{2}-\d{2}$/.test(point.date) &&
      Number.isFinite(point.value) &&
      point.value >= 0 &&
      point.value <= 10_000_000_000,
  );
}
