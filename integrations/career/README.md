# ARTA: form seleksi khusus undangan

Halaman `/career/apply/` hanya terbuka lewat link pribadi (`/career/apply/#kode`). Halaman ini tidak ditautkan dari halaman lain dan diberi `noindex`. Kodenya dicek backend Google Apps Script; soal baru dikirim setelah kode cocok. **Repo ini publik, jadi soal dan data kandidat tidak boleh disimpan di sini.** Soal ada di `Soal.gs` milik pemilik (di luar repo).

Batasan: siapa pun yang memegang link bisa membukanya sampai jawaban terkirim, batas lewat, atau undangan dibatalkan.

## Mengaktifkan
1. Buat Google Sheet baru dengan akun pemilik data, buka Extensions > Apps Script.
2. Tempel `Code.gs`, `Soal.gs`, dan `appsscript.json`. Jalankan `setup` sekali dan beri izin. Tab "Undangan" dan "Jawaban" dibuat otomatis.
3. Deploy > Web app, execute as: Me, access: Anyone.
4. Isi URL `/exec` sebagai nilai bawaan `CAREER_ENDPOINT` di `src/lib/career-form.ts`, lalu terbitkan website.
5. Perubahan backend atau soal: perbarui deployment yang sama supaya URL tetap.

## Mengundang kandidat
Di tab "Undangan" isi nama, email, posisi, dan batas isi, lalu menu ARTA Hiring > Buat link undangan. Kolom "Pertanyaan khusus" boleh kosong; bila diisi, pertanyaannya hanya tampil untuk kandidat itu dan wajib dijawab. Membatalkan: ubah Status jadi "Batal".

## Uji
`node --test integrations/career/*.test.cjs`
