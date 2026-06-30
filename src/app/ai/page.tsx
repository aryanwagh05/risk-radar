import { Navigation } from "@/components/navigation";
import { RiskRadarApp } from "@/components/risk-radar-app";

export default function AIPage() {
  return (
    <>
      <Navigation />
      <RiskRadarApp initialView="ai" />
    </>
  );
}
