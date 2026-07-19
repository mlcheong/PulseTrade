import type { NewsArticle, Sentiment } from './types';

const BULLISH_WORDS = ['surge', 'soar', 'rally', 'gain', 'beat', 'record', 'high', 'upgrade', 'buy', 'bullish', 'optimism', 'growth', 'profit', 'rise', 'jump', 'breakthrough', 'approve', 'launch', 'partnership', 'adoption', 'outperform'];
const BEARISH_WORDS = ['plunge', 'crash', 'fall', 'drop', 'miss', 'low', 'downgrade', 'sell', 'bearish', 'fear', 'loss', 'decline', 'warning', 'risk', 'lawsuit', 'fraud', 'hack', 'ban', 'regulation', 'recall', 'bankrupt', 'default', 'selloff', 'concern'];

function analyzeText(text: string): { sentiment: Sentiment; score: number; matchedBull: string[]; matchedBear: string[]; bullCount: number; bearCount: number } {
  const lower = text.toLowerCase();
  let bull = 0;
  let bear = 0;
  const matchedBull: string[] = [];
  const matchedBear: string[] = [];
  for (const w of BULLISH_WORDS) {
    if (lower.includes(w)) {
      bull++;
      matchedBull.push(w);
    }
  }
  for (const w of BEARISH_WORDS) {
    if (lower.includes(w)) {
      bear++;
      matchedBear.push(w);
    }
  }
  const total = bull + bear;
  const score = total === 0 ? 0 : (bull - bear) / total;
  const sentiment: Sentiment = score > 0.15 ? 'bullish' : score < -0.15 ? 'bearish' : 'neutral';
  return { sentiment, score, matchedBull, matchedBear, bullCount: bull, bearCount: bear };
}

export function analyzeSentiment(article: { headline: string; summary: string; source?: string }): {
  sentiment: Sentiment;
  score: number;
  analysis: string;
} {
  const text = `${article.headline}. ${article.summary}`;
  const { sentiment, score, matchedBull, matchedBear, bullCount, bearCount } = analyzeText(text);

  const sentimentLabel = sentiment.charAt(0).toUpperCase() + sentiment.slice(1);
  const direction = score > 0 ? 'upside' : score < 0 ? 'downside' : 'sideways';
  const strength = Math.abs(score) > 0.5 ? 'strong' : Math.abs(score) > 0.25 ? 'moderate' : 'mild';

  const bullList = matchedBull.slice(0, 5).join(', ');
  const bearList = matchedBear.slice(0, 5).join(', ');
  const netBias = bullCount > bearCount ? 'positive' : bearCount > bullCount ? 'negative' : 'balanced';

  const analysis = `ANALYST SUMMARY — ${sentimentLabel} sentiment (${strength})

This article conveys a ${sentimentLabel.toLowerCase()} tone with a sentiment score of ${score.toFixed(2)} on a scale of -1 (bearish) to +1 (bullish). The headline and summary suggest potential ${direction} pressure on the referenced asset.

KEY SIGNALS:
- Bullish keywords detected: ${bullList || 'none'}
- Bearish keywords detected: ${bearList || 'none'}
- Net bias: ${netBias} (${bullCount} bull vs ${bearCount} bear)

ANALYST TAKE:
${sentiment === 'bullish'
  ? 'The tone suggests constructive market conditions. Traders may view this as supportive for long positions, though confirmation from price action and volume is recommended before acting. Watch for follow-through buying and sustained momentum.'
  : sentiment === 'bearish'
  ? 'The tone indicates deteriorating sentiment. Caution is warranted for long exposure; consider tightening stops or hedging. Watch for further confirmation before establishing new short positions, as oversold conditions can produce bounces.'
  : 'The article presents a balanced view with no decisive directional bias. Market participants should await clearer catalysts. Range-bound or mean-reversion strategies may be appropriate until a trend resolves.'}

RISK FACTORS:
- Sentiment can shift rapidly on new information; this snapshot reflects the article text only.
- Single-source analysis — corroborate with technicals, order flow, and macro context.
- Headlines can be more sensational than the underlying fundamentals warrant.

Disclaimer: This is an automated sentiment analysis for informational purposes only and is not investment advice.`;

  return { sentiment, score, analysis };
}

// Generate realistic mock news
const NEWS_TEMPLATES = [
  { headline: 'Fed signals patience on rate cuts amid sticky inflation', source: 'Reuters', summary: 'Federal Reserve officials indicated they need more evidence that inflation is sustainably moving toward target before easing policy, sending Treasury yields higher and equities lower in late trading.', category: 'general' as const },
  { headline: 'Apple unveils new AI-powered product line at developer event', source: 'Bloomberg', summary: 'Apple Inc. announced a suite of on-device AI features and a partnership with OpenAI, sending shares higher as investors bet the upgrade cycle will boost hardware sales.', category: 'general' as const, symbols: ['AAPL'] },
  { headline: 'Bitcoin surges past key resistance as ETF inflows accelerate', source: 'CoinDesk', summary: 'Bitcoin rallied strongly on record spot ETF inflows, with analysts citing institutional adoption and tightening supply as bullish catalysts.', category: 'general' as const, symbols: ['BTC-USD'] },
  { headline: 'NVIDIA beats earnings, guides above estimates on AI chip demand', source: 'CNBC', summary: 'NVIDIA reported quarterly revenue well above Wall Street expectations and issued a forward guidance that suggests sustained demand for AI accelerators.', category: 'general' as const, symbols: ['NVDA'] },
  { headline: 'European Central Bank holds rates, warns on growth', source: 'Financial Times', summary: 'The ECB kept its key rate unchanged and signaled caution about eurozone growth, pressuring the euro against major peers.', category: 'general' as const, symbols: ['EUR-USD'] },
  { headline: 'Tesla deliveries miss estimates, shares drop in premarket', source: 'MarketWatch', summary: 'Tesla reported quarterly vehicle deliveries below analyst forecasts, raising concerns about demand and competition from lower-cost rivals.', category: 'general' as const, symbols: ['TSLA'] },
  { headline: 'Microsoft cloud growth reaccelerates on AI feature adoption', source: 'WSJ', summary: 'Microsoft Azure revenue growth picked up as enterprises integrated Copilot features, lifting the stock in after-hours trading.', category: 'general' as const, symbols: ['MSFT'] },
  { headline: 'Ethereum network upgrade reduces fees, boosts staking yield', source: 'Decrypt', summary: 'A protocol upgrade to Ethereum lowered transaction costs and increased validator yields, drawing fresh inflows to staking products.', category: 'general' as const, symbols: ['ETH-USD'] },
  { headline: 'Oil prices slide as OPEC+ signals production increase', source: 'Reuters', summary: 'Crude futures fell after OPEC+ delegates indicated a phased output hike, easing supply concerns despite geopolitical tensions.', category: 'general' as const },
  { headline: 'Dollar firms against yen as BoJ stays dovish', source: 'Bloomberg', summary: 'The US dollar gained versus the Japanese yen after the Bank of Japan kept policy accommodative, widening rate differentials.', category: 'general' as const, symbols: ['USD-JPY'] },
  { headline: 'Amazon expands logistics network, targets faster delivery', source: 'CNBC', summary: 'Amazon announced a major investment in regional fulfillment centers to shorten delivery times, a move analysts say should defend market share.', category: 'general' as const, symbols: ['AMZN'] },
  { headline: 'Solana ecosystem TVL hits new high on DeFi growth', source: 'The Block', summary: 'Total value locked on Solana reached a fresh peak as decentralized exchange volumes climbed, drawing fresh attention to the high-throughput chain.', category: 'general' as const, symbols: ['SOL-USD'] },
  { headline: 'Alphabet ad revenue beats as YouTube shorts monetize', source: 'Reuters', summary: 'Alphabet reported stronger-than-expected advertising revenue, with YouTube shorts contributing meaningfully for the first time.', category: 'general' as const, symbols: ['GOOGL'] },
  { headline: 'Global markets rally on cooling US inflation print', source: 'Bloomberg', summary: 'Equities and risk assets climbed after US CPI came in below expectations, reviving hopes for rate cuts later this year.', category: 'general' as const },
  { headline: 'Ripple wins partial court ruling, XRP jumps', source: 'CoinDesk', summary: 'A federal judge ruled partially in favor of Ripple in its long-running SEC case, sending XRP sharply higher on the news.', category: 'general' as const, symbols: ['XRP-USD'] },
];

export function generateNews(count = 12): NewsArticle[] {
  const now = Date.now();
  const out: NewsArticle[] = [];
  for (let i = 0; i < count; i++) {
    const t = NEWS_TEMPLATES[i % NEWS_TEMPLATES.length];
    out.push({
      id: `news-${i}`,
      headline: t.headline,
      source: t.source,
      url: `https://example.com/news/${i}`,
      publishedAt: new Date(now - i * 3600_000 * (1 + (i % 5))).toISOString(),
      summary: t.summary,
      category: t.category,
      relatedSymbols: t.symbols ?? [],
      sentiment: null,
      score: null,
      analysis: null,
    });
  }
  return out;
}

export function filterNewsForWatchlist(news: NewsArticle[], watchlistSymbols: string[]): NewsArticle[] {
  if (!watchlistSymbols.length) return [];
  const set = new Set(watchlistSymbols);
  return news.filter(
    (n) => n.relatedSymbols.some((s) => set.has(s)) || n.headline.toLowerCase().includes(watchlistSymbols[0]?.toLowerCase().split('-')[0] ?? ''),
  );
}
