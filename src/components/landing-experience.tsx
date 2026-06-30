"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Bot, Database, LockKeyhole, Radar, ShieldCheck, type LucideIcon } from "lucide-react";
import { Navigation } from "@/components/navigation";

const points = [
  { label: "Risk", value: "38", detail: "Moderate" },
  { label: "Volatility", value: "19.4%", detail: "Annualized" },
  { label: "VaR", value: "$642", detail: "95% one day" },
];

export function LandingExperience() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let frame = 0;
    let lastProgress = -1;

    function update() {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const nextProgress = Math.min(1, window.scrollY / max);
      if (Math.abs(nextProgress - lastProgress) > 0.001) {
        lastProgress = nextProgress;
        setProgress(nextProgress);
      }
      frame = window.requestAnimationFrame(update);
    }

    frame = window.requestAnimationFrame(update);
    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, []);

  const rotateX = 10 - progress * 24;
  const rotateY = -18 + progress * 36;
  const translateY = progress * -96;
  const glow = 0.2 + progress * 0.55;

  return (
    <div className="min-h-screen bg-[#0b1018] text-[#f7f4ee]">
      <Navigation />
      <main>
        <section className="relative min-h-[140vh] overflow-hidden border-b border-white/10">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_10%,rgba(191,220,248,0.18),transparent_34%),linear-gradient(180deg,#0b1018_0%,#111821_55%,#0b1018_100%)]" />
          <div className="sticky top-[73px] mx-auto grid min-h-[calc(100vh-73px)] max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[0.92fr_1.08fr] lg:px-8">
            <div className="relative z-10">
              <p className="text-sm font-medium uppercase tracking-[0.26em] text-[#bfdcf8]">Risk intelligence for modern portfolios</p>
              <h1 className="mt-6 max-w-4xl text-5xl font-semibold tracking-tight text-white sm:text-6xl lg:text-7xl">
                Risk Radar
              </h1>
              <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-300">
                Connect holdings, refresh delayed market data, quantify portfolio risk, and ask an AI assistant what the numbers actually mean.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#bfdcf8] px-5 py-3 text-sm font-semibold text-[#111827] transition hover:bg-[#d8eaff]"
                >
                  Open dashboard
                  <ArrowRight size={17} />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-white/[0.055] px-5 py-3 text-sm font-semibold text-[#f7f4ee] transition hover:bg-white/[0.08]"
                >
                  <LockKeyhole size={16} />
                  Enable sync
                </Link>
              </div>
              <div className="mt-10 grid gap-3 sm:grid-cols-3">
                <Feature icon={ShieldCheck} title="Risk score" />
                <Feature icon={Database} title="Supabase sync" />
                <Feature icon={Bot} title="OpenAI assistant" />
              </div>
            </div>

            <div data-scroll-scrub="landing-risk-orbit" className="relative z-10 min-h-[520px] [perspective:1200px]">
              <div
                className="landing-orbit-card absolute inset-x-0 top-8 mx-auto max-w-xl rounded-lg bg-[#101720]/90 p-5 shadow-2xl shadow-black/30 backdrop-blur"
                style={{
                  transform: `translateY(${translateY}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`,
                  boxShadow: `0 28px 90px rgba(191, 220, 248, ${glow})`,
                }}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-400">Portfolio radar</p>
                    <p className="mt-1 text-3xl font-semibold text-white">Live Risk Map</p>
                  </div>
                  <span className="grid size-12 place-items-center rounded-lg bg-[#bfdcf8] text-[#111827]">
                    <Radar size={24} />
                  </span>
                </div>

                <div className="relative mt-8 aspect-square rounded-lg bg-[#080d15]">
                  <div className="absolute inset-8 rounded-full bg-[#bfdcf8]/5" />
                  <div className="absolute inset-20 rounded-full bg-[#cbe7d7]/5" />
                  <div
                    className="absolute left-1/2 top-1/2 h-[42%] w-[42%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#bfdcf8]/14"
                    style={{ transform: `translate(-50%, -50%) rotate(${progress * 160}deg) scale(${1 + progress * 0.16})` }}
                  />
                  {points.map((point, index) => (
                    <div
                      key={point.label}
                      className="absolute rounded-lg bg-white/[0.08] px-4 py-3 backdrop-blur"
                      style={{
                        left: `${18 + index * 25}%`,
                        top: `${22 + (index % 2) * 42}%`,
                        transform: `translateY(${Math.sin(progress * Math.PI + index) * 18}px)`,
                      }}
                    >
                      <p className="text-xs uppercase tracking-[0.18em] text-slate-500">{point.label}</p>
                      <p className="mt-1 text-xl font-semibold text-white">{point.value}</p>
                      <p className="text-xs text-[#bfdcf8]">{point.detail}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  {["AAPL", "NVDA", "SPY"].map((ticker, index) => (
                    <div key={ticker} className="rounded-lg bg-white/[0.055] p-3">
                      <p className="text-sm font-semibold text-white">{ticker}</p>
                      <div className="mt-3 h-2 rounded-full bg-slate-800">
                        <div className="h-2 rounded-full bg-[#bfdcf8]" style={{ width: `${72 - index * 16}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl gap-4 px-4 py-16 sm:px-6 md:grid-cols-4 lg:px-8">
          {[
            ["Real AI path", "OpenAI runs through a server route and receives portfolio metrics as context."],
            ["Delayed market data", "Quotes and history use a live delayed provider first, then configured APIs if added."],
            ["Cloud persistence", "Supabase auth and row-level-secured persistence are ready once env values are supplied."],
            ["Deployable build", "Next.js routes, tests, env docs, and Vercel settings are structured for production deployment."],
          ].map(([title, copy]) => (
            <article key={title} className="rounded-lg bg-white/[0.04] p-5">
              <h2 className="font-semibold text-white">{title}</h2>
              <p className="mt-3 text-sm leading-6 text-slate-400">{copy}</p>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}

function Feature({ icon: Icon, title }: { icon: LucideIcon; title: string }) {
  return (
    <div className="flex items-center gap-3 rounded-lg bg-white/[0.05] px-4 py-3">
      <Icon className="text-[#bfdcf8]" size={18} />
      <span className="text-sm font-medium text-slate-200">{title}</span>
    </div>
  );
}
