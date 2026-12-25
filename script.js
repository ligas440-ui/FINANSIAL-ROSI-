const STORAGE_KEY = 'dompetPintar2';

let db;
try {
  db = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
} catch {
  db = null;
}
if (!db || typeof db !== 'object') {
  db = { transaksi: [], anggaran: 0, tabungan: 0, targetTabungan: 0, kunci: 0, utang: [] };
}
db.transaksi = Array.isArray(db.transaksi) ? db.transaksi : [];
db.utang = Array.isArray(db.utang) ? db.utang : [];
db.anggaran = Number(db.anggaran) || 0;
db.tabungan = Number(db.tabungan) || 0;
db.targetTabungan = Number(db.targetTabungan) || 0;
db.kunci = Number(db.kunci) || 0;

const rp = n => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
const byId = id => document.getElementById(id);

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  render();
}

function show(id) {
  ['home', 'tambah', 'target', 'laporan'].forEach(sectionId => {
    byId(sectionId).hidden = sectionId !== id;
  });
}

function tambah() {
  const nominal = Number(byId('nominal').value);
  if (!nominal || nominal < 0) return alert('Isi nominal dulu');
  db.transaksi.unshift({
    id: Date.now(),
    jenis: byId('jenis').value,
    nominal,
    kategori: byId('kategori').value,
    catatan: byId('catatan').value.trim(),
    tanggal: byId('tanggal').value
  });
  byId('nominal').value = '';
  byId('catatan').value = '';
  save();
  show('home');
}

function hapus(id) {
  db.transaksi = db.transaksi.filter(item => item.id !== id);
  save();
}

function simpanTabungan() {
  const target = Number(byId('targetTabungan').value);
  if (target > 0) db.targetTabungan = target;
  db.tabungan += Number(byId('isiTabungan').value) || 0;
  byId('isiTabungan').value = '';
  save();
}

function tambahUtang() {
  const nama = byId('namaUtang').value.trim();
  const nominal = Number(byId('nominalUtang').value);
  if (!nama || !nominal || nominal < 0) return alert('Isi nama dan nominal dulu');
  db.utang.unshift({
    id: Date.now(),
    nama,
    nominal,
    tempo: byId('tempo').value,
    lunas: false
  });
  byId('namaUtang').value = '';
  byId('nominalUtang').value = '';
  save();
}

function lunas(id) {
  const utang = db.utang.find(item => item.id === id);
  if (utang) utang.lunas = !utang.lunas;
  save();
}

function backup() {
  const file = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'backup-dompet.json';
  link.click();
  URL.revokeObjectURL(link.href);
}

function restore(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  file.text().then(text => {
    const restored = JSON.parse(text);
    if (!restored || !Array.isArray(restored.transaksi) || !Array.isArray(restored.utang)) {
      throw new Error('Format backup tidak valid');
    }
    db = { ...db, ...restored };
    save();
  }).catch(() => alert('File backup tidak valid.'))
    .finally(() => { event.target.value = ''; });
}

function render() {
  const masuk = db.transaksi
    .filter(item => item.jenis === 'masuk')
    .reduce((total, item) => total + Number(item.nominal || 0), 0);
  const keluar = db.transaksi
    .filter(item => item.jenis === 'keluar')
    .reduce((total, item) => total + Number(item.nominal || 0), 0);
  const saldo = masuk - keluar;

  byId('saldo').textContent = rp(saldo);
  byId('bebas').textContent = rp(saldo - db.kunci);
  byId('terkunci').textContent = rp(db.kunci);
  byId('masuk').textContent = rp(masuk);
  byId('keluar').textContent = rp(keluar);

  const persenAnggaran = db.anggaran ? Math.min(100, keluar / db.anggaran * 100) : 0;
  byId('barAnggaran').style.width = persenAnggaran + '%';
  byId('infoAnggaran').textContent = db.anggaran
    ? `${rp(keluar)} / ${rp(db.anggaran)} • Sisa ${rp(db.anggaran - keluar)}${persenAnggaran >= 80 ? ' ⚠️ Hampir habis' : ''}`
    : 'Belum ada anggaran';

  const query = byId('cari').value.trim().toLowerCase();
  byId('list').innerHTML = db.transaksi
    .filter(item => `${item.kategori || ''} ${item.catatan || ''}`.toLowerCase().includes(query))
    .slice(0, 20)
    .map(item => `<div class="row"><span>${item.jenis === 'masuk' ? '➕' : '➖'} ${item.kategori || ''}<br><small>${item.tanggal || ''} ${item.catatan || ''}</small></span><span><b>${rp(item.nominal)}</b> <a href="#" onclick="hapus(${Number(item.id)});return false" aria-label="Hapus transaksi">🗑️</a></span></div>`)
    .join('') || '<p>Belum ada transaksi</p>';

  byId('infoTabungan').textContent = `${rp(db.tabungan)} / ${rp(db.targetTabungan)}`;
  byId('barTabungan').style.width = (db.targetTabungan ? Math.min(100, db.tabungan / db.targetTabungan * 100) : 0) + '%';
  byId('listUtang').innerHTML = db.utang
    .map(item => `<div class="row"><span>${item.nama}<br><small>${item.tempo || ''} ${item.lunas ? '✅ Lunas' : '⏳ Belum lunas'}</small></span><span>${rp(item.nominal)} <button style="width:auto;padding:6px 10px" onclick="lunas(${Number(item.id)})">✔️</button></span></div>`)
    .join('') || '<p>Belum ada utang</p>';

  byId('laporanIsi').innerHTML = `<div class="row"><span>➕ Masuk</span><b>${rp(masuk)}</b></div><div class="row"><span>➖ Keluar</span><b>${rp(keluar)}</b></div><div class="row"><span>💰 Saldo</span><b>${rp(saldo)}</b></div>`;

  const canvas = byId('chart');
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, canvas.width, canvas.height);
  const max = Math.max(masuk, keluar, 1);
  context.fillStyle = '#10b981';
  context.fillRect(60, 125 - masuk / max * 105, 60, masuk / max * 105);
  context.fillStyle = '#ef4444';
  context.fillRect(195, 125 - keluar / max * 105, 60, keluar / max * 105);
  context.fillStyle = '#111';
  context.fillText('Masuk', 72, 145);
  context.fillText('Keluar', 205, 145);
}

byId('tanggal').value = new Date().toISOString().slice(0, 10);
render();
