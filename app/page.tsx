import Link from 'next/link';
import { Explorer } from '../components/Explorer.tsx';
import { COPY } from '../lib/copy.ts';

export default function Home() {
  return (
    <main>
      <Link className="language" href="/en" lang="en">{COPY.fr.other}</Link>
      <Explorer lang="fr" />
    </main>
  );
}
