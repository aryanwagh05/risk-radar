import { GraduationCap, LockKeyhole, ServerCog, ShieldCheck } from "lucide-react";
import { Navigation } from "@/components/navigation";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#0b1018] text-[#f7f4ee]">
      <Navigation />
      <main className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <p className="text-sm font-medium uppercase tracking-[0.24em] text-[#bfdcf8]">About the project</p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">Risk Radar is an educational fintech MVP.</h1>
        <p className="mt-5 text-lg leading-8 text-slate-300">
          It helps users understand portfolio risk through allocation math, volatility estimates, drawdown analysis,
          Value at Risk, and an AI assistant that explains the results in plain English.
        </p>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <AboutCard icon={ShieldCheck} title="Not financial advice" copy="The assistant is intentionally educational and does not tell users exactly what to buy or sell." />
          <AboutCard icon={ServerCog} title="Server-side integrations" copy="OpenAI and market data calls run through API routes so secrets are never exposed to the frontend." />
          <AboutCard icon={LockKeyhole} title="Resilient by default" copy="The app uses secure server routes, local offline continuity, and cloud sync when Supabase is configured." />
          <AboutCard icon={GraduationCap} title="Interview-ready architecture" copy="Risk calculations, market data, AI prompts, UI components, and API routes are separated for clear technical explanation." />
        </div>
      </main>
    </div>
  );
}

function AboutCard({ icon: Icon, title, copy }: { icon: typeof ShieldCheck; title: string; copy: string }) {
  return (
    <article className="rounded-lg bg-white/[0.045] p-6">
      <span className="grid size-11 place-items-center rounded-lg bg-[#bfdcf8] text-[#111827]">
        <Icon size={21} />
      </span>
      <h2 className="mt-5 text-xl font-semibold text-white">{title}</h2>
      <p className="mt-3 text-sm leading-6 text-slate-400">{copy}</p>
    </article>
  );
}
