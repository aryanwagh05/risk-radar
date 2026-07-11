# Risk Radar

Risk Radar is an AI-assisted portfolio risk dashboard. I built it to make portfolio risk easier to see at a glance: add holdings, refresh market prices, review allocation and risk metrics, then ask the AI assistant what the numbers mean in plain English.

This is not meant to be a trading bot or financial advisor. It is a product-style analytics app for exploring concentration, diversification, volatility, drawdowns, and estimated downside risk.

## What It Does

- Tracks a stock portfolio from user-entered holdings.
- Pulls market prices through server-side API routes.
- Calculates portfolio value, gain/loss, allocation, concentration, volatility, drawdown, and Value at Risk.
- Shows a dashboard, portfolio editor, and AI explanation page as separate workflows.
- Includes a Groq/OpenAI-compatible AI assistant for educational risk explanations.
- Supports Supabase magic-link auth and cloud portfolio sync.
- Falls back to local browser storage when the user is not signed in.
- Uses a dark, minimal interface with serif typography and scroll-reactive page motion.

## What Is Live

The app uses live or delayed provider data through backend routes:

- Finnhub for stock quotes when `FINNHUB_API_KEY` is set.
- Yahoo/Stooq delayed chart data as fallback sources for historical series.
- Alpha Vantage as an optional extra provider through `MARKET_DATA_API_KEY`.
- Groq for AI responses when `AI_PROVIDER=groq` and `GROQ_API_KEY` are set.
- OpenAI is also supported by setting `AI_PROVIDER=openai` and `OPENAI_API_KEY`.
- Supabase is used for auth and portfolio persistence when public project keys are configured.

Secrets are never called directly from the browser for AI or market data. Those requests go through Next.js API routes.

## Tech Stack

- Next.js App Router
- React
- TypeScript
- Tailwind CSS
- Recharts
- Lucide React
- Vitest
- Supabase Auth and Postgres
- Groq/OpenAI-compatible AI routes
- Finnhub/Yahoo/Stooq/Alpha Vantage market-data routes

## Main Routes

- `/` - landing page
- `/dashboard` - portfolio overview and risk summary
- `/portfolio` - add, remove, refresh, and inspect holdings
- `/ai` - ask questions about the portfolio
- `/login` - Supabase magic-link sign-in
- `/about` - project context and safety notes

## Local Setup

Clone the repo and install dependencies:

```bash
npm install
```

Create a local env file:

```bash
cp .env.example .env.local
```

Fill in the providers you want to use:

```bash
AI_PROVIDER=groq
GROQ_API_KEY=
OPENAI_API_KEY=
FINNHUB_API_KEY=
MARKET_DATA_API_KEY=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

You can run the app with only Groq and Finnhub configured. Supabase is optional for local testing; without it, holdings are saved in the browser.

Start the dev server:

```bash
npm run dev
```

Open:

```txt
http://localhost:3000
```

## Supabase Setup

Supabase is optional, but it enables account login and cloud portfolio sync.

1. Create a Supabase project.
2. Open the SQL editor.
3. Run the SQL in `supabase/schema.sql`.
4. Copy the project URL into `NEXT_PUBLIC_SUPABASE_URL`.
5. Copy the public anon/publishable key into `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
6. Restart the dev server.

The schema creates:

- `portfolios`
- `ai_chat_history`
- row-level security policies
- explicit authenticated role grants
- an `updated_at` trigger for portfolio updates

Do not put a Supabase service-role key in this app. The browser only needs the public anon/publishable key, and row-level security protects user data.

## Security Notes

This app is designed so public clients only receive public keys and never receive provider secrets.

Production hardening included in this repo:

- API routes validate request shape, ticker symbols, and body sizes.
- AI, quote, history, portfolio refresh, and risk endpoints have simple per-IP rate limits.
- Outbound provider calls use request timeouts so slow providers cannot hang server work indefinitely.
- AI prompts are sanitized and bounded before reaching the model provider.
- Security headers are applied through middleware, including frame blocking, MIME sniffing protection, a restrictive permissions policy, referrer policy, and a Content Security Policy.
- Supabase tables use row-level security, authenticated-only policies, explicit grants, and owner checks.
- GitHub Actions run lint, typecheck, tests, build, and CodeQL analysis.
- Dependabot checks npm and GitHub Actions dependencies weekly.

Before deploying a real production instance, I would also configure:

- provider-side API quotas and billing alerts
- Supabase Auth redirect allow-list entries for the production domain
- Supabase leaked-password protection and MFA/passkeys if accounts become important
- Vercel environment variables scoped by environment
- uptime/error monitoring
- a formal market-data license for any paid or customer-facing use

## Quality Checks

Before pushing changes, I use:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

## Notes On Risk Metrics

Risk Radar calculates a combined score from:

- **Concentration:** how much the largest position dominates the portfolio.
- **Volatility:** annualized movement from available price history.
- **Drawdown:** the largest peak-to-trough drop in available history.
- **Diversification:** a simple score based on number of holdings and sector spread.
- **Value at Risk:** a simplified one-day 95% downside estimate.

These are educational estimates. They are not guarantees, and they should not be treated as financial advice.

## Deployment

The easiest deployment path is Vercel:

1. Import the GitHub repo into Vercel.
2. Add the same environment variables from `.env.example`.
3. Deploy.

For production use, review market-data licensing, API rate limits, Supabase security settings, and AI provider costs.

## Disclaimer

Risk Radar is an educational project. It does not provide official financial, investment, tax, or legal advice. The AI assistant is designed to explain portfolio risk, not tell users exactly what to buy or sell.
