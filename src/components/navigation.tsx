import Link from "next/link";
import { Activity, BarChart3, Bot, Info, LogIn, PieChart, Radar } from "lucide-react";

const links = [
  { href: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { href: "/portfolio", label: "Portfolio", icon: PieChart },
  { href: "/ai", label: "AI", icon: Bot },
  { href: "/about", label: "About", icon: Info },
  { href: "/login", label: "Login", icon: LogIn },
];

export function Navigation() {
  return (
    <header className="sticky top-0 z-50 bg-[#0b1018]/88 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-lg bg-[#bfdcf8]/15 text-[#bfdcf8]">
            <Radar size={21} />
          </span>
          <span>
            <span className="block text-base font-semibold text-[#f7f4ee]">Risk Radar</span>
            <span className="hidden text-xs text-slate-400 sm:block">Portfolio intelligence</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {links.map((link) => {
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#d8d5cc] transition hover:bg-white/[0.06] hover:text-[#f7f4ee]"
              >
                <Icon size={16} />
                {link.label}
              </Link>
            );
          })}
        </nav>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 rounded-lg bg-[#bfdcf8] px-4 py-2 text-sm font-semibold text-[#111827] transition hover:bg-[#d8eaff]"
        >
          <Activity size={16} />
          Open App
        </Link>
      </div>
    </header>
  );
}
