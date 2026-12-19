import type { BacktestResult, Candle } from './types';
import { generateCandles } from './marketData';
import { fetchRealCandles } from './realData';
import { ema, rsi, sma } from './indicators';

export type StrategyType = 'sma_cross' | 'rsi_reversion' | 'ema_pullback' | 'breakout';

export interface BacktestParams {
  strategy: StrategyType;
  fastPeriod: number;
  slowPeriod: number;
  rsiPeriod: number;
  rsiOversold: number;
  rsiOverbought: number;
  breakoutLookback: number;
  initialCapital: number;
  positionSize: number; // percent of capital per trade
}

export const DEFAULT_PARAMS: BacktestParams = {
  strategy: 'sma_cross',
  fastPeriod: 10,
  slowPeriod: 30,
  rsiPeriod: 14,
  rsiOversold: 30,
  rsiOverbought: 70,
  breakoutLookback: 20,
  initialCapital: 10000,
  positionSize: 100,
};

export async function runBacktest(symbol: string, timeframe: string, params: BacktestParams): Promise<BacktestResult> {
  const real = await fetchRealCandles(symbol, timeframe, 300);
  const candles = real ?? generateCandles(symbol, timeframe, 300);
  return executeStrategy(candles, params);
}

function executeStrategy(candles: Candle[], params: BacktestParams): BacktestResult {
  const fast = sma(candles, params.fastPeriod);
  const slow = sma(candles, params.slowPeriod);
  const emaFast = ema(candles, params.fastPeriod);
  const emaSlow = ema(candles, params.slowPeriod);
  const rsiArr = rsi(candles, params.rsiPeriod);

  let position: 'long' | null = null;
  let entryPrice = 0;
  let shares = 0;
  let capital = params.initialCapital;
  const equityCurve: { time: number; equity: number }[] = [];
  const trades: { time: number; type: 'buy' | 'sell'; price: number; pnl?: number }[] = [];
  let peak = capital;
  let maxDrawdown = 0;
  let winningTrades = 0;
  let losingTrades = 0;
  let totalWinPnl = 0;
  let totalLossPnl = 0;

  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    let buySignal = false;
    let sellSignal = false;

    switch (params.strategy) {
      case 'sma_cross':
        if (fast[i] !== null && slow[i] !== null && fast[i - 1] !== null && slow[i - 1] !== null) {
          buySignal = (fast[i] as number) > (slow[i] as number) && (fast[i - 1] as number) <= (slow[i - 1] as number);
          sellSignal = (fast[i] as number) < (slow[i] as number) && (fast[i - 1] as number) >= (slow[i - 1] as number);
        }
        break;
      case 'rsi_reversion':
        {
          const r = rsiArr[i];
          const rp = rsiArr[i - 1];
          if (r !== null && rp !== null) {
            buySignal = r < params.rsiOversold && rp >= params.rsiOversold;
            sellSignal = r > params.rsiOverbought && rp <= params.rsiOverbought;
          }
        }
        break;
      case 'ema_pullback':
        if (emaFast[i] !== null && emaSlow[i] !== null) {
          const inUptrend = (emaFast[i] as number) > (emaSlow[i] as number);
          const pullback = c.low < (emaFast[i] as number) && c.close > (emaFast[i] as number);
          buySignal = inUptrend && pullback;
          sellSignal = (emaFast[i] as number) < (emaSlow[i] as number);
        }
        break;
      case 'breakout': {
        const lookback = candles.slice(Math.max(0, i - params.breakoutLookback), i);
        if (lookback.length === params.breakoutLookback) {
          const high = Math.max(...lookback.map((k) => k.high));
          const low = Math.min(...lookback.map((k) => k.low));
          buySignal = c.close > high;
          sellSignal = c.close < low;
        }
        break;
      }
    }

    if (buySignal && position !== 'long') {
      shares = Math.floor((capital * (params.positionSize / 100)) / c.close);
      if (shares > 0) {
        entryPrice = c.close;
        position = 'long';
        trades.push({ time: c.time, type: 'buy', price: c.close });
      }
    } else if (sellSignal && position === 'long') {
      const pnl = (c.close - entryPrice) * shares;
      capital += pnl;
      trades.push({ time: c.time, type: 'sell', price: c.close, pnl });
      if (pnl > 0) {
        winningTrades++;
        totalWinPnl += pnl;
      } else {
        losingTrades++;
        totalLossPnl += Math.abs(pnl);
      }
      position = null;
      shares = 0;
    }

    const equity = capital + (position === 'long' ? (c.close - entryPrice) * shares : 0);
    equityCurve.push({ time: c.time, equity });
    if (equity > peak) peak = equity;
    const dd = (peak - equity) / peak;
    if (dd > maxDrawdown) maxDrawdown = dd;
  }

  const totalReturn = ((capital - params.initialCapital) / params.initialCapital) * 100;
  const totalTrades = winningTrades + losingTrades;
  const winRate = totalTrades > 0 ? (winningTrades / totalTrades) * 100 : 0;
  const avgWin = winningTrades > 0 ? totalWinPnl / winningTrades : 0;
  const avgLoss = losingTrades > 0 ? totalLossPnl / losingTrades : 0;
  const profitFactor = totalLossPnl > 0 ? totalWinPnl / totalLossPnl : totalWinPnl > 0 ? 99 : 0;

  // Sharpe approx using equity curve returns
  const returns: number[] = [];
  for (let i = 1; i < equityCurve.length; i++) {
    returns.push((equityCurve[i].equity - equityCurve[i - 1].equity) / equityCurve[i - 1].equity);
  }
  const meanReturn = returns.reduce((a, b) => a + b, 0) / (returns.length || 1);
  const stdDev = Math.sqrt(returns.reduce((a, b) => a + (b - meanReturn) ** 2, 0) / (returns.length || 1)) || 0.0001;
  const sharpe = (meanReturn / stdDev) * Math.sqrt(252);

  return {
    totalReturn,
    winRate,
    totalTrades,
    winningTrades,
    losingTrades,
    maxDrawdown: maxDrawdown * 100,
    sharpeRatio: sharpe,
    profitFactor,
    avgWin,
    avgLoss,
    equityCurve,
    trades,
  };
}
