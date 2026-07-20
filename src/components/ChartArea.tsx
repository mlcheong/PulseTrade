import { useMemo, useState } from 'react';
import { SplitSquareHorizontal, Square, X, Settings2, Eye, EyeOff, Rows2, LayoutGrid, PanelLeft, PanelRight } from 'lucide-react';
import type { Indicator, IndicatorType, Timeframe, ViewMode } from '../lib/types';
import { generateCandles, getUniverse } from '../lib/marketData';
import { getIndicatorMeta } from '../lib/indicators';
import CandlestickChart from './CandlestickChart';

interface PaneState {
  symbol: string;
  timeframe: Timeframe;
  indicators: Indicator[];
}

type PaneKey = 'primary' | 'secondary' | 'tertiary' | 'quaternary';

interface Props {
  viewMode: ViewMode;
  setViewMode: (m: ViewMode) => void;
  primary: PaneState;
  secondary: PaneState;
  tertiary: PaneState;
  quaternary: PaneState;
  setPrimary: (s: PaneState) => void;
  setSecondary: (s: PaneState) => void;
  setTertiary: (s: PaneState) => void;
  setQuaternary: (s: PaneState) => void;
  onSymbolChange: (pane: PaneKey, symbol: string) => void;
  leftCollapsed: boolean;
  rightCollapsed: boolean;
  onToggleLeft: () => void;
  onToggleRight: () => void;
}

const TIMEFRAMES: Timeframe[] = ['1m', '5m', '15m', '1h', '4h', '1D', '1W'];

const LAYOUT_OPTIONS: { mode: ViewMode; label: string; icon: typeof Square }[] = [
  { mode: 'single', label: 'Single', icon: Square },
  { mode: 'split', label: 'Split V', icon: SplitSquareHorizontal },
  { mode: 'split_horizontal', label: 'Split H', icon: Rows2 },
  { mode: 'quadrant', label: 'Quadrant', icon: LayoutGrid },
];

export default function ChartArea({
  viewMode, setViewMode,
  primary, secondary, tertiary, quaternary,
  setPrimary, setSecondary, setTertiary, setQuaternary,
  onSymbolChange,
  leftCollapsed, rightCollapsed, onToggleLeft, onToggleRight,
}: Props) {
  const [activePane, setActivePane] = useState<PaneKey>('primary');
  const [showIndicatorPanel, setShowIndicatorPanel] = useState(false);
  const [newlyAddedId, setNewlyAddedId] = useState<string | null>(null);
  const [symbolSearch, setSymbolSearch] = useState<PaneKey | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const universe = useMemo(() => getUniverse(), []);
  const filteredSymbols = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return universe.filter((s) => s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)).slice(0, 8);
  }, [universe, searchQuery]);

  const paneStates: Record<PaneKey, PaneState> = { primary, secondary, tertiary, quaternary };
  const paneSetters: Record<PaneKey, (s: PaneState) => void> = { primary: setPrimary, secondary: setSecondary, tertiary: setTertiary, quaternary: setQuaternary };

  const candlesCache = useMemo(() => ({
    primary: generateCandles(primary.symbol, primary.timeframe, 300),
    secondary: generateCandles(secondary.symbol, secondary.timeframe, 300),
    tertiary: generateCandles(tertiary.symbol, tertiary.timeframe, 300),
    quaternary: generateCandles(quaternary.symbol, quaternary.timeframe, 300),
  }), [primary.symbol, primary.timeframe, secondary.symbol, secondary.timeframe, tertiary.symbol, tertiary.timeframe, quaternary.symbol, quaternary.timeframe]);

  const addIndicator = (pane: PaneKey, type: IndicatorType) => {
    const meta = getIndicatorMeta(type);
    if (!meta) return;
    const newInd: Indicator = {
      id: `${type}-${Date.now()}`,
      type,
      params: Object.fromEntries(meta.params.map((p) => [p.key, p.default])),
      color: meta.color,
      active: true,
    };
    paneSetters[pane]({ ...paneStates[pane], indicators: [...paneStates[pane].indicators, newInd] });
    setActivePane(pane);
    setShowIndicatorPanel(true);
    setNewlyAddedId(newInd.id);
    setTimeout(() => setNewlyAddedId(null), 2500);
  };

  const toggleIndicator = (pane: PaneKey, id: string) => {
    paneSetters[pane]({ ...paneStates[pane], indicators: paneStates[pane].indicators.map((i) => (i.id === id ? { ...i, active: !i.active } : i)) });
  };

  const removeIndicator = (pane: PaneKey, id: string) => {
    paneSetters[pane]({ ...paneStates[pane], indicators: paneStates[pane].indicators.filter((i) => i.id !== id) });
  };

  const updateParam = (pane: PaneKey, id: string, key: string, value: number) => {
    paneSetters[pane]({ ...paneStates[pane], indicators: paneStates[pane].indicators.map((i) => (i.id === id ? { ...i, params: { ...i.params, [key]: value } } : i)) });
  };

  const renderPane = (pane: PaneKey, showBorderRight: boolean, showBorderBottom: boolean) => {
    const state = paneStates[pane];
    const candles = candlesCache[pane];
    const meta = getUniverse().find((s) => s.symbol === state.symbol);
    const borderClasses = `${showBorderRight ? 'border-r' : ''} ${showBorderBottom ? 'border-b' : ''}`;
    return (
      <div className={`flex flex-col h-full min-h-0 min-w-0 ${borderClasses} border-border-base`}>
        <div className="flex items-center gap-2 px-3 py-2 border-b border-border-base bg-panel relative flex-shrink-0">
          <button
            onClick={() => { setActivePane(pane); setSymbolSearch(pane); }}
            className="flex items-center gap-1.5 px-2 py-1 text-sm font-semibold rounded transition hover:bg-hover"
            style={{ color: 'var(--text-primary)' }}
          >
            {state.symbol}
            <span className="text-[10px] font-normal hidden md:inline" style={{ color: 'var(--text-secondary)' }}>{meta?.name}</span>
          </button>
          <div className="flex items-center gap-0.5 ml-1 overflow-x-auto">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                onClick={() => paneSetters[pane]({ ...state, timeframe: tf })}
                className="px-1.5 py-0.5 text-[10px] font-mono rounded transition flex-shrink-0"
                style={state.timeframe === tf
                  ? { background: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-text)' }
                  : { color: 'var(--text-secondary)' }}
              >
                {tf}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-1 flex-shrink-0">
            <button
              onClick={() => { setActivePane(pane); setShowIndicatorPanel((v) => !v); }}
              className="p-1.5 rounded transition"
              style={showIndicatorPanel && activePane === pane
                ? { background: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-text)' }
                : { color: 'var(--text-secondary)' }}
              title="Indicators"
            >
              <Settings2 className="w-3.5 h-3.5" />
            </button>
          </div>
          {symbolSearch === pane && (
            <div className="absolute top-10 left-3 z-50 w-72 border rounded-lg shadow-2xl p-2 slide-in" style={{ background: 'var(--color-panel)', borderColor: 'var(--color-border)' }}>
              <div className="flex items-center gap-2 mb-2">
                <input
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search symbol..."
                  className="flex-1 px-2 py-1 text-xs bg-input border border-border-base rounded focus:outline-none focus:border-primary transition"
                  style={{ color: 'var(--text-primary)' }}
                />
                <button onClick={() => { setSymbolSearch(null); setSearchQuery(''); }} style={{ color: 'var(--text-secondary)' }}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              {filteredSymbols.map((s) => (
                <button
                  key={s.symbol}
                  onClick={() => { onSymbolChange(pane, s.symbol); setSymbolSearch(null); setSearchQuery(''); }}
                  className="w-full flex items-center justify-between px-2 py-1.5 text-left hover:bg-hover rounded transition"
                >
                  <div>
                    <div className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>{s.symbol}</div>
                    <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>{s.name}</div>
                  </div>
                  <span className="text-[9px] px-1 py-0.5 rounded uppercase" style={{
                    background: s.category === 'stock' ? 'color-mix(in srgb, var(--color-primary) 15%, transparent)' :
                      s.category === 'crypto' ? 'color-mix(in srgb, var(--color-warning) 15%, transparent)' :
                      'color-mix(in srgb, var(--color-success) 15%, transparent)',
                    color: s.category === 'stock' ? 'var(--color-primary)' :
                      s.category === 'crypto' ? 'var(--color-warning)' : 'var(--color-success)',
                  }}>{s.category}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 relative min-h-0">
          <CandlestickChart
            candles={candles}
            indicators={state.indicators}
            symbol={state.symbol}
            onDropIndicator={(type) => addIndicator(pane, type)}
            isDropTarget={activePane === pane}
          />
        </div>

        {showIndicatorPanel && activePane === pane && (
          <div className="border-t border-border-base bg-panel p-2 max-h-44 overflow-y-auto flex-shrink-0">
            <div className="text-[10px] uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-secondary)' }}>Active Indicators — {state.symbol}</div>
            {state.indicators.length === 0 && <div className="text-xs" style={{ color: 'var(--text-tertiary)' }}>No indicators. Drag from the Indicators tab.</div>}
            {state.indicators.map((ind) => {
              const m = getIndicatorMeta(ind.type);
              const isNew = newlyAddedId === ind.id;
              return (
                <div
                  key={ind.id}
                  className="flex items-center gap-2 py-1.5 px-2 rounded hover:bg-hover group transition"
                  style={isNew ? {
                    background: 'color-mix(in srgb, var(--color-primary) 18%, transparent)',
                    boxShadow: '0 0 0 1px var(--color-primary)',
                  } : undefined}
                >
                  <span className="w-2 h-2 rounded-full" style={{ background: ind.color }} />
                  <span className="text-xs flex-1" style={{ color: 'var(--text-primary)' }}>{m?.label}</span>
                  {m?.params.map((p) => (
                    <label key={p.key} className="flex items-center gap-1 text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                      {p.label}
                      <input
                        type="number"
                        value={ind.params[p.key] ?? p.default}
                        min={p.min}
                        max={p.max}
                        step={p.step}
                        onChange={(e) => updateParam(pane, ind.id, p.key, +e.target.value)}
                        className="w-12 px-1 py-0.5 bg-input border border-border-base rounded focus:outline-none focus:border-primary transition"
                        style={{ color: 'var(--text-primary)' }}
                      />
                    </label>
                  ))}
                  <button onClick={() => toggleIndicator(pane, ind.id)} className="p-1" style={{ color: 'var(--text-secondary)' }}>
                    {ind.active ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  </button>
                  <button onClick={() => removeIndicator(pane, ind.id)} className="p-1" style={{ color: 'var(--text-secondary)' }}>
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderLayout = () => {
    if (viewMode === 'single') {
      return <div className="flex-1 flex flex-col min-h-0">{renderPane('primary', false, false)}</div>;
    }
    if (viewMode === 'split') {
      return (
        <div className="flex-1 flex flex-row min-h-0">
          {renderPane('primary', true, false)}
          {renderPane('secondary', false, false)}
        </div>
      );
    }
    if (viewMode === 'split_horizontal') {
      return (
        <div className="flex-1 flex flex-col min-h-0">
          {renderPane('primary', false, true)}
          {renderPane('secondary', false, false)}
        </div>
      );
    }
    // quadrant
    return (
      <div className="flex-1 grid grid-cols-2 grid-rows-2 min-h-0">
        {renderPane('primary', true, true)}
        {renderPane('secondary', false, true)}
        {renderPane('tertiary', true, false)}
        {renderPane('quaternary', false, false)}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-app">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-border-base bg-panel flex-shrink-0">
        <button
          onClick={onToggleLeft}
          className="flex items-center justify-center p-1 rounded transition hover:bg-hover"
          style={{ color: leftCollapsed ? 'var(--color-primary)' : 'var(--text-secondary)' }}
          title={leftCollapsed ? 'Expand left sidebar' : 'Collapse left sidebar'}
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-0.5 rounded p-0.5" style={{ background: 'var(--color-input)' }}>
          {LAYOUT_OPTIONS.map(({ mode, label, icon: Icon }) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs rounded transition"
              style={viewMode === mode ? { background: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-text)' } : { color: 'var(--text-secondary)' }}
              title={label}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>
        <div className="text-[10px] ml-2 hidden lg:block" style={{ color: 'var(--text-secondary)' }}>
          Drop indicators from the left Indicators tab onto any chart.
        </div>

        <div className="ml-auto">
          <button
            onClick={onToggleRight}
            className="flex items-center justify-center p-1 rounded transition hover:bg-hover"
            style={{ color: rightCollapsed ? 'var(--color-primary)' : 'var(--text-secondary)' }}
            title={rightCollapsed ? 'Expand right sidebar' : 'Collapse right sidebar'}
          >
            <PanelRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {renderLayout()}
    </div>
  );
}
