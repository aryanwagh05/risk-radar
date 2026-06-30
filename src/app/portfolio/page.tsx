import { Navigation } from "@/components/navigation";
import { RiskRadarApp } from "@/components/risk-radar-app";

export default function PortfolioPage() {
  return (
    <>
      <Navigation />
      <RiskRadarApp initialView="portfolio" />
    </>
  );
}
