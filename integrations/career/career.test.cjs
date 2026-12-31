const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const fakeGoogle = require('./fake-google.cjs');
const study = q => ({ title: 'Kasus', intro: 'Isi', questions: [q] });
const soal = `const JADWAL_INTERVIEW='minggu depan', CARA_BEKERJA=['a','b','c'], SOAL=${JSON.stringify({ kol: { name: 'KOL Specialist', hybrid: 'Hybrid?', experience: 'Cerita?', study: study('RAHASIA KOL') }, sales: { name: 'Sales Marketing', hybrid: 'Hybrid?', experience: 'Cerita?', study: study('RAHASIA SALES') } })};\n`;
const code = soal + fs.readFileSync(path.join(__dirname, 'Code.gs'), 'utf8');
const HOUR = 3600e3, later = h => new Date(Date.now() + h * HOUR);
const long = 'Jawaban uji yang cukup panjang untuk lolos.';
const answer = (kode, x = {}) => ({ action: 'submit', code: kode, id: '123e4567-e89b-42d3-a456-426614174000', city: 'Jogja', work: 'Ya, sudah di Jogja', start: 'Segera', salary: 'Rp4 juta', experience: long, interview: '6 Januari 10.00', answers: [long, long, long], studyFile: 'JVBERi0xLjQ=', studyLink: '', portfolio: '', consent: true, ...x });

test('tanpa kode yang benar, soal tidak pernah terkirim', () => {
  const g = fakeGoogle(code); g.invite('Uji', 'KOL Specialist', later(24));
  for (const kode of [undefined, '', 'x', '0'.repeat(32), ['a'], g.invites.cells[1][8].slice(1)]) {
    const r = g.post({ action: 'open', code: kode }); assert.equal(r.ok, false); assert.ok(!JSON.stringify(r).includes('RAHASIA'));
  }
});
test('setiap kandidat punya link berbeda dan hanya melihat soal posisinya', () => {
  const g = fakeGoogle(code), a = g.invite('Ayu Uji', 'KOL Specialist', later(24)), b = g.invite('Budi Uji', 'Sales Marketing', later(24));
  assert.notEqual(a, b); assert.ok(g.invites.cells[1][4].endsWith('#' + a));
  const ra = g.post({ action: 'open', code: a }), rb = g.post({ action: 'open', code: b });
  assert.equal(ra.name, 'Ayu'); assert.ok(JSON.stringify(ra).includes('RAHASIA KOL') && !JSON.stringify(ra).includes('SALES')); assert.ok(JSON.stringify(rb).includes('RAHASIA SALES'));
  assert.equal(g.invites.cells[1][5], 'Dibuka'); assert.equal(ra.email, undefined);
});
test('link tidak berubah saat menu dijalankan lagi, dan baris yang belum lengkap dilewati', () => {
  const g = fakeGoogle(code), a = g.invite('Ayu', 'KOL Specialist', later(24)); g.invite('Tanpa batas', 'KOL Specialist', '');
  assert.equal(g.invites.cells[1][8], a); assert.ok(!g.invites.cells[2][8]); assert.match(g.toasts.at(-1), /baris 3/);
});
test('undangan yang dibatalkan atau lewat batas ditolak', () => {
  const g = fakeGoogle(code), a = g.invite('Ayu', 'KOL Specialist', later(24)), b = g.invite('Budi', 'KOL Specialist', later(-0.5)), c = g.invite('Citra', 'KOL Specialist', later(-2));
  g.invites.cells[1][5] = 'Batal'; assert.equal(g.post({ action: 'open', code: a }).ok, false); assert.equal(g.post(answer(a)).ok, false);
  assert.equal(g.post({ action: 'open', code: b }).ok, false); assert.equal(g.post(answer(b)).ok, true, 'telat 30 menit masih bisa mengirim');
  assert.equal(g.post(answer(c)).ok, false);
});
test('batas berupa tanggal tanpa jam berlaku sampai akhir hari', () => {
  const g = fakeGoogle(code), wib = new Date(Date.now() + 7 * HOUR); wib.setUTCHours(0, 0, 0, 0);
  assert.equal(g.post({ action: 'open', code: g.invite('Ayu', 'KOL Specialist', new Date(wib.getTime() - 7 * HOUR)) }).ok, true);
});
test('jawaban tersimpan sekali, lalu link tertutup', () => {
  const g = fakeGoogle(code), a = g.invite('Ayu', 'KOL Specialist', later(24));
  assert.equal(g.post(answer(a)).ok, true); assert.equal(g.post(answer(a)).duplicate, true); assert.equal(g.post(answer(a, { id: '223e4567-e89b-42d3-a456-426614174000' })).ok, false);
  assert.equal(g.answers.cells.length, 2); assert.equal(g.files.length, 1); assert.equal(g.answers.cells[1].length, g.api.ANSWER.length);
  assert.equal(g.invites.cells[1][5], 'Selesai'); assert.equal(g.answers.cells[1][20], '=SUM(Q2:T2)');
  const r = g.post({ action: 'open', code: a }); assert.equal(r.done, true); assert.equal(r.study, undefined);
});
test('pertanyaan khusus hanya tampil dan wajib untuk kandidat yang diberi', () => {
  const g = fakeGoogle(code), a = g.invite('Ayu', 'KOL Specialist', later(24)), b = g.invite('Budi', 'KOL Specialist', later(24));
  g.invites.cells[1][9] = 'Bersedia di posisi lain?';
  assert.equal(g.post({ action: 'open', code: a }).extra, 'Bersedia di posisi lain?'); assert.equal(g.post({ action: 'open', code: b }).extra, '');
  assert.equal(g.post(answer(a)).ok, false); assert.equal(g.answers.cells.length, 1); assert.equal(g.files.length, 0);
  assert.equal(g.post(answer(a, { extra: long })).ok, true); assert.equal(g.post(answer(b, { extra: long, id: '323e4567-e89b-42d3-a456-426614174000' })).ok, true);
  const column = g.api.ANSWER.indexOf('Pertanyaan khusus'); assert.equal(g.answers.cells[1][column], long); assert.equal(g.answers.cells[2][column], '');
});
test('rumus dari kandidat dinetralkan', () => {
  const g = fakeGoogle(code); g.post(answer(g.invite('Ayu', 'KOL Specialist', later(24)), { city: '=IMPORTXML("x")' })); assert.equal(g.answers.cells[1][4][0], "'");
});
test('kiriman salah ditolak tanpa menyimpan apa pun', () => {
  const g = fakeGoogle(code), a = g.invite('Ayu', 'KOL Specialist', later(24));
  for (const x of [{ city: '' }, { answers: ['a'] }, { studyFile: '' }, { studyFile: 'AAAA' }, { studyFile: '', studyLink: 'javascript:alert(1)' }, { portfolio: 'x' }, { consent: false }, { id: '1' }]) assert.equal(g.post(answer(a, x)).ok, false, JSON.stringify(x));
  assert.equal(g.answers.cells.length, 1); assert.equal(g.files.length, 0);
  assert.equal(g.post(answer(a, { studyFile: '', studyLink: 'https://docs.google.com/x' })).ok, true);
});
test('PDF dibuang bila Sheet gagal, dan kandidat bisa kirim ulang', () => {
  const g = fakeGoogle(code), a = g.invite('Ayu', 'KOL Specialist', later(24)); g.state.failAnswer = true;
  assert.equal(g.post(answer(a)).ok, false); assert.equal(g.files[0].trashed, true); g.state.failAnswer = false; assert.equal(g.post(answer(a)).ok, true);
});
test('soal tidak ada di kode website yang publik', () => {
  const web = ['../../src/lib/career-form.ts', '../../src/components/career-form.tsx', '../../src/app/career/apply/page.tsx', 'Code.gs', 'README.md'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
  assert.ok(!/Blue House|Tunas Mekar|Rp10 juta|Rp3 juta/.test(web));
});
