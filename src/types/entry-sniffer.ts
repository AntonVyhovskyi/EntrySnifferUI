/** Aggregated instrument context from market-zones-service `/agentContext/:symbol`. */
export type InstrumentMarketStructure = Record<string, unknown>;

/** Global/BTC background from market-zones-service `/market-background`. */
export type BackgroundMarketStructure = Record<string, unknown>;

export type AnalysisDirection = "Long" | "Short" | "Neutral";
export type AnalysisQuality = "valid_entry" | "watch_only" | "no_trade";
export type EntryType = "long" | "short" | null;

export interface EntrySnifferSignals {
  trend: string;
  supportResistance: string;
  funding: string;
  openInterest: string;
  liquidity: string;
  btcContext: string;
}

export interface EntrySnifferEntry {
  type: EntryType;
  zone: string | null;
  stopLoss: string | null;
  targets: string[];
  riskReward: string | null;
  invalidation: string | null;
}

export interface EntrySnifferScenario {
  name: string;
  probability: number;
  condition: string;
  invalidation: string;
}

export interface EntryAnalysisResult {
  summary: string;
  direction: AnalysisDirection;
  confidence: number;
  quality: AnalysisQuality;
  signals: EntrySnifferSignals;
  entry: EntrySnifferEntry;
  scenarios: EntrySnifferScenario[];
  riskNotes: string[];
}

export interface MarketApiError {
  error: string;
  message?: string;
  details?: unknown;
}

export interface InstrumentStructureResponse {
  symbol: string;
  instrumentMarketStructure: InstrumentMarketStructure;
}

export interface BackgroundStructureResponse {
  symbol: string;
  backgroundMarketStructure: BackgroundMarketStructure;
  cacheWarning?: string;
}

export interface EntryAnalysisApiResponse {
  aiResult: EntryAnalysisResult;
  rawModelText?: string;
}
