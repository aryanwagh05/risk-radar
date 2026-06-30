import { Navigation } from "@/components/navigation";
import { AuthPanel } from "@/components/auth-panel";

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-[#0b1018] text-[#f7f4ee]">
      <Navigation />
      <main className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
        <p className="text-sm font-medium uppercase tracking-[0.24em] text-[#bfdcf8]">Account access</p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white">Secure portfolio sync</h1>
        <p className="mt-4 text-base leading-7 text-slate-400">
          Risk Radar supports Supabase magic-link authentication and row-level-secured portfolio persistence when your
          Supabase project variables are configured.
        </p>
        <div className="mt-8">
          <AuthPanel />
        </div>
      </main>
    </div>
  );
}
