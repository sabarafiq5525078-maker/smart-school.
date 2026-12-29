/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
  async headers() {
    const noStore = [{ key: 'Cache-Control', value: 'no-store, max-age=0' }, { key: 'Pragma', value: 'no-cache' }];
    return [
      // Private pages/API kabhi cache nahi hote: logout ke baad Back button se purana data nahi khulta
      { source: '/dashboard/:path*', headers: noStore },
      { source: '/api/:path*', headers: noStore },
      { source: '/login', headers: noStore },
      // PWA: service worker hamesha taaza check hota hai (naya version foran nazar aaye); manifest sahi type ke saath
      { source: '/sw.js', headers: [
        { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
        { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
        { key: 'Service-Worker-Allowed', value: '/' },
      ] },
      { source: '/manifest.json', headers: [
        { key: 'Content-Type', value: 'application/manifest+json; charset=utf-8' },
        { key: 'Cache-Control', value: 'public, max-age=3600, must-revalidate' },
      ] },
      { source: '/offline.html', headers: [{ key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' }] },
      ...['/icon.svg', '/favicon.ico', '/favicon-32.png', '/apple-touch-icon.png', '/icon-192.png', '/icon-512.png', '/icon-maskable-192.png', '/icon-maskable-512.png']
        .map((source) => ({ source, headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] })),
      {
      source: '/(.*)',
      headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
        { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), microphone=(self)' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'; worker-src 'self'; manifest-src 'self'" },
      ],
      },
    ];
  },
};
module.exports = nextConfig;
