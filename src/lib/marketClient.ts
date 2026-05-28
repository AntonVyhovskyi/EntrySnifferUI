const DEFAULT_MARKET_SERVICE_URL = "http://localhost:8081";

export function getMarketServiceBaseUrl(): string {
  return (
    process.env.MARKET_SERVICE_URL?.replace(/\/$/, "") ??
    DEFAULT_MARKET_SERVICE_URL
  );
}

interface ServiceErrorBody {
  error?: boolean;
  message?: string;
  details?: unknown;
}

async function parseServiceResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text) as unknown;
    } catch {
      body = { raw: text };
    }
  }

  if (!res.ok) {
    const err = body as ServiceErrorBody | null;
    const message =
      err?.message ??
      (typeof body === "object" && body !== null && "message" in body
        ? String((body as { message: unknown }).message)
        : `Market service error ${res.status}`);
    throw new Error(message);
  }

  return body as T;
}

export async function ensureSymbolMonitored(symbol: string): Promise<void> {
  const base = getMarketServiceBaseUrl();
  const check = await fetch(`${base}/symbols/${encodeURIComponent(symbol)}`, {
    cache: "no-store",
  });

  if (check.ok) return;

  const register = await fetch(`${base}/symbols`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      symbol,
      timeframes: ["1m", "5m", "15m", "1h"],
    }),
    cache: "no-store",
  });

  if (!register.ok) {
    await parseServiceResponse<never>(register);
  }

  // Allow a short warm-up for history backfill before agentContext.
  await new Promise((r) => setTimeout(r, 2500));
}

export async function fetchInstrumentMarketStructure(
  symbol: string
): Promise<Record<string, unknown>> {
  const base = getMarketServiceBaseUrl();
  await ensureSymbolMonitored(symbol);

  const url = new URL(`${base}/agentContext/${encodeURIComponent(symbol)}`);
  url.searchParams.set("tfSet", "default");
  url.searchParams.set("recentTf", "15m");
  url.searchParams.set("recentCount", "30");

  const res = await fetch(url.toString(), { cache: "no-store" });
  return parseServiceResponse<Record<string, unknown>>(res);
}

interface BackgroundCacheResponse {
  status?: string;
  message?: string;
  [key: string]: unknown;
}

export async function fetchBackgroundMarketStructure(
  symbol: string
): Promise<{ data: Record<string, unknown>; cacheWarning?: string }> {
  const base = getMarketServiceBaseUrl();
  let cacheWarning: string | undefined;

  let res = await fetch(`${base}/market-background`, { cache: "no-store" });
  let body = await parseServiceResponse<BackgroundCacheResponse>(res);

  if (body.status === "empty_cache") {
    cacheWarning =
      "Background cache was empty; triggered refresh. Data may still be warming up.";
    const refreshUrl = new URL(`${base}/market-background/refresh`);
    refreshUrl.searchParams.set("symbols", "BTCUSDT,ETHUSDT,SP500,XAUUSD");
    refreshUrl.searchParams.set("tf", "1h");

    const refreshRes = await fetch(refreshUrl.toString(), {
      method: "POST",
      cache: "no-store",
    });
    body = await parseServiceResponse<BackgroundCacheResponse>(refreshRes);
  }

  return {
    data: {
      ...body,
      requestedInstrumentSymbol: symbol,
      note: "Background is global (BTC, macro, cross-asset). Use BTC context when analyzing alt instruments.",
    },
    cacheWarning,
  };
}
