import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';
import { getDisplayPrice } from './marketData';
import type { Alert, BacktestRun, ChartLayout, ScreenerConfig, UserScript, WatchlistItem } from './types';

export function useWatchlist() {
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from('watchlist_items').select('*').order('added_at', { ascending: false });
    if (error) {
      console.error('watchlist load', error);
      setItems([]);
    } else {
      setItems(data ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const add = useCallback(async (item: { symbol: string; name: string; category: string; exchange?: string }) => {
    const { data, error } = await supabase.from('watchlist_items').insert(item).select().maybeSingle();
    if (error) {
      if (error.code === '23505') return; // duplicate, ignore
      console.error('watchlist add', error);
      return;
    }
    if (data) setItems((p) => [data as WatchlistItem, ...p]);
  }, []);

  const remove = useCallback(async (id: string) => {
    setItems((p) => p.filter((i) => i.id !== id));
    await supabase.from('watchlist_items').delete().eq('id', id);
  }, []);

  const has = useCallback((symbol: string) => items.some((i) => i.symbol === symbol), [items]);

  return { items, loading, add, remove, has, reload: load };
}

export interface AlertNotification {
  id: string;
  symbol: string;
  condition: Alert['condition'];
  price: number;
  percent_value?: number | null;
  message?: string | null;
}

export function useAlerts() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<AlertNotification[]>([]);
  const alertListRef = useRef<Alert[]>([]);
  alertListRef.current = alerts;

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from('alerts').select('*').order('created_at', { ascending: false });
    if (error) {
      console.error('alerts load', error);
      setAlerts([]);
    } else {
      setAlerts(data ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const dismissNotification = useCallback((id: string) => {
    setNotifications((p) => p.filter((n) => n.id !== id));
  }, []);

  // Poll live prices and fire alerts whose conditions are met
  useEffect(() => {
    const check = async () => {
      const active = alertListRef.current.filter((a) => a.active && !a.triggered);
      if (active.length === 0) return;

      const symbols = [...new Set(active.map((a) => a.symbol))];
      const prices = new Map(
        symbols.map((s) => {
          const q = getDisplayPrice(s);
          return [s, { price: q.price, changePercent: q.changePercent }];
        }),
      );

      const fired: Alert[] = [];
      for (const alert of active) {
        const quote = prices.get(alert.symbol);
        if (!quote) continue;
        const hit =
          alert.condition === 'above' ? quote.price >= alert.price :
          alert.condition === 'below' ? quote.price <= alert.price :
          Math.abs(quote.changePercent) >= (alert.percent_value ?? Infinity);
        if (!hit) continue;

        fired.push(alert);
        setAlerts((p) => p.map((a) => (a.id === alert.id ? { ...a, triggered: true, triggered_at: new Date().toISOString() } : a)));
        setNotifications((p) => [...p, {
          id: alert.id,
          symbol: alert.symbol,
          condition: alert.condition,
          price: alert.price,
          percent_value: alert.percent_value,
          message: alert.message,
        }]);
      }

      if (fired.length > 0) {
        const now = new Date().toISOString();
        await supabase.from('alerts').update({ triggered: true, triggered_at: now }).in('id', fired.map((a) => a.id));
      }
    };

    const interval = setInterval(check, 5000);
    return () => clearInterval(interval);
  }, []);

  const add = useCallback(async (alert: { symbol: string; condition: string; price: number; percent_value?: number; message?: string }) => {
    const { data, error } = await supabase.from('alerts').insert(alert).select().maybeSingle();
    if (error) {
      console.error('alert add', error);
      return;
    }
    if (data) setAlerts((p) => [data as Alert, ...p]);
  }, []);

  const remove = useCallback(async (id: string) => {
    setAlerts((p) => p.filter((a) => a.id !== id));
    await supabase.from('alerts').delete().eq('id', id);
  }, []);

  const toggle = useCallback(async (id: string, active: boolean) => {
    setAlerts((p) => p.map((a) => (a.id === id ? { ...a, active } : a)));
    await supabase.from('alerts').update({ active }).eq('id', id);
  }, []);

  const reset = useCallback(async (id: string) => {
    setAlerts((p) => p.map((a) => (a.id === id ? { ...a, triggered: false, triggered_at: null } : a)));
    await supabase.from('alerts').update({ triggered: false, triggered_at: null }).eq('id', id);
  }, []);

  return { alerts, loading, notifications, dismissNotification, add, remove, toggle, reset, reload: load };
}

export function useScreeners() {
  const [configs, setConfigs] = useState<ScreenerConfig[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from('screener_configs').select('*').order('created_at', { ascending: false });
    if (error) {
      console.error('screener load', error);
      setConfigs([]);
    } else {
      setConfigs(data ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = useCallback(async (config: { name: string; category: string; filters: Record<string, unknown> }) => {
    const { data, error } = await supabase.from('screener_configs').insert(config).select().maybeSingle();
    if (error) {
      console.error('screener save', error);
      return;
    }
    if (data) setConfigs((p) => [data as ScreenerConfig, ...p]);
  }, []);

  const remove = useCallback(async (id: string) => {
    setConfigs((p) => p.filter((c) => c.id !== id));
    await supabase.from('screener_configs').delete().eq('id', id);
  }, []);

  return { configs, loading, save, remove, reload: load };
}

export function useBacktests() {
  const [runs, setRuns] = useState<BacktestRun[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from('backtest_runs').select('*').order('ran_at', { ascending: false }).limit(20);
    if (error) {
      console.error('backtest load', error);
      setRuns([]);
    } else {
      setRuns(data ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = useCallback(async (run: { strategy_name: string; symbol: string; timeframe: string; params: Record<string, unknown>; results: Record<string, unknown> }) => {
    const { data, error } = await supabase.from('backtest_runs').insert(run).select().maybeSingle();
    if (error) {
      console.error('backtest save', error);
      return;
    }
    if (data) setRuns((p) => [data as BacktestRun, ...p]);
  }, []);

  const remove = useCallback(async (id: string) => {
    setRuns((p) => p.filter((r) => r.id !== id));
    await supabase.from('backtest_runs').delete().eq('id', id);
  }, []);

  return { runs, loading, save, remove, reload: load };
}

export function useChartLayouts() {
  const [layouts, setLayouts] = useState<ChartLayout[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from('chart_layouts').select('*').order('created_at', { ascending: false });
    if (error) {
      console.error('layouts load', error);
      setLayouts([]);
    } else {
      setLayouts(data ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = useCallback(async (name: string, config: Record<string, unknown>, isDefault = false) => {
    const { data, error } = await supabase.from('chart_layouts').insert({ name, config, is_default: isDefault }).select().maybeSingle();
    if (error) {
      console.error('layout save', error);
      return;
    }
    if (data) setLayouts((p) => [data as ChartLayout, ...p]);
  }, []);

  const remove = useCallback(async (id: string) => {
    setLayouts((p) => p.filter((l) => l.id !== id));
    await supabase.from('chart_layouts').delete().eq('id', id);
  }, []);

  return { layouts, loading, save, remove, reload: load };
}

export function useScripts() {
  const [scripts, setScripts] = useState<UserScript[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from('user_scripts').select('*').order('updated_at', { ascending: false });
    if (error) {
      console.error('scripts load', error);
      setScripts([]);
    } else {
      setScripts(data ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = useCallback(async (script: { name: string; language: string; code: string; description?: string }) => {
    const { data, error } = await supabase.from('user_scripts').insert(script).select().maybeSingle();
    if (error) {
      console.error('script save', error);
      return;
    }
    if (data) setScripts((p) => [data as UserScript, ...p]);
    return data as UserScript | null;
  }, []);

  const update = useCallback(async (id: string, patch: { name?: string; code?: string; description?: string }) => {
    setScripts((p) => p.map((s) => (s.id === id ? { ...s, ...patch, updated_at: new Date().toISOString() } : s)));
    await supabase.from('user_scripts').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id);
  }, []);

  const remove = useCallback(async (id: string) => {
    setScripts((p) => p.filter((s) => s.id !== id));
    await supabase.from('user_scripts').delete().eq('id', id);
  }, []);

  return { scripts, loading, save, update, remove, reload: load };
}
