import { useMemo, useState } from 'react';
import { Star, Search, Plus, Trash2, Activity, Filter, PanelLeftClose, GripVertical, SlidersHorizontal, Save, Bookmark } from 'lucide-react';
import type { Category, ScreenerConfig, ScreenerResult, WatchlistItem } from '../lib/types';
import { getUniverse, getDisplayPrice } from '../lib/marketData';
import { runScreener } from '../lib/screener';
import { INDICATOR_LIBRARY, getIndicatorMeta, type IndicatorType, type IndicatorInstance } from '../lib/indicators';

interface ScreenerFilters {
  minVolume: number;
  priceChangePct: number;
  rsiMin: number;
  rsiMax: number;
  signal: string;
}

interface Props {
  watchlist: WatchlistItem[];
  onAddToWatchlist: (item: { symbol: string; name: string; category: Category; exchange?: string }) => void;
  onRemoveFromWatchlist: (id: string) => void;
  onSelectSymbol: (symbol: string) => void;
  activeSymbol: string;
  savedScreeners: ScreenerConfig[];
  onSaveScreener: (config: { name: string; category: string; filters: Record<string, unknown> }) => void;
  onRemoveScreener: (id: string) => void;
  quoteTick?: number;
  onCollapse?: () => void;
}

type Tab = 'watchlist' | 'screener' | 'indicators';

const inputCls = 'w-full bg-input border border-border-base rounded-md px-2 py-1 text-xs focus:outline-none focus:border-primary transition';
const labelCls = 'text-[10px] flex flex-col gap-1';
const mutedCls = 'text-[10px] uppercase tracking-wider';

export default function LeftSidebar({ watchlist, onAddToWatchlist, onRemoveFromWatchlist, onSelectSymbol, activeSymbol, savedScreeners, onSaveScreener, onRemoveScreener, onCollapse }: Props) {
  const [tab, setTab] = useState<Tab>('watchlist');
  const [search, setSearch] = useState('');
  const [screenerCat, setScreenerCat] = useState<Category | 'all'>('all');
  const [screenerResults, setScreenerResults] = useState<ScreenerResult[]>([]);
  const [screenerRunning, setScreenerRunning] = useState(false);
  const [filters, setFilters] = useState<ScreenerFilters>({ minVolume: 100000, priceChangePct: 2, rsiMin: 0, rsiMax: 100, signal: '' });
  const [screenerName, setScreenerName] = useState('');

  // Indicator pre-config state
  const [selectedIndicator, setSelectedIndicator] = useState<IndicatorType | null>(null);
  const [pendingParams, setPendingParams] = useState<Record<string, number | string>>({});
  const [pendingColor, setPendingColor] = useState<string>('#3b82f6');

  const universe = useMemo(() => getUniverse(), []);
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return universe.filter((s) => s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q));
  }, [universe, search]);

  const applySavedScreener = (config: ScreenerConfig) => {
    const f = config.filters as Partial<ScreenerFilters>;
    setScreenerCat((config.category as Category | 'all') ?? 'all');
    setFilters({
      minVolume: f.minVolume ?? 100000,
      priceChangePct: f.priceChangePct ?? 2,
      rsiMin: f.rsiMin ?? 0,
      rsiMax: f.rsiMax ?? 100,
      signal: f.signal ?? '',
    });
  };

  const runScan = () => {
    setScreenerRunning(true);
    setTimeout(() => {
      const res = runScreener(screenerCat, {
        minVolume: filters.minVolume,
        priceChangePct: filters.priceChangePct,
        rsiMin: filters.rsiMin,
        rsiMax: filters.rsiMax,
        signal: filters.signal || undefined,
      });
      setScreenerResults(res);
      setScreenerRunning(false);
    }, 400);
  };

  const selectIndicator = (type: IndicatorType) => {
    const meta = getIndicatorMeta(type);
    if (!meta) return;
    setSelectedIndicator(type);
    setPendingParams(Object.fromEntries(meta.params.map((p) => [p.key, p.default])));
    setPendingColor(meta.color);
  };

  const handleDragStart = (e: React.DragEvent) => {
    if (!selectedIndicator) return;
    const meta = getIndicatorMeta(selectedIndicator);
    if (!meta) return;
    const instance: Omit<IndicatorInstance, 'id'> = {
      type: selectedIndicator,
      params: pendingParams,
      color: pendingColor,
      active: true,
    };
    e.dataTransfer.setData('indicator-type', selectedIndicator);
    e.dataTransfer.setData('indicator-params', JSON.stringify(instance));
    e.dataTransfer.effectAllowed = 'copy';
  };

  const tabBtn = (t: Tab) =>
    `flex-1 px-3 py-2.5 text-xs font-medium transition-colors ${tab === t ? 'border-b-2' : 'hover:bg-hover'}`;

  return (
    <div className="flex flex-col h-full bg-panel border-r border-border-base">
      <div className="flex border-b border-border-base">
        {([['watchlist', 'Watchlist'], ['screener', 'Screener'], ['indicators', 'Indicators']] as [Tab, string][]).map(([t, label]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={tabBtn(t)}
            style={tab === t ? { color: 'var(--color-primary)', borderColor: 'var(--color-primary)', background: 'var(--btn-secondary-bg)' } : { color: 'var(--text-secondary)' }}
          >
            {label}
          </button>
        ))}
        {onCollapse && (
          <button
            onClick={onCollapse}
            className="px-2 transition hover:bg-hover"
            style={{ color: 'var(--text-secondary)' }}
            title="Collapse left sidebar"
          >
            <PanelLeftClose className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {tab === 'watchlist' && (
        <div className="flex flex-col flex-1 overflow-hidden">
          <div className="p-3 border-b border-border-base">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5" style={{ color: 'var(--text-tertiary)' }} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search symbols..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-input border border-border-base rounded-md focus:outline-none focus:border-primary transition"
                style={{ color: 'var(--text-primary)' }}
              />
            </div>
          </div>

          {search && (
            <div className="flex-1 overflow-y-auto px-2 py-2">
              <div className={mutedCls + ' px-1 mb-1'} style={{ color: 'var(--text-secondary)' }}>Search Results</div>
              {filtered.slice(0, 20).map((s) => {
                const q = getDisplayPrice(s.symbol);
                return (
                  <div key={s.symbol} onClick={() => onSelectSymbol(s.symbol)} className="flex items-center justify-between px-2 py-1.5 rounded hover:bg-hover cursor-pointer group">
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate" style={{ color: 'var(--text-primary)' }}>{s.symbol}</div>
                      <div className="text-[10px] truncate" style={{ color: 'var(--text-secondary)' }}>{s.name}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-right">
                        <div className="text-xs font-mono" style={{ color: 'var(--text-primary)' }}>{q.price.toLocaleString(undefined, { maximumFractionDigits: 4 })}</div>
                        <div className="text-[10px] font-mono" style={{ color: q.changePercent >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
                          {q.changePercent >= 0 ? '+' : ''}{q.changePercent.toFixed(2)}%
                        </div>
                      </div>
                      <button onClick={(e) => { e.stopPropagation(); onAddToWatchlist(s); }} className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-hover transition" style={{ color: 'var(--text-tertiary)' }}>
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {!search && (
            <div className="flex-1 overflow-y-auto px-2 py-2">
              <div className={mutedCls + ' px-1 mb-1 flex items-center gap-1.5'} style={{ color: 'var(--text-secondary)' }}>
                <Star className="w-3 h-3" style={{ color: 'var(--color-warning)' }} /> Favorites ({watchlist.length})
              </div>
              {watchlist.map((item) => {
                const q = getDisplayPrice(item.symbol);
                return (
                  <div
                    key={item.id}
                    onClick={() => onSelectSymbol(item.symbol)}
                    className="flex items-center justify-between px-2 py-2 rounded cursor-pointer group transition border"
                    style={activeSymbol === item.symbol
                      ? { background: 'var(--btn-secondary-bg)', borderColor: 'var(--btn-secondary-border)' }
                      : { borderColor: 'transparent' }}
                    onMouseEnter={(e) => { if (activeSymbol !== item.symbol) e.currentTarget.style.background = 'var(--color-hover)'; }}
                    onMouseLeave={(e) => { if (activeSymbol !== item.symbol) e.currentTarget.style.background = 'transparent'; }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>{item.symbol}</span>
                        <span className="text-[9px] px-1 py-0.5 rounded uppercase" style={{
                          background: item.category === 'stock' ? 'color-mix(in srgb, var(--color-primary) 15%, transparent)' :
                            item.category === 'crypto' ? 'color-mix(in srgb, var(--color-warning) 15%, transparent)' :
                            'color-mix(in srgb, var(--color-success) 15%, transparent)',
                          color: item.category === 'stock' ? 'var(--color-primary)' :
                            item.category === 'crypto' ? 'var(--color-warning)' : 'var(--color-success)',
                        }}>{item.category}</span>
                      </div>
                      <div className="text-[10px] truncate" style={{ color: 'var(--text-secondary)' }}>{item.name}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-right">
                        <div className="text-xs font-mono" style={{ color: 'var(--text-primary)' }}>{q.price.toLocaleString(undefined, { maximumFractionDigits: 4 })}</div>
                        <div className="text-[10px] font-mono" style={{ color: q.changePercent >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
                          {q.changePercent >= 0 ? '+' : ''}{q.changePercent.toFixed(2)}%
                        </div>
                      </div>
                      <button onClick={(e) => { e.stopPropagation(); onRemoveFromWatchlist(item.id); }} className="opacity-0 group-hover:opacity-100 p-1 rounded transition" style={{ color: 'var(--text-tertiary)' }}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
              {watchlist.length === 0 && (
                <div className="text-center text-xs py-8" style={{ color: 'var(--text-secondary)' }}>No favorites yet. Search and add symbols.</div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'screener' && (
        <div className="flex flex-col flex-1 overflow-hidden">
          <div className="p-3 border-b border-border-base space-y-2.5">
            <div className="flex gap-1">
              {(['all', 'stock', 'crypto', 'forex'] as const).map((c) => (
                <button
                  key={c}
                  onClick={() => setScreenerCat(c)}
                  className="px-2 py-1 text-[10px] uppercase rounded transition border"
                  style={screenerCat === c
                    ? { background: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-text)', borderColor: 'var(--btn-secondary-border)' }
                    : { background: 'var(--color-input)', color: 'var(--text-secondary)', borderColor: 'var(--color-border)' }}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {([
                ['Min Volume', 'minVolume', filters.minVolume],
                ['Min Change %', 'priceChangePct', filters.priceChangePct],
                ['RSI Min', 'rsiMin', filters.rsiMin],
                ['RSI Max', 'rsiMax', filters.rsiMax],
              ] as [string, keyof typeof filters, number][]).map(([label, key, val]) => (
                <label key={key} className={labelCls} style={{ color: 'var(--text-secondary)' }}>
                  {label}
                  <input type="number" value={val} onChange={(e) => setFilters({ ...filters, [key]: +e.target.value })} className={inputCls} style={{ color: 'var(--text-primary)' }} />
                </label>
              ))}
            </div>
            <select value={filters.signal} onChange={(e) => setFilters({ ...filters, signal: e.target.value })} className={inputCls} style={{ color: 'var(--text-primary)' }}>
              <option value="">Any Signal</option>
              <option value="breakout">Breakout</option>
              <option value="momentum">Momentum</option>
              <option value="oversold">Oversold</option>
              <option value="overbought">Overbought</option>
              <option value="unusual_volume">Unusual Volume</option>
            </select>
            <button onClick={runScan} disabled={screenerRunning} className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white rounded transition disabled:opacity-50" style={{ background: 'var(--color-primary)' }}>
              {screenerRunning ? <Activity className="w-3.5 h-3.5 animate-pulse" /> : <Filter className="w-3.5 h-3.5" />}
              {screenerRunning ? 'Scanning...' : 'Run Scan'}
            </button>

            <div className="flex gap-1.5">
              <input
                value={screenerName}
                onChange={(e) => setScreenerName(e.target.value)}
                placeholder="Screener name..."
                className="flex-1 min-w-0 bg-input border border-border-base rounded px-2 py-1 text-xs focus:outline-none focus:border-primary transition"
                style={{ color: 'var(--text-primary)' }}
              />
              <button
                onClick={() => {
                  if (!screenerName.trim()) return;
                  onSaveScreener({ name: screenerName.trim(), category: screenerCat, filters: { ...filters } });
                  setScreenerName('');
                }}
                disabled={!screenerName.trim()}
                className="flex items-center gap-1 px-2 py-1 text-[10px] font-medium rounded transition disabled:opacity-40"
                style={{ background: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-text)' }}
                title="Save current filters"
              >
                <Save className="w-3 h-3" /> Save
              </button>
            </div>

            {savedScreeners.length > 0 && (
              <div className="space-y-1">
                <div className={mutedCls + ' flex items-center gap-1'} style={{ color: 'var(--text-secondary)' }}>
                  <Bookmark className="w-3 h-3" /> Saved Screeners
                </div>
                {savedScreeners.map((sc) => (
                  <div key={sc.id} className="flex items-center gap-1 group">
                    <button
                      onClick={() => applySavedScreener(sc)}
                      className="flex-1 min-w-0 text-left px-2 py-1 text-[11px] rounded transition hover:bg-hover truncate"
                      style={{ color: 'var(--text-primary)' }}
                      title="Load these filters"
                    >
                      {sc.name}
                    </button>
                    <button
                      onClick={() => onRemoveScreener(sc.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 transition"
                      style={{ color: 'var(--text-secondary)' }}
                      title="Delete screener"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto px-2 py-2">
            {screenerResults.length > 0 ? (
              <>
                <div className={mutedCls + ' px-1 mb-1'} style={{ color: 'var(--text-secondary)' }}>{screenerResults.length} matches</div>
                {screenerResults.map((r) => (
                  <div key={r.symbol} onClick={() => onSelectSymbol(r.symbol)} className="px-2 py-2 rounded hover:bg-hover cursor-pointer border border-transparent transition">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>{r.symbol}</span>
                        <span className="text-[10px] ml-1.5" style={{ color: 'var(--text-secondary)' }}>{r.name}</span>
                      </div>
                      <span className="text-[9px] px-1.5 py-0.5 rounded font-medium" style={{
                        background: r.signal === 'breakout' ? 'color-mix(in srgb, var(--color-success) 12%, transparent)' :
                          r.signal === 'oversold' ? 'color-mix(in srgb, var(--color-warning) 12%, transparent)' :
                          r.signal === 'overbought' ? 'color-mix(in srgb, var(--color-danger) 12%, transparent)' :
                          r.signal === 'unusual_volume' ? 'color-mix(in srgb, var(--color-accent) 12%, transparent)' :
                          'color-mix(in srgb, var(--color-primary) 12%, transparent)',
                        color: r.signal === 'breakout' ? 'var(--color-success)' :
                          r.signal === 'oversold' ? 'var(--color-warning)' :
                          r.signal === 'overbought' ? 'var(--color-danger)' :
                          r.signal === 'unusual_volume' ? 'var(--color-accent)' : 'var(--color-primary)',
                      }}>{r.signalLabel}</span>
                    </div>
                    <div className="flex items-center justify-between mt-1 text-[10px] font-mono" style={{ color: 'var(--text-secondary)' }}>
                      <span>${r.price.toFixed(2)}</span>
                      <span style={{ color: r.changePercent >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
                        {r.changePercent >= 0 ? '+' : ''}{r.changePercent.toFixed(2)}%
                      </span>
                      <span>RSI {r.rsi.toFixed(0)}</span>
                    </div>
                  </div>
                ))}
              </>
            ) : (
              <div className="text-center text-xs py-8" style={{ color: 'var(--text-secondary)' }}>Run a scan to find setups.</div>
            )}
          </div>
        </div>
      )}

      {tab === 'indicators' && (
        <div className="flex flex-col flex-1 overflow-hidden">
          {/* Upper pane: indicator list */}
          <div className="flex flex-col overflow-hidden" style={{ flex: selectedIndicator ? '1 1 40%' : '1 1 100%' }}>
            <div className="px-3 py-2 border-b border-border-base">
              <div className={mutedCls} style={{ color: 'var(--text-secondary)' }}>Select & drag onto chart</div>
            </div>
            <div className="flex-1 overflow-y-auto px-2 py-2 space-y-1">
              {INDICATOR_LIBRARY.map((ind) => {
                const isSel = selectedIndicator === ind.type;
                return (
                  <div
                    key={ind.type}
                    draggable
                    onDragStart={handleDragStart}
                    onClick={() => selectIndicator(ind.type)}
                    className="px-2.5 py-2 rounded border cursor-grab active:cursor-grabbing transition group"
                    style={{
                      borderColor: isSel ? 'var(--color-primary)' : 'var(--color-border)',
                      background: isSel ? 'var(--btn-secondary-bg)' : 'var(--color-elevated)',
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <GripVertical className="w-3 h-3 opacity-40" style={{ color: 'var(--text-tertiary)' }} />
                      <span className="w-2 h-2 rounded-full" style={{ background: ind.color }} />
                      <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>{ind.label}</span>
                    </div>
                    <div className="text-[10px] mt-1 leading-snug" style={{ color: 'var(--text-secondary)' }}>{ind.description}</div>
                    <div className="text-[9px] uppercase tracking-wider mt-1" style={{ color: 'var(--text-tertiary)' }}>{ind.pane === 'main' ? 'Overlay' : 'Sub-pane'}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Lower pane: configuration */}
          {selectedIndicator && (() => {
            const meta = getIndicatorMeta(selectedIndicator);
            if (!meta) return null;
            return (
              <div className="flex flex-col overflow-hidden border-t" style={{ flex: '1 1 60%', borderColor: 'var(--color-border)' }}>
                <div className="flex items-center gap-2 px-3 py-2 border-b border-border-base">
                  <SlidersHorizontal className="w-3.5 h-3.5" style={{ color: 'var(--color-primary)' }} />
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>{meta.label}</span>
                  <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded" style={{
                    background: 'color-mix(in srgb, ' + meta.color + ' 15%, transparent)',
                    color: meta.color,
                  }}>{meta.shortLabel}</span>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  {meta.params.map((p) => {
                    const val = pendingParams[p.key] ?? p.default;
                    return (
                      <label key={p.key} className={labelCls} style={{ color: 'var(--text-secondary)' }}>
                        {p.label}
                        {p.type === 'select' ? (
                          <select
                            value={String(val)}
                            onChange={(e) => setPendingParams({ ...pendingParams, [p.key]: e.target.value })}
                            className={inputCls}
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {p.options.map((opt) => (
                              <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                          </select>
                        ) : (
                          <div className="flex items-center gap-2">
                            <input
                              type="range"
                              min={p.min}
                              max={p.max}
                              step={p.step}
                              value={Number(val)}
                              onChange={(e) => setPendingParams({ ...pendingParams, [p.key]: +e.target.value })}
                              className="flex-1 accent-blue-500"
                            />
                            <input
                              type="number"
                              min={p.min}
                              max={p.max}
                              step={p.step}
                              value={Number(val)}
                              onChange={(e) => setPendingParams({ ...pendingParams, [p.key]: +e.target.value })}
                              className="w-16 px-1.5 py-0.5 text-xs bg-input border border-border-base rounded focus:outline-none focus:border-primary transition"
                              style={{ color: 'var(--text-primary)' }}
                            />
                          </div>
                        )}
                      </label>
                    );
                  })}

                  {/* Color picker */}
                  <label className={labelCls} style={{ color: 'var(--text-secondary)' }}>
                    Color
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={pendingColor}
                        onChange={(e) => setPendingColor(e.target.value)}
                        className="w-8 h-7 rounded border border-border-base cursor-pointer bg-transparent"
                      />
                      <span className="text-xs font-mono" style={{ color: 'var(--text-primary)' }}>{pendingColor}</span>
                    </div>
                  </label>
                </div>

                {/* Drag hint footer */}
                <div className="px-3 py-2 border-t border-border-base">
                  <div
                    draggable
                    onDragStart={handleDragStart}
                    className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded cursor-grab active:cursor-grabbing transition"
                    style={{
                      background: 'var(--color-primary)',
                      color: '#fff',
                    }}
                  >
                    <GripVertical className="w-3.5 h-3.5" />
                    Drag to chart
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
