# Setup Guide

## Prerequisites

- Node.js 20+
- npm 10+
- PHP 8.4.1+
- Composer 2+
- Docker + Docker Compose

## 1. Start infra services

Run infra-only at repository root:

```bash
npm run run:infra
```

This starts Redis and PostgreSQL.

To start all services (including dockerized API):

```bash
npm run run:infra:all
```

## 2. Install JavaScript workspace deps

```bash
source ~/.nvm/nvm.sh
nvm use
npm install
```

## 3. Set up Symfony API

```bash
cd apps/api
composer install
cp .env.example .env.local
```

## 4. Run all apps from repository root

```bash
npm run run:api
npm run run:web
npm run run:mobile
```

Use the above when running the API with local PHP.

### Optional: run API in Docker instead of local PHP

```bash
npm run run:api:docker
npm run run:web
npm run run:mobile
```

## 5. Open endpoints

- API health: http://127.0.0.1:8000/health
- Web app: http://localhost:5173
- Mobile Metro: http://localhost:8081

Infrastructure ports:

- Redis: localhost:6379
- Postgres: localhost:5432

## 6. Android app (optional, device/emulator required)

```bash
npm run --workspace apps/mobile android
```

## 7. Test dependencies and commands

Dependencies by suite:

- Web tests: Node.js 20+, npm install
- Mobile unit tests: Node.js 20+, npm install
- API tests: PHP 8.4.1+, Composer install in apps/api
- API tests (docker alternative): Docker Compose + API image
- Playwright e2e: Playwright browser install (`npx playwright install`)
- k6 stress tests: Docker daemon running
- Detox Android e2e: Java 17 + Android SDK + emulator + env vars

Run tests from repository root:

```bash
npm test
npm run test:e2e
npm run test:stress
npm run test:mobile:detox:build
npm run test:mobile:detox
```

Run API tests in dockerized backend runtime:

```bash
npm run test:api:docker
```

Detox environment setup:

```bash
export JAVA_HOME=/path/to/jdk-17
export ANDROID_SDK_ROOT="$HOME/Android/Sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_SDK_ROOT/platform-tools:$ANDROID_SDK_ROOT/emulator:$PATH"
```

Pre-push quick check (recommended):

```bash
npm test
npm run test:e2e
K6_SHORT=1 npm run test:stress
```

CI-like full check:

```bash
npm test
npm run test:e2e
npm run test:stress
npm run test:mobile:detox:build
npm run test:mobile:detox
```

## 8. Part-by-part quick commands

API only (local PHP):

```bash
npm run run:infra
npm run run:api
```

API only (dockerized backend):

```bash
npm run run:api:docker
```

Web only:

```bash
npm run run:web
```

Mobile only (Metro + Android):

```bash
npm run run:mobile
npm run --workspace apps/mobile android
```

## Notes

- Use the shared API contract in packages/contracts
- See docs/backend-docker.md for API Docker operations and resets
- Keep chunk size fixed to 1 MB in all clients
- Keep chunk index zero-based everywhere
