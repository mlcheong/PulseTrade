# Project memory

## Product intent & audience

- **PulseTrade Pro** — a trading/analytics web platform (Vite + React) for active retail traders.
- Core value: candlestick charting, technical analysis, watchlists, alerts, and a strategy simulator in one workspace.
- Watchlist spans mixed asset classes: US stocks (e.g. AAPL), crypto (BTC-USD), forex (EUR-USD).

## Brand personality & voice

- Professional, data-dense trading terminal feel; polished, feature-forward tone.

## Visual design & UX direction

- Dark/light mode toggle; choice persisted (localStorage).
- Dual-sidebar workspace: left sidebar (watchlist, screener, indicator catalog), right sidebar (news feed, order flow, alerts).
- Custom candlestick chart renderer with 1/2/4-pane layouts, symbol search, multiple timeframes.
- Full-screen backtest workspace via top-bar "Backtest" button: parameter forms, metrics cards, equity curve, trade list, saved-run history.
- Toasts bottom-right for alert firings; "Triggered" badge + re-arm icon on fired alerts.
- Saved screeners and saved chart layouts (name field + save button, per-user persistence); most recent layout auto-restores on sign-in.
- Lucide icons for logos/UI; JSX + Tailwind per `.bolt/prompt` conventions.

## Decisions, constraints & rationale

- Tech: React + Vite, Tailwind, lucide-react; no extra UI/icon packages unless required (per `.bolt/prompt`).
- Supabase-style DB with 7 tables, per-user row-level security; auth via email/password, Google sign-in, session restore. Auth required for user data. API keys and credentials go in secure storage/env only — never in memory or code.
- Market data currently simulated via deterministic fake generator; prices tick every 5 seconds. Data layer is abstracted so a real provider can drop in without changing the alert engine.
- Strategy simulator: bar-by-bar engine, market/limit/stop orders, take-profit, shorting, trade logs, metrics; custom strategies persist to DB.
- Backtest engine: preset strategies (SMA Crossover, RSI Mean Reversion, EMA Pullback, Breakout) with adjustable params on current chart symbol/timeframe; saved runs persist per-user.
- Indicators with real math: SMA, EMA, Bollinger, RSI, MACD, VWAP, S/R, trendlines, candlestick patterns, multi-timeframe analysis.
- AI analysis is rule-based only; Python strategy support cosmetic.
- Alerts engine: 5-second polling loop checks Price Above / Price Below / % Change against live prices; fires mark `triggered_at`, toast + audio chime (two-tone synthesized, no audio files; requires prior user click due to autoplay policies).
- **Real market data integration (in progress, 2024 research):**
  - Recommended provider: **Twelve Data** — only free option covering stocks + forex + crypto (matches watchlist mix); free tier 800 req/day, real-time forex/crypto.
  - Alternative: **Finnhub** — best free US-stock tier (60 req/min, streaming for 50 symbols) but non-commercial license and no forex/crypto candles on free tier.
  - Rejected: Alpha Vantage (25 req/day too low), Polygon/Massive (EOD only on free tier).
  - Plan: user signs up for free key, key stored as secure secret; refresh rate will drop from 5s ticks to ~1 minute due to free-tier request limits.
- Equity-curve charting library adds bundle size — acceptable now; code-splitting candidate.

## Open questions & assumptions

- Awaiting user decision: wire up Twelve Data (recommended) or Finnhub; user to supply free API key via secure prompt.
- Built-but-unconnected: standalone scripting editor with sharing; news sentiment caching table unused; Python strategy support cosmetic.
- Open: settings page/preferences scope, whether to code-split the backtester bundle, layout picker/gallery (currently single auto-restore).