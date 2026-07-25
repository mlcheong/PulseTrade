import { useState } from 'react';
import { LineChart, Sun, Moon, PanelLeft, PanelRight } from 'lucide-react';
import { AuthProvider, useAuth } from './lib/auth';
import { ThemeProvider, useTheme } from './lib/theme';
import AuthPage from './components/AuthPage';
import LeftSidebar from './components/LeftSidebar';
import RightSidebar from './components/RightSidebar';
import ChartArea from './components/ChartArea';
import { useWatchlist, useAlerts } from './lib/hooks';
import type { Category } from './lib/types';

function TradingApp() {
  const { user, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { items: watchlist, add: addToWatchlist, remove: removeFromWatchlist } = useWatchlist();
  const { alerts, add: addAlert, remove: removeAlert, toggle: toggleAlert } = useAlerts();

  const [activeSymbol, setActiveSymbol] = useState('AAPL');
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);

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
          <ChartArea onActiveSymbolChange={setActiveSymbol} />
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
