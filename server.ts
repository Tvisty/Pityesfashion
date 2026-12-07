import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import {
  handleCreatePaymentIntent,
  handleStripeConfig,
  handleStripeWebhook,
  handleVerifyPayment,
} from './server/stripeService.ts';

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Stripe webhook endpoint requires the raw unparsed request body for signature verification
  app.post(
    '/api/stripe/webhook',
    express.raw({ type: 'application/json', limit: '512kb' }),
    (req: Request, res: Response) => {
      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
      const result = handleStripeWebhook(rawBody, req.headers['stripe-signature']);
      return res.status(result.status).set('Cache-Control', 'no-store').json(result.body);
    }
  );

  app.use(express.json({ limit: '256kb' }));

  app.get('/api/stripe/config', (_req: Request, res: Response) => {
    const result = handleStripeConfig();
    return res.status(result.status).set('Cache-Control', 'no-store').json(result.body);
  });

  app.post('/api/stripe/create-payment-intent', async (req: Request, res: Response) => {
    const result = await handleCreatePaymentIntent(req.body);
    return res.status(result.status).set('Cache-Control', 'no-store').json(result.body);
  });

  app.post('/api/stripe/verify-payment', async (req: Request, res: Response) => {
    const result = await handleVerifyPayment(req.body);
    return res.status(result.status).set('Cache-Control', 'no-store').json(result.body);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (/\.(webp|png|jpe?g|svg|avif|ico)$/i.test(filePath)) {
            res.setHeader(
              'Cache-Control',
              'public, max-age=31536000, stale-while-revalidate=86400'
            );
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PIT YES server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PIT YES server:', err);
  process.exit(1);
});
