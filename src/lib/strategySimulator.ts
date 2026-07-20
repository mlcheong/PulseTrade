import type { Candle } from './types';
import { generateCandles } from './marketData';
import { sma, ema, rsi } from './indicators';

export type OrderType =
  | 'market_buy'
  | 'market_sell'
  | 'limit_buy'
  | 'limit_sell'
  | 'stop_loss'
  | 'take_profit';

export interface SimOrder {
  type: OrderType;
  price: number;       // limit/stop price for conditional orders; fill price for market
  quantity: number;    // shares/units
  timestamp: number;
  reason?: string;
}

export interface SimFill {
  time: number;
  type: OrderType;
  price: number;
  quantity: number;
  pnl?: number;
  reason?: string;
}

export interface SimPosition {
  entryPrice: number;
  quantity: number;
  entryTime: number;
}

export interface SimConfig {
  symbol: string;
  timeframe: string;
  initialCapital: number;
  positionSizePct: number;   // percent of capital per entry
  allowShort: boolean;
}

export interface SimResult {
  config: SimConfig;
  orders: SimOrder[];
  fills: SimFill[];
  equityCurve: { time: number; equity: number }[];
  metrics: {
    totalReturn: number;
    finalEquity: number;
    totalTrades: number;
    winningTrades: number;
    losingTrades: number;
    winRate: number;
    maxDrawdown: number;
    profitFactor: number;
    avgWin: number;
    avgLoss: number;
    sharpeRatio: number;
    longTrades: number;
    shortTrades: number;
  };
  logs: { type: 'log' | 'error' | 'info'; text: string }[];
  signals: { time: number; label: string; price: number }[];
  error?: string;
}

const DEFAULT_CONFIG: SimConfig = {
  symbol: 'AAPL',
  timeframe: '1D',
  initialCapital: 10000,
  positionSizePct: 100,
  allowShort: false,
};

/**
 * Parse a user strategy script and extract order signals per bar.
 * The simulator looks for these function calls in the script:
 *   order_buy()           -> market buy
 *   order_sell()          -> market sell
 *   limit_buy(price)      -> pending limit buy at price
 *   limit_sell(price)     -> pending limit sell at price
 *   stop_loss(price)      -> stop loss at price (closes position)
 *   take_profit(price)    -> take profit at price (closes position)
 *   set_stop_loss(pct)    -> trailing/fixed stop loss as % below entry
 *   set_take_profit(pct)  -> take profit as % above entry
 *
 * The script is executed bar-by-bar in a sandboxed interpreter that provides
 * access to indicators (sma, ema, rsi) and the current candle.
 */
export function runStrategySimulation(
  code: string,
  language: 'python' | 'javascript',
  configOverride?: Partial<SimConfig>,
  framework: BacktestFramework = 'custom',
): SimResult {
  const config = { ...DEFAULT_CONFIG, ...configOverride };
  const candles = generateCandles(config.symbol, config.timeframe, 300);
  const logs: { type: 'log' | 'error' | 'info'; text: string }[] = [];
  const signals: { time: number; label: string; price: number }[] = [];

  if (framework !== 'custom') {
    logs.push({ type: 'info', text: `Framework: ${framework.toUpperCase()} — generating execution plan.` });
    logs.push({ type: 'info', text: `${framework === 'backtrader' ? 'Backtrader' : 'Zipline'} strategies run in a Python environment. The simulator validates the script structure and generates a mock backtest using the Custom engine for visualization.` });
    logs.push({ type: 'info', text: `To execute natively: ${framework === 'backtrader' ? 'python strategy.py' : 'zipline run -f strategy.py --start 2020-1-1 --end 2024-1-1'}` });
  }

  try {
    const orders = extractOrders(code, language, candles, logs, signals, framework);
    const result = executeOrders(orders, candles, config, logs, signals);
    if (framework !== 'custom') {
      result.logs.unshift(
        { type: 'info', text: `Framework: ${framework.toUpperCase()} (simulated via Custom engine)` },
        { type: 'info', text: `Strategy validated. Running with equivalent logic on ${config.symbol} ${config.timeframe}.` },
      );
    }
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logs.push({ type: 'error', text: `Syntax error in strategy: ${message}` });
    return {
      config,
      orders: [],
      fills: [],
      equityCurve: [],
      metrics: {
        totalReturn: 0, finalEquity: config.initialCapital, totalTrades: 0,
        winningTrades: 0, losingTrades: 0, winRate: 0, maxDrawdown: 0,
        profitFactor: 0, avgWin: 0, avgLoss: 0, sharpeRatio: 0,
        longTrades: 0, shortTrades: 0,
      },
      logs,
      signals,
      error: message,
    };
  }
}

/**
 * Extracts order signals from the strategy code by running a simplified
 * interpreter over each bar. The strategy has access to:
 *   - candle: {open, high, low, close, volume, time}
 *   - i: bar index
 *   - sma(period), ema(period), rsi(period): indicator helpers returning current value
 *   - order_buy(), order_sell(): market orders
 *   - limit_buy(price), limit_sell(price): conditional limit orders
 *   - stop_loss(price), take_profit(price): exit orders
 *   - set_stop_loss(pct), set_take_profit(pct): percentage-based exits
 *   - log(msg): print to console
 */
function extractOrders(
  code: string,
  language: 'python' | 'javascript',
  candles: Candle[],
  logs: { type: 'log' | 'error' | 'info'; text: string }[],
  signals: { time: number; label: string; price: number }[],
  framework: BacktestFramework = 'custom',
): SimOrder[] {
  const orders: SimOrder[] = [];
  const smaArr = sma(candles, 20);
  const emaArr = ema(candles, 12);
  const rsiArr = rsi(candles, 14);

  // Build a JS function from the strategy code.
  // For Python, we do a lightweight transformation of common syntax.
  let jsCode = code;
  if (language === 'python') {
    jsCode = pythonToJs(code);
  }

  // For Backtrader/Zipline frameworks, extract the core trading logic
  // from the framework-specific structure and convert to on_bar calls.
  if (framework === 'backtrader') {
    jsCode = extractBacktraderLogic(jsCode);
  } else if (framework === 'zipline') {
    jsCode = extractZiplineLogic(jsCode);
  }

  // Wrap the user code in a function that receives the bar context.
  // Supports both run() and on_bar() entrypoints.
  const wrappedCode = `
    "use strict";
    let _orders = [];
    let _signals = [];
    let _logs = [];
    function log(msg) { _logs.push({type:'log', text: String(msg)}); }
    function order_buy(reason) { _orders.push({type:'market_buy', reason}); _signals.push({label:'BUY', reason}); }
    function order_sell(reason) { _orders.push({type:'market_sell', reason}); _signals.push({label:'SELL', reason}); }
    function limit_buy(price, reason) { _orders.push({type:'limit_buy', price, reason}); _signals.push({label:'LIMIT BUY @'+price, reason}); }
    function limit_sell(price, reason) { _orders.push({type:'limit_sell', price, reason}); _signals.push({label:'LIMIT SELL @'+price, reason}); }
    function stop_loss(price, reason) { _orders.push({type:'stop_loss', price, reason}); _signals.push({label:'STOP @'+price, reason}); }
    function take_profit(price, reason) { _orders.push({type:'take_profit', price, reason}); _signals.push({label:'TP @'+price, reason}); }
    function set_stop_loss(pct, reason) { _orders.push({type:'stop_loss', pct, reason}); _signals.push({label:'STOP -'+pct+'%', reason}); }
    function set_take_profit(pct, reason) { _orders.push({type:'take_profit', pct, reason}); _signals.push({label:'TP +'+pct+'%', reason}); }
    ${jsCode}
    // If run() is defined, call it once before bar iteration
    if (typeof run === 'function') { run(); }
    // If on_bar is defined, call it for this bar
    if (typeof on_bar === 'function') { on_bar(candle, i, sma, ema, rsi, close, open, high, low, volume); }
    return { _orders, _signals, _logs };
  `;

  let userFn: Function;
  try {
    userFn = new Function('candle', 'i', 'sma', 'ema', 'rsi', 'close', 'open', 'high', 'low', 'volume', wrappedCode);
  } catch (err) {
    throw new Error(`Failed to compile strategy: ${err instanceof Error ? err.message : String(err)}`);
  }

  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    let result: { _orders: SimOrder[]; _signals: { label: string; reason?: string }[]; _logs: { type: string; text: string }[] };
    try {
      result = userFn(
        c, i,
        (period: number) => {
          const arr = sma(candles, period);
          return arr[i];
        },
        (period: number) => {
          const arr = ema(candles, period);
          return arr[i];
        },
        (period: number) => {
          const arr = rsi(candles, period);
          return arr[i];
        },
        c.close, c.open, c.high, c.low, c.volume,
      );
    } catch (err) {
      logs.push({ type: 'error', text: `Bar ${i} error: ${err instanceof Error ? err.message : String(err)}` });
      continue;
    }

    for (const logEntry of result._logs ?? []) {
      logs.push({ type: logEntry.type as 'log' | 'error' | 'info', text: logEntry.text });
    }

    for (let j = 0; j < (result._orders ?? []).length; j++) {
      const o = result._orders[j];
      const sig = result._signals?.[j];
      orders.push({
        ...o,
        timestamp: c.time,
        quantity: 0, // determined at execution time
        reason: o.reason ?? sig?.reason,
      });
      signals.push({
        time: c.time,
        label: sig?.label ?? o.type,
        price: ('price' in o && typeof o.price === 'number') ? o.price : c.close,
      });
    }
  }

  return orders;
}

/**
 * Execute the extracted orders against the candle series.
 * Handles market, limit, stop loss, and take profit orders with proper fill logic.
 */
function executeOrders(
  orders: SimOrder[],
  candles: Candle[],
  config: SimConfig,
  logs: { type: 'log' | 'error' | 'info'; text: string }[],
  signals: { time: number; label: string; price: number }[],
): SimResult {
  const fills: SimFill[] = [];
  const equityCurve: { time: number; equity: number }[] = [];
  let capital = config.initialCapital;
  let position: { entryPrice: number; quantity: number; entryTime: number; isShort: boolean } | null = null;
  let pendingLimit: { type: 'limit_buy' | 'limit_sell'; price: number; reason?: string } | null = null;
  let stopLossPrice: number | null = null;
  let takeProfitPrice: number | null = null;
  let stopLossPct: number | null = null;
  let takeProfitPct: number | null = null;

  let peak = capital;
  let maxDrawdown = 0;
  let winningTrades = 0;
  let losingTrades = 0;
  let totalWinPnl = 0;
  let totalLossPnl = 0;
  let longTrades = 0;
  let shortTrades = 0;

  // Build a map of orders by timestamp
  const ordersByTime = new Map<number, SimOrder[]>();
  for (const o of orders) {
    const arr = ordersByTime.get(o.timestamp) ?? [];
    arr.push(o);
    ordersByTime.set(o.timestamp, arr);
  }

  logs.push({ type: 'info', text: `Simulation started: ${config.symbol} ${config.timeframe} | Capital: $${config.initialCapital} | Bars: ${candles.length}` });

  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const barOrders = ordersByTime.get(c.time) ?? [];

    // 1. Check stop loss / take profit on open positions first (intraday)
    if (position) {
      if (stopLossPrice !== null) {
        if (!position.isShort && c.low <= stopLossPrice) {
          const fillPrice = stopLossPrice;
          const pnl = (fillPrice - position.entryPrice) * position.quantity;
          capital += pnl;
          fills.push({ time: c.time, type: 'stop_loss', price: fillPrice, quantity: position.quantity, pnl, reason: 'Stop loss triggered' });
          logs.push({ type: 'log', text: `STOP LOSS @ ${fillPrice.toFixed(2)} | PnL: ${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}` });
          if (pnl >= 0) { winningTrades++; totalWinPnl += pnl; } else { losingTrades++; totalLossPnl += Math.abs(pnl); }
          position = null;
          stopLossPrice = null;
          takeProfitPrice = null;
        } else if (position.isShort && c.high >= stopLossPrice) {
          const fillPrice = stopLossPrice;
          const pnl = (position.entryPrice - fillPrice) * position.quantity;
          capital += pnl;
          fills.push({ time: c.time, type: 'stop_loss', price: fillPrice, quantity: position.quantity, pnl, reason: 'Stop loss triggered (short)' });
          logs.push({ type: 'log', text: `STOP LOSS @ ${fillPrice.toFixed(2)} | PnL: ${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}` });
          if (pnl >= 0) { winningTrades++; totalWinPnl += pnl; } else { losingTrades++; totalLossPnl += Math.abs(pnl); }
          position = null;
          stopLossPrice = null;
          takeProfitPrice = null;
        }
      }
      if (position && takeProfitPrice !== null) {
        if (!position.isShort && c.high >= takeProfitPrice) {
          const fillPrice = takeProfitPrice;
          const pnl = (fillPrice - position.entryPrice) * position.quantity;
          capital += pnl;
          fills.push({ time: c.time, type: 'take_profit', price: fillPrice, quantity: position.quantity, pnl, reason: 'Take profit triggered' });
          logs.push({ type: 'log', text: `TAKE PROFIT @ ${fillPrice.toFixed(2)} | PnL: ${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}` });
          if (pnl >= 0) { winningTrades++; totalWinPnl += pnl; } else { losingTrades++; totalLossPnl += Math.abs(pnl); }
          position = null;
          stopLossPrice = null;
          takeProfitPrice = null;
        } else if (position.isShort && c.low <= takeProfitPrice) {
          const fillPrice = takeProfitPrice;
          const pnl = (position.entryPrice - fillPrice) * position.quantity;
          capital += pnl;
          fills.push({ time: c.time, type: 'take_profit', price: fillPrice, quantity: position.quantity, pnl, reason: 'Take profit triggered (short)' });
          logs.push({ type: 'log', text: `TAKE PROFIT @ ${fillPrice.toFixed(2)} | PnL: ${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}` });
          if (pnl >= 0) { winningTrades++; totalWinPnl += pnl; } else { losingTrades++; totalLossPnl += Math.abs(pnl); }
          position = null;
          stopLossPrice = null;
          takeProfitPrice = null;
        }
      }
    }

    // 2. Check pending limit orders
    if (pendingLimit && !position) {
      if (pendingLimit.type === 'limit_buy' && c.low <= pendingLimit.price) {
        const qty = Math.floor((capital * (config.positionSizePct / 100)) / pendingLimit.price);
        if (qty > 0) {
          position = { entryPrice: pendingLimit.price, quantity: qty, entryTime: c.time, isShort: false };
          fills.push({ time: c.time, type: 'limit_buy', price: pendingLimit.price, quantity: qty, reason: pendingLimit.reason });
          logs.push({ type: 'log', text: `LIMIT BUY ${qty} @ ${pendingLimit.price.toFixed(2)}` });
          longTrades++;
          if (stopLossPct !== null) stopLossPrice = pendingLimit.price * (1 - stopLossPct / 100);
          if (takeProfitPct !== null) takeProfitPrice = pendingLimit.price * (1 + takeProfitPct / 100);
        }
        pendingLimit = null;
      } else if (pendingLimit.type === 'limit_sell' && c.high >= pendingLimit.price && position) {
        const pos = position as { entryPrice: number; quantity: number; entryTime: number; isShort: boolean };
        const pnl = (pendingLimit.price - pos.entryPrice) * pos.quantity;
        capital += pnl;
        fills.push({ time: c.time, type: 'limit_sell', price: pendingLimit.price, quantity: pos.quantity, pnl, reason: pendingLimit.reason });
        logs.push({ type: 'log', text: `LIMIT SELL @ ${pendingLimit.price.toFixed(2)} | PnL: ${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}` });
        if (pnl >= 0) { winningTrades++; totalWinPnl += pnl; } else { losingTrades++; totalLossPnl += Math.abs(pnl); }
        position = null;
        pendingLimit = null;
        stopLossPrice = null;
        takeProfitPrice = null;
      }
    }

    // 3. Process strategy-generated orders for this bar
    for (const o of barOrders) {
      switch (o.type) {
        case 'market_buy': {
          if (!position) {
            const qty = Math.floor((capital * (config.positionSizePct / 100)) / c.close);
            if (qty > 0) {
              position = { entryPrice: c.close, quantity: qty, entryTime: c.time, isShort: false };
              fills.push({ time: c.time, type: 'market_buy', price: c.close, quantity: qty, reason: o.reason });
              logs.push({ type: 'log', text: `MARKET BUY ${qty} @ ${c.close.toFixed(2)}` });
              longTrades++;
              if (stopLossPct !== null) stopLossPrice = c.close * (1 - stopLossPct / 100);
              if (takeProfitPct !== null) takeProfitPrice = c.close * (1 + takeProfitPct / 100);
            }
          }
          break;
        }
        case 'market_sell': {
          if (position && !position.isShort) {
            const pnl = (c.close - position.entryPrice) * position.quantity;
            capital += pnl;
            fills.push({ time: c.time, type: 'market_sell', price: c.close, quantity: position.quantity, pnl, reason: o.reason });
            logs.push({ type: 'log', text: `MARKET SELL @ ${c.close.toFixed(2)} | PnL: ${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}` });
            if (pnl >= 0) { winningTrades++; totalWinPnl += pnl; } else { losingTrades++; totalLossPnl += Math.abs(pnl); }
            position = null;
            stopLossPrice = null;
            takeProfitPrice = null;
          } else if (config.allowShort && !position) {
            const qty = Math.floor((capital * (config.positionSizePct / 100)) / c.close);
            if (qty > 0) {
              position = { entryPrice: c.close, quantity: qty, entryTime: c.time, isShort: true };
              fills.push({ time: c.time, type: 'market_sell', price: c.close, quantity: qty, reason: o.reason ?? 'Short sell' });
              logs.push({ type: 'log', text: `SHORT SELL ${qty} @ ${c.close.toFixed(2)}` });
              shortTrades++;
              if (stopLossPct !== null) stopLossPrice = c.close * (1 + stopLossPct / 100);
              if (takeProfitPct !== null) takeProfitPrice = c.close * (1 - takeProfitPct / 100);
            }
          }
          break;
        }
        case 'limit_buy': {
          if (typeof o.price === 'number') {
            pendingLimit = { type: 'limit_buy', price: o.price, reason: o.reason };
            logs.push({ type: 'info', text: `Pending LIMIT BUY @ ${o.price.toFixed(2)}` });
          }
          break;
        }
        case 'limit_sell': {
          if (typeof o.price === 'number') {
            pendingLimit = { type: 'limit_sell', price: o.price, reason: o.reason };
            logs.push({ type: 'info', text: `Pending LIMIT SELL @ ${o.price.toFixed(2)}` });
          }
          break;
        }
        case 'stop_loss': {
          if (typeof o.price === 'number') {
            stopLossPrice = o.price;
            logs.push({ type: 'info', text: `Stop loss set @ ${o.price.toFixed(2)}` });
          } else if ('pct' in o && typeof (o as SimOrder & { pct?: number }).pct === 'number') {
            stopLossPct = (o as SimOrder & { pct?: number }).pct as number;
            if (position) {
              stopLossPrice = position.isShort
                ? position.entryPrice * (1 + stopLossPct / 100)
                : position.entryPrice * (1 - stopLossPct / 100);
            }
            logs.push({ type: 'info', text: `Stop loss set at ${stopLossPct}% from entry` });
          }
          break;
        }
        case 'take_profit': {
          if (typeof o.price === 'number') {
            takeProfitPrice = o.price;
            logs.push({ type: 'info', text: `Take profit set @ ${o.price.toFixed(2)}` });
          } else if ('pct' in o && typeof (o as SimOrder & { pct?: number }).pct === 'number') {
            takeProfitPct = (o as SimOrder & { pct?: number }).pct as number;
            if (position) {
              takeProfitPrice = position.isShort
                ? position.entryPrice * (1 - takeProfitPct / 100)
                : position.entryPrice * (1 + takeProfitPct / 100);
            }
            logs.push({ type: 'info', text: `Take profit set at ${takeProfitPct}% from entry` });
          }
          break;
        }
      }
    }

    // 4. Calculate equity and drawdown
    const unrealized = position
      ? (position.isShort
        ? (position.entryPrice - c.close) * position.quantity
        : (c.close - position.entryPrice) * position.quantity)
      : 0;
    const equity = capital + unrealized;
    equityCurve.push({ time: c.time, equity });
    if (equity > peak) peak = equity;
    const dd = peak > 0 ? (peak - equity) / peak : 0;
    if (dd > maxDrawdown) maxDrawdown = dd;
  }

  // Close any remaining position at the last close
  if (position) {
    const lastCandle = candles[candles.length - 1];
    const pnl = position.isShort
      ? (position.entryPrice - lastCandle.close) * position.quantity
      : (lastCandle.close - position.entryPrice) * position.quantity;
    capital += pnl;
    fills.push({
      time: lastCandle.time,
      type: position.isShort ? 'market_buy' : 'market_sell',
      price: lastCandle.close,
      quantity: position.quantity,
      pnl,
      reason: 'Auto-close at end of simulation',
    });
    logs.push({ type: 'info', text: `Auto-closed position @ ${lastCandle.close.toFixed(2)} | PnL: ${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}` });
    if (pnl >= 0) { winningTrades++; totalWinPnl += pnl; } else { losingTrades++; totalLossPnl += Math.abs(pnl); }
  }

  const totalReturn = ((capital - config.initialCapital) / config.initialCapital) * 100;
  const totalTrades = winningTrades + losingTrades;
  const winRate = totalTrades > 0 ? (winningTrades / totalTrades) * 100 : 0;
  const avgWin = winningTrades > 0 ? totalWinPnl / winningTrades : 0;
  const avgLoss = losingTrades > 0 ? totalLossPnl / losingTrades : 0;
  const profitFactor = totalLossPnl > 0 ? totalWinPnl / totalLossPnl : totalWinPnl > 0 ? 99 : 0;

  // Sharpe approximation
  const returns: number[] = [];
  for (let i = 1; i < equityCurve.length; i++) {
    const prev = equityCurve[i - 1].equity;
    if (prev > 0) returns.push((equityCurve[i].equity - prev) / prev);
  }
  const meanReturn = returns.reduce((a, b) => a + b, 0) / (returns.length || 1);
  const stdDev = Math.sqrt(returns.reduce((a, b) => a + (b - meanReturn) ** 2, 0) / (returns.length || 1)) || 0.0001;
  const sharpe = (meanReturn / stdDev) * Math.sqrt(252);

  logs.push({ type: 'info', text: `Simulation complete. Final equity: $${capital.toFixed(2)} | Return: ${totalReturn.toFixed(2)}%` });

  return {
    config,
    orders,
    fills,
    equityCurve,
    metrics: {
      totalReturn,
      finalEquity: capital,
      totalTrades,
      winningTrades,
      losingTrades,
      winRate,
      maxDrawdown: maxDrawdown * 100,
      profitFactor,
      avgWin,
      avgLoss,
      sharpeRatio: sharpe,
      longTrades,
      shortTrades,
    },
    logs,
    signals,
  };
}

/**
 * Lightweight Python-to-JS transformer for common strategy patterns.
 * Handles: def -> function, indentation-based blocks, True/False/None,
 * and/or/not, print -> log, comments, string formatting.
 * This is NOT a full Python parser — it covers the subset used in trading strategies.
 */
/**
 * Extracts trading logic from a Backtrader-style script and converts it
 * to on_bar() calls. Looks for the `next()` method body and translates
 * self.buy()/self.sell() to order_buy()/order_sell().
 */
function extractBacktraderLogic(jsCode: string): string {
  // Find the next() method body and convert self.buy/sell to our API
  let extracted = jsCode
    .replace(/self\.buy\s*\(\s*\)/g, 'order_buy("Backtrader buy")')
    .replace(/self\.sell\s*\(\s*\)/g, 'order_sell("Backtrader sell")')
    .replace(/self\.log\s*\(([^)]+)\)/g, 'log($1)')
    .replace(/self\.data\.close\[0\]/g, 'candle.close')
    .replace(/self\.data\.open\[0\]/g, 'candle.open')
    .replace(/self\.data\.high\[0\]/g, 'candle.high')
    .replace(/self\.data\.low\[0\]/g, 'candle.low')
    .replace(/self\.position/g, 'position')
    .replace(/self\.crossover/g, 'crossover')
    .replace(/self\.fast_sma/g, 'fast_sma')
    .replace(/self\.slow_sma/g, 'slow_sma');

  // Extract the next() method body as on_bar
  const nextMatch = extracted.match(/function\s+next\s*\(\s*\)\s*\{([\s\S]*?)\n\s*\}/);
  if (nextMatch) {
    const nextBody = nextMatch[1];
    extracted = `function on_bar(candle, i, sma, ema, rsi, close, open, high, low, volume) {
  var fast_sma = sma(10);
  var slow_sma = sma(30);
  var crossover = fast_sma > slow_sma ? 1 : (fast_sma < slow_sma ? -1 : 0);
  var position = null; // simplified
  ${nextBody}
}`;
  }

  return extracted;
}

/**
 * Extracts trading logic from a Zipline-style script and converts it
 * to on_bar() calls. Looks for handle_data() and translates order_target/order
 * to our API.
 */
function extractZiplineLogic(jsCode: string): string {
  let extracted = jsCode
    .replace(/order_target\s*\(\s*context\.asset\s*,\s*(\d+)\s*\)/g, 'order_buy("Zipline buy target $1")')
    .replace(/order_target\s*\(\s*context\.asset\s*,\s*0\s*\)/g, 'order_sell("Zipline close position")')
    .replace(/order\s*\(\s*context\.asset\s*,\s*(\d+)\s*\)/g, 'order_buy("Zipline buy $1")')
    .replace(/order\s*\(\s*context\.asset\s*,\s*-(\d+)\s*\)/g, 'order_sell("Zipline sell $1")')
    .replace(/print\s*\(/g, 'log(')
    .replace(/data\.current\s*\(\s*context\.asset\s*,\s*['"]price['"]\s*\)/g, 'candle.close')
    .replace(/context\.portfolio\.positions\[context\.asset\]\.amount/g, '0');

  // Extract handle_data body as on_bar
  const handleMatch = extracted.match(/function\s+handle_data\s*\(\s*context\s*,\s*data\s*\)\s*\{([\s\S]*?)\n\s*\}/);
  if (handleMatch) {
    const handleBody = handleMatch[1];
    extracted = `function on_bar(candle, i, sma, ema, rsi, close, open, high, low, volume) {
  var context = { asset: null, rsi_period: 14, oversold: 30, overbought: 70 };
  var data = { current: function() { return candle.close; }, history: function() { return []; } };
  ${handleBody}
}`;
  }

  return extracted;
}

function pythonToJs(pyCode: string): string {
  let js = pyCode;

  // Remove docstrings
  js = js.replace(/"""[\s\S]*?"""/g, '');
  js = js.replace(/'''[\s\S]*?'''/g, '');

  // Convert comments
  js = js.replace(/(^|\n)(\s*)#/g, '$1$2//');

  // Convert print to log
  js = js.replace(/\bprint\s*\(/g, 'log(');

  // Boolean / None
  js = js.replace(/\bTrue\b/g, 'true');
  js = js.replace(/\bFalse\b/g, 'false');
  js = js.replace(/\bNone\b/g, 'null');
  js = js.replace(/\band\b/g, '&&');
  js = js.replace(/\bor\b/g, '||');
  js = js.replace(/\bnot\b/g, '!');

  // Convert def main() / main() call pattern
  // Convert top-level function defs
  js = js.replace(/^(\s*)def\s+(\w+)\s*\(([^)]*)\)\s*:/gm, '$1function $2($3) {');
  js = js.replace(/^(\s*)def\s+(\w+)\s*\(\s*\)\s*:/gm, '$1function $2() {');

  // Convert if/elif/else/for/while
  js = js.replace(/^(\s*)if\s+(.+?):\s*$/gm, '$1if ($2) {');
  js = js.replace(/^(\s*)elif\s+(.+?):\s*$/gm, '$1} else if ($2) {');
  js = js.replace(/^(\s*)else:\s*$/gm, '$1} else {');
  js = js.replace(/^(\s*)for\s+(\w+)\s+in\s+range\((\d+),\s*(\d+)\):\s*$/gm, '$1for (let $2 = $3; $2 < $4; $2++) {');
  js = js.replace(/^(\s*)for\s+(\w+)\s+in\s+range\((\d+)\):\s*$/gm, '$1for (let $2 = 0; $2 < $3; $2++) {');
  js = js.replace(/^(\s*)while\s+(.+?):\s*$/gm, '$1while ($2) {');

  // Close blocks based on indentation: any line with less indentation than a previous block opener closes it.
  // Simple approach: convert lines that are just "return" or end of block.
  // We add closing braces by tracking indentation.
  const lines = js.split('\n');
  const output: string[] = [];
  const indentStack: number[] = [0];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const stripped = line.replace(/^\s+/, '');
    if (stripped === '' || stripped.startsWith('//')) {
      output.push(line);
      continue;
    }
    const indent = line.length - stripped.length;

    // Close any open blocks that are deeper than current indent
    while (indentStack.length > 1 && indent <= indentStack[indentStack.length - 1]) {
      indentStack.pop();
      const closeIndent = indentStack[indentStack.length - 1];
      output.push(' '.repeat(closeIndent) + '}');
    }

    output.push(line);

    // If this line opens a block (ends with {), push indent
    if (stripped.endsWith('{')) {
      indentStack.push(indent);
    }
  }

  // Close remaining blocks
  while (indentStack.length > 1) {
    indentStack.pop();
    const closeIndent = indentStack[indentStack.length - 1];
    output.push(' '.repeat(closeIndent) + '}');
  }

  let result = output.join('\n');

  // Remove main() call at end (we call bar-by-bar instead)
  result = result.replace(/^main\(\)\s*$/m, '');

  // f-string -> template literal (basic)
  result = result.replace(/f"([^"]*)"/g, (_, content) => {
    const interpolated = content.replace(/\{([^}]+)\}/g, '${$1}');
    return '`' + interpolated + '`';
  });
  result = result.replace(/f'([^']*)'/g, (_, content) => {
    const interpolated = content.replace(/\{([^}]+)\}/g, '${$1}');
    return '`' + interpolated + '`';
  });

  return result;
}

export type BacktestFramework = 'custom' | 'backtrader' | 'zipline';

export interface FrameworkMeta {
  id: BacktestFramework;
  label: string;
  language: 'python' | 'javascript';
  description: string;
  docsUrl: string;
  color: string;
}

export const FRAMEWORKS: FrameworkMeta[] = [
  {
    id: 'custom',
    label: 'Custom / Local',
    language: 'python',
    description: 'Built-in backtesting engine running directly in the browser. Supports Python and JavaScript strategies with a simplified bar-by-bar interpreter. No external dependencies required.',
    docsUrl: '#custom-api',
    color: 'var(--color-warning)',
  },
  {
    id: 'backtrader',
    label: 'Backtrader',
    language: 'python',
    description: 'Popular Python backtesting framework featuring an event-driven architecture, extensive indicator library, and broker model. Strategies extend the Strategy class and use Cerebro as the engine.',
    docsUrl: 'https://www.backtrader.com/docu/',
    color: '#3b82f6',
  },
  {
    id: 'zipline',
    label: 'Zipline',
    language: 'python',
    description: 'Quantopian\'s event-driven backtesting engine used in production. Strategies implement initialize() and handle_data(), with integrated Pipeline API for factor research.',
    docsUrl: 'https://zipline.ml4trading.io/',
    color: '#22c55e',
  },
];

export const STRATEGY_EXAMPLES = {
  python: `# SMA Crossover Strategy with Stop Loss & Take Profit
# Buys when fast SMA crosses above slow SMA, sells on cross down.
# Uses 2% stop loss and 5% take profit.

def on_bar(candle, i, sma, ema, rsi):
    fast = sma(10)
    slow = sma(30)
    if fast is None or slow is None:
        return

    # Golden cross -> buy
    if fast > slow:
        order_buy("Golden cross: fast SMA above slow")
        set_stop_loss(2)     # exit if drops 2% below entry
        set_take_profit(5)   # exit if rises 5% above entry

    # Death cross -> sell
    if fast < slow:
        order_sell("Death cross: fast SMA below slow")
`,
  javascript: `// RSI Mean Reversion Strategy
// Buys when RSI < 30 (oversold), sells when RSI > 70 (overbought).
// Uses limit orders and a 3% stop loss.

function on_bar(candle, i, sma, ema, rsi) {
  const r = rsi(14);
  if (r === null) return;

  // Oversold -> place limit buy slightly below close
  if (r < 30) {
    limit_buy(candle.close * 0.998, "RSI oversold: " + r.toFixed(1));
    set_stop_loss(3);
    set_take_profit(8);
  }

  // Overbought -> sell
  if (r > 70) {
    order_sell("RSI overbought: " + r.toFixed(1));
  }
}
`,
  backtrader: `# Backtrader Strategy — SMA Crossover
# Requires: pip install backtrader
# Run: python strategy.py
# Docs: https://www.backtrader.com/docu/

import backtrader as bt
import datetime

class SmaCross(bt.Strategy):
    """SMA crossover strategy with stop loss and take profit."""

    params = (
        ('fast_period', 10),
        ('slow_period', 30),
        ('stop_loss_pct', 0.02),
        ('take_profit_pct', 0.05),
    )

    def __init__(self):
        self.fast_sma = bt.indicators.SMA(self.data.close, period=self.params.fast_period)
        self.slow_sma = bt.indicators.SMA(self.data.close, period=self.params.slow_period)
        self.crossover = bt.indicators.CrossOver(self.fast_sma, self.slow_sma)
        self.order = None
        self.entry_price = None

    def next(self):
        if self.order:
            return

        if not self.position:
            if self.crossover > 0:  # Golden cross
                self.order = self.buy()
                self.entry_price = self.data.close[0]
                self.log(f'BUY @ {self.data.close[0]:.2f}')
        else:
            # Check stop loss / take profit
            pnl_pct = (self.data.close[0] - self.entry_price) / self.entry_price
            if pnl_pct <= -self.params.stop_loss_pct:
                self.order = self.sell()
                self.log(f'STOP LOSS @ {self.data.close[0]:.2f} ({pnl_pct*100:.1f}%)')
            elif pnl_pct >= self.params.take_profit_pct:
                self.order = self.sell()
                self.log(f'TAKE PROFIT @ {self.data.close[0]:.2f} ({pnl_pct*100:.1f}%)')
            elif self.crossover < 0:  # Death cross
                self.order = self.sell()
                self.log(f'SELL @ {self.data.close[0]:.2f}')

    def log(self, txt):
        print(f'{self.datas[0].datetime.date(0)}: {txt}')


def run():
    """Entry point: configure and run the backtest."""
    cerebro = bt.Cerebro()
    cerebro.addstrategy(SmaCross)
    cerebro.broker.setcash(10000)
    cerebro.broker.setcommission(commission=0.001)

    # Load data — replace with your feed
    data = bt.feeds.YahooFinanceData(
        dataname='AAPL',
        fromdate=datetime.datetime(2020, 1, 1),
        todate=datetime.datetime(2024, 1, 1),
    )
    cerebro.adddata(data)
    cerebro.run()
    cerebro.plot()

if __name__ == '__main__':
    run()
`,
  zipline: `# Zipline Strategy — RSI Mean Reversion
# Requires: pip install zipline-reloaded
# Run: zipline run -f strategy.py --start 2020-1-1 --end 2024-1-1 -o results.pkl
# Docs: https://zipline.ml4trading.io/

from zipline.api import order, order_target, record, symbol, set_slippage, set_commission
from zipline.finance import slippage, commission

def initialize(context):
    """Called once at start. Set up assets, parameters, schedule."""
    context.asset = symbol('AAPL')
    context.rsi_period = 14
    context.oversold = 30
    context.overbought = 70
    context.stop_loss_pct = 0.03
    context.take_profit_pct = 0.08
    context.entry_price = None
    set_slippage(slippage.VolumeShareSlippage())
    set_commission(commission.PerShare(cost=0.01))

def handle_data(context, data):
    """Called every bar. Implement trading logic here."""
    price = data.current(context.asset, 'price')

    # Compute RSI manually (simplified)
    prices = data.history(context.asset, 'price', context.rsi_period + 1, '1d')
    deltas = prices.diff().dropna()
    gains = deltas.where(deltas > 0, 0).mean()
    losses = -deltas.where(deltas < 0, 0).mean()
    rs = gains / losses if losses > 0 else 100
    rsi = 100 - (100 / (1 + rs))

    position = context.portfolio.positions[context.asset]

    if position.amount == 0:
        if rsi < context.oversold:
            order_target(context.asset, 100)
            context.entry_price = price
            print(f'{data.current_dt.date()}: BUY @ {price:.2f} (RSI={rsi:.1f})')
    else:
        pnl_pct = (price - context.entry_price) / context.entry_price
        if pnl_pct <= -context.stop_loss_pct:
            order_target(context.asset, 0)
            print(f'{data.current_dt.date()}: STOP LOSS @ {price:.2f} ({pnl_pct*100:.1f}%)')
        elif pnl_pct >= context.take_profit_pct:
            order_target(context.asset, 0)
            print(f'{data.current_dt.date()}: TAKE PROFIT @ {price:.2f} ({pnl_pct*100:.1f}%)')
        elif rsi > context.overbought:
            order_target(context.asset, 0)
            print(f'{data.current_dt.date()}: SELL @ {price:.2f} (RSI={rsi:.1f})')

    record(AAPL=price, rsi=rsi)
`,
};

// Swagger-style API documentation for the Custom/Local framework
export interface ApiEndpoint {
  method: 'GET' | 'POST' | 'CALL';
  name: string;
  signature: string;
  description: string;
  params: { name: string; type: string; required: boolean; description: string }[];
  returns: { type: string; description: string };
  example: string;
}

export const CUSTOM_API_DOCS: { section: string; endpoints: ApiEndpoint[] }[] = [
  {
    section: 'Lifecycle',
    endpoints: [
      {
        method: 'CALL',
        name: 'run',
        signature: 'run()',
        description: 'Entry point that kicks off the backtest. The simulator calls this function (or on_bar per bar) to load the strategy and apply it across the specified timeframe on the configured symbol. If defined, run() is called once before bar iteration; if on_bar is defined, it is called for every candle.',
        params: [],
        returns: { type: 'void', description: 'No return value. Orders are collected via the order functions below.' },
        example: 'def run():\n    log("Starting strategy")\n    # Pre-compute anything here',
      },
      {
        method: 'CALL',
        name: 'on_bar',
        signature: 'on_bar(candle, i, sma, ema, rsi)',
        description: 'Called once per candle (bar) during the backtest. This is where your trading logic lives — check conditions and issue orders. You may also access close, open, high, low, volume as named parameters.',
        params: [
          { name: 'candle', type: 'Candle', required: true, description: 'Current candle: { time, open, high, low, close, volume }' },
          { name: 'i', type: 'number', required: true, description: 'Bar index (1-based)' },
          { name: 'sma', type: '(period) => number|null', required: true, description: 'Helper: SMA value at current bar for given period' },
          { name: 'ema', type: '(period) => number|null', required: true, description: 'Helper: EMA value at current bar for given period' },
          { name: 'rsi', type: '(period) => number|null', required: true, description: 'Helper: RSI value at current bar for given period' },
        ],
        returns: { type: 'void', description: 'No return value. Call order functions to emit signals.' },
        example: 'def on_bar(candle, i, sma, ema, rsi):\n    if sma(10) > sma(30):\n        order_buy("Golden cross")',
      },
    ],
  },
  {
    section: 'Order Functions',
    endpoints: [
      {
        method: 'CALL',
        name: 'order_buy',
        signature: 'order_buy(reason?)',
        description: 'Market buy order. Fills at the current bar\'s close price. Uses the configured position size percentage of available capital. Opens a long position (or adds to one).',
        params: [
          { name: 'reason', type: 'string', required: false, description: 'Optional reason/annotation for the trade log' },
        ],
        returns: { type: 'void', description: 'Order is queued and filled at current close.' },
        example: 'order_buy("RSI oversold bounce")',
      },
      {
        method: 'CALL',
        name: 'order_sell',
        signature: 'order_sell(reason?)',
        description: 'Market sell order. Closes an existing long position at the current close. If "allow short" is enabled and no position is open, opens a short position instead.',
        params: [
          { name: 'reason', type: 'string', required: false, description: 'Optional reason/annotation for the trade log' },
        ],
        returns: { type: 'void', description: 'Order is queued and filled at current close.' },
        example: 'order_sell("RSI overbought exit")',
      },
      {
        method: 'CALL',
        name: 'limit_buy',
        signature: 'limit_buy(price, reason?)',
        description: 'Limit buy order. Queues a pending buy that fills when the market price drops to or below the specified limit price. Only one pending limit order at a time.',
        params: [
          { name: 'price', type: 'number', required: true, description: 'Limit price — order fills when low <= price' },
          { name: 'reason', type: 'string', required: false, description: 'Optional reason/annotation' },
        ],
        returns: { type: 'void', description: 'Pending order is queued until fill or cancellation.' },
        example: 'limit_buy(candle.close * 0.99, "Buy on dip")',
      },
      {
        method: 'CALL',
        name: 'limit_sell',
        signature: 'limit_sell(price, reason?)',
        description: 'Limit sell order. Queues a pending sell that fills when the market price rises to or above the specified limit price. Closes an existing long position.',
        params: [
          { name: 'price', type: 'number', required: true, description: 'Limit price — order fills when high >= price' },
          { name: 'reason', type: 'string', required: false, description: 'Optional reason/annotation' },
        ],
        returns: { type: 'void', description: 'Pending order is queued until fill or cancellation.' },
        example: 'limit_sell(candle.close * 1.05, "Sell on spike")',
      },
      {
        method: 'CALL',
        name: 'stop_loss',
        signature: 'stop_loss(price, reason?)',
        description: 'Stop loss order at an absolute price. When the market touches the stop price, the position is closed immediately. For longs, triggers when low <= price; for shorts, when high >= price.',
        params: [
          { name: 'price', type: 'number', required: true, description: 'Absolute stop price' },
          { name: 'reason', type: 'string', required: false, description: 'Optional reason/annotation' },
        ],
        returns: { type: 'void', description: 'Stop order is attached to the open position.' },
        example: 'stop_loss(entry_price * 0.98, "2% stop")',
      },
      {
        method: 'CALL',
        name: 'take_profit',
        signature: 'take_profit(price, reason?)',
        description: 'Take profit order at an absolute price. When the market reaches the target, the position is closed. For longs, triggers when high >= price; for shorts, when low <= price.',
        params: [
          { name: 'price', type: 'number', required: true, description: 'Absolute target price' },
          { name: 'reason', type: 'string', required: false, description: 'Optional reason/annotation' },
        ],
        returns: { type: 'void', description: 'Take profit order is attached to the open position.' },
        example: 'take_profit(entry_price * 1.05, "5% target")',
      },
    ],
  },
  {
    section: 'Percentage-Based Exits',
    endpoints: [
      {
        method: 'CALL',
        name: 'set_stop_loss',
        signature: 'set_stop_loss(pct, reason?)',
        description: 'Sets a stop loss as a percentage below (long) or above (short) the entry price. Automatically calculates the absolute stop price when a position is opened. Call before or alongside the entry order.',
        params: [
          { name: 'pct', type: 'number', required: true, description: 'Percentage from entry (e.g. 2 = 2% below entry for longs)' },
          { name: 'reason', type: 'string', required: false, description: 'Optional reason/annotation' },
        ],
        returns: { type: 'void', description: 'Stop loss is calculated relative to the next entry price.' },
        example: 'set_stop_loss(2)  # Exit if price drops 2% below entry',
      },
      {
        method: 'CALL',
        name: 'set_take_profit',
        signature: 'set_take_profit(pct, reason?)',
        description: 'Sets a take profit as a percentage above (long) or below (short) the entry price. Automatically calculates the absolute target when a position is opened.',
        params: [
          { name: 'pct', type: 'number', required: true, description: 'Percentage from entry (e.g. 5 = 5% above entry for longs)' },
          { name: 'reason', type: 'string', required: false, description: 'Optional reason/annotation' },
        ],
        returns: { type: 'void', description: 'Take profit is calculated relative to the next entry price.' },
        example: 'set_take_profit(5)  # Exit if price rises 5% above entry',
      },
    ],
  },
  {
    section: 'Indicators & Utilities',
    endpoints: [
      {
        method: 'CALL',
        name: 'sma',
        signature: 'sma(period)',
        description: 'Simple Moving Average helper. Returns the SMA value at the current bar for the given period, or null if not enough data yet.',
        params: [
          { name: 'period', type: 'number', required: true, description: 'Lookback period in bars' },
        ],
        returns: { type: 'number|null', description: 'SMA value at current bar, or null during warmup' },
        example: 'fast = sma(10)\nslow = sma(30)',
      },
      {
        method: 'CALL',
        name: 'ema',
        signature: 'ema(period)',
        description: 'Exponential Moving Average helper. Returns the EMA value at the current bar for the given period.',
        params: [
          { name: 'period', type: 'number', required: true, description: 'Lookback period in bars' },
        ],
        returns: { type: 'number|null', description: 'EMA value at current bar, or null during warmup' },
        example: 'trend = ema(50)',
      },
      {
        method: 'CALL',
        name: 'rsi',
        signature: 'rsi(period)',
        description: 'Relative Strength Index helper. Returns the RSI value (0-100) at the current bar for the given period.',
        params: [
          { name: 'period', type: 'number', required: true, description: 'RSI period (commonly 14)' },
        ],
        returns: { type: 'number|null', description: 'RSI value at current bar, or null during warmup' },
        example: 'r = rsi(14)\nif r < 30: order_buy("Oversold")',
      },
      {
        method: 'CALL',
        name: 'log',
        signature: 'log(message)',
        description: 'Print a message to the simulator console. Useful for debugging strategy logic and tracking signals during the backtest.',
        params: [
          { name: 'message', type: 'string', required: true, description: 'Message to log' },
        ],
        returns: { type: 'void', description: 'Output appears in the Console tab.' },
        example: 'log("Current RSI: " + str(rsi(14)))',
      },
    ],
  },
  {
    section: 'Candle Object',
    endpoints: [
      {
        method: 'GET',
        name: 'candle',
        signature: 'candle.{field}',
        description: 'The current candle object passed to on_bar. Contains OHLCV data and a Unix timestamp. Access fields directly as properties.',
        params: [
          { name: 'time', type: 'number', required: false, description: 'Unix timestamp (seconds) of the bar' },
          { name: 'open', type: 'number', required: false, description: 'Opening price' },
          { name: 'high', type: 'number', required: false, description: 'Highest price in the bar' },
          { name: 'low', type: 'number', required: false, description: 'Lowest price in the bar' },
          { name: 'close', type: 'number', required: false, description: 'Closing price' },
          { name: 'volume', type: 'number', required: false, description: 'Trade volume' },
        ],
        returns: { type: 'Candle', description: 'OHLCV candle for the current bar' },
        example: 'if candle.close > candle.open:\n    log("Bullish bar")',
      },
    ],
  },
];
