'use client';
import { useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react';
import { CAREER_ENDPOINT, HR_EMAIL, MAX_ANSWER, MAX_FILE_BYTES, MIN_ANSWER, START_OPTIONS, WORK_OPTIONS, type Invitation } from '@/lib/career-form';

type Values = Record<string, string>;
type Result = { ok: boolean; message?: string; done?: boolean } & Partial<Invitation>;
type Gate = { state: 'checking' | 'open' | 'done' } | { state: 'closed'; message: string };

const NO_CODE = 'Halaman ini hanya bisa dibuka lewat link pribadi dari email undangan kami.';

async function call(body: object): Promise<Result> {
  const response = await fetch(CAREER_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
  return response.json();
}

function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function validate(data: FormData, file: File | null, extra: boolean): Values {
  const errors: Values = {};
  const text = (key: string) => String(data.get(key) || '').trim();
  if (!text('city')) errors.city = 'Isi kota tempat tinggalmu sekarang.';
  if (!text('salary')) errors.salary = 'Isi kisaran gaji yang kamu harapkan.';
  if (!text('work')) errors.work = 'Pilih salah satu.';
  if (!text('start')) errors.start = 'Pilih waktu mulai.';
  if (!text('interview')) errors.interview = 'Isi dua pilihan tanggal dan jam.';
  for (const key of ['experience', ...(extra ? ['extra'] : []), 'answer0', 'answer1', 'answer2']) if (text(key).length < MIN_ANSWER) errors[key] = `Tulis jawaban minimal ${MIN_ANSWER} karakter.`;
  if (file && !/\.pdf$/i.test(file.name)) errors.studyFile = 'File harus berupa PDF. Simpan ulang sebagai PDF, lalu pilih lagi.';
  else if (file && file.size > MAX_FILE_BYTES) errors.studyFile = 'Ukuran file lebih dari 5 MB. Kecilkan dulu, atau pakai link Google Docs.';
  else if (!file && !text('studyLink')) errors.studyFile = 'Pilih file PDF, atau isi link Google Docs di bawah.';
  for (const key of ['studyLink', 'portfolio']) if (text(key) && !/^https?:\/\/\S+\.\S+$/.test(text(key))) errors[key] = 'Tempel link lengkap yang diawali https://';
  if (!data.get('consent')) errors.consent = 'Centang persetujuan supaya jawabanmu bisa kami proses.';
  return errors;
}

function Message({ title, children }: { title: string; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return <section className="container apply-message" aria-live="polite"><h2 ref={heading} tabIndex={-1}>{title}</h2>{children}</section>;
}

export function CareerForm() {
  const [gate, setGate] = useState<Gate>({ state: 'checking' });
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [draft, setDraft] = useState<Values>({});
  const [errors, setErrors] = useState<Values>({});
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState('');
  const form = useRef<HTMLFormElement>(null);
  const code = useRef('');
  const submissionId = useRef('');
  const draftKey = () => `arta-seleksi-${code.current}`;

  useEffect(() => {
    async function check() {
      code.current = window.location.hash.slice(1).toLowerCase();
      if (!code.current || !CAREER_ENDPOINT) { setGate({ state: 'closed', message: NO_CODE }); return; }
      setGate({ state: 'checking' });
      try {
        const result = await call({ action: 'open', code: code.current });
        if (!result.ok) { setGate({ state: 'closed', message: result.message || NO_CODE }); return; }
        if (result.done) { setGate({ state: 'done' }); return; }
        try { setDraft(JSON.parse(localStorage.getItem(draftKey()) || '{}')); } catch { setDraft({}); }
        setInvitation(result as Invitation);
        setGate({ state: 'open' });
      } catch {
        setGate({ state: 'closed', message: 'Halaman belum bisa dibuka. Periksa koneksi internetmu, lalu muat ulang.' });
      }
    }
    check();
    window.addEventListener('hashchange', check);
    return () => window.removeEventListener('hashchange', check);
  }, []);

  // Pengerjaan bisa lebih dari satu jam, jadi isian disimpan di browser kandidat sampai terkirim.
  function saveDraft() {
    const values: Values = {};
    new FormData(form.current!).forEach((value, key) => { if (typeof value === 'string' && key !== 'consent') values[key] = value; });
    setDraft(values);
    try { localStorage.setItem(draftKey(), JSON.stringify(values)); } catch { /* penyimpanan browser dimatikan */ }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const data = new FormData(event.currentTarget);
    const found = validate(data, file, Boolean(invitation?.extra));
    setErrors(found);
    setFailure('');
    const first = Object.keys(found)[0];
    if (first) { form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus(); return; }
    setSending(true);
    // ID tetap sama saat kirim ulang, jadi jawaban tidak tercatat dua kali.
    submissionId.current ||= crypto.randomUUID();
    const text = (key: string) => String(data.get(key) || '').trim();
    try {
      const result = await call({
        action: 'submit', code: code.current, id: submissionId.current, city: text('city'), work: text('work'), start: text('start'), salary: text('salary'),
        experience: text('experience'), interview: text('interview'), extra: text('extra'), answers: [0, 1, 2].map(i => text(`answer${i}`)),
        studyFile: file ? await readBase64(file) : '', studyLink: text('studyLink'), portfolio: text('portfolio'), consent: true,
      });
      if (!result.ok) { setFailure(result.message || 'Jawaban belum terkirim. Coba kirim ulang.'); setSending(false); return; }
      try { localStorage.removeItem(draftKey()); } catch { /* tidak apa-apa */ }
      setGate({ state: 'done' });
    } catch {
      setFailure('Jawaban belum terkirim. Periksa koneksi internetmu, lalu kirim ulang. Isianmu masih tersimpan di halaman ini.');
      setSending(false);
    }
  }

  if (gate.state === 'checking') return <section className="container apply-message" aria-live="polite"><p>Memeriksa link undanganmu…</p></section>;
  if (gate.state === 'closed') return <Message key={gate.message} title="Khusus kandidat undangan."><p>{gate.message}</p><p>Belum punya undangan? Kirim CV ke <a href={`mailto:${HR_EMAIL}`}>{HR_EMAIL}</a>.</p></Message>;
  if (gate.state === 'done' || !invitation) return <Message title="Jawabanmu sudah kami terima."><p>Terima kasih. Kalau cocok, tim kami akan menghubungimu untuk interview.</p></Message>;

  const due = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(invitation.due));
  const props = (key: string) => ({ id: key, name: key, 'aria-invalid': Boolean(errors[key]), 'aria-describedby': errors[key] ? `${key}-error` : undefined });
  const error = (key: string) => errors[key] ? <p className="apply-error" id={`${key}-error`}>{errors[key]}</p> : null;
  const input = (key: string, label: string, extra: InputHTMLAttributes<HTMLInputElement> = {}, optional = false) =>
    <div className="apply-field"><label htmlFor={key}>{label}{optional && <span> (opsional)</span>}</label><input {...props(key)} maxLength={200} defaultValue={draft[key]} {...extra} />{error(key)}</div>;
  const area = (key: string, label: string) =>
    <div className="apply-field"><label htmlFor={key}>{label}</label><textarea {...props(key)} rows={5} maxLength={MAX_ANSWER} defaultValue={draft[key]} /><p className="apply-count">{(draft[key] || '').length}/{MAX_ANSWER}</p>{error(key)}</div>;
  const radios = (key: string, legend: string, options: readonly string[]) =>
    <fieldset className="apply-field apply-choices"><legend>{legend}</legend><div>{options.map(option => <label key={option}><input type="radio" name={key} value={option} defaultChecked={draft[key] === option} aria-describedby={errors[key] ? `${key}-error` : undefined} /><span>{option}</span></label>)}</div>{error(key)}</fieldset>;

  return <form ref={form} className="container apply-form" onSubmit={submit} onInput={saveDraft} noValidate>
    <div className="apply-intro"><p><strong>Halo {invitation.name}, ini link pribadimu untuk posisi {invitation.role}.</strong></p>
      <p>Kirim paling lambat {due} WIB. Siapkan sekitar 75 menit. Isianmu tersimpan di browser ini, jadi boleh dikerjakan bertahap di perangkat yang sama.</p></div>
    <fieldset disabled={sending} className="apply-body">
      <section className="apply-section"><h2>Pertanyaan singkat</h2><div className="apply-grid">
        {input('city', 'Kota domisili', { autoComplete: 'address-level2' })}
        {input('salary', 'Gaji yang diharapkan per bulan', { placeholder: 'Contoh: Rp4–5 juta' })}
        {radios('work', invitation.hybrid, WORK_OPTIONS)}
        {radios('start', 'Kapan bisa mulai?', START_OPTIONS)}
        <div className="apply-wide">{area('experience', invitation.experience)}</div>
        <div className="apply-wide">{input('interview', `Kapan kamu bisa interview pada ${invitation.interview}? Beri dua pilihan waktu.`, { maxLength: 300, placeholder: 'Contoh: 5 Januari pukul 10.00 atau 6 Januari pukul 14.00' })}</div>
        {invitation.extra && <div className="apply-wide">{area('extra', invitation.extra)}</div>}
      </div></section>

      <section className="apply-section"><div><h2>Cara berpikir dan bekerja</h2><p className="apply-hint">Cukup tiga sampai lima kalimat per pertanyaan. Tidak ada satu jawaban yang benar. Tulis dengan kata-katamu sendiri.</p></div>
        <div className="apply-questions">{invitation.working.map((question, i) => <div key={question}>{area(`answer${i}`, question)}</div>)}</div></section>

      <section className="apply-section"><div><h2>Studi kasus</h2><p className="apply-hint">Maksimal dua halaman. Tampilannya tidak perlu bagus, kami menilai cara berpikirmu. Jawabanmu akan kita bahas saat interview.</p></div>
        <div className="apply-questions">
          <div className="apply-study"><h3>{invitation.study.title}</h3><p>{invitation.study.intro}</p>
            {invitation.study.link && <p><a href={invitation.study.link.url} target="_blank" rel="noreferrer">{invitation.study.link.label}</a></p>}
            <ol>{invitation.study.questions.map(question => <li key={question}>{question}</li>)}</ol><p>Kalau ada data yang kurang, tulis asumsimu.</p>
            {invitation.study.note && <p className="apply-note">{invitation.study.note}</p>}</div>
          <div className="apply-field"><label htmlFor="studyFile">Jawaban studi kasus (PDF, maksimal 5 MB)</label>
            <div className="apply-file"><input {...props('studyFile')} type="file" accept="application/pdf,.pdf" onChange={e => setFile(e.currentTarget.files?.[0] || null)} /></div>{error('studyFile')}</div>
          {input('studyLink', 'Atau link Google Docs yang bisa dibuka siapa saja', { type: 'url', placeholder: 'https://', maxLength: 500 })}
          {input('portfolio', 'Link portofolio', { type: 'url', placeholder: 'https://', maxLength: 500 }, true)}
          <div className="apply-field"><label className="apply-consent"><input type="checkbox" name="consent" aria-describedby={errors.consent ? 'consent-error' : undefined} /><span>Saya setuju ARTA Partners menyimpan dan memakai data ini untuk proses seleksi.</span></label>{error('consent')}</div>
          {failure && <p className="apply-failure" role="alert">{failure}</p>}
          {Object.keys(errors).length > 0 && <p className="apply-failure" role="alert">Ada {Object.keys(errors).length} isian yang perlu dilengkapi.</p>}
          <p className="apply-hint">Jawaban hanya bisa dikirim satu kali. Cek dulu sebelum mengirim.</p>
          <button type="submit" className="apply-submit">{sending ? 'Mengirim jawaban…' : 'Kirim jawaban'}</button>
        </div></section>
    </fieldset>
  </form>;
}
