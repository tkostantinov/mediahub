import { Platform } from 'react-native';
import {
  launchCamera,
  launchImageLibrary,
  type Asset,
} from 'react-native-image-picker';
import { PERMISSIONS, RESULTS, request } from 'react-native-permissions';

export type PickedMedia = {
  uri: string;
  name: string;
  type: string;
  size: number;
};

function mapAsset(asset: Asset): PickedMedia | null {
  if (!asset.uri || !asset.fileName || !asset.type || typeof asset.fileSize !== 'number') {
    return null;
  }

  return {
    uri: asset.uri,
    name: asset.fileName,
    type: asset.type,
    size: asset.fileSize,
  };
}

export async function requestMediaPermissions(): Promise<boolean> {
  if (Platform.OS === 'ios') {
    const camera = await request(PERMISSIONS.IOS.CAMERA);
    const library = await request(PERMISSIONS.IOS.PHOTO_LIBRARY);
    return camera === RESULTS.GRANTED && library === RESULTS.GRANTED;
  }

  const sdkVersion = Platform.Version as number;
  if (sdkVersion >= 33) {
    const image = await request(PERMISSIONS.ANDROID.READ_MEDIA_IMAGES);
    const video = await request(PERMISSIONS.ANDROID.READ_MEDIA_VIDEO);
    const camera = await request(PERMISSIONS.ANDROID.CAMERA);
    return [image, video, camera].every((result) => result === RESULTS.GRANTED);
  }

  const storage = await request(PERMISSIONS.ANDROID.READ_EXTERNAL_STORAGE);
  const camera = await request(PERMISSIONS.ANDROID.CAMERA);
  return storage === RESULTS.GRANTED && camera === RESULTS.GRANTED;
}

export async function pickFromLibrary(maxFiles = 10): Promise<PickedMedia[]> {
  const result = await launchImageLibrary({
    mediaType: 'mixed',
    selectionLimit: maxFiles,
    includeBase64: false,
  });

  if (result.didCancel || result.errorCode) {
    return [];
  }

  return (result.assets ?? [])
    .map(mapAsset)
    .filter((asset): asset is PickedMedia => asset !== null);
}

export async function captureFromCamera(
  mediaType: 'photo' | 'video'
): Promise<PickedMedia | null> {
  const result = await launchCamera({
    mediaType,
    saveToPhotos: true,
    durationLimit: 300,
  });

  if (result.didCancel || !result.assets || result.assets.length === 0) {
    return null;
  }

  return mapAsset(result.assets[0]);
}
