import type { EntryAnalysisResult } from "@/types/entry-sniffer";

const DIRECTIONS = new Set(["Long", "Short", "Neutral"]);
const QUALITIES = new Set(["valid_entry", "watch_only", "no_trade"]);
const ENTRY_TYPES = new Set(["long", "short"]);

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fence = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fence) return fence[1].trim();

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) {
    return trimmed.slice(start, end + 1);
  }
  return trimmed;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string");
}

export function parseEntryAnalysisResult(raw: string): EntryAnalysisResult {
  const parsed = JSON.parse(extractJsonText(raw)) as Record<string, unknown>;

  const direction = asString(parsed.direction);
  const quality = asString(parsed.quality);
  if (!DIRECTIONS.has(direction)) {
    throw new Error(`Invalid direction: ${direction}`);
  }
  if (!QUALITIES.has(quality)) {
    throw new Error(`Invalid quality: ${quality}`);
  }

  const signalsRaw = (parsed.signals ?? {}) as Record<string, unknown>;
  const entryRaw = (parsed.entry ?? {}) as Record<string, unknown>;
  const entryType = entryRaw.type;
  if (
    entryType !== null &&
    entryType !== undefined &&
    !ENTRY_TYPES.has(String(entryType))
  ) {
    throw new Error(`Invalid entry.type: ${String(entryType)}`);
  }

  const scenariosRaw = Array.isArray(parsed.scenarios) ? parsed.scenarios : [];
  const scenarios = scenariosRaw.map((s, i) => {
    const row = (s ?? {}) as Record<string, unknown>;
    return {
      name: asString(row.name, `Scenario ${i + 1}`),
      probability: asNumber(row.probability, 0),
      condition: asString(row.condition),
      invalidation: asString(row.invalidation),
    };
  });

  return {
    summary: asString(parsed.summary, "No summary provided."),
    direction: direction as EntryAnalysisResult["direction"],
    confidence: Math.min(100, Math.max(0, asNumber(parsed.confidence, 0))),
    quality: quality as EntryAnalysisResult["quality"],
    signals: {
      trend: asString(signalsRaw.trend),
      supportResistance: asString(signalsRaw.supportResistance),
      funding: asString(signalsRaw.funding),
      openInterest: asString(signalsRaw.openInterest),
      liquidity: asString(signalsRaw.liquidity),
      btcContext: asString(signalsRaw.btcContext),
    },
    entry: {
      type:
        entryType === null || entryType === undefined
          ? null
          : (String(entryType) as "long" | "short"),
      zone:
        entryRaw.zone === null || entryRaw.zone === undefined
          ? null
          : asString(entryRaw.zone),
      stopLoss:
        entryRaw.stopLoss === null || entryRaw.stopLoss === undefined
          ? null
          : asString(entryRaw.stopLoss),
      targets: asStringArray(entryRaw.targets),
      riskReward:
        entryRaw.riskReward === null || entryRaw.riskReward === undefined
          ? null
          : asString(entryRaw.riskReward),
      invalidation:
        entryRaw.invalidation === null || entryRaw.invalidation === undefined
          ? null
          : asString(entryRaw.invalidation),
    },
    scenarios,
    riskNotes: asStringArray(parsed.riskNotes),
  };
}
