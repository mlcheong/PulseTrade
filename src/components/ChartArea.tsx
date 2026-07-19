import { useMemo, useState } from 'react';
import { SplitSquareHorizontal, Square, X, Settings2, Eye, EyeOff } from 'lucide-react';
import type { Category, Indicator, IndicatorType, Timeframe, ViewMode } from '../lib/types';
import { generateCandles, getUniverse } from '../lib/marketData';
import { getIndicatorMeta } from '../lib/indicators';
import CandlestickChart from './CandlestickChart';

interface PaneState {
  symbol: string;
  timeframe: Timeframe;
  indicators: Indicator[];
}

interface Props {
  viewMode: ViewMode;
  setViewMode: (m: ViewMode) => void;
  primary: PaneState;
  secondary: PaneState;
  setPrimary: (s: PaneState) => void;
  setSecondary: (s: PaneState) => void;
  onSymbolChange: (pane: 'primary' | 'secondary', symbol: string) => void;
}

const TIMEFRAMES: Timeframe[] = ['1m', '5m', '15m', '1h', '4h', '1D', '1W'];

export default function ChartArea({ viewMode, setViewMode, primary, secondary, setPrimary, setSecondary, onSymbolChange }: Props) {
  const [activePane, setActivePane] = useState<'primary' | 'secondary'>('primary');
  const [showIndicatorPanel, setShowIndicatorPanel] = useState(false);
  const [symbolSearch, setSymbolSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const universe = useMemo(() => getUniverse(), []);
  const primaryCandles = useMemo(() => generateCandles(primary.symbol, primary.timeframe, 300), [primary.symbol, primary.timeframe]);
  const secondaryCandles = useMemo(() => generateCandles(secondary.symbol, secondary.timeframe, 300), [secondary.symbol, secondary.timeframe]);
  const filteredSymbols = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return universe.filter((s) => s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)).slice(0, 8);
  }, [universe, searchQuery]);

  const addIndicator = (pane: 'primary' | 'secondary', type: IndicatorType) => {
    const meta = getIndicatorMeta(type);
    if (!meta) return;
    const newInd: Indicator = {
      id: `${type}-${Date.now()}`,
      type,
      params: Object.fromEntries(meta.params.map((p) => [p.key, p.default])),
      color: meta.color,
      active: true,
    };
    const target = pane === 'primary' ? primary : secondary;
    const setter = pane === 'primary' ? setPrimary : setSecondary;
    setter({ ...target, indicators: [...target.indicators, newInd] });
  };

  const toggleIndicator = (pane: 'primary' | 'secondary', id: string) => {
    const target = pane === 'primary' ? primary : secondary;
    const setter = pane === 'primary' ? setPrimary : setSecondary;
    setter({ ...target, indicators: target.indicators.map((i) => (i.id === id ? { ...i, active: !i.active } : i)) });
  };

  const removeIndicator = (pane: 'primary' | 'secondary', id: string) => {
    const target = pane === 'primary' ? primary : secondary;
    const setter = pane === 'primary' ? setPrimary : setSecondary;
    setter({ ...target, indicators: target.indicators.filter((i) => i.id !== id) });
  };

  const updateParam = (pane: 'primary' | 'secondary', id: string, key: string, value: number) => {
    const target = pane === 'primary' ? primary : secondary;
    const setter = pane === 'primary' ? setPrimary : setSecondary;
    setter({ ...target, indicators: target.indicators.map((i) => (i.id === id ? { ...i, params: { ...i.params, [key]: value } } : i)) });
  };

  const renderPane = (pane: 'primary' | 'secondary', state: PaneState, candles: typeof primaryCandles) => {
    const meta = getUniverse().find((s) => s.symbol === state.symbol);
    return (
      <div className={`flex flex-col h-full ${viewMode === 'split' ? 'border-r border-slate-800/60 last:border-r-0' : ''}`}>
        {/* Toolbar */}
        <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-800/60 bg-[#0d1320]">
          <button
            onClick={() => { setActivePane(pane); setSymbolSearch(true); }}
            className="flex items-center gap-1.5 px-2 py-1 text-sm font-semibold text-slate-100 hover:bg-slate-800/60 rounded transition"
          >
            {state.symbol}
            <span className="text-[10px] text-slate-500 font-normal">{meta?.name}</span>
          </button>
          <div className="flex items-center gap-0.5 ml-1">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                onClick={() => (pane === 'primary' ? setPrimary({ ...state, timeframe: tf }) : setSecondary({ ...state, timeframe: tf }))}
                className={`px-1.5 py-0.5 text-[10px] font-mono rounded transition ${
                  state.timeframe === tf ? 'bg-blue-500/20 text-blue-300' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800/40'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-1">
            <button
              onClick={() => { setActivePane(pane); setShowIndicatorPanel((v) => !v); }}
              className={`p-1.5 rounded transition ${showIndicatorPanel && activePane === pane ? 'bg-blue-500/20 text-blue-300' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'}`}
              title="Indicators"
            >
              <Settings2 className="w-3.5 h-3.5" />
            </button>
          </div>
          {symbolSearch && activePane === pane && (
            <div className="absolute top-10 left-3 z-50 w-72 bg-[#0d1320] border border-slate-700/60 rounded-lg shadow-2xl p-2 slide-in">
              <div className="flex items-center gap-2 mb-2">
                <input
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search symbol..."
                  className="flex-1 px-2 py-1 text-xs bg-slate-900/60 border border-slate-700/60 rounded focus:outline-none focus:border-blue-500/60 text-slate-200"
                />
                <button onClick={() => setSymbolSearch(false)} className="text-slate-500 hover:text-slate-300">
                  <X className="w-4 h-4" />
                </button>
              </div>
              {filteredSymbols.map((s) => (
                <button
                  key={s.symbol}
                  onClick={() => { onSymbolChange(pane, s.symbol); setSymbolSearch(false); setSearchQuery(''); }}
                  className="w-full flex items-center justify-between px-2 py-1.5 text-left hover:bg-slate-800/60 rounded transition"
                >
                  <div>
                    <div className="text-xs font-medium text-slate-200">{s.symbol}</div>
                    <div className="text-[10px] text-slate-500">{s.name}</div>
                  </div>
                  <span className={`text-[9px] px-1 py-0.5 rounded uppercase ${
                    s.category === 'stock' ? 'bg-blue-500/15 text-blue-300' :
                    s.category === 'crypto' ? 'bg-amber-500/15 text-amber-300' :
                    'bg-emerald-500/15 text-emerald-300'
                  }`}>{s.category}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Chart */}
        <div className="flex-1 relative">
          <CandlestickChart
            candles={candles}
            indicators={state.indicators}
            symbol={state.symbol}
            onDropIndicator={(type) => addIndicator(pane, type)}
            isDropTarget={activePane === pane}
          />
        </div>

        {/* Indicator panel */}
        {showIndicatorPanel && activePane === pane && (
          <div className="border-t border-slate-800/60 bg-[#0d1320] p-2 max-h-44 overflow-y-auto">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1.5">Active Indicators</div>
            {state.indicators.length === 0 && <div className="text-xs text-slate-600">No indicators. Drag from the Indicators tab.</div>}
            {state.indicators.map((ind) => {
              const meta = getIndicatorMeta(ind.type);
              return (
                <div key={ind.id} className="flex items-center gap-2 py-1.5 px-2 rounded hover:bg-slate-800/40 group">
                  <span className="w-2 h-2 rounded-full" style={{ background: ind.color }} />
                  <span className="text-xs text-slate-200 flex-1">{meta?.label}</span>
                  {meta?.params.map((p) => (
                    <label key={p.key} className="flex items-center gap-1 text-[10px] text-slate-400">
                      {p.label}
                      <input
                        type="number"
                        value={ind.params[p.key] ?? p.default}
                        min={p.min}
                        max={p.max}
                        step={p.step}
                        onChange={(e) => updateParam(pane, ind.id, p.key, +e.target.value)}
                        className="w-12 px-1 py-0.5 bg-slate-900/60 border border-slate-700/60 rounded text-slate-200 focus:outline-none focus:border-blue-500/60"
                      />
                    </label>
                  ))}
                  <button onClick={() => toggleIndicator(pane, ind.id)} className="p-1 text-slate-500 hover:text-slate-200">
                    {ind.active ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  </button>
                  <button onClick={() => removeIndicator(pane, ind.id)} className="p-1 text-slate-500 hover:text-rose-400">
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

  return (
    <div className="flex flex-col h-full bg-[#0a0e17]">
      {/* Top toolbar */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-800/60 bg-[#0d1320]">
        <div className="flex items-center gap-0.5 bg-slate-900/60 rounded p-0.5">
          <button
            onClick={() => setViewMode('single')}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs rounded transition ${
              viewMode === 'single' ? 'bg-blue-500/20 text-blue-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Square className="w-3.5 h-3.5" /> Single
          </button>
          <button
            onClick={() => setViewMode('split')}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs rounded transition ${
              viewMode === 'split' ? 'bg-blue-500/20 text-blue-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <SplitSquareHorizontal className="w-3.5 h-3.5" /> Split
          </button>
        </div>
        <div className="text-[10px] text-slate-500 ml-2">Drop indicators from the left Indicators tab onto the chart.</div>
      </div>

      {/* Chart panes */}
      <div className={`flex-1 flex ${viewMode === 'split' ? 'flex-row' : 'flex-col'}`}>
        {renderPane('primary', primary, primaryCandles)}
        {viewMode === 'split' && renderPane('secondary', secondary, secondaryCandles)}
      </div>
    </div>
  );
}
