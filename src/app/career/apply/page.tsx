import type { Metadata } from 'next';
import { Shell, PageHero } from '@/components/website';
import { CareerForm } from '@/components/career-form';
import { getWebsiteContent } from '@/lib/website';
import './apply.css';

// Khusus undangan: tidak ditautkan dari halaman lain dan tidak muncul di mesin pencari.
export const metadata: Metadata = { title: 'Seleksi Kandidat', description: 'Tahap seleksi ARTA Partners, khusus kandidat undangan.', robots: { index: false, follow: false } };

export default async function Apply() {
  const content = await getWebsiteContent();
  return <Shell content={content}>
    <PageHero label="CAREER / SELEKSI" title={'Tunjukkan\ncara kerjamu.'} />
    <CareerForm />
  </Shell>;
}
