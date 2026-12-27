'use client';
import { memo, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import gfm from 'remark-gfm';
import highlight from 'rehype-highlight';

export function Copy({ get }: { get: () => string }) {
  const [done, setDone] = useState(false);
  return <button className="text-xs text-mute hover:text-accent" onClick={async () => {
    await navigator.clipboard.writeText(get()); setDone(true); setTimeout(() => setDone(false), 1500);
  }}>{done ? 'Copied' : 'Copy'}</button>;
}
function Pre(props: React.ComponentProps<'pre'>) {
  const ref = useRef<HTMLPreElement>(null);
  return <div><div className="text-right"><Copy get={() => ref.current?.textContent || ''} /></div><pre ref={ref}>{props.children}</pre></div>;
}
function Message({ role, content }: { role: string; content: string }) {
  const user = role === 'user';
  return <div className={`rise my-5 ${user ? 'ml-auto w-fit max-w-[85%]' : ''}`}>
    {user ? <div className="whitespace-pre-wrap break-words rounded-2xl bg-side px-4 py-2.5">{content}</div>
      : content ? <div className="md break-words leading-7"><Markdown remarkPlugins={[gfm]} rehypePlugins={[highlight]} components={{ pre: Pre }}>{content}</Markdown></div>
      : <div className="h-3 w-3 animate-ping rounded-full bg-accent" aria-label="Thinking" />}
    {content && <Copy get={() => content} />}
  </div>;
}
export default memo(Message);
