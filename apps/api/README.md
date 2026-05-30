# Symfony Upload API Scaffold

## Purpose

Backend API for chunked uploads, file assembly, validation, deduplication, and status tracking.

## Run Locally

1. Start infrastructure from repository root:

	docker compose up -d

2. Start the API from this folder:

	php -S 127.0.0.1:8000 -t public public/index.php

3. Verify API is up:

	curl http://127.0.0.1:8000/health

## Run In Docker (Recommended)

From repository root:

1. Build and start API container:

	docker compose up -d api

2. Verify API container and health endpoint:

	docker compose ps
	curl http://127.0.0.1:8000/health

3. Stop API container:

	docker compose stop api

## Docker Environment Variables

The API container runs with service-based connection settings:

- DATABASE_URL=postgresql://mediahub:mediahub@postgres:5432/mediahub
- REDIS_URL=redis://redis:6379
- UPLOAD_BASE_PATH=var/uploads

These override localhost values used in local `.env`.

## Full Project Run

From repository root:

1. API:

	npm run run:api

2. Web:

	npm run run:web

3. Mobile Metro:

	npm run run:mobile

4. Android app (with emulator/device running):

	npm run --workspace apps/mobile android

## Test API

Run tests locally:

	composer test

Run tests in dockerized API runtime (from repo root):

	npm run test:api:docker

## Implemented

1. Initiate/chunk/finalize/status endpoints
2. File chunk storage and file assembly
3. MD5 checksum verification and magic-number validation
4. Deduplication by MD5 on initiate
5. Local rate limiting for initiate endpoint
6. Cleanup command for stale chunks and old files
7. Upload state tracking with Redis support and JSON file fallback

## Notes

- Redis is used when `REDIS_URL` is available and the `redis` PHP extension is installed.
- If Redis is unavailable, state tracking falls back to `var/uploads/state/*.json`.
