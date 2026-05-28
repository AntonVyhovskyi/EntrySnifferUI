"use client";

import { useCallback, useState } from "react";
import type {
  BackgroundMarketStructure,
  EntryAnalysisResult,
  InstrumentMarketStructure,
} from "@/types/entry-sniffer";

const SYMBOL_OPTIONS = [
  "SOLUSDT",
  "BTCUSDT",
  "ETHUSDT",
  "BNBUSDT",
  "XRPUSDT",
  "DOGEUSDT",
  "ADAUSDT",
  "AVAXUSDT",
];

type LoadKey = "instrument" | "background" | "ai";

function JsonBlock({
  title,
  data,
  emptyHint,
}: {
  title: string;
  data: unknown;
  emptyHint?: string;
}) {
  const text =
    data === null || data === undefined
      ? ""
      : JSON.stringify(data, null, 2);

  const copy = useCallback(async () => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
  }, [text]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
          {title}
        </h3>
        {text ? (
          <button
            type="button"
            onClick={() => void copy()}
            className="rounded border border-zinc-300 px-2 py-0.5 text-xs text-zinc-600 hover:bg-zinc-100 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Copy JSON
          </button>
        ) : null}
      </div>
      {text ? (
        <pre className="max-h-80 overflow-auto rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
          {text}
        </pre>
      ) : (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          {emptyHint ?? "No data yet."}
        </p>
      )}
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
      <h2 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function EntrySnifferPanel() {
  const [symbol, setSymbol] = useState("SOLUSDT");
  const [task, setTask] = useState("");
  const [instrumentMarketStructure, setInstrumentMarketStructure] =
    useState<InstrumentMarketStructure | null>(null);
  const [backgroundMarketStructure, setBackgroundMarketStructure] =
    useState<BackgroundMarketStructure | null>(null);
  const [aiResult, setAiResult] = useState<EntryAnalysisResult | null>(null);
  const [btcImage, setBtcImage] = useState<File | null>(null);
  const [instrumentImage, setInstrumentImage] = useState<File | null>(null);
  const [loading, setLoading] = useState<Record<LoadKey, boolean>>({
    instrument: false,
    background: false,
    ai: false,
  });
  const [errors, setErrors] = useState<Record<LoadKey, string | null>>({
    instrument: null,
    background: null,
    ai: null,
  });
  const [info, setInfo] = useState<string | null>(null);

  const sym = symbol.trim().toUpperCase();

  const setLoad = (key: LoadKey, value: boolean) => {
    setLoading((prev) => ({ ...prev, [key]: value }));
  };

  const setErr = (key: LoadKey, value: string | null) => {
    setErrors((prev) => ({ ...prev, [key]: value }));
  };

  const fetchInstrument = async () => {
    setLoad("instrument", true);
    setErr("instrument", null);
    setInfo(null);
    try {
      const res = await fetch(
        `/api/market/instrument-structure?symbol=${encodeURIComponent(sym)}`
      );
      const body = (await res.json()) as {
        instrumentMarketStructure?: InstrumentMarketStructure;
        error?: string;
        cacheWarning?: string;
      };
      if (!res.ok) {
        throw new Error(body.error ?? `Request failed (${res.status})`);
      }
      setInstrumentMarketStructure(body.instrumentMarketStructure ?? null);
      setInfo("Instrument market structure loaded.");
    } catch (e) {
      setErr(
        "instrument",
        e instanceof Error ? e.message : "Failed to load instrument structure"
      );
    } finally {
      setLoad("instrument", false);
    }
  };

  const fetchBackground = async () => {
    setLoad("background", true);
    setErr("background", null);
    try {
      const res = await fetch(
        `/api/market/background-structure?symbol=${encodeURIComponent(sym)}`
      );
      const body = (await res.json()) as {
        backgroundMarketStructure?: BackgroundMarketStructure;
        error?: string;
        cacheWarning?: string;
      };
      if (!res.ok) {
        throw new Error(body.error ?? `Request failed (${res.status})`);
      }
      setBackgroundMarketStructure(body.backgroundMarketStructure ?? null);
      setInfo(
        body.cacheWarning
          ? body.cacheWarning
          : "Background market structure loaded."
      );
    } catch (e) {
      setErr(
        "background",
        e instanceof Error ? e.message : "Failed to load background structure"
      );
    } finally {
      setLoad("background", false);
    }
  };

  const runAnalysis = async () => {
    if (!instrumentMarketStructure) {
      setErr(
        "ai",
        "Instrument market structure is required. Click “Get Instrument Market Structure” first."
      );
      return;
    }

    setLoad("ai", true);
    setErr("ai", null);
    setAiResult(null);

    try {
      const form = new FormData();
      form.set("symbol", sym);
      form.set("task", task);
      form.set(
        "instrumentMarketStructure",
        JSON.stringify(instrumentMarketStructure)
      );
      if (backgroundMarketStructure) {
        form.set(
          "backgroundMarketStructure",
          JSON.stringify(backgroundMarketStructure)
        );
      }
      if (btcImage) form.set("btcLiquidationMapImage", btcImage);
      if (instrumentImage) {
        form.set("instrumentLiquidationMapImage", instrumentImage);
      }

      const res = await fetch("/api/ai/entry-analysis", {
        method: "POST",
        body: form,
      });
      const body = (await res.json()) as {
        aiResult?: EntryAnalysisResult;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(body.error ?? `Analysis failed (${res.status})`);
      }
      setAiResult(body.aiResult ?? null);
      setInfo("AI analysis completed.");
    } catch (e) {
      setErr(
        "ai",
        e instanceof Error ? e.message : "Failed to run AI analysis"
      );
    } finally {
      setLoad("ai", false);
    }
  };

  const btnClass =
    "rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300";

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6 pb-16">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          EntrySniffer AI Analysis
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Collect market context, attach liquidation maps, and run a structured
          entry analysis. No trade execution.
        </p>
      </header>

      {info ? (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
          {info}
        </p>
      ) : null}

      <Section title="1. Controls">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              Symbol
            </span>
            <input
              list="symbol-options"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              className="w-40 rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-900"
              placeholder="SOLUSDT"
            />
            <datalist id="symbol-options">
              {SYMBOL_OPTIONS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </label>
          <button
            type="button"
            className={btnClass}
            disabled={loading.instrument}
            onClick={() => void fetchInstrument()}
          >
            {loading.instrument
              ? "Loading instrument…"
              : "Get Instrument Market Structure"}
          </button>
          <button
            type="button"
            className={btnClass}
            disabled={loading.background}
            onClick={() => void fetchBackground()}
          >
            {loading.background
              ? "Loading background…"
              : "Get Background Market Structure"}
          </button>
        </div>
        {errors.instrument ? (
          <p className="mt-2 text-sm text-red-600 dark:text-red-400">
            Instrument: {errors.instrument}
          </p>
        ) : null}
        {errors.background ? (
          <p className="mt-2 text-sm text-amber-600 dark:text-amber-400">
            Background: {errors.background}
          </p>
        ) : null}
      </Section>

      <Section title="2. Market Context">
        <div className="grid gap-6 lg:grid-cols-2">
          <JsonBlock
            title="instrumentMarketStructure"
            data={instrumentMarketStructure}
            emptyHint="Fetch instrument structure to populate."
          />
          <JsonBlock
            title="backgroundMarketStructure"
            data={backgroundMarketStructure}
            emptyHint="Optional but recommended — fetch background structure."
          />
        </div>
      </Section>

      <Section title="3. Liquidation Screenshots">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">BTC liquidation map</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) =>
                setBtcImage(e.target.files?.[0] ?? null)
              }
              className="text-sm"
            />
            {btcImage ? (
              <span className="text-xs text-zinc-500">{btcImage.name}</span>
            ) : null}
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">
              {sym} liquidation map
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) =>
                setInstrumentImage(e.target.files?.[0] ?? null)
              }
              className="text-sm"
            />
            {instrumentImage ? (
              <span className="text-xs text-zinc-500">
                {instrumentImage.name}
              </span>
            ) : null}
          </label>
        </div>
      </Section>

      <Section title="4. Task">
        <textarea
          value={task}
          onChange={(e) => setTask(e.target.value)}
          rows={5}
          placeholder="Describe what you want analyzed (e.g. Is there a clean short on pullback to 15m resistance with BTC risk-off alignment?)"
          className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-900"
        />
        {!backgroundMarketStructure ? (
          <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
            Background structure not loaded — analysis will run with reduced
            global context.
          </p>
        ) : null}
      </Section>

      <Section title="5. AI Result">
        <button
          type="button"
          className={`${btnClass} mb-4`}
          disabled={loading.ai || !instrumentMarketStructure}
          onClick={() => void runAnalysis()}
        >
          {loading.ai ? "Running AI analysis…" : "Run AI Analysis"}
        </button>
        {errors.ai ? (
          <p className="mb-3 text-sm text-red-600 dark:text-red-400">
            {errors.ai}
          </p>
        ) : null}
        <JsonBlock
          title="aiResult"
          data={aiResult}
          emptyHint="Run analysis to see structured output."
        />
        {aiResult ? (
          <div className="mt-4 grid gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm dark:border-zinc-700 dark:bg-zinc-900">
            <p>
              <span className="font-medium">Summary:</span> {aiResult.summary}
            </p>
            <p>
              <span className="font-medium">Direction:</span>{" "}
              {aiResult.direction} ·{" "}
              <span className="font-medium">Confidence:</span>{" "}
              {aiResult.confidence}% ·{" "}
              <span className="font-medium">Quality:</span> {aiResult.quality}
            </p>
          </div>
        ) : null}
      </Section>
    </div>
  );
}
