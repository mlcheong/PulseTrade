import { useEffect, useRef } from 'react';
import {
  createChart,
  ColorType,
  CrosshairMode,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  createSeriesMarkers,
  LineStyle,
  type IChartApi,
  type ISeriesApi,
  type LineData,
  type HistogramData,
  type Time,
} from 'lightweight-charts';
import type { Candle, Indicator } from '../lib/types';
import {
  sma,
  ema,
  bollinger,
  rsi,
  macd,
  findSupportResistance,
  trendline,
  detectCandlestickPatterns,
  multiTimeframe,
  INDICATOR_LIBRARY,
} from '../lib/indicators';
import { useTheme } from '../lib/theme';

const INDICATOR_META_MAP = Object.fromEntries(INDICATOR_LIBRARY.map((i) => [i.type, i]));

interface Props {
  candles: Candle[];
  indicators: Indicator[];
  symbol: string;
  onDropIndicator?: (type: Indicator['type']) => void;
  isDropTarget?: boolean;
}

function readVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export default function CandlestickChart({ candles, indicators, symbol, onDropIndicator, isDropTarget }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const overlayRefs = useRef<ISeriesApi<'Line'>[]>([]);
  const subPaneIndexRef = useRef<number | null>(null);
  const subSeriesRefs = useRef<ISeriesApi<'Line' | 'Histogram'>[]>([]);
  const markersRef = useRef<ReturnType<typeof createSeriesMarkers<Time>> | null>(null);
  const { theme } = useTheme();

  // Create chart + recreate on theme change
  useEffect(() => {
    if (!containerRef.current) return;
    const textColor = readVar('--text-secondary');
    const gridColor = readVar('--grid-line');
    const borderColor = readVar('--color-border');
    const crossColor = readVar('--text-tertiary');
    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: textColor || '#94a3b8',
        fontSize: 11,
        fontFamily: 'Inter, sans-serif',
      },
      grid: {
        vertLines: { color: gridColor || 'rgba(30,41,59,0.5)' },
        horzLines: { color: gridColor || 'rgba(30,41,59,0.5)' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: crossColor || '#475569', labelBackgroundColor: borderColor || '#1e293b' },
        horzLine: { color: crossColor || '#475569', labelBackgroundColor: borderColor || '#1e293b' },
      },
      rightPriceScale: { borderColor: borderColor || '#1e293b', scaleMargins: { top: 0.1, bottom: 0.25 } },
      timeScale: { borderColor: borderColor || '#1e293b', timeVisible: true, secondsVisible: false },
      autoSize: true,
    });
    chartRef.current = chart;

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#22c55e',
      downColor: '#ef4444',
      borderUpColor: '#22c55e',
      borderDownColor: '#ef4444',
      wickUpColor: '#22c55e',
      wickDownColor: '#ef4444',
    });
    mainSeriesRef.current = candleSeries;

    const volSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: 'vol',
    });
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
    volumeSeriesRef.current = volSeries;

    return () => {
      chart.remove();
      chartRef.current = null;
      mainSeriesRef.current = null;
      volumeSeriesRef.current = null;
      overlayRefs.current = [];
      subPaneIndexRef.current = null;
      subSeriesRefs.current = [];
      markersRef.current = null;
    };
  }, [theme]);

  useEffect(() => {
    if (!mainSeriesRef.current || !candles.length) return;
    mainSeriesRef.current.setData(
      candles.map((c) => ({ time: c.time as Time, open: c.open, high: c.high, low: c.low, close: c.close })),
    );
    if (volumeSeriesRef.current) {
      volumeSeriesRef.current.setData(
        candles.map((c) => ({
          time: c.time as Time,
          value: c.volume,
          color: c.close >= c.open ? 'rgba(34, 197, 94, 0.4)' : 'rgba(239, 68, 68, 0.4)',
        })) as HistogramData[],
      );
    }
    chartRef.current?.timeScale().fitContent();
  }, [candles]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !mainSeriesRef.current || !candles.length) return;

    for (const s of overlayRefs.current) {
      try { chart.removeSeries(s); } catch { /* noop */ }
    }
    overlayRefs.current = [];
    if (markersRef.current) {
      try { markersRef.current.setMarkers([]); } catch { /* noop */ }
      markersRef.current = null;
    }

    // Reset sub pane: remove its series (pane auto-removes when empty)
    for (const s of subSeriesRefs.current) {
      try { chart.removeSeries(s); } catch { /* noop */ }
    }
    subSeriesRefs.current = [];
    subPaneIndexRef.current = null;

    const needSubPane = indicators.some((i) => i.active && ['rsi', 'macd', 'volume'].includes(i.type));
    if (needSubPane) {
      const pane = chart.addPane(true);
      subPaneIndexRef.current = pane.paneIndex();
    }

    for (const ind of indicators) {
      if (!ind.active) continue;

      if (ind.type === 'sma') {
        const period = ind.params.period ?? 20;
        const vals = sma(candles, period);
        const line = chart.addSeries(LineSeries, { color: ind.color, lineWidth: 2, priceLineVisible: false, lastValueVisible: false });
        line.setData(vals.map((v, i) => v !== null ? { time: candles[i].time as Time, value: v } : null).filter(Boolean) as LineData[]);
        overlayRefs.current.push(line);
      } else if (ind.type === 'ema') {
        const period = ind.params.period ?? 12;
        const vals = ema(candles, period);
        const line = chart.addSeries(LineSeries, { color: ind.color, lineWidth: 2, priceLineVisible: false, lastValueVisible: false });
        line.setData(vals.map((v, i) => v !== null ? { time: candles[i].time as Time, value: v } : null).filter(Boolean) as LineData[]);
        overlayRefs.current.push(line);
      } else if (ind.type === 'bollinger') {
        const { mid, upper, lower } = bollinger(candles, ind.params.period ?? 20, ind.params.stdDev ?? 2);
        const up = chart.addSeries(LineSeries, { color: ind.color, lineWidth: 1, priceLineVisible: false, lastValueVisible: false });
        const lo = chart.addSeries(LineSeries, { color: ind.color, lineWidth: 1, priceLineVisible: false, lastValueVisible: false });
        const md = chart.addSeries(LineSeries, { color: ind.color, lineWidth: 1, lineStyle: LineStyle.Dashed, priceLineVisible: false, lastValueVisible: false });
        up.setData(upper.map((v, i) => v !== null ? { time: candles[i].time as Time, value: v } : null).filter(Boolean) as LineData[]);
        lo.setData(lower.map((v, i) => v !== null ? { time: candles[i].time as Time, value: v } : null).filter(Boolean) as LineData[]);
        md.setData(mid.map((v, i) => v !== null ? { time: candles[i].time as Time, value: v } : null).filter(Boolean) as LineData[]);
        overlayRefs.current.push(up, lo, md);
      } else if (ind.type === 'support_resistance') {
        const levels = findSupportResistance(candles, ind.params.lookback ?? 20);
        for (const l of levels) {
          const line = chart.addSeries(LineSeries, {
            color: l.type === 'support' ? '#22c55e' : '#ef4444',
            lineWidth: 1,
            lineStyle: LineStyle.Dotted,
            priceLineVisible: false,
            lastValueVisible: false,
          });
          line.setData(candles.map((c) => ({ time: c.time as Time, value: l.price })) as LineData[]);
          overlayRefs.current.push(line);
        }
      } else if (ind.type === 'trendline') {
        const { points } = trendline(candles, ind.params.period ?? 50);
        if (points.length) {
          const line = chart.addSeries(LineSeries, { color: ind.color, lineWidth: 2, priceLineVisible: false, lastValueVisible: false });
          line.setData(points.map((p) => ({ time: p.time as Time, value: p.value })) as LineData[]);
          overlayRefs.current.push(line);
        }
      } else if (ind.type === 'multi_timeframe') {
        const vals = multiTimeframe(candles, ind.params.htfPeriod ?? 50, ind.params.htfMultiplier ?? 4);
        const line = chart.addSeries(LineSeries, { color: ind.color, lineWidth: 2, priceLineVisible: false, lastValueVisible: false });
        line.setData(vals.map((v, i) => v !== null ? { time: candles[i].time as Time, value: v } : null).filter(Boolean) as LineData[]);
        overlayRefs.current.push(line);
      } else if (ind.type === 'candlestick_patterns') {
        const patterns = detectCandlestickPatterns(candles);
        const markers = patterns.slice(-20).map((p) => ({
          time: p.time as Time,
          position: p.type === 'bullish' ? 'belowBar' as const : 'aboveBar' as const,
          color: p.type === 'bullish' ? '#22c55e' : p.type === 'bearish' ? '#ef4444' : '#94a3b8',
          shape: p.type === 'bullish' ? 'arrowUp' as const : p.type === 'bearish' ? 'arrowDown' as const : 'circle' as const,
          text: p.pattern,
        }));
        if (mainSeriesRef.current) {
          markersRef.current = createSeriesMarkers(mainSeriesRef.current, markers as never);
        }
      } else if (ind.type === 'rsi' && subPaneIndexRef.current !== null) {
        const vals = rsi(candles, ind.params.period ?? 14);
        const line = chart.addSeries(LineSeries, { color: ind.color, lineWidth: 2, lastValueVisible: true }, subPaneIndexRef.current);
        line.setData(vals.map((v, i) => v !== null ? { time: candles[i].time as Time, value: v } : null).filter(Boolean) as LineData[]);
        subSeriesRefs.current.push(line);
      } else if (ind.type === 'macd' && subPaneIndexRef.current !== null) {
        const { macdLine, signalLine, histogram } = macd(candles, ind.params.fast ?? 12, ind.params.slow ?? 26, ind.params.signal ?? 9);
        const macdSer = chart.addSeries(LineSeries, { color: '#06b6d4', lineWidth: 2, lastValueVisible: false }, subPaneIndexRef.current);
        const sigSer = chart.addSeries(LineSeries, { color: '#f59e0b', lineWidth: 1, lastValueVisible: false }, subPaneIndexRef.current);
        const histSer = chart.addSeries(HistogramSeries, { lastValueVisible: false }, subPaneIndexRef.current);
        macdSer.setData(macdLine.map((v, i) => v !== null ? { time: candles[i].time as Time, value: v } : null).filter(Boolean) as LineData[]);
        sigSer.setData(signalLine.map((v, i) => v !== null ? { time: candles[i].time as Time, value: v } : null).filter(Boolean) as LineData[]);
        histSer.setData(histogram.map((v, i) => v !== null ? { time: candles[i].time as Time, value: v, color: v >= 0 ? 'rgba(34, 197, 94, 0.5)' : 'rgba(239, 68, 68, 0.5)' } : null).filter(Boolean) as HistogramData[]);
        subSeriesRefs.current.push(macdSer, sigSer, histSer);
      } else if (ind.type === 'volume' && subPaneIndexRef.current !== null) {
        const vol = chart.addSeries(HistogramSeries, { lastValueVisible: false }, subPaneIndexRef.current);
        vol.setData(candles.map((c) => ({ time: c.time as Time, value: c.volume, color: c.close >= c.open ? 'rgba(34, 197, 94, 0.5)' : 'rgba(239, 68, 68, 0.5)' })) as HistogramData[]);
        subSeriesRefs.current.push(vol);
      }
    }
  }, [candles, indicators]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full ${isDropTarget ? 'drop-target-active' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }}
      onDrop={(e) => {
        e.preventDefault();
        const type = e.dataTransfer.getData('indicator-type') as Indicator['type'];
        if (type && onDropIndicator) onDropIndicator(type);
      }}
    >
      <div className="absolute top-2 left-3 z-10 text-xs font-semibold pointer-events-none" style={{ color: 'var(--text-primary)' }}>
        {symbol}
      </div>
      {/* Indicator label tags */}
      <div className="absolute top-7 left-3 z-10 flex flex-wrap gap-1.5 pointer-events-none max-w-[70%]">
        {indicators.filter((i) => i.active).map((ind) => {
          const meta = INDICATOR_META_MAP[ind.type];
          const paramStr = meta?.params.map((p) => `${p.label}: ${ind.params[p.key] ?? p.default}`).join(' · ') || '';
          return (
            <span
              key={ind.id}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium"
              style={{
                background: 'color-mix(in srgb, ' + ind.color + ' 18%, transparent)',
                color: ind.color,
                border: '1px solid color-mix(in srgb, ' + ind.color + ' 35%, transparent)',
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: ind.color }} />
              {meta?.label ?? ind.type}
              {paramStr && <span style={{ opacity: 0.7 }}>{paramStr}</span>}
            </span>
          );
        })}
      </div>
    </div>
  );
}
