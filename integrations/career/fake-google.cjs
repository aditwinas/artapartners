// Tiruan layanan Google di memori, hanya untuk uji. Bukan bukti bahwa Apps Script asli sudah jalan.
const vm = require('vm'), crypto = require('crypto');
module.exports = function fakeGoogle(code) {
  const props = {}, files = [], sheets = {}, toasts = [], state = { failAnswer: false };
  const makeSheet = name => { const cells = [];
    const sheet = { cells, setFrozenRows() {}, getLastRow: () => cells.length,
      getRange: (r, c, n = 1, m = 1) => typeof r === 'string' ? { setDataValidation() {}, setNumberFormat() {} } : {
        getValues: () => Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => (cells[r - 1 + i] || [])[c - 1 + j] ?? '')),
        setValues(v) { if (state.failAnswer && name === 'Jawaban') throw new Error('sheet penuh'); v.forEach((row, i) => { const line = cells[r - 1 + i] ||= []; row.forEach((x, j) => { line[c - 1 + j] = x; }); }); return { setFontWeight() {} }; } } };
    return sheets[name] = sheet; };
  const book = { getId: () => 'book', setSpreadsheetTimeZone() {}, getSheetByName: n => sheets[n] || null, insertSheet: makeSheet, toast: t => toasts.push(t) };
  const wib = (date, format) => { const p = new Date(date.getTime() + 7 * 3600e3).toISOString(); return format === 'HH:mm' ? p.slice(11, 16) : p.slice(0, 19) + '+07:00'; };
  const context = { Date, console: { error() {}, log() {} },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ setMimeType: () => JSON.parse(t) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => book, openById: () => book, flush() {}, newDataValidation: () => ({ requireValueInList: () => ({ build() {} }) }) },
    DriveApp: { createFolder: () => ({ getId: () => 'folder' }), getFileById: () => ({ getParents: () => ({ hasNext: () => false }) }), getFolderById: () => ({ createFile: b => { const f = { name: b.name, trashed: false, getUrl: () => 'https://drive/' + files.length, setTrashed: v => { f.trashed = v; } }; files.push(f); return f; } }) },
    Utilities: { formatDate: (d, tz, f) => wib(d, f), getUuid: () => crypto.randomUUID(), base64Decode: x => x, newBlob: (b, t, name) => ({ name }) } };
  vm.createContext(context); vm.runInContext(code + ';this.api={doPost,setup,buatLink,INVITE,ANSWER};', context);
  context.api.setup();
  const invites = sheets.Undangan, answers = sheets.Jawaban;
  return { files, toasts, state, invites, answers, api: context.api, post: body => context.api.doPost({ postData: { contents: JSON.stringify(body) } }),
    invite(name, role, due, email = 'uji@example.com') { invites.cells.push([name, email, role, due]); context.api.buatLink(); return invites.cells.at(-1)[8]; } };
};
