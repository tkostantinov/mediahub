# MediaHub Upload System

Cross-platform media upload system for the offline assignment.

## Repository Layout

- apps/web: React web uploader
- apps/mobile: React Native uploader
- apps/api: Symfony 6 upload API
- packages/contracts: Shared upload protocol and error codes
- tests/e2e: End-to-end test specs
- tests/k6: Stress test scripts
- docs: Architecture, API, and delivery docs
- ai: Assignment planning kit and implementation blueprint

## Quick Start Plan

1. Implement API contract in apps/api
2. Implement web uploader in apps/web
3. Implement mobile uploader in apps/mobile
4. Add shared validation in both clients + API
5. Add tests and monitoring

## MVP Endpoints

- POST /api/upload/initiate
- POST /api/upload/chunk
- POST /api/upload/finalize/{uploadId}
- GET /api/upload/status/{uploadId}

## Suggested Runtime Stack

- Node.js 20+
- PHP 8.2+
- Composer 2+
- Redis 7+
- PostgreSQL 15+ or MySQL 8+

## Next Actions

- See docs/setup.md for setup sequence
- See docs/architecture.md for flow and boundaries
- See packages/contracts/src/upload-contract.ts for the shared protocol
