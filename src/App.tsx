import { useEffect, useRef, useState } from 'react';
import { LineChart, Sun, Moon, PanelLeft, PanelRight, FlaskConical, BarChart3, BellRing, X, FileCode } from 'lucide-react';
import { AuthProvider, useAuth } from './lib/auth';
import { ThemeProvider, useTheme } from './lib/theme';
import { playAlertChime } from './lib/sound';
import AuthPage from './components/AuthPage';
import LeftSidebar from './components/LeftSidebar';
import RightSidebar from './components/RightSidebar';
import ChartArea from './components/ChartArea';
import StrategySimulator from './components/StrategySimulator';
import BacktestPanel from './components/BacktestPanel';
import ScriptingEditor from './components/ScriptingEditor';
import { useWatchlist, useAlerts, useScripts, useBacktests, useScreeners, useChartLayouts } from './lib/hooks';
import { fetchRealQuotes, type LiveQuote } from './lib/realData';
import { updateRealQuotes } from './lib/marketData';
import type { Category, UserScript } from './lib/types';

function TradingApp() {
  const { user, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { items: watchlist, add: addToWatchlist, remove: removeFromWatchlist } = useWatchlist();
  const { alerts, notifications: alertNotifications, dismissNotification, add: addAlert, remove: removeAlert, toggle: toggleAlert, reset: resetAlert } = useAlerts();
  const { scripts, save: saveScript, update: updateScript, remove: removeScript } = useScripts();
  const { runs: backtestRuns, save: saveBacktest } = useBacktests();
  const { configs: savedScreeners, save: saveScreener, remove: removeScreener } = useScreeners();
  const { layouts, save: saveLayout } = useChartLayouts();

  const [activeSymbol, setActiveSymbol] = useState('AAPL');
  const [activeTimeframe, setActiveTimeframe] = useState('1D');
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [simOpen, setSimOpen] = useState(false);
  const [backtestOpen, setBacktestOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [quoteTick, setQuoteTick] = useState(0);
  const [activeScript, setActiveScript] = useState<UserScript | null>(null);

  // Poll real quotes for all tracked symbols (watchlist + active) every 60s
  useEffect(() => {
    const poll = async () => {
      const symbols = [...new Set([activeSymbol, ...watchlist.map((w) => w.symbol)])];
      if (symbols.length === 0) return;
      const quotes = await fetchRealQuotes(symbols);
      updateRealQuotes(quotes as Record<string, LiveQuote | null>);
      setQuoteTick((t) => t + 1);
    };
    poll();
    const interval = setInterval(poll, 60000);
    return () => clearInterval(interval);
  }, [activeSymbol, watchlist]);

  const seenNotifications = useRef(new Set<string>());
  useEffect(() => {
    for (const n of alertNotifications) {
      if (!seenNotifications.current.has(n.id)) {
        seenNotifications.current.add(n.id);
        playAlertChime();
      }
    }
  }, [alertNotifications]);

  if (!user) return <AuthPage />;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-app text-[color:var(--text-primary)]">
      {leftOpen && (
        <div className="w-64 shrink-0">
          <LeftSidebar
            watchlist={watchlist}
            onAddToWatchlist={(s) => addToWatchlist({ ...s, category: s.category as Category })}
            onRemoveFromWatchlist={removeFromWatchlist}
            onSelectSymbol={setActiveSymbol}
            activeSymbol={activeSymbol}
            savedScreeners={savedScreeners}
            onSaveScreener={saveScreener}
            onRemoveScreener={removeScreener}
            onCollapse={() => setLeftOpen(false)}
            quoteTick={quoteTick}
          />
        </div>
      )}

      <div className="flex flex-col flex-1 min-w-0">
        {/* Top bar */}
        <header className="flex items-center gap-3 px-4 h-12 border-b border-border-base bg-panel shrink-0">
          {!leftOpen && (
            <button onClick={() => setLeftOpen(true)} className="p-1.5 rounded hover:bg-hover transition" style={{ color: 'var(--text-secondary)' }}>
              <PanelLeft className="w-4 h-4" />
            </button>
          )}
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))' }}>
              <LineChart className="w-4 h-4 text-white" />
            </div>
            <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>PulseTrade Pro</span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => setEditorOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition"
              style={{
                color: 'var(--color-primary)',
                background: 'color-mix(in srgb, var(--color-primary) 12%, transparent)',
                border: '1px solid color-mix(in srgb, var(--color-primary) 30%, transparent)',
              }}
              title="Strategy Scripting Editor"
            >
              <FileCode className="w-3.5 h-3.5" />
              Scripts
            </button>
            <button
              onClick={() => setSimOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition"
              style={{
                color: 'var(--color-warning)',
                background: 'color-mix(in srgb, var(--color-warning) 12%, transparent)',
                border: '1px solid color-mix(in srgb, var(--color-warning) 30%, transparent)',
              }}
              title="Strategy Simulator"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              Simulator
            </button>
            <button
              onClick={() => setBacktestOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition"
              style={{
                color: 'var(--color-secondary)',
                background: 'color-mix(in srgb, var(--color-secondary) 12%, transparent)',
                border: '1px solid color-mix(in srgb, var(--color-secondary) 30%, transparent)',
              }}
              title="Backtesting"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Backtest
            </button>
            <button
              onClick={toggleTheme}
              className="p-1.5 rounded hover:bg-hover transition"
              style={{ color: 'var(--text-secondary)' }}
              title="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{user.email}</span>
            <button
              onClick={signOut}
              className="px-2.5 py-1 text-xs rounded border border-border-base hover:bg-hover transition"
              style={{ color: 'var(--text-secondary)' }}
            >
              Sign Out
            </button>
            {!rightOpen && (
              <button onClick={() => setRightOpen(true)} className="p-1.5 rounded hover:bg-hover transition" style={{ color: 'var(--text-secondary)' }}>
                <PanelRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {/* Main content */}
        <div className="flex flex-1 min-h-0">
          <ChartArea
            onActiveSymbolChange={setActiveSymbol}
            onTimeframeChange={setActiveTimeframe}
            layouts={layouts}
            onSaveLayout={saveLayout}
            quoteTick={quoteTick}
          />
          {rightOpen && (
            <div className="w-72 shrink-0">
              <RightSidebar
                watchlist={watchlist}
                alerts={alerts}
                onAddAlert={addAlert}
                onRemoveAlert={removeAlert}
                onToggleAlert={toggleAlert}
                onResetAlert={resetAlert}
                activeSymbol={activeSymbol}
                onCollapse={() => setRightOpen(false)}
                quoteTick={quoteTick}
              />
            </div>
          )}
        </div>
      </div>

      {/* Alert toasts */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-80">
        {alertNotifications.map((n) => (
          <div key={n.id} className="slide-in border rounded-lg p-3 shadow-2xl" style={{ background: 'var(--color-elevated)', borderColor: 'var(--color-warning)' }}>
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5">
                <BellRing className="w-4 h-4" style={{ color: 'var(--color-warning)' }} />
                <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>Alert: {n.symbol}</span>
              </div>
              <button onClick={() => dismissNotification(n.id)} style={{ color: 'var(--text-secondary)' }}>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              {n.condition === 'above' && `Price moved above ${n.price}`}
              {n.condition === 'below' && `Price moved below ${n.price}`}
              {n.condition === 'percent_change' && `Price moved ${(n.percent_value ?? 0).toFixed(1)}% from open`}
              {n.message ? ` — ${n.message}` : ''}
            </div>
          </div>
        ))}
      </div>

      {editorOpen && (
        <ScriptingEditor
          scripts={scripts}
          activeScript={activeScript}
          onSelect={(s) => setActiveScript(s)}
          onSave={async (s) => { const saved = await saveScript(s); if (saved) setActiveScript(saved); return saved ?? null; }}
          onUpdate={async (id, patch) => { await updateScript(id, patch); setActiveScript((p) => p ? { ...p, ...patch } as UserScript : p); }}
          onRemove={(id) => { removeScript(id); setActiveScript((p) => p?.id === id ? null : p); }}
          onClose={() => setEditorOpen(false)}
        />
      )}

      {backtestOpen && (
        <BacktestPanel
          symbol={activeSymbol}
          timeframe={activeTimeframe}
          onSave={saveBacktest}
          onClose={() => setBacktestOpen(false)}
          savedRuns={backtestRuns}
        />
      )}

      {simOpen && (
        <StrategySimulator
          scripts={scripts}
          activeScript={activeScript}
          onSelectScript={(s) => setActiveScript(s)}
          onSaveScript={async (s) => { const saved = await saveScript(s); if (saved) setActiveScript(saved); return saved ?? null; }}
          onUpdateScript={async (id, patch) => { await updateScript(id, patch); setActiveScript((p) => p ? { ...p, ...patch } as UserScript : p); }}
          onRemoveScript={(id) => { removeScript(id); setActiveScript((p) => p?.id === id ? null : p); }}
          onClose={() => setSimOpen(false)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <TradingApp />
      </AuthProvider>
    </ThemeProvider>
  );
}
