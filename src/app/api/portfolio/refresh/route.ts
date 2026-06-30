import { NextResponse } from "next/server";
import { refreshPortfolioMarketData } from "@/lib/market-data";
import type { Holding } from "@/lib/types";

export async function POST(request: Request) {
  const body = (await request.json()) as { holdings?: Holding[] };

  if (!Array.isArray(body.holdings)) {
    return NextResponse.json({ error: "Holdings are required." }, { status: 400 });
  }

  const snapshot = await refreshPortfolioMarketData(body.holdings);
  return NextResponse.json(snapshot);
}
