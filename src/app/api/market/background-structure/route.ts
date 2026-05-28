import { NextRequest, NextResponse } from "next/server";
import { fetchBackgroundMarketStructure } from "@/lib/marketClient";
import type { BackgroundStructureResponse } from "@/types/entry-sniffer";

function normalizeSymbol(raw: string | null): string | null {
  if (!raw) return null;
  const s = raw.trim().toUpperCase();
  return /^[A-Z0-9]{2,20}USDT$/.test(s) ? s : null;
}

export async function GET(req: NextRequest) {
  const symbol = normalizeSymbol(req.nextUrl.searchParams.get("symbol"));
  if (!symbol) {
    return NextResponse.json(
      { error: "Invalid or missing symbol. Example: SOLUSDT" },
      { status: 400 }
    );
  }

  try {
    const { data, cacheWarning } =
      await fetchBackgroundMarketStructure(symbol);
    const body: BackgroundStructureResponse = {
      symbol,
      backgroundMarketStructure: data,
      ...(cacheWarning ? { cacheWarning } : {}),
    };
    return NextResponse.json(body);
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to fetch background market structure";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
