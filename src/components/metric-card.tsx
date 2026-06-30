import type { LucideIcon } from "lucide-react";

interface MetricCardProps {
  title: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  tone?: "blue" | "emerald" | "amber" | "rose";
}

const tones = {
  blue: "bg-[#bfdcf8]/14 text-[#bfdcf8]",
  emerald: "bg-[#cbe7d7]/14 text-[#cbe7d7]",
  amber: "bg-[#f6ddb0]/14 text-[#f6ddb0]",
  rose: "bg-[#f4c6c6]/14 text-[#f4c6c6]",
};

export function MetricCard({ title, value, detail, icon: Icon, tone = "blue" }: MetricCardProps) {
  return (
    <article className="rounded-lg bg-white/[0.045] p-5 shadow-2xl shadow-black/10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-[#bab6aa]">{title}</p>
          <p className="mt-2 text-2xl font-semibold text-[#f7f4ee]">{value}</p>
        </div>
        <span className={`grid size-10 place-items-center rounded-lg ${tones[tone]}`}>
          <Icon size={19} />
        </span>
      </div>
      <p className="mt-4 text-sm leading-6 text-[#bab6aa]">{detail}</p>
    </article>
  );
}
