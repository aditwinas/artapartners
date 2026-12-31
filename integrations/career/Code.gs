/** ARTA: form seleksi khusus undangan. Soal ada di Soal.gs, sengaja tidak disimpan di repo publik ini. */
const TZ = 'Asia/Jakarta';
const FORM_URL = 'https://www.artapartners.id/career/apply/';
const GRACE_MS = 60 * 60 * 1000; // yang sudah mengerjakan masih bisa mengirim sampai 1 jam setelah batas
const INVITE = ['Nama', 'Email', 'Posisi', 'Batas isi', 'Link', 'Status', 'Dibuka', 'Dikirim', 'Kode', 'Pertanyaan khusus'];
const ANSWER = ['Waktu', 'Posisi', 'Nama', 'Email', 'Domisili', 'Hybrid Jogja', 'Bisa mulai', 'Harapan gaji', 'Pengalaman', 'Pilihan jadwal interview',
  'Prinsip kerja', 'Belajar dari kesalahan', 'Berbeda pendapat', 'Studi kasus', 'Portofolio', 'Pertanyaan khusus',
  'Cara bekerja (1-5)', 'Paham masalah (1-5)', 'Bisa dijalankan (1-5)', 'Cara mengukur (1-5)', 'Total', 'Catatan', 'ID'];

function json_(value) { return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON); }
function fail_(message) { const e = new Error(message); e.publicMessage = message; throw e; }
// Teks kandidat tidak boleh terbaca sebagai rumus Sheet.
function safe_(value) { const text = String(value || '').trim(); return /^[=+@\-]/.test(text) ? "'" + text : text; }
function roleOf_(name) { return Object.keys(SOAL).filter(key => SOAL[key].name === String(name).trim())[0]; }

function onOpen() { SpreadsheetApp.getUi().createMenu('ARTA Hiring').addItem('Buat link undangan', 'buatLink').addToUi(); }

/** Jalankan sekali dari Sheet baru (Extensions > Apps Script). Aman dijalankan ulang. */
function setup() {
  const props = PropertiesService.getScriptProperties(), book = SpreadsheetApp.getActiveSpreadsheet();
  book.setSpreadsheetTimeZone(TZ);
  [['Undangan', INVITE], ['Jawaban', ANSWER]].forEach(([name, headers]) => {
    if (book.getSheetByName(name)) return;
    const sheet = book.insertSheet(name);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  });
  const names = Object.keys(SOAL).map(key => SOAL[key].name);
  book.getSheetByName('Undangan').getRange('C2:C').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(names, true).build());
  book.getSheetByName('Undangan').getRange('D2:D').setNumberFormat('yyyy-mm-dd hh:mm');
  props.setProperty('SPREADSHEET_ID', book.getId());
  if (!props.getProperty('CASE_FOLDER_ID')) {
    const parents = DriveApp.getFileById(book.getId()).getParents(); // PDF kandidat disimpan di sebelah Sheet ini
    props.setProperty('CASE_FOLDER_ID', (parents.hasNext() ? parents.next() : DriveApp).createFolder('Studi Kasus Kandidat').getId());
  }
}

/** Menu ARTA Hiring > Buat link undangan: mengisi link untuk baris yang belum punya. */
function buatLink() {
  const book = SpreadsheetApp.getActiveSpreadsheet(), sheet = book.getSheetByName('Undangan'), last = sheet.getLastRow();
  if (last < 2) { book.toast('Isi nama, email, posisi, dan batas isi dulu.'); return 0; }
  let made = 0; const skipped = [];
  sheet.getRange(2, 1, last - 1, INVITE.length).getValues().forEach((row, i) => {
    if (row[8] || !row[0]) return;
    if (!roleOf_(row[2]) || !(row[3] instanceof Date)) { skipped.push(i + 2); return; }
    const code = Utilities.getUuid().replace(/-/g, '');
    sheet.getRange(i + 2, 5, 1, 5).setValues([[FORM_URL + '#' + code, 'Belum dibuka', '', '', code]]);
    made++;
  });
  book.toast(made + ' link dibuat.' + (skipped.length ? ' Cek posisi atau batas isi di baris ' + skipped.join(', ') + '.' : ''));
  return made;
}

/** Mencari undangan dari kode. Kode salah, dibatalkan, dan lewat batas ditolak di sini, sebelum soal dikirim. */
function invite_(book, code, grace) {
  const unknown = 'Link ini tidak dikenali. Buka lagi link lengkap dari email undanganmu.';
  if (typeof code !== 'string' || !/^[0-9a-f]{32}$/.test(code)) fail_(unknown);
  const sheet = book.getSheetByName('Undangan'), last = sheet.getLastRow();
  const rows = last > 1 ? sheet.getRange(2, 1, last - 1, INVITE.length).getValues() : [];
  const index = rows.findIndex(row => row[8] === code);
  if (index < 0) fail_(unknown);
  const row = rows[index], status = String(row[5]).trim().toLowerCase(), role = roleOf_(row[2]);
  if (/^batal/.test(status) || !role) fail_('Undangan ini sudah tidak berlaku. Hubungi hr@artapartners.id kalau ada pertanyaan.');
  let due = row[3] instanceof Date ? row[3].getTime() : 0;
  if (due && Utilities.formatDate(row[3], TZ, 'HH:mm') === '00:00') due += 24 * 60 * 60 * 1000 - 1000; // tanggal tanpa jam = sampai akhir hari
  if (status !== 'selesai' && (!due || Date.now() > due + (grace || 0))) fail_('Batas waktu pengisian sudah lewat. Hubungi hr@artapartners.id kalau kamu terkendala.');
  return { sheet: sheet, line: index + 2, name: String(row[0]).trim(), email: String(row[1]).trim(), role: role, due: due, done: status === 'selesai', opened: row[6], extra: String(row[9] || '').trim() };
}

function open_(book, p) {
  const found = invite_(book, p.code);
  if (found.done) return { ok: true, done: true };
  if (!found.opened) found.sheet.getRange(found.line, 6, 1, 2).setValues([['Dibuka', new Date()]]);
  const soal = SOAL[found.role];
  return { ok: true, name: found.name.split(' ')[0], due: Utilities.formatDate(new Date(found.due), TZ, "yyyy-MM-dd'T'HH:mm:ssXXX"), role: soal.name, hybrid: soal.hybrid, experience: soal.experience,
    interview: JADWAL_INTERVIEW, working: CARA_BEKERJA, study: soal.study, extra: found.extra };
}

function validate_(p) {
  if (typeof p.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(p.id)) fail_('Kiriman tidak valid. Muat ulang halaman, lalu coba lagi.');
  const required = { city: 200, work: 60, start: 60, salary: 200, experience: 1500, interview: 300 };
  Object.keys(required).forEach(key => { if (typeof p[key] !== 'string' || !p[key].trim() || p[key].length > required[key]) fail_('Ada pertanyaan singkat yang belum lengkap.'); });
  if (!Array.isArray(p.answers) || p.answers.length !== 3 || p.answers.some(a => typeof a !== 'string' || a.trim().length < 30 || a.length > 1500)) fail_('Jawab ketiga pertanyaan cara bekerja, masing-masing 30 sampai 1.500 karakter.');
  ['studyLink', 'portfolio'].forEach(key => { if (p[key] && (typeof p[key] !== 'string' || p[key].length > 500 || !/^https?:\/\/\S+$/.test(p[key]))) fail_('Link harus diawali https://'); });
  if (p.studyFile && (typeof p.studyFile !== 'string' || p.studyFile.length > 7000000 || !/^JVBERi/.test(p.studyFile))) fail_('Studi kasus harus berupa PDF, maksimal 5 MB.');
  if (!p.studyFile && !p.studyLink) fail_('Lampirkan studi kasus sebagai PDF atau link.');
  if (p.consent !== true) fail_('Persetujuan pemakaian data belum dicentang.');
}

function submit_(book, p, props) {
  validate_(p);
  const found = invite_(book, p.code, GRACE_MS), sheet = book.getSheetByName('Jawaban'), last = sheet.getLastRow();
  if (found.done) {
    if (last > 1 && sheet.getRange(2, ANSWER.length, last - 1, 1).getValues().some(row => row[0] === p.id)) return { ok: true, duplicate: true };
    fail_('Jawaban untuk link ini sudah kami terima. Hubungi hr@artapartners.id kalau ada yang perlu diperbaiki.');
  }
  // Pertanyaan khusus hanya ada untuk kandidat yang kolomnya diisi di tab Undangan.
  if (found.extra && (typeof p.extra !== 'string' || p.extra.trim().length < 30 || p.extra.length > 1500)) fail_('Jawab pertanyaan khusus untukmu, 30 sampai 1.500 karakter.');
  const now = new Date(), role = SOAL[found.role].name;
  let file = null;
  try {
    if (p.studyFile) {
      const filename = role + ' - ' + found.name.replace(/[\\/:*?"<>|\r\n]/g, ' ').slice(0, 80) + '.pdf';
      file = DriveApp.getFolderById(props.getProperty('CASE_FOLDER_ID')).createFile(Utilities.newBlob(Utilities.base64Decode(p.studyFile), 'application/pdf', filename));
    }
    const study = [file && file.getUrl(), p.studyLink].filter(Boolean).join('\n'), line = last + 1;
    sheet.getRange(line, 1, 1, ANSWER.length).setValues([[now, role, safe_(found.name), safe_(found.email), safe_(p.city), safe_(p.work), safe_(p.start), safe_(p.salary), safe_(p.experience), safe_(p.interview)]
      .concat(p.answers.map(safe_), [study, p.portfolio || '', found.extra ? safe_(p.extra) : '', '', '', '', '', '=SUM(Q' + line + ':T' + line + ')', '', p.id])]);
    found.sheet.getRange(found.line, 6, 1, 3).setValues([['Selesai', found.opened || now, now]]);
    SpreadsheetApp.flush();
  } catch (error) {
    if (file) try { file.setTrashed(true); } catch (_) {}
    throw error;
  }
  return { ok: true };
}

function doGet() { return json_({ ok: true, service: 'ARTA career', version: 2 }); }

function doPost(e) {
  const lock = LockService.getScriptLock();
  let locked = false;
  try {
    if (!e || !e.postData || e.postData.contents.length > 7100000) fail_('Kiriman terlalu besar. PDF maksimal 5 MB.');
    let p; try { p = JSON.parse(e.postData.contents); } catch (_) {}
    if (!p || typeof p !== 'object') fail_('Format kiriman tidak valid.');
    const props = PropertiesService.getScriptProperties(), id = props.getProperty('SPREADSHEET_ID');
    if (!id) fail_('Form belum diaktifkan. Hubungi hr@artapartners.id.');
    locked = lock.tryLock(20000);
    if (!locked) fail_('Sistem sedang sibuk. Coba lagi sebentar.');
    const book = SpreadsheetApp.openById(id);
    return json_(p.action === 'open' ? open_(book, p) : submit_(book, p, props));
  } catch (error) {
    console.error(error.stack || String(error));
    return json_({ ok: false, message: error.publicMessage || 'Sistem sedang bermasalah. Coba lagi, atau hubungi hr@artapartners.id.' });
  } finally { if (locked) lock.releaseLock(); }
}
