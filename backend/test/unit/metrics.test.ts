import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Controller, Get, HttpException, HttpStatus, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { configureMetrics } from '../../src/common/metrics';

@Controller('health')
class MetricsHealthController {
  @Get('failure')
  failure(): never {
    throw new HttpException('private failure detail', HttpStatus.SERVICE_UNAVAILABLE);
  }

  @Get(':id')
  health() {
    return { data: { status: 'ok' } };
  }
}

@Module({ controllers: [MetricsHealthController] })
class MetricsTestModule {}

test('HTTP metrics count completed responses with normalized routes and exclude scrapes', async () => {
  const app = await NestFactory.create(MetricsTestModule, { logger: false });
  app.setGlobalPrefix('api/v1');
  configureMetrics(app);
  await app.listen(0, '127.0.0.1');

  try {
    const address = app.getHttpServer().address();
    assert(address && typeof address === 'object');
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const first = await fetch(`${baseUrl}/api/v1/health/user-123?email=private%40example.edu`);
    assert.equal(first.status, 200);
    await first.arrayBuffer();
    const second = await fetch(`${baseUrl}/api/v1/health/user-456`);
    assert.equal(second.status, 200);
    await second.arrayBuffer();
    const failed = await fetch(`${baseUrl}/api/v1/health/failure`);
    assert.equal(failed.status, 503);
    await failed.arrayBuffer();
    const missing = await fetch(`${baseUrl}/api/v1/private-token-not-a-route`);
    assert.equal(missing.status, 404);
    await missing.arrayBuffer();

    const metrics = await fetch(`${baseUrl}/metrics?token=must-not-be-a-label`);
    assert.equal(metrics.status, 200);
    assert.match(metrics.headers.get('content-type') ?? '', /text\/plain/);
    const body = await metrics.text();

    assert.match(
      body,
      /http_requests_total\{method="GET",route="\/api\/v1\/health\/:id",status_code="200"\} 2/,
    );
    assert.match(
      body,
      /http_requests_total\{method="GET",route="\/api\/v1\/health\/failure",status_code="503"\} 1/,
    );
    assert.match(body, /http_requests_total\{method="GET",route="unmatched",status_code="404"\} 1/);
    assert.match(
      body,
      /http_request_duration_seconds_count\{method="GET",route="\/api\/v1\/health\/:id",status_code="200"\} 2/,
    );
    assert.match(body, /process_resident_memory_bytes/);
    assert.doesNotMatch(
      body,
      /user-123|user-456|private@example\.edu|must-not-be-a-label|\/metrics/,
    );
    assert.doesNotMatch(body, /route="unmatched",status_code="200"/);
  } finally {
    await app.close();
  }
});
