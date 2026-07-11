import { getStockQuote } from "@/lib/market-data";
import { jsonResponse, normalizeTicker, rateLimit } from "@/lib/security";

export async function GET(request: Request) {
  const limited = rateLimit(request, { keyPrefix: "quote", limit: 60, windowMs: 60_000 });
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const ticker = normalizeTicker(searchParams.get("ticker"));

  if (!ticker) {
    return jsonResponse({ error: "A valid ticker is required." }, { status: 400 });
  }

  return jsonResponse(await getStockQuote(ticker));
}
