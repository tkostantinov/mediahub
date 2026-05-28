# Offline Assignment Summary (Normalized)

## Timeline and Submission

- Deadline: 4 days
- Deliver in a new GitHub repository
- Include source code, setup docs, and architecture notes

## MVP Scope (Mandatory)

1. Web frontend (React)
2. Mobile frontend (React Native)
3. Functional backend APIs (Symfony 6 / PHP)
4. Unit tests for critical logic/components
5. Basic technical documentation

## Functional Requirements

### Shared Client (Web + Mobile)

- File picker supports 1 to 10 files
- Allowed types: image/*, video/*
- Instant validation for type/size/count
- Preview: thumbnail + metadata
- Chunked upload with fixed 1 MB chunks
- Max 3 parallel uploads
- Overall + per-file progress indicators
- Pause, resume, cancel
- Retry with exponential backoff (max 3 retries)
- Real-time status notifications
- Categorized errors (size/type/network)
- Completion notification

### Web-Specific

- Drag and drop upload
- Responsive layout (desktop/tablet)
- Upload history in local storage

### Mobile-Specific

- Native media picker
- Direct camera upload
- Background upload support
- Camera/gallery/storage permission management

### Server (Symfony 6)

- Chunk reception + file reassembly
- Secondary type validation via magic number
- Cleanup incomplete chunks after 30 minutes
- Organized storage (date/user)
- MD5-based deduplication
- Cleanup stored files after 30 days
- REST endpoints:
  - Initiate upload
  - Upload chunk
  - Finalize upload
  - Query upload status

## Advanced (Optional but Valuable)

### Resumable Uploads

- Client persists upload state locally
- Client auto-resumes incomplete uploads
- Server tracks chunks in Redis
- Server cache retention for chunks: 24 hours

### Monitoring and Logging

- Log levels: DEBUG, INFO, WARN, ERROR
- Request audit logs: IP, user-agent, operation
- Daily log rotation with 30-day retention
- Dashboard for success rate, active uploads, system load

## Testing Targets

- Unit coverage >= 85%
- E2E coverage for core upload flows
- Stress test plan for >= 100 concurrent uploads
- Failure tests: offline/weak network scenarios

## Non-Functional Targets

- First load time < 2s
- Chunk upload latency < 300ms
- Reassembly speed >= 50 MB/s
- Rate limiting <= 10 requests/minute
- File whitelist + malicious file detection
- Browser support: latest 2 versions of Chrome/Firefox/Safari
- Mobile support: last 3 major iOS/Android versions

## Delivery Strategy

1. Build strict MVP first (web + mobile + API + tests + docs)
2. Add resumability second
3. Add monitoring third
4. Optimize performance and security hardening last
