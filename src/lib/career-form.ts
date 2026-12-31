// Form seleksi khusus undangan. Soal tidak ada di sini: repo ini publik, jadi soal dikirim backend setelah kode undangan cocok.
export const CAREER_ENDPOINT = process.env.NEXT_PUBLIC_CAREER_ENDPOINT || 'https://script.google.com/macros/s/AKfycbz0R7ijP6MyNaaHtL8gaET2aPrz_Ha1aawhIBq4hQ-ufxKAL4B1h6Rs0rcOUVrKGTFc8g/exec';
export const HR_EMAIL = 'hr@artapartners.id';
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_ANSWER = 1500;
export const MIN_ANSWER = 30;

export const WORK_OPTIONS = ['Ya, sudah di Jogja', 'Ya, bersedia pindah ke Jogja', 'Hanya bisa remote'] as const;
export const START_OPTIONS = ['Segera', 'Dalam 2 minggu', 'Dalam 1 bulan', 'Lebih dari 1 bulan'] as const;

export type Invitation = {
  name: string; due: string; role: string; hybrid: string; experience: string; interview: string; working: string[];
  study: { title: string; intro: string; note?: string; link?: { label: string; url: string }; questions: string[] };
  extra?: string; // pertanyaan khusus untuk satu kandidat
};
