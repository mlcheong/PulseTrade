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
- **Real market data via Twelve Data (live):**
  - Server-side proxy function holds the API key; browser never sees it. Proxy serves only signed-in users (abuse protection).
  - Refresh cadence ~60s (free-tier rate limit: 800 req/day), replacing prior 5s simulated ticks.
  - Real OHLCV candles feed charts (1-min through weekly), watchlist quotes, backtests, and the alert engine.
  - Per-symbol graceful fallback to simulated prices if a symbol is unsupported or the provider errors; recovers on next refresh.
- Rejected providers: Finnhub (no forex/crypto candles on free tier, non-commercial), Alpha Vantage (25 req/day), Polygon (EOD only on free tier).
- Strategy simulator: bar-by-bar engine, market/limit/stop orders, take-profit, shorting, trade logs, metrics; custom strategies persist to DB.
- Backtest engine: preset strategies (SMA Crossover, RSI Mean Reversion, EMA Pullback, Breakout) with adjustable params on current chart symbol/timeframe; saved runs persist per-user.
- Indicators with real math: SMA, EMA, Bollinger, RSI, MACD, VWAP, S/R, trendlines, candlestick patterns, multi-timeframe analysis.
- AI analysis is rule-based only; Python strategy support cosmetic.
- Alerts engine: polling loop checks Price Above / Price Below / % Change against live Twelve Data quotes; fires mark `triggered_at`, toast + two-tone synthesized audio chime (requires prior user click due to autoplay policies).
- Equity-curve charting library adds bundle size — acceptable now; code-splitting candidate.

## Open questions & assumptions

- Assumption: Twelve Data key is stored platform-side via secure storage; if diagnostics ever report a missing key, prompt user to re-enter via secure prompt — never accept it in chat/memory.
- Built-but-unconnected: standalone scripting editor with sharing; news sentiment caching table unused; Python strategy support cosmetic.
- Open: settings page/preferences scope, whether to code-split the backtester bundle, layout picker/gallery (currently single auto-restore).
- Possible follow-ups: websocket upgrade for real-time (paid tier or Finnhub for stocks only), usage monitoring against 800 req/day cap.