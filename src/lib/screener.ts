import type { Candle, Category, ScreenerResult } from './types';
import { generateCandles, getUniverse } from './marketData';
import { rsi, sma } from './indicators';

export function runScreener(
  category: Category | 'all',
  filters: { minVolume?: number; priceChangePct?: number; rsiMin?: number; rsiMax?: number; aboveSma20?: boolean; signal?: string },
): ScreenerResult[] {
  const universe = getUniverse(category === 'all' ? undefined : (category as Category));
  const results: ScreenerResult[] = [];
  for (const sym of universe) {
    const candles = generateCandles(sym.symbol, '1D', 60);
    const last = candles[candles.length - 1];
    const prev = candles[candles.length - 2];
    const changePct = ((last.close - prev.close) / prev.close) * 100;
    const rsiArr = rsi(candles, 14);
    const rsiVal = rsiArr[rsiArr.length - 1] ?? 50;
    const sma20 = sma(candles, 20);
    const sma20Val = sma20[sma20.length - 1];
    const volume = last.volume;

    if (filters.minVolume && volume < filters.minVolume) continue;
    if (filters.priceChangePct && Math.abs(changePct) < filters.priceChangePct) continue;
    if (filters.rsiMin && rsiVal < filters.rsiMin) continue;
    if (filters.rsiMax && rsiVal > filters.rsiMax) continue;
    if (filters.aboveSma20 && sma20Val !== null && last.close < sma20Val) continue;

    let signal: ScreenerResult['signal'] = 'momentum';
    let signalLabel = 'Momentum';
    if (changePct > 4 && volume > (filters.minVolume ?? 0) * 1.5) {
      signal = 'breakout';
      signalLabel = 'Breakout';
    } else if (rsiVal < 30) {
      signal = 'oversold';
      signalLabel = 'Oversold';
    } else if (rsiVal > 70) {
      signal = 'overbought';
      signalLabel = 'Overbought';
    } else if (volume > (filters.minVolume ?? 100000) * 2) {
      signal = 'unusual_volume';
      signalLabel = 'Unusual Volume';
    }
    if (filters.signal && signal !== filters.signal) continue;

    results.push({
      symbol: sym.symbol,
      name: sym.name,
      category: sym.category,
      price: last.close,
      changePercent: changePct,
      volume,
      rsi: rsiVal,
      signal,
      signalLabel,
    });
  }
  return results.sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent));
}
