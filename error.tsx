'use client';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main style={{ minHeight: '70vh', display: 'grid', placeItems: 'center', textAlign: 'center', padding: 24 }}>
      <div role="alert">
        <h1>Something went wrong</h1>
        <p>Please try again. If the problem continues, check your internet connection.</p>
        <button type="button" onClick={reset} style={{ padding: '10px 20px', cursor: 'pointer' }}>Try again</button>
      </div>
    </main>
  );
}
