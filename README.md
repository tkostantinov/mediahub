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
- PHP 8.4.1+
- Composer 2+
- Redis 7+
- PostgreSQL 15+ or MySQL 8+

## Dependencies By Application Part

- Infrastructure: Docker Engine + Docker Compose
- Backend API: PHP 8.4.1+, Composer 2+ (or Docker only with `run:api:docker`)
- Web app: Node.js 20+, npm
- Mobile app: Node.js 20+, npm, Android Studio/SDK, Java 17 for Detox, optional Xcode/CocoaPods on macOS
- Test tooling: Playwright browsers (`npx playwright install`), Docker for k6 stress tests

## Testing Dependencies

- Core suites (web, mobile unit, api, e2e): Node.js 20+, npm install, composer install
- Web unit tests (Vitest): dependencies installed from project root
- Mobile unit tests (Jest): dependencies installed from project root
- API unit tests (PHPUnit): PHP 8.4.1+, Composer dependencies in apps/api
- Browser e2e tests (Playwright): Playwright package installed from root (run `npx playwright install` once on a fresh machine)
- Stress tests (k6): Docker daemon running (test script uses Dockerized grafana/k6 image)
- Mobile e2e tests (Detox Android): Java 17, Android SDK, Android emulator/AVD, `JAVA_HOME` and `ANDROID_SDK_ROOT` configured

## Run Instructions

### 1. Prepare Node.js environment

Use Node 20 in this repository:

```bash
source ~/.nvm/nvm.sh
nvm use
```

### 2. Install dependencies

```bash
npm install
cd apps/api && composer install && cd ../..
```

### 3. Start infrastructure services

Start Redis + Postgres only:

```bash
npm run run:infra
```

Or start all dockerized services, including API:

```bash
npm run run:infra:all
```

### 4. Start backend API

Option A (local PHP runtime):

```bash
npm run run:api
```

Option B (dockerized PHP backend):

```bash
npm run run:api:docker
```

### 5. Start web app

```bash
npm run run:web
```

### 6. Start mobile Metro

```bash
npm run run:mobile
```

### 7. Launch mobile app (Android)

```bash
npm run --workspace apps/mobile android
```

### 8. Open endpoints

- API health: http://127.0.0.1:8000/health
- Web app: http://localhost:5173
- Mobile Metro: http://localhost:8081
- Redis: localhost:6379
- Postgres: localhost:5432

## Test Instructions

Run all suites:

```bash
npm test
```

Run per target:

```bash
npm run test:web
npm run test:mobile
npm run test:api
npm run test:e2e
```

Run mobile Detox (Android emulator):

```bash
npm run test:mobile:detox:build
npm run test:mobile:detox
```

Recommended one-time setup for Detox on a new machine:

```bash
export JAVA_HOME=/path/to/jdk-17
export ANDROID_SDK_ROOT="$HOME/Android/Sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_SDK_ROOT/platform-tools:$ANDROID_SDK_ROOT/emulator:$PATH"
```

Run stress test (Dockerized k6):

```bash
npm run test:stress
```

Optional short smoke stress run:

```bash
K6_SHORT=1 npm run test:stress
```

## CI And Pre-Push Test Order

Fast local pre-push checks (recommended):

```bash
npm test
npm run test:e2e
K6_SHORT=1 npm run test:stress
```

Full gate order (CI-like):

```bash
npm test
npm run test:e2e
npm run test:stress
npm run test:mobile:detox:build
npm run test:mobile:detox
```

## Next Actions

- See docs/setup.md for setup sequence
- See docs/backend-docker.md for docker backend operations and troubleshooting
- See docs/architecture.md for flow and boundaries
- See packages/contracts/src/upload-contract.ts for the shared protocol

## Troubleshooting Quick Wins

### Node or Vite errors

- Ensure Node 20 is active:

```bash
source ~/.nvm/nvm.sh
nvm use
```

### API is not reachable

- Start API from repository root:

```bash
npm run run:api
```

- Or start dockerized API:

```bash
npm run run:api:docker
```

- Verify health:

```bash
curl http://127.0.0.1:8000/health
```

### Metro port conflict (8081)

```bash
lsof -i :8081
kill -9 <PID>
```

Then restart mobile Metro:

```bash
npm run run:mobile
```

### Android device not found

- Check devices:

```bash
adb devices
```

- Start an emulator or connect a physical device with USB debugging enabled.

### Detox environment errors

- If Detox build reports `JAVA_HOME is not set`, configure Java 17:

```bash
export JAVA_HOME=/path/to/jdk-17
export PATH="$JAVA_HOME/bin:$PATH"
```

- If Detox test reports `$ANDROID_SDK_ROOT is not defined`, configure Android SDK:

```bash
export ANDROID_SDK_ROOT="$HOME/Android/Sdk"
export PATH="$ANDROID_SDK_ROOT/platform-tools:$ANDROID_SDK_ROOT/emulator:$PATH"
```

- Ensure an Android emulator named `Pixel_7_API_36` exists, or override with:

```bash
export DETOX_AVD_NAME=<your_avd_name>
```

### Mobile upload calls fail when API is running

- For physical devices, localhost points to the phone itself.
- Update API base URL in apps/mobile/src/services/uploadClient.ts to your machine LAN IP.
