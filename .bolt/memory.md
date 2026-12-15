# Project memory

## Product intent & audience

- **PulseTrade Pro** — a trading/analytics web platform (Vite + React) for active retail traders.
- Core value: candlestick charting, technical analysis, watchlists, alerts, and a strategy simulator in one workspace.

## Brand personality & voice

- Professional, data-dense trading terminal feel; polished, feature-forward tone.

## Visual design & UX direction

- Dark/light mode toggle; choice persisted (localStorage).
- Dual-sidebar workspace: left sidebar (watchlist, stock screener, indicator catalog), right sidebar (news feed, order flow, alerts).
- Custom candlestick chart renderer with 1, 2, and 4-pane layouts, symbol search, multiple timeframes.
- Backtest workspace opens full-screen via top-bar "Backtest" button (next to Simulator); parameter forms, metrics cards, equity curve chart, trade list, saved-run history.
- Toast notifications bottom-right for alert firings, with dismiss; triggered alerts get a "Triggered" badge and a reset (re-arm) icon button.
- Saved screeners: name field + Save button beside Run Scan in left sidebar; saved list loads category/filters on click; delete on hover.
- Saved chart layouts: layout name field + "Save Layout" button in chart toolbar; captures pane arrangement, per-pane symbol/timeframe, and indicators (settings + colors). Most recent layout auto-restores on sign-in.
- Lucide icons for logos/UI; JSX + Tailwind for styling per `.bolt/prompt` conventions.

## Decisions, constraints & rationale

- Tech: React + Vite, Tailwind, lucide-react; no extra UI/icon packages unless required (per `.bolt/prompt`).
- Supabase-style DB with 7 tables and per-user row-level security; auth via email/password, Google sign-in, session restore. Auth required for user data. No credentials stored in memory or code — use secure storage/env.
- Market data is simulated via a deterministic fake generator; prices tick every 5 seconds.
- Strategy simulator: bar-by-bar engine, market/limit/stop orders, take-profit, shorting, trade logs, metrics; custom strategies persist to DB.
- Backtest engine: preset strategies (SMA Crossover, RSI Mean Reversion, EMA Pullback, Breakout) with adjustable periods/capital/position size on current chart symbol/timeframe; shows return, win rate, drawdown, Sharpe, equity curve, trades; saved runs persist per-user.
- Indicators with real math: SMA, EMA, Bollinger, RSI, MACD, VWAP, S/R, trendlines, candlestick patterns, multi-timeframe analysis.
- AI analysis is rule-based only; Python strategy support is cosmetic.
- Alerts engine: 5-second polling loop checks active alerts (Price Above, Price Below, % Change) against live prices; fires mark `triggered_at`, toast, list badge; re-arm resets to active.
- **Audio chime on alert fire**: subtle two-tone synthesized sound (no audio files) plays with the toast. Requires a prior user click due to browser autoplay policies.
- **Saved screeners wired to DB** (per-user persistence); loads instantly into filter form.
- **Chart layout persistence wired to DB**: panes report state up through the chart area; full layout (arrangement, symbols, timeframes, indicators) saved/restored per user.
- Charting library for equity curves adds bundle size — acceptable now; code-splitting candidate.

## Open questions & assumptions

- Remaining roadmap priority: integrate a real market data provider (alert engine will work unchanged against live prices).
- Built-but-unconnected: standalone scripting editor with sharing; news sentiment caching table unused; Python strategy support cosmetic.
- Open: choice of market data provider, real AI service, scope of settings page/preferences, whether to code-split the backtester bundle.
- Assumption: single most-recent chart layout auto-restore is sufficient (no layout picker/gallery yet).