import type { Candle, Category, OrderFlowLevel, FootprintCandle } from './types';
import type { LiveQuote } from './realData';

// Deterministic PRNG so each symbol produces stable data across renders
function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BASE_PRICES: Record<string, number> = {
  AAPL: 195, MSFT: 420, GOOGL: 175, AMZN: 185, NVDA: 880, TSLA: 245,
  META: 510, NFLX: 620, AMD: 165, INTC: 35,
  'BTC-USD': 68000, 'ETH-USD': 3500, 'SOL-USD': 165, 'XRP-USD': 0.62,
  'ADA-USD': 0.45, 'DOGE-USD': 0.16, 'AVAX-USD': 35, 'LINK-USD': 14,
  'EUR-USD': 1.085, 'GBP-USD': 1.27, 'USD-JPY': 152.5, 'AUD-USD': 0.66,
  'USD-CAD': 1.36, 'USD-CHF': 0.91, 'NZD-USD': 0.6,
};

export function getBasePrice(symbol: string): number {
  if (BASE_PRICES[symbol]) return BASE_PRICES[symbol];
  return 50 + (hashStr(symbol) % 450);
}

const TF_MS: Record<string, number> = {
  '1m': 60_000, '5m': 300_000, '15m': 900_000, '1h': 3_600_000,
  '4h': 14_400_000, '1D': 86_400_000, '1W': 604_800_000,
};

export function generateCandles(symbol: string, timeframe: string, count = 300): Candle[] {
  const base = getBasePrice(symbol);
  const tf = TF_MS[timeframe] ?? TF_MS['1D'];
  const seed = hashStr(symbol + timeframe);
  const rng = mulberry32(seed);

  // Volatility scaled to price and timeframe
  const vol = base * 0.012 * Math.sqrt(tf / TF_MS['1D']);
  const drift = (rng() - 0.48) * 0.0008;

  const now = Date.now();
  const startTime = now - count * tf;

  const candles: Candle[] = [];
  let price = base * (0.85 + rng() * 0.1);

  for (let i = 0; i < count; i++) {
    const time = Math.floor((startTime + i * tf) / 1000);
    const open = price;
    const shock = (rng() - 0.5) * 2 * vol;
    const trend = drift * base;
    let close = open + shock + trend;
    if (close < base * 0.3) close = base * 0.3;

    const wickUp = Math.abs(rng() - 0.5) * vol * 1.6;
    const wickDn = Math.abs(rng() - 0.5) * vol * 1.6;
    const high = Math.max(open, close) + wickUp;
    const low = Math.min(open, close) - wickDn;

    const volume = Math.floor((rng() * 0.6 + 0.7) * (symbol.includes('USD') && !symbol.includes('-') ? 1e6 : 1e5) * (1 + Math.abs(shock) / vol));

    candles.push({ time, open, high, low, close, volume });
    price = close;
  }
  return candles;
}

export function getLatestPrice(symbol: string): { price: number; change: number; changePercent: number; volume: number } {
  const candles = generateCandles(symbol, '1D', 60);
  const last = candles[candles.length - 1];
  const prev = candles[candles.length - 2] ?? last;
  return {
    price: last.close,
    change: last.close - prev.close,
    changePercent: ((last.close - prev.close) / prev.close) * 100,
    volume: last.volume,
  };
}

// Real prices when Twelve Data is configured; simulated fallback otherwise
export function getLivePrice(symbol: string): { price: number; changePercent: number } {
  const candles = generateCandles(symbol, '1D', 60);
  const last = candles[candles.length - 1];
  const prev = candles[candles.length - 2] ?? last;
  const bucket = Math.floor(Date.now() / 5000);
  const rng = mulberry32(hashStr(symbol) ^ bucket);
  const jitter = (rng() - 0.5) * 0.006;
  const price = last.close * (1 + jitter);
  return { price, changePercent: ((price - prev.close) / prev.close) * 100 };
}

// Latest real quote cache, refreshed by the app-level poller.
// Falls back to the deterministic simulator when a symbol has no real quote.
const realQuoteCache = new Map<string, LiveQuote>();

export function updateRealQuotes(quotes: Record<string, LiveQuote | null>) {
  for (const [symbol, quote] of Object.entries(quotes)) {
    if (quote) realQuoteCache.set(symbol, quote);
  }
}

export function hasRealQuote(symbol: string): boolean {
  return realQuoteCache.has(symbol);
}

export function getDisplayPrice(symbol: string): { price: number; changePercent: number; isReal: boolean } {
  const real = realQuoteCache.get(symbol);
  if (real) return { price: real.price, changePercent: real.changePercent, isReal: true };
  const sim = getLivePrice(symbol);
  return { ...sim, isReal: false };
}

export function generateOrderFlow(symbol: string, levels = 12): OrderFlowLevel[] {
  const base = getBasePrice(symbol);
  const seed = hashStr(symbol + 'of');
  const rng = mulberry32(seed);
  const tick = base * 0.0005;
  let cumulative = 0;
  const out: OrderFlowLevel[] = [];
  for (let i = levels; i > 0; i--) {
    const price = base - (levels / 2 - i) * tick;
    const bid = Math.floor(rng() * 5000 + 500);
    const ask = Math.floor(rng() * 5000 + 500);
    const delta = bid - ask;
    cumulative += delta;
    out.push({ price, bidVolume: bid, askVolume: ask, delta, cumulativeDelta: cumulative });
  }
  return out;
}

export function generateFootprint(symbol: string, count = 20): FootprintCandle[] {
  const candles = generateCandles(symbol, '5m', count);
  const seed = hashStr(symbol + 'fp');
  const rng = mulberry32(seed);
  return candles.map((c) => {
    const levels: { price: number; buyVolume: number; sellVolume: number }[] = [];
    const step = (c.high - c.low) / 5;
    let totalBuy = 0;
    let totalSell = 0;
    for (let i = 0; i < 5; i++) {
      const price = c.low + step * (i + 0.5);
      const buy = Math.floor(rng() * 800 + 100);
      const sell = Math.floor(rng() * 800 + 100);
      totalBuy += buy;
      totalSell += sell;
      levels.push({ price, buyVolume: buy, sellVolume: sell });
    }
    return { time: c.time, levels, totalBuy, totalSell, delta: totalBuy - totalSell };
  });
}

export function getUniverse(category?: Category): { symbol: string; name: string; category: Category; exchange: string }[] {
  const all = [
    { symbol: 'AAPL', name: 'Apple Inc.', category: 'stock' as const, exchange: 'NASDAQ' },
    { symbol: 'MSFT', name: 'Microsoft Corp.', category: 'stock' as const, exchange: 'NASDAQ' },
    { symbol: 'GOOGL', name: 'Alphabet Inc.', category: 'stock' as const, exchange: 'NASDAQ' },
    { symbol: 'AMZN', name: 'Amazon.com Inc.', category: 'stock' as const, exchange: 'NASDAQ' },
    { symbol: 'NVDA', name: 'NVIDIA Corp.', category: 'stock' as const, exchange: 'NASDAQ' },
    { symbol: 'TSLA', name: 'Tesla Inc.', category: 'stock' as const, exchange: 'NASDAQ' },
    { symbol: 'META', name: 'Meta Platforms', category: 'stock' as const, exchange: 'NASDAQ' },
    { symbol: 'NFLX', name: 'Netflix Inc.', category: 'stock' as const, exchange: 'NASDAQ' },
    { symbol: 'AMD', name: 'Advanced Micro Devices', category: 'stock' as const, exchange: 'NASDAQ' },
    { symbol: 'INTC', name: 'Intel Corp.', category: 'stock' as const, exchange: 'NASDAQ' },
    { symbol: 'JPM', name: 'JPMorgan Chase', category: 'stock' as const, exchange: 'NYSE' },
    { symbol: 'V', name: 'Visa Inc.', category: 'stock' as const, exchange: 'NYSE' },
    { symbol: 'BTC-USD', name: 'Bitcoin', category: 'crypto' as const, exchange: 'CRYPTO' },
    { symbol: 'ETH-USD', name: 'Ethereum', category: 'crypto' as const, exchange: 'CRYPTO' },
    { symbol: 'SOL-USD', name: 'Solana', category: 'crypto' as const, exchange: 'CRYPTO' },
    { symbol: 'XRP-USD', name: 'Ripple', category: 'crypto' as const, exchange: 'CRYPTO' },
    { symbol: 'ADA-USD', name: 'Cardano', category: 'crypto' as const, exchange: 'CRYPTO' },
    { symbol: 'DOGE-USD', name: 'Dogecoin', category: 'crypto' as const, exchange: 'CRYPTO' },
    { symbol: 'AVAX-USD', name: 'Avalanche', category: 'crypto' as const, exchange: 'CRYPTO' },
    { symbol: 'LINK-USD', name: 'Chainlink', category: 'crypto' as const, exchange: 'CRYPTO' },
    { symbol: 'EUR-USD', name: 'Euro / US Dollar', category: 'forex' as const, exchange: 'FX' },
    { symbol: 'GBP-USD', name: 'British Pound / US Dollar', category: 'forex' as const, exchange: 'FX' },
    { symbol: 'USD-JPY', name: 'US Dollar / Japanese Yen', category: 'forex' as const, exchange: 'FX' },
    { symbol: 'AUD-USD', name: 'Australian Dollar / US Dollar', category: 'forex' as const, exchange: 'FX' },
    { symbol: 'USD-CAD', name: 'US Dollar / Canadian Dollar', category: 'forex' as const, exchange: 'FX' },
    { symbol: 'USD-CHF', name: 'US Dollar / Swiss Franc', category: 'forex' as const, exchange: 'FX' },
    { symbol: 'NZD-USD', name: 'NZ Dollar / US Dollar', category: 'forex' as const, exchange: 'FX' },
  ];
  if (category) return all.filter((s) => s.category === category);
  return all;
}
