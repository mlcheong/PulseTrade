import { useMemo, useState } from 'react';
import { Activity, Brain, Terminal as TerminalIcon, LineChart, Globe, LogOut, Sun, Moon, PanelLeft, PanelRight, FlaskConical } from 'lucide-react';
import { useAuth } from './lib/auth';
import { useTheme } from './lib/theme';
import AuthPage from './components/AuthPage';
import LeftSidebar from './components/LeftSidebar';
import ChartArea from './components/ChartArea';
import RightSidebar from './components/RightSidebar';
import BacktestPanel from './components/BacktestPanel';
import ScriptingEditor from './components/ScriptingEditor';
import AIAnalysisPanel from './components/AIAnalysisPanel';
import StrategySimulator from './components/StrategySimulator';
import { useWatchlist, useAlerts, useScreeners, useBacktests, useScripts } from './lib/hooks';
import type { Category, Indicator, Timeframe, ViewMode } from './lib/types';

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

const DEFAULT_TERTIARY: PaneState = {
  symbol: 'EURUSD',
  timeframe: '1D',
  indicators: [
    { id: 'ema-2', type: 'ema', params: { period: 20 }, color: '#f59e0b', active: true },
  ],
};

const DEFAULT_QUATERNARY: PaneState = {
  symbol: 'ETH-USD',
  timeframe: '4h',
  indicators: [
    { id: 'rsi-1', type: 'rsi', params: { period: 14 }, color: '#8b5cf6', active: true },
  ],
};

export default function App() {
  const { user, loading, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [viewMode, setViewMode] = useState<ViewMode>('single');
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [primary, setPrimary] = useState<PaneState>(DEFAULT_PRIMARY);
  const [secondary, setSecondary] = useState<PaneState>(DEFAULT_SECONDARY);
  const [tertiary, setTertiary] = useState<PaneState>(DEFAULT_TERTIARY);
  const [quaternary, setQuaternary] = useState<PaneState>(DEFAULT_QUATERNARY);
  const [activeSymbol, setActiveSymbol] = useState('AAPL');
  const [showBacktest, setShowBacktest] = useState(false);
  const [showScripting, setShowScripting] = useState(false);
  const [showAI, setShowAI] = useState(false);
  const [showSimulator, setShowSimulator] = useState(false);
  const [activeScriptId, setActiveScriptId] = useState<string | null>(null);

  const watchlist = useWatchlist();
  const alerts = useAlerts();
  const screeners = useScreeners();
  const backtests = useBacktests();
  const scripts = useScripts();

  const activeScript = useMemo(() => scripts.scripts.find((s) => s.id === activeScriptId) ?? null, [scripts.scripts, activeScriptId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-app" style={{ color: 'var(--text-secondary)' }}>
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-primary)', borderTopColor: 'transparent' }} />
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

  const handleSymbolChange = (pane: 'primary' | 'secondary' | 'tertiary' | 'quaternary', symbol: string) => {
    if (pane === 'primary') {
      setPrimary((p) => ({ ...p, symbol }));
      setActiveSymbol(symbol);
    } else if (pane === 'secondary') {
      setSecondary((p) => ({ ...p, symbol }));
    } else if (pane === 'tertiary') {
      setTertiary((p) => ({ ...p, symbol }));
    } else {
      setQuaternary((p) => ({ ...p, symbol }));
    }
  };

  const handleAddToWatchlist = (item: { symbol: string; name: string; category: Category; exchange?: string }) => {
    watchlist.add(item);
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-app overflow-hidden" style={{ color: 'var(--text-primary)' }}>
      <header className="flex items-center justify-between px-4 h-12 border-b border-border-base bg-panel flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center justify-center w-7 h-7 rounded-lg" style={{ background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))' }}>
            <LineChart className="w-4 h-4 text-white" />
          </div>
          <span className="text-sm font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>PulseTrade</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded uppercase" style={{ color: 'var(--badge-text)', background: 'var(--badge-bg)' }}>Pro</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowAI(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition"
            style={{ color: 'var(--color-accent)', background: 'color-mix(in srgb, var(--color-accent) 12%, transparent)', border: '1px solid color-mix(in srgb, var(--color-accent) 30%, transparent)' }}
          >
            <Brain className="w-3.5 h-3.5" /> AI Analysis
          </button>
          <button
            onClick={() => setShowBacktest(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition"
            style={{ color: 'var(--btn-secondary-text)', background: 'var(--btn-secondary-bg)', border: '1px solid var(--btn-secondary-border)' }}
          >
            <Activity className="w-3.5 h-3.5" /> Backtest
          </button>
          <button
            onClick={() => setShowScripting(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition"
            style={{ color: 'var(--color-success)', background: 'color-mix(in srgb, var(--color-success) 12%, transparent)', border: '1px solid color-mix(in srgb, var(--color-success) 30%, transparent)' }}
          >
            <TerminalIcon className="w-3.5 h-3.5" /> Scripting
          </button>
          <button
            onClick={() => setShowSimulator(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition"
            style={{ color: 'var(--color-warning)', background: 'color-mix(in srgb, var(--color-warning) 12%, transparent)', border: '1px solid color-mix(in srgb, var(--color-warning) 30%, transparent)' }}
          >
            <FlaskConical className="w-3.5 h-3.5" /> Simulator
          </button>
        </div>

        <div className="flex items-center gap-3 text-[10px]" style={{ color: 'var(--text-secondary)' }}>
          <div className="flex items-center gap-1.5">
            <Globe className="w-3 h-3" />
            <span>Markets Open</span>
            <span className="w-1.5 h-1.5 rounded-full pulse-glow" style={{ background: 'var(--color-success)' }} />
          </div>
          <span className="font-mono">{new Date().toLocaleDateString()}</span>
          <button
            onClick={toggleTheme}
            className="flex items-center justify-center p-1.5 rounded transition hover:bg-hover"
            style={{ color: 'var(--text-secondary)' }}
            title="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
          <div className="flex items-center gap-1.5 pl-3 ml-1 border-l border-border-base">
            <span style={{ color: 'var(--text-secondary)' }}>{user.email}</span>
            <button
              onClick={signOut}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded transition"
              style={{ color: 'var(--text-tertiary)' }}
              title="Sign out"
              onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--color-danger)'; e.currentTarget.style.background = 'color-mix(in srgb, var(--color-danger) 10%, transparent)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-tertiary)'; e.currentTarget.style.background = 'transparent'; }}
            >
              <LogOut className="w-3 h-3" />
            </button>
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {!leftCollapsed && (
          <aside className="w-64 flex-shrink-0">
            <LeftSidebar
              watchlist={watchlist.items}
              onAddToWatchlist={handleAddToWatchlist}
              onRemoveFromWatchlist={watchlist.remove}
              onSelectSymbol={handleSelectSymbol}
              activeSymbol={activeSymbol}
            />
          </aside>
        )}
        {leftCollapsed && (
          <button
            onClick={() => setLeftCollapsed(false)}
            className="w-6 flex-shrink-0 flex items-center justify-center border-r border-border-base bg-panel hover:bg-hover transition"
            style={{ color: 'var(--text-secondary)' }}
            title="Expand left sidebar"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
        )}

        <main className="flex-1 relative overflow-hidden min-w-0">
          <ChartArea
            viewMode={viewMode}
            setViewMode={setViewMode}
            primary={primary}
            secondary={secondary}
            tertiary={tertiary}
            quaternary={quaternary}
            setPrimary={setPrimary}
            setSecondary={setSecondary}
            setTertiary={setTertiary}
            setQuaternary={setQuaternary}
            onSymbolChange={handleSymbolChange}
            leftCollapsed={leftCollapsed}
            rightCollapsed={rightCollapsed}
            onToggleLeft={() => setLeftCollapsed((v) => !v)}
            onToggleRight={() => setRightCollapsed((v) => !v)}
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
          {showSimulator && (
            <StrategySimulator
              scripts={scripts.scripts}
              activeScript={activeScript}
              onSelectScript={(s) => setActiveScriptId(s.id)}
              onSaveScript={async (s) => { const created = await scripts.save(s); if (created) setActiveScriptId(created.id); return created ?? null; }}
              onUpdateScript={scripts.update}
              onRemoveScript={scripts.remove}
              onClose={() => setShowSimulator(false)}
            />
          )}
        </main>

        {rightCollapsed && (
          <button
            onClick={() => setRightCollapsed(false)}
            className="w-6 flex-shrink-0 flex items-center justify-center border-l border-border-base bg-panel hover:bg-hover transition"
            style={{ color: 'var(--text-secondary)' }}
            title="Expand right sidebar"
          >
            <PanelRight className="w-4 h-4" />
          </button>
        )}
        {!rightCollapsed && (
          <aside className="w-80 flex-shrink-0">
            <RightSidebar
              watchlist={watchlist.items}
              alerts={alerts.alerts}
              onAddAlert={alerts.add}
              onRemoveAlert={alerts.remove}
              onToggleAlert={alerts.toggle}
              activeSymbol={activeSymbol}
              onCollapse={() => setRightCollapsed(true)}
            />
          </aside>
        )}
      </div>

      <footer className="flex items-center justify-between px-4 h-7 border-t border-border-base bg-panel text-[10px] flex-shrink-0" style={{ color: 'var(--text-secondary)' }}>
        <div className="flex items-center gap-4">
          <span>Watchlist: {watchlist.items.length}</span>
          <span>Alerts: {alerts.alerts.length}</span>
          <span>Screeners: {screeners.configs.length}</span>
          <span>Scripts: {scripts.scripts.length}</span>
        </div>
        <div className="flex items-center gap-3">
          <span>Active: <span className="font-mono" style={{ color: 'var(--text-primary)' }}>{activeSymbol}</span></span>
          <span style={{ color: 'var(--text-tertiary)' }}>PulseTrade Pro · Simulated Data</span>
        </div>
      </footer>
    </div>
  );
}
