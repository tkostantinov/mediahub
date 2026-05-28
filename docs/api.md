# API Contract Baseline

## POST /api/upload/initiate

Request:
- fileName
- fileSize
- mimeType
- md5
- totalChunks

Response:
- uploadId
- chunkSize
- duplicate
- filePath

## POST /api/upload/chunk

Multipart fields:
- uploadId
- chunkIndex
- chunk

Response:
- received
- chunkIndex

## POST /api/upload/finalize/{uploadId}

Response:
- status
- filePath
- md5

Possible 422:
- INCOMPLETE_UPLOAD
- CHECKSUM_MISMATCH
- MAGIC_NUMBER_MISMATCH

## GET /api/upload/status/{uploadId}

Response:
- uploadId
- status
- totalChunks
- receivedChunks
- missingChunks
- expiresAt
