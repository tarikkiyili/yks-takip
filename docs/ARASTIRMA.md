# Araştırma notları ve kararlar

Son güncelleme: 24 Aralık 2026. Uygulamadaki her sayının nereden geldiği ve neden böyle yapıldığı burada durur.

## 1. Değişmez şartlar

> 24 Aralık 2026 düzeltmesi: "sunucu olmasın" şartı, ayrı ve ücretli bir sunucu dağıtımı olmaması demekti. Next.js'in kendi sunucu kodu aynı projede kullanılır; giriş ve hesaba kaydetme geri geldi. Ek araştırma: [ARASTIRMA-2.md](ARASTIRMA-2.md)

- **Sunucu yok.** Uygulama statik dosyalardan oluşur (`next build` → `out/`). Bütün veri kullanıcının tarayıcısında kalır.
- **İki yayın, tek proje.** Hesaplı sürüm sunucu kodu çalıştırdığı için Vercel'in ücretsiz planında; hesapsız sürüm GitHub Pages'te. `vercel.app` adresleri Türkiye'de zaman zaman engellendiği için kalıcı çözüm kendi alan adı.
- **Açık kaynak.** Kişisel veri, yedek dosyası, `.env*` ve fotoğraflar depoya girmez.
- Telefon, tablet ve bilgisayarda aynı kalitede çalışır; tasarım Apple'ın arayüz ilkelerini izler.
- Yalnızca bir YKS öğrencisinin her gün kullanacağı sayfalar eklenir.

## 2. Resmî ÖSYM verileri

| Bilgi | Kaynak |
| --- | --- |
| Puan dağılımları, test ortalamaları | [2026-YKS Sayısal Bilgiler (PDF)](https://cdn.osym.gov.tr/pdfdokuman/2026/YKS/SB/sayisal_ykdd21072026.pdf), s. 3, 12, 13 |
| Başarı sırası şartları | [2026-YKS Tercih Kılavuzu (PDF)](https://cdn.osym.gov.tr/pdfdokuman/2026/YKS/TERCIH/kontkilavuz_yktd21072026.pdf), Bk. 143, 144, 147, 148, 150, 155, 162 |

### Sınav puanı (OBP'siz) yığınsal dağılımı, 2026

| Puan | TYT | SAY | SÖZ | EA | DİL |
| --- | ---: | ---: | ---: | ---: | ---: |
| 500 | 5 | 1 | 1 | 1 | 5 |
| 480 | 822 | 1.453 | 10 | 52 | 118 |
| 460 | 5.524 | 8.786 | 74 | 307 | 628 |
| 440 | 17.050 | 22.370 | 214 | 874 | 1.795 |
| 420 | 37.770 | 39.624 | 560 | 2.097 | 3.632 |
| 400 | 67.394 | 58.728 | 1.418 | 4.545 | 6.683 |
| 380 | 106.404 | 78.806 | 3.936 | 9.486 | 11.576 |
| 360 | 155.008 | 100.553 | 10.259 | 23.452 | 18.265 |
| 340 | 218.156 | 125.045 | 23.653 | 50.608 | 26.469 |
| 320 | 302.758 | 153.304 | 47.292 | 89.520 | 35.020 |
| 300 | 417.935 | 187.034 | 86.560 | 140.784 | 43.883 |
| 280 | 577.094 | 228.643 | 148.959 | 210.499 | 52.590 |
| 260 | 787.244 | 279.885 | 238.848 | 308.127 | 61.992 |
| 240 | 1.045.340 | 344.536 | 360.487 | 440.752 | 72.025 |
| 220 | 1.332.391 | 430.074 | 515.916 | 615.366 | 82.982 |
| 200 | 1.630.698 | 549.793 | 699.304 | 832.251 | 94.735 |
| 180 | 1.914.717 | 721.488 | 873.860 | 1.069.239 | 107.579 |
| 160 | 2.125.244 | 923.753 | 998.826 | 1.272.506 | 120.099 |
| 140 | 2.184.873 | 1.078.515 | 1.065.157 | 1.391.240 | 128.950 |
| 120 | 2.187.723 | 1.134.006 | 1.084.720 | 1.420.558 | 132.443 |
| 100 | 2.187.743 | 1.135.718 | 1.085.698 | 1.421.290 | 132.826 |

Yerleştirme puanı (OBP'li) dağılımının 2026 ve 2025 tabloları `src/lib/yks/tables.ts` içindedir. 2025 tablosu ÖSYM 2025 raporunu aktaran ikincil bir kaynaktan ([testyurdu](https://www.testyurdu.com/sinav/yks/yks-siralama/)) alındı, PDF'ten doğrulanmadı.

### Doğru cevap ortalamaları, 2026 (son sınıf / standart sapma)

TYT: Türkçe 20,5 / 8,4 · Sosyal 10,2 / 3,9 · Matematik 6,8 / 8,0 · Fen 4,3 / 5,3
AYT: Edebiyat 6,1 / 5,2 · Tarih-1 2,6 / 2,7 · Coğrafya-1 1,7 / 1,8 · Tarih-2 1,7 / 2,3 · Coğrafya-2 2,1 / 2,5 · Felsefe 1,6 / 2,1 · Din 1,9 / 2,2 · Matematik 7,0 / 9,1 · Fizik 2,7 / 3,7 · Kimya 2,2 / 3,7 · Biyoloji 3,0 / 3,6
YDT İngilizce: 37,1 / 21,7

### Başarı sırası şartları, 2026 (kılavuzdan doğrulandı)

Tıp 50.000 · Diş 80.000 · Eczacılık 100.000 · Hukuk 100.000 (2025'te 125.000'di) · Mimarlık 250.000 · Mühendislik 300.000 (bazı bölümler hariç) · Öğretmenlik 300.000

## 3. Net katsayıları

ÖSYM net başına katsayı yayımlamaz; puan, o yılın ortalama ve standart sapmasından hesaplanır. Uygulama, [canlikoc.com](https://canlikoc.com/basari_sirasi_hesapla.php) 2026 tablosunu kullanır; önceki tablodan neden vazgeçildiği `ARASTIRMA-2.md` bölüm 1.3'te. Bu **yaklaşık** bir değerdir. Tutarlılık kontrolü: tam net bütün türlerde 502–515 verir (gerçek tavan 500), sıfır net tabanı da dağılım tablosunun alt ucuyla uyuşur.

OBP: diploma notu × 5 × 0,12 (en çok 60). Önceki yıl bir programa yerleşen adayda yarıya iner.

## 4. 2027 takvimi

TYT 19 Haziran 2027 Cumartesi · AYT ve YDT 20 Haziran 2027 Pazar · Başvuru 4 Şubat – 2 Mart · Geç başvuru 16–18 Mart · Sonuç 21 Temmuz. Sınav günleri [ÖSYM'nin resmî 2027 takviminden](https://dokuman.osym.gov.tr/web/2026/10/osym-2027-yili-sinav-takvimi-7d09wi-28090734.pdf); öteki tarihler birbirini doğrulayan haberlerden ([Milli Gazete](https://www.milligazete.com.tr/2027-yks-basvuru-ve-sinav-tarihi-tyt-ayt-ve-ydt-hangi-tarihte), [Timeturk](https://www.timeturk.com/yks-2027)); ÖSYM sayfasının kendisi okunamadı. Sınav tarihi ayarlardan değiştirilebilir.

## 5. Benzer uygulamalar

YKS Cepte, Hedefly, StudyBuddy, YKS Dostum ve "YKS Konu, Deneme, Soru Takibi" mağaza sayfaları incelendi. Ortak çekirdek: konu takibi, deneme neti, günlük soru sayısı, sayaç. Tekrar planı ve yanlış defteri çoğunda zayıf veya yok; bu yüzden ikisi de burada birinci sınıf sayfa.

## 6. İlk sürümde bulunan sorunlar

- Her sayfa Neon veritabanına ve Clerk girişine bağlıydı; her tıklama sunucu bekletiyordu.
- Karanlık tema, tek tek Tailwind sınıflarını ezerek yapıldığı için birçok yerde bozuluyordu; bazı renkler sabitti.
- Hedefler sayfası boştu.
- Müfredatta TYT Felsefe, TYT Din, AYT Felsefe Grubu, AYT Din ve YDT yoktu. Dil alanı seçilemiyordu; sözelcinin deneme formunda Tarih-2, Coğrafya-2, Felsefe ve Din eksikti.
- Yarım doldurulan (branş) denemeler toplam net ortalamasını bozuyordu.
- Tarihler kimi yerde yerel, kimi yerde UTC tutulduğu için gün kayabiliyordu.
- Günlük maddeleri ve notlar yalnızca o tarayıcıda, ilerleme ise sunucudaydı; yedek alma yoktu.
- Program kaçırılınca geciken oturumları toparlamanın yolu yoktu.

## 7. Mimari

- Aynı projeden iki çıktı: hesaplı Next.js sunucusu (`npm run build`) ve GitHub Pages için statik sürüm (`npm run build:statik`). Ayrım `next.config.ts` içindeki `pageExtensions` ile yapılır: `*.server.ts(x)` rotaları statik derlemeye girmez.
- Next.js 16, React 19, Tailwind 4. Grafik ve animasyon kütüphanesi yok.
- Veri tek bir `AppData` nesnesi (`src/lib/store`), `localStorage`'da; yanlış soru fotoğrafları IndexedDB'de.
- Veriyi değiştiren bütün kurallar saf fonksiyon (`src/lib/actions.ts`), bu yüzden doğrudan test edilir.
- Günler her yerde `YYYY-MM-DD` metnidir; saat dilimi kayması olmaz.
- Uygulama önce cihaza yazar, hesap onun eşidir. `lib/sync/engine.ts` arka planda eşitler; sürüm numarası uyuşmazsa sunucu 409 döner ve istemci üç yönlü birleştirip yeniden dener.
- Giriş Clerk, kayıt Neon. Eski sürümün tabloları yalnızca okunur: kullanıcı ilk girdiğinde eski kayıtları yeni biçime çevrilir.
- Çevrimdışı çalışma: `scripts/build-sw.mjs` derlemeden sonra servis çalışanını üretir.

## 8. Geliştirirken öğrenilenler

- **Durum, veri okunmadan kurulmamalı.** Statik HTML'de `useState(veri)` boş veriyle başlar ve sonradan düzelmez; doğrudan açılan Takvim yanlış ayda açılıyordu. Her rota bu yüzden `WhenReady` içindedir.
- **Next 16.3 Windows'ta ön yükleme dosyalarını yanlış adla yazıyor** (`__next.a/b.txt`, istenen `__next.a.b.txt`). `scripts/build-sw.mjs` adları düzeltir; Linux'ta etkisizdir.
- **Yedek iki adımda yüklenir.** Dosya önce açılıp gösterilir, fotoğraflar ancak onaydan sonra yazılır; vazgeçen kullanıcının verisine dokunulmaz.
- **Servis çalışanı yeni sürümü zorla devreye almaz.** Açık sayfanın dosyaları altından çekilmesin diye yeni sürüm sekmeler kapanınca başlar.
- Eski Neon verisi `scripts/neon-yedek-al.ts` ile yedek dosyasına çevrilebilir; betik veritabanını yalnızca okur.
- `master` dalına her gönderim iki yeri de yeniler: Vercel hesaplı sürümü, GitHub Actions hesapsız sürümü. Hesap tabloları `npm run db:kur` ile 24 Aralık 2026'da kuruldu.
- **Taşma testi tek yazı tipine güvenmemeli.** Linux'un yazı tipi Windows'unkinden geniş olduğu için Bugün sayfası 320 pikselde yalnızca CI'da 3 px taşıyordu. Sütunlar artık `grid-cols-1` ile sınırlı, test de harf aralığını açarak geniş yazıyı taklit ediyor.
- `package-lock.json` CI'daki npm sürümüyle uyumlu olmalı; eski npm eksik isteğe bağlı paketleri fark etmiyor.
