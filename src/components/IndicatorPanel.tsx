import { Eye, EyeOff, X, SlidersHorizontal } from 'lucide-react';
import type { IndicatorInstance } from '../lib/indicators';
import { INDICATOR_META_MAP } from '../lib/indicators';

interface Props {
  indicators: IndicatorInstance[];
  newlyAddedId: string | null;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  onParamChange: (id: string, key: string, value: number | string) => void;
  onColorChange: (id: string, color: string) => void;
}

const PRESET_COLORS = ['#3b82f6', '#f97316', '#8b5cf6', '#10b981', '#ec4899', '#06b6d4', '#f59e0b', '#ef4444'];

export default function IndicatorPanel({
  indicators,
  newlyAddedId,
  onToggle,
  onRemove,
  onParamChange,
  onColorChange,
}: Props) {
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-3 py-3 border-b border-slate-700">
        <SlidersHorizontal className="w-4 h-4 text-slate-300" />
        <span className="text-sm font-semibold text-slate-100">Indicator Settings</span>
        {indicators.length > 0 && (
          <span className="ml-auto text-[10px] text-slate-400 bg-slate-700/60 px-1.5 py-0.5 rounded">
            {indicators.length}
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-2">
        {indicators.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <SlidersHorizontal className="w-8 h-8 text-slate-600 mb-2" />
            <p className="text-xs text-slate-500 leading-relaxed">
              No indicators yet. Drag one from the left onto the chart to configure it here.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {indicators.map((ind) => {
              const meta = INDICATOR_META_MAP[ind.type];
              const isNew = newlyAddedId === ind.id;
              return (
                <div
                  key={ind.id}
                  className="rounded-lg border bg-slate-800/50 transition"
                  style={{
                    borderColor: isNew ? ind.color : '#334155',
                    boxShadow: isNew ? `0 0 0 1px ${ind.color}, 0 0 12px ${ind.color}55` : 'none',
                    opacity: ind.active ? 1 : 0.55,
                  }}
                >
                  {/* Header row */}
                  <div className="flex items-center gap-2 px-2.5 py-2">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: ind.color }} />
                    <span className="text-sm font-medium text-slate-100">{meta.shortLabel}</span>
                    <span className="text-[10px] text-slate-400">{meta.label}</span>
                    <div className="ml-auto flex items-center gap-0.5">
                      <button
                        onClick={() => onToggle(ind.id)}
                        className="p-1.5 rounded hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition"
                        title={ind.active ? 'Hide' : 'Show'}
                      >
                        {ind.active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        onClick={() => onRemove(ind.id)}
                        className="p-1.5 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition"
                        title="Remove"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Params */}
                  {meta.params.length > 0 && (
                    <div className="px-2.5 pb-2.5 flex flex-col gap-2">
                      <div className="flex flex-wrap gap-2">
                        {meta.params.map((p) => {
                          const val = ind.params[p.key] ?? p.default;
                          return (
                            <label key={p.key} className="flex flex-col gap-1 flex-1 min-w-[80px]">
                              <span className="text-[10px] text-slate-400 uppercase tracking-wide">{p.label}</span>
                              {p.type === 'select' ? (
                                <select
                                  value={String(val)}
                                  onChange={(e) => onParamChange(ind.id, p.key, e.target.value as any)}
                                  className="w-full px-2 py-1 text-sm bg-slate-900 border border-slate-600 rounded text-slate-100 focus:outline-none focus:border-slate-400 transition"
                                >
                                  {p.options.map((opt) => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  type="number"
                                  value={Number(val)}
                                  min={p.min}
                                  max={p.max}
                                  step={p.step}
                                  onChange={(e) => onParamChange(ind.id, p.key, +e.target.value)}
                                  className="w-full px-2 py-1 text-sm bg-slate-900 border border-slate-600 rounded text-slate-100 focus:outline-none focus:border-slate-400 transition"
                                />
                              )}
                            </label>
                          );
                        })}
                      </div>

                      {/* Color picker */}
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className="text-[10px] text-slate-400 uppercase tracking-wide">Color</span>
                        <div className="flex items-center gap-1">
                          {PRESET_COLORS.map((c) => (
                            <button
                              key={c}
                              onClick={() => onColorChange(ind.id, c)}
                              className="w-4 h-4 rounded-full border-2 transition"
                              style={{
                                background: c,
                                borderColor: ind.color === c ? '#fff' : 'transparent',
                              }}
                              title={c}
                            />
                          ))}
                          <input
                            type="color"
                            value={ind.color}
                            onChange={(e) => onColorChange(ind.id, e.target.value)}
                            className="w-5 h-5 rounded cursor-pointer bg-transparent border border-slate-600"
                            title="Custom color"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
