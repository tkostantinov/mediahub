import React, { useState } from 'react';
import { Pressable, SafeAreaView, Text, View } from 'react-native';
import { CHUNK_SIZE_BYTES, MAX_PARALLEL_UPLOADS } from '@mediahub/contracts';
import {
  captureFromCamera,
  pickFromLibrary,
  requestMediaPermissions,
  type PickedMedia,
} from './src/services/mediaPicker';

export default function App() {
  const [picked, setPicked] = useState<PickedMedia[]>([]);

  async function pickLibrary(): Promise<void> {
    const granted = await requestMediaPermissions();
    if (!granted) {
      return;
    }

    const files = await pickFromLibrary();
    setPicked(files);
  }

  async function capturePhoto(): Promise<void> {
    const granted = await requestMediaPermissions();
    if (!granted) {
      return;
    }

    const file = await captureFromCamera('photo');
    setPicked(file ? [file] : []);
  }

  return (
    <SafeAreaView testID="screen-root">
      <View style={{ padding: 20 }}>
        <Text testID="title" style={{ fontSize: 24, fontWeight: '700' }}>MediaHub Mobile</Text>
        <Text testID="chunk-size">Chunk size: {CHUNK_SIZE_BYTES}</Text>
        <Text testID="parallel-uploads">Parallel uploads: {MAX_PARALLEL_UPLOADS}</Text>
        <View style={{ marginTop: 12, gap: 10 }}>
          <Pressable
            testID="pick-library-button"
            onPress={pickLibrary}
            style={{ padding: 12, borderWidth: 1, borderRadius: 8 }}
          >
            <Text>Pick from library</Text>
          </Pressable>
          <Pressable
            testID="capture-photo-button"
            onPress={capturePhoto}
            style={{ padding: 12, borderWidth: 1, borderRadius: 8 }}
          >
            <Text>Capture photo</Text>
          </Pressable>
        </View>

        <View testID="picked-list" style={{ marginTop: 16 }}>
          {picked.map((item) => (
            <Text key={item.uri}>{item.name} ({item.type})</Text>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}
