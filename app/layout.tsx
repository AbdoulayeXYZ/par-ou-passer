import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/overpass';
import './globals.css';

const TITLE = 'Par où passer ? Le BRT et le TER de Dakar';
const DESCRIPTION = 'Trouvez votre trajet en BRT et en TER, de Guédiawaye à l’aéroport, ou demandez-le à votre IA.';

export const metadata: Metadata = {
  // Netlify gives the site's address as URL while it builds. Shared links need it for their picture.
  metadataBase: new URL(process.env.URL ?? 'http://localhost:3000'),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, siteName: 'Par où passer ?', locale: 'fr_SN', type: 'website' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
