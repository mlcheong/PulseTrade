import type { Candle } from './types';

export type IndicatorType =
  | 'sma'
  | 'ema'
  | 'bollinger'
  | 'rsi'
  | 'macd'
  | 'vwap'
  | 'volume'
  | 'support_resistance'
  | 'trendline'
  | 'candlestick_patterns'
  | 'multi_timeframe';

export interface NumericParamSpec {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
  type?: 'number';
}

export interface OptionParamSpec {
  key: string;
  label: string;
  options: { value: string; label: string }[];
  default: string;
  type: 'select';
}

export type ParamSpec = NumericParamSpec | OptionParamSpec;

export interface IndicatorMeta {
  type: IndicatorType;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  overlay: boolean;
  pane: 'main' | 'sub';
  params: ParamSpec[];
}

export interface IndicatorInstance {
  id: string;
  type: IndicatorType;
  params: Record<string, number | string>;
  color: string;
  active: boolean;
}

export interface LinePoint {
  time: number;
  value: number;
}

export interface HistogramPoint {
  time: number;
  value: number;
  color?: string;
}

export interface IndicatorResult {
  lines: { name: string; color: string; data: LinePoint[] }[];
  histogram?: { color: string; data: HistogramPoint[] };
}

export const INDICATOR_LIBRARY: IndicatorMeta[] = [
  {
    type: 'sma',
    label: 'Simple Moving Average',
    shortLabel: 'SMA',
    description: 'Average closing price over a fixed lookback window. Smooths price to reveal trend direction.',
    color: '#3b82f6',
    overlay: true,
    pane: 'main',
    params: [{ key: 'period', label: 'Period', min: 2, max: 400, step: 1, default: 20 }],
  },
  {
    type: 'ema',
    label: 'Exponential Moving Average',
    shortLabel: 'EMA',
    description: 'Weighted moving average that reacts faster to recent prices. Good for dynamic trend detection.',
    color: '#f97316',
    overlay: true,
    pane: 'main',
    params: [{ key: 'period', label: 'Period', min: 2, max: 400, step: 1, default: 12 }],
  },
  {
    type: 'bollinger',
    label: 'Bollinger Bands',
    shortLabel: 'BB',
    description: 'SMA with upper/lower bands at N standard deviations. Identifies volatility expansion/contraction.',
    color: '#8b5cf6',
    overlay: true,
    pane: 'main',
    params: [
      { key: 'period', label: 'Period', min: 2, max: 200, step: 1, default: 20 },
      { key: 'stdDev', label: 'Std Dev', min: 0.5, max: 5, step: 0.1, default: 2 },
    ],
  },
  {
    type: 'rsi',
    label: 'Relative Strength Index',
    shortLabel: 'RSI',
    description: 'Momentum oscillator (0–100). Values <30 oversold, >70 overbought.',
    color: '#10b981',
    overlay: false,
    pane: 'sub',
    params: [
      { key: 'period', label: 'Period', min: 2, max: 100, step: 1, default: 14 },
      { key: 'overbought', label: 'Overbought', min: 50, max: 100, step: 1, default: 70 },
      { key: 'oversold', label: 'Oversold', min: 0, max: 50, step: 1, default: 30 },
      { key: 'maType', label: 'MA Type', type: 'select', default: 'wilder', options: [
        { value: 'sma', label: 'SMA' },
        { value: 'ema', label: 'EMA' },
        { value: 'wilder', label: "Wilder's" },
      ] },
    ],
  },
  {
    type: 'macd',
    label: 'MACD',
    shortLabel: 'MACD',
    description: 'Moving Average Convergence Divergence. Trend + momentum via fast/slow EMA spread.',
    color: '#ec4899',
    overlay: false,
    pane: 'sub',
    params: [
      { key: 'fast', label: 'Fast', min: 2, max: 100, step: 1, default: 12 },
      { key: 'slow', label: 'Slow', min: 3, max: 200, step: 1, default: 26 },
      { key: 'signal', label: 'Signal', min: 1, max: 100, step: 1, default: 9 },
    ],
  },
  {
    type: 'vwap',
    label: 'Volume Weighted Avg Price',
    shortLabel: 'VWAP',
    description: 'Rolling volume-weighted average price. Institutional benchmark for fair value.',
    color: '#06b6d4',
    overlay: true,
    pane: 'main',
    params: [{ key: 'period', label: 'Period', min: 2, max: 400, step: 1, default: 14 }],
  },
  {
    type: 'volume',
    label: 'Volume',
    shortLabel: 'VOL',
    description: 'Trade volume per bar. Confirms conviction behind price moves.',
    color: '#6366f1',
    overlay: false,
    pane: 'sub',
    params: [],
  },
  {
    type: 'support_resistance',
    label: 'Support / Resistance',
    shortLabel: 'S/R',
    description: 'Detects recent swing highs/lows as horizontal support and resistance zones.',
    color: '#f59e0b',
    overlay: true,
    pane: 'main',
    params: [{ key: 'lookback', label: 'Lookback', min: 5, max: 200, step: 1, default: 20 }],
  },
  {
    type: 'trendline',
    label: 'Trend Lines',
    shortLabel: 'TL',
    description: 'Linear regression trend line fitted to recent price action.',
    color: '#a855f7',
    overlay: true,
    pane: 'main',
    params: [{ key: 'period', label: 'Period', min: 10, max: 400, step: 1, default: 50 }],
  },
  {
    type: 'candlestick_patterns',
    label: 'Candlestick Patterns',
    shortLabel: 'PAT',
    description: 'Detects common candlestick patterns: doji, hammer, engulfing, shooting star, etc.',
    color: '#ef4444',
    overlay: true,
    pane: 'main',
    params: [],
  },
  {
    type: 'multi_timeframe',
    label: 'Multi-Timeframe SMA',
    shortLabel: 'MTF',
    description: 'Resamples to a higher timeframe and overlays its SMA for HTF bias.',
    color: '#14b8a6',
    overlay: true,
    pane: 'main',
    params: [
      { key: 'period', label: 'Period', min: 5, max: 400, step: 1, default: 50 },
      { key: 'factor', label: 'TF Factor', min: 2, max: 20, step: 1, default: 4 },
    ],
  },
];

export const INDICATOR_META_MAP: Record<IndicatorType, IndicatorMeta> =
  Object.fromEntries(INDICATOR_LIBRARY.map((m) => [m.type, m])) as Record<IndicatorType, IndicatorMeta>;

export function getIndicatorMeta(type: IndicatorType): IndicatorMeta | undefined {
  return INDICATOR_META_MAP[type];
}

// ---- Internal calculation helpers (operate on raw number[]) ----

function smaRaw(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

function emaRaw(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  const k = 2 / (period + 1);
  let prev: number | null = null;
  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) continue;
    if (prev === null) {
      let sum = 0;
      for (let j = i - period + 1; j <= i; j++) sum += values[j];
      prev = sum / period;
    } else {
      prev = values[i] * k + prev * (1 - k);
    }
    out[i] = prev;
  }
  return out;
}

function stdDevRaw(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  const smaArr = smaRaw(values, period);
  for (let i = period - 1; i < values.length; i++) {
    if (smaArr[i] === null) continue;
    let sqSum = 0;
    for (let j = i - period + 1; j <= i; j++) sqSum += (values[j] - (smaArr[i] as number)) ** 2;
    out[i] = Math.sqrt(sqSum / period);
  }
  return out;
}

function toLine(time: number[], arr: (number | null)[]): LinePoint[] {
  const pts: LinePoint[] = [];
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] !== null) pts.push({ time: time[i], value: arr[i] as number });
  }
  return pts;
}

// ---- Exported candle-based indicator functions ----

export function sma(candles: Candle[], period: number): (number | null)[] {
  return smaRaw(candles.map((c) => c.close), period);
}

export function ema(candles: Candle[], period: number): (number | null)[] {
  return emaRaw(candles.map((c) => c.close), period);
}

export function rsi(candles: Candle[], period: number, maType: string = 'wilder'): (number | null)[] {
  const closes = candles.map((c) => c.close);
  const out: (number | null)[] = new Array(candles.length).fill(null);
  const gains: number[] = [0];
  const losses: number[] = [0];
  for (let i = 1; i < closes.length; i++) {
    const change = closes[i] - closes[i - 1];
    gains.push(Math.max(0, change));
    losses.push(Math.max(0, -change));
  }

  if (maType === 'sma') {
    for (let i = period; i < closes.length; i++) {
      let sumGain = 0;
      let sumLoss = 0;
      for (let j = i - period + 1; j <= i; j++) {
        sumGain += gains[j];
        sumLoss += losses[j];
      }
      const avgGain = sumGain / period;
      const avgLoss = sumLoss / period;
      out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }
  } else if (maType === 'ema') {
    const k = 2 / (period + 1);
    let avgGain = 0;
    let avgLoss = 0;
    for (let i = 1; i <= period; i++) {
      avgGain += gains[i];
      avgLoss += losses[i];
    }
    avgGain /= period;
    avgLoss /= period;
    if (period < closes.length) {
      out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }
    for (let i = period + 1; i < closes.length; i++) {
      avgGain = gains[i] * k + avgGain * (1 - k);
      avgLoss = losses[i] * k + avgLoss * (1 - k);
      out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }
  } else {
    // Wilder's smoothing (default)
    let avgGain = 0;
    let avgLoss = 0;
    for (let i = 1; i <= period; i++) {
      avgGain += gains[i];
      avgLoss += losses[i];
    }
    avgGain /= period;
    avgLoss /= period;
    if (period < closes.length) {
      out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }
    for (let i = period + 1; i < closes.length; i++) {
      avgGain = (avgGain * (period - 1) + gains[i]) / period;
      avgLoss = (avgLoss * (period - 1) + losses[i]) / period;
      out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }
  }
  return out;
}

export function macd(
  candles: Candle[],
  fast: number,
  slow: number,
  signal: number,
): { macdLine: (number | null)[]; signalLine: (number | null)[] } {
  const closes = candles.map((c) => c.close);
  const emaFast = emaRaw(closes, fast);
  const emaSlow = emaRaw(closes, slow);
  const macdLine: (number | null)[] = closes.map((_, i) =>
    emaFast[i] !== null && emaSlow[i] !== null ? (emaFast[i] as number) - (emaSlow[i] as number) : null,
  );
  const validMacd = macdLine.map((v) => (v === null ? 0 : v));
  const signalLine = emaRaw(validMacd, signal);
  return { macdLine, signalLine };
}

export function bollinger(
  candles: Candle[],
  period: number,
  stdDev: number,
): { upper: (number | null)[]; mid: (number | null)[]; lower: (number | null)[] } {
  const closes = candles.map((c) => c.close);
  const mid = smaRaw(closes, period);
  const sdArr = stdDevRaw(closes, period);
  const upper: (number | null)[] = mid.map((m, i) =>
    m !== null && sdArr[i] !== null ? m + stdDev * (sdArr[i] as number) : null,
  );
  const lower: (number | null)[] = mid.map((m, i) =>
    m !== null && sdArr[i] !== null ? m - stdDev * (sdArr[i] as number) : null,
  );
  return { upper, mid, lower };
}

export function findSupportResistance(
  candles: Candle[],
  lookback: number,
): { type: 'support' | 'resistance'; price: number }[] {
  const levels: { type: 'support' | 'resistance'; price: number }[] = [];
  for (let i = lookback; i < candles.length - lookback; i++) {
    const window = candles.slice(i - lookback, i + lookback + 1);
    const highs = window.map((c) => c.high);
    const lows = window.map((c) => c.low);
    const maxHigh = Math.max(...highs);
    const minLow = Math.min(...lows);
    if (candles[i].high === maxHigh) {
      levels.push({ type: 'resistance', price: candles[i].high });
    }
    if (candles[i].low === minLow) {
      levels.push({ type: 'support', price: candles[i].low });
    }
  }
  return levels;
}

export function detectCandlestickPatterns(
  candles: Candle[],
): { pattern: string; index: number }[] {
  const patterns: { pattern: string; index: number }[] = [];
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const prev = candles[i - 1];
    const body = Math.abs(c.close - c.open);
    const range = c.high - c.low;
    const upperWick = c.high - Math.max(c.open, c.close);
    const lowerWick = Math.min(c.open, c.close) - c.low;

    if (range > 0 && body / range < 0.1) {
      patterns.push({ pattern: 'Doji', index: i });
    }
    if (lowerWick > body * 2 && c.close > c.open) {
      patterns.push({ pattern: 'Hammer', index: i });
    }
    if (upperWick > body * 2 && c.close < c.open) {
      patterns.push({ pattern: 'Shooting Star', index: i });
    }
    if (prev.close < prev.open && c.close > c.open && c.close > prev.open && c.open < prev.close) {
      patterns.push({ pattern: 'Bullish Engulfing', index: i });
    }
    if (prev.close > prev.open && c.close < c.open && c.close < prev.open && c.open > prev.close) {
      patterns.push({ pattern: 'Bearish Engulfing', index: i });
    }
  }
  return patterns;
}

export function multiTimeframe(
  candles: Candle[],
  period: number,
  factor: number,
): (number | null)[] {
  const out: (number | null)[] = new Array(candles.length).fill(null);
  const closes: number[] = [];
  for (let i = 0; i < candles.length; i++) {
    closes.push(candles[i].close);
    if (closes.length >= period * factor) {
      const slice = closes.slice(-period * factor);
      const smaVal = slice.reduce((a, b) => a + b, 0) / slice.length;
      out[i] = smaVal;
    }
  }
  return out;
}

// ---- computeIndicator (for chart rendering) ----

export function computeIndicator(
  ind: IndicatorInstance,
  candles: Candle[],
): IndicatorResult {
  const closes = candles.map((c) => c.close);
  const times = candles.map((c) => c.time);

  switch (ind.type) {
    case 'sma': {
      const p = Number(ind.params.period ?? 20);
      return { lines: [{ name: `SMA ${p}`, color: ind.color, data: toLine(times, smaRaw(closes, p)) }] };
    }
    case 'ema': {
      const p = Number(ind.params.period ?? 12);
      return { lines: [{ name: `EMA ${p}`, color: ind.color, data: toLine(times, emaRaw(closes, p)) }] };
    }
    case 'bollinger': {
      const p = Number(ind.params.period ?? 20);
      const sd = Number(ind.params.stdDev ?? 2);
      const mid = smaRaw(closes, p);
      const sdArr = stdDevRaw(closes, p);
      const upper: (number | null)[] = mid.map((m, i) => (m !== null && sdArr[i] !== null ? m + sd * (sdArr[i] as number) : null));
      const lower: (number | null)[] = mid.map((m, i) => (m !== null && sdArr[i] !== null ? m - sd * (sdArr[i] as number) : null));
      return {
        lines: [
          { name: `BB Upper ${p}`, color: ind.color, data: toLine(times, upper) },
          { name: `BB Mid ${p}`, color: '#94a3b8', data: toLine(times, mid) },
          { name: `BB Lower ${p}`, color: ind.color, data: toLine(times, lower) },
        ],
      };
    }
    case 'rsi': {
      const p = Number(ind.params.period ?? 14);
      const maType = String(ind.params.maType ?? 'wilder');
      const ob = Number(ind.params.overbought ?? 70);
      const os = Number(ind.params.oversold ?? 30);
      const rsiData = rsi(candles, p, maType);
      const obLine: LinePoint[] = times.map((t) => ({ time: t, value: ob }));
      const osLine: LinePoint[] = times.map((t) => ({ time: t, value: os }));
      return {
        lines: [
          { name: `RSI ${p}`, color: ind.color, data: toLine(times, rsiData) },
          { name: `Overbought ${ob}`, color: '#ef4444', data: obLine },
          { name: `Oversold ${os}`, color: '#10b981', data: osLine },
        ],
      };
    }
    case 'macd': {
      const fast = Number(ind.params.fast ?? 12);
      const slow = Number(ind.params.slow ?? 26);
      const signal = Number(ind.params.signal ?? 9);
      const { macdLine, signalLine } = macd(candles, fast, slow, signal);
      const hist: HistogramPoint[] = [];
      for (let i = 0; i < candles.length; i++) {
        if (macdLine[i] !== null && signalLine[i] !== null) {
          const v = (macdLine[i] as number) - (signalLine[i] as number);
          hist.push({ time: times[i], value: v, color: v >= 0 ? '#10b981' : '#ef4444' });
        }
      }
      return {
        lines: [
          { name: `MACD ${fast}/${slow}`, color: ind.color, data: toLine(times, macdLine) },
          { name: `Signal ${signal}`, color: '#f59e0b', data: toLine(times, signalLine) },
        ],
        histogram: { color: '#64748b', data: hist },
      };
    }
    case 'vwap': {
      const p = Number(ind.params.period ?? 14);
      const out: (number | null)[] = new Array(candles.length).fill(null);
      let sumPV = 0;
      let sumVol = 0;
      for (let i = 0; i < candles.length; i++) {
        const tp = (candles[i].high + candles[i].low + candles[i].close) / 3;
        sumPV += tp * candles[i].volume;
        sumVol += candles[i].volume;
        if (i >= p) {
          const oldTp = (candles[i - p].high + candles[i - p].low + candles[i - p].close) / 3;
          sumPV -= oldTp * candles[i - p].volume;
          sumVol -= candles[i - p].volume;
        }
        if (sumVol > 0 && i >= p - 1) out[i] = sumPV / sumVol;
      }
      return { lines: [{ name: `VWAP ${p}`, color: ind.color, data: toLine(times, out) }] };
    }
    case 'volume': {
      const hist: HistogramPoint[] = candles.map((c) => ({
        time: c.time,
        value: c.volume,
        color: c.close >= c.open ? '#10b981' : '#ef4444',
      }));
      return { lines: [], histogram: { color: '#64748b', data: hist } };
    }
    case 'support_resistance': {
      const levels = findSupportResistance(candles, Number(ind.params.lookback ?? 20));
      const lines = levels.map((l, idx) => ({
        name: `${l.type === 'support' ? 'Support' : 'Resistance'} ${idx + 1}`,
        color: l.type === 'support' ? '#10b981' : '#ef4444',
        data: candles.map((c) => ({ time: c.time, value: l.price })),
      }));
      return { lines };
    }
    case 'trendline': {
      const p = Number(ind.params.period ?? 50);
      const n = Math.min(p, candles.length);
      const slice = candles.slice(-n);
      const xs = slice.map((_, i) => i);
      const ys = slice.map((c) => c.close);
      const meanX = xs.reduce((a, b) => a + b, 0) / n;
      const meanY = ys.reduce((a, b) => a + b, 0) / n;
      let num = 0;
      let den = 0;
      for (let i = 0; i < n; i++) {
        num += (xs[i] - meanX) * (ys[i] - meanY);
        den += (xs[i] - meanX) ** 2;
      }
      const slope = den === 0 ? 0 : num / den;
      const intercept = meanY - slope * meanX;
      const data: LinePoint[] = slice.map((c, i) => ({ time: c.time, value: slope * i + intercept }));
      return { lines: [{ name: 'Trend Line', color: ind.color, data }] };
    }
    case 'candlestick_patterns': {
      const patterns = detectCandlestickPatterns(candles);
      const lines = patterns.map((p, idx) => ({
        name: `${p.pattern} ${idx + 1}`,
        color: '#ef4444',
        data: [{ time: candles[p.index].time, value: candles[p.index].high * 1.01 }],
      }));
      return { lines };
    }
    case 'multi_timeframe': {
      const period = Number(ind.params.period ?? 50);
      const factor = Number(ind.params.factor ?? 4);
      return { lines: [{ name: `MTF SMA ${period}x${factor}`, color: ind.color, data: toLine(times, multiTimeframe(candles, period, factor)) }] };
    }
    default:
      return { lines: [] };
  }
}
