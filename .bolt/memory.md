# Project memory

## Product intent & audience

- **PulseTrade Pro** — trading/analytics web platform (Vite + React) for active retail traders.
- Core value: candlestick charting, technical analysis, watchlists, alerts, strategy simulator, backtester, and a strategy scripting editor in one workspace.
- Watchlist spans mixed asset classes: US stocks (e.g. AAPL), crypto (BTC-USD), forex (EUR-USD).

## Brand personality & voice

- Professional, data-dense trading terminal feel; polished, feature-forward tone.

## Visual design & UX direction

- Dark/light mode toggle persisted in localStorage.
- Dual-sidebar workspace: left (watchlist, screener, indicator catalog), right (news feed, order flow, alerts).
- Custom candlestick chart renderer with 1/2/4-pane layouts, symbol search, multiple timeframes.
- Full-screen workspaces from top bar: Backtest, Simulator, and now **Scripts** (scripting editor with code editor + syntax highlighting, saved scripts list, run console, email-report sharing).
- Toasts bottom-right for alert firings; "Triggered" badge + re-arm icon on fired alerts.
- Saved screeners and chart layouts (name + save, per-user); most recent layout auto-restores on sign-in.
- Lucide icons; JSX + Tailwind per `.bolt/prompt` conventions.

## Decisions, constraints & rationale

- Tech: React + Vite, Tailwind, lucide-react; no extra UI/icon packages unless required (per `.bolt/prompt`).
- Supabase-style DB, per-user RLS; auth via email/password, Google sign-in, session restore. Auth required for user data; credentials/API keys only in secure storage/env — never in code, chat, or memory.
- **Market data via Twelve Data (live):** server-side proxy holds the key; proxy serves signed-in users only. ~60s refresh (free tier: 800 req/day). Real OHLCV feeds charts, watchlist, backtests, alerts. Per-symbol fallback to simulated prices on errors, recovering on next refresh. Rejected: Finnhub (no forex/crypto candles free), Alpha Vantage (25 req/day), Polygon (EOD only free).
- **News now real:** Yahoo Finance RSS headlines (incl. per-symbol feeds) via the same secure proxy, no extra API key; fabricated templates only as outage fallback. Sentiment is rule-based text analysis on real article content, cached in DB keyed by article link — cached badges/breakdowns restore instantly across sessions. Sentiment cache table has per-user security/grants.
- Strategy simulator: bar-by-bar engine, market/limit/stop orders, take-profit, shorting, trade logs, metrics; custom strategies persist to DB.
- Backtest engine: preset strategies (SMA Crossover, RSI Mean Reversion, EMA Pullback, Breakout) with adjustable params on current chart symbol/timeframe; saved runs persist per-user.
- Indicators with real math: SMA, EMA, Bollinger, RSI, MACD, VWAP, S/R, trendlines, candlestick patterns, multi-timeframe analysis.
- Scripting editor integrated into main nav (no longer standalone); supports email sharing of script reports. Python strategy support remains cosmetic.
- Alerts engine: polling loop against live Twelve Data quotes (Price Above/Below, % Change); fires mark `triggered_at`, toast + synthesized chime (requires prior user click for autoplay).
- Equity-curve charting library adds bundle size — acceptable; code-splitting candidate.

## Open questions & assumptions

- Assumption: Twelve Data key lives platform-side via secure storage; if diagnostics report missing key, prompt re-entry via secure prompt — never accept in chat/memory.
- Python strategy support is cosmetic; sentiment analysis is rule-based (not an AI/LLM provider) — upgrading to true AI summaries is a possible separate step.
- Open: settings page/preferences scope, whether to code-split the backtester bundle, layout picker/gallery (currently single auto-restore).
- Possible follow-ups: websocket upgrade for real-time (paid tier or Finnhub for stocks only), usage monitoring against 800 req/day cap.