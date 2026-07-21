export type IndicatorType =
  | 'sma'
  | 'ema'
  | 'bollinger'
  | 'rsi'
  | 'macd'
  | 'vwap';

export interface ParamSpec {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
}

export interface IndicatorMeta {
  type: IndicatorType;
  label: string;
  shortLabel: string;
  color: string;
  overlay: boolean; // true = drawn on main chart, false = separate pane
  params: ParamSpec[];
}

export interface IndicatorInstance {
  id: string;
  type: IndicatorType;
  params: Record<string, number>;
  color: string;
  active: boolean;
}

export interface Candle {
  time: number; // unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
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
    color: '#3b82f6',
    overlay: true,
    params: [{ key: 'period', label: 'Period', min: 2, max: 400, step: 1, default: 20 }],
  },
  {
    type: 'ema',
    label: 'Exponential Moving Average',
    shortLabel: 'EMA',
    color: '#f97316',
    overlay: true,
    params: [{ key: 'period', label: 'Period', min: 2, max: 400, step: 1, default: 12 }],
  },
  {
    type: 'bollinger',
    label: 'Bollinger Bands',
    shortLabel: 'BB',
    color: '#8b5cf6',
    overlay: true,
    params: [
      { key: 'period', label: 'Period', min: 2, max: 200, step: 1, default: 20 },
      { key: 'stdDev', label: 'Std Dev', min: 0.5, max: 5, step: 0.1, default: 2 },
    ],
  },
  {
    type: 'rsi',
    label: 'Relative Strength Index',
    shortLabel: 'RSI',
    color: '#10b981',
    overlay: false,
    params: [{ key: 'period', label: 'Period', min: 2, max: 100, step: 1, default: 14 }],
  },
  {
    type: 'macd',
    label: 'MACD',
    shortLabel: 'MACD',
    color: '#ec4899',
    overlay: false,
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
    color: '#06b6d4',
    overlay: true,
    params: [{ key: 'period', label: 'Period', min: 2, max: 400, step: 1, default: 14 }],
  },
];

export const INDICATOR_META_MAP: Record<IndicatorType, IndicatorMeta> =
  Object.fromEntries(INDICATOR_LIBRARY.map((m) => [m.type, m])) as Record<IndicatorType, IndicatorMeta>;

export function getIndicatorMeta(type: IndicatorType): IndicatorMeta | undefined {
  return INDICATOR_META_MAP[type];
}

// ---- Calculation helpers ----

function sma(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

function ema(values: number[], period: number): (number | null)[] {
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

function stdDev(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  const smaArr = sma(values, period);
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

export function computeIndicator(
  ind: IndicatorInstance,
  candles: Candle[],
): IndicatorResult {
  const closes = candles.map((c) => c.close);
  const times = candles.map((c) => c.time);

  switch (ind.type) {
    case 'sma': {
      const p = ind.params.period ?? 20;
      return { lines: [{ name: `SMA ${p}`, color: ind.color, data: toLine(times, sma(closes, p)) }] };
    }
    case 'ema': {
      const p = ind.params.period ?? 12;
      return { lines: [{ name: `EMA ${p}`, color: ind.color, data: toLine(times, ema(closes, p)) }] };
    }
    case 'bollinger': {
      const p = ind.params.period ?? 20;
      const sd = ind.params.stdDev ?? 2;
      const mid = sma(closes, p);
      const sdArr = stdDev(closes, p);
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
      const p = ind.params.period ?? 14;
      const rsiArr: (number | null)[] = new Array(candles.length).fill(null);
      let avgGain = 0;
      let avgLoss = 0;
      for (let i = 1; i < candles.length; i++) {
        const change = closes[i] - closes[i - 1];
        const gain = Math.max(0, change);
        const loss = Math.max(0, -change);
        if (i <= p) {
          avgGain += gain;
          avgLoss += loss;
          if (i === p) {
            avgGain /= p;
            avgLoss /= p;
            rsiArr[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
          }
        } else {
          avgGain = (avgGain * (p - 1) + gain) / p;
          avgLoss = (avgLoss * (p - 1) + loss) / p;
          rsiArr[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
        }
      }
      return { lines: [{ name: `RSI ${p}`, color: ind.color, data: toLine(times, rsiArr) }] };
    }
    case 'macd': {
      const fast = ind.params.fast ?? 12;
      const slow = ind.params.slow ?? 26;
      const signal = ind.params.signal ?? 9;
      const emaFast = ema(closes, fast);
      const emaSlow = ema(closes, slow);
      const macdLine: (number | null)[] = closes.map((_, i) =>
        emaFast[i] !== null && emaSlow[i] !== null ? (emaFast[i] as number) - (emaSlow[i] as number) : null,
      );
      const validMacd = macdLine.map((v) => (v === null ? 0 : v));
      const signalLine = ema(validMacd, signal);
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
      const p = ind.params.period ?? 14;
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
    default:
      return { lines: [] };
  }
}
