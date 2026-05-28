# Architecture Overview

## Layers

1. Web client (React)
2. Mobile client (React Native)
3. API server (Symfony 6)
4. Shared protocol package

## Upload Flow

1. Client validates file list and computes MD5
2. Client calls initiate endpoint to get uploadId
3. Client splits file into fixed 1 MB chunks
4. Client uploads chunks with max 3 concurrent in-flight requests
5. Client calls finalize endpoint
6. API reassembles file, verifies MD5 and magic number
7. API returns final path and metadata

## Reliability Rules

- Retry chunk upload with exponential backoff, max 3 retries
- Support pause, resume, and cancel from client
- Track chunk status in Redis
- Cleanup stale chunks after 30 minutes

## Security Rules

- Extension whitelist
- MIME pre-check on client
- Magic number check on finalized file
- MD5 integrity verification
- Rate limit initiate endpoint to 10 req/min per IP
