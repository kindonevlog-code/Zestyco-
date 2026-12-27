import './globals.css';
import 'highlight.js/styles/github-dark.css';
export const metadata = { title: 'Zestyco' };
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' as const, interactiveWidget: 'resizes-content' as const };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:wght@400;600&display=swap" /></head><body>{children}</body></html>;
}
