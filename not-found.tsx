import Link from 'next/link';

export default function NotFound() {
  return (
    <main style={{ minHeight: '70vh', display: 'grid', placeItems: 'center', textAlign: 'center', padding: 24 }}>
      <div>
        <h1>404: Page not found</h1>
        <p>The page you are looking for does not exist or has moved.</p>
        <p><Link href="/">Go to home page</Link></p>
      </div>
    </main>
  );
}
