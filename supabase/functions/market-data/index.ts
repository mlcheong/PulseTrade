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

    if (route === "analyze") {
      const payload = await req.json().catch(() => ({})) as { headline?: string; summary?: string };
      const headline = (payload.headline ?? "").slice(0, 500);
      const summary = (payload.summary ?? "").slice(0, 2000);
      if (!headline) return json({ error: "headline required" }, 400);

      const aiKey = Deno.env.get("OPENAI_API_KEY");
      if (!aiKey) {
        return json({ error: "AI provider is not configured" }, 503);
      }

      const aiResp = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${aiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          response_format: { type: "json_object" },
          temperature: 0.3,
          messages: [
            {
              role: "system",
              content:
                "You are a financial news analyst for a trading platform. Analyze the market sentiment of the given article and respond ONLY with a JSON object: {\"sentiment\": \"bullish\"|\"bearish\"|\"neutral\", \"score\": <number between -1 and 1>, \"analysis\": \"<a deep narrative summary of 150-250 words covering: what happened, why it matters for the referenced assets, likely market reaction, key risks to watch, and a balanced concluding take>\"}. The analysis must be plain prose with short paragraph breaks, no markdown formatting, written for active retail traders.",
            },
            {
              role: "user",
              content: `Headline: ${headline}\n\nArticle summary: ${summary || "(not provided — analyze the headline)"}`,
            },
          ],
        }),
        signal: AbortSignal.timeout(30000),
      });

      if (!aiResp.ok) {
        const errBody = await aiResp.text().catch(() => "");
        console.error("openai error", aiResp.status, errBody.slice(0, 300));
        return json({ error: "AI provider request failed" }, 502);
      }

      const aiBody = await aiResp.json();
      const content = aiBody.choices?.[0]?.message?.content;
      if (!content) return json({ error: "AI returned no content" }, 502);

      let parsed: { sentiment?: string; score?: number; analysis?: string };
      try {
        parsed = JSON.parse(content);
      } catch {
        return json({ error: "AI returned malformed output" }, 502);
      }

      const sentiment = parsed.sentiment === "bullish" || parsed.sentiment === "bearish" || parsed.sentiment === "neutral"
        ? parsed.sentiment : "neutral";
      const score = typeof parsed.score === "number" ? Math.max(-1, Math.min(1, parsed.score)) : 0;
      const analysis = typeof parsed.analysis === "string" && parsed.analysis.trim()
        ? parsed.analysis.trim() : "No analysis produced.";

      return json({ sentiment, score, analysis });
    }

    return json({ error: "Unknown route" }, 404);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Unexpected error" }, 500);
  }
});
