import type { Metadata } from 'next';
import HomePage from '@/components/HomePage';

export const metadata: Metadata = {
  title: 'Pelikaveri',
  description: 'Lautapelien säännöt kysyttävissä',
};

export default function Page() {
  return <HomePage />;
}
