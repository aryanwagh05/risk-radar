import { NextResponse } from "next/server";
import { getHistoricalSeries } from "@/lib/market-data";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const ticker = searchParams.get("ticker") ?? "SPY";

  return NextResponse.json(await getHistoricalSeries(ticker));
}
