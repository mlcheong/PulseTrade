export type Category = 'stock' | 'crypto' | 'forex';
export type Timeframe = '1m' | '5m' | '15m' | '1h' | '4h' | '1D' | '1W';
export type ViewMode = 'single' | 'split' | 'split_horizontal' | 'quadrant';
export type Sentiment = 'bullish' | 'bearish' | 'neutral';

import type { IndicatorInstance } from './indicators';

export interface Symbol {
  symbol: string;
  name: string;
  category: Category;
  exchange?: string;
  price?: number;
  change?: number;
  changePercent?: number;
  volume?: number;
}

export interface WatchlistItem {
  id: string;
  symbol: string;
  name: string;
  category: Category;
  exchange?: string | null;
  added_at?: string;
}

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Alert {
  id: string;
  symbol: string;
  condition: 'above' | 'below' | 'percent_change';
  price: number;
  percent_value?: number | null;
  message?: string | null;
  triggered: boolean;
  active: boolean;
  created_at?: string;
  triggered_at?: string | null;
}

export interface NewsArticle {
  id: string;
  headline: string;
  source: string;
  url: string;
  publishedAt: string;
  summary: string;
  category: Category | 'general';
  relatedSymbols: string[];
  sentiment?: Sentiment | null;
  score?: number | null;
  analysis?: string | null;
}

export interface Indicator {
  id: string;
  type: IndicatorType;
  params: Record<string, number>;
  color: string;
  active: boolean;
}

export type IndicatorType =
  | 'sma'
  | 'ema'
  | 'rsi'
  | 'macd'
  | 'bollinger'
  | 'volume'
  | 'support_resistance'
  | 'trendline'
  | 'candlestick_patterns'
  | 'multi_timeframe';

export interface IndicatorMeta {
  type: IndicatorType;
  label: string;
  description: string;
  params: { key: string; label: string; default: number; min: number; max: number; step: number }[];
  pane: 'main' | 'sub';
  color: string;
}

export interface ScreenerConfig {
  id: string;
  name: string;
  category: Category | 'all';
  filters: Record<string, unknown>;
}

export interface BacktestRun {
  id: string;
  strategy_name: string;
  symbol: string;
  timeframe: string;
  start_date?: string | null;
  end_date?: string | null;
  params: Record<string, unknown>;
  results?: Record<string, unknown> | null;
  ran_at?: string;
}

export interface UserScript {
  id: string;
  name: string;
  language: 'python' | 'javascript';
  code: string;
  description?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ChartLayout {
  id: string;
  name: string;
  config: Record<string, unknown>;
  is_default: boolean;
}

export interface ChartPaneState {
  symbol: string;
  timeframe: string;
  indicators: IndicatorInstance[];
}

export interface ChartConfig {
  layout: string;
  panes: ChartPaneState[];
}

export interface ScreenerResult {
  symbol: string;
  name: string;
  category: Category;
  price: number;
  changePercent: number;
  volume: number;
  rsi: number;
  signal: 'breakout' | 'momentum' | 'oversold' | 'overbought' | 'unusual_volume';
  signalLabel: string;
}

export interface BacktestResult {
  totalReturn: number;
  winRate: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  maxDrawdown: number;
  sharpeRatio: number;
  profitFactor: number;
  avgWin: number;
  avgLoss: number;
  equityCurve: { time: number; equity: number }[];
  trades: { time: number; type: 'buy' | 'sell'; price: number; pnl?: number }[];
}

export interface OrderFlowLevel {
  price: number;
  bidVolume: number;
  askVolume: number;
  delta: number;
  cumulativeDelta: number;
}

export interface FootprintCandle {
  time: number;
  levels: { price: number; buyVolume: number; sellVolume: number }[];
  totalBuy: number;
  totalSell: number;
  delta: number;
}
