import type { Metadata } from 'next';
import '@fontsource-variable/plus-jakarta-sans';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Grow Learning Center', template: '%s | Grow Learning Center' },
  description: 'Les privat, kelas online, dan tryout TKA SMP dari Grow Learning Center.',
  icons: { icon: '/grow-logo.svg' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="id"><body>{children}</body></html>;
}
