import { useEffect, useRef, useState } from 'react';
import { Square, Columns2, Rows2, LayoutGrid, Save } from 'lucide-react';
import ChartPane from './ChartPane';
import type { ChartConfig, ChartLayout, ChartPaneState } from '../lib/types';

type Layout = 'single' | 'splitV' | 'splitH' | 'quadrant';

const LAYOUTS: { id: Layout; label: string; icon: typeof Square }[] = [
  { id: 'single',   label: 'Single',   icon: Square },
  { id: 'splitV',   label: 'Split V',  icon: Columns2 },
  { id: 'splitH',   label: 'Split H',  icon: Rows2 },
  { id: 'quadrant', label: 'Quadrant', icon: LayoutGrid },
];

const DEFAULT_SYMBOLS = ['AAPL', 'BTC-USD', 'EUR-USD', 'ETH-USD'];

interface Props {
  onActiveSymbolChange?: (symbol: string) => void;
  onTimeframeChange?: (timeframe: string) => void;
  layouts: ChartLayout[];
  onSaveLayout: (name: string, config: Record<string, unknown>) => void;
  quoteTick: number;
}

export default function ChartArea({ onActiveSymbolChange, onTimeframeChange, layouts, onSaveLayout, quoteTick }: Props) {
  const [layout, setLayout] = useState<Layout>('single');
  const [activePane, setActivePane] = useState(0);
  const [restoreKey, setRestoreKey] = useState(0);
  const [layoutName, setLayoutName] = useState('');
  const paneInitRef = useRef<ChartPaneState[] | null>(null);
  const paneStatesRef = useRef<Record<number, ChartPaneState>>({});
  const restoredRef = useRef(false);

  // Restore the most recent saved layout once it loads
  useEffect(() => {
    if (restoredRef.current || layouts.length === 0) return;
    const cfg = layouts[0].config as unknown as ChartConfig;
    if (!cfg || typeof cfg.layout !== 'string' || !Array.isArray(cfg.panes)) return;
    paneInitRef.current = cfg.panes;
    paneStatesRef.current = {};
    setLayout(cfg.layout as Layout);
    setActivePane(0);
    setRestoreKey((k) => k + 1);
    restoredRef.current = true;
  }, [layouts]);

  // Initial props only apply on first mount of a pane
  useEffect(() => {
    paneInitRef.current = null;
  }, [restoreKey]);

  const handlePaneState = (index: number) => (state: ChartPaneState) => {
    paneStatesRef.current[index] = state;
  };

  const saveCurrentLayout = () => {
    const name = layoutName.trim() || `Layout ${new Date().toLocaleDateString()}`;
    const panes = Object.entries(paneStatesRef.current)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([, s]) => s);
    onSaveLayout(name, { layout, panes });
    setLayoutName('');
  };

  const handleFocus = (index: number) => {
    setActivePane(index);
    onActiveSymbolChange?.(DEFAULT_SYMBOLS[index]);
  };

  const pane = (index: number, compact = false) => {
    const init = paneInitRef.current?.[index];
    return (
      <ChartPane
        key={`r${restoreKey}-${layout}-${index}`}
        initialSymbol={init?.symbol ?? DEFAULT_SYMBOLS[index]}
        initialTimeframe={init?.timeframe}
        initialIndicators={init?.indicators}
        isActive={activePane === index}
        onFocus={() => handleFocus(index)}
        onTimeframeChange={onTimeframeChange}
        onStateChange={handlePaneState(index)}
        quoteTick={quoteTick}
        compact={compact}
      />
    );
  };

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Layout toolbar */}
      <div
        className="flex items-center gap-1 px-3 h-9 shrink-0"
        style={{ background: 'var(--color-panel)', borderBottom: '1px solid var(--color-border)' }}
      >
        {LAYOUTS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => { setLayout(id); setActivePane(0); }}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs rounded transition font-medium"
            style={layout === id
              ? { background: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-text)' }
              : { color: 'var(--text-secondary)' }}
            title={label}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
        <span className="ml-3 text-[10px] hidden md:inline" style={{ color: 'var(--text-tertiary)' }}>
          Drop indicators from the left Indicators tab onto any chart.
        </span>

        <div className="ml-auto flex items-center gap-1.5">
          <input
            value={layoutName}
            onChange={(e) => setLayoutName(e.target.value)}
            placeholder="Layout name..."
            className="w-32 bg-input border border-border-base rounded px-2 py-1 text-[10px] focus:outline-none focus:border-primary transition"
            style={{ color: 'var(--text-primary)' }}
          />
          <button
            onClick={saveCurrentLayout}
            className="flex items-center gap-1 px-2 py-1 text-[10px] font-medium rounded transition"
            style={{ background: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-text)' }}
            title="Save current chart layout"
          >
            <Save className="w-3 h-3" /> Save Layout
          </button>
        </div>
      </div>

      {/* Chart grid */}
      <div className="flex-1 min-h-0 p-1 gap-1" style={{ background: 'var(--color-app)' }}>
        {layout === 'single' && (
          <div className="h-full">{pane(0)}</div>
        )}

        {layout === 'splitV' && (
          <div className="flex gap-1 h-full">
            <div className="flex-1 min-w-0">{pane(0, true)}</div>
            <div className="flex-1 min-w-0">{pane(1, true)}</div>
          </div>
        )}

        {layout === 'splitH' && (
          <div className="flex flex-col gap-1 h-full">
            <div className="flex-1 min-h-0">{pane(0, true)}</div>
            <div className="flex-1 min-h-0">{pane(1, true)}</div>
          </div>
        )}

        {layout === 'quadrant' && (
          <div className="grid grid-cols-2 grid-rows-2 gap-1 h-full">
            {pane(0, true)}
            {pane(1, true)}
            {pane(2, true)}
            {pane(3, true)}
          </div>
        )}
      </div>
    </div>
  );
}
