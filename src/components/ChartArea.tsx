import { useState } from 'react';
import { Square, Columns2, Rows2, LayoutGrid } from 'lucide-react';
import ChartPane from './ChartPane';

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
}

export default function ChartArea({ onActiveSymbolChange, onTimeframeChange }: Props) {
  const [layout, setLayout] = useState<Layout>('single');
  const [activePane, setActivePane] = useState(0);

  const handleFocus = (index: number) => {
    setActivePane(index);
    onActiveSymbolChange?.(DEFAULT_SYMBOLS[index]);
  };

  const pane = (index: number, compact = false) => (
    <ChartPane
      key={`${layout}-${index}`}
      initialSymbol={DEFAULT_SYMBOLS[index]}
      isActive={activePane === index}
      onFocus={() => handleFocus(index)}
      onTimeframeChange={onTimeframeChange}
      compact={compact}
    />
  );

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
