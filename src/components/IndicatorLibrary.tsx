import { INDICATOR_LIBRARY } from '../lib/indicators';

export default function IndicatorLibrary() {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1 px-1">
        Indicators
      </div>
      {INDICATOR_LIBRARY.map((meta) => (
        <div
          key={meta.type}
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData('indicator-type', meta.type);
            e.dataTransfer.effectAllowed = 'copy';
          }}
          className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-slate-800/60 border border-slate-700 hover:border-slate-500 hover:bg-slate-800 cursor-grab active:cursor-grabbing transition group"
        >
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ background: meta.color }}
          />
          <div className="flex flex-col min-w-0">
            <span className="text-sm text-slate-100 font-medium leading-tight">{meta.shortLabel}</span>
            <span className="text-[10px] text-slate-400 leading-tight truncate">{meta.label}</span>
          </div>
          <span className="ml-auto text-[9px] text-slate-500 group-hover:text-slate-300 transition">
            {meta.overlay ? 'overlay' : 'pane'}
          </span>
        </div>
      ))}
      <p className="text-[10px] text-slate-500 mt-2 px-1 leading-relaxed">
        Drag an indicator onto the chart to add it. Configure or remove it from the panel that appears.
      </p>
    </div>
  );
}
