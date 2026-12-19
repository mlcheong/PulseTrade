import { supabase } from './supabase';
import type { NewsArticle, Sentiment } from './types';

const FUNCTION_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/market-data`;

interface CacheRow {
  article_url: string;
  headline: string;
  source: string | null;
  published_at: string | null;
  sentiment: Sentiment | null;
  score: number | null;
  analysis: string | null;
  related_symbols: string[] | null;
}

async function authedFetch(path: string, params: Record<string, string>): Promise<unknown> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token ?? import.meta.env.VITE_SUPABASE_ANON_KEY;
  const query = new URLSearchParams(params).toString();
  const resp = await fetch(`${FUNCTION_URL}/${path}?${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) {
    const body = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Request failed (${resp.status})`);
  }
  return resp.json();
}

// Fetch real financial news from the server-side feed proxy.
// Returns null when the feed is unreachable so the UI can fall back.
export async function fetchRealNews(symbols: string[]): Promise<NewsArticle[] | null> {
  try {
    const body = (await authedFetch('news', { symbols: symbols.slice(0, 5).join(',') })) as {
      articles?: {
        url: string; headline: string; source: string; publishedAt: string;
        summary: string; relatedSymbols: string[];
      }[];
    };
    if (!body.articles || body.articles.length === 0) return null;
    return body.articles.map((a) => ({
      id: a.url,
      headline: a.headline,
      source: a.source,
      url: a.url,
      publishedAt: a.publishedAt,
      summary: a.summary || a.headline,
      category: 'general' as const,
      relatedSymbols: a.relatedSymbols,
      sentiment: null,
      score: null,
      analysis: null,
    }));
  } catch (err) {
    console.error('real news fetch failed', err);
    return null;
  }
}

// Ask the AI service for a deep narrative analysis of one article.
// Returns null when unavailable (no key, provider error) so callers can fall back.
export async function fetchAiAnalysis(article: { headline: string; summary: string }): Promise<{
  sentiment: Sentiment; score: number; analysis: string;
} | null> {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token ?? import.meta.env.VITE_SUPABASE_ANON_KEY;
    const resp = await fetch(`${FUNCTION_URL}/analyze`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ headline: article.headline, summary: article.summary }),
    });
    if (!resp.ok) {
      const errBody = (await resp.json().catch(() => ({}))) as { error?: string };
      // 503 = AI not configured; fall back silently. Other errors logged.
      if (resp.status !== 503) console.error('AI analysis failed', resp.status, errBody.error);
      return null;
    }
    const result = await resp.json() as { sentiment: Sentiment; score: number; analysis: string };
    if (!result.analysis) return null;
    return result;
  } catch (err) {
    console.error('AI analysis failed', err);
    return null;
  }
}

// Load previously analyzed articles from the cache table
export async function loadSentimentCache(urls: string[]): Promise<Map<string, CacheRow>> {
  const map = new Map<string, CacheRow>();
  if (urls.length === 0) return map;
  const { data, error } = await supabase
    .from('news_sentiment_cache')
    .select('*')
    .in('article_url', urls);
  if (error) {
    console.error('sentiment cache load', error);
    return map;
  }
  for (const row of (data ?? []) as CacheRow[]) map.set(row.article_url, row);
  return map;
}

// Persist (or refresh) the analysis for one article
export async function cacheSentiment(article: {
  url: string; headline: string; source: string; publishedAt: string;
  relatedSymbols: string[]; sentiment: Sentiment; score: number; analysis: string;
}): Promise<void> {
  const { error } = await supabase.from('news_sentiment_cache').upsert({
    article_url: article.url,
    headline: article.headline,
    source: article.source,
    published_at: article.publishedAt,
    sentiment: article.sentiment,
    score: article.score,
    analysis: article.analysis,
    related_symbols: article.relatedSymbols,
    analyzed_at: new Date().toISOString(),
  }, { onConflict: 'article_url' });
  if (error) console.error('sentiment cache save', error);
}
