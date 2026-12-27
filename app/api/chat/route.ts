export const runtime = 'nodejs';
export const maxDuration = 60;
const models = () => (process.env.AI_MODELS || '').split(',').map(s => s.trim()).filter(Boolean);
const hits = new Map<string, number[]>();
const fail = (msg: string, status: number) => new Response(msg, { status });

export function GET() {
  return Response.json({ configured: !!process.env.AI_API_KEY && models().length > 0, models: models() });
}

export async function POST(req: Request) {
  const { AI_API_KEY: key, AI_BASE_URL: base } = process.env;
  if (!key || !base || !models().length) return fail('Server is not configured. Set the AI_ variables.', 500);
  const ip = req.headers.get('x-forwarded-for') || 'local', now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (recent.length >= 20) return fail('Too many messages. Wait a minute and retry.', 429);
  hits.set(ip, [...recent, now]);
  try {
    const body = await req.json();
    const messages = (body.messages as { role: string; content: string }[])
      .filter(m => ['user', 'assistant'].includes(m.role) && typeof m.content === 'string')
      .slice(-30).map(({ role, content }) => ({ role, content }));
    if (JSON.stringify(messages).length > 100000) return fail('This chat is too long. Start a new one.', 413);
    const model = models().includes(body.model) ? body.model : models()[0];
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST', signal: req.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, stream: true, max_tokens: 3000, messages: [
        { role: 'system', content: `You are Zestyco, a helpful AI assistant created by Atif (Instagram: @atiiifff._). If asked who made you, say Atif made you and share this Instagram ID. If asked which AI model you run on, say you can't share technical details. Reply in the user's language. Use Markdown... ${String(body.prefs || '').slice(0, 1000)}` }, ...messages] })
    });
    if (!res.ok || !res.body) {
      const why: Record<number, string> = { 401: 'Invalid API key.', 402: 'Out of API credits or tokens.', 429: 'Provider rate limit reached. Retry shortly.' };
      return fail(why[res.status] || `AI provider error (${res.status}).`, res.status || 502);
    }
    let buf = '';
    const dec = new TextDecoder(), enc = new TextEncoder();
    return new Response(res.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, out) {
        buf += dec.decode(chunk, { stream: true });
        const lines = buf.split('\n'); buf = lines.pop()!;
        for (const l of lines) {
          if (!l.startsWith('data:')) continue;
          try { const t = JSON.parse(l.slice(5)).choices[0]?.delta?.content; if (t) out.enqueue(enc.encode(t)); } catch {}
        }
      }
    })), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' } });
  } catch {
    return fail('Could not reach the AI provider. Check your network and retry.', 502);
  }
}
