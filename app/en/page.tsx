import type { Metadata } from 'next';
import Link from 'next/link';
import { Explorer } from '../../components/Explorer.tsx';
import { COPY } from '../../lib/copy.ts';

const TITLE = 'Which way? Dakar’s BRT and airport train';
const DESCRIPTION = 'Find your way on Dakar’s BRT and TER, from Guédiawaye to the airport, or ask your own AI.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE, description: DESCRIPTION, siteName: 'Par où passer ?', locale: 'en', type: 'website',
    images: ['/opengraph-image.png'],
  },
};

export default function EnglishHome() {
  return (
    <main lang="en">
      <Link className="language" href="/" lang="fr">{COPY.en.other}</Link>
      <Explorer lang="en" />
    </main>
  );
}
