# MediaHub Mobile App

React Native mobile client for MediaHub upload flows (picker, camera, and upload integration).

## Prerequisites

- Node.js 20+
- npm 10+
- Android Studio (for Android)
- Xcode + CocoaPods (for iOS)
- Repository dependencies installed from project root

## Run From Repository Root

1. Start Metro:

```bash
npm run run:mobile
```

2. In a second terminal, run Android app (emulator/device required):

```bash
npm run --workspace apps/mobile android
```

3. On macOS, run iOS app:

```bash
npm run --workspace apps/mobile ios
```

## Run From Mobile Folder

```bash
cd apps/mobile
npm run start
npm run android
npm run ios
```

## iOS Setup

From apps/mobile:

```bash
bundle install
cd ios && bundle exec pod install
```

## Testing

### Testing Dependencies

- Node.js 20+
- npm install completed at repository root
- For Android Detox e2e: Java 17 + Android SDK + emulator (AVD)
- For iOS builds: Ruby + Bundler + CocoaPods from Gemfile

### Unit Tests (Jest)

From repository root:

```bash
npm run test:mobile
```

From apps/mobile:

```bash
npm test -- --runInBand
```

### Detox E2E (Android)

From repository root:

```bash
npm run test:mobile:detox:build
npm run test:mobile:detox
```

From apps/mobile:

```bash
npm run detox:build:android
npm run detox:test:android
```

Required environment variables for Detox:

```bash
export JAVA_HOME=/path/to/jdk-17
export ANDROID_SDK_ROOT="$HOME/Android/Sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_SDK_ROOT/platform-tools:$ANDROID_SDK_ROOT/emulator:$PATH"
```

Optional: override default emulator name if needed:

```bash
export DETOX_AVD_NAME=<your_avd_name>
```

## App Notes

- Main screen: App.tsx
- Picker/camera service: src/services/mediaPicker.ts
- Upload API client: src/services/uploadClient.ts

## Common Errors

### Android emulator/device not detected

- Check devices:

```bash
adb devices
```

- Start an emulator from Android Studio Device Manager or connect a physical device with USB debugging enabled.

### `adb: command not found`

- Add Android platform-tools to PATH and restart terminal.
- Typical location: `$ANDROID_HOME/platform-tools`

### Metro port already in use (`8081`)

```bash
lsof -i :8081
kill -9 <PID>
```

Then restart:

```bash
npm run run:mobile
```

### iOS pod install fails

From [apps/mobile](apps/mobile):

```bash
bundle install
cd ios && bundle exec pod install --repo-update
```

### Build fails after dependency updates

- Reset Metro cache:

```bash
npm run --workspace apps/mobile start -- --reset-cache
```

- Clean Android build artifacts:

```bash
cd apps/mobile/android && ./gradlew clean
```

### API is running but mobile upload calls fail

- Verify API health endpoint:

```bash
curl http://127.0.0.1:8000/health
```

- If testing on physical Android device, `localhost` points to the phone, not your computer.
Use your machine LAN IP in [apps/mobile/src/services/uploadClient.ts](apps/mobile/src/services/uploadClient.ts) for API base URL.
