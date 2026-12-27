import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/overpass';
import './globals.css';

export const metadata: Metadata = {
  title: 'Par où passer ? Le BRT et le TER de Dakar',
  description: 'Trouvez votre trajet en BRT et en TER, de Guédiawaye à l’aéroport, ou demandez-le à votre IA.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
