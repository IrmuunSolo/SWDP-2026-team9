import { setTimeout as sleep } from 'node:timers/promises';
import { performance } from 'node:perf_hooks';

const apiUrl = new URL(process.env.API_URL ?? 'http://localhost:13000');
const localHosts = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
const total = Number(process.argv[2] ?? 1200);
const intervalMs = Number(process.argv[3] ?? 50);
const paths = ['/api/v1/health', '/api/v1/health/ready', '/does-not-exist'];

if (
  apiUrl.protocol !== 'http:' ||
  !localHosts.has(apiUrl.hostname) ||
  apiUrl.port !== '13000' ||
  apiUrl.pathname !== '/' ||
  apiUrl.search ||
  apiUrl.hash ||
  apiUrl.username ||
  apiUrl.password
) {
  throw new Error('API_URL нь localhost:13000 дээрх CampusFind хаяг байх ёстой');
}
if (!Number.isSafeInteger(total) || total < 1 || total > 10_000) {
  throw new Error('Хүсэлтийн тоо 1–10000 хооронд бүхэл тоо байна');
}
if (!Number.isSafeInteger(intervalMs) || intervalMs < 50 || intervalMs > 60_000) {
  throw new Error('Завсарлага 50–60000 миллисекунд байна');
}

const statusCounts = new Map();
let failures = 0;
const startedAt = new Date();
const started = performance.now();

console.log(`Target: ${apiUrl.origin}`);
console.log(`Started: ${startedAt.toISOString()}`);
console.log(`Requests: ${total}; interval: ${intervalMs} ms; sequential GET`);

for (let i = 0; i < total; i += 1) {
  const path = paths[i % paths.length];
  try {
    const response = await fetch(new URL(path, apiUrl), {
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
    });
    await response.arrayBuffer();
    statusCounts.set(response.status, (statusCounts.get(response.status) ?? 0) + 1);
  } catch (error) {
    failures += 1;
    const name = error instanceof Error ? error.name : 'UnknownError';
    statusCounts.set(name, (statusCounts.get(name) ?? 0) + 1);
  }

  if ((i + 1) % 100 === 0) console.log(`Completed ${i + 1}/${total}`);
  if (intervalMs > 0 && i + 1 < total) await sleep(intervalMs);
}

const elapsedSeconds = (performance.now() - started) / 1000;
const statusSummary = [...statusCounts.entries()]
  .sort(([left], [right]) => String(left).localeCompare(String(right)))
  .map(([status, count]) => `${status}: ${count}`)
  .join(', ');

console.log(`Finished: ${new Date().toISOString()}`);
console.log(`Attempted: ${total}; HTTP responses: ${total - failures}; failures: ${failures}`);
console.log(`Status distribution: ${statusSummary || 'none'}`);
console.log(
  `Elapsed: ${elapsedSeconds.toFixed(1)} s; achieved rate: ${(total / elapsedSeconds).toFixed(2)} requests/s`,
);

if (failures > 0) process.exitCode = 1;
