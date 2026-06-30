import { Navigation } from "@/components/navigation";
import { RiskRadarApp } from "@/components/risk-radar-app";

export default function DashboardPage() {
  return (
    <>
      <Navigation />
      <RiskRadarApp initialView="dashboard" />
    </>
  );
}
