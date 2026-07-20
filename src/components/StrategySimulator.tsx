import { useMemo, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { python } from '@codemirror/lang-python';
import { javascript } from '@codemirror/lang-javascript';
import { oneDark } from '@codemirror/theme-one-dark';
import {
  Play, Save, Plus, Trash2, X, Terminal, FlaskConical, TrendingUp, TrendingDown,
  Activity, BarChart3, AlertCircle, FileCode, ChevronRight,
} from 'lucide-react';
import { LineChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, ReferenceLine } from 'recharts';
import type { UserScript } from '../lib/types';
import { useTheme } from '../lib/theme';
import { runStrategySimulation, STRATEGY_EXAMPLES, type SimResult, type SimConfig } from '../lib/strategySimulator';

interface Props {
  scripts: UserScript[];
  activeScript: UserScript | null;
  onSelectScript: (s: UserScript) => void;
  onSaveScript: (s: { name: string; language: string; code: string; description?: string }) => Promise<UserScript | null>;
  onUpdateScript: (id: string, patch: { name?: string; code?: string; description?: string }) => Promise<void>;
  onRemoveScript: (id: string) => void;
  onClose: () => void;
}

const DEFAULT_CONFIG: SimConfig = {
  symbol: 'AAPL',
  timeframe: '1D',
  initialCapital: 10000,
  positionSizePct: 100,
  allowShort: false,
};

const TIMEFRAMES = ['1m', '5m', '15m', '1h', '4h', '1D', '1W'];

export default function StrategySimulator({
  scripts, activeScript, onSelectScript, onSaveScript, onUpdateScript, onRemoveScript, onClose,
}: Props) {
  const { theme } = useTheme();
  const [code, setCode] = useState(activeScript?.code ?? STRATEGY_EXAMPLES.python);
  const [name, setName] = useState(activeScript?.name ?? 'SMA Crossover');
  const [language, setLanguage] = useState<'python' | 'javascript'>(activeScript?.language ?? 'python');
  const [config, setConfig] = useState<SimConfig>(DEFAULT_CONFIG);
  const [result, setResult] = useState<SimResult | null>(null);
  const [running, setRunning] = useState(false);
  const [activeTab, setActiveTab] = useState<'results' | 'trades' | 'console'>('results');

  const extensions = useMemo(() => (language === 'python' ? [python()] : [javascript()]), [language]);

  const run = () => {
    setRunning(true);
    setActiveTab('results');
    setTimeout(() => {
      const r = runStrategySimulation(code, language, config);
      setResult(r);
      setRunning(false);
    }, 600);
  };

  const save = async () => {
    if (activeScript) {
      await onUpdateScript(activeScript.id, { name, code, description: `Strategy: ${config.symbol} ${config.timeframe}` });
    } else {
      const s = await onSaveScript({ name, language, code, description: `Strategy: ${config.symbol} ${config.timeframe}` });
      if (s) onSelectScript(s);
    }
  };

  const loadExample = (lang: 'python' | 'javascript') => {
    setLanguage(lang);
    setCode(lang === 'python' ? STRATEGY_EXAMPLES.python : STRATEGY_EXAMPLES.javascript);
    setName(lang === 'python' ? 'SMA Crossover' : 'RSI Mean Reversion');
  };

  const equityData = useMemo(
    () => result?.equityCurve.map((p, i) => ({ idx: i, equity: p.equity, time: p.time })) ?? [],
    [result],
  );

  const tooltipStyle = {
    background: 'var(--color-panel)',
    border: '1px solid var(--color-border)',
    borderRadius: 8,
    fontSize: 11,
  };
  const axisColor = theme === 'dark' ? '#475569' : '#94a3b8';
  const gridColor = theme === 'dark' ? '#1e293b' : '#e2e8f0';

  const m = result?.metrics;

  return (
    <div className="absolute inset-0 z-40 backdrop-blur-sm flex flex-col slide-in" style={{ background: 'var(--modal-overlay)' }}>
      <div className="flex items-center justify-between px-4 py-3 border-b border-border-base" style={{ background: 'var(--color-panel)' }}>
        <div className="flex items-center gap-2">
          <FlaskConical className="w-4 h-4" style={{ color: 'var(--color-warning)' }} />
          <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Strategy Simulator</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded uppercase" style={{ background: 'var(--badge-bg)', color: 'var(--badge-text)' }}>{language}</span>
          {result && !result.error && (
            <span className="text-[10px] px-1.5 py-0.5 rounded" style={{
              background: (m?.totalReturn ?? 0) >= 0 ? 'color-mix(in srgb, var(--color-success) 15%, transparent)' : 'color-mix(in srgb, var(--color-danger) 15%, transparent)',
              color: (m?.totalReturn ?? 0) >= 0 ? 'var(--color-success)' : 'var(--color-danger)',
            }}>
              {(m?.totalReturn ?? 0) >= 0 ? '+' : ''}{m?.totalReturn.toFixed(2)}%
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => loadExample('python')} className="flex items-center gap-1.5 px-2.5 py-1 text-xs rounded transition hover:bg-hover" style={{ color: 'var(--text-secondary)' }}>
            <FileCode className="w-3.5 h-3.5" /> Python Example
          </button>
          <button onClick={() => loadExample('javascript')} className="flex items-center gap-1.5 px-2.5 py-1 text-xs rounded transition hover:bg-hover" style={{ color: 'var(--text-secondary)' }}>
            <FileCode className="w-3.5 h-3.5" /> JS Example
          </button>
          <button onClick={save} className="flex items-center gap-1.5 px-2.5 py-1 text-xs rounded transition hover:bg-hover" style={{ color: 'var(--text-secondary)' }}>
            <Save className="w-3.5 h-3.5" /> Save
          </button>
          <button onClick={run} disabled={running} className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-white rounded transition disabled:opacity-50" style={{ background: 'var(--color-warning)' }}>
            {running ? <Activity className="w-3.5 h-3.5 animate-pulse" /> : <Play className="w-3.5 h-3.5" />}
            {running ? 'Running...' : 'Run Simulation'}
          </button>
          <button onClick={onClose} className="p-1.5 rounded transition hover:bg-hover" style={{ color: 'var(--text-secondary)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Saved scripts sidebar */}
        <div className="w-52 border-r border-border-base flex flex-col flex-shrink-0" style={{ background: 'var(--color-panel)' }}>
          <div className="px-3 py-2 border-b border-border-base text-[10px] uppercase tracking-wider flex items-center justify-between" style={{ color: 'var(--text-secondary)' }}>
            <span>Saved Strategies</span>
            <button onClick={() => { setCode(STRATEGY_EXAMPLES.python); setName('New Strategy'); setLanguage('python'); }} style={{ color: 'var(--text-secondary)' }}>
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-1.5">
            {scripts.map((s) => (
              <div
                key={s.id}
                onClick={() => { onSelectScript(s); setCode(s.code); setName(s.name); setLanguage(s.language); }}
                className="group flex items-center justify-between px-2 py-1.5 rounded cursor-pointer transition border"
                style={activeScript?.id === s.id
                  ? { background: 'var(--btn-secondary-bg)', borderColor: 'var(--btn-secondary-border)' }
                  : { borderColor: 'transparent' }}
                onMouseEnter={(e) => { if (activeScript?.id !== s.id) e.currentTarget.style.background = 'var(--color-hover)'; }}
                onMouseLeave={(e) => { if (activeScript?.id !== s.id) e.currentTarget.style.background = 'transparent'; }}
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium truncate" style={{ color: 'var(--text-primary)' }}>{s.name}</div>
                  <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>{s.language}</div>
                </div>
                <button onClick={(e) => { e.stopPropagation(); onRemoveScript(s.id); }} className="opacity-0 group-hover:opacity-100 p-1 transition" style={{ color: 'var(--text-tertiary)' }}>
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
            {scripts.length === 0 && <div className="text-xs px-2 py-3" style={{ color: 'var(--text-secondary)' }}>No saved strategies.</div>}
          </div>
        </div>

        {/* Code editor + config */}
        <div className="w-[420px] border-r border-border-base flex flex-col flex-shrink-0">
          <div className="flex items-center gap-2 px-3 py-2 border-b border-border-base" style={{ background: 'var(--color-panel)' }}>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="bg-input border border-border-base rounded px-2 py-1 text-xs focus:outline-none focus:border-primary w-40 transition"
              style={{ color: 'var(--text-primary)' }}
              placeholder="Strategy name"
            />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'python' | 'javascript')}
              className="bg-input border border-border-base rounded px-2 py-1 text-xs focus:outline-none focus:border-primary transition"
              style={{ color: 'var(--text-primary)' }}
            >
              <option value="python">Python</option>
              <option value="javascript">JavaScript</option>
            </select>
          </div>

          <div className="flex-1 overflow-hidden">
            <CodeMirror
              value={code}
              onChange={(val) => setCode(val)}
              extensions={extensions}
              theme={oneDark}
              height="100%"
              basicSetup={{ lineNumbers: true, foldGutter: true, highlightActiveLine: true }}
            />
          </div>

          {/* Config */}
          <div className="border-t border-border-base p-3 space-y-2" style={{ background: 'var(--color-panel)' }}>
            <div className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>Simulation Config</div>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] flex flex-col gap-1" style={{ color: 'var(--text-secondary)' }}>
                Symbol
                <input value={config.symbol} onChange={(e) => setConfig({ ...config, symbol: e.target.value })} className="bg-input border border-border-base rounded px-2 py-1 text-xs focus:outline-none focus:border-primary transition" style={{ color: 'var(--text-primary)' }} />
              </label>
              <label className="text-[10px] flex flex-col gap-1" style={{ color: 'var(--text-secondary)' }}>
                Timeframe
                <select value={config.timeframe} onChange={(e) => setConfig({ ...config, timeframe: e.target.value })} className="bg-input border border-border-base rounded px-2 py-1 text-xs focus:outline-none focus:border-primary transition" style={{ color: 'var(--text-primary)' }}>
                  {TIMEFRAMES.map((tf) => <option key={tf} value={tf}>{tf}</option>)}
                </select>
              </label>
              <label className="text-[10px] flex flex-col gap-1" style={{ color: 'var(--text-secondary)' }}>
                Capital ($)
                <input type="number" value={config.initialCapital} onChange={(e) => setConfig({ ...config, initialCapital: +e.target.value })} className="bg-input border border-border-base rounded px-2 py-1 text-xs focus:outline-none focus:border-primary transition" style={{ color: 'var(--text-primary)' }} />
              </label>
              <label className="text-[10px] flex flex-col gap-1" style={{ color: 'var(--text-secondary)' }}>
                Position Size (%)
                <input type="number" value={config.positionSizePct} min={1} max={100} onChange={(e) => setConfig({ ...config, positionSizePct: +e.target.value })} className="bg-input border border-border-base rounded px-2 py-1 text-xs focus:outline-none focus:border-primary transition" style={{ color: 'var(--text-primary)' }} />
              </label>
            </div>
            <label className="flex items-center gap-2 text-[10px] cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
              <input type="checkbox" checked={config.allowShort} onChange={(e) => setConfig({ ...config, allowShort: e.target.checked })} />
              Allow short selling
            </label>
          </div>
        </div>

        {/* Results panel */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex border-b border-border-base" style={{ background: 'var(--color-panel)' }}>
            {([['results', 'Results', BarChart3], ['trades', 'Trades', TrendingUp], ['console', 'Console', Terminal]] as [typeof activeTab, string, typeof Terminal][]).map(([t, label, Icon]) => (
              <button
                key={t}
                onClick={() => setActiveTab(t)}
                className="flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium transition border-b-2"
                style={activeTab === t
                  ? { color: 'var(--color-warning)', borderColor: 'var(--color-warning)' }
                  : { color: 'var(--text-secondary)', borderColor: 'transparent' }}
              >
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {!result && !running && (
              <div className="flex flex-col items-center justify-center h-full" style={{ color: 'var(--text-secondary)' }}>
                <FlaskConical className="w-12 h-12 mb-3 opacity-30" />
                <div className="text-sm font-medium mb-1">Strategy Simulator</div>
                <div className="text-xs max-w-md text-center" style={{ color: 'var(--text-tertiary)' }}>
                  Write a trading strategy in Python or JavaScript using order_buy(), order_sell(), limit_buy(), limit_sell(), stop_loss(), and take_profit() functions. Click Run Simulation to backtest against historical data.
                </div>
              </div>
            )}

            {running && (
              <div className="flex flex-col items-center justify-center h-full" style={{ color: 'var(--text-secondary)' }}>
                <Activity className="w-12 h-12 mb-3 animate-pulse" style={{ color: 'var(--color-warning)' }} />
                <div className="text-sm">Running simulation on historical data...</div>
              </div>
            )}

            {result?.error && (
              <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg text-xs" style={{ background: 'color-mix(in srgb, var(--color-danger) 12%, transparent)', border: '1px solid color-mix(in srgb, var(--color-danger) 35%, transparent)', color: 'var(--color-danger)' }}>
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="font-medium mb-1">Strategy Error</div>
                  <pre className="whitespace-pre-wrap font-mono text-[11px]">{result.error}</pre>
                </div>
              </div>
            )}

            {result && !result.error && activeTab === 'results' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <Metric label="Total Return" value={`${m!.totalReturn.toFixed(2)}%`} positive={m!.totalReturn >= 0} />
                  <Metric label="Final Equity" value={`$${m!.finalEquity.toFixed(2)}`} />
                  <Metric label="Win Rate" value={`${m!.winRate.toFixed(1)}%`} />
                  <Metric label="Total Trades" value={m!.totalTrades.toString()} />
                  <Metric label="Max Drawdown" value={`${m!.maxDrawdown.toFixed(2)}%`} negative />
                  <Metric label="Sharpe Ratio" value={m!.sharpeRatio.toFixed(2)} />
                  <Metric label="Profit Factor" value={m!.profitFactor.toFixed(2)} positive={m!.profitFactor >= 1} />
                  <Metric label="Long/Short" value={`${m!.longTrades}/${m!.shortTrades}`} />
                </div>

                <div className="border rounded-lg p-3" style={{ borderColor: 'var(--color-border)', background: 'var(--color-input)' }}>
                  <div className="text-xs font-medium mb-2 flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                    <BarChart3 className="w-3.5 h-3.5" /> Equity Curve
                  </div>
                  <ResponsiveContainer width="100%" height={260}>
                    <LineChart data={equityData}>
                      <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                      <XAxis dataKey="idx" stroke={axisColor} fontSize={10} />
                      <YAxis stroke={axisColor} fontSize={10} domain={['auto', 'auto']} tickFormatter={(v) => `$${Number(v).toFixed(0)}`} />
                      <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: 'var(--text-secondary)' }} itemStyle={{ color: 'var(--text-primary)' }} formatter={(v) => [`$${Number(v).toFixed(2)}`, 'Equity']} />
                      <ReferenceLine y={config.initialCapital} stroke={axisColor} strokeDasharray="4 4" label={{ value: 'Initial', fill: axisColor, fontSize: 10 }} />
                      <Line type="monotone" dataKey="equity" stroke={m!.totalReturn >= 0 ? '#22c55e' : '#ef4444'} strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="border rounded-lg p-3" style={{ borderColor: 'var(--color-border)', background: 'var(--color-input)' }}>
                    <div className="text-xs font-medium mb-2" style={{ color: 'var(--text-primary)' }}>Trade Statistics</div>
                    <div className="space-y-1.5 text-xs">
                      <StatRow label="Winning Trades" value={m!.winningTrades.toString()} color="var(--color-success)" />
                      <StatRow label="Losing Trades" value={m!.losingTrades.toString()} color="var(--color-danger)" />
                      <StatRow label="Avg Win" value={`$${m!.avgWin.toFixed(2)}`} color="var(--color-success)" />
                      <StatRow label="Avg Loss" value={`$${m!.avgLoss.toFixed(2)}`} color="var(--color-danger)" />
                      <StatRow label="Profit Factor" value={m!.profitFactor.toFixed(2)} />
                      <StatRow label="Sharpe Ratio" value={m!.sharpeRatio.toFixed(2)} />
                    </div>
                  </div>
                  <div className="border rounded-lg p-3" style={{ borderColor: 'var(--color-border)', background: 'var(--color-input)' }}>
                    <div className="text-xs font-medium mb-2" style={{ color: 'var(--text-primary)' }}>Order Types Used</div>
                    <div className="space-y-1.5 text-xs">
                      {countOrderTypes(result).map(({ type, count }) => (
                        <StatRow key={type} label={type} value={count.toString()} />
                      ))}
                      <StatRow label="Total Signals" value={result.signals.length.toString()} />
                      <StatRow label="Total Fills" value={result.fills.length.toString()} />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {result && !result.error && activeTab === 'trades' && (
              <div>
                <div className="text-xs uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>Trade Log ({result.fills.length} fills)</div>
                <div className="border rounded-lg overflow-hidden" style={{ borderColor: 'var(--color-border)' }}>
                  <table className="w-full text-xs">
                    <thead style={{ background: 'var(--color-panel)' }}>
                      <tr style={{ color: 'var(--text-secondary)' }}>
                        <th className="text-left px-3 py-2 font-medium">Time</th>
                        <th className="text-left px-3 py-2 font-medium">Type</th>
                        <th className="text-right px-3 py-2 font-medium">Price</th>
                        <th className="text-right px-3 py-2 font-medium">Qty</th>
                        <th className="text-right px-3 py-2 font-medium">PnL</th>
                        <th className="text-left px-3 py-2 font-medium">Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.fills.map((f, i) => (
                        <tr key={i} className="border-t" style={{ borderColor: 'var(--color-border)' }}>
                          <td className="px-3 py-1.5 font-mono" style={{ color: 'var(--text-secondary)' }}>{new Date(f.time * 1000).toLocaleDateString()}</td>
                          <td className="px-3 py-1.5">
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium" style={orderTypeStyle(f.type)}>
                              {f.type.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td className="px-3 py-1.5 text-right font-mono" style={{ color: 'var(--text-primary)' }}>${f.price.toFixed(2)}</td>
                          <td className="px-3 py-1.5 text-right font-mono" style={{ color: 'var(--text-secondary)' }}>{f.quantity}</td>
                          <td className="px-3 py-1.5 text-right font-mono" style={{ color: (f.pnl ?? 0) >= 0 ? 'var(--color-success)' : (f.pnl ?? 0) < 0 ? 'var(--color-danger)' : 'var(--text-secondary)' }}>
                            {f.pnl !== undefined ? `${f.pnl >= 0 ? '+' : ''}$${f.pnl.toFixed(2)}` : '—'}
                          </td>
                          <td className="px-3 py-1.5 text-[10px]" style={{ color: 'var(--text-secondary)' }}>{f.reason ?? '—'}</td>
                        </tr>
                      ))}
                      {result.fills.length === 0 && (
                        <tr><td colSpan={6} className="text-center py-6" style={{ color: 'var(--text-secondary)' }}>No trades executed. Check your strategy logic.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {result && activeTab === 'console' && (
              <div className="font-mono text-[11px] leading-relaxed space-y-0.5">
                {result.logs.map((l, i) => (
                  <div key={i} style={{ color: l.type === 'error' ? 'var(--color-danger)' : l.type === 'info' ? 'var(--color-primary)' : 'var(--text-primary)' }}>
                    <span style={{ color: 'var(--text-tertiary)' }}>[{l.type.toUpperCase()}]</span> {l.text}
                  </div>
                ))}
                {result.logs.length === 0 && <div style={{ color: 'var(--text-tertiary)' }}>No output. Run the simulation to see logs.</div>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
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

function orderTypeStyle(type: string): React.CSSProperties {
  if (type.includes('buy')) return { background: 'color-mix(in srgb, var(--color-success) 15%, transparent)', color: 'var(--color-success)' };
  if (type.includes('sell')) return { background: 'color-mix(in srgb, var(--color-danger) 15%, transparent)', color: 'var(--color-danger)' };
  if (type.includes('stop')) return { background: 'color-mix(in srgb, var(--color-warning) 15%, transparent)', color: 'var(--color-warning)' };
  if (type.includes('profit')) return { background: 'color-mix(in srgb, var(--color-primary) 15%, transparent)', color: 'var(--color-primary)' };
  return { background: 'var(--badge-bg)', color: 'var(--badge-text)' };
}

function countOrderTypes(result: SimResult): { type: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const o of result.orders) {
    const label = o.type.replace(/_/g, ' ');
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return Array.from(counts.entries()).map(([type, count]) => ({ type, count }));
}
