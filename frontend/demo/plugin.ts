import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { idSchema, routes } from '@campusfind/contracts';
import type { Plugin } from 'vite';
import { demoMyPostsRoute } from '../src/api/demoRoutes';
import { createDemoApi, DemoError, parse } from './api';
import { seedDemo, type Photo } from './data';

const prefix = '/api/v1';
const inboxPath = '/__demo/inbox';
const maxBodyBytes = 5 * 1024 * 1024 + 16 * 1024;
const endpoints = [...routes, demoMyPostsRoute].map((route) => {
  const names = Array.from(route.path.matchAll(/\{(\w+)\}/g), (match) => match[1]);
  const pattern = new RegExp('^' + prefix + route.path.replace(/\{\w+\}/g, '([^/]+)') + '$');
  return { route, names, pattern };
});

function cookie(req: IncomingMessage, name: string) {
  return req.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(name + '='))
    ?.slice(name.length + 1);
}

async function readBody(req: IncomingMessage, upload: boolean): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  // Drain the request while keeping the buffered data bounded.
  for await (const chunk of req) {
    const part = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += part.length;
    if (size <= maxBodyBytes) chunks.push(part);
  }
  if (size > maxBodyBytes) throw new DemoError(413, 'PAYLOAD_TOO_LARGE', 'Файлын хэмжээ хэтэрсэн.');
  if (size === 0) return undefined;
  const bytes = Buffer.concat(chunks);
  try {
    if (!upload) return JSON.parse(bytes.toString('utf8'));
    const contentType = req.headers['content-type'];
    if (!contentType?.startsWith('multipart/form-data;')) throw new Error('Invalid multipart type');
    const form = await new Request('http://localhost', {
      method: 'POST',
      headers: { 'Content-Type': contentType },
      body: new Uint8Array(bytes),
    }).formData();
    const files = form.getAll('file');
    const file = files[0];
    if (files.length !== 1 || !(file instanceof File)) throw new Error('Invalid image');
    return { mimeType: file.type, content: Buffer.from(await file.arrayBuffer()) };
  } catch {
    throw new DemoError(400, 'VALIDATION_ERROR', 'Хүсэлтийн өгөгдлийг уншиж чадсангүй.');
  }
}

function json(res: ServerResponse, status: number, value: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value));
}

function serveInbox(req: IncomingMessage, res: ServerResponse, state: ReturnType<typeof seedDemo>) {
  const token = cookie(req, 'campusfind_demo_mail');
  const mail = token && state.inbox.get(token);
  const available = token && /^[a-f0-9]{64}$/.test(token) && mail && mail.expiresAt > Date.now();
  const session = cookie(req, 'campusfind_demo_session');
  const userId = session && state.sessions.get(session);
  const notices = state.mailNotices.filter((notice) => notice.recipientId === userId);
  const subjects: Record<string, string> = {
    PostCreated: 'Төстэй зар нийтлэгдлээ',
    ChatMessageCreated: 'Шинэ мессеж ирлээ',
    HandoverConfirmed: 'Хүлээлцэх баталгаа шинэчлэгдлээ',
    OwnerAssigned: 'Эзэмшигчээр сонгогдлоо',
    ClaimVerified: 'Эзэмшил баталгаажлаа',
    CommentCreated: 'Шинэ сэтгэгдэл нэмэгдлээ',
  };
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(
    '<!doctype html><html lang="mn"><meta charset="utf-8"><title>Демо и-мэйл</title>' +
      '<main><h1>CampusFind · Демо и-мэйл</h1>' +
      (available
        ? '<p>Туршилтын и-мэйл ирлээ.</p><a href="/verify-email#' +
          token +
          '">Бүртгэл баталгаажуулах</a>'
        : '<p>Баталгаажуулах шинэ и-мэйл алга. Эхлээд энэ хөтчөөр бүртгүүлнэ үү.</p>') +
      (userId
        ? '<h2>Демо и-мэйл мэдэгдэл</h2>' +
          (notices.length
            ? '<ul>' +
              notices
                .map(
                  (notice) =>
                    '<li>' +
                    (subjects[notice.type] ?? 'Шинэ мэдэгдэл') +
                    ' · ' +
                    notice.createdAt +
                    '</li>',
                )
                .join('') +
              '</ul>'
            : '<p>Шинэ мэдэгдэл алга.</p>')
        : '') +
      '<p><a href="/">Апп руу буцах</a></p></main></html>',
  );
}

export function campusfindDemo(): Plugin {
  const state = seedDemo();
  const handle = createDemoApi(state);
  return {
    name: 'campusfind-local-demo',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        if (url.pathname !== inboxPath && !url.pathname.startsWith(prefix + '/')) return next();
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        void dispatch(req, res, url).catch((error: unknown) => {
          const issue =
            error instanceof DemoError
              ? error
              : new DemoError(500, 'DEMO_ERROR', 'Демо хүсэлт амжилтгүй.');
          if (!(error instanceof DemoError)) server.config.logger.error(String(error));
          if (!res.headersSent)
            json(res, issue.status, {
              error: {
                code: issue.code,
                message: issue.message,
                requestId: randomUUID(),
                details: issue.details,
              },
            });
          else res.destroy();
        });
      });
    },
  };

  async function dispatch(req: IncomingMessage, res: ServerResponse, url: URL) {
    if (url.pathname === inboxPath && req.method === 'GET') return serveInbox(req, res, state);
    if (
      req.method === 'GET' &&
      [prefix + '/health', prefix + '/health/ready'].includes(url.pathname)
    )
      return json(res, 200, { data: { status: url.pathname.endsWith('/ready') ? 'ready' : 'ok' } });
    const endpoint = endpoints.find(
      ({ route, pattern }) =>
        route.method.toUpperCase() === req.method && pattern.test(url.pathname),
    );
    if (!endpoint) throw new DemoError(404, 'NOT_FOUND', 'Демо API зам олдсонгүй.');
    const { route, names, pattern } = endpoint;
    if (route.method !== 'get') {
      const origin = req.headers.origin;
      if (
        req.headers['x-campusfind'] !== 'web' ||
        (origin && origin !== 'http://' + req.headers.host)
      )
        throw new DemoError(403, 'CSRF_REJECTED', 'Демо хүсэлтийн эх үүсвэр тохирохгүй байна.');
    }

    const segments = pattern.exec(url.pathname)?.slice(1) ?? [];
    const params = Object.fromEntries(names.map((key, i) => [key, parse(idSchema, segments[i])]));
    const cookies: string[] = [];
    const input =
      route.method === 'get' ? undefined : await readBody(req, route.id === 'uploadPhoto');
    const result = handle({
      route: route.id,
      params,
      query: Object.fromEntries(url.searchParams),
      body: input,
      session: cookie(req, 'campusfind_demo_session'),
      uploadKey:
        typeof req.headers['idempotency-key'] === 'string'
          ? req.headers['idempotency-key']
          : undefined,
      setCookie: (name, value, maxAge) =>
        cookies.push(name + '=' + value + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=' + maxAge),
    });
    if (cookies.length) res.setHeader('Set-Cookie', cookies);
    if (route.output === 'binaryImage') {
      const photo = result as Photo;
      res.writeHead(route.success, { 'Content-Type': photo.view.mimeType });
      res.end(photo.content);
      return;
    }
    const output = route.output.safeParse(result);
    if (!output.success) throw new Error('Demo response contract mismatch: ' + route.id);
    json(res, route.success, { data: output.data });
  }
}
