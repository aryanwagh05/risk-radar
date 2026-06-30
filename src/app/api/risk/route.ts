import { NextResponse } from "next/server";
import { analyzePortfolio } from "@/lib/risk";
import type { HistoricalPoint, Holding } from "@/lib/types";

export async function POST(request: Request) {
  const body = (await request.json()) as { holdings?: Holding[]; history?: HistoricalPoint[] };

  if (!Array.isArray(body.holdings) || !Array.isArray(body.history)) {
    return NextResponse.json({ error: "Holdings and history arrays are required." }, { status: 400 });
  }

  return NextResponse.json(analyzePortfolio(body.holdings, body.history));
}
