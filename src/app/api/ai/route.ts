import { NextResponse } from "next/server";
import { requestAIResponse } from "@/lib/ai";
import type { ChatMessage, PortfolioRiskMetrics } from "@/lib/types";

export async function POST(request: Request) {
  const body = (await request.json()) as { messages?: ChatMessage[]; metrics?: PortfolioRiskMetrics };

  if (!Array.isArray(body.messages) || !body.metrics) {
    return NextResponse.json({ error: "Messages and portfolio metrics are required." }, { status: 400 });
  }

  const result = await requestAIResponse(body.messages, body.metrics);
  return NextResponse.json({ role: "assistant", ...result });
}
