import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, Newspaper, Layers, Plus, Trash2, RotateCcw, Sparkles, X, TrendingUp, TrendingDown, Minus, ExternalLink, Activity, PanelRightClose } from 'lucide-react';
import type { Alert, NewsArticle, WatchlistItem } from '../lib/types';
import { analyzeSentiment } from '../lib/ai';
import { fetchRealNews, loadSentimentCache, cacheSentiment, fetchAiAnalysis } from '../lib/newsService';
import { generateNews } from '../lib/ai';
import { generateOrderFlow, generateFootprint, getBasePrice } from '../lib/marketData';

interface Props {
  watchlist: WatchlistItem[];
  alerts: Alert[];
  onAddAlert: (a: { symbol: string; condition: string; price: number; percent_value?: number; message?: string }) => void;
  onRemoveAlert: (id: string) => void;
  onToggleAlert: (id: string, active: boolean) => void;
  onResetAlert: (id: string) => void;
  activeSymbol: string;
  quoteTick?: number;
  onCollapse?: () => void;
}

type Tab = 'news' | 'alerts' | 'orderflow';

const inputCls = 'w-full bg-input border border-border-base rounded px-2 py-1 text-xs focus:outline-none focus:border-primary transition';

export default function RightSidebar({ watchlist, alerts, onAddAlert, onRemoveAlert, onToggleAlert, onResetAlert, activeSymbol, onCollapse }: Props) {
  const [tab, setTab] = useState<Tab>('news');
  const [newsFilter, setNewsFilter] = useState<'world' | 'watchlist'>('world');
  const [news, setNews] = useState<NewsArticle[]>(() => generateNews(14));
  const [usingRealNews, setUsingRealNews] = useState(false);
  const [analyzing, setAnalyzing] = useState<string | null>(null);
  const [aiAvailable, setAiAvailable] = useState(true);
  const [showAlertForm, setShowAlertForm] = useState(false);
  const [alertForm, setAlertForm] = useState({ symbol: activeSymbol, condition: 'above' as 'above' | 'below' | 'percent_change', price: 0, percent_value: 5, message: '' });
  const [orderFlowView, setOrderFlowView] = useState<'depth' | 'footprint'>('depth');

  const watchlistNews = useMemo(
    () => news.filter((n) => n.relatedSymbols.some((s) => watchlist.some((w) => w.symbol === s))),
    [news, watchlist],
  );
  const displayedNews = newsFilter === 'world' ? news : watchlistNews;

  const orderFlow = useMemo(() => generateOrderFlow(activeSymbol, 10), [activeSymbol]);
  const footprint = useMemo(() => generateFootprint(activeSymbol, 8), [activeSymbol]);
  const basePrice = getBasePrice(activeSymbol);

  const watchlistSymbols = useMemo(() => watchlist.map((w) => w.symbol), [watchlist]);

  // Load real news (with cached sentiment) on mount and when the watchlist changes
  const loadNews = useCallback(async () => {
    const real = await fetchRealNews(watchlistSymbols);
    if (!real) return; // keep fallback articles
    const cached = await loadSentimentCache(real.map((a) => a.url));
    setNews(real.map((a) => {
      const hit = cached.get(a.url);
      return hit && hit.sentiment
        ? { ...a, sentiment: hit.sentiment, score: hit.score, analysis: hit.analysis }
        : a;
    }));
    setUsingRealNews(true);
  }, [watchlistSymbols]);

  useEffect(() => {
    loadNews();
  }, [loadNews]);

  const analyzeArticle = async (id: string) => {
    setAnalyzing(id);
    const article = news.find((n) => n.id === id);
    if (!article) {
      setAnalyzing(null);
      return;
    }

    let result: { sentiment: import('../lib/types').Sentiment; score: number; analysis: string } | null = null;
    if (aiAvailable) {
      result = await fetchAiAnalysis({ headline: article.headline, summary: article.summary });
      if (!result) setAiAvailable(false);
    }
    if (!result) {
      const fb = analyzeSentiment({ headline: article.headline, summary: article.summary, source: article.source });
      result = { sentiment: fb.sentiment, score: fb.score, analysis: fb.analysis };
    }

    setNews((prev) => prev.map((n) => (n.id === id ? { ...n, sentiment: result.sentiment, score: result.score, analysis: result.analysis } : n)));
    if (usingRealNews) {
      await cacheSentiment({
        url: article.url,
        headline: article.headline,
        source: article.source,
        publishedAt: article.publishedAt,
        relatedSymbols: article.relatedSymbols,
        sentiment: result.sentiment,
        score: result.score,
        analysis: result.analysis,
      });
    }
    setAnalyzing(null);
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

  const sentimentStyle = (s: string) => s === 'bullish'
    ? { background: 'color-mix(in srgb, var(--color-success) 15%, transparent)', color: 'var(--color-success)' }
    : s === 'bearish'
    ? { background: 'color-mix(in srgb, var(--color-danger) 15%, transparent)', color: 'var(--color-danger)' }
    : { background: 'color-mix(in srgb, var(--text-secondary) 15%, transparent)', color: 'var(--text-secondary)' };

  return (
    <div className="flex flex-col h-full bg-panel border-l border-border-base">
      <div className="flex border-b border-border-base">
        {([['news', 'News', Newspaper], ['alerts', 'Alerts', Bell], ['orderflow', 'Order Flow', Layers]] as [Tab, string, typeof Bell][]).map(([t, label, Icon]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className="flex-1 flex items-center justify-center gap-1.5 px-2 py-2.5 text-xs font-medium transition border-b-2"
            style={tab === t
              ? { color: 'var(--color-primary)', borderColor: 'var(--color-primary)', background: 'var(--btn-secondary-bg)' }
              : { color: 'var(--text-secondary)', borderColor: 'transparent' }}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
            {t === 'alerts' && alerts.length > 0 && (
              <span className="ml-0.5 px-1.5 py-0.5 text-[9px] rounded-full" style={{ background: 'color-mix(in srgb, var(--color-danger) 20%, transparent)', color: 'var(--color-danger)' }}>{alerts.length}</span>
            )}
          </button>
        ))}
        {onCollapse && (
          <button
            onClick={onCollapse}
            className="px-2 transition hover:bg-hover"
            style={{ color: 'var(--text-secondary)' }}
            title="Collapse right sidebar"
          >
            <PanelRightClose className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {tab === 'news' && (
        <div className="flex flex-col flex-1 overflow-hidden">
          <div className="flex border-b border-border-base p-1 gap-1">
            <button onClick={() => setNewsFilter('world')} className="flex-1 px-2 py-1 text-[11px] rounded transition"
              style={newsFilter === 'world' ? { background: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-text)' } : { color: 'var(--text-secondary)' }}>
              World Financial
            </button>
            <button onClick={() => setNewsFilter('watchlist')} className="flex-1 px-2 py-1 text-[11px] rounded transition"
              style={newsFilter === 'watchlist' ? { background: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-text)' } : { color: 'var(--text-secondary)' }}>
              My Watchlist
            </button>
          </div>

          <div className="flex-1 overflow-y-auto">
            {newsFilter === 'watchlist' && watchlistNews.length === 0 && (
              <div className="text-center text-xs py-8 px-4" style={{ color: 'var(--text-secondary)' }}>
                No news matched your watchlist. Add symbols to your favorites to see related news here.
              </div>
            )}
            {displayedNews.map((article) => (
              <div key={article.id} className="px-3 py-2.5 border-b transition" style={{ borderColor: 'var(--color-border)' }}>
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium leading-snug" style={{ color: 'var(--text-primary)' }}>{article.headline}</div>
                    <div className="text-[10px] mt-1 leading-snug line-clamp-2" style={{ color: 'var(--text-secondary)' }}>{article.summary}</div>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>{article.source}</span>
                      <span className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>·</span>
                      <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>{new Date(article.publishedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      {article.relatedSymbols.length > 0 && (
                        <div className="flex gap-1">
                          {article.relatedSymbols.map((s) => (
                            <span key={s} className="text-[9px] px-1 py-0.5 rounded" style={{ background: 'var(--badge-bg)', color: 'var(--text-secondary)' }}>{s}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {article.sentiment && (
                  <div className="flex items-center gap-1.5 mt-2">
                    <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded font-medium" style={sentimentStyle(article.sentiment)}>
                      {article.sentiment === 'bullish' ? <TrendingUp className="w-3 h-3" /> : article.sentiment === 'bearish' ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                      {article.sentiment} ({article.score?.toFixed(2)})
                    </span>
                  </div>
                )}

                {article.analysis && (
                  <pre className="mt-2 text-[10px] whitespace-pre-wrap font-mono rounded p-2 max-h-48 overflow-y-auto leading-relaxed" style={{ color: 'var(--text-secondary)', background: 'var(--code-bg)', border: '1px solid var(--code-border)' }}>
                    {article.analysis}
                  </pre>
                )}

                <div className="flex items-center gap-2 mt-2">
                  <button onClick={() => analyzeArticle(article.id)} disabled={analyzing === article.id}
                    className="flex items-center gap-1 px-2 py-1 text-[10px] rounded transition disabled:opacity-50"
                    style={{ background: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-text)' }}>
                    {analyzing === article.id ? <Activity className="w-3 h-3 animate-pulse" /> : <Sparkles className="w-3 h-3" />}
                    {article.analysis ? 'Re-analyze' : aiAvailable ? 'AI Summary' : 'AI Sentiment'}
                  </button>
                  <a href={article.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 px-2 py-1 text-[10px] transition" style={{ color: 'var(--text-secondary)' }}>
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
          <div className="p-2 border-b border-border-base">
            <button onClick={() => { setAlertForm({ ...alertForm, symbol: activeSymbol, price: basePrice }); setShowAlertForm(true); }}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white rounded transition" style={{ background: 'var(--color-primary)' }}>
              <Plus className="w-3.5 h-3.5" /> New Alert
            </button>
          </div>

          {showAlertForm && (
            <div className="p-3 border-b border-border-base space-y-2 slide-in" style={{ background: 'var(--color-input)' }}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>Create Alert</span>
                <button onClick={() => setShowAlertForm(false)} style={{ color: 'var(--text-secondary)' }}><X className="w-3.5 h-3.5" /></button>
              </div>
              <select value={alertForm.symbol} onChange={(e) => setAlertForm({ ...alertForm, symbol: e.target.value })} className={inputCls} style={{ color: 'var(--text-primary)' }}>
                {watchlist.map((w) => <option key={w.id} value={w.symbol}>{w.symbol}</option>)}
                <option value={activeSymbol}>{activeSymbol}</option>
              </select>
              <select value={alertForm.condition} onChange={(e) => setAlertForm({ ...alertForm, condition: e.target.value as Alert['condition'] })} className={inputCls} style={{ color: 'var(--text-primary)' }}>
                <option value="above">Price Above</option>
                <option value="below">Price Below</option>
                <option value="percent_change">% Change</option>
              </select>
              {alertForm.condition === 'percent_change' ? (
                <input type="number" value={alertForm.percent_value} onChange={(e) => setAlertForm({ ...alertForm, percent_value: +e.target.value })} placeholder="% change" className={inputCls} style={{ color: 'var(--text-primary)' }} />
              ) : (
                <input type="number" value={alertForm.price} onChange={(e) => setAlertForm({ ...alertForm, price: +e.target.value })} placeholder="Target price" className={inputCls} style={{ color: 'var(--text-primary)' }} />
              )}
              <input type="text" value={alertForm.message} onChange={(e) => setAlertForm({ ...alertForm, message: e.target.value })} placeholder="Note (optional)" className={inputCls} style={{ color: 'var(--text-primary)' }} />
              <button onClick={submitAlert} className="w-full px-3 py-1.5 text-xs font-medium text-white rounded transition" style={{ background: 'var(--color-success)' }}>Save Alert</button>
            </div>
          )}

          <div className="flex-1 overflow-y-auto">
            {alerts.length === 0 && <div className="text-center text-xs py-8" style={{ color: 'var(--text-secondary)' }}>No alerts configured.</div>}
            {alerts.map((alert) => (
              <div key={alert.id} className="px-3 py-2 border-b group" style={{ borderColor: 'var(--color-border)', background: alert.triggered ? 'color-mix(in srgb, var(--color-warning) 5%, transparent)' : 'transparent' }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>{alert.symbol}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded" style={{
                      background: alert.condition === 'above' ? 'color-mix(in srgb, var(--color-success) 15%, transparent)' :
                        alert.condition === 'below' ? 'color-mix(in srgb, var(--color-danger) 15%, transparent)' :
                        'color-mix(in srgb, var(--color-warning) 15%, transparent)',
                      color: alert.condition === 'above' ? 'var(--color-success)' :
                        alert.condition === 'below' ? 'var(--color-danger)' : 'var(--color-warning)',
                    }}>
                      {alert.condition === 'above' ? '>' : alert.condition === 'below' ? '<' : '%'} {alert.condition === 'percent_change' ? `${alert.percent_value}%` : alert.price}
                    </span>
                    {alert.triggered && <span className="text-[9px] uppercase font-medium" style={{ color: 'var(--color-warning)' }}>Triggered</span>}
                  </div>
                  <div className="flex items-center gap-1">
                    {alert.triggered && (
                      <button onClick={() => onResetAlert(alert.id)} className="p-1 rounded transition hover:bg-hover" title="Re-arm alert" style={{ color: 'var(--text-secondary)' }}>
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    )}
                    <button onClick={() => onToggleAlert(alert.id, !alert.active)} className="relative w-7 h-3.5 rounded-full transition" style={{ background: alert.active ? 'var(--color-primary)' : 'var(--color-border)' }}>
                      <span className="absolute top-0.5 w-2.5 h-2.5 bg-white rounded-full transition" style={{ left: alert.active ? '14px' : '2px' }} />
                    </button>
                    <button onClick={() => onRemoveAlert(alert.id)} className="opacity-0 group-hover:opacity-100 p-1 transition" style={{ color: 'var(--text-secondary)' }}>
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                {alert.message && <div className="text-[10px] mt-1" style={{ color: 'var(--text-secondary)' }}>{alert.message}</div>}
                {alert.triggered && alert.triggered_at && (
                  <div className="text-[9px] mt-0.5" style={{ color: 'var(--text-tertiary)' }}>Fired {new Date(alert.triggered_at).toLocaleString()}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'orderflow' && (
        <div className="flex flex-col flex-1 overflow-hidden">
          <div className="p-2 border-b border-border-base flex gap-1">
            <button onClick={() => setOrderFlowView('depth')} className="flex-1 px-2 py-1 text-[11px] rounded transition"
              style={orderFlowView === 'depth' ? { background: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-text)' } : { color: 'var(--text-secondary)' }}>Market Depth</button>
            <button onClick={() => setOrderFlowView('footprint')} className="flex-1 px-2 py-1 text-[11px] rounded transition"
              style={orderFlowView === 'footprint' ? { background: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-text)' } : { color: 'var(--text-secondary)' }}>Footprint</button>
          </div>

          <div className="px-3 py-1.5 border-b border-border-base flex items-center justify-between">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>{activeSymbol}</span>
            <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>Simulated L2</span>
          </div>

          {orderFlowView === 'depth' && (
            <div className="flex-1 overflow-y-auto p-2">
              <div className="grid grid-cols-3 gap-1 text-[10px] uppercase px-1 mb-1" style={{ color: 'var(--text-secondary)' }}>
                <span>Bid</span>
                <span className="text-center">Price</span>
                <span className="text-right">Ask</span>
              </div>
              {orderFlow.map((l, i) => (
                <div key={i} className="grid grid-cols-3 gap-1 items-center text-xs py-0.5 relative">
                  <div className="relative h-5 flex items-center">
                    <div className="absolute right-0 h-full rounded" style={{ width: `${(l.bidVolume / maxBid) * 100}%`, background: 'color-mix(in srgb, var(--color-success) 15%, transparent)' }} />
                    <span className="relative font-mono px-1" style={{ color: 'var(--color-success)' }}>{l.bidVolume.toLocaleString()}</span>
                  </div>
                  <span className="text-center font-mono" style={{ color: 'var(--text-primary)' }}>{l.price.toFixed(4)}</span>
                  <div className="relative h-5 flex items-center justify-end">
                    <div className="absolute left-0 h-full rounded" style={{ width: `${(l.askVolume / maxAsk) * 100}%`, background: 'color-mix(in srgb, var(--color-danger) 15%, transparent)' }} />
                    <span className="relative font-mono px-1" style={{ color: 'var(--color-danger)' }}>{l.askVolume.toLocaleString()}</span>
                  </div>
                </div>
              ))}
              <div className="mt-3 pt-2 border-t text-[10px] space-y-1" style={{ borderColor: 'var(--color-border)', color: 'var(--text-secondary)' }}>
                <div className="flex justify-between"><span>Cumulative Delta:</span><span className="font-mono" style={{ color: (orderFlow[orderFlow.length - 1]?.cumulativeDelta ?? 0) >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>{orderFlow[orderFlow.length - 1]?.cumulativeDelta.toLocaleString()}</span></div>
                <div className="flex justify-between"><span>Total Bid:</span><span className="font-mono" style={{ color: 'var(--color-success)' }}>{orderFlow.reduce((a, l) => a + l.bidVolume, 0).toLocaleString()}</span></div>
                <div className="flex justify-between"><span>Total Ask:</span><span className="font-mono" style={{ color: 'var(--color-danger)' }}>{orderFlow.reduce((a, l) => a + l.askVolume, 0).toLocaleString()}</span></div>
              </div>
            </div>
          )}

          {orderFlowView === 'footprint' && (
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {footprint.map((c, i) => (
                <div key={i} className="border rounded p-1.5" style={{ borderColor: 'var(--color-border)', background: 'var(--color-input)' }}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-mono" style={{ color: 'var(--text-secondary)' }}>{new Date(c.time * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded" style={sentimentStyle(c.delta >= 0 ? 'bullish' : 'bearish')}>
                      Δ {c.delta >= 0 ? '+' : ''}{c.delta.toLocaleString()}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {c.levels.map((lv, j) => (
                      <div key={j} className="flex items-center justify-between text-[10px] font-mono px-1 py-0.5 rounded" style={{ background: 'var(--color-hover)' }}>
                        <span style={{ color: 'var(--color-danger)' }}>{lv.sellVolume}</span>
                        <span style={{ color: 'var(--text-secondary)' }}>{lv.price.toFixed(4)}</span>
                        <span style={{ color: 'var(--color-success)' }}>{lv.buyVolume}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between mt-1 text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                    <span>Buy: <span className="font-mono" style={{ color: 'var(--color-success)' }}>{c.totalBuy.toLocaleString()}</span></span>
                    <span>Sell: <span className="font-mono" style={{ color: 'var(--color-danger)' }}>{c.totalSell.toLocaleString()}</span></span>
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
