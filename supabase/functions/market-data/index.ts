/*
# Market data proxy for Twelve Data

Keeps the TWELVE_DATA_API_KEY server-side. The browser never sees it.

Routes (GET with Authorization bearer = Supabase anon key, user JWT checked):
- /market-data/quote?symbols=AAPL,BTC-USD,EUR-USD
  Returns per-symbol { price, changePercent, previousClose, currency }.
- /market-data/candles?symbol=AAPL&timeframe=1D&count=200
  Returns OHLCV candles [{ time, open, high, low, close, volume }].

Symbol mapping: app symbols like BTC-USD / EUR-USD become Twelve Data's
BTC/USD, EUR/USD. Stock symbols pass through unchanged.
*/

import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const INTERVALS: Record<string, string> = {
  "1m": "1min",
  "5m": "5min",
  "15m": "15min",
  "1h": "1h",
  "4h": "4h",
  "1D": "1day",
  "1W": "1week",
};

function toTwelveSymbol(symbol: string): string {
  if (symbol.includes("-")) return symbol.replace("-", "/");
  return symbol;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get("TWELVE_DATA_API_KEY");
    if (!apiKey) {
      return json({ error: "Twelve Data API key is not configured" }, 503);
    }

    // Require a valid signed-in user before spending API credits
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) {
      return json({ error: "Unauthorized" }, 401);
    }

    const url = new URL(req.url);
    const route = url.pathname.replace(/\/+$/, "").split("/").pop();

    if (route === "quote") {
      const raw = url.searchParams.get("symbols") ?? "";
      const symbols = raw.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 8);
      if (symbols.length === 0) return json({ error: "symbols required" }, 400);

      const twelveSymbols = symbols.map(toTwelveSymbol);
      const resp = await fetch(
        `https://api.twelvedata.com/quote?symbol=${encodeURIComponent(twelveSymbols.join(","))}&apikey=${apiKey}`,
      );
      if (!resp.ok) return json({ error: `Upstream error (${resp.status})` }, 502);
      const body = await resp.json();
      if (body.status === "error" || body.code === 401) {
        return json({ error: body.message ?? "Twelve Data rejected the request" }, 502);
      }

      const out: Record<string, unknown> = {};
      if (symbols.length === 1) {
        out[symbols[0]] = body;
      } else {
        for (const s of symbols) {
          const t = toTwelveSymbol(s);
          if (body[t]) out[s] = body[t];
        }
      }
      return json({ quotes: out });
    }

    if (route === "candles") {
      const symbol = url.searchParams.get("symbol") ?? "";
      const timeframe = url.searchParams.get("timeframe") ?? "1D";
      const count = Math.min(Number(url.searchParams.get("count") ?? 200) || 200, 500);
      const interval = INTERVALS[timeframe];
      if (!symbol || !interval) return json({ error: "symbol and valid timeframe required" }, 400);

      const resp = await fetch(
        `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(toTwelveSymbol(symbol))}&interval=${interval}&outputsize=${count}&order=ASC&apikey=${apiKey}`,
      );
      if (!resp.ok) return json({ error: `Upstream error (${resp.status})` }, 502);
      const body = await resp.json();
      if (body.status === "error" || body.code === 401) {
        return json({ error: body.message ?? "Twelve Data rejected the request" }, 502);
      }

      const values: {
        datetime: string;
        open: string;
        high: string;
        low: string;
        close: string;
        volume?: string;
      }[] = body.values ?? [];

      const candles = values.map((v) => ({
        time: Math.floor(new Date(v.datetime + "Z").getTime() / 1000),
        open: Number(v.open),
        high: Number(v.high),
        low: Number(v.low),
        close: Number(v.close),
        volume: Math.floor(Number(v.volume ?? 0)),
      }));
      return json({ candles });
    }

    if (route === "news") {
      const symbols = (url.searchParams.get("symbols") ?? "")
        .split(",").map((s) => s.trim()).filter(Boolean).slice(0, 5);

      const feeds: { url: string; source: string; symbol?: string }[] = symbols.map((s) => ({
        url: `https://feeds.finance.yahoo.com/rss/2.0/headline?s=${encodeURIComponent(s)}&region=US&lang=en-US`,
        source: "Yahoo Finance",
        symbol: s,
      }));
      feeds.push({ url: "https://finance.yahoo.com/news/rssindex", source: "Yahoo Finance" });

      const seen = new Set<string>();
      const articles: {
        url: string; headline: string; source: string; publishedAt: string;
        summary: string; relatedSymbols: string[];
      }[] = [];

      await Promise.all(feeds.map(async (feed) => {
        try {
          const resp = await fetch(feed.url, {
            headers: { "User-Agent": "Mozilla/5.0 (compatible; PulseTradePro/1.0)" },
            signal: AbortSignal.timeout(8000),
          });
          if (!resp.ok) return;
          const xml = await resp.text();
          const items = xml.match(/<item>([\s\S]*?)<\/item>/g) ?? [];
          for (const item of items.slice(0, 15)) {
            const pick = (tag: string) => {
              const m = item.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
              if (!m) return "";
              return m[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim();
            };
            const link = pick("link");
            const headline = pick("title");
            if (!link || !headline || seen.has(link)) continue;
            seen.add(link);
            const pub = pick("pubDate");
            const parsed = pub ? new Date(pub) : null;
            articles.push({
              url: link,
              headline,
              source: feed.source,
              publishedAt: parsed && !isNaN(parsed.getTime()) ? parsed.toISOString() : new Date().toISOString(),
              summary: pick("description").slice(0, 400),
              relatedSymbols: feed.symbol ? [feed.symbol] : [],
            });
          }
        } catch {
          // Skip unreachable feeds
        }
      }));

      articles.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
      return json({ articles: articles.slice(0, 24) });
    }

    return json({ error: "Unknown route" }, 404);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Unexpected error" }, 500);
  }
});
