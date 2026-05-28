---
name: react-native-upload
description: >
  Build the React Native mobile side of a chunked media upload system. Use this
  skill for: native file picker integration, camera upload, background upload
  support, permission management (camera/gallery/storage), and mobile-specific
  upload UI. Trigger on: "React Native upload", "mobile upload", "camera upload",
  "gallery picker", "background upload", "iOS upload", "Android upload",
  "react-native-fs", "permission camera", or any mobile-specific upload work.
  Always use this skill before writing any React Native upload component,
  background task, or permission handler.
---

# React Native Upload Skill

Implements the mobile upload client: native file picker, camera capture, background
upload, permission management, and chunked upload integration (same 1MB/3-parallel
logic as web).

## Required Libraries

```json
{
  "react-native-fs": "^2.20.0",
  "react-native-image-picker": "^7.0.0",
  "react-native-background-upload": "^6.6.0",
  "@react-native-async-storage/async-storage": "^1.23.1",
  "react-native-permissions": "^4.1.0"
}
```

Run after install:
```bash
cd ios && pod install
```

## Permission Management

Always request permissions before any picker or camera access:

```ts
import { check, request, PERMISSIONS, RESULTS } from 'react-native-permissions';

export async function requestMediaPermissions(): Promise<boolean> {
  if (Platform.OS === 'ios') {
    const camera  = await request(PERMISSIONS.IOS.CAMERA);
    const library = await request(PERMISSIONS.IOS.PHOTO_LIBRARY);
    return camera === RESULTS.GRANTED && library === RESULTS.GRANTED;
  }
  // Android 13+ uses READ_MEDIA_IMAGES/VIDEO; below uses READ_EXTERNAL_STORAGE
  const sdkVersion = Platform.Version as number;
  if (sdkVersion >= 33) {
    const img   = await request(PERMISSIONS.ANDROID.READ_MEDIA_IMAGES);
    const video = await request(PERMISSIONS.ANDROID.READ_MEDIA_VIDEO);
    const cam   = await request(PERMISSIONS.ANDROID.CAMERA);
    return [img, video, cam].every(r => r === RESULTS.GRANTED);
  }
  const storage = await request(PERMISSIONS.ANDROID.READ_EXTERNAL_STORAGE);
  const cam     = await request(PERMISSIONS.ANDROID.CAMERA);
  return storage === RESULTS.GRANTED && cam === RESULTS.GRANTED;
}
```

## Native File Picker

```ts
import { launchImageLibrary } from 'react-native-image-picker';

export async function pickMedia(maxFiles = 10): Promise<PickedFile[]> {
  const result = await launchImageLibrary({
    mediaType: 'mixed',        // images + videos
    selectionLimit: maxFiles,
    includeBase64: false,
    presentationStyle: 'pageSheet',
  });

  if (result.didCancel || result.errorCode) return [];

  return (result.assets ?? []).map(asset => ({
    uri:      asset.uri!,
    name:     asset.fileName!,
    type:     asset.type!,
    size:     asset.fileSize!,
    duration: asset.duration,  // video only
  }));
}
```

## Camera Capture

```ts
import { launchCamera } from 'react-native-image-picker';

export async function captureMedia(mediaType: 'photo' | 'video'): Promise<PickedFile | null> {
  const result = await launchCamera({
    mediaType,
    videoQuality: 'high',
    durationLimit: 300,  // 5 min max
    saveToPhotos: true,
  });
  if (result.didCancel || !result.assets?.[0]) return null;
  const a = result.assets[0];
  return { uri: a.uri!, name: a.fileName!, type: a.type!, size: a.fileSize! };
}
```

## Chunk Reading (react-native-fs)

Unlike the web (Blob.slice), mobile reads chunks from the filesystem:

```ts
import RNFS from 'react-native-fs';

const CHUNK_SIZE = 1024 * 1024; // 1 MB

export async function readChunk(
  uri: string,
  chunkIndex: number
): Promise<string> {
  // Returns base64-encoded chunk content
  const offset = chunkIndex * CHUNK_SIZE;
  return RNFS.read(uri, CHUNK_SIZE, offset, 'base64');
}
```

Send as multipart:
```ts
const body = new FormData();
body.append('uploadId', uploadId);
body.append('chunkIndex', String(chunkIndex));
body.append('chunk', {
  uri:  fileUri,
  type: 'application/octet-stream',
  name: `chunk_${chunkIndex}`,
} as any);
await fetch('/api/upload/chunk', { method: 'POST', body });
```

## Background Upload

For long uploads that must survive app backgrounding:

```ts
import Upload from 'react-native-background-upload';

export async function uploadChunkBackground(
  uploadId: string,
  chunkIndex: number,
  filePath: string
): Promise<string> {
  const uploadJobId = await Upload.startUpload({
    url: `${API_BASE}/api/upload/chunk`,
    path: filePath,
    method: 'POST',
    type: 'multipart',
    field: 'chunk',
    parameters: { uploadId, chunkIndex: String(chunkIndex) },
    notification: {
      enabled: true,
      autoClear: true,
      title: 'Uploading media',
      info: `Chunk ${chunkIndex}`,
    },
  });
  return uploadJobId;
}
```

Register background handlers in `AppDelegate.mm` (iOS) per library docs.

## Persisting Upload State (AsyncStorage)

```ts
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'media_upload_state';

export async function saveUploadState(state: UploadState[]): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(state));
}

export async function loadUploadState(): Promise<UploadState[]> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  const states: UploadState[] = JSON.parse(raw);
  // Prune completed entries older than 30 days
  const cutoff = Date.now() - 30 * 86400 * 1000;
  return states.filter(s => s.status !== 'complete' || s.createdAt > cutoff);
}
```

## Mobile Component Structure

```
<UploadScreen>
  <PermissionGate>            ← check + prompt for permissions
    <PickerToolbar>
      <GalleryButton />
      <CameraButton />
    </PickerToolbar>
    <FileList>
      <FileRow>
        <Thumbnail />
        <ProgressBar />
        <PauseButton />
        <CancelButton />
      </FileRow>
    </FileList>
    <OverallProgress />
    <UploadHistory />
  </PermissionGate>
</UploadScreen>
```

## Platform-Specific Notes

### iOS
- Info.plist keys required:
  - `NSCameraUsageDescription`
  - `NSPhotoLibraryUsageDescription`
  - `NSPhotoLibraryAddUsageDescription`
- Background modes: add `fetch` and `remote-notification` in Capabilities

### Android
- `AndroidManifest.xml` permissions:
  ```xml
  <uses-permission android:name="android.permission.CAMERA" />
  <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
  <uses-permission android:name="android.permission.READ_MEDIA_VIDEO" />
  <!-- Legacy (API < 33): -->
  <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE"
      android:maxSdkVersion="32"/>
  ```
- Foreground service for background uploads (API 26+):
  ```xml
  <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
  ```

## References

- `references/background-upload-setup.md` — Native module setup for iOS/Android
- `references/permissions-matrix.md` — Full permission matrix by platform/API level
