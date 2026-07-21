import { useState } from 'react';
import IndicatorLibrary from './components/IndicatorLibrary';
import ChartArea from './components/ChartArea';
import { generateSampleData } from './lib/sampleData';
import type { IndicatorInstance, IndicatorType } from './lib/indicators';
import { getIndicatorMeta } from './lib/indicators';

export default function App() {
  const [candles] = useState(() => generateSampleData(200));
  const [indicators, setIndicators] = useState<IndicatorInstance[]>([]);
  const [newlyAddedId, setNewlyAddedId] = useState<string | null>(null);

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

  return (
    <div className="flex h-screen w-screen bg-slate-900 text-slate-100 overflow-hidden">
      {/* Left sidebar - indicator library */}
      <aside className="w-56 shrink-0 border-r border-slate-700 bg-slate-800/40 p-3 overflow-y-auto">
        <div className="flex items-center gap-2 mb-3 px-1">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center">
            <span className="text-white font-bold text-sm">T</span>
          </div>
          <span className="text-sm font-bold">TA Builder</span>
        </div>
        <IndicatorLibrary />
      </aside>

      {/* Main chart area */}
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
    </div>
  );
}
