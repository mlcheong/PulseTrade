# Project memory

## Product intent & audience

- **PulseTrade Pro** — trading/analytics web platform (Vite + React) for active retail traders.
- Core value: candlestick charting, technical analysis, watchlists, alerts, strategy simulator, backtester, strategy scripting editor, and AI news analysis in one workspace.
- Watchlist spans mixed asset classes: US stocks (e.g. AAPL), crypto (BTC-USD), forex (EUR-USD).

## Brand personality & voice

- Professional, data-dense trading terminal feel; polished, feature-forward tone.

## Visual design & UX direction

- Dark/light mode toggle persisted in localStorage.
- Dual-sidebar workspace: left (watchlist, screener, indicator catalog), right (news feed, order flow, alerts).
- Custom candlestick chart renderer with 1/2/4-pane layouts, symbol search, multiple timeframes.
- Full-screen workspaces from top bar: Backtest, Simulator, Scripts.
- Toasts bottom-right for alert firings; "Triggered" badge + re-arm icon on fired alerts.
- News analysis results labeled with method used ("AI Sentiment" vs fallback).
- Lucide icons; JSX + Tailwind per `.bolt/prompt` conventions.

## Decisions, constraints & rationale

- Tech: React + Vite, Tailwind, lucide-react; no extra UI/icon packages unless required (per `.bolt/prompt`).
- Supabase-style DB, per-user RLS; auth via email/password, Google sign-in, session restore. Credentials/API keys only via secure key-entry prompt/storage/env — never in code, chat, or memory.
- **Market data via Twelve Data (live):** server-side proxy holds the key; proxy serves signed-in users only. ~60s refresh (free tier: 800 req/day). Per-symbol fallback to simulated prices on errors, recovering on next refresh. Rejected: Finnhub (no forex/crypto candles free), Alpha Vantage (25 req/day), Polygon (EOD only free).
- **News:** Yahoo Finance RSS headlines (incl. per-symbol feeds) via the same secure proxy, no extra key; fabricated templates only as outage fallback.
- **AI sentiment (OpenAI LLM):** secure server route sends each article to OpenAI for deep narrative summaries (what happened, why it matters, likely market reaction, risks, balanced take) plus sentiment verdict + confidence. No key configured yet; client falls back silently to rule-based tone scoring until key is added via secure prompt — no code changes needed to activate.
- Analysis results (AI and rule-based) cached in DB keyed by article link, per-user security/grants; cached badges/breakdowns restore instantly across sessions.
- Strategy simulator: bar-by-bar engine, market/limit/stop orders, take-profit, shorting, trade logs, metrics; custom strategies persist to DB.
- Backtest engine: preset strategies (SMA Crossover, RSI Mean Reversion, EMA Pullback, Breakout) with adjustable params; saved runs persist per-user.
- Indicators with real math: SMA, EMA, Bollinger, RSI, MACD, VWAP, S/R, trendlines, candlestick patterns, multi-timeframe analysis.
- Scripting editor integrated into main nav; email sharing of script reports. Python strategy support remains cosmetic.
- Alerts engine: polling loop against live Twelve Data quotes (Price Above/Below, % Change); fires mark `triggered_at`, toast + synthesized chime (requires prior user click for autoplay).
- Equity-curve charting library adds bundle size — acceptable; code-splitting candidate.

## Open questions & assumptions

- OpenAI key pending — user must add via secure key-entry prompt (never in chat). Until then, AI route inactive; rule-based fallback active.
- Assumption: Twelve Data key lives platform-side via secure storage; re-entry via secure prompt if diagnostics report missing.
- Python strategy support is cosmetic. Rule-based sentiment remains the fallback path alongside AI summaries.
- Open: settings page/preferences scope, whether to code-split the backtester bundle, layout picker/gallery (currently single auto-restore).
- Possible follow-ups: websocket upgrade for real-time (paid tier or Finnhub for stocks only), usage monitoring against 800 req/day cap, cost/rate-limit monitoring for OpenAI calls.