import type { IncomingMessage, ServerResponse } from 'http';
import { GoogleGenAI } from '@google/genai';

const MODEL_CANDIDATES = Array.from(
  new Set(
    [
      process.env.GEMINI_MODEL,
      'gemini-3.5-flash',
      'gemini-3.5-flash-lite',
      'gemini-4-hydrogen',
    ].filter((m): m is string => Boolean(m && m.trim()))
  )
);

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

function sendJson(res: ServerResponse, status: number, payload: Record<string, unknown>) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const existing = (req as IncomingMessage & { body?: unknown }).body;
  if (existing && typeof existing === 'object') {
    return existing as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    sendJson(res, 503, { error: 'GEMINI_API_KEY is not configured in Vercel environment variables.' });
    return;
  }

  let body: { messages?: unknown; dashboardContext?: unknown; language?: unknown };
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON request body.' });
    return;
  }

  if (!Array.isArray(body?.messages) || body.messages.length === 0) {
    sendJson(res, 400, { error: 'messages array is required.' });
    return;
  }

  const sanitizedMessages: ChatMessage[] = body.messages
    .slice(-14)
    .filter(
      (m): m is ChatMessage =>
        Boolean(m) &&
        typeof m === 'object' &&
        (m.role === 'user' || m.role === 'model') &&
        typeof m.text === 'string' &&
        m.text.trim().length > 0
    )
    .map((m) => ({
      role: m.role,
      text: m.text.slice(0, 4000),
    }));

  if (sanitizedMessages.length === 0) {
    sendJson(res, 400, { error: 'At least one valid message is required.' });
    return;
  }

  const dashboardContext =
    typeof body.dashboardContext === 'string' ? body.dashboardContext.slice(0, 16000) : '';
  const language = body.language === 'hinglish' ? 'hinglish' : 'en';

  const languageInstruction =
    language === 'hinglish'
      ? '5. The user may write or speak in Hindi (Devanagari or Roman) or Hinglish. Understand the Hindi intent completely, and reply in clear Hinglish (Hindi sense and phrasing written in Roman/English letters mixed with English dashboard terms like "open rate", "borough", "aging", "requests", and exact numbers/#UniqueKey IDs). Keep it concise and easy to read and listen to.'
      : '5. Respond in clear, concise English.';

  const systemInstruction = `You are the UVLens NYC 311 Dashboard Assistant.
Your job is to answer questions about the UVLens dashboard, its loaded NYC 311 dataset, boroughs, complaint categories, aging unresolved requests, priority review rules, anomalies, and shift handoff insights.

Rules:
1. Ground every answer in the Live Dashboard Context below. Cite exact numbers, percentages, borough names, categories, and #UniqueKey IDs when present.
2. Never fabricate counts, IDs, or statistics that are not in the context. If a specific detail isn't in the current slice, say so clearly and suggest which page or filter in the dashboard shows it (Dashboard, Borough Comparison, Complaint Analysis, Aging Requests, Evidence Explorer, Priority Review, Shift Handoff, or Upload Dataset).
3. Keep answers concise, structured, and easy to scan (short paragraphs or bullet points).
4. If the user asks something completely unrelated to the dashboard or NYC 311 operations, politely let them know you are focused on answering questions about the UVLens dashboard and its data.
${languageInstruction}

Live Dashboard Context:
${dashboardContext}`;

  const contents = sanitizedMessages.map((m) => ({
    role: m.role,
    parts: [{ text: m.text }],
  }));

  const ai = new GoogleGenAI({ apiKey });

  let lastError: unknown = null;
  for (const model of MODEL_CANDIDATES) {
    try {
      const result = await ai.models.generateContent({
        model,
        contents,
        config: { systemInstruction },
      });
      const reply = result.text?.trim();
      if (reply) {
        sendJson(res, 200, { reply, model });
        return;
      }
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('API_KEY_INVALID') || msg.includes('403') || msg.includes('PERMISSION_DENIED')) {
        sendJson(res, 403, {
          error: 'Gemini API key was rejected. Please verify GEMINI_API_KEY in Vercel environment variables.',
        });
        return;
      }
    }
  }

  const errMsg = lastError instanceof Error ? lastError.message : String(lastError || 'Unknown error');
  sendJson(res, 502, {
    error: `Unable to get a response from Gemini (${errMsg.slice(0, 160)}).`,
  });
}
