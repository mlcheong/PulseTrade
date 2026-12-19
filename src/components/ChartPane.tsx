import { useEffect, useRef, useState } from 'react';
import { Settings, X } from 'lucide-react';
import type { IndicatorInstance, IndicatorType } from '../lib/indicators';
import { getIndicatorMeta } from '../lib/indicators';
import { getUniverse, generateCandles, getDisplayPrice } from '../lib/marketData';
import type { ChartPaneState } from '../lib/types';
import CandlestickChartView from './CandlestickChart';
import IndicatorPanel from './IndicatorPanel';

const TIMEFRAMES = ['1m', '5m', '15m', '1h', '4h', '1D', '1W'] as const;

interface Props {
  initialSymbol: string;
  initialTimeframe?: string;
  initialIndicators?: IndicatorInstance[];
  isActive: boolean;
  onFocus: () => void;
  onTimeframeChange?: (timeframe: string) => void;
  onStateChange?: (state: ChartPaneState) => void;
  quoteTick: number;
  compact?: boolean;
}

export default function ChartPane({ initialSymbol, initialTimeframe, initialIndicators, isActive, onFocus, onTimeframeChange, onStateChange, quoteTick, compact }: Props) {
  const [symbol, setSymbol] = useState(initialSymbol);
  const [timeframe, setTimeframe] = useState(initialTimeframe ?? '1D');
  const [indicators, setIndicators] = useState<IndicatorInstance[]>(initialIndicators ?? []);
  const [newlyAddedId, setNewlyAddedId] = useState<string | null>(null);
  const [showPanel, setShowPanel] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [query, setQuery] = useState('');

  const candles = generateCandles(symbol, timeframe, 200);

  // Report pane state upward for layout persistence
  const stateRef = useRef(onStateChange);
  stateRef.current = onStateChange;
  useEffect(() => {
    stateRef.current?.({ symbol, timeframe, indicators });
  }, [symbol, timeframe, indicators]);
  const live = getDisplayPrice(symbol);
  const last = { ...candles[candles.length - 1], close: live.price };
  const prev = candles[candles.length - 2] ?? candles[candles.length - 1];
  const change = live.price - prev.close;
  const pct = live.changePercent;
  const priceStr = last.close >= 10 ? last.close.toFixed(2) : last.close.toFixed(4);

  const universe = getUniverse();
  const filtered = universe
    .filter((s) => s.symbol.toLowerCase().includes(query.toLowerCase()) || s.name.toLowerCase().includes(query.toLowerCase()))
    .slice(0, 8);

  const addIndicator = (type: IndicatorType, preConfig?: { params: Record<string, number | string>; color: string }) => {
    const meta = getIndicatorMeta(type);
    if (!meta) return;
    const newInd: IndicatorInstance = {
      id: `${type}-${Date.now()}`,
      type,
      params: preConfig ? preConfig.params : Object.fromEntries(meta.params.map((p) => [p.key, p.default])),
      color: preConfig?.color ?? meta.color,
      active: true,
    };
    setIndicators((prev) => [...prev, newInd]);
    setNewlyAddedId(newInd.id);
    setShowPanel(true);
    setTimeout(() => setNewlyAddedId((id) => (id === newInd.id ? null : id)), 2500);
  };

  const tfs = compact ? (['5m', '15m', '1h', '4h', '1D', '1W'] as const) : TIMEFRAMES;

  return (
    <div
      className="flex flex-col h-full relative"
      style={{
        background: 'var(--color-app)',
        outline: isActive ? '1.5px solid var(--color-primary)' : '1px solid var(--color-border)',
        borderRadius: 3,
        overflow: 'hidden',
      }}
      onClick={onFocus}
    >
      {/* Header */}
      <div
        className="flex items-center gap-2 px-2 h-8 shrink-0"
        style={{ background: 'var(--color-panel)', borderBottom: '1px solid var(--color-border)' }}
      >
        {/* Symbol button */}
        <div className="relative">
          <button
            className="text-xs font-bold hover:opacity-70 transition"
            style={{ color: 'var(--text-primary)' }}
            onClick={(e) => { e.stopPropagation(); setShowSearch((v) => !v); setQuery(''); }}
          >
            {symbol}
          </button>
          {showSearch && (
            <div
              className="absolute top-full left-0 mt-1 w-56 z-50 rounded-lg shadow-2xl border overflow-hidden"
              style={{ background: 'var(--color-elevated)', borderColor: 'var(--color-border)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center px-2 border-b" style={{ borderColor: 'var(--color-border)' }}>
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search symbol..."
                  className="flex-1 py-2 text-xs bg-transparent focus:outline-none"
                  style={{ color: 'var(--text-primary)' }}
                />
                <button onClick={() => setShowSearch(false)} style={{ color: 'var(--text-tertiary)' }}>
                  <X className="w-3 h-3" />
                </button>
              </div>
              {filtered.map((s) => (
                <button
                  key={s.symbol}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-hover transition text-left"
                  onClick={() => { setSymbol(s.symbol); setShowSearch(false); }}
                >
                  <span className="font-semibold w-16 shrink-0" style={{ color: 'var(--text-primary)' }}>{s.symbol}</span>
                  <span className="truncate" style={{ color: 'var(--text-secondary)' }}>{s.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Name hint */}
        {!compact && (
          <span className="text-[10px] hidden lg:inline truncate" style={{ color: 'var(--text-secondary)' }}>
            {universe.find((s) => s.symbol === symbol)?.name ?? ''}
          </span>
        )}

        {/* Price + change */}
        <span key={quoteTick} className="text-[10px] font-mono" style={{ color: 'var(--text-primary)' }}>{priceStr}</span>
        <span key={`c-${quoteTick}`} className="text-[10px] font-medium" style={{ color: change >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
          {change >= 0 ? '+' : ''}{pct.toFixed(2)}%
        </span>

        {/* Timeframes */}
        <div className="flex items-center gap-0.5 ml-1">
          {tfs.map((tf) => (
            <button
              key={tf}
              onClick={(e) => { e.stopPropagation(); setTimeframe(tf); onTimeframeChange?.(tf); }}
              className="px-1.5 py-0.5 text-[9px] rounded transition font-medium"
              style={timeframe === tf
                ? { background: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-text)' }
                : { color: 'var(--text-tertiary)' }}
            >
              {tf}
            </button>
          ))}
        </div>

        {/* Settings toggle */}
        <button
          onClick={(e) => { e.stopPropagation(); setShowPanel((v) => !v); }}
          className="ml-auto p-1 rounded hover:bg-hover transition"
          title="Indicator settings"
          style={{ color: showPanel ? 'var(--color-primary)' : 'var(--text-tertiary)' }}
        >
          <Settings className="w-3 h-3" />
        </button>
      </div>

      {/* Chart body */}
      <div className="flex flex-1 min-h-0">
        <div className="flex-1 min-w-0 relative">
          <CandlestickChartView
            candles={candles}
            indicators={indicators}
            onDropIndicator={addIndicator}
            newlyAddedId={newlyAddedId}
          />
        </div>

        {showPanel && (
          <div
            className="w-60 shrink-0 border-l overflow-y-auto"
            style={{ borderColor: 'var(--color-border)', background: 'var(--color-panel)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <IndicatorPanel
              indicators={indicators}
              newlyAddedId={newlyAddedId}
              onToggle={(id) => setIndicators((p) => p.map((i) => (i.id === id ? { ...i, active: !i.active } : i)))}
              onRemove={(id) => setIndicators((p) => p.filter((i) => i.id !== id))}
              onParamChange={(id, key, val) =>
                setIndicators((p) => p.map((i) => (i.id === id ? { ...i, params: { ...i.params, [key]: val } } : i)))
              }
              onColorChange={(id, color) =>
                setIndicators((p) => p.map((i) => (i.id === id ? { ...i, color } : i)))
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}
