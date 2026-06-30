import { NextResponse } from "next/server";
import { getStockQuote } from "@/lib/market-data";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const ticker = searchParams.get("ticker");

  if (!ticker || !/^[A-Za-z.]{1,8}$/.test(ticker)) {
    return NextResponse.json({ error: "A valid ticker is required." }, { status: 400 });
  }

  return NextResponse.json(await getStockQuote(ticker));
}
