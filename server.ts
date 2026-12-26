import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { initDatabase } from './server/db/database.ts';
import accountingRoutes from './server/routes/accounting.ts';
import aiRoutes from './server/routes/ai.ts';
import analyticsRoutes from './server/routes/analytics.ts';
import authRoutes from './server/routes/auth.ts';
import billingRoutes from './server/routes/billing.ts';
import customerRoutes from './server/routes/customers.ts';
import expenseRoutes from './server/routes/expenses.ts';
import jewelleryRoutes from './server/routes/jewellery.ts';
import paymentRoutes from './server/routes/payments.ts';
import purchaseRoutes from './server/routes/purchases.ts';
import rateRoutes from './server/routes/rates.ts';
import supplierRoutes from './server/routes/suppliers.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function bootstrap() {
  await initDatabase();

  const app = express();
  app.set('trust proxy', 1);

  // Security headers configured to coexist cleanly with Vite dev scripts & preview iframe
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );

  // Strict origin handling for CORS (never wildcard with credentials)
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        const allowed = process.env.APP_URL ? [process.env.APP_URL] : [];
        if (
          origin.includes('localhost') ||
          origin.includes('127.0.0.1') ||
          origin.endsWith('.run.app') ||
          allowed.includes(origin)
        ) {
          return cb(null, true);
        }
        return cb(null, false);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true, limit: '4mb' }));

  // Serve uploaded product imagery safely with path confinement
  const uploadsDir = path.resolve(process.cwd(), 'server', 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  app.use(
    '/uploads',
    express.static(uploadsDir, {
      dotfiles: 'ignore',
      index: false,
      fallthrough: true,
    })
  );

  // REST API routes
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });
  app.use('/api/auth', authRoutes);
  app.use('/api/jewellery', jewelleryRoutes);
  app.use('/api/config', rateRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/customers', customerRoutes);
  app.use('/api/suppliers', supplierRoutes);
  app.use('/api/billing', billingRoutes);
  app.use('/api/purchases', purchaseRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/expenses', expenseRoutes);
  app.use('/api/accounting', accountingRoutes);

  // Unknown API route 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Centralized error handler
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = typeof err?.status === 'number' ? err.status : 500;
    const message =
      err?.code === 11000
        ? 'A record with this unique identifier already exists.'
        : err?.message || 'An unexpected server error occurred.';
    if (status >= 500) {
      console.error('[AURELIA API ERROR]', err);
    }
    res.status(status).json({ error: message });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AURELIA AI server running on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start AURELIA AI server:', err);
  process.exit(1);
});
