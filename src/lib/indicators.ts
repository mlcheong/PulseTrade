import type { Candle, IndicatorMeta, IndicatorType } from './types';

export const INDICATOR_LIBRARY: IndicatorMeta[] = [
  {
    type: 'sma',
    label: 'Simple Moving Average',
    description: 'Average price over N periods. Trend-following baseline.',
    params: [{ key: 'period', label: 'Period', default: 20, min: 2, max: 200, step: 1 }],
    pane: 'main',
    color: '#3b82f6',
  },
  {
    type: 'ema',
    label: 'Exponential Moving Average',
    description: 'Weighted average favoring recent prices. Faster trend response.',
    params: [{ key: 'period', label: 'Period', default: 12, min: 2, max: 200, step: 1 }],
    pane: 'main',
    color: '#f59e0b',
  },
  {
    type: 'bollinger',
    label: 'Bollinger Bands',
    description: 'SMA with ±2 standard deviation bands. Volatility envelope.',
    params: [
      { key: 'period', label: 'Period', default: 20, min: 5, max: 100, step: 1 },
      { key: 'stdDev', label: 'Std Dev', default: 2, min: 1, max: 4, step: 0.1 },
    ],
    pane: 'main',
    color: '#8b5cf6',
  },
  {
    type: 'rsi',
    label: 'Relative Strength Index',
    description: 'Momentum oscillator 0-100. Overbought >70, oversold <30.',
    params: [{ key: 'period', label: 'Period', default: 14, min: 2, max: 50, step: 1 }],
    pane: 'sub',
    color: '#ec4899',
  },
  {
    type: 'macd',
    label: 'MACD',
    description: 'Moving Average Convergence Divergence. Trend + momentum.',
    params: [
      { key: 'fast', label: 'Fast', default: 12, min: 2, max: 50, step: 1 },
      { key: 'slow', label: 'Slow', default: 26, min: 5, max: 100, step: 1 },
      { key: 'signal', label: 'Signal', default: 9, min: 2, max: 50, step: 1 },
    ],
    pane: 'sub',
    color: '#06b6d4',
  },
  {
    type: 'volume',
    label: 'Volume',
    description: 'Trading volume bars colored by candle direction.',
    params: [],
    pane: 'sub',
    color: '#64748b',
  },
  {
    type: 'support_resistance',
    label: 'Support / Resistance',
    description: 'Auto-detected swing highs and lows as horizontal levels.',
    params: [{ key: 'lookback', label: 'Lookback', default: 20, min: 5, max: 100, step: 1 }],
    pane: 'main',
    color: '#fbbf24',
  },
  {
    type: 'trendline',
    label: 'Trendlines',
    description: 'Linear regression channel fitted to recent price action.',
    params: [{ key: 'period', label: 'Period', default: 50, min: 10, max: 200, step: 1 }],
    pane: 'main',
    color: '#10b981',
  },
  {
    type: 'candlestick_patterns',
    label: 'Candlestick Patterns',
    description: 'Detects Doji, Hammer, Engulfing, Shooting Star and more.',
    params: [],
    pane: 'main',
    color: '#ef4444',
  },
  {
    type: 'multi_timeframe',
    label: 'Multi-Timeframe Structure',
    description: 'Overlays higher-timeframe SMA to show HTF trend bias.',
    params: [
      { key: 'htfPeriod', label: 'HTF Period', default: 50, min: 10, max: 300, step: 1 },
      { key: 'htfMultiplier', label: 'HTF Mult', default: 4, min: 2, max: 24, step: 1 },
    ],
    pane: 'main',
    color: '#a78bfa',
  },
];

export function sma(candles: Candle[], period: number): (number | null)[] {
  const out: (number | null)[] = [];
  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += candles[i].close;
    if (i >= period) sum -= candles[i - period].close;
    out.push(i >= period - 1 ? sum / period : null);
  }
  return out;
}

export function ema(candles: Candle[], period: number): (number | null)[] {
  const out: (number | null)[] = [];
  const k = 2 / (period + 1);
  let prev: number | null = null;
  for (let i = 0; i < candles.length; i++) {
    if (i < period - 1) {
      out.push(null);
      continue;
    }
    if (prev === null) {
      let sum = 0;
      for (let j = i - period + 1; j <= i; j++) sum += candles[j].close;
      prev = sum / period;
    } else {
      prev = candles[i].close * k + prev * (1 - k);
    }
    out.push(prev);
  }
  return out;
}

export function bollinger(candles: Candle[], period: number, stdDev: number) {
  const mid = sma(candles, period);
  const upper: (number | null)[] = [];
  const lower: (number | null)[] = [];
  for (let i = 0; i < candles.length; i++) {
    if (i < period - 1) {
      upper.push(null);
      lower.push(null);
      continue;
    }
    const slice = candles.slice(i - period + 1, i + 1).map((c) => c.close);
    const mean = mid[i] as number;
    const variance = slice.reduce((a, c) => a + (c - mean) ** 2, 0) / period;
    const sd = Math.sqrt(variance);
    upper.push(mean + sd * stdDev);
    lower.push(mean - sd * stdDev);
  }
  return { mid, upper, lower };
}

export function rsi(candles: Candle[], period: number): (number | null)[] {
  const out: (number | null)[] = [];
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 0; i < candles.length; i++) {
    if (i === 0) {
      out.push(null);
      continue;
    }
    const change = candles[i].close - candles[i - 1].close;
    const gain = Math.max(0, change);
    const loss = Math.max(0, -change);
    if (i <= period) {
      avgGain += gain;
      avgLoss += loss;
      if (i === period) {
        avgGain /= period;
        avgLoss /= period;
        const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
        out.push(100 - 100 / (1 + rs));
      } else {
        out.push(null);
      }
    } else {
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
      const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      out.push(100 - 100 / (1 + rs));
    }
  }
  return out;
}

export function macd(candles: Candle[], fast: number, slow: number, signal: number) {
  const emaFast = ema(candles, fast);
  const emaSlow = ema(candles, slow);
  const macdLine: (number | null)[] = candles.map((_, i) =>
    emaFast[i] !== null && emaSlow[i] !== null ? (emaFast[i] as number) - (emaSlow[i] as number) : null,
  );
  const macdCandles: Candle[] = macdLine.map((v, i) => ({
    time: candles[i].time,
    open: v ?? 0,
    high: v ?? 0,
    low: v ?? 0,
    close: v ?? 0,
    volume: 0,
  }));
  const signalLine = ema(macdCandles.filter((_, i) => macdLine[i] !== null), signal);
  const signalAligned: (number | null)[] = [];
  let sigIdx = 0;
  for (let i = 0; i < macdLine.length; i++) {
    if (macdLine[i] === null) {
      signalAligned.push(null);
    } else {
      signalAligned.push(signalLine[sigIdx] ?? null);
      sigIdx++;
    }
  }
  const histogram: (number | null)[] = macdLine.map((v, i) =>
    v !== null && signalAligned[i] !== null ? v - (signalAligned[i] as number) : null,
  );
  return { macdLine, signalLine: signalAligned, histogram };
}

export function findSupportResistance(candles: Candle[], lookback: number) {
  const levels: { price: number; type: 'support' | 'resistance'; index: number }[] = [];
  for (let i = lookback; i < candles.length - lookback; i++) {
    const slice = candles.slice(i - lookback, i + lookback + 1);
    const high = Math.max(...slice.map((c) => c.high));
    const low = Math.min(...slice.map((c) => c.low));
    if (candles[i].high === high) levels.push({ price: candles[i].high, type: 'resistance', index: i });
    if (candles[i].low === low) levels.push({ price: candles[i].low, type: 'support', index: i });
  }
  // Deduplicate close levels
  const merged: { price: number; type: 'support' | 'resistance'; index: number }[] = [];
  for (const l of levels) {
    const existing = merged.find((m) => m.type === l.type && Math.abs(m.price - l.price) / l.price < 0.003);
    if (!existing) merged.push(l);
  }
  return merged.slice(-8);
}

export function trendline(candles: Candle[], period: number) {
  if (candles.length < period) return { slope: 0, intercept: 0, points: [] as { time: number; value: number }[] };
  const slice = candles.slice(-period);
  const n = slice.length;
  const xs = slice.map((_, i) => i);
  const ys = slice.map((c) => c.close);
  const sumX = xs.reduce((a, b) => a + b, 0);
  const sumY = ys.reduce((a, b) => a + b, 0);
  const sumXY = xs.reduce((a, b, i) => a + b * ys[i], 0);
  const sumX2 = xs.reduce((a, b) => a + b * b, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX || 1);
  const intercept = (sumY - slope * sumX) / n;
  const points = slice.map((c, i) => ({ time: c.time, value: slope * i + intercept }));
  return { slope, intercept, points };
}

export interface CandlePattern {
  index: number;
  time: number;
  pattern: string;
  type: 'bullish' | 'bearish' | 'neutral';
}

export function detectCandlestickPatterns(candles: Candle[]): CandlePattern[] {
  const patterns: CandlePattern[] = [];
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const p = candles[i - 1];
    const body = Math.abs(c.open - c.close);
    const range = c.high - c.low || 0.0001;
    const upperWick = c.high - Math.max(c.open, c.close);
    const lowerWick = Math.min(c.open, c.close) - c.low;
    const bodyPct = body / range;

    // Doji
    if (bodyPct < 0.05) {
      patterns.push({ index: i, time: c.time, pattern: 'Doji', type: 'neutral' });
    }
    // Hammer
    if (lowerWick > body * 2 && upperWick < body * 0.6 && c.close > c.open) {
      patterns.push({ index: i, time: c.time, pattern: 'Hammer', type: 'bullish' });
    }
    // Shooting Star
    if (upperWick > body * 2 && lowerWick < body * 0.6 && c.close < c.open) {
      patterns.push({ index: i, time: c.time, pattern: 'Shooting Star', type: 'bearish' });
    }
    // Bullish Engulfing
    if (p.close < p.open && c.close > c.open && c.close > p.open && c.open < p.close) {
      patterns.push({ index: i, time: c.time, pattern: 'Bullish Engulfing', type: 'bullish' });
    }
    // Bearish Engulfing
    if (p.close > p.open && c.close < c.open && c.close < p.open && c.open > p.close) {
      patterns.push({ index: i, time: c.time, pattern: 'Bearish Engulfing', type: 'bearish' });
    }
  }
  return patterns;
}

export function multiTimeframe(candles: Candle[], htfPeriod: number, htfMult: number) {
  // Resample to higher timeframe by averaging closes in groups of htfMult
  const resampled: Candle[] = [];
  for (let i = 0; i < candles.length; i += htfMult) {
    const group = candles.slice(i, i + htfMult);
    if (!group.length) break;
    resampled.push({
      time: group[0].time,
      open: group[0].open,
      high: Math.max(...group.map((c) => c.high)),
      low: Math.min(...group.map((c) => c.low)),
      close: group[group.length - 1].close,
      volume: group.reduce((a, c) => a + c.volume, 0),
    });
  }
  const htfSma = sma(resampled, htfPeriod);
  // Map back to original timeframe by repeating each HTF value across htfMult candles
  const out: (number | null)[] = [];
  let htfIdx = 0;
  for (let i = 0; i < candles.length; i++) {
    if (i > 0 && i % htfMult === 0) htfIdx++;
    out.push(htfSma[htfIdx] ?? null);
  }
  return out;
}

export function getIndicatorMeta(type: IndicatorType): IndicatorMeta | undefined {
  return INDICATOR_LIBRARY.find((i) => i.type === type);
}
