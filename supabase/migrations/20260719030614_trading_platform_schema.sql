/*
# Trading Platform Schema

## Overview
This migration creates the full schema for a professional trading platform with:
- Watchlists and favorites management
- Price alerts
- Screener configurations
- Backtest records
- User scripts (Python/other)
- News sentiment cache
- Chart layouts

## Tables

### watchlist_items
Stores the user's favorite symbols (stocks, crypto, forex) with category tagging.
- id: uuid primary key
- symbol: ticker symbol (e.g. AAPL, BTC-USD)
- name: full name
- category: 'stock' | 'crypto' | 'forex'
- added_at: timestamp

### alerts
Price-based alerts for watchlist symbols.
- id: uuid primary key
- symbol: ticker
- condition: 'above' | 'below' | 'percent_change'
- price: target price
- triggered: whether alert has fired
- active: whether alert is enabled

### screener_configs
Saved screener/scanner configurations.
- id: uuid primary key
- name: config name
- filters: jsonb filter criteria
- category: 'stock' | 'crypto' | 'forex'

### backtest_runs
Historical backtest session records.
- id: uuid primary key
- strategy_name: name of strategy tested
- symbol: symbol tested on
- timeframe: e.g. '1D', '1H'
- params: jsonb strategy parameters
- results: jsonb outcome metrics
- ran_at: timestamp

### user_scripts
Saved user Python/script editor content.
- id: uuid primary key
- name: script name
- language: 'python' | 'javascript'
- code: script source text
- description: optional description
- created_at, updated_at

### news_sentiment_cache
Cached AI sentiment analysis for news articles.
- id: uuid primary key
- article_url: unique article identifier
- headline: article headline
- sentiment: 'bullish' | 'bearish' | 'neutral'
- score: numeric -1 to 1
- analysis: analyst-style report text
- analyzed_at: timestamp

### chart_layouts
Saved chart view configurations.
- id: uuid primary key
- name: layout name
- config: jsonb (symbols, timeframes, indicators, split-view state)
- is_default: boolean

## Security
RLS enabled on all tables with anon + authenticated access (no auth required).
*/

-- Watchlist items
CREATE TABLE IF NOT EXISTS watchlist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  symbol text NOT NULL,
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('stock', 'crypto', 'forex')),
  exchange text,
  added_at timestamptz DEFAULT now()
);

ALTER TABLE watchlist_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_watchlist" ON watchlist_items;
CREATE POLICY "anon_select_watchlist" ON watchlist_items FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_watchlist" ON watchlist_items;
CREATE POLICY "anon_insert_watchlist" ON watchlist_items FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_watchlist" ON watchlist_items;
CREATE POLICY "anon_update_watchlist" ON watchlist_items FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_watchlist" ON watchlist_items;
CREATE POLICY "anon_delete_watchlist" ON watchlist_items FOR DELETE TO anon, authenticated USING (true);

-- Alerts
CREATE TABLE IF NOT EXISTS alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  symbol text NOT NULL,
  condition text NOT NULL CHECK (condition IN ('above', 'below', 'percent_change')),
  price numeric NOT NULL,
  percent_value numeric,
  message text,
  triggered boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now(),
  triggered_at timestamptz
);

ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_alerts" ON alerts;
CREATE POLICY "anon_select_alerts" ON alerts FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_alerts" ON alerts;
CREATE POLICY "anon_insert_alerts" ON alerts FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_alerts" ON alerts;
CREATE POLICY "anon_update_alerts" ON alerts FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_alerts" ON alerts;
CREATE POLICY "anon_delete_alerts" ON alerts FOR DELETE TO anon, authenticated USING (true);

-- Screener configurations
CREATE TABLE IF NOT EXISTS screener_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('stock', 'crypto', 'forex', 'all')),
  filters jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE screener_configs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_screener" ON screener_configs;
CREATE POLICY "anon_select_screener" ON screener_configs FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_screener" ON screener_configs;
CREATE POLICY "anon_insert_screener" ON screener_configs FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_screener" ON screener_configs;
CREATE POLICY "anon_update_screener" ON screener_configs FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_screener" ON screener_configs;
CREATE POLICY "anon_delete_screener" ON screener_configs FOR DELETE TO anon, authenticated USING (true);

-- Backtest runs
CREATE TABLE IF NOT EXISTS backtest_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  strategy_name text NOT NULL,
  symbol text NOT NULL,
  timeframe text NOT NULL,
  start_date date,
  end_date date,
  params jsonb NOT NULL DEFAULT '{}',
  results jsonb,
  ran_at timestamptz DEFAULT now()
);

ALTER TABLE backtest_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_backtest" ON backtest_runs;
CREATE POLICY "anon_select_backtest" ON backtest_runs FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_backtest" ON backtest_runs;
CREATE POLICY "anon_insert_backtest" ON backtest_runs FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_backtest" ON backtest_runs;
CREATE POLICY "anon_update_backtest" ON backtest_runs FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_backtest" ON backtest_runs;
CREATE POLICY "anon_delete_backtest" ON backtest_runs FOR DELETE TO anon, authenticated USING (true);

-- User scripts
CREATE TABLE IF NOT EXISTS user_scripts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  language text NOT NULL DEFAULT 'python' CHECK (language IN ('python', 'javascript')),
  code text NOT NULL DEFAULT '',
  description text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE user_scripts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_scripts" ON user_scripts;
CREATE POLICY "anon_select_scripts" ON user_scripts FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_scripts" ON user_scripts;
CREATE POLICY "anon_insert_scripts" ON user_scripts FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_scripts" ON user_scripts;
CREATE POLICY "anon_update_scripts" ON user_scripts FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_scripts" ON user_scripts;
CREATE POLICY "anon_delete_scripts" ON user_scripts FOR DELETE TO anon, authenticated USING (true);

-- News sentiment cache
CREATE TABLE IF NOT EXISTS news_sentiment_cache (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_url text UNIQUE NOT NULL,
  headline text NOT NULL,
  source text,
  published_at timestamptz,
  sentiment text CHECK (sentiment IN ('bullish', 'bearish', 'neutral')),
  score numeric CHECK (score >= -1 AND score <= 1),
  analysis text,
  related_symbols text[] DEFAULT '{}',
  analyzed_at timestamptz DEFAULT now()
);

ALTER TABLE news_sentiment_cache ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_sentiment" ON news_sentiment_cache;
CREATE POLICY "anon_select_sentiment" ON news_sentiment_cache FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_sentiment" ON news_sentiment_cache;
CREATE POLICY "anon_insert_sentiment" ON news_sentiment_cache FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_sentiment" ON news_sentiment_cache;
CREATE POLICY "anon_update_sentiment" ON news_sentiment_cache FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_sentiment" ON news_sentiment_cache;
CREATE POLICY "anon_delete_sentiment" ON news_sentiment_cache FOR DELETE TO anon, authenticated USING (true);

-- Chart layouts
CREATE TABLE IF NOT EXISTS chart_layouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  config jsonb NOT NULL DEFAULT '{}',
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE chart_layouts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_layouts" ON chart_layouts;
CREATE POLICY "anon_select_layouts" ON chart_layouts FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_layouts" ON chart_layouts;
CREATE POLICY "anon_insert_layouts" ON chart_layouts FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_layouts" ON chart_layouts;
CREATE POLICY "anon_update_layouts" ON chart_layouts FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_layouts" ON chart_layouts;
CREATE POLICY "anon_delete_layouts" ON chart_layouts FOR DELETE TO anon, authenticated USING (true);

-- Seed some default watchlist items
INSERT INTO watchlist_items (symbol, name, category, exchange) VALUES
  ('AAPL', 'Apple Inc.', 'stock', 'NASDAQ'),
  ('MSFT', 'Microsoft Corp.', 'stock', 'NASDAQ'),
  ('GOOGL', 'Alphabet Inc.', 'stock', 'NASDAQ'),
  ('AMZN', 'Amazon.com Inc.', 'stock', 'NASDAQ'),
  ('NVDA', 'NVIDIA Corp.', 'stock', 'NASDAQ'),
  ('TSLA', 'Tesla Inc.', 'stock', 'NASDAQ'),
  ('BTC-USD', 'Bitcoin', 'crypto', 'CRYPTO'),
  ('ETH-USD', 'Ethereum', 'crypto', 'CRYPTO'),
  ('SOL-USD', 'Solana', 'crypto', 'CRYPTO'),
  ('EUR-USD', 'Euro / US Dollar', 'forex', 'FX'),
  ('GBP-USD', 'British Pound / US Dollar', 'forex', 'FX'),
  ('USD-JPY', 'US Dollar / Japanese Yen', 'forex', 'FX')
ON CONFLICT DO NOTHING;

-- Seed default screener
INSERT INTO screener_configs (name, category, filters) VALUES
  ('Breakout Scanner', 'stock', '{"min_volume": 1000000, "price_change_pct": 3, "above_sma20": true}'),
  ('Crypto Momentum', 'crypto', '{"min_volume": 500000, "rsi_min": 60, "price_change_pct": 5}'),
  ('Forex Range', 'forex', '{"atr_min": 0.0010, "near_support": true}')
ON CONFLICT DO NOTHING;

-- Seed default script
INSERT INTO user_scripts (name, language, code, description) VALUES
  ('Price Alert Bot', 'python', 
'# Price Alert Bot
# Monitors price movements and logs alerts
# Modify symbols and thresholds as needed

import time
from datetime import datetime

SYMBOLS = ["AAPL", "BTC-USD", "EUR-USD"]
THRESHOLDS = {
    "AAPL": {"above": 200.0, "below": 150.0},
    "BTC-USD": {"above": 75000.0, "below": 50000.0},
    "EUR-USD": {"above": 1.12, "below": 1.05},
}

def check_alerts(symbol, price):
    t = THRESHOLDS.get(symbol, {})
    if t.get("above") and price > t["above"]:
        print(f"[{datetime.now()}] ALERT: {symbol} crossed ABOVE {t[''above'']}: current={price}")
    if t.get("below") and price < t["below"]:
        print(f"[{datetime.now()}] ALERT: {symbol} crossed BELOW {t[''below'']}: current={price}")

def main():
    print("Price Alert Bot started.")
    print(f"Monitoring: {SYMBOLS}")
    # In production: connect to live data feed here
    for symbol in SYMBOLS:
        print(f"Watching {symbol}...")

if __name__ == "__main__":
    main()
',
  'Monitors configured symbols for price threshold crossings and logs alerts.')
ON CONFLICT DO NOTHING;
