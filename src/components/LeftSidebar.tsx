import { useMemo, useState } from 'react';
import { Star, Search, Plus, Trash2, Activity, Filter, PanelLeftClose } from 'lucide-react';
import type { Category, ScreenerResult, WatchlistItem } from '../lib/types';
import { getUniverse, getLatestPrice } from '../lib/marketData';
import { runScreener } from '../lib/screener';
import { INDICATOR_LIBRARY } from '../lib/indicators';

interface Props {
  watchlist: WatchlistItem[];
  onAddToWatchlist: (item: { symbol: string; name: string; category: Category; exchange?: string }) => void;
  onRemoveFromWatchlist: (id: string) => void;
  onSelectSymbol: (symbol: string) => void;
  activeSymbol: string;
  onCollapse?: () => void;
}

type Tab = 'watchlist' | 'screener' | 'indicators';

const inputCls = 'w-full bg-input border border-border-base rounded-md px-2 py-1 text-xs focus:outline-none focus:border-primary transition';
const labelCls = 'text-[10px] flex flex-col gap-1';
const mutedCls = 'text-[10px] uppercase tracking-wider';

export default function LeftSidebar({ watchlist, onAddToWatchlist, onRemoveFromWatchlist, onSelectSymbol, activeSymbol, onCollapse }: Props) {
  const [tab, setTab] = useState<Tab>('watchlist');
  const [search, setSearch] = useState('');
  const [screenerCat, setScreenerCat] = useState<Category | 'all'>('all');
  const [screenerResults, setScreenerResults] = useState<ScreenerResult[]>([]);
  const [screenerRunning, setScreenerRunning] = useState(false);
  const [filters, setFilters] = useState({ minVolume: 100000, priceChangePct: 2, rsiMin: 0, rsiMax: 100, signal: '' });

  const universe = useMemo(() => getUniverse(), []);
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return universe.filter((s) => s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q));
  }, [universe, search]);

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
                const q = getLatestPrice(s.symbol);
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
                const q = getLatestPrice(item.symbol);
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
          <div className="px-3 py-2 border-b border-border-base">
            <div className={mutedCls} style={{ color: 'var(--text-secondary)' }}>Drag onto chart</div>
          </div>
          <div className="flex-1 overflow-y-auto px-2 py-2 space-y-1">
            {INDICATOR_LIBRARY.map((ind) => (
              <div
                key={ind.type}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('indicator-type', ind.type)}
                className="px-2.5 py-2 rounded border bg-elevated cursor-grab active:cursor-grabbing transition group"
                style={{ borderColor: 'var(--color-border)' }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--btn-secondary-border)'; e.currentTarget.style.background = 'var(--color-hover)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--color-border)'; e.currentTarget.style.background = 'var(--color-elevated)'; }}
              >
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full" style={{ background: ind.color }} />
                  <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>{ind.label}</span>
                </div>
                <div className="text-[10px] mt-1 leading-snug" style={{ color: 'var(--text-secondary)' }}>{ind.description}</div>
                <div className="text-[9px] uppercase tracking-wider mt-1" style={{ color: 'var(--text-tertiary)' }}>{ind.pane === 'main' ? 'Overlay' : 'Sub-pane'}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
