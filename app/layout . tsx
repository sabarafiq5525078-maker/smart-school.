import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Fraunces, Plus_Jakarta_Sans } from 'next/font/google';
import SWRegister from '@/components/SWRegister';
import OfflineBanner from '@/components/OfflineBanner';
import { InstallBanner } from '@/components/InstallApp';

const font = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta' });
const display = Fraunces({ subsets: ['latin'], variable: '--font-display', weight: ['600', '700', '800'] });

// Page khulte hi saved theme (ya device ki pasand) laga deta hai taake Light/Dark ki jhalak na aaye.
const THEME_SCRIPT = "(function(){try{var t=localStorage.getItem('ss-theme');var d=t==='dark';if(d)document.documentElement.classList.add('dark');if(localStorage.getItem('ss-anim')==='off')document.documentElement.classList.add('cc-off');}catch(e){}})();";

// Site ka asli link (optional): Netlify khud `URL` deta hai; custom domain ke liye NEXT_PUBLIC_SITE_URL set karein.
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.URL;

export const metadata: Metadata = {
  ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
  applicationName: 'Smart School',
  title: 'Smart School – Manage Your School Intelligently',
  description: 'One powerful platform to manage every school operation. Secure multi-school management with AI.',
  manifest: '/manifest.json',
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: '/favicon.ico', sizes: '48x48' }, { url: '/icon.svg', type: 'image/svg+xml' }, { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' }],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: { capable: true, title: 'Smart School', statusBarStyle: 'default' },
  other: { 'mobile-web-app-capable': 'yes' },
};
export const viewport: Viewport = { themeColor: '#14532D', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body className={font.variable + ' ' + display.variable + ' font-sans'}>
        {children}
        <OfflineBanner />
        <InstallBanner />
        <SWRegister />
      </body>
    </html>
  );
}
