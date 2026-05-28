import { NextRequest, NextResponse } from "next/server";
import { runEntryAnalysis } from "@/lib/aiAnalysis";
import type {
  BackgroundMarketStructure,
  EntryAnalysisApiResponse,
  InstrumentMarketStructure,
} from "@/types/entry-sniffer";

export const runtime = "nodejs";

function parseJsonField(
  raw: FormDataEntryValue | null,
  fieldName: string
): Record<string, unknown> | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const text = typeof raw === "string" ? raw : "";
  if (!text.trim()) return null;
  try {
    const parsed = JSON.parse(text) as unknown;
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("must be a JSON object");
    }
    return parsed as Record<string, unknown>;
  } catch {
    throw new Error(`Invalid ${fieldName} JSON`);
  }
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();

    const symbol = String(form.get("symbol") ?? "")
      .trim()
      .toUpperCase();
    const task = String(form.get("task") ?? "").trim();

    if (!symbol || !/^[A-Z0-9]{2,20}USDT$/.test(symbol)) {
      return NextResponse.json(
        { error: "Invalid or missing symbol" },
        { status: 400 }
      );
    }

    let instrumentMarketStructure: InstrumentMarketStructure;
    try {
      const parsed = parseJsonField(
        form.get("instrumentMarketStructure"),
        "instrumentMarketStructure"
      );
      if (!parsed) {
        return NextResponse.json(
          {
            error:
              "instrumentMarketStructure is required. Fetch instrument structure first.",
          },
          { status: 400 }
        );
      }
      instrumentMarketStructure = parsed;
    } catch (e) {
      return NextResponse.json(
        { error: e instanceof Error ? e.message : "Invalid instrument JSON" },
        { status: 400 }
      );
    }

    let backgroundMarketStructure: BackgroundMarketStructure | null = null;
    try {
      backgroundMarketStructure = parseJsonField(
        form.get("backgroundMarketStructure"),
        "backgroundMarketStructure"
      );
    } catch (e) {
      return NextResponse.json(
        { error: e instanceof Error ? e.message : "Invalid background JSON" },
        { status: 400 }
      );
    }

    const btcLiquidationMapImage = form.get("btcLiquidationMapImage");
    const instrumentLiquidationMapImage = form.get(
      "instrumentLiquidationMapImage"
    );

    const btcFile =
      btcLiquidationMapImage instanceof File && btcLiquidationMapImage.size > 0
        ? btcLiquidationMapImage
        : null;
    const instrumentFile =
      instrumentLiquidationMapImage instanceof File &&
      instrumentLiquidationMapImage.size > 0
        ? instrumentLiquidationMapImage
        : null;

    const { aiResult, rawModelText } = await runEntryAnalysis({
      symbol,
      task,
      instrumentMarketStructure,
      backgroundMarketStructure,
      btcLiquidationMapImage: btcFile,
      instrumentLiquidationMapImage: instrumentFile,
    });

    const body: EntryAnalysisApiResponse = {
      aiResult,
      rawModelText,
    };
    return NextResponse.json(body);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "AI analysis failed";
    const status = message.includes("OPENAI_API_KEY") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
