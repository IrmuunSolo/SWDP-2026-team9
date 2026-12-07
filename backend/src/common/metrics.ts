import type { INestApplication } from '@nestjs/common';
import type { Express, NextFunction, Request, Response } from 'express';
import { collectDefaultMetrics, Counter, Histogram, Registry } from 'prom-client';

const labelNames = ['method', 'route', 'status_code'] as const;
const standardMethods = new Set([
  'GET',
  'HEAD',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'OPTIONS',
  'CONNECT',
  'TRACE',
]);

function routePattern(req: Request): string {
  const route = req.route?.path;
  if (typeof route === 'string') return route.startsWith('/') ? route : `/${route}`;
  if (Array.isArray(route) && route.every((part) => typeof part === 'string')) {
    return route.join('|');
  }
  return 'unmatched';
}

export function configureMetrics(app: INestApplication, registry = new Registry()): Registry {
  collectDefaultMetrics({ register: registry });

  const requests = new Counter({
    name: 'http_requests_total',
    help: 'Total number of completed HTTP requests',
    labelNames,
    registers: [registry],
  });
  const duration = new Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duration of completed HTTP requests in seconds',
    labelNames,
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
    registers: [registry],
  });

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/metrics') {
      next();
      return;
    }

    const stopTimer = duration.startTimer();
    res.once('finish', () => {
      const labels = {
        method: standardMethods.has(req.method) ? req.method : 'OTHER',
        route: routePattern(req),
        status_code:
          res.statusCode >= 100 && res.statusCode <= 599 ? String(res.statusCode) : 'other',
      };
      requests.inc(labels);
      stopTimer(labels);
    });
    next();
  });

  const server = app.getHttpAdapter().getInstance() as Express;
  server.get('/metrics', (_req: Request, res: Response) => {
    void registry
      .metrics()
      .then((body) => {
        res.setHeader('Content-Type', registry.contentType);
        res.end(body);
      })
      .catch(() => {
        if (!res.headersSent) res.status(500).type('text/plain').end('Metrics unavailable');
      });
  });

  return registry;
}
