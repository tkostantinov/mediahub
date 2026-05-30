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

## App Notes

- Main screen: App.tsx
- Picker/camera service: src/services/mediaPicker.ts
- Upload API client: src/services/uploadClient.ts
