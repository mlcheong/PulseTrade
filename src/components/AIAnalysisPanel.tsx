import { useEffect, useState } from 'react';
import { Sparkles, X, TrendingUp, TrendingDown, Activity, Brain, Target, Zap } from 'lucide-react';
import type { Candle } from '../lib/types';
import { generateCandles } from '../lib/marketData';
import { rsi, sma, ema, macd, findSupportResistance, detectCandlestickPatterns, multiTimeframe, bollinger } from '../lib/indicators';

interface Props {
  symbol: string;
  timeframe: string;
  onClose: () => void;
}

export default function AIAnalysisPanel({ symbol, timeframe, onClose }: Props) {
  const [analyzing, setAnalyzing] = useState(true);
  const [analysis, setAnalysis] = useState<null | {
    trend: string;
    trendStrength: string;
    rsi: number;
    rsiSignal: string;
    macdSignal: string;
    patterns: string[];
    support: number[];
    resistance: number[];
    htfBias: string;
    summary: string;
    recommendation: string;
    confidence: number;
  }>(null);

  useEffect(() => {
    setTimeout(() => {
      const candles = generateCandles(symbol, timeframe, 200);
      const rsiArr = rsi(candles, 14);
      const rsiVal = rsiArr[rsiArr.length - 1] ?? 50;
      const sma20 = sma(candles, 20);
      const sma50 = sma(candles, 50);
      const ema12 = ema(candles, 12);
      const ema26 = ema(candles, 26);
      const { macdLine, signalLine } = macd(candles, 12, 26, 9);
      const m = macdLine[macdLine.length - 1];
      const s = signalLine[signalLine.length - 1];
      const sr = findSupportResistance(candles, 20);
      const patterns = detectCandlestickPatterns(candles).slice(-5);
      const htf = multiTimeframe(candles, 50, 4);
      const htfVal = htf[htf.length - 1];
      const last = candles[candles.length - 1];
      const bb = bollinger(candles, 20, 2);
      const bbUpper = bb.upper[bb.upper.length - 1];
      const bbLower = bb.lower[bb.lower.length - 1];

      const sma20Val = sma20[sma20.length - 1];
      const sma50Val = sma50[sma50.length - 1];
      const ema12Val = ema12[ema12.length - 1];
      const ema26Val = ema26[ema26.length - 1];

      const uptrend = sma20Val !== null && sma50Val !== null && sma20Val > sma50Val && ema12Val !== null && ema26Val !== null && ema12Val > ema26Val;
      const downtrend = sma20Val !== null && sma50Val !== null && sma20Val < sma50Val && ema12Val !== null && ema26Val !== null && ema12Val < ema26Val;
      const trend = uptrend ? 'Uptrend' : downtrend ? 'Downtrend' : 'Range / Sideways';
      const trendStrength = Math.abs((sma20Val ?? 0) - (sma50Val ?? 0)) / ((sma50Val ?? 1)) > 0.02 ? 'Strong' : 'Weak';

      const rsiSignal = rsiVal > 70 ? 'Overbought — potential reversal risk' : rsiVal < 30 ? 'Oversold — potential bounce setup' : rsiVal > 55 ? 'Bullish momentum' : rsiVal < 45 ? 'Bearish momentum' : 'Neutral';
      const macdSignal = m !== null && s !== null && m > s ? 'Bullish (MACD above signal)' : m !== null && s !== null && m < s ? 'Bearish (MACD below signal)' : 'Neutral';

      const support = sr.filter((l) => l.type === 'support').map((l) => l.price).slice(-3);
      const resistance = sr.filter((l) => l.type === 'resistance').map((l) => l.price).slice(-3);
      const htfBias = htfVal !== null && last.close > htfVal ? 'Bullish (price above HTF SMA)' : htfVal !== null && last.close < htfVal ? 'Bearish (price below HTF SMA)' : 'Neutral';

      const nearUpper = bbUpper !== null && Math.abs(last.close - bbUpper) / bbUpper < 0.01;
      const nearLower = bbLower !== null && Math.abs(last.close - bbLower) / bbLower < 0.01;

      const bullCount = [uptrend, rsiVal > 50, m !== null && s !== null && m > s, htfVal !== null && last.close > htfVal, !nearUpper].filter(Boolean).length;
      const confidence = Math.round((bullCount / 5) * 100);

      const recommendation =
        bullCount >= 4 ? 'BULLISH — Favor long setups on pullbacks; trail stops below nearest support.' :
        bullCount <= 1 ? 'BEARISH — Favor short setups on rallies; trail stops above nearest resistance.' :
        'NEUTRAL — Wait for clearer confirmation. Range strategies preferred.';

      const summary = `${symbol} on the ${timeframe} timeframe is currently in a ${trendStrength.toLowerCase()} ${trend.toLowerCase()} with RSI at ${rsiVal.toFixed(1)} (${rsiSignal}). MACD is ${macdSignal.toLowerCase()}. The higher-timeframe bias is ${htfBias.toLowerCase()}. Recent candlestick patterns: ${patterns.length ? patterns.map((p) => p.pattern).join(', ') : 'none notable'}. Price is ${nearUpper ? 'near the upper Bollinger Band (extended)' : nearLower ? 'near the lower Bollinger Band (stretched)' : 'within the Bollinger range'}. Key support: ${support.map((p) => p.toFixed(2)).join(', ') || 'n/a'}. Key resistance: ${resistance.map((p) => p.toFixed(2)).join(', ') || 'n/a'}.`;

      setAnalysis({
        trend, trendStrength, rsi: rsiVal, rsiSignal, macdSignal,
        patterns: patterns.map((p) => p.pattern),
        support, resistance, htfBias, summary, recommendation, confidence,
      });
      setAnalyzing(false);
    }, 1100);
  });

  return (
    <div className="absolute inset-0 z-40 backdrop-blur-sm flex flex-col slide-in" style={{ background: 'var(--modal-overlay)' }}>
      <div className="flex items-center justify-between px-4 py-3 border-b border-border-base" style={{ background: 'var(--color-panel)' }}>
        <div className="flex items-center gap-2">
          <Brain className="w-4 h-4" style={{ color: 'var(--color-accent)' }} />
          <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>AI Analysis — {symbol} · {timeframe}</span>
        </div>
        <button onClick={onClose} className="p-1.5 rounded transition hover:bg-hover" style={{ color: 'var(--text-secondary)' }}>
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {analyzing && (
          <div className="flex flex-col items-center justify-center h-full" style={{ color: 'var(--text-secondary)' }}>
            <Brain className="w-12 h-12 mb-3 animate-pulse" style={{ color: 'var(--color-accent)' }} />
            <div className="text-sm">Running automated pattern detection, multi-timeframe analysis, and support/resistance mapping...</div>
          </div>
        )}

        {analysis && !analyzing && (
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="border rounded-lg p-4" style={{ borderColor: 'var(--color-border)', background: 'var(--color-input)' }}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>AI Confidence</span>
                <span className="text-lg font-mono font-semibold" style={{ color: 'var(--text-primary)' }}>{analysis.confidence}%</span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--color-border)' }}>
                <div className="h-full rounded-full transition-all" style={{ width: `${analysis.confidence}%`, background: analysis.confidence >= 60 ? 'var(--color-success)' : analysis.confidence >= 40 ? 'var(--color-warning)' : 'var(--color-danger)' }} />
              </div>
            </div>

            <div className="border rounded-lg p-4" style={analysis.recommendation.startsWith('BULLISH')
              ? { borderColor: 'color-mix(in srgb, var(--color-success) 40%, transparent)', background: 'color-mix(in srgb, var(--color-success) 5%, transparent)' }
              : analysis.recommendation.startsWith('BEARISH')
              ? { borderColor: 'color-mix(in srgb, var(--color-danger) 40%, transparent)', background: 'color-mix(in srgb, var(--color-danger) 5%, transparent)' }
              : { borderColor: 'var(--color-border)', background: 'var(--color-input)' }}>
              <div className="flex items-center gap-2 mb-2">
                {analysis.recommendation.startsWith('BULLISH') ? <TrendingUp className="w-4 h-4" style={{ color: 'var(--color-success)' }} /> :
                 analysis.recommendation.startsWith('BEARISH') ? <TrendingDown className="w-4 h-4" style={{ color: 'var(--color-danger)' }} /> :
                 <Activity className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />}
                <span className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>Recommendation</span>
              </div>
              <div className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{analysis.recommendation}</div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <SignalCard icon={<Activity className="w-4 h-4" />} label="Trend" value={analysis.trend} sub={analysis.trendStrength} />
              <SignalCard icon={<Zap className="w-4 h-4" />} label="RSI" value={analysis.rsi.toFixed(1)} sub={analysis.rsiSignal} />
              <SignalCard icon={<TrendingUp className="w-4 h-4" />} label="MACD" value={analysis.macdSignal.split(' ')[0]} sub={analysis.macdSignal} />
              <SignalCard icon={<Target className="w-4 h-4" />} label="HTF Bias" value={analysis.htfBias.split(' ')[0]} sub={analysis.htfBias} />
            </div>

            <div className="border rounded-lg p-4" style={{ borderColor: 'var(--color-border)', background: 'var(--color-input)' }}>
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="w-4 h-4" style={{ color: 'var(--color-accent)' }} />
                <span className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>Detected Candlestick Patterns</span>
              </div>
              {analysis.patterns.length ? (
                <div className="flex flex-wrap gap-2">
                  {analysis.patterns.map((p, i) => (
                    <span key={i} className="px-2 py-1 text-xs rounded border" style={{ background: 'var(--color-hover)', color: 'var(--text-primary)', borderColor: 'var(--color-border)' }}>{p}</span>
                  ))}
                </div>
              ) : <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>No notable patterns in recent candles.</div>}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="border rounded-lg p-4" style={{ borderColor: 'var(--color-border)', background: 'var(--color-input)' }}>
                <div className="text-xs uppercase tracking-wider mb-2" style={{ color: 'var(--color-success)' }}>Support Levels</div>
                {analysis.support.length ? analysis.support.map((p, i) => (
                  <div key={i} className="text-sm font-mono" style={{ color: 'var(--text-primary)' }}>${p.toFixed(2)}</div>
                )) : <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>None detected</div>}
              </div>
              <div className="border rounded-lg p-4" style={{ borderColor: 'var(--color-border)', background: 'var(--color-input)' }}>
                <div className="text-xs uppercase tracking-wider mb-2" style={{ color: 'var(--color-danger)' }}>Resistance Levels</div>
                {analysis.resistance.length ? analysis.resistance.map((p, i) => (
                  <div key={i} className="text-sm font-mono" style={{ color: 'var(--text-primary)' }}>${p.toFixed(2)}</div>
                )) : <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>None detected</div>}
              </div>
            </div>

            <div className="border rounded-lg p-4" style={{ borderColor: 'var(--color-border)', background: 'var(--color-input)' }}>
              <div className="flex items-center gap-2 mb-2">
                <Brain className="w-4 h-4" style={{ color: 'var(--color-primary)' }} />
                <span className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>Analyst Summary</span>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>{analysis.summary}</p>
              <p className="text-[10px] mt-3" style={{ color: 'var(--text-tertiary)' }}>Disclaimer: Automated analysis for informational purposes only. Not investment advice.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SignalCard({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub: string }) {
  return (
    <div className="border rounded-lg p-3" style={{ borderColor: 'var(--color-border)', background: 'var(--color-input)' }}>
      <div className="flex items-center gap-1.5 mb-1" style={{ color: 'var(--text-secondary)' }}>
        {icon}
        <span className="text-[10px] uppercase tracking-wider">{label}</span>
      </div>
      <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{value}</div>
      <div className="text-[10px] mt-0.5 leading-snug" style={{ color: 'var(--text-secondary)' }}>{sub}</div>
    </div>
  );
}
