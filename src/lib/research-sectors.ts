export const RESEARCH_SECTORS = [
  { value: "portfolio", label: "My portfolio", symbol: "SPY" },
  { value: "market", label: "All sectors", symbol: "SPY" },
  { value: "technology", label: "Technology", symbol: "XLK" },
  { value: "healthcare", label: "Healthcare", symbol: "XLV" },
  { value: "financials", label: "Financial services", symbol: "XLF" },
  { value: "energy", label: "Energy", symbol: "XLE" },
  { value: "industrials", label: "Industrials", symbol: "XLI" },
  { value: "consumer", label: "Consumer spending", symbol: "XLY" },
  { value: "staples", label: "Consumer essentials", symbol: "XLP" },
  { value: "communications", label: "Communication services", symbol: "XLC" },
  { value: "utilities", label: "Utilities", symbol: "XLU" },
  { value: "materials", label: "Materials", symbol: "XLB" },
  { value: "real-estate", label: "Real estate", symbol: "XLRE" },
] as const;
export type ResearchSector = (typeof RESEARCH_SECTORS)[number]["value"];
export const STOCK_RESEARCH_SECTORS = RESEARCH_SECTORS.filter(
  (sector) => sector.value !== "portfolio",
);
