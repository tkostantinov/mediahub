import { UploadManager } from './components/UploadManager';

export function App() {
  return (
    <main style={{ maxWidth: 900, margin: '2rem auto', fontFamily: 'sans-serif' }}>
      <h1>MediaHub Upload Manager</h1>
      <p>Starter shell for chunked web uploads.</p>
      <UploadManager />
    </main>
  );
}
