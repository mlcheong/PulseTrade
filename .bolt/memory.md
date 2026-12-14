# Project memory

## Product intent & audience

- **PulseTrade Pro** — a trading/analytics web platform (Vite + React) for active retail traders.
- Core value: candlestick charting, technical analysis, watchlists, alerts, and a strategy simulator in one workspace.

## Brand personality & voice

- Professional, data-dense trading terminal feel; product-named status updates suggest a polished, feature-forward tone.

## Visual design & UX direction

- Dark/light mode toggle; choice persisted (localStorage).
- Dual-sidebar workspace layout: left sidebar (watchlist, stock screener, indicator catalog), right sidebar (news feed, order flow, alerts).
- Custom candlestick chart renderer with 1, 2, and 4-pane layouts, symbol search, multiple timeframes.
- Backtest workspace opens full-screen via top-bar "Backtest" button (next to Simulator); parameter forms, metrics cards, equity curve chart, trade list, saved-run history.
- Toast notifications appear bottom-right for alert firings, with dismiss; triggered alerts get a "Triggered" badge and a reset (re-arm) icon button in the alerts list.
- Lucide icons for logos/UI; JSX + Tailwind for styling per `.bolt/prompt` conventions.

## Decisions, constraints & rationale

- Tech: React + Vite, Tailwind, lucide-react; no extra UI/icon packages unless required (per `.bolt/prompt`).
- Supabase-style DB with 7 tables and per-user row-level security policies; authentication via email/password, Google sign-in, session restore. Auth required for user data (watchlists, alerts, strategies, backtests). No credentials stored in memory or code — use secure storage/env.
- Market data is simulated via a deterministic fake generator. Originally static; now prices tick every 5 seconds to create movement.
- Strategy simulator: bar-by-bar engine, market/limit/stop orders, take-profit, shorting, trade logs, metrics; custom strategies persist to DB.
- Backtest panel wired into UI via top-bar button using the built engine: preset strategies (SMA Crossover, RSI Mean Reversion, EMA Pullback, Breakout) with adjustable periods/capital/position size on the current chart's symbol and timeframe; shows return, win rate, drawdown, Sharpe, equity curve, trades; saved runs persist per-user.
- Charting library for equity curves adds bundle size — acceptable now; code-splitting candidate.
- Indicators implemented with real math: SMA, EMA, Bollinger, RSI, MACD, VWAP, S/R, trendlines, candlestick patterns, multi-timeframe analysis.
- AI analysis is rule-based only; Python strategy support is cosmetic (rough conversion to basic engine).
- **Alerts engine implemented**: 5-second polling loop checks active alerts (Price Above, Price Below, % Change) against live prices; fires mark `triggered_at` in DB, surface a toast, and show in the alerts list. Re-arm action resets alerts to active for the next crossing.

## Open questions & assumptions

- Pending: saved screeners and saved chart layouts (tables exist, not wired — next suggested step), settings page/preferences, news sentiment caching table unused.
- Built-but-unconnected: standalone scripting editor with sharing.
- Assumed priorities: 1) connect screener/layout persistence, 2) integrate real market data provider (alert engine will work unchanged against live prices).
- Open: choice of market data provider, real AI service, scope of settings, whether to code-split the backtester bundle.