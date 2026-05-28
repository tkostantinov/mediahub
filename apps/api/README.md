# Symfony Upload API Scaffold

## Purpose

Backend API for chunked uploads, file assembly, validation, deduplication, and status tracking.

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
