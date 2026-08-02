import { useEffect, useRef } from 'react';
import {
  createChart,
  ColorType,
  CrosshairMode,
  type IChartApi,
  type ISeriesApi,
  type LineData,
  type HistogramData,
  type Time,
} from 'lightweight-charts';
import type { Candle } from '../lib/types';
import type { IndicatorInstance, IndicatorResult } from '../lib/indicators';
import { computeIndicator, INDICATOR_META_MAP } from '../lib/indicators';

interface Props {
  candles: Candle[];
  indicators: IndicatorInstance[];
  onDropIndicator: (type: IndicatorInstance['type'], preConfig?: { params: Record<string, number | string>; color: string }) => void;
  newlyAddedId: string | null;
}

interface PaneState {
  chart: IChartApi;
  overlaySeries: ISeriesApi<'Line'>[];
  subChart?: IChartApi;
  subSeries?: ISeriesApi<'Line'>[];
  subHist?: ISeriesApi<'Histogram'>;
}

export default function CandlestickChart({ candles, indicators, onDropIndicator, newlyAddedId }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mainChartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const paneStatesRef = useRef<Map<string, PaneState>>(new Map());
  void newlyAddedId;

  // Create main chart once
  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: '#0f172a' },
        textColor: '#cbd5e1',
      },
      grid: {
        vertLines: { color: '#1e293b' },
        horzLines: { color: '#1e293b' },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: '#334155' },
      timeScale: { borderColor: '#334155', timeVisible: false },
      width: containerRef.current.clientWidth,
      height: containerRef.current.clientHeight,
    });
    mainChartRef.current = chart;

    const candleSeries = chart.addCandlestickSeries({
      upColor: '#22c55e',
      downColor: '#ef4444',
      borderVisible: false,
      wickUpColor: '#22c55e',
      wickDownColor: '#ef4444',
    });
    candleSeriesRef.current = candleSeries;

    const handleResize = () => {
      if (containerRef.current && mainChartRef.current) {
        mainChartRef.current.applyOptions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
      mainChartRef.current = null;
      candleSeriesRef.current = null;
      paneStatesRef.current.clear();
    };
  }, []);

  // Update candle data
  useEffect(() => {
    if (!candleSeriesRef.current || candles.length === 0) return;
    candleSeriesRef.current.setData(
      candles.map((c) => ({
        time: c.time as Time,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      })),
    );
  }, [candles]);

  // Recompute and render indicators
  useEffect(() => {
    const chart = mainChartRef.current;
    if (!chart || candles.length === 0) return;

    // Clear previous series
    paneStatesRef.current.forEach((ps) => {
      ps.overlaySeries.forEach((s) => {
        try { chart.removeSeries(s); } catch { /* already removed */ }
      });
      ps.subChart?.remove();
    });
    paneStatesRef.current.clear();

    const activeIndicators = indicators.filter((i) => i.active);

    activeIndicators.forEach((ind) => {
      const meta = INDICATOR_META_MAP[ind.type];
      const result: IndicatorResult = computeIndicator(ind, candles);

      if (meta.overlay) {
        // Draw on main chart
        const overlaySeries: ISeriesApi<'Line'>[] = [];
        result.lines.forEach((line) => {
          const series = chart.addLineSeries({
            color: line.color,
            lineWidth: 2,
            priceLineVisible: false,
            lastValueVisible: false,
          });
          series.setData(line.data.map((d) => ({ time: d.time as Time, value: d.value } as LineData)));
          overlaySeries.push(series);
        });
        paneStatesRef.current.set(ind.id, { chart, overlaySeries });
      } else {
        // Separate pane below main chart
        // For simplicity, we draw sub-chart indicators as overlay lines on main chart
        // with a separate price scale. lightweight-charts v4 supports separate panes
        // via addLineSeries with a different priceScaleId.
        const subSeries: ISeriesApi<'Line'>[] = [];
        result.lines.forEach((line) => {
          const series = chart.addLineSeries({
            color: line.color,
            lineWidth: 2,
            priceScaleId: 'sub',
            priceLineVisible: false,
            lastValueVisible: false,
          });
          series.setData(line.data.map((d) => ({ time: d.time as Time, value: d.value } as LineData)));
          subSeries.push(series);
        });
        chart.priceScale('sub').applyOptions({
          scaleMargins: { top: 0.75, bottom: 0 },
        });

        let subHist: ISeriesApi<'Histogram'> | undefined;
        if (result.histogram) {
          subHist = chart.addHistogramSeries({
            priceScaleId: 'sub',
            priceLineVisible: false,
            lastValueVisible: false,
          });
          subHist.setData(
            result.histogram.data.map((d) => ({
              time: d.time as Time,
              value: d.value,
              color: d.color,
            } as HistogramData)),
          );
        }

        paneStatesRef.current.set(ind.id, { chart, overlaySeries: [], subSeries, subHist });
      }
    });
  }, [candles, indicators]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full"
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        (e.currentTarget as HTMLDivElement).classList.add('chart-drop-active');
      }}
      onDragLeave={(e) => {
        (e.currentTarget as HTMLDivElement).classList.remove('chart-drop-active');
      }}
      onDrop={(e) => {
        e.preventDefault();
        (e.currentTarget as HTMLDivElement).classList.remove('chart-drop-active');
        const type = e.dataTransfer.getData('indicator-type') as IndicatorInstance['type'];
        const paramsJson = e.dataTransfer.getData('indicator-params');
        if (type) {
          if (paramsJson) {
            try {
              const pre = JSON.parse(paramsJson);
              onDropIndicator(type, { params: pre.params, color: pre.color });
            } catch {
              onDropIndicator(type);
            }
          } else {
            onDropIndicator(type);
          }
        }
      }}
    >
      {/* Indicator label tags overlay */}
      <div className="absolute top-2 left-3 z-10 flex flex-wrap gap-1.5 pointer-events-none max-w-[75%]">
        {indicators.filter((i) => i.active).map((ind) => {
          const meta = INDICATOR_META_MAP[ind.type];
          const paramStr = meta.params
            .map((p) => `${p.label}: ${ind.params[p.key] ?? p.default}`)
            .join(' · ');
          return (
            <span
              key={ind.id}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium"
              style={{
                background: `color-mix(in srgb, ${ind.color} 18%, transparent)`,
                color: ind.color,
                border: `1px solid color-mix(in srgb, ${ind.color} 35%, transparent)`,
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: ind.color }} />
              {meta.shortLabel}
              <span style={{ opacity: 0.7 }}>{paramStr}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
