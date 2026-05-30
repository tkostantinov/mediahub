# Backend Docker Guide

This guide covers running, debugging, and resetting the dockerized Symfony API backend.

## Services

The backend stack uses these docker-compose services:

- api: Symfony API (PHP 8.4 CLI image)
- postgres: PostgreSQL 15
- redis: Redis 7

## Start And Stop

Start infra only:

```bash
npm run run:infra
```

Start full stack (api + infra):

```bash
npm run run:infra:all
```

Start only API (and dependencies) in Docker:

```bash
npm run run:api:docker
```

Stop only API:

```bash
docker compose stop api
```

Stop all services:

```bash
docker compose down
```

## Health Checks

Verify services are up:

```bash
docker compose ps
```

Verify API health endpoint:

```bash
curl http://127.0.0.1:8000/health
```

## Logs And Debugging

Tail API logs:

```bash
docker compose logs -f api
```

Tail database logs:

```bash
docker compose logs -f postgres
```

Tail redis logs:

```bash
docker compose logs -f redis
```

Open shell inside API container:

```bash
docker compose exec api sh
```

## Rebuild API Image

Rebuild API image without cache:

```bash
docker compose build --no-cache api
```

Recreate API after rebuild:

```bash
docker compose up -d api
```

## Volumes And Data Reset

The API uploads are persisted in docker volume `api_uploads`.

Remove API uploads volume only:

```bash
docker volume rm mediahub_api_uploads
```

Remove all project volumes (includes Postgres data):

```bash
docker compose down -v
```

## Dockerized API Tests

Run PHPUnit in dockerized backend runtime:

```bash
npm run test:api:docker
```

## Stress Testing

Run the full k6 profile against the dockerized API:

```bash
npm run test:stress
```

Run the short smoke profile when you only need a quick check:

```bash
K6_SHORT=1 npm run test:stress
```

The stress script expects the API container to be up and Docker to be running locally.

## Common Problems

### Port 8000 already in use

Find process:

```bash
lsof -i :8000
```

Stop conflicting process or change published port in docker-compose.

### API container starts then exits

Inspect logs:

```bash
docker compose logs api
```

Then rebuild API image:

```bash
docker compose build --no-cache api
```

### Database connection failures

Ensure Postgres is running:

```bash
docker compose ps postgres
```

Ensure API uses service hostname `postgres` (not localhost) in `DATABASE_URL`.

### Redis connection failures

Ensure Redis is running:

```bash
docker compose ps redis
```

Ensure API uses service hostname `redis` (not localhost) in `REDIS_URL`.
