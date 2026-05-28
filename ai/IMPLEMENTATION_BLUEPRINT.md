# Implementation Blueprint

This plan turns the assignment into an execution sequence that reduces integration risk and maximizes score within 4 days.

## Architecture Baseline

- Web: React + TypeScript
- Mobile: React Native + TypeScript
- API: Symfony 6 + Redis + MySQL/PostgreSQL
- Shared protocol: uploadId-based chunk workflow
- Security baseline: extension whitelist + magic number + MD5 verification

## Day-by-Day Plan

## Day 1 - Server Core First

Goal: stable API contract for both clients.

1. Implement endpoints from skills/symfony-upload-api/SKILL.md
2. Add Redis chunk tracking
3. Implement finalize assembly flow
4. Add MD5 dedup and chunk cleanup command
5. Lock request/response contract in docs

Definition of done:
- Initiate/chunk/finalize/status endpoints working end-to-end
- Missing-chunks handling tested manually

## Day 2 - Web MVP

Goal: complete visible MVP quickly.

1. Build uploader from skills/chunked-upload/SKILL.md
2. Add drag and drop + file previews
3. Add 1MB chunk splitting + max 3 concurrency gate
4. Add pause/resume/cancel + retry backoff
5. Save upload history in local storage

Definition of done:
- One and multi-file uploads finish successfully
- Error states are visible and actionable

## Day 3 - Mobile MVP

Goal: parity with web core behaviors.

1. Implement picker/camera/permissions from skills/react-native-upload/SKILL.md
2. Reuse same upload protocol
3. Add background upload support
4. Persist state in AsyncStorage

Definition of done:
- Uploads work from picker and camera
- App can continue/recover practical uploads

## Day 4 - Quality Pass and Optional Features

Goal: score well on reliability and engineering quality.

1. Apply skills/file-validation/SKILL.md on both client + server
2. Add logging + metrics from skills/upload-monitoring/SKILL.md
3. Execute agent tests from agents/upload-test-agent.md
4. If time remains, add resumability from agents/resumable-upload-agent.md
5. Finalize docs and submission checklist

Definition of done:
- Test suite running
- Documentation complete
- Repository ready to review

## API Contract to Keep Stable

1. POST /api/upload/initiate
2. POST /api/upload/chunk
3. POST /api/upload/finalize/{uploadId}
4. GET /api/upload/status/{uploadId}

Keep these constants identical on web and mobile:
- chunk size = 1MB
- max parallel uploads = 3
- max retries = 3
- max files per selection = 10

## Implementation Priorities

1. Reliability over UI polish
2. Contract stability over framework complexity
3. Security validation before optimization
4. Tests for critical logic first

## Scoring-Oriented Checklist

- MVP complete across web, mobile, server
- Core flows demonstrable in <= 5 minutes
- Test strategy visible and partially automated
- Security controls explicitly implemented
- Documentation clear enough for quick reviewer setup
