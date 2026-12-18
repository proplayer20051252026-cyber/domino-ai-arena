import cors from 'cors';
import express, { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DominoEngine } from './engine/DominoEngine.js';
import { MoveInput } from './engine/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const engine = new DominoEngine();
const sseClients = new Set<Response>();

app.use(cors());
app.use(express.json());
app.use(express.text({ type: 'text/*' }));

function broadcastState(): void {
  const payload = `data: ${JSON.stringify(engine.getHumanState())}\n\n`;
  for (const client of sseClients) {
    client.write(payload);
  }
}

function extractMoveInput(req: Request): MoveInput {
  const q = req.query;
  const rawBody = req.body;

  if (typeof rawBody === 'string' && rawBody.trim().length > 0) {
    return { cmd: rawBody.trim() };
  }

  const body =
    rawBody && typeof rawBody === 'object' ? (rawBody as Record<string, unknown>) : {};

  const cmd =
    typeof q.cmd === 'string'
      ? q.cmd
      : typeof body.cmd === 'string'
        ? body.cmd
        : undefined;

  const rawIndex = q.index ?? body.index;
  const index =
    typeof rawIndex === 'number'
      ? rawIndex
      : typeof rawIndex === 'string' && /^\d+$/.test(rawIndex.trim())
        ? Number(rawIndex.trim())
        : undefined;

  const tile =
    typeof q.tile === 'string'
      ? q.tile
      : typeof body.tile === 'string'
        ? body.tile
        : undefined;

  const rawEnd =
    typeof q.end === 'string'
      ? q.end
      : typeof body.end === 'string'
        ? body.end
        : undefined;
  const end = rawEnd as 'left' | 'right' | undefined;

  const rawAction =
    typeof q.action === 'string'
      ? q.action
      : typeof body.action === 'string'
        ? body.action
        : undefined;
  const action =
    rawAction === 'draw' || rawAction === 'pass' ? rawAction : undefined;

  return { cmd, index, tile, end, action };
}

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/state.json', (_req, res) => {
  res.json(engine.getAgentState());
});

app.get('/state.txt', (_req, res) => {
  res.type('text/plain; charset=utf-8').send(engine.formatAgentText());
});

function handleAgentMove(req: Request, res: Response): void {
  const input = extractMoveInput(req);
  const result = engine.parseAndApplyMove('agent', input);

  if (!result.ok) {
    res.status(400).json({
      ok: false,
      error: result.error,
      legalMoves: result.legalMoves,
      text: engine.formatAgentText(),
    });
    return;
  }

  broadcastState();
  res.json({
    ok: true,
    move: result.move,
    state: engine.getAgentState(),
  });
}

app.get('/move', handleAgentMove);
app.post('/move', handleAgentMove);

app.get('/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  sseClients.add(res);
  res.write(`data: ${JSON.stringify(engine.getHumanState())}\n\n`);

  const keepAlive = setInterval(() => {
    res.write(': ping\n\n');
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
});

app.get('/api/human/state', (_req, res) => {
  res.json(engine.getHumanState());
});

app.post('/api/setup', (req, res) => {
  const state = engine.setup(req.body ?? {});
  broadcastState();
  res.json(state);
});

app.post('/api/settings', (req, res) => {
  const state = engine.updateSettings(req.body ?? {});
  broadcastState();
  res.json(state);
});

app.post('/api/human/move', (req, res) => {
  const input = extractMoveInput(req);
  const result = engine.parseAndApplyMove('human', input);

  if (!result.ok) {
    res.status(400).json({
      ok: false,
      error: result.error,
      legalMoves: result.legalMoves,
      state: engine.getHumanState(),
    });
    return;
  }

  broadcastState();
  res.json({
    ok: true,
    move: result.move,
    state: engine.getHumanState(),
  });
});

app.post('/api/next-round', (_req, res) => {
  const state = engine.nextRound();
  broadcastState();
  res.json(state);
});

app.post('/api/rematch', (_req, res) => {
  const state = engine.rematch();
  broadcastState();
  res.json(state);
});

const clientDistPath = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (
      req.path.startsWith('/api/') ||
      req.path === '/state.json' ||
      req.path === '/state.txt' ||
      req.path === '/move' ||
      req.path === '/events' ||
      req.path === '/health'
    ) {
      next();
      return;
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

const PORT = Number(process.env.PORT) || 3001;
app.listen(PORT, () => {
  console.log(`Domino AI Arena listening on http://localhost:${PORT}`);
});
