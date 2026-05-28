import React from 'react';
import { SafeAreaView, Text, View } from 'react-native';
import { CHUNK_SIZE_BYTES, MAX_PARALLEL_UPLOADS } from '@mediahub/contracts';

export default function App() {
  return (
    <SafeAreaView>
      <View style={{ padding: 20 }}>
        <Text style={{ fontSize: 24, fontWeight: '700' }}>MediaHub Mobile</Text>
        <Text>Chunk size: {CHUNK_SIZE_BYTES}</Text>
        <Text>Parallel uploads: {MAX_PARALLEL_UPLOADS}</Text>
        <Text>Next step: add picker, camera, permissions, and queue manager.</Text>
      </View>
    </SafeAreaView>
  );
}
