// Where a sign in returns, in its popup. It does nothing else, so the popup never loads the whole site.

import type { Metadata } from 'next';
import { FinishSignIn } from './FinishSignIn.tsx';

export const metadata: Metadata = { title: 'Connexion', robots: { index: false } };

export default function Callback() {
  return <FinishSignIn />;
}
