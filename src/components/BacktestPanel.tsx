import { useMemo, useState } from 'react';
import { Play, Save, TrendingUp, TrendingDown, Activity, X, History } from 'lucide-react';
import { LineChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts';
import type { BacktestResult } from '../lib/types';
import { runBacktest, DEFAULT_PARAMS, type BacktestParams, type StrategyType } from '../lib/backtest';
import { useTheme } from '../lib/theme';

interface Props {
  symbol: string;
  timeframe: string;
  onSave: (run: { strategy_name: string; symbol: string; timeframe: string; params: Record<string, unknown>; results: Record<string, unknown> }) => void;
  onClose: () => void;
  savedRuns: { id: string; strategy_name: string; symbol: string; timeframe: string; ran_at?: string; results?: Record<string, unknown> | null }[];
}

const STRATEGIES: { value: StrategyType; label: string }[] = [
  { value: 'sma_cross', label: 'SMA Crossover' },
  { value: 'rsi_reversion', label: 'RSI Mean Reversion' },
  { value: 'ema_pullback', label: 'EMA Pullback' },
  { value: 'breakout', label: 'Breakout' },
];

export default function BacktestPanel({ symbol, timeframe, onSave, onClose, savedRuns }: Props) {
  const { theme } = useTheme();
  const [params, setParams] = useState<BacktestParams>({ ...DEFAULT_PARAMS });
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [running, setRunning] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const run = () => {
    setRunning(true);
    setTimeout(async () => {
      try {
        const r = await runBacktest(symbol, timeframe, params);
        setResult(r);
      } catch (err) {
        console.error('backtest failed', err);
      } finally {
        setRunning(false);
      }
    }, 300);
  };

  const save = () => {
    if (!result) return;
    onSave({
      strategy_name: STRATEGIES.find((s) => s.value === params.strategy)?.label ?? params.strategy,
      symbol,
      timeframe,
      params: params as unknown as Record<string, unknown>,
      results: result as unknown as Record<string, unknown>,
    });
  };

  const equityData = useMemo(() => result?.equityCurve.map((p, i) => ({ idx: i, equity: p.equity })) ?? [], [result]);

  const tooltipStyle = {
    background: 'var(--color-panel)',
    border: '1px solid var(--color-border)',
    borderRadius: 8,
    fontSize: 11,
  };
  const axisColor = theme === 'dark' ? '#475569' : '#94a3b8';
  const gridColor = theme === 'dark' ? '#1e293b' : '#e2e8f0';

  return (
    <div className="absolute inset-0 z-40 backdrop-blur-sm flex flex-col slide-in" style={{ background: 'var(--modal-overlay)' }}>
      <div className="flex items-center justify-between px-4 py-3 border-b border-border-base" style={{ background: 'var(--color-panel)' }}>
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4" style={{ color: 'var(--color-primary)' }} />
          <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Backtesting — {symbol} · {timeframe}</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowHistory((v) => !v)} className="flex items-center gap-1.5 px-2.5 py-1 text-xs rounded transition"
            style={showHistory ? { background: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-text)' } : { color: 'var(--text-secondary)' }}>
            <History className="w-3.5 h-3.5" /> History ({savedRuns.length})
          </button>
          <button onClick={onClose} className="p-1.5 rounded transition hover:bg-hover" style={{ color: 'var(--text-secondary)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {!showHistory && (
          <div className="w-72 border-r border-border-base p-4 overflow-y-auto space-y-3" style={{ background: 'var(--color-panel)' }}>
            <div>
              <label className="text-[10px] uppercase tracking-wider mb-1 block" style={{ color: 'var(--text-secondary)' }}>Strategy</label>
              <select value={params.strategy} onChange={(e) => setParams({ ...params, strategy: e.target.value as StrategyType })}
                className="w-full bg-input border border-border-base rounded px-2 py-1.5 text-xs focus:outline-none focus:border-primary transition" style={{ color: 'var(--text-primary)' }}>
                {STRATEGIES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>

            {(params.strategy === 'sma_cross' || params.strategy === 'ema_pullback') && (
              <>
                <ParamInput label="Fast Period" value={params.fastPeriod} onChange={(v) => setParams({ ...params, fastPeriod: v })} min={2} max={100} />
                <ParamInput label="Slow Period" value={params.slowPeriod} onChange={(v) => setParams({ ...params, slowPeriod: v })} min={5} max={200} />
              </>
            )}
            {params.strategy === 'rsi_reversion' && (
              <>
                <ParamInput label="RSI Period" value={params.rsiPeriod} onChange={(v) => setParams({ ...params, rsiPeriod: v })} min={2} max={50} />
                <ParamInput label="Oversold" value={params.rsiOversold} onChange={(v) => setParams({ ...params, rsiOversold: v })} min={5} max={50} />
                <ParamInput label="Overbought" value={params.rsiOverbought} onChange={(v) => setParams({ ...params, rsiOverbought: v })} min={50} max={95} />
              </>
            )}
            {params.strategy === 'breakout' && (
              <ParamInput label="Lookback" value={params.breakoutLookback} onChange={(v) => setParams({ ...params, breakoutLookback: v })} min={5} max={100} />
            )}

            <ParamInput label="Initial Capital ($)" value={params.initialCapital} onChange={(v) => setParams({ ...params, initialCapital: v })} min={100} max={1000000} step={100} />
            <ParamInput label="Position Size (%)" value={params.positionSize} onChange={(v) => setParams({ ...params, positionSize: v })} min={1} max={100} />

            <button onClick={run} disabled={running} className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white rounded transition disabled:opacity-50" style={{ background: 'var(--color-primary)' }}>
              {running ? <Activity className="w-3.5 h-3.5 animate-pulse" /> : <Play className="w-3.5 h-3.5" />}
              {running ? 'Running...' : 'Run Backtest'}
            </button>

            {result && (
              <button onClick={save} className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white rounded transition" style={{ background: 'var(--color-success)' }}>
                <Save className="w-3.5 h-3.5" /> Save Run
              </button>
            )}
          </div>
        )}

        {showHistory && (
          <div className="w-72 border-r border-border-base p-3 overflow-y-auto" style={{ background: 'var(--color-panel)' }}>
            <div className="text-[10px] uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>Saved Backtests</div>
            {savedRuns.length === 0 && <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>No saved runs yet.</div>}
            {savedRuns.map((r) => (
              <div key={r.id} className="px-2 py-2 border rounded mb-1.5 hover:bg-hover" style={{ borderColor: 'var(--color-border)' }}>
                <div className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>{r.strategy_name}</div>
                <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>{r.symbol} · {r.timeframe}</div>
                {r.results && (
                  <div className="text-[10px] mt-1" style={{ color: 'var(--text-secondary)' }}>
                    Return: <span style={{ color: ((r.results as { totalReturn?: number }).totalReturn ?? 0) >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
                      {((r.results as { totalReturn?: number }).totalReturn ?? 0).toFixed(2)}%
                    </span>
                  </div>
                )}
                <div className="text-[9px] mt-0.5" style={{ color: 'var(--text-tertiary)' }}>{r.ran_at ? new Date(r.ran_at).toLocaleString() : ''}</div>
              </div>
            ))}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4">
          {!result && !running && (
            <div className="flex flex-col items-center justify-center h-full" style={{ color: 'var(--text-secondary)' }}>
              <Activity className="w-10 h-10 mb-3 opacity-30" />
              <div className="text-sm">Configure a strategy and run a backtest to see results.</div>
            </div>
          )}
          {running && (
            <div className="flex flex-col items-center justify-center h-full" style={{ color: 'var(--text-secondary)' }}>
              <Activity className="w-10 h-10 mb-3 animate-pulse" style={{ color: 'var(--color-primary)' }} />
              <div className="text-sm">Running backtest...</div>
            </div>
          )}
          {result && !running && (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-3">
                <Metric label="Total Return" value={`${result.totalReturn.toFixed(2)}%`} positive={result.totalReturn >= 0} />
                <Metric label="Win Rate" value={`${result.winRate.toFixed(1)}%`} />
                <Metric label="Total Trades" value={result.totalTrades.toString()} />
                <Metric label="Max Drawdown" value={`${result.maxDrawdown.toFixed(2)}%`} negative />
                <Metric label="Sharpe Ratio" value={result.sharpeRatio.toFixed(2)} />
                <Metric label="Profit Factor" value={result.profitFactor.toFixed(2)} positive={result.profitFactor >= 1} />
                <Metric label="Avg Win" value={`$${result.avgWin.toFixed(0)}`} positive />
                <Metric label="Avg Loss" value={`$${result.avgLoss.toFixed(0)}`} negative />
              </div>

              <div className="border rounded-lg p-3" style={{ borderColor: 'var(--color-border)', background: 'var(--color-input)' }}>
                <div className="text-xs font-medium mb-2" style={{ color: 'var(--text-primary)' }}>Equity Curve</div>
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={equityData}>
                    <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                    <XAxis dataKey="idx" stroke={axisColor} fontSize={10} />
                    <YAxis stroke={axisColor} fontSize={10} domain={['auto', 'auto']} />
                    <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: 'var(--text-secondary)' }} itemStyle={{ color: 'var(--text-primary)' }} formatter={(v) => [`$${Number(v).toFixed(2)}`, 'Equity']} />
                    <Line type="monotone" dataKey="equity" stroke={result.totalReturn >= 0 ? '#22c55e' : '#ef4444'} strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="border rounded-lg p-3" style={{ borderColor: 'var(--color-border)', background: 'var(--color-input)' }}>
                  <div className="text-xs font-medium mb-2" style={{ color: 'var(--text-primary)' }}>Trade Statistics</div>
                  <div className="space-y-1.5 text-xs">
                    <StatRow label="Winning Trades" value={result.winningTrades.toString()} color="var(--color-success)" />
                    <StatRow label="Losing Trades" value={result.losingTrades.toString()} color="var(--color-danger)" />
                    <StatRow label="Win Rate" value={`${result.winRate.toFixed(1)}%`} />
                    <StatRow label="Profit Factor" value={result.profitFactor.toFixed(2)} />
                    <StatRow label="Sharpe Ratio" value={result.sharpeRatio.toFixed(2)} />
                  </div>
                </div>
                <div className="border rounded-lg p-3" style={{ borderColor: 'var(--color-border)', background: 'var(--color-input)' }}>
                  <div className="text-xs font-medium mb-2" style={{ color: 'var(--text-primary)' }}>Recent Trades</div>
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {result.trades.slice(-8).reverse().map((t, i) => (
                      <div key={i} className="flex items-center justify-between text-[11px] font-mono">
                        <span style={{ color: t.type === 'buy' ? 'var(--color-success)' : 'var(--color-danger)' }}>{t.type.toUpperCase()}</span>
                        <span style={{ color: 'var(--text-primary)' }}>${t.price.toFixed(2)}</span>
                        {t.pnl !== undefined && (
                          <span style={{ color: (t.pnl ?? 0) >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>{(t.pnl ?? 0) >= 0 ? '+' : ''}${(t.pnl ?? 0).toFixed(0)}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ParamInput({ label, value, onChange, min, max, step = 1 }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number }) {
  return (
    <label className="block">
      <span className="text-[10px] uppercase tracking-wider mb-1 block" style={{ color: 'var(--text-secondary)' }}>{label}</span>
      <input type="number" value={value} min={min} max={max} step={step} onChange={(e) => onChange(+e.target.value)}
        className="w-full bg-input border border-border-base rounded px-2 py-1.5 text-xs focus:outline-none focus:border-primary transition" style={{ color: 'var(--text-primary)' }} />
    </label>
  );
}

function Metric({ label, value, positive, negative }: { label: string; value: string; positive?: boolean; negative?: boolean }) {
  const color = positive ? 'var(--color-success)' : negative ? 'var(--color-danger)' : 'var(--text-primary)';
  return (
    <div className="border rounded-lg p-3" style={{ borderColor: 'var(--color-border)', background: 'var(--color-input)' }}>
      <div className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>{label}</div>
      <div className="text-lg font-mono mt-1 flex items-center gap-1" style={{ color }}>
        {positive && <TrendingUp className="w-4 h-4" />}
        {negative && <TrendingDown className="w-4 h-4" />}
        {value}
      </div>
    </div>
  );
}

function StatRow({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex justify-between">
      <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
      <span className="font-mono" style={{ color: color ?? 'var(--text-primary)' }}>{value}</span>
    </div>
  );
}
