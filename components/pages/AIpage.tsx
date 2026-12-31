'use client';
import { useRef, useState } from 'react';
import { Bot, Mic, Send } from 'lucide-react';
import { supabase } from '@/lib/supabase';

const IDEAS = ['Aaj kitne students absent hain?', 'Is mahine fee kitni collect hui?', 'Kis class ki attendance sab se zyada hai?', 'Kin students ki fee pending hai?', 'Aaj kaun se teachers absent hain?', 'Kamzor subjects kaun se hain? Behtari ke mashwaray dein.', 'Baar baar absent rehne wale students kaun hain?', 'Pending fee ke liye parent ko reminder message draft karein.'];
type Msg = { role: 'user' | 'assistant'; content: string };

export default function AIPage() {
  const [msgs, setMsgs] = useState<Msg[]>([]); const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [listening, setListening] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  async function ask(q: string) {
    if (!q.trim() || busy) return;
    const next: Msg[] = [...msgs, { role: 'user', content: q }]; setMsgs(next); setText(''); setBusy(true);
    const { data } = await supabase.auth.getSession();
    try {
      const r = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` }, body: JSON.stringify({ message: q, history: msgs.slice(-6) }) });
      const j = await r.json();
      setMsgs([...next, { role: 'assistant', content: j.answer || j.error || 'Koi jawab nahi mila.' }]);
    } catch { setMsgs([...next, { role: 'assistant', content: 'Network error. Dobara koshish karein.' }]); }
    setBusy(false); setTimeout(() => end.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  }
  function voice() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return alert('Is browser mein voice support nahi. Chrome use karein.');
    const r = new SR(); r.lang = 'en-US'; r.onstart = () => setListening(true); r.onend = () => setListening(false);
    r.onresult = (e: any) => ask(e.results[0][0].transcript); r.start();
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div><h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy"><Bot className="text-soft" /> AI School Assistant</h1><p className="text-sm text-slate-500">Jawab sirf aap ke school ke us data se aate hain jo aap dekh sakte hain. Urdu, Roman Urdu ya English mein poochein.</p></div>
      {msgs.length === 0 && <div className="flex flex-wrap gap-2">{IDEAS.map((i) => <button key={i} onClick={() => ask(i)} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm text-navy hover:border-royal">{i}</button>)}</div>}
      <div className="space-y-3">{msgs.map((m, i) => <div key={i} className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm ${m.role === 'user' ? 'ml-auto bg-gradient-to-r from-royal to-soft text-white' : 'bg-white shadow'}`}>{m.content}</div>)}{busy && <div className="spinner" />}<div ref={end} /></div>
      <form onSubmit={(e) => { e.preventDefault(); ask(text); }} className="sticky bottom-3 flex gap-2 rounded-2xl bg-white p-2 shadow-xl">
        <input className="input !border-0" value={text} onChange={(e) => setText(e.target.value)} placeholder="Sawal likhein…" />
        <button type="button" onClick={voice} className={`btn btn-ghost ${listening ? '!bg-red-50 !text-red-600' : ''}`} aria-label="Voice"><Mic className="h-4 w-4" /></button>
        <button className="btn btn-primary" disabled={busy} aria-label="Send"><Send className="h-4 w-4" /></button>
      </form>
    </div>
  );
}
