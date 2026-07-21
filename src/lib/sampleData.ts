import type { Candle } from './indicators';

export function generateSampleData(count = 200): Candle[] {
  const candles: Candle[] = [];
  let price = 100;
  const start = Math.floor(Date.now() / 1000) - count * 86400;
  for (let i = 0; i < count; i++) {
    const drift = (Math.random() - 0.48) * 3;
    const open = price;
    const close = Math.max(1, open + drift + (Math.random() - 0.5) * 2);
    const high = Math.max(open, close) + Math.random() * 2;
    const low = Math.min(open, close) - Math.random() * 2;
    const volume = Math.floor(1000 + Math.random() * 9000);
    candles.push({
      time: start + i * 86400,
      open: round2(open),
      high: round2(high),
      low: round2(low),
      close: round2(close),
      volume,
    });
    price = close;
  }
  return candles;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
