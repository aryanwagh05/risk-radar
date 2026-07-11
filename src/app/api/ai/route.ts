import { requestAIResponse } from "@/lib/ai";
import { jsonResponse, rateLimit, readJson, sanitizeText } from "@/lib/security";
import type { ChatMessage, PortfolioRiskMetrics } from "@/lib/types";

export async function POST(request: Request) {
  const limited = rateLimit(request, { keyPrefix: "ai", limit: 12, windowMs: 60_000 });
  if (limited) return limited;

  const body = await readJson<{ messages?: ChatMessage[]; metrics?: PortfolioRiskMetrics }>(request, 80_000);
  if (body.error) return body.error;

  const messages = sanitizeMessages(body.data.messages);
  const metrics = body.data.metrics;

  if (!messages || !metrics || !Number.isFinite(metrics.riskScore)) {
    return jsonResponse({ error: "Messages and portfolio metrics are required." }, { status: 400 });
  }

  const result = await requestAIResponse(messages, metrics);
  return jsonResponse({ role: "assistant", ...result });
}

function sanitizeMessages(messages: ChatMessage[] | undefined) {
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 12) return null;

  const sanitized = messages.map((message) => ({
    role: message.role === "assistant" ? "assistant" as const : "user" as const,
    content: sanitizeText(message.content, 1_200),
  }));

  return sanitized.filter((message) => message.content.length > 0);
}
