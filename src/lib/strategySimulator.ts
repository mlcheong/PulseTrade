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
): SimResult {
  const config = { ...DEFAULT_CONFIG, ...configOverride };
  const candles = generateCandles(config.symbol, config.timeframe, 300);
  const logs: { type: 'log' | 'error' | 'info'; text: string }[] = [];
  const signals: { time: number; label: string; price: number }[] = [];

  try {
    const orders = extractOrders(code, language, candles, logs, signals);
    const result = executeOrders(orders, candles, config, logs, signals);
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

  // Wrap the user code in a function that receives the bar context.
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
};
