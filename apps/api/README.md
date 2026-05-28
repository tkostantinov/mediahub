# Symfony Upload API Scaffold

## Purpose

Backend API for chunked uploads, file assembly, validation, deduplication, and status tracking.

## Next Implementation Steps

1. Add DTO validation for initiate payload
2. Add Redis-backed chunk tracking service
3. Add chunk storage and reassembly logic
4. Add MD5 and magic number validation on finalize
5. Add cleanup command logic and schedule
