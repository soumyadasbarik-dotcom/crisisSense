import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAZETTEER } from '../shared/gazetteer.js';
import { IngestRequestSchema, OperatorUpdateSchema } from '../shared/schemas.js';
import { isGeminiConfigured } from './agents/geminiClient.js';
import { PROMPT_VERSIONS } from './agents/prompts/index.js';
import { runTrustEvaluation } from './data/labelledEvalSet.js';
import { defaultStore, IncidentStore } from './store/incidentStore.js';

export function createApp(store: IncidentStore = defaultStore) {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
    })
  );

  app.use(cors());
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'CrisisSense',
      geminiConfigured: isGeminiConfigured(),
      promptVersions: PROMPT_VERSIONS,
      prototypeDisclaimer:
        'Decision-support prototype only — not a real emergency service.',
    });
  });

  app.get('/api/gazetteer', (_req, res) => {
    res.json({ entries: GAZETTEER });
  });

  app.get('/api/incidents', (_req, res) => {
    res.json({
      incidents: store.getAll(),
      replay: store.getReplayState(),
      geminiConfigured: isGeminiConfigured(),
    });
  });

  app.post('/api/ingest', async (req, res) => {
    const parsed = IngestRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid request payload',
        details: parsed.error.issues,
      });
      return;
    }

    try {
      const outcome = await store.ingestMessages(parsed.data.messages, {
        forceFallback: parsed.data.forceFallback,
      });
      res.status(201).json({
        ...outcome,
        incidents: store.getAll(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Triage failed';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/incidents/:id/verify', (req, res) => {
    const parsed = OperatorUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid operator update payload',
        details: parsed.error.issues,
      });
      return;
    }

    const updated = store.applyOperatorAction(req.params.id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Incident not found' });
      return;
    }

    res.json({
      incident: updated,
      incidents: store.getAll(),
    });
  });

  app.post('/api/replay/next', async (req, res) => {
    const forceFallback = Boolean(req.body?.forceFallback);
    const step = await store.stepReplay({ forceFallback });
    res.json({
      ...step,
      incidents: store.getAll(),
    });
  });

  app.post('/api/replay/reset', (_req, res) => {
    store.reset();
    res.json({
      ok: true,
      incidents: store.getAll(),
      replay: store.getReplayState(),
    });
  });

  app.get('/api/eval', async (req, res) => {
    const forceFallback = req.query.fallback === 'true';
    const summary = await runTrustEvaluation({ forceFallback });
    res.json(summary);
  });
// Serve built client static files in production
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const clientDist = [
    path.resolve(__dirname, '..'),
    path.resolve(__dirname, '../client'),
    path.resolve(__dirname, '../../client'),
    path.resolve(process.cwd(), 'dist'),
    path.resolve(process.cwd(), 'dist/client'),
  ].find((dir) => fs.existsSync(path.join(dir, 'index.html')));

  if (clientDist) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.status(500).send(`index.html not found. Checked from ${__dirname} and ${process.cwd()}`);
    });
  }

  return app;
}
