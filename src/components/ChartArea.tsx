import { useMemo, useState } from 'react';
import type { Candle } from '../lib/types';
import type { IndicatorInstance, IndicatorType } from '../lib/indicators';
import CandlestickChartView from './CandlestickChart';
import IndicatorPanel from './IndicatorPanel';

interface Props {
  candles: Candle[];
  indicators: IndicatorInstance[];
  newlyAddedId: string | null;
  onAdd: (type: IndicatorType) => void;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  onParamChange: (id: string, key: string, value: number) => void;
  onColorChange: (id: string, color: string) => void;
}

export default function ChartArea({
  candles,
  indicators,
  newlyAddedId,
  onAdd,
  onToggle,
  onRemove,
  onParamChange,
  onColorChange,
}: Props) {
  const [showPanel, setShowPanel] = useState(true);

  const symbol = 'AAPL';

  const stats = useMemo(() => {
    if (candles.length === 0) return null;
    const last = candles[candles.length - 1];
    const prev = candles[candles.length - 2];
    const change = last.close - prev.close;
    const pct = (change / prev.close) * 100;
    return { last, change, pct };
  }, [candles]);

  return (
    <div className="flex flex-1 min-h-0">
      {/* Chart column */}
      <div className="flex flex-col flex-1 min-w-0">
        {/* Header bar */}
        <div className="flex items-center gap-3 px-4 py-2.5 border-b border-slate-700 bg-slate-800/50">
          <span className="text-lg font-bold text-slate-100">{symbol}</span>
          {stats && (
            <>
              <span className="text-sm text-slate-300">${stats.last.close.toFixed(2)}</span>
              <span
                className={`text-sm font-medium ${stats.change >= 0 ? 'text-green-400' : 'text-red-400'}`}
              >
                {stats.change >= 0 ? '+' : ''}{stats.change.toFixed(2)} ({stats.pct >= 0 ? '+' : ''}{stats.pct.toFixed(2)}%)
              </span>
            </>
          )}
          <span className="text-[10px] text-slate-500 ml-1">1D</span>
          <button
            onClick={() => setShowPanel((v) => !v)}
            className="ml-auto px-2.5 py-1 text-xs rounded border border-slate-600 text-slate-300 hover:bg-slate-700 transition"
          >
            {showPanel ? 'Hide Panel' : 'Show Panel'}
          </button>
        </div>

        {/* Chart */}
        <div className="flex-1 min-h-0 relative">
          <CandlestickChartView
            candles={candles}
            indicators={indicators}
            onDropIndicator={onAdd}
            newlyAddedId={newlyAddedId}
          />
        </div>
      </div>

      {/* Settings panel */}
      {showPanel && (
        <div className="w-72 shrink-0 border-l border-slate-700 bg-slate-800/40">
          <IndicatorPanel
            indicators={indicators}
            newlyAddedId={newlyAddedId}
            onToggle={onToggle}
            onRemove={onRemove}
            onParamChange={onParamChange}
            onColorChange={onColorChange}
          />
        </div>
      )}
    </div>
  );
}
