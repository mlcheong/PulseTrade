import { supabase } from './supabase';
import type { Candle } from './types';

const FUNCTION_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/market-data`;

export interface LiveQuote {
  symbol: string;
  price: number;
  changePercent: number;
  previousClose: number;
  currency: string;
}

interface TwelveQuote {
  symbol?: string;
  close?: string;
  previous_close?: string;
  percent_change?: string;
  currency?: string;
  is_market_open?: boolean;
}

async function callProxy(path: string, params: Record<string, string>): Promise<unknown> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token ?? import.meta.env.VITE_SUPABASE_ANON_KEY;
  const query = new URLSearchParams(params).toString();
  const resp = await fetch(`${FUNCTION_URL}/${path}?${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) {
    const body = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Market data request failed (${resp.status})`);
  }
  return resp.json();
}

function parseQuote(symbol: string, q: TwelveQuote): LiveQuote | null {
  const price = Number(q.close);
  if (!Number.isFinite(price) || price <= 0) return null;
  const previousClose = Number(q.previous_close);
  const changePercent = Number.isFinite(Number(q.percent_change))
    ? Number(q.percent_change)
    : Number.isFinite(previousClose) && previousClose > 0
      ? ((price - previousClose) / previousClose) * 100
      : 0;
  return {
    symbol,
    price,
    changePercent,
    previousClose: Number.isFinite(previousClose) ? previousClose : price,
    currency: q.currency ?? 'USD',
  };
}

// Fetch quotes for up to 8 symbols; returns null per symbol on failure so
// callers can fall back to simulated data.
export async function fetchRealQuotes(symbols: string[]): Promise<Record<string, LiveQuote | null>> {
  const out: Record<string, LiveQuote | null> = {};
  for (let i = 0; i < symbols.length; i += 8) {
    const batch = symbols.slice(i, i + 8);
    try {
      const body = (await callProxy('quote', { symbols: batch.join(',') })) as {
        quotes?: Record<string, TwelveQuote>;
      };
      if (!body.quotes) throw new Error('unexpected response');
      for (const s of batch) {
        const q = body.quotes[s];
        out[s] = q ? parseQuote(s, q) : null;
      }
    } catch (err) {
      console.error('real quotes batch failed', err);
      for (const s of batch) out[s] = null;
    }
  }
  return out;
}

export async function fetchRealCandles(symbol: string, timeframe: string, count = 200): Promise<Candle[] | null> {
  try {
    const body = (await callProxy('candles', { symbol, timeframe, count: String(count) })) as {
      candles?: Candle[];
      error?: string;
    };
    if (!body.candles || body.candles.length === 0) return null;
    return body.candles;
  } catch (err) {
    console.error('real candles failed', symbol, err);
    return null;
  }
}
