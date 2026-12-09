import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface MenuItemInput {
  id: string;
  name: string;
  category: string;
  description?: string;
  price: number;
  dietary: string;
  available: boolean;
  featured?: boolean;
}

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '512kb' }));

  app.post('/api/dish-assistant', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Dish assistant is unavailable because GEMINI_API_KEY is not configured in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid request body.' });
      return;
    }

    const message = sanitizeText(body.message, 500);
    if (!message) {
      res.status(400).json({ error: 'Please enter a message or question about the menu.' });
      return;
    }

    const restaurantName = sanitizeText(body.restaurantName, 120) || 'this restaurant';
    const cuisineType = sanitizeText(body.cuisineType, 80);
    const rawCurrency = sanitizeText(body.currencySymbol, 8);
    const currencySymbol =
      !rawCurrency || rawCurrency === '$' || rawCurrency.toUpperCase() === 'USD'
        ? '₹'
        : rawCurrency;

    const rawMenu = Array.isArray(body.menuItems) ? body.menuItems.slice(0, 150) : [];
    const menuItems: MenuItemInput[] = rawMenu
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        id: sanitizeText(item.id, 128),
        name: sanitizeText(item.name, 120),
        category: sanitizeText(item.category, 80) || 'Menu',
        description: sanitizeText(item.description, 300),
        price: Number.isFinite(Number(item.price)) ? Number(item.price) : 0,
        dietary: sanitizeText(item.dietary, 20) || 'veg',
        available: Boolean(item.available),
        featured: Boolean(item.featured),
      }))
      .filter((item) => item.id && item.name);

    const validIds = new Set(menuItems.map((m) => m.id));

    const rawHistory = Array.isArray(body.history) ? body.history.slice(-10) : [];
    const history: ChatTurn[] = rawHistory
      .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
      .map((h) => ({
        role: h.role === 'assistant' ? ('assistant' as const) : ('user' as const),
        text: sanitizeText(h.text, 500),
      }))
      .filter((h) => h.text.length > 0);

    const menuCatalog =
      menuItems.length === 0
        ? 'No menu items are currently listed.'
        : menuItems
            .map((m) => {
              const tags = [
                m.dietary,
                m.featured ? 'chef signature' : '',
                m.available ? 'available' : 'SOLD OUT',
              ]
                .filter(Boolean)
                .join(', ');
              return `- [id:${m.id}] ${m.name} (${m.category}) — ${currencySymbol}${m.price} [${tags}]${
                m.description ? `: ${m.description}` : ''
              }`;
            })
            .join('\n');

    const systemInstruction = [
      `You are a warm, knowledgeable dining host and menu concierge for ${restaurantName}${
        cuisineType ? ` (${cuisineType})` : ''
      }.`,
      'Your job is to recommend dishes and drinks strictly from the live menu catalog below based on the guest’s cravings, dietary needs, budget, allergies, or group size.',
      'Rules:',
      '1. ONLY recommend items present in the menu catalog. Never invent dishes, prices, or ingredients not listed.',
      '2. Prioritize currently available items. Do not put SOLD OUT items in recommendedDishIds; if a guest asks about one, politely mention it is sold out and suggest an available alternative.',
      '3. Be concise (2–4 short sentences in plain conversational text, no markdown asterisks or code blocks).',
      '4. For allergen questions, note only what is listed and remind guests to confirm severe allergies with their server.',
      '5. Return up to 3 exact item IDs in recommendedDishIds and 2–3 short natural follow-up prompts in followUpPrompts.',
      '',
      'Live menu catalog:',
      menuCatalog,
    ].join('\n');

    const contents = [
      ...history.map((turn) => ({
        role: turn.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: turn.text }],
      })),
      {
        role: 'user',
        parts: [{ text: message }],
      },
    ];

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Warm, concise plain-text recommendation response (2-4 sentences).',
              },
              recommendedDishIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Up to 3 exact [id:...] values from the menu catalog that match best.',
              },
              followUpPrompts: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2-3 short follow-up questions a diner might tap next.',
              },
            },
            required: ['reply', 'recommendedDishIds', 'followUpPrompts'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      let parsed: {
        reply?: unknown;
        recommendedDishIds?: unknown;
        followUpPrompts?: unknown;
      } = {};
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = { reply: rawText, recommendedDishIds: [], followUpPrompts: [] };
      }

      const reply =
        typeof parsed.reply === 'string' && parsed.reply.trim()
          ? parsed.reply.trim()
          : 'I could not generate a suggestion right now. Please try asking about a category or dietary preference.';

      const recommendedDishIds = Array.isArray(parsed.recommendedDishIds)
        ? parsed.recommendedDishIds
            .filter((id): id is string => typeof id === 'string' && validIds.has(id))
            .slice(0, 3)
        : [];

      const followUpPrompts = Array.isArray(parsed.followUpPrompts)
        ? parsed.followUpPrompts
            .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
            .map((p) => p.trim().slice(0, 60))
            .slice(0, 3)
        : [];

      res.json({ reply, recommendedDishIds, followUpPrompts });
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : String(error);
      console.error('Gemini dish-assistant error:', errMsg);

      if (errMsg.includes('API_KEY_INVALID') || errMsg.includes('PERMISSION_DENIED') || errMsg.includes('403')) {
        res.status(403).json({
          error: 'Invalid or unauthorized Gemini API key. Please check Settings > Secrets.',
        });
        return;
      }
      if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
        res.status(429).json({
          error: 'Dish assistant is busy right now. Please try again in a moment.',
        });
        return;
      }
      res.status(502).json({
        error: 'Unable to reach the AI dish assistant right now. Please try again.',
      });
    }
  });

  if (!IS_PROD) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true' || Boolean(process.env.APP_URL);
    if (hmrDisabled) {
      const noWsViteClient = `
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends (typeof HTMLElement !== 'undefined' ? HTMLElement : Object) {
  close() { this.remove?.(); }
}
`;
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(noWsViteClient);
      });
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: hmrDisabled ? false : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`VisionStack server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
