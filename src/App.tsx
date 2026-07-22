import { useState } from 'react';
import { LineChart, Sun, Moon, PanelLeft, PanelRight } from 'lucide-react';
import { AuthProvider, useAuth } from './lib/auth';
import { ThemeProvider, useTheme } from './lib/theme';
import AuthPage from './components/AuthPage';
import LeftSidebar from './components/LeftSidebar';
import RightSidebar from './components/RightSidebar';
import ChartArea from './components/ChartArea';
import { generateCandles } from './lib/marketData';
import { useWatchlist, useAlerts } from './lib/hooks';
import type { IndicatorInstance, IndicatorType } from './lib/indicators';
import { getIndicatorMeta } from './lib/indicators';
import type { Category } from './lib/types';

function TradingApp() {
  const { user, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { items: watchlist, add: addToWatchlist, remove: removeFromWatchlist } = useWatchlist();
  const { alerts, add: addAlert, remove: removeAlert, toggle: toggleAlert } = useAlerts();

  const [activeSymbol, setActiveSymbol] = useState('AAPL');
  const [timeframe, setTimeframe] = useState('1D');
  const [indicators, setIndicators] = useState<IndicatorInstance[]>([]);
  const [newlyAddedId, setNewlyAddedId] = useState<string | null>(null);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);

  const candles = generateCandles(activeSymbol, timeframe, 200);

  const addIndicator = (type: IndicatorType) => {
    const meta = getIndicatorMeta(type);
    if (!meta) return;
    const newInd: IndicatorInstance = {
      id: `${type}-${Date.now()}`,
      type,
      params: Object.fromEntries(meta.params.map((p) => [p.key, p.default])),
      color: meta.color,
      active: true,
    };
    setIndicators((prev) => [...prev, newInd]);
    setNewlyAddedId(newInd.id);
    setTimeout(() => setNewlyAddedId((cur) => (cur === newInd.id ? null : cur)), 2500);
  };

  const toggleIndicator = (id: string) => {
    setIndicators((prev) => prev.map((i) => (i.id === id ? { ...i, active: !i.active } : i)));
  };

  const removeIndicator = (id: string) => {
    setIndicators((prev) => prev.filter((i) => i.id !== id));
  };

  const updateParam = (id: string, key: string, value: number) => {
    setIndicators((prev) =>
      prev.map((i) => (i.id === id ? { ...i, params: { ...i.params, [key]: value } } : i)),
    );
  };

  const updateColor = (id: string, color: string) => {
    setIndicators((prev) => prev.map((i) => (i.id === id ? { ...i, color } : i)));
  };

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
            onCollapse={() => setLeftOpen(false)}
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

          <div className="flex items-center gap-1.5 ml-4">
            {(['1m', '5m', '15m', '1h', '4h', '1D', '1W'] as const).map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className="px-2 py-1 text-[11px] rounded transition font-medium"
                style={timeframe === tf
                  ? { background: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-text)' }
                  : { color: 'var(--text-secondary)' }}
              >
                {tf}
              </button>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-2">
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
            candles={candles}
            indicators={indicators}
            newlyAddedId={newlyAddedId}
            onAdd={addIndicator}
            onToggle={toggleIndicator}
            onRemove={removeIndicator}
            onParamChange={updateParam}
            onColorChange={updateColor}
          />
          {rightOpen && (
            <div className="w-72 shrink-0">
              <RightSidebar
                watchlist={watchlist}
                alerts={alerts}
                onAddAlert={addAlert}
                onRemoveAlert={removeAlert}
                onToggleAlert={toggleAlert}
                activeSymbol={activeSymbol}
                onCollapse={() => setRightOpen(false)}
              />
            </div>
          )}
        </div>
      </div>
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
