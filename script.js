const urunler = [
  { id: 1,  ad: "Oversize Sweatshirt",   kategori: "Giyim",     fiyat: 599.90,  emoji: "👕" },
  { id: 2,  ad: "Kot Pantolon",          kategori: "Giyim",     fiyat: 749.90,  emoji: "👖" },
  { id: 3,  ad: "Spor Ayakkabı",         kategori: "Giyim",     fiyat: 1299.90, emoji: "👟" },
  { id: 4,  ad: "Yağmurluk",             kategori: "Giyim",     fiyat: 899.00,  emoji: "🧥" },
  { id: 5,  ad: "Kablosuz Kulaklık",     kategori: "Elektronik", fiyat: 1499.00, emoji: "🎧" },
  { id: 6,  ad: "Akıllı Saat",           kategori: "Elektronik", fiyat: 2399.00, emoji: "⌚" },
  { id: 7,  ad: "Powerbank 20000 mAh",   kategori: "Elektronik", fiyat: 649.90,  emoji: "🔋" },
  { id: 8,  ad: "Bluetooth Hoparlör",    kategori: "Elektronik", fiyat: 999.00,  emoji: "🔊" },
  { id: 9,  ad: "Çalışma Lambası",       kategori: "Ev",        fiyat: 349.90,  emoji: "💡" },
  { id: 10, ad: "Kahve Makinesi",        kategori: "Ev",        fiyat: 2199.00, emoji: "☕" },
  { id: 11, ad: "Yastık Seti",           kategori: "Ev",        fiyat: 429.00,  emoji: "🛏️" },
  { id: 12, ad: "Saksı Bitkisi",         kategori: "Ev",        fiyat: 189.90,  emoji: "🪴" },
  { id: 13, ad: "Nemlendirici Krem",     kategori: "Kozmetik",  fiyat: 259.90,  emoji: "🧴" },
  { id: 14, ad: "Parfüm 50 ml",          kategori: "Kozmetik",  fiyat: 899.00,  emoji: "🌸" },
  { id: 15, ad: "Ruj",                   kategori: "Kozmetik",  fiyat: 199.90,  emoji: "💄" },
  { id: 16, ad: "Saç Kurutma Makinesi",  kategori: "Kozmetik",  fiyat: 1199.00, emoji: "💨" },
  { id: 17, ad: "Yoga Matı",             kategori: "Spor",      fiyat: 399.90,  emoji: "🧘" },
  { id: 18, ad: "Dambıl Seti",           kategori: "Spor",      fiyat: 849.00,  emoji: "🏋️" },
  { id: 19, ad: "Futbol Topu",           kategori: "Spor",      fiyat: 459.90,  emoji: "⚽" },
  { id: 20, ad: "Koşu Bandı",            kategori: "Spor",      fiyat: 8999.00, emoji: "🏃" }
];

/* ========== VERİTABANI (SQLite / sql.js) ========== */

let db = null;

function fonksiyonlariEkle() {
  db.create_function("trkucuk", s => String(s).toLocaleLowerCase("tr-TR"));
}

function dbKaydet() {
  const bayt = db.export();
  fonksiyonlariEkle(); // export işlemi özel fonksiyonları sildiği için yeniden ekliyoruz
  let metin = "";
  bayt.forEach(b => (metin += String.fromCharCode(b)));
  localStorage.setItem("trendroad-db", btoa(metin));
}

function dbOku() {
  const metin = localStorage.getItem("trendroad-db");
  return metin ? Uint8Array.from(atob(metin), c => c.charCodeAt(0)) : null;
}

async function veritabaniniHazirla() {
  const SQL = await initSqlJs({
    locateFile: dosya => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/${dosya}`
  });
  db = new SQL.Database(dbOku() || undefined);
  fonksiyonlariEkle();

  // Ürünler her açılışta diziden yeniden yazılır, siparişler kayıtlı veritabanından gelir
  db.run("DROP TABLE IF EXISTS urunler");
  db.run(`CREATE TABLE urunler (
    id INTEGER PRIMARY KEY,
    ad TEXT NOT NULL,
    kategori TEXT NOT NULL,
    fiyat REAL NOT NULL,
    emoji TEXT
  )`);
  const ekle = db.prepare("INSERT INTO urunler VALUES (?, ?, ?, ?, ?)");
  urunler.forEach(u => ekle.run([u.id, u.ad, u.kategori, u.fiyat, u.emoji]));
  ekle.free();

  db.run(`CREATE TABLE IF NOT EXISTS siparisler (
    no TEXT PRIMARY KEY,
    mail TEXT NOT NULL,
    tarih TEXT NOT NULL,
    adres TEXT,
    tutar REAL NOT NULL
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS siparis_kalemleri (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    siparis_no TEXT NOT NULL,
    urun_id INTEGER NOT NULL,
    adet INTEGER NOT NULL,
    birim_fiyat REAL NOT NULL
  )`);
}

function sqlSorgu(sql, parametreler = []) {
  const stmt = db.prepare(sql);
  stmt.bind(parametreler);
  const satirlar = [];
  while (stmt.step()) satirlar.push(stmt.getAsObject());
  stmt.free();
  return satirlar;
}

function urunleriSorgula() {
  const kategori = secilenKategori === "Tümü" ? "" : secilenKategori;
  const sartlar = "WHERE (? = '' OR kategori = ?) AND instr(trkucuk(ad), ?) > 0";
  const parametre = [kategori, kategori, arama];

  const siraSql = { varsayilan: "id ASC", artan: "fiyat ASC", azalan: "fiyat DESC", ad: "id ASC" }[siralama];

  const liste = sqlSorgu(`SELECT * FROM urunler ${sartlar} ORDER BY ${siraSql}`, parametre);
  if (siralama === "ad") liste.sort((a, b) => a.ad.localeCompare(b.ad, "tr"));

  const ozet = sqlSorgu(
    `SELECT COUNT(*) AS adet, AVG(fiyat) AS ortalama FROM urunler ${sartlar}`,
    parametre
  )[0];

  return { liste, ozet };
}

/* ========== DURUM VE ELEMANLAR ========== */

let secilenKategori = "Tümü";
let arama = "";
let siralama = "varsayilan";
const sepet = JSON.parse(localStorage.getItem("trendroad-sepet")) || [];

const aramaKutusu = document.getElementById("arama");
const temaBtn = document.getElementById("temaBtn");

const girisBtn = document.getElementById("girisBtn");
const hesapDlg = document.getElementById("hesapDlg");
const hesapForm = document.getElementById("hesapForm");
const hHata = document.getElementById("hHata");
let kayitModu = false;

const odemeDlg = document.getElementById("odemeDlg");
const odemeForm = document.getElementById("odemeForm");

const sepetDlg = document.getElementById("sepetDlg");
const sepetListe = document.getElementById("sepetListe");
const sepetToplam = document.getElementById("sepetToplam");

const urunKutusu = document.getElementById("urunler");
const kategoriKutusu = document.getElementById("kategoriler");

const ayarDlg = document.getElementById("ayarDlg");
document.body.appendChild(ayarDlg);

/* ========== YARDIMCI FONKSİYONLAR ========== */

function paraYaz(sayi) {
  return sayi.toLocaleString("tr-TR", { minimumFractionDigits: 2 }) + " TL";
}

function adetleriSay() {
  const adetler = {};
  sepet.forEach(id => {
    adetler[id] = (adetler[id] || 0) + 1;
  });
  return adetler;
}

function sepetTutari() {
  return sepet.reduce((t, id) => t + urunler.find(u => u.id === id).fiyat, 0);
}

function kartGecerli(no) {
  let toplam = 0;
  let cift = false;
  for (let i = no.length - 1; i >= 0; i--) {
    let n = Number(no[i]);
    if (cift) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    toplam += n;
    cift = !cift;
  }
  return toplam % 10 === 0;
}

function sktGecerli(deger) {
  const m = /^(\d{2})\/(\d{2})$/.exec(deger);
  if (!m) return false;
  const ay = Number(m[1]);
  const yil = 2000 + Number(m[2]);
  if (ay < 1 || ay > 12) return false;
  const simdi = new Date();
  return yil > simdi.getFullYear() || (yil === simdi.getFullYear() && ay >= simdi.getMonth() + 1);
}

/* ========== HESAP ========== */

function kullanicilar() {
  return JSON.parse(localStorage.getItem("trendroad-kullanicilar")) || [];
}

async function sifreOzeti(sifre, tuz) {
  const veri = new TextEncoder().encode(tuz + sifre);
  const ozet = await crypto.subtle.digest("SHA-256", veri);
  return [...new Uint8Array(ozet)].map(b => b.toString(16).padStart(2, "0")).join("");
}

function modDegistir(kayit) {
  kayitModu = kayit;
  document.getElementById("adSatir").hidden = !kayit;
  document.getElementById("sekGiris").classList.toggle("aktif", !kayit);
  document.getElementById("sekKayit").classList.toggle("aktif", kayit);
  document.getElementById("hGonder").textContent = kayit ? "Kayıt ol" : "Giriş yap";
  hHata.textContent = "";
}

function oturumGoster() {
  const mail = localStorage.getItem("trendroad-oturum");
  const kisi = kullanicilar().find(u => u.mail === mail);
  document.getElementById("girisYazi").textContent = kisi ? `Merhaba, ${kisi.ad.split(" ")[0]}` : "Giriş yap";
}

function aktifKisi() {
  const mail = localStorage.getItem("trendroad-oturum");
  return kullanicilar().find(u => u.mail === mail);
}

function kullanicilariKaydet(liste) {
  localStorage.setItem("trendroad-kullanicilar", JSON.stringify(liste));
}

function ayarSekme(profil) {
  document.getElementById("profilForm").hidden = !profil;
  document.getElementById("sifreForm").hidden = profil;
  document.getElementById("siparisAlan").hidden = true;
  document.getElementById("sekProfil").classList.toggle("aktif", profil);
  document.getElementById("sekSifre").classList.toggle("aktif", !profil);
  document.getElementById("sekSiparis").classList.remove("aktif");
  document.getElementById("aProfilMsj").textContent = "";
  document.getElementById("aSifreMsj").textContent = "";
}

function mesaj(id, metin, basarili) {
  const el = document.getElementById(id);
  el.textContent = metin;
  el.classList.toggle("ok", basarili);
}

function siparisleriGoster() {
  const mail = localStorage.getItem("trendroad-oturum");

  const ozet = sqlSorgu(
    "SELECT COUNT(*) AS adet, COALESCE(SUM(tutar), 0) AS toplam FROM siparisler WHERE mail = ?",
    [mail]
  )[0];

  const satirlar = sqlSorgu(
    `SELECT s.no, s.tarih, s.tutar, u.ad, u.emoji, k.adet, k.birim_fiyat
     FROM siparisler s
     JOIN siparis_kalemleri k ON k.siparis_no = s.no
     JOIN urunler u ON u.id = k.urun_id
     WHERE s.mail = ?
     ORDER BY s.tarih DESC, s.no`,
    [mail]
  );

  document.getElementById("siparisOzet").textContent =
    ozet.adet ? `${ozet.adet} sipariş · toplam ${paraYaz(ozet.toplam)}` : "";

  const gruplar = {};
  satirlar.forEach(r => {
    if (!gruplar[r.no]) gruplar[r.no] = { no: r.no, tarih: r.tarih, tutar: r.tutar, kalemler: [] };
    gruplar[r.no].kalemler.push(r);
  });

  document.getElementById("siparisListe").innerHTML = satirlar.length
    ? Object.values(gruplar).map(s => `
        <div class="siparis-kart">
          <div class="siparis-ust">
            <strong>${s.no}</strong>
            <span>${new Date(s.tarih).toLocaleString("tr-TR")}</span>
          </div>
          ${s.kalemler.map(k => `<p>${k.emoji} ${k.ad} x ${k.adet} · ${paraYaz(k.birim_fiyat * k.adet)}</p>`).join("")}
          <p class="siparis-toplam">Toplam: ${paraYaz(s.tutar)}</p>
        </div>`).join("")
    : '<p class="bos">Henüz siparişiniz yok.</p>';
}

/* ========== TEMA ========== */

function temaUygula(tema) {
  document.documentElement.dataset.tema = tema;
  document.getElementById("temaYazi").textContent = tema === "koyu" ? "Açık mod" : "Koyu mod";
  document.querySelector("#temaBtn i").className = tema === "koyu" ? "bi bi-sun" : "bi bi-moon-stars";
}

/* ========== ÜRÜNLER VE SEPET ========== */

function urunleriGoster() {
  if (!db) return;
  const { liste, ozet } = urunleriSorgula();

  urunKutusu.innerHTML = liste.length
    ? liste.map(u => `
        <article class="kart">
          <div class="gorsel">${u.emoji}</div>
          <h3>${u.ad}</h3>
          <p class="kategori-etiket">${u.kategori}</p>
          <p class="fiyat">${paraYaz(u.fiyat)}</p>
          <button data-id="${u.id}">Sepete ekle</button>
        </article>
      `).join("")
    : '<p class="bos">Aramanıza uygun ürün bulunamadı.</p>';

  document.getElementById("dGosterilen").textContent = ozet.adet;
  document.getElementById("dOrtalama").textContent =
    ozet.adet ? paraYaz(ozet.ortalama) : "-";
}

function sepetiGuncelle() {
  const tutar = sepetTutari();
  document.getElementById("sepetSayi").textContent = sepet.length;
  document.getElementById("dSepetAdet").textContent = sepet.length;
  document.getElementById("dSepetTutar").textContent = paraYaz(tutar);
  localStorage.setItem("trendroad-sepet", JSON.stringify(sepet));
  sepetListesiniCiz(tutar);
}

function sepetListesiniCiz(tutar) {
  const adetler = adetleriSay();
  const idler = Object.keys(adetler);

  sepetListe.innerHTML = idler.length
    ? idler.map(id => {
        const u = urunler.find(x => x.id === Number(id));
        return `
          <div class="sepet-satir">
            <span class="s-emoji">${u.emoji}</span>
            <div class="s-bilgi">
              <strong>${u.ad}</strong><br>
              <small>${paraYaz(u.fiyat)} x ${adetler[id]} = ${paraYaz(u.fiyat * adetler[id])}</small>
            </div>
            <div class="s-adet">
              <button data-azalt="${id}" aria-label="Azalt">-</button>
              <span>${adetler[id]}</span>
              <button data-artir="${id}" aria-label="Artır">+</button>
            </div>
          </div>`;
      }).join("")
    : '<p class="bos">Sepetiniz boş.</p>';

  sepetToplam.textContent = paraYaz(tutar);
}

function kategorileriGoster() {
  const adlar = ["Tümü", ...new Set(urunler.map(u => u.kategori))];

  kategoriKutusu.innerHTML = adlar.map(ad => `
    <button class="kat-btn ${ad === secilenKategori ? "aktif" : ""}" data-kat="${ad}">${ad}</button>
  `).join("");
}

/* ========== OLAY DİNLEYİCİLERİ ========== */

kategoriKutusu.addEventListener("click", e => {
  const btn = e.target.closest("[data-kat]");
  if (!btn) return;
  secilenKategori = btn.dataset.kat;
  kategorileriGoster();
  urunleriGoster();
});

aramaKutusu.addEventListener("input", () => {
  arama = aramaKutusu.value.trim().toLocaleLowerCase("tr-TR");
  urunleriGoster();
});

document.getElementById("siralama").addEventListener("change", e => {
  siralama = e.target.value;
  urunleriGoster();
});

urunKutusu.addEventListener("click", e => {
  const btn = e.target.closest("[data-id]");
  if (!btn) return;
  sepet.push(Number(btn.dataset.id));
  sepetiGuncelle();
});

document.getElementById("sepetBtn").addEventListener("click", () => sepetDlg.showModal());
document.getElementById("sepetKapat").addEventListener("click", () => sepetDlg.close());

document.getElementById("sepetTemizle").addEventListener("click", () => {
  sepet.length = 0;
  sepetiGuncelle();
});

sepetListe.addEventListener("click", e => {
  const artir = e.target.closest("[data-artir]");
  const azalt = e.target.closest("[data-azalt]");

  if (artir) sepet.push(Number(artir.dataset.artir));
  if (azalt) {
    const sira = sepet.indexOf(Number(azalt.dataset.azalt));
    if (sira !== -1) sepet.splice(sira, 1);
  }
  sepetiGuncelle();
});

temaBtn.addEventListener("click", () => {
  const yeni = document.documentElement.dataset.tema === "koyu" ? "acik" : "koyu";
  temaUygula(yeni);
  localStorage.setItem("trendroad-tema", yeni);
});

temaUygula(localStorage.getItem("trendroad-tema") || "acik");

/* ---------- Giriş / kayıt ---------- */

girisBtn.addEventListener("click", () => {
  const kisi = aktifKisi();
  if (kisi) {
    document.getElementById("aMail").textContent = kisi.mail;
    document.getElementById("aAd").value = kisi.ad;
    document.getElementById("aEski").value = "";
    document.getElementById("aYeni").value = "";
    ayarSekme(true);
    ayarDlg.showModal();
  } else {
    modDegistir(false);
    hesapDlg.showModal();
  }
});

document.getElementById("sekGiris").addEventListener("click", () => modDegistir(false));
document.getElementById("sekKayit").addEventListener("click", () => modDegistir(true));
document.getElementById("hKapat").addEventListener("click", () => hesapDlg.close());

hesapForm.addEventListener("submit", async e => {
  e.preventDefault();
  const ad = document.getElementById("hAd").value.trim();
  const mail = document.getElementById("hMail").value.trim().toLowerCase();
  const sifre = document.getElementById("hSifre").value;
  const liste = kullanicilar();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return (hHata.textContent = "Geçerli bir e-posta girin.");
  if (sifre.length < 6) return (hHata.textContent = "Şifre en az 6 karakter olmalı.");

  if (kayitModu) {
    if (ad.length < 2) return (hHata.textContent = "Adınızı girin.");
    if (liste.some(u => u.mail === mail)) return (hHata.textContent = "Bu e-posta zaten kayıtlı.");
    const tuz = crypto.randomUUID();
    liste.push({ ad, mail, tuz, ozet: await sifreOzeti(sifre, tuz) });
    localStorage.setItem("trendroad-kullanicilar", JSON.stringify(liste));
  } else {
    const kisi = liste.find(u => u.mail === mail);
    if (!kisi || kisi.ozet !== await sifreOzeti(sifre, kisi.tuz)) {
      return (hHata.textContent = "E-posta veya şifre hatalı.");
    }
  }

  localStorage.setItem("trendroad-oturum", mail);
  hesapForm.reset();
  hesapDlg.close();
  oturumGoster();
});

/* ---------- Hesap ayarları ---------- */

document.getElementById("sekProfil").addEventListener("click", () => ayarSekme(true));
document.getElementById("sekSifre").addEventListener("click", () => ayarSekme(false));
document.getElementById("sekSiparis").addEventListener("click", () => {
  document.getElementById("profilForm").hidden = true;
  document.getElementById("sifreForm").hidden = true;
  document.getElementById("siparisAlan").hidden = false;
  document.getElementById("sekProfil").classList.remove("aktif");
  document.getElementById("sekSifre").classList.remove("aktif");
  document.getElementById("sekSiparis").classList.add("aktif");
  if (db) siparisleriGoster();
});
document.getElementById("aKapat").addEventListener("click", () => ayarDlg.close());

document.getElementById("profilForm").addEventListener("submit", e => {
  e.preventDefault();
  const ad = document.getElementById("aAd").value.trim();
  if (ad.length < 2) return mesaj("aProfilMsj", "Ad en az 2 karakter olmalı.", false);

  const liste = kullanicilar();
  const kisi = liste.find(u => u.mail === localStorage.getItem("trendroad-oturum"));
  kisi.ad = ad;
  kullanicilariKaydet(liste);
  oturumGoster();
  mesaj("aProfilMsj", "Adınız güncellendi.", true);
});

document.getElementById("sifreForm").addEventListener("submit", async e => {
  e.preventDefault();
  const eski = document.getElementById("aEski").value;
  const yeni = document.getElementById("aYeni").value;

  const liste = kullanicilar();
  const kisi = liste.find(u => u.mail === localStorage.getItem("trendroad-oturum"));

  if (kisi.ozet !== await sifreOzeti(eski, kisi.tuz)) {
    return mesaj("aSifreMsj", "Mevcut şifre yanlış.", false);
  }
  if (yeni.length < 6) return mesaj("aSifreMsj", "Yeni şifre en az 6 karakter olmalı.", false);

  kisi.tuz = crypto.randomUUID();
  kisi.ozet = await sifreOzeti(yeni, kisi.tuz);
  kullanicilariKaydet(liste);
  e.target.reset();
  mesaj("aSifreMsj", "Şifreniz değiştirildi.", true);
});

document.getElementById("aCikis").addEventListener("click", () => {
  localStorage.removeItem("trendroad-oturum");
  ayarDlg.close();
  oturumGoster();
});

document.getElementById("aSil").addEventListener("click", () => {
  if (!confirm("Hesabınız ve siparişleriniz kalıcı olarak silinsin mi?")) return;
  const mail = localStorage.getItem("trendroad-oturum");

  if (db) {
    // Hesap silinince siparişleri de silinir, aynı e-postayla açılan yeni hesap eski siparişleri görmesin
    db.run("DELETE FROM siparis_kalemleri WHERE siparis_no IN (SELECT no FROM siparisler WHERE mail = ?)", [mail]);
    db.run("DELETE FROM siparisler WHERE mail = ?", [mail]);
    dbKaydet();
  }

  kullanicilariKaydet(kullanicilar().filter(u => u.mail !== mail));
  localStorage.removeItem("trendroad-oturum");
  ayarDlg.close();
  oturumGoster();
});

/* ---------- Satın alma ve ödeme ---------- */

document.getElementById("sepetOde").addEventListener("click", () => {
  if (sepet.length === 0) return;

  if (!aktifKisi()) {
    sepetDlg.close();
    modDegistir(false);
    hHata.textContent = "Satın almak için önce giriş yapın.";
    hesapDlg.showModal();
    return;
  }

  const adetler = adetleriSay();
  document.getElementById("odemeOzet").innerHTML =
    Object.keys(adetler).map(id => {
      const u = urunler.find(x => x.id === Number(id));
      return `<p>${u.emoji} ${u.ad} x ${adetler[id]}</p>`;
    }).join("") +
    `<p><strong>Ödenecek tutar: ${paraYaz(sepetTutari())}</strong></p>`;

  odemeForm.hidden = false;
  document.getElementById("oBasari").hidden = true;
  document.getElementById("oHata").textContent = "";
  sepetDlg.close();
  odemeDlg.showModal();
});

document.getElementById("oVazgec").addEventListener("click", () => odemeDlg.close());
document.getElementById("oTamam").addEventListener("click", () => odemeDlg.close());

document.getElementById("oKartNo").addEventListener("input", e => {
  e.target.value = e.target.value.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();
});

document.getElementById("oSkt").addEventListener("input", e => {
  let v = e.target.value.replace(/\D/g, "").slice(0, 4);
  if (v.length > 2) v = v.slice(0, 2) + "/" + v.slice(2);
  e.target.value = v;
});

odemeForm.addEventListener("submit", e => {
  e.preventDefault();
  const hata = document.getElementById("oHata");
  const adres = document.getElementById("oAdres").value.trim();
  const kartAd = document.getElementById("oKartAd").value.trim();
  const kartNo = document.getElementById("oKartNo").value.replace(/\s/g, "");
  const skt = document.getElementById("oSkt").value;
  const cvv = document.getElementById("oCvv").value;

  if (adres.length < 10) return (hata.textContent = "Teslimat adresini yazın (en az 10 karakter).");
  if (kartAd.length < 3) return (hata.textContent = "Kart üzerindeki adı yazın.");
  if (kartNo.length !== 16 || !kartGecerli(kartNo)) return (hata.textContent = "Kart numarası geçersiz.");
  if (!sktGecerli(skt)) return (hata.textContent = "Son kullanma tarihi geçersiz veya geçmiş.");
  if (!/^\d{3}$/.test(cvv)) return (hata.textContent = "CVV 3 haneli olmalı.");
  if (!db) return (hata.textContent = "Veritabanı henüz hazır değil, birkaç saniye sonra tekrar deneyin.");

  const adetler = adetleriSay();
  const siparisNo = "TR" + Date.now().toString().slice(-8);
  const mail = localStorage.getItem("trendroad-oturum");
  const tutar = sepetTutari();

  try {
    db.run("BEGIN");
    db.run("INSERT INTO siparisler VALUES (?, ?, ?, ?, ?)",
      [siparisNo, mail, new Date().toISOString(), adres, tutar]);
    Object.keys(adetler).forEach(id => {
      const u = urunler.find(x => x.id === Number(id));
      db.run(
        "INSERT INTO siparis_kalemleri (siparis_no, urun_id, adet, birim_fiyat) VALUES (?, ?, ?, ?)",
        [siparisNo, u.id, adetler[id], u.fiyat]
      );
    });
    db.run("COMMIT");
    dbKaydet();
  } catch (err) {
    try { db.run("ROLLBACK"); } catch (_) {}
    return (hata.textContent = "Sipariş kaydedilemedi, tekrar deneyin.");
  }

  document.getElementById("oSiparisNo").textContent = siparisNo;
  document.getElementById("oBasariTutar").textContent = "Ödenen tutar: " + paraYaz(tutar);

  sepet.length = 0;
  sepetiGuncelle();
  odemeForm.reset();
  hata.textContent = "";
  odemeForm.hidden = true;
  document.getElementById("oBasari").hidden = false;
});

/* ========== BAŞLANGIÇ ========== */

kategorileriGoster();
sepetiGuncelle();
oturumGoster();

urunKutusu.innerHTML = '<p class="bos">Veritabanı yükleniyor...</p>';
veritabaniniHazirla()
  .then(urunleriGoster)
  .catch(() => {
    urunKutusu.innerHTML = '<p class="bos">Veritabanı yüklenemedi. İnternet bağlantınızı kontrol edin.</p>';
  });
