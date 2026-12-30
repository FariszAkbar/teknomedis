/* Chat di teknomedis.com: penyambut menanyakan produknya, lalu menyambungkan ke CS produk itu.
   Tombolnya tautan WhatsApp biasa; berkas ini yang mengubahnya jadi jendela chat. Kalau berkas ini gagal dimuat, tombolnya tetap ke WhatsApp.
   Semua tulisan dari pengunjung dan dari CS dipasang sebagai teks, tidak pernah sebagai HTML. */
(() => {
  const A = '/assets/chat/', WA = '6288211213393', SIMPAN = 'tm_chat';
  const SAPA = 'Halo, Kak. Selamat datang di TeknoMedis, senang Kakak mampir. Ada yang bisa kami bantu? Boleh sebut produknya, atau ceritakan saja kebutuhannya.';
  // Pesan yang dikirim satu-satu dijawab sekaligus: ditunggu sampai orangnya selesai menulis. Lamanya dalam milidetik, dihitung dari kiriman atau ketikan terakhir.
  const JEDA = 4000, JEDA_TANYA = 2500, JEDA_MENULIS = 6000, SEKALI = 12, MUAT = 1500;      // paling banyak 12 pesan, 1.500 huruf sekali jawab; sama dengan di server
  const LINK = /((?:\+?62|0)[ -]?882[ -]?1121[ -]?3393)|(admin@teknomedis\.com)|((?:https?:\/\/)?(?:[a-z]+\.)?teknomedis\.com(?:\/[\w\-\/?=&#]*[\w\/])?)/g;
  let kotak, isi, ketik, tombolKirim, pemicu, jam, sibuk = false, st = {sid: '', isi: [], antre: [], lanjut: false, petugas: ''};      // antre = sudah tampil di layar, belum sampai ke server
  try { const s = JSON.parse(sessionStorage.getItem(SIMPAN)); if (s && Array.isArray(s.isi)) st = {...st, ...s}; } catch (e) { /* penyimpanan ditutup: mulai baru */ }
  const simpan = () => { try { sessionStorage.setItem(SIMPAN, JSON.stringify(st)); } catch (e) { /* tidak apa-apa */ } };

  function el(tag, kelas, teks) { const x = document.createElement(tag); if (kelas) x.className = kelas; if (teks) x.textContent = teks; return x; }
  function bertaut(induk, teks) {
    let i = 0;
    for (const m of teks.matchAll(LINK)) {
      induk.append(teks.slice(i, m.index)); i = m.index + m[0].length;
      const a = el('a', '', m[0]); a.target = '_blank'; a.rel = 'noopener';
      a.href = m[1] ? 'https://wa.me/' + WA : m[2] ? 'mailto:' + m[0] : m[0].startsWith('http') ? m[0] : 'https://' + m[0];
      if (m[3] && m[3].includes('hub.') && typeof withAffiliateRef === 'function') a.href = withAffiliateRef(a.href);
      induk.append(a);
    }
    induk.append(teks.slice(i)); return induk;
  }
  function gelembung(x) {
    if (x.jenis === 'sambung') {
      const s = el('div', 'tmc-sambung'), g = el('img'), t = el('span', '', 'Tersambung dengan '); g.src = A + x.logo.replace(/[^\w.-]/g, ''); g.alt = ''; t.append(el('b', '', x.nama)); s.append(g, t); return s;
    }
    return x.jenis === 'orang' ? el('div', 'tmc-g tmc-o', x.teks) : bertaut(el('div', 'tmc-g tmc-a'), x.teks);
  }
  const turun = () => { isi.scrollTop = isi.scrollHeight; };
  function tambah(x) { st.isi.push(x); simpan(); isi.insertBefore(gelembung(x), isi.querySelector('.tmc-ketik')); }
  function buang(pilih) { isi.querySelectorAll(pilih).forEach(e => e.remove()); }

  async function minta(jalur, data) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 90000);
    try {
      const r = await fetch('/api/chat/' + jalur, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data), signal: c.signal}), d = await r.json();
      if (!d.ok) throw new Error(d.error || 'gagal');
      return d;
    } catch (e) { throw new Error(e instanceof TypeError || e.name === 'AbortError' || e instanceof SyntaxError ? 'Belum terkirim. Coba periksa internetnya ya, Kak.' : e.message); }
    finally { clearTimeout(t); }
  }
  function kerja(ya) {
    sibuk = ya; buang('.tmc-ketik');
    if (ya) { const k = el('div', 'tmc-g tmc-a tmc-ketik'); k.setAttribute('aria-label', 'Sedang menulis jawaban'); k.append(el('i'), el('i'), el('i')); isi.append(k); turun(); }
    ukur();
  }
  async function terima(d) {
    st.sid = d.sid; st.lanjut = d.lanjut; st.petugas = d.petugas;
    kerja(false); d.balasan.forEach(tambah); simpan(); titip();
    const jawab = isi.querySelectorAll('.tmc-a'), akhir = jawab[jawab.length - 1];
    if (akhir && akhir.offsetHeight > isi.clientHeight * .7) isi.scrollTop = akhir.offsetTop - isi.offsetTop - 12; else turun();
    if (d.lanjut) await lanjut();
  }
  async function lanjut() {
    kerja(true);
    try { await terima(await minta('lanjut', {sid: st.sid})); } catch (e) { st.lanjut = false; simpan(); galat(e); }
  }
  function galat(e) { kerja(false); isi.append(el('div', 'tmc-galat', e.message)); turun(); }
  function kirim() {
    const t = ketik.value.trim(); if (!t) return;
    buang('.tmc-galat,.tmc-tombol,.tmc-titip'); ketik.value = ''; st.petugas = ''; st.antre.push(t); tambah({jenis: 'orang', teks: t}); turun(); ukur();
    nanti(/\?\s*$/.test(t) ? JEDA_TANYA : JEDA);
    if (matchMedia('(hover:hover)').matches) ketik.focus();
  }
  function nanti(ms) { clearTimeout(jam); if (st.antre.length && !sibuk) jam = setTimeout(jawab, ms); }
  async function jawab() {
    clearTimeout(jam); if (sibuk || !st.antre.length) return;
    let n = 0, huruf = 0; while (n < Math.min(st.antre.length, SEKALI) && (huruf += st.antre[n].length) <= MUAT) n++;
    const hal = (document.querySelector('.page.active') || {id: ''}).id.replace('page-', '');
    buang('.tmc-galat,.tmc-ulang'); kerja(true);
    try { const d = await minta('kirim', {sid: st.sid, pesan: st.antre.slice(0, n), halaman: hal}); st.antre.splice(0, n); await terima(d); }
    catch (e) { galat(e); const b = el('button', 'tmc-tombol tmc-ulang', 'Kirim lagi'); b.type = 'button'; b.onclick = jawab; isi.append(b); turun(); return; }
    nanti(ketik.value.trim() ? JEDA_MENULIS : JEDA_TANYA);                  // yang ditulis selagi menunggu jawaban
  }
  function ukur() { ketik.style.height = '44px'; ketik.style.height = Math.min(ketik.scrollHeight + 2, 120) + 'px'; tombolKirim.disabled = !ketik.value.trim(); }

  // Titip nama dan nomor untuk dihubungi petugas: 'isi' = formulirnya langsung tampil, 'tawar' = tombolnya dulu.
  function titip() {
    buang('.tmc-tombol,.tmc-titip');
    if (st.petugas === 'tawar') { const b = el('button', 'tmc-tombol', 'Minta dihubungi petugas'); b.type = 'button'; b.onclick = () => { st.petugas = 'isi'; simpan(); titip(); turun(); isi.querySelector('.tmc-titip input').focus(); }; isi.append(b); }
    if (st.petugas !== 'isi' || !st.sid) return;
    const f = el('form', 'tmc-titip'), baris = (nama, tipe, isian) => { const l = el('label', '', nama), i = el('input'); i.type = tipe; Object.assign(i, isian); l.append(i); f.append(l); return i; };
    f.noValidate = true; f.append(el('b', '', 'Mau dihubungi petugas kami?'));
    const n = baris('Nama Kakak atau nama usahanya', 'text', {maxLength: 120, autocomplete: 'name'}), w = baris('Nomor WhatsApp', 'tel', {maxLength: 20, autocomplete: 'tel', placeholder: '0812 3456 7890'});
    const l = el('label', 'tmc-setuju'), c = el('input'); c.type = 'checkbox'; l.append(c, el('span', '', 'Saya setuju dihubungi petugas TeknoMedis lewat WhatsApp.')); f.append(l);
    const b = el('button', '', 'Kirim'), p = el('p'); p.setAttribute('role', 'alert'); f.append(b, p);
    const hp = [...st.isi].reverse().filter(x => x.jenis === 'orang').map(x => (x.teks.match(/(?:\+?62|0)[\s-]?8[\d\s-]{7,15}\d/) || [''])[0]).find(Boolean); if (hp) w.value = hp;
    f.onsubmit = async e => {
      e.preventDefault(); b.disabled = true; p.textContent = '';
      try { const d = await minta('petugas', {sid: st.sid, nama: n.value, wa: w.value, setuju: c.checked}); st.petugas = ''; f.remove(); tambah({jenis: 'teks', teks: d.teks}); turun(); }
      catch (x) { p.textContent = x.message; b.disabled = false; f.scrollIntoView({block: 'nearest'}); }
    };
    isi.append(f);
  }

  function gambar() {
    isi.replaceChildren(gelembung({jenis: 'teks', teks: SAPA}), ...st.isi.map(gelembung)); titip(); if (sibuk) kerja(true); turun();
  }
  function bangun() {
    const css = el('link'); css.rel = 'stylesheet'; css.href = A + 'chat.css' + versi;
    kotak = el('div'); kotak.id = 'tmc'; kotak.hidden = true; kotak.setAttribute('role', 'dialog'); kotak.setAttribute('aria-label', 'Chat TeknoMedis');
    kotak.innerHTML = '<div class="tmc-kepala"><img src="' + A + 'tn.png" alt=""><div><b>TeknoMedis</b><small>Dijawab otomatis, kapan saja</small></div>'
      + '<button type="button" class="tmc-tutup" aria-label="Tutup chat"><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>'
      + '<div class="tmc-isi" aria-live="polite" tabindex="0" aria-label="Percakapan"></div>'
      + '<div class="tmc-bawah"><form class="tmc-kirim"><textarea rows="1" maxlength="500" placeholder="Tulis pertanyaan..." aria-label="Tulis pertanyaan"></textarea>'
      + '<button aria-label="Kirim"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form>'
      + '<p class="tmc-catatan">Jangan kirim data pasien atau kata sandi. <button type="button" aria-expanded="false">Soal data chat</button></p>'
      + '<p class="tmc-data" hidden>Jawabannya dibuat AI, dan isi chat diproses penyedia AI yang servernya di luar Indonesia. Percakapan disimpan 30 hari supaya bisa ditindaklanjuti petugas kami, lalu terhapus otomatis. Nama dan nomor WhatsApp hanya kami simpan kalau Kakak mengisinya untuk dihubungi.</p></div>';
    isi = kotak.querySelector('.tmc-isi'); ketik = kotak.querySelector('textarea'); tombolKirim = kotak.querySelector('.tmc-kirim button');
    kotak.querySelector('.tmc-tutup').onclick = tutup;
    kotak.querySelector('.tmc-kirim').onsubmit = e => { e.preventDefault(); kirim(); };
    tombolKirim.onmousedown = e => e.preventDefault();      // papan ketik HP tetap terbuka, supaya pesan berikutnya bisa langsung ditulis
    ketik.oninput = () => { ukur(); nanti(ketik.value.trim() ? JEDA_MENULIS : JEDA_TANYA); }; ketik.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); kirim(); } };
    const b = kotak.querySelector('.tmc-catatan button'), p = kotak.querySelector('.tmc-data'); b.onclick = () => { p.hidden = !p.hidden; b.setAttribute('aria-expanded', !p.hidden); };
    kotak.addEventListener('keydown', e => { if (e.key === 'Escape') tutup(); });
    document.body.append(kotak);
    return new Promise(s => { css.onload = css.onerror = s; document.head.append(css); });
  }
  async function buka(e) {
    if (e) { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); pemicu = e.currentTarget; }
    if (kotak && !kotak.hidden) return tutup();
    if (!kotak) await bangun();
    kotak.hidden = false; document.documentElement.classList.add('tmc-kunci'); gambar(); ukur(); ketik.focus();
    if (matchMedia('(max-width:600px)').matches) lapis.buka(sembunyi);      // di HP chat menutupi layar: tombol kembali menutupnya dulu (lapis ada di index.html)
    if (sibuk) return;
    if (st.lanjut) return lanjut();
    if (st.antre.length) return nanti(JEDA_TANYA);
    if (st.isi.length) return;
    try { const d = await (await fetch('/api/chat/status', {cache: 'no-store'})).json(); if (d.buka) return; } catch (x) { /* dianggap tutup */ }
    isi.append(gelembung({jenis: 'teks', teks: 'Maaf ya, Kak, chat otomatisnya sedang tutup. Petugas kami siap bantu lewat WhatsApp +62 882-1121-3393, Senin sampai Jumat 08.00 sampai 17.00 WIB.'})); ketik.disabled = tombolKirim.disabled = true;
  }
  function sembunyi() { kotak.hidden = true; document.documentElement.classList.remove('tmc-kunci'); if (pemicu) pemicu.focus(); }
  function tutup() { lapis.lepas(sembunyi); }
  const versi = new URL(document.currentScript.src).search;
  document.querySelectorAll('[data-chat]').forEach(t => { t.addEventListener('click', buka); });
})();
