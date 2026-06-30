"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  Bot,
  Brain,
  LineChart as LineChartIcon,
  Loader2,
  Plus,
  RotateCcw,
  Send,
  ShieldAlert,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { clsx } from "clsx";
import { MetricCard } from "./metric-card";
import { demoHoldings, getMockHistory, getQuoteFallback } from "@/lib/mock-data";
import { analyzePortfolio } from "@/lib/risk";
import { formatCurrency, formatPercent } from "@/lib/format";
import { createBrowserSupabaseClient, getCurrentSupabaseUser } from "@/lib/supabase";
import type { ChatMessage, HistoricalPoint, Holding, PortfolioSnapshot } from "@/lib/types";

const COLORS = ["#67e8f9", "#34d399", "#fbbf24", "#f472b6", "#a78bfa", "#fb7185", "#60a5fa"];
const STORAGE_KEY = "risk-radar-holdings";
const HISTORY_KEY = "risk-radar-history";

interface RiskRadarAppProps {
  initialView?: "dashboard" | "portfolio" | "ai";
}

function loadHoldings() {
  if (typeof window === "undefined") return [];
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (!saved) return [];
  try {
    return JSON.parse(saved) as Holding[];
  } catch {
    return [];
  }
}

function loadHistory() {
  if (typeof window === "undefined") return [];
  const saved = window.localStorage.getItem(HISTORY_KEY);
  if (!saved) return [];
  try {
    return JSON.parse(saved);
  } catch {
    return [];
  }
}

async function getSignedInUserId() {
  const user = await getCurrentSupabaseUser();
  return user?.id ?? null;
}

export function RiskRadarApp({ initialView = "dashboard" }: RiskRadarAppProps) {
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [history, setHistory] = useState<HistoricalPoint[]>([]);
  const [marketMessage, setMarketMessage] = useState("Add holdings to start tracking market data.");
  const [syncMessage, setSyncMessage] = useState("Local workspace");
  const [refreshing, setRefreshing] = useState(false);
  const [ticker, setTicker] = useState("");
  const [shares, setShares] = useState("");
  const [averageCost, setAverageCost] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [formError, setFormError] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Welcome to Risk Radar AI. Ask what is driving your score, how diversified you are, or what to review. Responses are educational, not financial advice.",
    },
  ]);
  const [question, setQuestion] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState("AI status will appear after your first question.");
  const [mounted, setMounted] = useState(false);
  const metrics = useMemo(() => analyzePortfolio(holdings, history), [holdings, history]);
  const isDashboard = initialView === "dashboard";
  const isPortfolio = initialView === "portfolio";
  const isAI = initialView === "ai";

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setHoldings(loadHoldings());
      setHistory(loadHistory());
      setMounted(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      window.requestAnimationFrame(() => setSyncMessage("Local browser storage"));
      return;
    }

    let cancelled = false;
    getCurrentSupabaseUser().then(async (user) => {
      if (!user || cancelled) {
        setSyncMessage("Sign in to sync with Supabase");
        return;
      }

      try {
        const { data: portfolio, error } = await supabase
          .from("portfolios")
          .select("holdings, history")
          .eq("user_id", user.id)
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (cancelled) return;

        if (error) {
          setSyncMessage(`Cloud sync unavailable: ${error.message}`);
          return;
        }

        if (portfolio) {
          setHoldings((portfolio.holdings as Holding[]) ?? []);
          setHistory((portfolio.history as HistoricalPoint[]) ?? []);
          setSyncMessage("Synced with Supabase");
        } else {
          setSyncMessage("Signed in, ready to sync");
        }
      } catch {
        if (!cancelled) setSyncMessage("Cloud sync unavailable; saved locally");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [mounted]);

  if (!mounted) {
    return <DashboardLoadingShell />;
  }

  async function persist(nextHoldings: Holding[], nextHistory = history) {
    setHoldings(nextHoldings);
    setHistory(nextHistory);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextHoldings));
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(nextHistory));

    const supabase = createBrowserSupabaseClient();
    const userId = await getSignedInUserId();
    if (!supabase || !userId) {
      setSyncMessage("Saved locally");
      return;
    }

    try {
      const { error } = await supabase.from("portfolios").upsert(
        {
          user_id: userId,
          name: "Primary Portfolio",
          holdings: nextHoldings,
          history: nextHistory,
        },
        { onConflict: "user_id,name" },
      );

      setSyncMessage(error ? `Cloud sync failed: ${error.message}` : "Saved to Supabase");
    } catch {
      setSyncMessage("Cloud sync unavailable; saved locally");
    }
  }

  async function addHolding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const normalizedTicker = ticker.trim().toUpperCase();
    const parsedShares = Number(shares);
    const parsedCost = Number(averageCost);

    if (!/^[A-Z.]{1,8}$/.test(normalizedTicker)) {
      setFormError("Enter a valid ticker symbol.");
      return;
    }
    if (!Number.isFinite(parsedShares) || parsedShares <= 0 || !Number.isFinite(parsedCost) || parsedCost <= 0) {
      setFormError("Shares and average cost must be positive numbers.");
      return;
    }

    setLoadingQuote(true);
    let quote: ReturnType<typeof getQuoteFallback> & { source?: string };
    try {
      const response = await fetch(`/api/quote?ticker=${normalizedTicker}`);
      if (!response.ok) throw new Error("Market quote unavailable.");
      quote = await response.json();
      if (quote.source === "fallback") throw new Error("Live quote unavailable.");
    } catch {
      setFormError("Could not load a real market quote for that ticker.");
      setLoadingQuote(false);
      return;
    }

    const newHolding: Holding = {
      id: `${normalizedTicker}-${Date.now()}`,
      ticker: normalizedTicker,
      companyName: companyName.trim() || quote.companyName,
      shares: parsedShares,
      averageCost: parsedCost,
      currentPrice: quote.currentPrice,
      dailyChangePercent: quote.dailyChangePercent,
      sector: quote.sector,
    };

    try {
      await persist([...holdings.filter((holding) => holding.ticker !== normalizedTicker), newHolding]);
      setTicker("");
      setShares("");
      setAverageCost("");
      setCompanyName("");
    } finally {
      setLoadingQuote(false);
    }
  }

  function removeHolding(id: string) {
    void persist(holdings.filter((holding) => holding.id !== id));
  }

  function resetDemo() {
    void persist(demoHoldings, getMockHistory(5));
    setMarketMessage("Loaded sample portfolio.");
  }

  async function refreshMarketData() {
    if (holdings.length === 0) {
      setMarketMessage("Add a holding before refreshing market data.");
      return;
    }

    setRefreshing(true);
    setMarketMessage("Refreshing delayed market data.");
    try {
      const response = await fetch("/api/portfolio/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ holdings }),
      });
      const snapshot = (await response.json()) as PortfolioSnapshot;
      if (!response.ok) throw new Error(snapshot.message ?? "Market refresh failed.");
      await persist(snapshot.holdings, snapshot.history);
      setMarketMessage(snapshot.message);
    } catch (error) {
      setMarketMessage(error instanceof Error ? error.message : "Market refresh failed.");
    } finally {
      setRefreshing(false);
    }
  }

  async function askAI(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!question.trim()) return;
    const nextMessages: ChatMessage[] = [...messages, { role: "user", content: question.trim() }];
    setMessages(nextMessages);
    setQuestion("");
    setAiLoading(true);

    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages, metrics }),
      });
      const data = response.ok ? await response.json() : null;
      const assistantMessage = { role: "assistant" as const, content: data?.content ?? metrics.summary };
      setMessages([...nextMessages, assistantMessage]);
      setAiStatus(
        data?.source === "groq"
          ? "Live Groq response"
          : data?.source === "openai"
            ? "Live OpenAI response"
            : (data?.reason ?? "Fallback response"),
      );
      const supabase = createBrowserSupabaseClient();
      const userId = await getSignedInUserId();
      if (supabase && userId) {
        try {
          await supabase.from("ai_chat_history").insert([
            { user_id: userId, role: "user", content: question.trim() },
            { user_id: userId, role: "assistant", content: assistantMessage.content },
          ]);
        } catch {
          setSyncMessage("Cloud chat history unavailable; portfolio remains local");
        }
      }
    } catch {
      setMessages([...nextMessages, { role: "assistant", content: metrics.summary }]);
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#0b1018] text-[#f7f4ee]">
      <RouteMotionHero view={initialView} metrics={metrics} />

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:px-8">
        {isDashboard ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard title="Total value" value={formatCurrency(metrics.totalValue)} detail="Current marked-to-market portfolio value." icon={Wallet} />
              <MetricCard
                title="Total gain/loss"
                value={formatCurrency(metrics.totalGainLoss)}
                detail={`${formatPercent(metrics.totalGainLossPercent)} since average cost basis.`}
                icon={metrics.totalGainLoss >= 0 ? TrendingUp : TrendingDown}
                tone={metrics.totalGainLoss >= 0 ? "emerald" : "rose"}
              />
              <MetricCard
                title="Risk score"
                value={`${metrics.riskScore}/100`}
                detail={`${metrics.riskLevel} risk, driven mostly by ${metrics.mainRiskFactor.toLowerCase()}.`}
                icon={ShieldAlert}
                tone={metrics.riskScore > 70 ? "rose" : metrics.riskScore > 45 ? "amber" : "blue"}
              />
              <MetricCard
                title="95% Value at Risk"
                value={formatCurrency(metrics.valueAtRisk95)}
                detail="Simple one-day estimate from annualized volatility."
                icon={Target}
                tone="amber"
              />
            </div>
            <div className="grid gap-3 rounded-lg bg-white/[0.035] p-4 text-sm text-[#d8d5cc] md:grid-cols-2">
              <p>
                <span className="text-[#9ca3af]">Market:</span> {marketMessage}
              </p>
              <p>
                <span className="text-[#9ca3af]">Storage:</span> {syncMessage}
              </p>
            </div>
          </>
        ) : null}

        {isDashboard ? (
        <section className="grid gap-6 xl:grid-cols-[1.5fr_0.9fr]">
          <div className="rounded-lg bg-white/[0.045] p-5 shadow-2xl shadow-black/10">
            <div className="mb-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-white">Portfolio Performance</h2>
                <p className="text-sm text-[#bab6aa]">Your portfolio path from refreshed market prices.</p>
              </div>
              <span className="rounded-lg bg-[#cbe7d7]/15 px-3 py-2 text-sm text-[#cbe7d7]">
                {formatCurrency(metrics.dailyChange)} today
              </span>
            </div>
            <div className="h-80">
              {mounted ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={history}>
                    <defs>
                      <linearGradient id="valueGradient" x1="0" x2="0" y1="0" y2="1">
                        <stop offset="5%" stopColor="#67e8f9" stopOpacity={0.55} />
                        <stop offset="95%" stopColor="#67e8f9" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#1f3347" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: "#94a3b8", fontSize: 12 }} tickLine={false} axisLine={false} minTickGap={28} />
                    <YAxis tick={{ fill: "#94a3b8", fontSize: 12 }} tickLine={false} axisLine={false} width={72} />
                    <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8 }} />
                    <Area type="monotone" dataKey="value" stroke="#67e8f9" strokeWidth={3} fill="url(#valueGradient)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <ChartSkeleton />
              )}
            </div>
          </div>

          <div className="rounded-lg bg-[#bfdcf8]/10 p-5 shadow-2xl shadow-black/10">
            <div className="flex items-start gap-3">
              <span className="grid size-11 place-items-center rounded-lg bg-[#bfdcf8] text-[#111827]">
                <Brain size={21} />
              </span>
              <div>
                <h2 className="text-xl font-semibold text-white">AI Summary</h2>
                <p className="mt-2 text-sm leading-6 text-[#f7f4ee]">{metrics.summary}</p>
              </div>
            </div>
            <div className="mt-6 grid gap-3">
              <Insight label="Main risk factor" value={metrics.mainRiskFactor} />
              <Insight label="Suggested area to review" value={metrics.suggestedReview} />
              <Insight label="Educational guardrail" value="Risk Radar does not provide official financial advice." />
            </div>
          </div>
        </section>
        ) : null}

        {(isDashboard || isPortfolio) ? (
        <section className="grid gap-6 xl:grid-cols-2">
          <ChartPanel title="Allocation" subtitle="Position size as a share of portfolio value.">
            <div className="h-[300px]">
              {metrics.holdings.length === 0 ? (
                <EmptyPanelText>Add holdings to see your allocation.</EmptyPanelText>
              ) : mounted ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={metrics.holdings} dataKey="marketValue" nameKey="ticker" innerRadius={72} outerRadius={112} paddingAngle={3}>
                      {metrics.holdings.map((entry, index) => (
                        <Cell key={entry.id} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8 }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <ChartSkeleton />
              )}
            </div>
          </ChartPanel>

          <ChartPanel title="Risk Breakdown" subtitle="Weighted inputs behind the 0-100 risk score.">
            <div className="h-[300px]">
              {metrics.holdings.length === 0 ? (
                <EmptyPanelText>Add holdings to calculate your risk mix.</EmptyPanelText>
              ) : mounted ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.riskBreakdown}>
                    <CartesianGrid stroke="#1f3347" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 12 }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fill: "#94a3b8", fontSize: 12 }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8 }} />
                    <Bar dataKey="score" fill="#34d399" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <ChartSkeleton />
              )}
            </div>
          </ChartPanel>
        </section>
        ) : null}

        {isPortfolio ? (
        <section className="grid gap-6 xl:grid-cols-[1fr_0.85fr]">
          <div className="rounded-lg bg-white/[0.045] p-5">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold text-white">Holdings</h2>
                <p className="text-sm text-slate-400">Allocation, gain/loss, and concentration at a glance.</p>
              </div>
              <LineChartIcon className="text-[#bfdcf8]" size={22} />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="text-xs uppercase tracking-[0.18em] text-slate-500">
                  <tr>
                    <th className="py-3">Ticker</th>
                    <th className="py-3">Company</th>
                    <th className="py-3 text-right">Value</th>
                    <th className="py-3 text-right">Allocation</th>
                    <th className="py-3 text-right">Gain/Loss</th>
                    <th className="py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {metrics.holdings.length > 0 ? (
                    metrics.holdings.map((holding) => (
                      <tr key={holding.id}>
                        <td className="py-4 font-semibold text-white">{holding.ticker}</td>
                        <td className="py-4 text-slate-300">{holding.companyName}</td>
                        <td className="py-4 text-right text-slate-200">{formatCurrency(holding.marketValue)}</td>
                        <td className="py-4 text-right text-slate-200">{holding.allocation.toFixed(1)}%</td>
                        <td className={clsx("py-4 text-right font-medium", holding.unrealizedGain >= 0 ? "text-emerald-300" : "text-rose-300")}>
                          {formatCurrency(holding.unrealizedGain)}
                        </td>
                        <td className="py-4 text-right">
                          <button
                            type="button"
                            aria-label={`Remove ${holding.ticker}`}
                            onClick={() => removeHolding(holding.id)}
                            className="inline-flex size-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-400/10 hover:text-rose-200"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        Add your first holding to build your portfolio.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div id="portfolio-form" className="rounded-lg bg-white/[0.045] p-5">
            <h2 className="text-xl font-semibold text-white">Add Holding</h2>
            <p className="mt-1 text-sm text-slate-400">Add a ticker and Risk Radar will price it from the market data feed.</p>
            <form onSubmit={addHolding} className="mt-5 grid gap-4">
              <Input label="Ticker" value={ticker} onChange={setTicker} placeholder="AAPL" />
              <Input label="Company name optional" value={companyName} onChange={setCompanyName} placeholder="Apple Inc." />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Shares" value={shares} onChange={setShares} placeholder="12" type="number" />
                <Input label="Average cost" value={averageCost} onChange={setAverageCost} placeholder="175" type="number" />
              </div>
              {formError ? <p className="rounded-lg border border-rose-300/20 bg-rose-300/10 px-3 py-2 text-sm text-rose-100">{formError}</p> : null}
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#bfdcf8] px-4 py-3 text-sm font-semibold text-[#111827] transition hover:bg-[#d8eaff] disabled:cursor-not-allowed disabled:opacity-70"
                disabled={loadingQuote}
              >
                {loadingQuote ? <Loader2 className="animate-spin" size={16} /> : <Plus size={16} />}
                Add to portfolio
              </button>
            </form>
          </div>
        </section>
        ) : null}

        {isPortfolio ? (
        <section className="grid gap-6">
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={resetDemo}
              className="inline-flex items-center gap-2 rounded-lg bg-white/[0.055] px-4 py-3 text-sm font-semibold text-[#f7f4ee] transition hover:bg-white/[0.08]"
            >
              <RotateCcw size={16} />
              Load sample
            </button>
            <button
              type="button"
              onClick={refreshMarketData}
              disabled={refreshing || holdings.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-white/[0.055] px-4 py-3 text-sm font-semibold text-[#f7f4ee] transition hover:bg-white/[0.08] disabled:opacity-70"
            >
              {refreshing ? <Loader2 className="animate-spin" size={16} /> : <TrendingUp size={16} />}
              Refresh data
            </button>
          </div>
        </section>
        ) : null}

        {isAI ? (
        <section className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <div className="rounded-lg bg-white/[0.045] p-5">
            <h2 className="text-xl font-semibold text-white">Risk Metric Notes</h2>
            <div className="mt-4 grid gap-3">
              {metrics.riskBreakdown.map((item) => (
                <div key={item.name} className="rounded-lg bg-white/[0.04] p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-white">{item.name}</span>
                    <span className="text-sm text-[#bfdcf8]">{item.score}/100</span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-400">{item.explanation}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg bg-white/[0.045] p-5">
            <div className="mb-5 flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-lg bg-[#bfdcf8] text-[#111827]">
                <Bot size={20} />
              </span>
              <div>
                <h2 className="text-xl font-semibold text-white">Risk Radar AI</h2>
                <p className="text-sm text-[#bab6aa]">Ask what is driving your portfolio risk today.</p>
                <p className="mt-1 text-xs text-slate-500">{aiStatus}</p>
              </div>
            </div>
            <div className="font-chat h-80 space-y-3 overflow-y-auto rounded-lg bg-[#101720] p-4">
              {messages.map((message, index) => (
                <div key={`${message.role}-${index}`} className={clsx("flex", message.role === "user" ? "justify-end" : "justify-start")}>
                  <div
                    className={clsx(
                      "max-w-[85%] rounded-lg px-4 py-3 text-sm leading-6",
                      message.role === "user" ? "bg-[#bfdcf8] text-[#111827]" : "bg-white/[0.07] text-[#f7f4ee]",
                    )}
                  >
                    {message.role === "assistant" ? <FormattedAIMessage content={message.content} /> : message.content}
                  </div>
                </div>
              ))}
              {aiLoading ? (
                <div className="flex justify-start">
                  <p className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-3 text-sm text-slate-100">
                    <Loader2 className="animate-spin" size={16} />
                    Analyzing portfolio
                  </p>
                </div>
              ) : null}
            </div>
            <form onSubmit={askAI} className="mt-4 flex gap-3">
              <input
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="What is the riskiest part of my portfolio?"
                className="min-w-0 flex-1 rounded-lg bg-white/[0.07] px-4 py-3 text-sm text-[#f7f4ee] outline-none transition placeholder:text-[#8d928f] focus:bg-white/[0.1]"
              />
              <button
                type="submit"
                className="inline-flex size-12 items-center justify-center rounded-lg bg-[#bfdcf8] text-[#111827] transition hover:bg-[#d8eaff]"
                aria-label="Send question"
              >
                <Send size={18} />
              </button>
            </form>
          </div>
        </section>
        ) : null}
      </div>
    </main>
  );
}

function DashboardLoadingShell() {
  return (
    <main className="min-h-screen bg-[#0b1018] text-[#f7f4ee]">
      <section className="bg-[radial-gradient(circle_at_top_left,rgba(191,220,248,0.16)_0,#0b1018_42%,#070b12_100%)]">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="text-sm font-medium uppercase tracking-[0.24em] text-[#bfdcf8]">Risk command center</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">
            Your portfolio workspace
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-300">
            Loading your workspace.
          </p>
        </div>
      </section>
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="h-36 animate-pulse rounded-lg bg-white/[0.045]" />
          ))}
        </div>
        <div className="h-96 animate-pulse rounded-lg bg-white/[0.045]" />
      </div>
    </main>
  );
}

function RouteMotionHero({ view, metrics }: { view: "dashboard" | "portfolio" | "ai"; metrics: ReturnType<typeof analyzePortfolio> }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let frame = 0;
    let last = -1;

    function update() {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const next = Math.min(1, window.scrollY / max);
      if (Math.abs(next - last) > 0.001) {
        last = next;
        setProgress(next);
      }
      frame = window.requestAnimationFrame(update);
    }

    frame = window.requestAnimationFrame(update);
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const copy = {
    dashboard: {
      eyebrow: "Overview",
      title: "See your risk clearly.",
      body: "See where yours stands today and what is pulling the score up or down.",
    },
    portfolio: {
      eyebrow: "Portfolio",
      title: "Shape your holdings.",
      body: "Build yours from market quotes, then see how each position changes the score.",
    },
    ai: {
      eyebrow: "Risk Radar AI",
      title: "Understand yours in plain English.",
      body: "Ask about yours and get a plain-English read on the risk behind the numbers.",
    },
  }[view];

  const rotate = view === "dashboard" ? progress * 120 : view === "portfolio" ? -10 + progress * 22 : 8 - progress * 18;
  const translate = progress * -42;
  const scale = 1 + progress * 0.08;

  return (
    <section data-route-hero={view} className="relative min-h-[58vh] overflow-hidden bg-[#0b1018]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgba(191,220,248,0.22),transparent_32%),radial-gradient(circle_at_18%_35%,rgba(203,231,215,0.14),transparent_28%)]" />
      <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
        <div className="relative z-10">
          <p className="text-sm font-medium uppercase tracking-[0.24em] text-[#bfdcf8]">{copy.eyebrow}</p>
          <h1 className="mt-4 max-w-3xl text-5xl font-normal tracking-tight text-[#f7f4ee] sm:text-6xl">{copy.title}</h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-[#d8d5cc]">{copy.body}</p>
        </div>

        <div className="relative z-10 min-h-[340px] [perspective:1100px]">
          {view === "dashboard" ? (
            <div
              className="absolute inset-x-0 top-6 mx-auto max-w-md rounded-[8px] bg-white/[0.055] p-6 shadow-2xl shadow-black/20"
              style={{ transform: `translateY(${translate}px) rotateY(${rotate / 7}deg) scale(${scale})` }}
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-[#bab6aa]">Risk score</p>
                <p className="text-4xl text-[#bfdcf8]">{metrics.riskScore}</p>
              </div>
              <div className="relative mt-8 aspect-square rounded-full bg-[#bfdcf8]/10">
                <div className="absolute inset-8 rounded-full bg-[#cbe7d7]/10" />
                <div
                  className="absolute left-1/2 top-1/2 h-1/2 w-1 rounded-full bg-[#bfdcf8]"
                  style={{ transform: `translate(-50%, -100%) rotate(${rotate}deg)`, transformOrigin: "50% 100%" }}
                />
              </div>
            </div>
          ) : null}

          {view === "portfolio" ? (
            <div className="absolute inset-x-0 top-10 mx-auto grid max-w-lg gap-3">
              {metrics.holdings.slice(0, 4).map((holding, index) => (
                <div
                  key={holding.id}
                  className="rounded-[8px] bg-white/[0.055] p-4 shadow-xl shadow-black/10"
                  style={{
                    transform: `translateY(${translate + index * 8}px) rotateX(${rotate + index * 2}deg)`,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-lg text-[#f7f4ee]">{holding.ticker}</span>
                    <span className="text-[#bfdcf8]">{holding.allocation.toFixed(1)}%</span>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-white/[0.08]">
                    <div className="h-2 rounded-full bg-[#bfdcf8]" style={{ width: `${Math.min(100, holding.allocation)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {view === "ai" ? (
            <div
              className="absolute inset-x-0 top-8 mx-auto max-w-lg rounded-[8px] bg-white/[0.055] p-5 shadow-2xl shadow-black/20"
              style={{ transform: `translateY(${translate}px) rotateX(${rotate}deg)` }}
            >
              <div className="font-chat space-y-3">
                <p className="rounded-[8px] bg-[#bfdcf8]/15 p-4 text-[#f7f4ee]">## Main Signal</p>
                <p className="rounded-[8px] bg-white/[0.05] p-4 text-[#d8d5cc]">
                  <span aria-hidden="true">{"\u2022"}</span> <strong className="text-[#f7f4ee]">{metrics.mainRiskFactor}</strong> is driving the current risk score.
                </p>
                <p className="rounded-[8px] bg-white/[0.05] p-4 text-[#d8d5cc]">
                  <span aria-hidden="true">{"\u2022"}</span> Suggested review: {metrics.suggestedReview}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function ChartPanel({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg bg-white/[0.045] p-5">
      <h2 className="text-xl font-semibold text-white">{title}</h2>
      <p className="mb-5 mt-1 text-sm text-slate-400">{subtitle}</p>
      {children}
    </div>
  );
}

function Insight({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-white/[0.04] p-4">
      <p className="text-xs uppercase tracking-[0.18em] text-[#bfdcf8]/80">{label}</p>
      <p className="mt-2 text-sm leading-6 text-white">{value}</p>
    </div>
  );
}

function ChartSkeleton() {
  return <div className="h-full w-full rounded-lg bg-white/[0.035]" />;
}

function EmptyPanelText({ children }: { children: React.ReactNode }) {
  return <div className="grid h-full place-items-center rounded-lg bg-white/[0.035] px-6 text-center text-sm text-slate-400">{children}</div>;
}

function FormattedAIMessage({ content }: { content: string }) {
  const lines = content.split("\n").map((line) => line.trim()).filter(Boolean);

  return (
    <div className="space-y-2">
      {lines.map((line, index) => {
        if (line.startsWith("## ")) {
          return (
            <h3 key={`${line}-${index}`} className="pt-2 text-sm font-semibold uppercase tracking-[0.14em] text-[#bfdcf8]">
              {renderInlineMarkdown(line.replace(/^##\s+/, ""))}
            </h3>
          );
        }

        if (line.startsWith("- ") || line.startsWith("* ")) {
          return (
            <p key={`${line}-${index}`} className="flex gap-2 text-[#f7f4ee]">
              <span aria-hidden="true" className="text-[#bfdcf8]">
                {"\u2022"}
              </span>
              {renderInlineMarkdown(line.replace(/^[-*]\s+/, ""))}
            </p>
          );
        }

        return (
          <p key={`${line}-${index}`} className="text-slate-100">
            {renderInlineMarkdown(line)}
          </p>
        );
      })}
    </div>
  );
}

function renderInlineMarkdown(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);

  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={`${part}-${index}`} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }

    return part;
  });
}

function Input({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  type?: string;
}) {
  return (
    <label className="grid gap-2 text-sm text-slate-300">
      {label}
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        min={type === "number" ? "0" : undefined}
        step={type === "number" ? "0.01" : undefined}
        className="rounded-lg bg-white/[0.07] px-4 py-3 text-[#f7f4ee] outline-none transition placeholder:text-[#8d928f] focus:bg-white/[0.1]"
      />
    </label>
  );
}
