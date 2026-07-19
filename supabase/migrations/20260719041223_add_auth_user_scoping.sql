/*
# Add user_id and owner-scoped RLS for authentication

## Overview
Migrates all application tables from single-tenant (anon-accessible) to
multi-tenant (owner-scoped) RLS to support authenticated users. Each table
gets a `user_id` column defaulting to `auth.uid()`, and policies are replaced
with ownership checks scoped to `authenticated`.

## Pre-step
Delete the demo seed rows (they have no owner) so NOT NULL user_id can be added.

## Changes per table
For each of: watchlist_items, alerts, screener_configs, backtest_runs,
user_scripts, news_sentiment_cache, chart_layouts:
1. Add `user_id uuid NOT NULL DEFAULT auth.uid()` referencing auth.users.
2. Drop the old anon policies.
3. Create 4 owner-scoped CRUD policies (select/insert/update/delete) for `authenticated`.
4. Add an index on user_id for query performance.

## Security
- All tables now require an authenticated session.
- Users can only read/write rows they own.
- The `DEFAULT auth.uid()` ensures inserts that omit user_id still satisfy WITH CHECK.
*/

-- Remove demo seed rows so we can add NOT NULL user_id
DELETE FROM watchlist_items;
DELETE FROM screener_configs;
DELETE FROM user_scripts;

-- Add user_id columns
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'watchlist_items' AND column_name = 'user_id') THEN
    ALTER TABLE watchlist_items ADD COLUMN user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'alerts' AND column_name = 'user_id') THEN
    ALTER TABLE alerts ADD COLUMN user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'screener_configs' AND column_name = 'user_id') THEN
    ALTER TABLE screener_configs ADD COLUMN user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'backtest_runs' AND column_name = 'user_id') THEN
    ALTER TABLE backtest_runs ADD COLUMN user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_scripts' AND column_name = 'user_id') THEN
    ALTER TABLE user_scripts ADD COLUMN user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'news_sentiment_cache' AND column_name = 'user_id') THEN
    ALTER TABLE news_sentiment_cache ADD COLUMN user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'chart_layouts' AND column_name = 'user_id') THEN
    ALTER TABLE chart_layouts ADD COLUMN user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_watchlist_items_user_id ON watchlist_items(user_id);
CREATE INDEX IF NOT EXISTS idx_alerts_user_id ON alerts(user_id);
CREATE INDEX IF NOT EXISTS idx_screener_configs_user_id ON screener_configs(user_id);
CREATE INDEX IF NOT EXISTS idx_backtest_runs_user_id ON backtest_runs(user_id);
CREATE INDEX IF NOT EXISTS idx_user_scripts_user_id ON user_scripts(user_id);
CREATE INDEX IF NOT EXISTS idx_news_sentiment_cache_user_id ON news_sentiment_cache(user_id);
CREATE INDEX IF NOT EXISTS idx_chart_layouts_user_id ON chart_layouts(user_id);

-- ===== watchlist_items =====
DROP POLICY IF EXISTS "anon_select_watchlist" ON watchlist_items;
DROP POLICY IF EXISTS "anon_insert_watchlist" ON watchlist_items;
DROP POLICY IF EXISTS "anon_update_watchlist" ON watchlist_items;
DROP POLICY IF EXISTS "anon_delete_watchlist" ON watchlist_items;
DROP POLICY IF EXISTS "select_own_watchlist" ON watchlist_items;
CREATE POLICY "select_own_watchlist" ON watchlist_items FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_watchlist" ON watchlist_items;
CREATE POLICY "insert_own_watchlist" ON watchlist_items FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_watchlist" ON watchlist_items;
CREATE POLICY "update_own_watchlist" ON watchlist_items FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_watchlist" ON watchlist_items;
CREATE POLICY "delete_own_watchlist" ON watchlist_items FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ===== alerts =====
DROP POLICY IF EXISTS "anon_select_alerts" ON alerts;
DROP POLICY IF EXISTS "anon_insert_alerts" ON alerts;
DROP POLICY IF EXISTS "anon_update_alerts" ON alerts;
DROP POLICY IF EXISTS "anon_delete_alerts" ON alerts;
DROP POLICY IF EXISTS "select_own_alerts" ON alerts;
CREATE POLICY "select_own_alerts" ON alerts FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_alerts" ON alerts;
CREATE POLICY "insert_own_alerts" ON alerts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_alerts" ON alerts;
CREATE POLICY "update_own_alerts" ON alerts FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_alerts" ON alerts;
CREATE POLICY "delete_own_alerts" ON alerts FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ===== screener_configs =====
DROP POLICY IF EXISTS "anon_select_screener" ON screener_configs;
DROP POLICY IF EXISTS "anon_insert_screener" ON screener_configs;
DROP POLICY IF EXISTS "anon_update_screener" ON screener_configs;
DROP POLICY IF EXISTS "anon_delete_screener" ON screener_configs;
DROP POLICY IF EXISTS "select_own_screener" ON screener_configs;
CREATE POLICY "select_own_screener" ON screener_configs FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_screener" ON screener_configs;
CREATE POLICY "insert_own_screener" ON screener_configs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_screener" ON screener_configs;
CREATE POLICY "update_own_screener" ON screener_configs FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_screener" ON screener_configs;
CREATE POLICY "delete_own_screener" ON screener_configs FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ===== backtest_runs =====
DROP POLICY IF EXISTS "anon_select_backtest" ON backtest_runs;
DROP POLICY IF EXISTS "anon_insert_backtest" ON backtest_runs;
DROP POLICY IF EXISTS "anon_update_backtest" ON backtest_runs;
DROP POLICY IF EXISTS "anon_delete_backtest" ON backtest_runs;
DROP POLICY IF EXISTS "select_own_backtest" ON backtest_runs;
CREATE POLICY "select_own_backtest" ON backtest_runs FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_backtest" ON backtest_runs;
CREATE POLICY "insert_own_backtest" ON backtest_runs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_backtest" ON backtest_runs;
CREATE POLICY "update_own_backtest" ON backtest_runs FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_backtest" ON backtest_runs;
CREATE POLICY "delete_own_backtest" ON backtest_runs FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ===== user_scripts =====
DROP POLICY IF EXISTS "anon_select_scripts" ON user_scripts;
DROP POLICY IF EXISTS "anon_insert_scripts" ON user_scripts;
DROP POLICY IF EXISTS "anon_update_scripts" ON user_scripts;
DROP POLICY IF EXISTS "anon_delete_scripts" ON user_scripts;
DROP POLICY IF EXISTS "select_own_scripts" ON user_scripts;
CREATE POLICY "select_own_scripts" ON user_scripts FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_scripts" ON user_scripts;
CREATE POLICY "insert_own_scripts" ON user_scripts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_scripts" ON user_scripts;
CREATE POLICY "update_own_scripts" ON user_scripts FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_scripts" ON user_scripts;
CREATE POLICY "delete_own_scripts" ON user_scripts FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ===== news_sentiment_cache =====
DROP POLICY IF EXISTS "anon_select_sentiment" ON news_sentiment_cache;
DROP POLICY IF EXISTS "anon_insert_sentiment" ON news_sentiment_cache;
DROP POLICY IF EXISTS "anon_update_sentiment" ON news_sentiment_cache;
DROP POLICY IF EXISTS "anon_delete_sentiment" ON news_sentiment_cache;
DROP POLICY IF EXISTS "select_own_sentiment" ON news_sentiment_cache;
CREATE POLICY "select_own_sentiment" ON news_sentiment_cache FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_sentiment" ON news_sentiment_cache;
CREATE POLICY "insert_own_sentiment" ON news_sentiment_cache FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_sentiment" ON news_sentiment_cache;
CREATE POLICY "update_own_sentiment" ON news_sentiment_cache FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_sentiment" ON news_sentiment_cache;
CREATE POLICY "delete_own_sentiment" ON news_sentiment_cache FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ===== chart_layouts =====
DROP POLICY IF EXISTS "anon_select_layouts" ON chart_layouts;
DROP POLICY IF EXISTS "anon_insert_layouts" ON chart_layouts;
DROP POLICY IF EXISTS "anon_update_layouts" ON chart_layouts;
DROP POLICY IF EXISTS "anon_delete_layouts" ON chart_layouts;
DROP POLICY IF EXISTS "select_own_layouts" ON chart_layouts;
CREATE POLICY "select_own_layouts" ON chart_layouts FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_layouts" ON chart_layouts;
CREATE POLICY "insert_own_layouts" ON chart_layouts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_layouts" ON chart_layouts;
CREATE POLICY "update_own_layouts" ON chart_layouts FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_layouts" ON chart_layouts;
CREATE POLICY "delete_own_layouts" ON chart_layouts FOR DELETE TO authenticated USING (auth.uid() = user_id);
