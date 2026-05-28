import {
  ENTRY_SNIFFER_SYSTEM_PROMPT,
  buildUserAnalysisMessage,
} from "@/lib/entrySnifferPrompt";
import { parseEntryAnalysisResult } from "@/lib/parseAiResponse";
import type {
  BackgroundMarketStructure,
  EntryAnalysisResult,
  InstrumentMarketStructure,
} from "@/types/entry-sniffer";

function getOpenAiConfig() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "OPENAI_API_KEY is not set. Add it to .env.local to run AI analysis."
    );
  }
  const baseUrl = (
    process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1"
  ).replace(/\/$/, "");
  const model = process.env.OPENAI_MODEL ?? "gpt-4o";
  return { apiKey, baseUrl, model };
}

async function fileToDataUrl(file: File): Promise<string> {
  const buffer = Buffer.from(await file.arrayBuffer());
  const mime = file.type || "image/png";
  return `data:${mime};base64,${buffer.toString("base64")}`;
}

type ChatContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string; detail?: "low" | "high" | "auto" } };

export async function runEntryAnalysis(input: {
  symbol: string;
  task: string;
  instrumentMarketStructure: InstrumentMarketStructure;
  backgroundMarketStructure: BackgroundMarketStructure | null;
  btcLiquidationMapImage: File | null;
  instrumentLiquidationMapImage: File | null;
}): Promise<{ aiResult: EntryAnalysisResult; rawModelText: string }> {
  const { apiKey, baseUrl, model } = getOpenAiConfig();

  const userText = buildUserAnalysisMessage({
    symbol: input.symbol,
    task: input.task,
    instrumentMarketStructure: input.instrumentMarketStructure,
    backgroundMarketStructure: input.backgroundMarketStructure,
    hasBtcLiquidationImage: !!input.btcLiquidationMapImage,
    hasInstrumentLiquidationImage: !!input.instrumentLiquidationMapImage,
  });

  const userContent: ChatContentPart[] = [{ type: "text", text: userText }];

  if (input.btcLiquidationMapImage) {
    userContent.push({
      type: "image_url",
      image_url: {
        url: await fileToDataUrl(input.btcLiquidationMapImage),
        detail: "high",
      },
    });
  }

  if (input.instrumentLiquidationMapImage) {
    userContent.push({
      type: "image_url",
      image_url: {
        url: await fileToDataUrl(input.instrumentLiquidationMapImage),
        detail: "high",
      },
    });
  }

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: ENTRY_SNIFFER_SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
    }),
  });

  const payload = (await res.json()) as {
    error?: { message?: string };
    choices?: Array<{ message?: { content?: string } }>;
  };

  if (!res.ok) {
    throw new Error(
      payload.error?.message ?? `AI provider error (${res.status})`
    );
  }

  const rawModelText = payload.choices?.[0]?.message?.content?.trim();
  if (!rawModelText) {
    throw new Error("AI returned an empty response.");
  }

  const aiResult = parseEntryAnalysisResult(rawModelText);
  return { aiResult, rawModelText };
}
