# Monitoring Configuration (Step 5.5)

1. **Uptime check:** Poll `GET /api/health` every 60 seconds from Coolify / Uptime Kuma; alert on non-200.
2. **Missed `lock-overdue` alert:** Poll `GET /api/health/worker` every 60 seconds; returns `503` if `lock-overdue` has not run within 5 minutes.
3. **Error tracking:** Capture unhandled server/worker exceptions with structured JSON logs (`console.error` with request/job ID, never logging passwords, tokens, cookies, or file URLs) and forward to Coolify log drain / Sentry.
4. **Disk alert (80%):** Configure Coolify / server node exporter alert when `/` or PostgreSQL volume usage exceeds `80%`.
