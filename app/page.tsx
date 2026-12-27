'use client';
import { useEffect, useRef, useState } from 'react';
import Message from '@/components/Message';

type Msg = { role: 'user' | 'assistant'; content: string };
type Chat = { id: string; title: string; messages: Msg[] };
const btn = 'min-h-11 rounded-lg border border-line px-3 py-1.5 text-sm hover:border-accent transition';

export default function Home() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [id, setId] = useState('');
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(true);
  const [view, setView] = useState<'chat' | 'settings'>('chat');
  const [cfg, setCfg] = useState<{ configured: boolean; models: string[] }>();
  const [set, setSet] = useState({ dark: false, model: '', name: '', prefs: '' });
  const [ready, setReady] = useState(false);
  const [away, setAway] = useState(false);
  const [ask, setAsk] = useState<{ title: string; value?: string; ok: (v: string) => void }>();
  const stick = useRef(true);
  const stop = useRef<AbortController | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const chat = chats.find(c => c.id === id);

  useEffect(() => {
    try {
      setChats(JSON.parse(localStorage.getItem('z-chats') || '[]'));
      setSet(s => ({ ...s, ...JSON.parse(localStorage.getItem('z-set') || '{}') }));
    } catch {}
    setReady(true);
    fetch('/api/chat').then(r => r.json()).then(setCfg).catch(() => setError('Cannot reach the server.'));
  }, []);
  useEffect(() => { if (ready) document.documentElement.classList.toggle('dark', set.dark); }, [set.dark, ready]);
  useEffect(() => {
    if (!ready || busy) return; // save once after a reply, not on every frame
    try { localStorage.setItem('z-chats', JSON.stringify(chats)); localStorage.setItem('z-set', JSON.stringify(set)); }
    catch { setError('Browser storage is full. Delete some chats.'); }
  }, [chats, set, ready, busy]);
  useEffect(() => { const el = scroller.current; if (el && stick.current) el.scrollTop = el.scrollHeight; }, [chats]);
  const toBottom = () => { stick.current = true; scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' }); };

  async function run(cid: string, history: Msg[]) {
    const put = (content: string) => setChats(all => all.map(c => c.id === cid ? { ...c, messages: [...history, { role: 'assistant', content }] } : c));
    const ctl = new AbortController(); stop.current = ctl;
    setBusy(true); setError(''); put('');
    let text = '', shown = 0, frame = 0;
    stick.current = true;
    const reveal = () => { // even typing speed, at most one render per frame
      if (shown < text.length) { shown += Math.ceil((text.length - shown) / 12); put(text.slice(0, shown)); }
      frame = requestAnimationFrame(reveal);
    };
    frame = requestAnimationFrame(reveal);
    try {
      const res = await fetch('/api/chat', { method: 'POST', signal: ctl.signal, body: JSON.stringify({ messages: history, model: set.model, prefs: set.prefs }) });
      if (!res.ok) throw new Error(await res.text());
      const reader = res.body!.getReader(), dec = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        text += dec.decode(value, { stream: true });
      }
      if (!text) throw new Error('The model returned an empty reply.');
    } catch (e) {
      if (!ctl.signal.aborted) setError(e instanceof Error ? e.message : 'Network error.');
      if (!text) setChats(all => all.map(c => c.id === cid ? { ...c, messages: history } : c));
    }
    cancelAnimationFrame(frame);
    if (text) put(text);
    if (stop.current === ctl) setBusy(false);
  }
  function send(preset?: string) {
    const q = (preset ?? input).trim();
    if (!q || busy) return;
    const cid = chat?.id || crypto.randomUUID();
    const history: Msg[] = [...(chat?.messages || []), { role: 'user', content: q }];
    if (!chat) { setChats(all => [{ id: cid, title: q.slice(0, 40), messages: history }, ...all]); setId(cid); }
    setInput(''); run(cid, history);
  }
  function regenerate() {
    if (!chat) return;
    const last = chat.messages.map(m => m.role).lastIndexOf('user');
    run(chat.id, chat.messages.slice(0, last + 1));
  }
  function go(next: string, v: 'chat' | 'settings' = 'chat') { stop.current?.abort(); setId(next); setView(v); setOpen(false); setError(''); }
  function exportChat(ext: 'md' | 'txt') {
    if (!chat) return;
    const body = chat.messages.map(m => `${ext === 'md' ? '## ' : ''}${m.role === 'user' ? 'You' : 'Zestyco'}\n\n${m.content}`).join('\n\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([body], { type: 'text/plain' }));
    a.download = `zestyco-chat.${ext}`; a.click(); URL.revokeObjectURL(a.href);
  }
  const found = chats.filter(c => (c.title + c.messages.map(m => m.content).join(' ')).toLowerCase().includes(query.toLowerCase()));
  const logo = <span className="font-serif text-2xl">Zestyco<span className="text-accent">.</span></span>;

  return <div className="flex h-dvh overflow-hidden">
    {open && <div className="fixed inset-0 z-10 bg-black/40 md:hidden" onClick={() => setOpen(false)} />}
    <aside className={`fixed z-20 flex h-full w-72 flex-col gap-3 border-r border-line bg-side p-4 transition-transform duration-300 ease-out md:static ${open ? '' : '-translate-x-full md:translate-x-0'} ${wide ? '' : 'md:hidden'}`}>
      {logo}
      <button className={btn} onClick={() => go('')}>New chat</button>
      <input className={btn + ' bg-card'} placeholder="Search chats" value={query} onChange={e => setQuery(e.target.value)} />
      <p className="text-sm text-mute">Recent conversations</p>
      <div className="flex-1 overflow-y-auto">
        {!found.length && <p className="text-sm text-mute">No chats found.</p>}
        {found.map(c => <div key={c.id} className={`flex items-center gap-2 rounded-lg px-2 py-2 text-sm ${c.id === id ? 'bg-card' : ''}`}>
          <button className="flex-1 truncate text-left" onClick={() => go(c.id)}>{c.title}</button>
          <button aria-label="Rename chat" onClick={() => setAsk({ title: 'Rename chat', value: c.title, ok: t => setChats(all => all.map(x => x.id === c.id ? { ...x, title: t } : x)) })}>✎</button>
          <button aria-label="Delete chat" onClick={() => setAsk({ title: 'Delete this chat?', ok: () => { if (c.id === id) go(''); setChats(all => all.filter(x => x.id !== c.id)); } })}>✕</button>
        </div>)}
      </div>
      <button className={btn} onClick={() => go(id, 'settings')}>Settings</button>
      <div className="flex items-center gap-2 text-sm"><span className="grid h-8 w-8 place-items-center rounded-full bg-accent text-white">{(set.name || 'Y')[0].toUpperCase()}</span>{set.name || 'You'}</div>
    </aside>
    <main className="flex min-w-0 flex-1 flex-col">
      <header className="flex items-center gap-2 p-3">
        <button className={btn} aria-label="Toggle sidebar" onClick={() => { setOpen(!open); setWide(!wide); }}>☰</button>
        <span className="flex-1 truncate">{view === 'settings' ? 'Settings' : chat?.title}</span>
        {chat && view === 'chat' && <><button className={btn} onClick={() => exportChat('md')}>.md</button><button className={btn} onClick={() => exportChat('txt')}>.txt</button></>}
        <button className={btn} onClick={() => setSet({ ...set, dark: !set.dark })}>{set.dark ? 'Light' : 'Dark'}</button>
      </header>
      {view === 'settings' ? <section className="rise mx-auto w-full max-w-xl space-y-5 overflow-y-auto p-5">
        <p>API status: <b>{!cfg ? 'Checking…' : cfg.configured ? 'Configured' : 'Missing environment variables'}</b></p>
        <label className="block">Model<select className={btn + ' block w-full bg-card'} value={set.model} onChange={e => setSet({ ...set, model: e.target.value })}>{cfg?.models.map(m => <option key={m}>{m}</option>)}</select></label>
        <label className="block">Your name<input className={btn + ' block w-full bg-card'} value={set.name} onChange={e => setSet({ ...set, name: e.target.value })} /></label>
        <label className="block">How should Zestyco reply?<textarea className={btn + ' block w-full bg-card'} value={set.prefs} onChange={e => setSet({ ...set, prefs: e.target.value })} /></label>
        <p className="text-sm text-mute">{chats.length} chats saved in this browser.</p>
        <button className={btn} onClick={() => setAsk({ title: 'Delete all chats?', ok: () => { setChats([]); go('', 'settings'); } })}>Clear all chats</button>
      </section> : <>
        <div ref={scroller} className="flex-1 overflow-y-auto px-4" onScroll={e => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; setAway(!stick.current); }}><div className="mx-auto max-w-3xl">
          {!chat && <div className="rise mt-[18vh] text-center">{logo}<h1 className="mt-4 font-serif text-3xl md:text-5xl">What can I help you with today?</h1>
            <div className="mt-6 flex flex-wrap justify-center gap-2">{['Give me a business idea', 'Write an email', 'Teach me Python'].map(s => <button key={s} className={btn + ' bg-card'} onClick={() => send(s)}>{s}</button>)}</div></div>}
          {chat?.messages.map((m, i) => <Message key={chat.id + i} {...m} />)}
          {chat && !busy && <button className={btn + ' mb-4'} onClick={regenerate}>Regenerate</button>}
        </div></div>
        <footer className="relative mx-auto w-full max-w-3xl p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
          {away && chat && <button aria-label="Scroll to latest" className="rise absolute -top-12 left-1/2 h-11 w-11 -translate-x-1/2 rounded-full border border-line bg-card shadow" onClick={toBottom}>↓</button>}
          {error && <p role="alert" className="mb-2 text-sm text-accent">{error}</p>}
          <div className="flex items-end gap-2 rounded-3xl border border-line bg-card p-2 pl-4 shadow-sm focus-within:border-accent">
            <textarea className="max-h-40 flex-1 resize-none bg-transparent py-2 outline-none [field-sizing:content]" rows={1} placeholder="Message Zestyco" value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
            <button className="rounded-full bg-accent px-5 py-2 text-white" onClick={() => busy ? stop.current?.abort() : send()}>{busy ? 'Stop' : 'Send'}</button>
          </div>
        </footer>
      </>}
    </main>
    {!chat && view === 'chat' && <div aria-hidden className="glow" />}
    {ask && <div className="fixed inset-0 z-30 grid place-items-center bg-black/40 p-4" onClick={() => setAsk(undefined)}>
      <div role="dialog" aria-modal="true" aria-label={ask.title} className="rise w-full max-w-sm space-y-4 rounded-2xl bg-card p-5" onClick={e => e.stopPropagation()}>
        <p className="font-serif text-xl">{ask.title}</p>
        {ask.value !== undefined && <input autoFocus className={btn + ' w-full bg-bg'} value={ask.value} onChange={e => setAsk({ ...ask, value: e.target.value })} />}
        <div className="flex justify-end gap-2"><button className={btn} onClick={() => setAsk(undefined)}>Cancel</button>
          <button className={btn + ' bg-accent text-white'} onClick={() => { const v = ask.value?.trim(); if (v !== '') ask.ok(v || ''); setAsk(undefined); }}>Confirm</button></div>
      </div>
    </div>}
  </div>;
}
