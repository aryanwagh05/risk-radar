export type RiskLevel = "Low" | "Moderate" | "High" | "Very High";

export interface HoldingInput {
  ticker: string;
  companyName: string;
  shares: number;
  averageCost: number;
  currentPrice: number;
}

export interface Holding extends HoldingInput {
  id: string;
  dailyChangePercent: number;
  sector: string;
}

export interface HistoricalPoint {
  date: string;
  value: number;
}

export interface HoldingAnalysis extends Holding {
  marketValue: number;
  costBasis: number;
  unrealizedGain: number;
  unrealizedGainPercent: number;
  allocation: number;
}

export interface RiskBreakdownItem {
  name: string;
  score: number;
  explanation: string;
}

export interface PortfolioRiskMetrics {
  totalValue: number;
  totalCost: number;
  totalGainLoss: number;
  totalGainLossPercent: number;
  dailyChange: number;
  largestHolding: string;
  largestAllocation: number;
  concentrationRisk: number;
  diversificationScore: number;
  annualizedVolatility: number;
  maxDrawdown: number;
  valueAtRisk95: number;
  riskScore: number;
  riskLevel: RiskLevel;
  holdings: HoldingAnalysis[];
  riskBreakdown: RiskBreakdownItem[];
  summary: string;
  mainRiskFactor: string;
  suggestedReview: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface PortfolioSnapshot {
  holdings: Holding[];
  history: HistoricalPoint[];
  source: "live" | "fallback";
  updatedAt: string;
  message: string;
}
