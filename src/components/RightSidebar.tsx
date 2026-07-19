import { useMemo, useState } from 'react';
import { Bell, Newspaper, Layers, Plus, Trash2, Sparkles, X, TrendingUp, TrendingDown, Minus, ExternalLink, Activity } from 'lucide-react';
import type { Alert, NewsArticle, WatchlistItem } from '../lib/types';
import { generateNews, analyzeSentiment, filterNewsForWatchlist } from '../lib/ai';
import { generateOrderFlow, generateFootprint, getBasePrice } from '../lib/marketData';

interface Props {
  watchlist: WatchlistItem[];
  alerts: Alert[];
  onAddAlert: (a: { symbol: string; condition: string; price: number; percent_value?: number; message?: string }) => void;
  onRemoveAlert: (id: string) => void;
  onToggleAlert: (id: string, active: boolean) => void;
  activeSymbol: string;
}

type Tab = 'news' | 'alerts' | 'orderflow';

export default function RightSidebar({ watchlist, alerts, onAddAlert, onRemoveAlert, onToggleAlert, activeSymbol }: Props) {
  const [tab, setTab] = useState<Tab>('news');
  const [newsFilter, setNewsFilter] = useState<'world' | 'watchlist'>('world');
  const [news, setNews] = useState<NewsArticle[]>(() => generateNews(14));
  const [analyzing, setAnalyzing] = useState<string | null>(null);
  const [showAlertForm, setShowAlertForm] = useState(false);
  const [alertForm, setAlertForm] = useState({ symbol: activeSymbol, condition: 'above' as 'above' | 'below' | 'percent_change', price: 0, percent_value: 5, message: '' });
  const [orderFlowView, setOrderFlowView] = useState<'depth' | 'footprint'>('depth');

  const watchlistNews = useMemo(() => filterNewsForWatchlist(news, watchlist.map((w) => w.symbol)), [news, watchlist]);
  const displayedNews = newsFilter === 'world' ? news : watchlistNews;

  const orderFlow = useMemo(() => generateOrderFlow(activeSymbol, 10), [activeSymbol]);
  const footprint = useMemo(() => generateFootprint(activeSymbol, 8), [activeSymbol]);
  const basePrice = getBasePrice(activeSymbol);

  const analyzeArticle = (id: string) => {
    setAnalyzing(id);
    setTimeout(() => {
      const article = news.find((n) => n.id === id);
      if (!article) return;
      const result = analyzeSentiment({ headline: article.headline, summary: article.summary, source: article.source });
      setNews((prev) => prev.map((n) => (n.id === id ? { ...n, sentiment: result.sentiment, score: result.score, analysis: result.analysis } : n)));
      setAnalyzing(null);
    }, 900);
  };

  const submitAlert = () => {
    onAddAlert({
      symbol: alertForm.symbol,
      condition: alertForm.condition,
      price: alertForm.price,
      percent_value: alertForm.condition === 'percent_change' ? alertForm.percent_value : undefined,
      message: alertForm.message || undefined,
    });
    setShowAlertForm(false);
    setAlertForm({ ...alertForm, price: 0, message: '' });
  };

  const maxBid = Math.max(...orderFlow.map((l) => l.bidVolume));
  const maxAsk = Math.max(...orderFlow.map((l) => l.askVolume));

  return (
    <div className="flex flex-col h-full bg-[#0d1320] border-l border-slate-800/60">
      <div className="flex border-b border-slate-800/60">
        {([['news', 'News', Newspaper], ['alerts', 'Alerts', Bell], ['orderflow', 'Order Flow', Layers]] as [Tab, string, typeof Bell][]).map(([t, label, Icon]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-2.5 text-xs font-medium transition-colors ${
              tab === t ? 'text-blue-400 border-b-2 border-blue-400 bg-slate-800/30' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/20'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
            {t === 'alerts' && alerts.length > 0 && (
              <span className="ml-0.5 px-1.5 py-0.5 text-[9px] bg-rose-500/20 text-rose-300 rounded-full">{alerts.length}</span>
            )}
          </button>
        ))}
      </div>

      {tab === 'news' && (
        <div className="flex flex-col flex-1 overflow-hidden">
          <div className="flex border-b border-slate-800/60 p-1 gap-1">
            <button
              onClick={() => setNewsFilter('world')}
              className={`flex-1 px-2 py-1 text-[11px] rounded transition ${newsFilter === 'world' ? 'bg-blue-500/20 text-blue-300' : 'text-slate-400 hover:text-slate-200'}`}
            >
              World Financial
            </button>
            <button
              onClick={() => setNewsFilter('watchlist')}
              className={`flex-1 px-2 py-1 text-[11px] rounded transition ${newsFilter === 'watchlist' ? 'bg-blue-500/20 text-blue-300' : 'text-slate-400 hover:text-slate-200'}`}
            >
              My Watchlist
            </button>
          </div>

          <div className="flex-1 overflow-y-auto">
            {newsFilter === 'watchlist' && watchlistNews.length === 0 && (
              <div className="text-center text-xs text-slate-500 py-8 px-4">
                No news matched your watchlist. Add symbols to your favorites to see related news here.
              </div>
            )}
            {displayedNews.map((article) => (
              <div key={article.id} className="px-3 py-2.5 border-b border-slate-800/40 hover:bg-slate-800/20 transition">
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-slate-200 leading-snug">{article.headline}</div>
                    <div className="text-[10px] text-slate-500 mt-1 leading-snug line-clamp-2">{article.summary}</div>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span className="text-[10px] text-slate-500">{article.source}</span>
                      <span className="text-[10px] text-slate-600">·</span>
                      <span className="text-[10px] text-slate-500">{new Date(article.publishedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      {article.relatedSymbols.length > 0 && (
                        <div className="flex gap-1">
                          {article.relatedSymbols.map((s) => (
                            <span key={s} className="text-[9px] px-1 py-0.5 bg-slate-700/40 text-slate-300 rounded">{s}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {article.sentiment && (
                  <div className="flex items-center gap-1.5 mt-2">
                    <span className={`flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded font-medium ${
                      article.sentiment === 'bullish' ? 'bg-emerald-500/15 text-emerald-300' :
                      article.sentiment === 'bearish' ? 'bg-rose-500/15 text-rose-300' :
                      'bg-slate-500/15 text-slate-300'
                    }`}>
                      {article.sentiment === 'bullish' ? <TrendingUp className="w-3 h-3" /> : article.sentiment === 'bearish' ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                      {article.sentiment} ({article.score?.toFixed(2)})
                    </span>
                  </div>
                )}

                {article.analysis && (
                  <pre className="mt-2 text-[10px] text-slate-400 whitespace-pre-wrap font-mono bg-slate-900/60 border border-slate-800/60 rounded p-2 max-h-48 overflow-y-auto leading-relaxed">
                    {article.analysis}
                  </pre>
                )}

                <div className="flex items-center gap-2 mt-2">
                  <button
                    onClick={() => analyzeArticle(article.id)}
                    disabled={analyzing === article.id}
                    className="flex items-center gap-1 px-2 py-1 text-[10px] bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 rounded transition disabled:opacity-50"
                  >
                    {analyzing === article.id ? <Activity className="w-3 h-3 animate-pulse" /> : <Sparkles className="w-3 h-3" />}
                    {article.analysis ? 'Re-analyze' : 'AI Sentiment'}
                  </button>
                  <a href={article.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 px-2 py-1 text-[10px] text-slate-500 hover:text-slate-300 transition">
                    <ExternalLink className="w-3 h-3" /> Source
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'alerts' && (
        <div className="flex flex-col flex-1 overflow-hidden">
          <div className="p-2 border-b border-slate-800/60">
            <button
              onClick={() => { setAlertForm({ ...alertForm, symbol: activeSymbol, price: basePrice }); setShowAlertForm(true); }}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded transition"
            >
              <Plus className="w-3.5 h-3.5" /> New Alert
            </button>
          </div>

          {showAlertForm && (
            <div className="p-3 border-b border-slate-800/60 bg-slate-900/40 space-y-2 slide-in">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-200">Create Alert</span>
                <button onClick={() => setShowAlertForm(false)} className="text-slate-500 hover:text-slate-300"><X className="w-3.5 h-3.5" /></button>
              </div>
              <select
                value={alertForm.symbol}
                onChange={(e) => setAlertForm({ ...alertForm, symbol: e.target.value })}
                className="w-full bg-slate-900/60 border border-slate-700/60 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-blue-500/60"
              >
                {watchlist.map((w) => <option key={w.id} value={w.symbol}>{w.symbol}</option>)}
                <option value={activeSymbol}>{activeSymbol}</option>
              </select>
              <select
                value={alertForm.condition}
                onChange={(e) => setAlertForm({ ...alertForm, condition: e.target.value as Alert['condition'] })}
                className="w-full bg-slate-900/60 border border-slate-700/60 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-blue-500/60"
              >
                <option value="above">Price Above</option>
                <option value="below">Price Below</option>
                <option value="percent_change">% Change</option>
              </select>
              {alertForm.condition === 'percent_change' ? (
                <input type="number" value={alertForm.percent_value} onChange={(e) => setAlertForm({ ...alertForm, percent_value: +e.target.value })}
                  placeholder="% change" className="w-full bg-slate-900/60 border border-slate-700/60 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-blue-500/60" />
              ) : (
                <input type="number" value={alertForm.price} onChange={(e) => setAlertForm({ ...alertForm, price: +e.target.value })}
                  placeholder="Target price" className="w-full bg-slate-900/60 border border-slate-700/60 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-blue-500/60" />
              )}
              <input type="text" value={alertForm.message} onChange={(e) => setAlertForm({ ...alertForm, message: e.target.value })}
                placeholder="Note (optional)" className="w-full bg-slate-900/60 border border-slate-700/60 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-blue-500/60" />
              <button onClick={submitAlert} className="w-full px-3 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded transition">Save Alert</button>
            </div>
          )}

          <div className="flex-1 overflow-y-auto">
            {alerts.length === 0 && <div className="text-center text-xs text-slate-500 py-8">No alerts configured.</div>}
            {alerts.map((alert) => (
              <div key={alert.id} className={`px-3 py-2 border-b border-slate-800/40 group ${alert.triggered ? 'bg-amber-500/5' : ''}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-200">{alert.symbol}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded ${
                      alert.condition === 'above' ? 'bg-emerald-500/15 text-emerald-300' :
                      alert.condition === 'below' ? 'bg-rose-500/15 text-rose-300' :
                      'bg-amber-500/15 text-amber-300'
                    }`}>
                      {alert.condition === 'above' ? '>' : alert.condition === 'below' ? '<' : '%'} {alert.condition === 'percent_change' ? `${alert.percent_value}%` : alert.price}
                    </span>
                    {alert.triggered && <span className="text-[9px] text-amber-400 uppercase font-medium">Triggered</span>}
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => onToggleAlert(alert.id, !alert.active)} className={`relative w-7 h-3.5 rounded-full transition ${alert.active ? 'bg-blue-500' : 'bg-slate-700'}`}>
                      <span className={`absolute top-0.5 w-2.5 h-2.5 bg-white rounded-full transition ${alert.active ? 'left-3.5' : 'left-0.5'}`} />
                    </button>
                    <button onClick={() => onRemoveAlert(alert.id)} className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-rose-400 transition">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                {alert.message && <div className="text-[10px] text-slate-500 mt-1">{alert.message}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'orderflow' && (
        <div className="flex flex-col flex-1 overflow-hidden">
          <div className="p-2 border-b border-slate-800/60 flex gap-1">
            <button onClick={() => setOrderFlowView('depth')} className={`flex-1 px-2 py-1 text-[11px] rounded transition ${orderFlowView === 'depth' ? 'bg-blue-500/20 text-blue-300' : 'text-slate-400 hover:text-slate-200'}`}>Market Depth</button>
            <button onClick={() => setOrderFlowView('footprint')} className={`flex-1 px-2 py-1 text-[11px] rounded transition ${orderFlowView === 'footprint' ? 'bg-blue-500/20 text-blue-300' : 'text-slate-400 hover:text-slate-200'}`}>Footprint</button>
          </div>

          <div className="px-3 py-1.5 border-b border-slate-800/60 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">{activeSymbol}</span>
            <span className="text-[10px] text-slate-500">Simulated L2</span>
          </div>

          {orderFlowView === 'depth' && (
            <div className="flex-1 overflow-y-auto p-2">
              <div className="grid grid-cols-3 gap-1 text-[10px] uppercase text-slate-500 px-1 mb-1">
                <span>Bid</span>
                <span className="text-center">Price</span>
                <span className="text-right">Ask</span>
              </div>
              {orderFlow.map((l, i) => (
                <div key={i} className="grid grid-cols-3 gap-1 items-center text-xs py-0.5 relative">
                  <div className="relative h-5 flex items-center">
                    <div className="absolute right-0 h-full bg-emerald-500/15 rounded" style={{ width: `${(l.bidVolume / maxBid) * 100}%` }} />
                    <span className="relative font-mono text-emerald-300 px-1">{l.bidVolume.toLocaleString()}</span>
                  </div>
                  <span className="text-center font-mono text-slate-300">{l.price.toFixed(4)}</span>
                  <div className="relative h-5 flex items-center justify-end">
                    <div className="absolute left-0 h-full bg-rose-500/15 rounded" style={{ width: `${(l.askVolume / maxAsk) * 100}%` }} />
                    <span className="relative font-mono text-rose-300 px-1">{l.askVolume.toLocaleString()}</span>
                  </div>
                </div>
              ))}
              <div className="mt-3 pt-2 border-t border-slate-800/60 text-[10px] text-slate-400 space-y-1">
                <div className="flex justify-between"><span>Cumulative Delta:</span><span className={`font-mono ${orderFlow[orderFlow.length - 1]?.cumulativeDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{orderFlow[orderFlow.length - 1]?.cumulativeDelta.toLocaleString()}</span></div>
                <div className="flex justify-between"><span>Total Bid:</span><span className="font-mono text-emerald-400">{orderFlow.reduce((a, l) => a + l.bidVolume, 0).toLocaleString()}</span></div>
                <div className="flex justify-between"><span>Total Ask:</span><span className="font-mono text-rose-400">{orderFlow.reduce((a, l) => a + l.askVolume, 0).toLocaleString()}</span></div>
              </div>
            </div>
          )}

          {orderFlowView === 'footprint' && (
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {footprint.map((c, i) => (
                <div key={i} className="border border-slate-800/60 rounded p-1.5 bg-slate-900/40">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] text-slate-500 font-mono">{new Date(c.time * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${c.delta >= 0 ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}>
                      Δ {c.delta >= 0 ? '+' : ''}{c.delta.toLocaleString()}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {c.levels.map((lv, j) => (
                      <div key={j} className="flex items-center justify-between text-[10px] font-mono px-1 py-0.5 bg-slate-800/40 rounded">
                        <span className="text-rose-300">{lv.sellVolume}</span>
                        <span className="text-slate-500">{lv.price.toFixed(4)}</span>
                        <span className="text-emerald-300">{lv.buyVolume}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between mt-1 text-[10px] text-slate-500">
                    <span>Buy: <span className="text-emerald-400 font-mono">{c.totalBuy.toLocaleString()}</span></span>
                    <span>Sell: <span className="text-rose-400 font-mono">{c.totalSell.toLocaleString()}</span></span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
