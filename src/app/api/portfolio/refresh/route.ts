import { refreshPortfolioMarketData } from "@/lib/market-data";
import { jsonResponse, normalizeTicker, rateLimit, readJson } from "@/lib/security";
import type { Holding } from "@/lib/types";

export async function POST(request: Request) {
  const limited = rateLimit(request, { keyPrefix: "portfolio-refresh", limit: 20, windowMs: 60_000 });
  if (limited) return limited;

  const body = await readJson<{ holdings?: Holding[] }>(request, 100_000);
  if (body.error) return body.error;

  const holdings = body.data.holdings;
  if (!Array.isArray(holdings) || holdings.length > 100 || !holdings.every(isSafeHolding)) {
    return jsonResponse({ error: "Holdings are invalid." }, { status: 400 });
  }

  const snapshot = await refreshPortfolioMarketData(holdings);
  return jsonResponse(snapshot);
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
      holding.averageCost <= 1_000_000,
  );
}
