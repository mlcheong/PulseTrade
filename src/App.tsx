import { useMemo, useState } from 'react';
import { Activity, Brain, Terminal as TerminalIcon, LineChart, Globe, LogOut } from 'lucide-react';
import { useAuth } from './lib/auth';
import AuthPage from './components/AuthPage';
import LeftSidebar from './components/LeftSidebar';
import ChartArea from './components/ChartArea';
import RightSidebar from './components/RightSidebar';
import BacktestPanel from './components/BacktestPanel';
import ScriptingEditor from './components/ScriptingEditor';
import AIAnalysisPanel from './components/AIAnalysisPanel';
import { useWatchlist, useAlerts, useScreeners, useBacktests, useScripts } from './lib/hooks';
import type { Category, Indicator, Timeframe, ViewMode } from './lib/types';
import { getUniverse } from './lib/marketData';

interface PaneState {
  symbol: string;
  timeframe: Timeframe;
  indicators: Indicator[];
}

const DEFAULT_PRIMARY: PaneState = {
  symbol: 'AAPL',
  timeframe: '1D',
  indicators: [
    { id: 'sma-1', type: 'sma', params: { period: 20 }, color: '#3b82f6', active: true },
    { id: 'ema-1', type: 'ema', params: { period: 12 }, color: '#f59e0b', active: true },
  ],
};

const DEFAULT_SECONDARY: PaneState = {
  symbol: 'BTC-USD',
  timeframe: '1D',
  indicators: [
    { id: 'sma-2', type: 'sma', params: { period: 50 }, color: '#3b82f6', active: true },
  ],
};

export default function App() {
  const { user, loading, signOut } = useAuth();
  const [viewMode, setViewMode] = useState<ViewMode>('single');
  const [primary, setPrimary] = useState<PaneState>(DEFAULT_PRIMARY);
  const [secondary, setSecondary] = useState<PaneState>(DEFAULT_SECONDARY);
  const [activeSymbol, setActiveSymbol] = useState('AAPL');
  const [showBacktest, setShowBacktest] = useState(false);
  const [showScripting, setShowScripting] = useState(false);
  const [showAI, setShowAI] = useState(false);
  const [activeScriptId, setActiveScriptId] = useState<string | null>(null);

  const watchlist = useWatchlist();
  const alerts = useAlerts();
  const screeners = useScreeners();
  const backtests = useBacktests();
  const scripts = useScripts();

  const activeScript = useMemo(() => scripts.scripts.find((s) => s.id === activeScriptId) ?? null, [scripts.scripts, activeScriptId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#0a0e17] text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm">Loading session...</span>
        </div>
      </div>
    );
  }

  if (!user) return <AuthPage />;

  const handleSelectSymbol = (symbol: string) => {
    setActiveSymbol(symbol);
    setPrimary((p) => ({ ...p, symbol }));
  };

  const handleSymbolChange = (pane: 'primary' | 'secondary', symbol: string) => {
    if (pane === 'primary') {
      setPrimary((p) => ({ ...p, symbol }));
      setActiveSymbol(symbol);
    } else {
      setSecondary((p) => ({ ...p, symbol }));
    }
  };

  const handleAddToWatchlist = (item: { symbol: string; name: string; category: Category; exchange?: string }) => {
    watchlist.add(item);
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-[#0a0e17] text-slate-200 overflow-hidden">
      {/* Top header */}
      <header className="flex items-center justify-between px-4 h-12 border-b border-slate-800/60 bg-[#0d1320] flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500">
            <LineChart className="w-4 h-4 text-white" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-100">PulseTrade</span>
          <span className="text-[10px] text-slate-500 px-1.5 py-0.5 bg-slate-800/60 rounded uppercase">Pro</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowAI(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-purple-300 bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 rounded transition"
          >
            <Brain className="w-3.5 h-3.5" /> AI Analysis
          </button>
          <button
            onClick={() => setShowBacktest(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-300 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 rounded transition"
          >
            <Activity className="w-3.5 h-3.5" /> Backtest
          </button>
          <button
            onClick={() => setShowScripting(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded transition"
          >
            <TerminalIcon className="w-3.5 h-3.5" /> Scripting
          </button>
        </div>

        <div className="flex items-center gap-3 text-[10px] text-slate-500">
          <div className="flex items-center gap-1.5">
            <Globe className="w-3 h-3" />
            <span>Markets Open</span>
            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full pulse-glow" />
          </div>
          <span className="font-mono">{new Date().toLocaleDateString()}</span>
          <div className="flex items-center gap-1.5 pl-3 ml-1 border-l border-slate-800/60">
            <span className="text-slate-400">{user.email}</span>
            <button onClick={signOut} className="flex items-center gap-1 px-1.5 py-0.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded transition" title="Sign out">
              <LogOut className="w-3 h-3" />
            </button>
          </div>
        </div>
      </header>

      {/* Main layout */}
      <div className="flex flex-1 overflow-hidden">
        <aside className="w-64 flex-shrink-0">
          <LeftSidebar
            watchlist={watchlist.items}
            onAddToWatchlist={handleAddToWatchlist}
            onRemoveFromWatchlist={watchlist.remove}
            onSelectSymbol={handleSelectSymbol}
            activeSymbol={activeSymbol}
          />
        </aside>

        <main className="flex-1 relative overflow-hidden">
          <ChartArea
            viewMode={viewMode}
            setViewMode={setViewMode}
            primary={primary}
            secondary={secondary}
            setPrimary={setPrimary}
            setSecondary={setSecondary}
            onSymbolChange={handleSymbolChange}
          />

          {showBacktest && (
            <BacktestPanel
              symbol={activeSymbol}
              timeframe={primary.timeframe}
              onSave={backtests.save}
              onClose={() => setShowBacktest(false)}
              savedRuns={backtests.runs}
            />
          )}
          {showAI && (
            <AIAnalysisPanel
              symbol={activeSymbol}
              timeframe={primary.timeframe}
              onClose={() => setShowAI(false)}
            />
          )}
          {showScripting && (
            <ScriptingEditor
              scripts={scripts.scripts}
              activeScript={activeScript}
              onSelect={(s) => setActiveScriptId(s.id)}
              onSave={async (s) => { const created = await scripts.save(s); if (created) setActiveScriptId(created.id); return created ?? null; }}
              onUpdate={scripts.update}
              onRemove={scripts.remove}
              onClose={() => setShowScripting(false)}
            />
          )}
        </main>

        <aside className="w-80 flex-shrink-0">
          <RightSidebar
            watchlist={watchlist.items}
            alerts={alerts.alerts}
            onAddAlert={alerts.add}
            onRemoveAlert={alerts.remove}
            onToggleAlert={alerts.toggle}
            activeSymbol={activeSymbol}
          />
        </aside>
      </div>

      {/* Status bar */}
      <footer className="flex items-center justify-between px-4 h-7 border-t border-slate-800/60 bg-[#0d1320] text-[10px] text-slate-500 flex-shrink-0">
        <div className="flex items-center gap-4">
          <span>Watchlist: {watchlist.items.length}</span>
          <span>Alerts: {alerts.alerts.length}</span>
          <span>Screeners: {screeners.configs.length}</span>
          <span>Scripts: {scripts.scripts.length}</span>
        </div>
        <div className="flex items-center gap-3">
          <span>Active: <span className="text-slate-300 font-mono">{activeSymbol}</span></span>
          <span className="text-slate-600">PulseTrade Pro · Simulated Data</span>
        </div>
      </footer>
    </div>
  );
}
