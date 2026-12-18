import type { Metadata } from 'next';
import '@fontsource-variable/plus-jakarta-sans';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Tryout TKA SMP | Grow Learning Center', template: '%s | Grow Learning Center' },
  description: 'Tryout TKA SMP/MTs Kelas 9 dari Grow Learning Center.',
  icons: { icon: '/grow-logo.svg' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="id"><body>{children}</body></html>;
}
