---
name: upload-monitoring
description: >
  Add logging, real-time monitoring, and observability to a media upload system.
  Use this skill for: structured logging with levels (DEBUG/INFO/WARN/ERROR),
  request audit logs, log rotation, upload success rate dashboards, active upload
  monitoring, system load tracking, and Symfony Monolog configuration. Trigger on:
  "upload dashboard", "monitoring", "logging", "audit log", "Monolog", "log rotation",
  "upload metrics", "success rate", or "system load". Always use this skill before
  adding any logging or monitoring infrastructure to the media upload project.
---

# Upload Monitoring & Logging Skill

Covers the full observability stack: structured Monolog logging, request audit
logs, daily log rotation, and a real-time monitoring dashboard (upload success
rate, active uploads, system load).

## Monolog Configuration

```yaml
# config/packages/monolog.yaml
monolog:
  channels: [upload, audit, security]

  handlers:
    # Application log – daily rotation, 30 day retention
    app:
      type: rotating_file
      path: '%kernel.logs_dir%/app.log'
      level: info
      max_files: 30
      channels: ['!audit', '!security']

    # Audit log – separate file, all upload operations
    audit:
      type: rotating_file
      path: '%kernel.logs_dir%/audit.log'
      level: debug
      channels: [audit]
      max_files: 30
      formatter: App\Logging\AuditFormatter

    # Console output in dev
    console:
      type: console
      process_ppu: true
      verbosity_levels:
        VERBOSITY_NORMAL: DEBUG
      channels: ['!event', '!doctrine']
```

## Structured Logger Service

```php
class UploadLogger
{
    public function __construct(
        #[Autowire(service: 'monolog.logger.upload')] private LoggerInterface $upload,
        #[Autowire(service: 'monolog.logger.audit')]  private LoggerInterface $audit,
    ) {}

    public function logChunkReceived(string $uploadId, int $chunk, string $ip): void
    {
        $this->upload->debug('chunk.received', [
            'uploadId' => $uploadId,
            'chunk'    => $chunk,
        ]);
        $this->audit->info('audit.chunk', [
            'op'       => 'CHUNK_UPLOAD',
            'uploadId' => $uploadId,
            'chunk'    => $chunk,
            'ip'       => $ip,
        ]);
    }

    public function logUploadComplete(string $uploadId, int $sizeBytes, float $durationMs): void
    {
        $this->upload->info('upload.complete', [
            'uploadId'   => $uploadId,
            'sizeBytes'  => $sizeBytes,
            'durationMs' => $durationMs,
            'throughput' => round($sizeBytes / max($durationMs, 1) * 1000),
        ]);
    }

    public function logError(string $uploadId, \Throwable $e, string $context): void
    {
        $this->upload->error('upload.error', [
            'uploadId' => $uploadId,
            'context'  => $context,
            'error'    => $e->getMessage(),
            'trace'    => $e->getTraceAsString(),
        ]);
    }
}
```

## Request Audit Log Formatter

```php
class AuditFormatter extends NormalizerFormatter
{
    public function format(LogRecord $record): string
    {
        return json_encode([
            'ts'        => $record->datetime->format('c'),
            'level'     => $record->level->getName(),
            'op'        => $record->context['op'] ?? 'UNKNOWN',
            'uploadId'  => $record->context['uploadId'] ?? null,
            'ip'        => $record->context['ip'] ?? null,
            'userAgent' => $record->context['userAgent'] ?? null,
            'extra'     => array_diff_key($record->context, array_flip(['op','uploadId','ip','userAgent'])),
        ]) . "\n";
    }
}
```

Inject `$request->getClientIp()` and `$request->headers->get('User-Agent')` in
every controller action and pass to logger context.

## Metrics Collection (in-process, Redis)

```php
class UploadMetrics
{
    // Counters stored in Redis with INCR — cheap and fast
    public function incrementSuccess(): void { $this->redis->incr('metrics:uploads:success'); }
    public function incrementFailure(): void { $this->redis->incr('metrics:uploads:failure'); }
    public function incrementActive():  void { $this->redis->incr('metrics:uploads:active'); }
    public function decrementActive():  void { $this->redis->decr('metrics:uploads:active'); }

    public function getSnapshot(): array
    {
        [$success, $failure, $active] = $this->redis->mget([
            'metrics:uploads:success',
            'metrics:uploads:failure',
            'metrics:uploads:active',
        ]);
        $total      = ((int)$success + (int)$failure) ?: 1;
        $successRate = round((int)$success / $total * 100, 1);
        return [
            'successRate'   => $successRate,
            'totalSuccess'  => (int)$success,
            'totalFailure'  => (int)$failure,
            'activeUploads' => (int)$active,
            'systemLoad'    => sys_getloadavg(),
            'memUsageMb'    => round(memory_get_usage(true) / 1048576, 1),
        ];
    }
}
```

## Monitoring Dashboard API

```php
#[Route('/api/admin/metrics', methods: ['GET'])]
public function metrics(): JsonResponse
{
    return $this->json($this->uploadMetrics->getSnapshot());
}
```

## React Dashboard Component (web)

```tsx
// Polls /api/admin/metrics every 5s
function MonitoringDashboard() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);

  useEffect(() => {
    const load = () => fetch('/api/admin/metrics')
      .then(r => r.json()).then(setMetrics);
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, []);

  if (!metrics) return <Spinner />;

  return (
    <div className="grid grid-cols-3 gap-4">
      <StatCard label="Success Rate"    value={`${metrics.successRate}%`} />
      <StatCard label="Active Uploads"  value={metrics.activeUploads} />
      <StatCard label="System Load"     value={metrics.systemLoad[0].toFixed(2)} />
      <StatCard label="Total Success"   value={metrics.totalSuccess} />
      <StatCard label="Total Failures"  value={metrics.totalFailure} />
      <StatCard label="Memory (MB)"     value={metrics.memUsageMb} />
    </div>
  );
}
```

## Log Rotation (System-Level Fallback)

```
# /etc/logrotate.d/media-upload
/var/www/app/var/log/*.log {
    daily
    rotate 30
    compress
    delaycompress
    missingok
    notifempty
    sharedscripts
    postrotate
        /bin/kill -USR1 $(cat /var/run/php-fpm.pid) 2>/dev/null || true
    endscript
}
```

## References

- `references/log-levels-guide.md` — When to use each log level with examples
