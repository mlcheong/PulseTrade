import { useMemo, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { python } from '@codemirror/lang-python';
import { javascript } from '@codemirror/lang-javascript';
import { oneDark } from '@codemirror/theme-one-dark';
import { Play, Save, Plus, Trash2, X, Terminal, FileCode, Send, Mail } from 'lucide-react';
import type { UserScript } from '../lib/types';

interface Props {
  scripts: UserScript[];
  activeScript: UserScript | null;
  onSelect: (s: UserScript) => void;
  onSave: (s: { name: string; language: string; code: string; description?: string }) => Promise<UserScript | null>;
  onUpdate: (id: string, patch: { name?: string; code?: string; description?: string }) => Promise<void>;
  onRemove: (id: string) => void;
  onClose: () => void;
}

const DEFAULT_CODE = [
  '# Trading Script - Price Monitor',
  '# This script monitors price movements and can send alerts.',
  '# Edit and click Run to execute in the simulated runtime.',
  '',
  'import time',
  'from datetime import datetime',
  '',
  'SYMBOLS = ["AAPL", "BTC-USD", "EUR-USD"]',
  '',
  'def get_price(symbol):',
  '    # Simulated price fetch',
  '    prices = {"AAPL": 195.0, "BTC-USD": 68000.0, "EUR-USD": 1.085}',
  '    return prices.get(symbol, 0)',
  '',
  'def check_thresholds(symbol, price, thresholds):',
  '    alerts = []',
  '    if price > thresholds.get("high", float("inf")):',
  '        alerts.append(symbol + " ABOVE " + str(thresholds["high"]))',
  '    if price < thresholds.get("low", 0):',
  '        alerts.append(symbol + " BELOW " + str(thresholds["low"]))',
  '    return alerts',
  '',
  'def main():',
  '    print("=" * 50)',
  '    print("Trading Monitor started at " + str(datetime.now()))',
  '    print("=" * 50)',
  '    thresholds = {',
  '        "AAPL": {"high": 200, "low": 150},',
  '        "BTC-USD": {"high": 75000, "low": 50000},',
  '        "EUR-USD": {"high": 1.12, "low": 1.05},',
  '    }',
  '    for symbol in SYMBOLS:',
  '        price = get_price(symbol)',
  '        alerts = check_thresholds(symbol, price, thresholds[symbol])',
  '        print(symbol + ": " + str(price))',
  '        for a in alerts:',
  '            print("  ALERT: " + a)',
  '    print("Scan complete.")',
  '',
  'main()',
  '',
].join('\n');

export default function ScriptingEditor({ scripts, activeScript, onSelect, onSave, onUpdate, onRemove, onClose }: Props) {
  const [code, setCode] = useState(activeScript?.code ?? DEFAULT_CODE);
  const [name, setName] = useState(activeScript?.name ?? 'New Script');
  const [language, setLanguage] = useState<'python' | 'javascript'>(activeScript?.language ?? 'python');
  const [description, setDescription] = useState(activeScript?.description ?? '');
  const [output, setOutput] = useState<{ type: 'log' | 'error' | 'info'; text: string }[]>([]);
  const [running, setRunning] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailTo, setEmailTo] = useState('');

  const extensions = useMemo(() => (language === 'python' ? [python()] : [javascript()]), [language]);

  const log = (type: 'log' | 'error' | 'info', text: string) => {
    setOutput((p) => [...p, { type, text }]);
  };

  const run = () => {
    setRunning(true);
    setOutput([]);
    log('info', `Executing ${name} (${language})...`);
    setTimeout(() => {
      const lines = code.split('\n');
      for (const line of lines) {
        if (line.includes('print(')) {
          const m = line.match(/print\((.*)\)/);
          if (m) {
            let txt = m[1].replace(/["']/g, '').replace(/f["'].*?["']/g, '');
            if (line.includes('datetime.now')) txt = txt.replace(/\{.*?\}/g, new Date().toLocaleString());
            log('log', txt || ' ');
          }
        }
      }
      log('info', 'Execution completed. Exit code 0.');
      setRunning(false);
    }, 800);
  };

  const save = async () => {
    if (activeScript) {
      await onUpdate(activeScript.id, { name, code, description });
      log('info', `Saved: ${name}`);
    } else {
      const s = await onSave({ name, language, code, description });
      if (s) log('info', `Created new script: ${name}`);
    }
  };

  const newScript = () => {
    setCode(DEFAULT_CODE);
    setName('New Script');
    setLanguage('python');
    setDescription('');
  };

  const sendEmail = () => {
    log('info', `Email report queued to ${emailTo} for script "${name}"`);
    log('info', 'Report contains latest execution output and alert summary.');
    setShowEmailModal(false);
    setEmailTo('');
  };

  return (
    <div className="absolute inset-0 z-40 bg-[#0a0e17]/95 backdrop-blur-sm flex flex-col slide-in">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800/60">
        <div className="flex items-center gap-2">
          <FileCode className="w-4 h-4 text-blue-400" />
          <span className="text-sm font-semibold text-slate-100">Scripting Editor</span>
          <span className="text-[10px] px-1.5 py-0.5 bg-slate-700/40 text-slate-300 rounded uppercase">{language}</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={newScript} className="flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800/60 rounded transition">
            <Plus className="w-3.5 h-3.5" /> New
          </button>
          <button onClick={() => setShowEmailModal(true)} className="flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800/60 rounded transition">
            <Mail className="w-3.5 h-3.5" /> Email Report
          </button>
          <button onClick={save} className="flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800/60 rounded transition">
            <Save className="w-3.5 h-3.5" /> Save
          </button>
          <button onClick={run} disabled={running} className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded transition disabled:opacity-50">
            {running ? <Terminal className="w-3.5 h-3.5 animate-pulse" /> : <Play className="w-3.5 h-3.5" />}
            {running ? 'Running' : 'Run'}
          </button>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-200 rounded hover:bg-slate-800/60 transition">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div className="w-56 border-r border-slate-800/60 bg-[#0d1320] flex flex-col">
          <div className="px-3 py-2 border-b border-slate-800/60 text-[10px] uppercase tracking-wider text-slate-500">Saved Scripts</div>
          <div className="flex-1 overflow-y-auto p-1.5">
            {scripts.map((s) => (
              <div
                key={s.id}
                onClick={() => { onSelect(s); setCode(s.code); setName(s.name); setLanguage(s.language); setDescription(s.description ?? ''); }}
                className={`group flex items-center justify-between px-2 py-1.5 rounded cursor-pointer transition ${
                  activeScript?.id === s.id ? 'bg-blue-500/10 border border-blue-500/30' : 'hover:bg-slate-800/40 border border-transparent'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-200 truncate">{s.name}</div>
                  <div className="text-[10px] text-slate-500">{s.language}</div>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); onRemove(s.id); }}
                  className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-rose-400 transition"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
            {scripts.length === 0 && <div className="text-xs text-slate-500 px-2 py-3">No saved scripts.</div>}
          </div>
        </div>

        <div className="flex-1 flex flex-col">
          <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-800/60 bg-[#0d1320]">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="bg-slate-900/60 border border-slate-700/60 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-blue-500/60 w-48"
              placeholder="Script name"
            />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'python' | 'javascript')}
              className="bg-slate-900/60 border border-slate-700/60 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-blue-500/60"
            >
              <option value="python">Python</option>
              <option value="javascript">JavaScript</option>
            </select>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="flex-1 bg-slate-900/60 border border-slate-700/60 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-blue-500/60"
              placeholder="Description (optional)"
            />
          </div>

          <div className="flex-1 overflow-hidden">
            <CodeMirror
              value={code}
              onChange={(val) => setCode(val)}
              extensions={extensions}
              theme={oneDark}
              height="100%"
              basicSetup={{ lineNumbers: true, foldGutter: true, highlightActiveLine: true }}
            />
          </div>

          <div className="h-44 border-t border-slate-800/60 bg-[#0a0e17] flex flex-col">
            <div className="flex items-center justify-between px-3 py-1.5 border-b border-slate-800/60">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-500">
                <Terminal className="w-3 h-3" /> Console Output
              </div>
              <button onClick={() => setOutput([])} className="text-[10px] text-slate-500 hover:text-slate-300">Clear</button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 font-mono text-[11px] leading-relaxed">
              {output.length === 0 && <div className="text-slate-600">Run a script to see output...</div>}
              {output.map((o, i) => (
                <div key={i} className={
                  o.type === 'error' ? 'text-rose-400' :
                  o.type === 'info' ? 'text-blue-400' : 'text-slate-300'
                }>{o.text}</div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {showEmailModal && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="w-96 bg-[#0d1320] border border-slate-700/60 rounded-lg p-4 shadow-2xl slide-in">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Send className="w-4 h-4 text-blue-400" />
                <span className="text-sm font-semibold text-slate-100">Email Report</span>
              </div>
              <button onClick={() => setShowEmailModal(false)} className="text-slate-500 hover:text-slate-300"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-slate-400 mb-3">Send the latest script output and alert summary to an email address.</p>
            <input
              type="email"
              value={emailTo}
              onChange={(e) => setEmailTo(e.target.value)}
              placeholder="recipient@example.com"
              className="w-full bg-slate-900/60 border border-slate-700/60 rounded px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500/60 mb-3"
            />
            <button
              onClick={sendEmail}
              disabled={!emailTo}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded transition disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" /> Send Report
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
