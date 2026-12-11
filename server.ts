import dotenv from 'dotenv';
dotenv.config();
dotenv.config({ path: '.env.local', override: true });
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, chatConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  // Always serve the local data/request.csv directly as the default extract
  app.get('/data/request.csv', (_req: Request, res: Response) => {
    res.sendFile(path.resolve(__dirname, 'data', 'request.csv'));
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in .env.local.',
      });
      return;
    }

    const body = req.body as {
      messages?: unknown;
      dashboardContext?: unknown;
      language?: unknown;
    };

    if (!Array.isArray(body?.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'messages array is required.' });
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
      res.status(400).json({ error: 'At least one valid message is required.' });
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
          res.json({ reply, model });
          return;
        }
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        // If API key itself is invalid/rejected, fail immediately without retrying other models
        if (msg.includes('API_KEY_INVALID') || msg.includes('403') || msg.includes('PERMISSION_DENIED')) {
          res.status(403).json({
            error: 'Gemini API key was rejected. Please verify GEMINI_API_KEY in .env.local.',
          });
          return;
        }
      }
    }

    const errMsg = lastError instanceof Error ? lastError.message : String(lastError || 'Unknown error');
    res.status(502).json({
      error: `Unable to get a response from Gemini (${errMsg.slice(0, 160)}).`,
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NYC 311 Morning Operations server running on http://localhost:${PORT}`);
  });
}

startServer();
