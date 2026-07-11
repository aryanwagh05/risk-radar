import { NextResponse } from "next/server";

const tickerPattern = /^[A-Z][A-Z0-9.]{0,7}$/;
const controlCharacters = /[\u0000-\u001f\u007f-\u009f]/g;
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

interface RateLimitOptions {
  limit: number;
  windowMs: number;
  keyPrefix: string;
}

export function securityHeaders() {
  return {
    "Content-Security-Policy":
      "default-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; img-src 'self' data: blob:; font-src 'self' https://fonts.gstatic.com data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; script-src 'self' 'unsafe-inline' 'unsafe-eval'; connect-src 'self' https://*.supabase.co https://api.groq.com https://api.openai.com https://finnhub.io https://query1.finance.yahoo.com https://stooq.com https://www.alphavantage.co;",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
  };
}

export function jsonResponse<T>(body: T, init?: ResponseInit) {
  return NextResponse.json(body, {
    ...init,
    headers: {
      ...securityHeaders(),
      ...init?.headers,
    },
  });
}

export function normalizeTicker(input: string | null | undefined) {
  const ticker = String(input ?? "").trim().toUpperCase();
  return tickerPattern.test(ticker) ? ticker : null;
}

export function sanitizeText(input: unknown, maxLength = 1_000) {
  return String(input ?? "")
    .replace(controlCharacters, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

export function assertContentLength(request: Request, maxBytes: number) {
  const rawLength = request.headers.get("content-length");
  if (!rawLength) return null;

  const length = Number(rawLength);
  if (!Number.isFinite(length) || length > maxBytes) {
    return jsonResponse({ error: "Request body is too large." }, { status: 413 });
  }

  return null;
}

export async function readJson<T>(request: Request, maxBytes: number) {
  const tooLarge = assertContentLength(request, maxBytes);
  if (tooLarge) return { error: tooLarge };

  try {
    return { data: (await request.json()) as T };
  } catch {
    return { error: jsonResponse({ error: "Invalid JSON body." }, { status: 400 }) };
  }
}

export function rateLimit(request: Request, options: RateLimitOptions) {
  const key = `${options.keyPrefix}:${clientIp(request)}`;
  const now = Date.now();
  const bucket = rateLimitBuckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    rateLimitBuckets.set(key, { count: 1, resetAt: now + options.windowMs });
    return null;
  }

  if (bucket.count >= options.limit) {
    const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
    return jsonResponse(
      { error: "Too many requests. Please slow down and try again." },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfter),
          "X-RateLimit-Limit": String(options.limit),
          "X-RateLimit-Remaining": "0",
        },
      },
    );
  }

  bucket.count += 1;
  return null;
}

export function withTimeout(ms: number) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ms);
  return {
    signal: controller.signal,
    clear: () => clearTimeout(timeout),
  };
}

function clientIp(request: Request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}
