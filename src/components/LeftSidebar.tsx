import { useMemo, useState } from 'react';
import { Star, Search, Plus, Trash2, Activity, Filter, X } from 'lucide-react';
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
}

type Tab = 'watchlist' | 'screener' | 'indicators';

const SIGNAL_COLORS: Record<string, string> = {
  breakout: 'text-emerald-400 bg-emerald-500/10',
  momentum: 'text-blue-400 bg-blue-500/10',
  oversold: 'text-amber-400 bg-amber-500/10',
  overbought: 'text-rose-400 bg-rose-500/10',
  unusual_volume: 'text-purple-400 bg-purple-500/10',
};

export default function LeftSidebar({ watchlist, onAddToWatchlist, onRemoveFromWatchlist, onSelectSymbol, activeSymbol }: Props) {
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

  return (
    <div className="flex flex-col h-full bg-[#0d1320] border-r border-slate-800/60">
      {/* Tabs */}
      <div className="flex border-b border-slate-800/60">
        {([['watchlist', 'Watchlist'], ['screener', 'Screener'], ['indicators', 'Indicators']] as [Tab, string][]).map(([t, label]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 px-3 py-2.5 text-xs font-medium transition-colors ${
              tab === t ? 'text-blue-400 border-b-2 border-blue-400 bg-slate-800/30' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/20'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'watchlist' && (
        <div className="flex flex-col flex-1 overflow-hidden">
          <div className="p-3 border-b border-slate-800/60">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search symbols..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-900/60 border border-slate-700/60 rounded-md focus:outline-none focus:border-blue-500/60 text-slate-200 placeholder-slate-500"
              />
            </div>
          </div>

          {search && (
            <div className="flex-1 overflow-y-auto px-2 py-2">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 px-1 mb-1">Search Results</div>
              {filtered.slice(0, 20).map((s) => {
                const q = getLatestPrice(s.symbol);
                return (
                  <div
                    key={s.symbol}
                    onClick={() => onSelectSymbol(s.symbol)}
                    className="flex items-center justify-between px-2 py-1.5 rounded hover:bg-slate-800/40 cursor-pointer group"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-200 truncate">{s.symbol}</div>
                      <div className="text-[10px] text-slate-500 truncate">{s.name}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-right">
                        <div className="text-xs font-mono text-slate-300">{q.price.toLocaleString(undefined, { maximumFractionDigits: 4 })}</div>
                        <div className={`text-[10px] font-mono ${q.changePercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {q.changePercent >= 0 ? '+' : ''}{q.changePercent.toFixed(2)}%
                        </div>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); onAddToWatchlist(s); }}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-slate-700/60 text-slate-400 hover:text-amber-400 transition"
                      >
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
              <div className="text-[10px] uppercase tracking-wider text-slate-500 px-1 mb-1 flex items-center gap-1.5">
                <Star className="w-3 h-3 text-amber-400" /> Favorites ({watchlist.length})
              </div>
              {watchlist.map((item) => {
                const q = getLatestPrice(item.symbol);
                return (
                  <div
                    key={item.id}
                    onClick={() => onSelectSymbol(item.symbol)}
                    className={`flex items-center justify-between px-2 py-2 rounded cursor-pointer group transition ${
                      activeSymbol === item.symbol ? 'bg-blue-500/10 border border-blue-500/30' : 'hover:bg-slate-800/40 border border-transparent'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-slate-100">{item.symbol}</span>
                        <span className={`text-[9px] px-1 py-0.5 rounded uppercase ${
                          item.category === 'stock' ? 'bg-blue-500/15 text-blue-300' :
                          item.category === 'crypto' ? 'bg-amber-500/15 text-amber-300' :
                          'bg-emerald-500/15 text-emerald-300'
                        }`}>{item.category}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">{item.name}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-right">
                        <div className="text-xs font-mono text-slate-200">{q.price.toLocaleString(undefined, { maximumFractionDigits: 4 })}</div>
                        <div className={`text-[10px] font-mono ${q.changePercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {q.changePercent >= 0 ? '+' : ''}{q.changePercent.toFixed(2)}%
                        </div>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); onRemoveFromWatchlist(item.id); }}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-rose-500/20 text-slate-500 hover:text-rose-400 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
              {watchlist.length === 0 && (
                <div className="text-center text-xs text-slate-500 py-8">No favorites yet. Search and add symbols.</div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'screener' && (
        <div className="flex flex-col flex-1 overflow-hidden">
          <div className="p-3 border-b border-slate-800/60 space-y-2.5">
            <div className="flex gap-1">
              {(['all', 'stock', 'crypto', 'forex'] as const).map((c) => (
                <button
                  key={c}
                  onClick={() => setScreenerCat(c)}
                  className={`px-2 py-1 text-[10px] uppercase rounded transition ${
                    screenerCat === c ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40' : 'bg-slate-800/40 text-slate-400 border border-slate-700/40'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] text-slate-400 flex flex-col gap-1">
                Min Volume
                <input type="number" value={filters.minVolume} onChange={(e) => setFilters({ ...filters, minVolume: +e.target.value })}
                  className="bg-slate-900/60 border border-slate-700/60 rounded px-1.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-blue-500/60" />
              </label>
              <label className="text-[10px] text-slate-400 flex flex-col gap-1">
                Min Change %
                <input type="number" value={filters.priceChangePct} onChange={(e) => setFilters({ ...filters, priceChangePct: +e.target.value })}
                  className="bg-slate-900/60 border border-slate-700/60 rounded px-1.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-blue-500/60" />
              </label>
              <label className="text-[10px] text-slate-400 flex flex-col gap-1">
                RSI Min
                <input type="number" value={filters.rsiMin} onChange={(e) => setFilters({ ...filters, rsiMin: +e.target.value })}
                  className="bg-slate-900/60 border border-slate-700/60 rounded px-1.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-blue-500/60" />
              </label>
              <label className="text-[10px] text-slate-400 flex flex-col gap-1">
                RSI Max
                <input type="number" value={filters.rsiMax} onChange={(e) => setFilters({ ...filters, rsiMax: +e.target.value })}
                  className="bg-slate-900/60 border border-slate-700/60 rounded px-1.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-blue-500/60" />
              </label>
            </div>
            <select
              value={filters.signal}
              onChange={(e) => setFilters({ ...filters, signal: e.target.value })}
              className="w-full bg-slate-900/60 border border-slate-700/60 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-blue-500/60"
            >
              <option value="">Any Signal</option>
              <option value="breakout">Breakout</option>
              <option value="momentum">Momentum</option>
              <option value="oversold">Oversold</option>
              <option value="overbought">Overbought</option>
              <option value="unusual_volume">Unusual Volume</option>
            </select>
            <button
              onClick={runScan}
              disabled={screenerRunning}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded transition disabled:opacity-50"
            >
              {screenerRunning ? <Activity className="w-3.5 h-3.5 animate-pulse" /> : <Filter className="w-3.5 h-3.5" />}
              {screenerRunning ? 'Scanning...' : 'Run Scan'}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-2 py-2">
            {screenerResults.length > 0 ? (
              <>
                <div className="text-[10px] uppercase tracking-wider text-slate-500 px-1 mb-1">{screenerResults.length} matches</div>
                {screenerResults.map((r) => (
                  <div
                    key={r.symbol}
                    onClick={() => onSelectSymbol(r.symbol)}
                    className="px-2 py-2 rounded hover:bg-slate-800/40 cursor-pointer border border-transparent hover:border-slate-700/40"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-semibold text-slate-100">{r.symbol}</span>
                        <span className="text-[10px] text-slate-500 ml-1.5">{r.name}</span>
                      </div>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium ${SIGNAL_COLORS[r.signal]}`}>{r.signalLabel}</span>
                    </div>
                    <div className="flex items-center justify-between mt-1 text-[10px] font-mono text-slate-400">
                      <span>${r.price.toFixed(2)}</span>
                      <span className={r.changePercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                        {r.changePercent >= 0 ? '+' : ''}{r.changePercent.toFixed(2)}%
                      </span>
                      <span>RSI {r.rsi.toFixed(0)}</span>
                    </div>
                  </div>
                ))}
              </>
            ) : (
              <div className="text-center text-xs text-slate-500 py-8">Run a scan to find setups.</div>
            )}
          </div>
        </div>
      )}

      {tab === 'indicators' && (
        <div className="flex flex-col flex-1 overflow-hidden">
          <div className="px-3 py-2 border-b border-slate-800/60">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">Drag onto chart</div>
          </div>
          <div className="flex-1 overflow-y-auto px-2 py-2 space-y-1">
            {INDICATOR_LIBRARY.map((ind) => (
              <div
                key={ind.type}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('indicator-type', ind.type)}
                className="px-2.5 py-2 rounded border border-slate-700/40 bg-slate-800/30 hover:border-blue-500/40 hover:bg-slate-800/50 cursor-grab active:cursor-grabbing transition group"
              >
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full" style={{ background: ind.color }} />
                  <span className="text-xs font-medium text-slate-200">{ind.label}</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-1 leading-snug">{ind.description}</div>
                <div className="text-[9px] uppercase tracking-wider text-slate-600 mt-1">{ind.pane === 'main' ? 'Overlay' : 'Sub-pane'}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
