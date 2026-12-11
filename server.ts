import dotenv from 'dotenv';
dotenv.config();
dotenv.config({ path: '.env.local', override: true });
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type, type FunctionDeclaration } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';
const isProd = process.env.NODE_ENV === 'production';

const copilotTools: FunctionDeclaration[] = [
  {
    name: 'applyFilter',
    description:
      'Filter the NYC 311 dashboard dataset by borough, problem, agency, status, ageBucket, day, or keyword search.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        borough: {
          type: Type.STRING,
          description: 'Borough name (e.g. BROOKLYN, BRONX, MANHATTAN, QUEENS, STATEN ISLAND, or ALL).',
        },
        problem: {
          type: Type.STRING,
          description: 'Exact problem / complaint type string (e.g. Noise - Residential, HEAT/HOT WATER, Rodent, or ALL).',
        },
        agency: {
          type: Type.STRING,
          description: 'Agency acronym (e.g. NYPD, HPD, DOT, DOHMH, DHS, DSNY, DEP, or ALL).',
        },
        status: {
          type: Type.STRING,
          description: 'Status filter: ALL, OPEN_ONLY, OVERDUE_48, Open, In Progress, or Closed.',
        },
        ageBucket: {
          type: Type.STRING,
          description: 'Age filter for open requests: ALL, >24h, >48h, or >72h.',
        },
        day: {
          type: Type.STRING,
          description: 'Specific date YYYY-MM-DD or ALL.',
        },
        search: {
          type: Type.STRING,
          description: 'Keyword or street name search query.',
        },
      },
    },
  },
  {
    name: 'clearFilters',
    description: 'Reset all active dashboard filters back to the full extract.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        confirm: {
          type: Type.BOOLEAN,
          description: 'Set to true to clear all active filters.',
        },
      },
      required: ['confirm'],
    },
  },
  {
    name: 'navigateToTab',
    description: 'Switch the active dashboard tab or visualization chart view.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab: {
          type: Type.STRING,
          description: 'Target tab: brief, viz, compare, or anomalies.',
        },
        chart: {
          type: Type.STRING,
          description: 'Optional chart view when tab is viz: boroughs, timeline, heatmap, or problems.',
        },
      },
      required: ['tab'],
    },
  },
  {
    name: 'inspectRequest',
    description: 'Highlight and focus a specific service request by its Unique Key ID in the table.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        uniqueKey: {
          type: Type.STRING,
          description: 'The Unique Key ID of the 311 service request.',
        },
      },
      required: ['uniqueKey'],
    },
  },
  {
    name: 'exportCSV',
    description: 'Download the currently filtered 311 requests as a CSV file for shift handoff.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        filenamePrefix: {
          type: Type.STRING,
          description: 'Short descriptor for the exported CSV filename.',
        },
      },
    },
  },
];

interface IncomingMessage {
  role: 'user' | 'model';
  text: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg === 'MISSING_API_KEY') {
    return {
      status: 503,
      message:
        'Gemini API key is not configured. Add GEMINI_API_KEY in the Settings > Secrets panel.',
    };
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Gemini API key rejected. Verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached. Wait a moment before retrying.',
    };
  }
  return {
    status: 500,
    message: `Analyst request failed: ${msg.slice(0, 200)}`,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, geminiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/copilot', async (req: Request, res: Response) => {
    const body = req.body as {
      messages?: unknown;
      contextSummary?: unknown;
      thinkingDepth?: unknown;
    };

    if (!Array.isArray(body?.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'messages array is required.' });
      return;
    }

    const sanitizedMessages: IncomingMessage[] = body.messages
      .slice(-14)
      .filter(
        (m): m is IncomingMessage =>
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

    const contextSummary =
      typeof body.contextSummary === 'string' ? body.contextSummary.slice(0, 12000) : '';

    const thinkingLevel =
      body.thinkingDepth === 'deep' ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW;

    let ai: GoogleGenAI;
    try {
      ai = getGeminiClient();
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
      }
    });

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!closed) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    const systemInstruction = `You are an NYC 311 Operations Analyst Copilot assisting the morning shift analyst.
You have the current extract summary, active filters, KPIs, anomaly spikes, and top sample request rows in the context below.

Rules:
1. Be concise, precise, and cite exact numbers and Unique Key IDs (e.g. #61490101) present in the data.
2. Clearly distinguish direct observations in the extract from operational hypotheses (e.g. DOT permits, weather, events, agency routing lag).
3. Explicitly note comparison limits when relevant (e.g. a 4-day extract cannot establish weekly seasonality; Census per-capita rates exclude daytime commuter volume; small-n cells under 5 have high variance).
4. Never fabricate requests, IDs, or statistics not present in the context. If something is not visible in the current slice, state that clearly and offer to adjust filters via tools.
5. Call tools (applyFilter, clearFilters, navigateToTab, inspectRequest, exportCSV) whenever the analyst asks to filter, jump to a chart/case, reset, or export.

Current Dataset & View Context:
${contextSummary}`;

    const contents = sanitizedMessages.map((m) => ({
      role: m.role,
      parts: [{ text: m.text }],
    }));

    try {
      const stream = await ai.models.generateContentStream({
        model: GEMINI_MODEL,
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel },
          tools: [{ functionDeclarations: copilotTools }],
        },
      });

      const collectedToolCalls: Array<{ id?: string; name?: string; args?: Record<string, unknown> }> = [];
      let emittedText = '';
      const rawModelParts: Array<Record<string, unknown>> = [];

      for await (const chunk of stream) {
        if (closed) break;
        if (chunk.text) {
          emittedText += chunk.text;
          sendEvent({ type: 'delta', text: chunk.text });
        }
        if (chunk.functionCalls && chunk.functionCalls.length > 0) {
          for (const fc of chunk.functionCalls) {
            collectedToolCalls.push({
              id: fc.id,
              name: fc.name,
              args: (fc.args || {}) as Record<string, unknown>,
            });
          }
        }
        const parts = chunk.candidates?.[0]?.content?.parts;
        if (parts) {
          for (const p of parts) {
            rawModelParts.push(p as Record<string, unknown>);
          }
        }
      }

      if (collectedToolCalls.length > 0 && !closed) {
        sendEvent({ type: 'tool_calls', calls: collectedToolCalls });

        // If the model emitted tool calls without a follow-up summary, run the tool-response turn
        if (emittedText.trim().length < 15) {
          const followUpStream = await ai.models.generateContentStream({
            model: GEMINI_MODEL,
            contents: [
              ...contents,
              {
                role: 'model',
                parts: rawModelParts.length > 0
                  ? (rawModelParts as never)
                  : collectedToolCalls.map((fc) => ({
                      functionCall: { id: fc.id, name: fc.name, args: fc.args },
                    })),
              },
              {
                role: 'user',
                parts: collectedToolCalls.map((fc) => ({
                  functionResponse: {
                    id: fc.id,
                    name: fc.name || 'tool',
                    response: { status: 'executed', applied: fc.args || {} },
                  },
                })),
              },
            ],
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel },
            },
          });

          for await (const chunk of followUpStream) {
            if (closed) break;
            if (chunk.text) {
              sendEvent({ type: 'delta', text: chunk.text });
            }
          }
        }
      }

      sendEvent({ type: 'done' });
      res.end();
    } catch (err) {
      const mapped = mapGeminiError(err);
      sendEvent({ type: 'error', message: mapped.message });
      res.end();
    }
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
