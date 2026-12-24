# Araştırma 2: sınav verisi, özellikler, barındırma, kişisel veri

Tarih: 24 Aralık 2026. [ARASTIRMA.md](ARASTIRMA.md) dosyasının devamıdır.

İşaretler: **[D]** birincil kaynaktan okundu veya hesaplandı. **[İ]** ikincil kaynak (haber, blog, kullanıcı bildirimi). **[?]** doğrulanamadı.

## 1. Sınav verisi

### 1.1 Düzeltilmesi gerekenler

| Yer | Şu an | Olması gereken | Dayanak |
| --- | --- | --- | --- |
| `src/lib/yks/score.ts:23-51` | liderrehberin.com 2026 katsayıları | Canlıkoç 2026 tablosu daha tutarlı (1.3) | Formül denetimi [D], sayılar [İ] |
| `src/lib/yks/score.ts:206-216` | Öğretmenlik yalnızca SAY, EA, SÖZ | DİL de eklenmeli (300.000) | Şart "ilgili program puan türü"nde aranıyor: [MEB 2026 tercih kılavuzu, Tablo 2](https://www.meb.gov.tr/meb_iys_dosyalar/2026_07/6a5f4f625200a179515490_YKS_KILAVUZU.pdf) [D] |
| `src/lib/yks/score.ts:212` | "Mühendislik" | Bazı bölümlerin hariç olduğu yazılmalı: orman, ziraat (gıda müh. hariç tutulmaz), su ürünleri, ağaç işleri, endüstri ve biyosistem mühendisliği vb. | Aynı tablo [D] |
| `src/components/pages/ranking.tsx:105-106` | "Geçen yıl bir programa yerleştim" | "Kayıt yaptırmadıysan da" eklenmeli. Özel yetenekle kayıt olan da kapsama girer | [ÖSYM 2026-YKS SSS](https://dokuman.osym.gov.tr/pdfdokuman/2026/YKS/sss_yksd19022026.pdf), soru 51-52 [D] |
| `docs/ARASTIRMA.md`, bölüm 4 | "ÖSYM sayfası okunamadı" | Resmî takvim artık okundu (1.2) | [ÖSYM 2027 takvimi](https://dokuman.osym.gov.tr/web/2026/10/osym-2027-yili-sinav-takvimi-7d09wi-28090734.pdf) [D] |

Küçük fark: `score.ts:60-67`, 0,5 net şartını Fizik, Kimya gibi alt derslerde tek tek arıyor. SSS'nin 41. sorusu "ilgili testlerin en az birinden" der. Fen Bilimleri tek test sayılırsa 0,25 + 0,25 de yeterli olur. Pratikte önemsiz.

### 1.2 Doğru çıkanlar

- **Süreler** (`sections.ts:77`): TYT 165, AYT 180, YDT 120 dakika. SSS, soru 28 [D].
- **Net** (`sections.ts:80`): doğru − yanlış / 4. SSS, soru 40 [D].
- **0,5 kuralı** (`score.ts:60`): Türkçe veya Temel Matematik'ten 0,5; alan puanı için ayrıca ilgili AYT/YDT testlerinin birinden 0,5. SSS, soru 41 [D].
- **OBP** (`score.ts:81-85`): diploma × 5 × 0,12. 50'nin altı 50 sayılır. Önceki yıl yerleşende katsayı yarıya iner. SSS, soru 49-52 [D].
- **Baraj puanı yok**: puanın hesaplanmış olması yeterli. SSS, soru 64 [D].
- **Başarı sırası şartları, 2026**: Tıp 50.000, Diş 80.000, Eczacılık 100.000, Hukuk 100.000 (EA), Mimarlık 250.000, Mühendislik 300.000, Öğretmenlik 300.000 (PDR dahil). MEB kılavuzu, Tablo 2 [D].
- **Dağılım tabloları** (`tables.ts`, 2026): ÖSYM PDF'inin 12 ve 13. sayfalarıyla karşılaştırıldı, fark görülmedi. [ÖSYM Sayısal Bilgiler](https://cdn.osym.gov.tr/pdfdokuman/2026/YKS/SB/sayisal_ykdd21072026.pdf) [D]
- **2027 takvimi** (`calendar.tsx:26-30`, `defaults.ts:4`): TYT 19 Haziran, AYT ve YDT 20 Haziran, başvuru 4 Şubat – 2 Mart, geç başvuru 16–18 Mart, sonuç 21 Temmuz. Resmî PDF ile uyumlu [D]. PDF'in metni sütunları karıştırdığı için sınav günü satır sırasından ve [haberlerden](https://www.timeturk.com/yks-2027) teyit edildi.

**Soru sayıları** (`sections.ts`). Test toplamları ve AYT alt dersleri ÖSYM'nin tablosuyla uyumlu [D]. Tabloda 2026 için Matematik 39, Edebiyat 23 yazar, çünkü birer soru iptal edildi ([haber](https://www.gzt.com/gundem/yks-2026da-hangi-sorular-iptal-edildi-osymden-resmi-aciklama-geldi-4243213)). 2027 için 40 ve 24 doğru değerdir, kod değişmemeli. TYT Sosyal'deki 5/5/5/5 ve Fen'deki 7/7/6 ayrımı resmî metinden okunamadı: [başvuru kılavuzu](https://dokuman.osym.gov.tr/pdfdokuman/2026/YKS/basvuru_kilavuz06022026.pdf) araç sınırından büyük [?].

**2027 başarı sırası şartları** henüz yayımlanmadı, resmî bir değişiklik bulunamadı. Hukukta 2025'te Danıştay, 100.000 şartını [durdurmuş](https://www.ntv.com.tr/egitim/yks-hukuk-barajina-durdurma-danistay-100-bine-cekilen-basari-siralamasini-iptal-etti,bwCH3h3Eb06mcRK84WoqWA) ve sınır 125.000'e dönmüştü. "2027 için değişebilir" notu kalmalı.

### 1.3 Daha iyi katsayı

ÖSYM katsayı yayımlamıyor. Ama yöntem bir denetim imkânı veriyor: her test ortalama 50, sapma 10 olacak biçimde standartlaştırılır, sonra sabit ağırlıkla toplanır ([ağırlıklar ve formül](https://www.tahtaapp.com/blog/yks/yks-puani-nasil-hesaplanir) [İ]). TYT testlerinin kendi aralarındaki ağırlığı her puan türünde aynıdır (33/17/33/17). Bu yüzden bir türdeki TYT katsayılarının TYT puanındakilere oranı dört testte de aynı çıkmalıdır.

| Alan katsayısı ÷ TYT katsayısı (Türkçe, Sosyal, Mat, Fen) | liderrehberin (şu anki) | [Canlıkoç](https://canlikoc.com/basari_sirasi_hesapla.php) |
| --- | --- | --- |
| SAY | 0,447 · 0,403 · 0,488 · 0,435 | 0,454 · 0,454 · 0,452 · 0,453 |
| EA | 0,415 · 0,448 · 0,433 · 0,468 | 0,443 · 0,441 · 0,440 · 0,442 |
| SÖZ | 0,385 · 0,399 · 0,388 · 0,399 | 0,421 · 0,422 · 0,422 · 0,422 |
| DİL | 0,516 · 0,539 · 0,518 · 0,536 | 0,524 · 0,524 · 0,526 · 0,523 |

Canlıkoç tablosu formüle uyuyor, şu anki uymuyor. Bu bir tutarlılık kanıtıdır; gerçek sonuç belgeleriyle sınanmadı [?]. Site "sınav sonuçlarından hesapladık, bağımsız hesaplayıcılarla fark 0,1 puandan az" diyor [İ]. İki tablo da TYT'de ve çoğu alanda 1 puan içinde aynı sonucu verir; denenen örnek netlerde en büyük fark sözelde (354,7 → 359,7).

| 2026 | Taban | Türkçe | Sosyal | Mat | Fen | Alan testleri |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| TYT | 150,77 | 2,71 | 3,13 | 3,25 | 2,58 | |
| SAY | 121,77 | 1,23 | 1,42 | 1,47 | 1,17 | Mat 3,02 · Fiz 2,53 · Kim 2,52 · Biy 2,61 |
| EA | 123,59 | 1,20 | 1,38 | 1,43 | 1,14 | Mat 2,94 · Edb 3,28 · Tar-1 2,37 · Coğ-1 2,55 |
| SÖZ | 122,83 | 1,14 | 1,32 | 1,37 | 1,09 | Edb 3,13 · Tar-1 2,26 · Coğ-1 2,43 · Tar-2 3,24 · Coğ-2 2,93 · Fel 4,20 · Din 1,99 |
| DİL | 109,65 | 1,42 | 1,64 | 1,71 | 1,35 | YDT 2,59 |

Geçilirse `netImpact` sıralaması da değişir (sayısalda TYT Sosyal artar, TYT Matematik azalır); ilgili testler güncellenmeli.

## 2. Özellikler

### 2.1 Rakipler

- **YPT**: canlı grup sayacı ve sıralama, en çok övülen kısım. Şikâyetler: açılışta tam ekran reklam, her güncellemede kaybolan özellikler, giriş ve saat dilimi hataları, Google Takvim eksikliği. [İnceleme](https://studyduo.app/blog/ypt-app-review) (rakip bir uygulamanın yazısı) [İ]
- **Kunduz**: fotoğraftan soru çözümü, koç, canlı ders. [Karşılaştırma](https://canlikoc.com/ders-calisma-uygulamalari.php) (rakip yazısı) [İ]
- **Doping Hafıza**: iade alamama, eksik içerik, yetersiz destek [şikâyetleri](https://www.sikayetvar.com/doping-hafiza/doping-hafiza-isimli-uygulama-para-iadesi-yapmiyor) [İ]
- **Pakodemy**: güvenilir kullanıcı yorumu bulunamadı [?]
- **YKS Cepte**: konu, soru, paragraf ve deneme takibi, düello. Aynı karşılaştırmaya göre App Store puanı 3,3 [İ]
- **YKS 360**: bölüm taban sıraları, tercih listesi, puan araçları. Kayıtsız ve ücretsiz. [Site](https://yks360.com.tr/) [İ]
- **Küçük takip uygulamaları**: çoğunda reklam var. [Örnek](https://play.google.com/store/apps/details?id=com.ykstakip) [İ]

Hangi özelliğin her gün kullanıldığına dair bağımsız bir ölçüm bulunamadı. Aşağıdaki sıra bu bulgulara ve koddaki eksiklere dayanan bir değerlendirmedir.

### 2.2 Eklemeye değer, sırayla

| # | Özellik | Günlük değer | Emek | Not |
| --- | --- | --- | --- | --- |
| 1 | **Deneme saati**: 165/180/120 dk geri sayım, ders başına geçen süre, bitince denemeyi kaydet. Ekran kararmasın (Wake Lock) | Yüksek | Az | `EXAM_MINUTES` hazır; sayaçta yalnızca pomodoro ve kronometre var |
| 2 | **Grupta "şu an çalışıyor"** | Yüksek | Orta | İsteğe bağlı olmalı. Sık yoklama Neon'un uyumasını engeller (bölüm 3.4) |
| 3 | **Günlük rutinler**: "her gün 20 paragraf, 20 problem" gibi yinelenen hedefler | Yüksek | Az-orta | Şu an tek toplam soru hedefi var |
| 4 | **Takvime aktar (.ics)** | Orta | Az | YPT'de istenen eksik; hesap ve API gerekmez |
| 5 | **Koç/veli özetinde haftalık karşılaştırma ve yazdırma** | Orta | Az | Bağlantı ve veri hazır |
| 6 | **Bölüm sırası arama**: hedefe yazarken geçen yılın taban sırası dolsun | Düşük (günlük değil), hedef için yüksek | Orta | Şu an elle giriliyor. ÖSYM yerleştirme tablosundan durağan dosya |
| 7 | **Hatırlatma bildirimi** | Orta | Yüksek | Web Push ücretsizdir ama zamanlanmış iş ve iPhone'da ana ekrana kurulum ister; en sona |

### 2.3 Eklenmemeli

- **Yapay zekâ soru çözücü veya koç**: ücretli API ister, yanlış çözüm riski taşır.
- **Soru bankası, video ders**: içerik ve telif işi, takip uygulamasının konusu değil.
- **Sohbet, akış, fotoğraf paylaşımı, herkese açık profil**: denetim yükü ve 15 yaş düzenlemesi riski getirir (bölüm 4).
- **Türkiye geneli sıralama**: süre elle girilebildiği için güvenilmez olur.
- **Uygulama engelleme**: web sayfası telefondaki başka uygulamaları kapatamaz.
- **Jeton, avatar, düello**: günlük işe katkısı az, bakımı çok.

## 3. Barındırma

### 3.1 `vercel.app` Türkiye'de engelli mi?

Kesintili olarak engellendi, şu an genel bir engel kanıtı yok.

| Tarih | Olay | Kaynak |
| --- | --- | --- |
| 6 Aralık 2023 | USOM kararıyla engel (oltalama gerekçesi) | [EngelliWeb](https://x.com/engelliweb/status/1733368377186701677) [İ] |
| 7-9 Aralık 2023 | Vercel yetkilisi "operatör düzeyinde engel" dedi; Türk Telekom, Vodafone, Superonline bildirimleri | [Vercel topluluğu](https://github.com/vercel/community/discussions/5102) [İ] |
| 27-28 Mart 2024 | Yeniden engellendi; Vercel yetkilisi ertesi gün engelin kaldırıldığını yazdı | Aynı tartışma [İ] |
| 22 Ekim 2026 | Bir geliştirici bazı operatörlerde SNI engeli bildirdi | [PR 655](https://github.com/emincanozer05/periodization-planner/pull/655) [İ], kanıtsız |
| 22 Kasım 2026 | Başka bir geliştirici `ERR_CONNECTION_RESET` bildirdi, VPN ile açılıyor | [PR 6](https://github.com/anonm123/-NARJ-EV360-AI/pull/6) [İ], kanıtsız |
| 24 Aralık 2026 | Bu bilgisayardan (VPN kapalı) `vercel.app` ve bir alt adresi açıldı | Kendi denemem [D], tek ağ |

Kendi alan adını bağlamak engeli çoğu bildirimde aşıyor, ama aynı tartışmada bir kullanıcı özel alan adının da açılmadığını yazmış. Yani risk azalır, sıfırlanmaz.

### 3.2 Seçenekler

| | Ücretsiz sınır | Ticari kullanım | Türkiye'de engel kaydı |
| --- | --- | --- | --- |
| **Vercel Hobby** | 1 milyon istek, 4 saat işlemci, 100 GB aktarım ([belge](https://vercel.com/docs/plans/hobby)) [D] | Yasak: yalnızca kişisel veya ticari olmayan ([şartlar](https://vercel.com/legal/terms)) [D] | Yukarıdaki tablo |
| **Netlify Free** | Ayda 300 kredi; her yayın 15, 1 GB aktarım 20 kredi ([fiyat](https://www.netlify.com/pricing/)) [D] | Fiyat sayfasında yazmıyor [?] | `netlify.app` 21 Şubat 2025'te BTK kararıyla engellendi, kaldırıldığına dair kayıt yok ([EngelliWeb](https://ifade.org.tr/engelliweb/netlify-erisime-engellendi/)); bu bilgisayardan açıldı |
| **Cloudflare Workers + OpenNext** | Günde 100.000 istek, istek başına **10 ms** işlemci ([sınırlar](https://developers.cloudflare.com/workers/platform/limits/)) [D] | Bakılmadı [?] | `workers.dev` için kayıt bulunamadı; `pages.dev` 25 Kasım 2025'te engellendi ([EngelliWeb](https://ifade.org.tr/engelliweb/cloudflare-pages-erisime-engellendi-2/)) |

OpenNext Next.js 16'yı destekliyor, `proxy.ts` desteği deneysel, Windows garantili değil ([belge](https://opennext.js.org/cloudflare)) [D]. 10 ms sınırı Clerk denetimi ve 3,5 MB'a varan JSON işlemek için dar görünüyor; denenmedi [?].

**Öneri:** Vercel Hobby + kendi alan adı. Kod değişmez, `vercel.app` engeli riski azalır ve Clerk'in canlı ortamı açılır. Siteye reklam veya ücretli özellik konursa Hobby uygun olmaz. GitHub Pages sürümü hesapsız yedek olarak kalsın.

### 3.3 Alan adı

- `.com.tr` METUnic'te ilk yıl 109 TL, yenileme 299 TL; `.tr` 229 / 309 TL ([2 Kasım 2026 derlemesi](https://www.karekod.org/blog/domain-fiyatlari/)) [İ]. Almadan önce ödeme ekranına bakılmalı.
- `.com.tr` 2022'den beri [belgesiz](https://www.tamindir.com/haber/tr-uzantili-alan-adlari-belgesiz_76002/) alınıyor [İ].
- Kalıcı ücretsiz seçenek: `is-a.dev` alt alanı. Vercel'i destekliyor, ama kök adlar yazılımla ilgili projeler için ([SSS](https://docs.is-a.dev/faq/)) [D]. Clerk kayıtlarıyla çalıştığı doğrulanmadı [?]; öğrenci sitesi için önerilmez.

### 3.4 Clerk ve Neon

**Clerk geliştirme ortamı** ([belge](https://clerk.com/docs/guides/development/managing-environments)) [D]: en çok 100 kullanıcı, e-postalarda ortam öneki, arama motorlarına kapalı, oturum bilgisi adres satırında taşınır. Clerk "canlı kullanım için uygun değil" diyor.

**Clerk canlı ortamı** [D]: sahip olduğun alan adı, DNS kayıtları, Google girişi için kendi OAuth bilgilerin ([belge](https://clerk.com/docs/guides/development/deployment/production)). `vercel.app` konusunda Clerk'in belgeleri çelişiyor: [yayın kılavuzu](https://clerk.com/docs/guides/development/deployment/vercel) olmaz diyor, [taşıma kılavuzu](https://clerk.com/docs/guides/development/migrating/vercel) bazı özellikler eksik kabul edildiğini yazıyor. Kendi alan adı güvenli yol. Ücretsiz plan uygulama başına 50.000 kullanıcı; oturum süresi 7 gün sabit ([fiyat](https://clerk.com/pricing)) [D].

**Neon ücretsiz plan** ([belge](https://neon.com/docs/introduction/plans)) [D]: proje başına 1 GB depo, ayda 100 CU-saat, ayda 5 GB aktarım, 5 dakika boşta kalınca uyku. İşlem veya aktarım sınırı dolunca veritabanı ay sonuna kadar durur; depo dolunca yeni kayıt yazılmaz.

Koda etkisi:

- `src/lib/server/api.ts:10-12` hesap başına 40 MB fotoğrafa izin veriyor. **25 dolu hesap 1 GB'ı bitirir.** Kota 5-10 MB'a inmeli veya fotoğraflar Neon'un 5 GB'lık nesne deposuna taşınmalı.
- Geçmiş, 14 gün × 3,5 MB'a kadar tam kopya tutuyor; bu da depoyu yer.
- `groups.tsx:43` grubu, sekme görünürken dakikada bir yokluyor. Ekranda duran tek sekme bile veritabanını uyanık tutar. 0,25 CU'da 100 saat yaklaşık 400 saat eder, ay ise 720 saat.

## 4. Kişisel veri (hukuki danışmanlık değildir)

### 4.1 Önce yapılacaklar

1. **README artık yanlış.** "Üyelik yok, sunucu yok" ve "hiçbir yere veri göndermez" hesaplı sürüm için geçerli değil. Hesapsız ve hesaplı kullanım ayrı anlatılmalı.
2. **Aydınlatma metni yok.** `src` içinde "aydınlatma", "gizlilik" veya "KVKK" geçmiyor. Kayıttan önce görünen bir `/gizlilik` sayfası gerekir.
3. **Clerk hesabı silinmiyor.** "Hesaptaki verileri sil" (`clerk-root.tsx:50`) sunucudaki kayıtları siliyor, sonra yalnızca çıkış yapıyor. E-posta ve ad Clerk'te kalır. Hesabın kendisi de silinmeli.

### 4.2 Denetim listesi

- **Aydınlatma**: veri sorumlusunun kimliği, amaç, kime ve neden aktarıldığı, toplama yöntemi ve hukuki sebep, haklar. Belirsiz ifade kullanılmaz. [Tebliğ, m. 4-5](https://www.resmigazete.gov.tr/eskiler/2018/03/20180310-5.htm) [D]
- **Rıza ile aydınlatma ayrı**: "Okudum, kabul ediyorum" tek kutusu kullanılmaz. [İlke kararı 2026/347](https://www.kvkk.gov.tr/Icerik/8710/veri-sorumlulari-tarafindan-acik-riza-ve-aydinlatma-metinlerinin-ayri-ayri-duzenlenmesi-gerektigi-hakkinda-kisisel-verileri-koruma-kurulunun-18-02-2026-tarihli-ve-2026-347-sayili-ilke-kararina-iliskin-kamuoyu-duyurusu) (özetinden) [İ]
- **Hukuki sebep**: eşitleme için rıza yerine sözleşmenin ifası (m. 5/2-c) düşünülebilir. [Kanun](https://www.mevzuat.gov.tr/MevzuatMetin/1.5.6698.pdf) [D], uygulaması yorumdur
- **Silme ve başvuru**: sebep kalkınca veya istenince silinir (m. 7); başvuru en geç 30 günde ücretsiz sonuçlanır (m. 13). Bir iletişim adresi yayımlanmalı [D]
- **İhlal**: öğrenildikten sonra en geç 72 saatte Kurula bildirilir. [Karar 2019/10](https://www.kvkk.gov.tr/Icerik/5362/Veri-Ihlali-Bildirimi) [D]
- **VERBİS**: 50'den az çalışan, 100 milyon TL'den az bilanço ve ana işi özel nitelikli veri olmayanlar muaf. [Kurul duyurusu](https://kvkk.gov.tr/Icerik/8388/KAMUOYU-DUYURUSU) [D]. Küçük bir site muafiyete uyuyor görünür
- **Veri azaltma**: gerçek ad yerine takma ad önerilsin, paylaşım bağlantısına süre konsun, fotoğrafta kişi veya kimlik bulunmaması hatırlatılsın

### 4.3 Yurt dışına aktarım: açık kalan risk

Clerk, Neon ve Vercel yurt dışı şirketleri. m. 9'a göre [D]:

- Yeterlilik kararı olan ülkeye aktarılabilir. Yayımlanmış bir karar bulunamadı [?].
- Yoksa Kurulun standart sözleşmesi gerekir ve imzadan sonra **5 iş günü** içinde Kuruma bildirilir. Üç şirketin de yayımladığı ek sözleşmeler AB metnine dayanıyor; KVKK metnini imzaladıklarına dair kanıt bulunamadı [?].
- Açık rıza yalnızca **arızi** aktarımda geçerli. Sürekli eşitleme arızi sayılmaz, yani "rıza kutusu koyarız" çözüm değildir.

Pratikte: hesap isteğe bağlı kalmalı, hesapsız kullanım eksiksiz çalışmalı, metinde yurt dışı sağlayıcılar açıkça yazılmalı. Site büyürse veya gelir elde ederse bir uzmana danışılmalı.

### 4.4 18 yaş altı ve 15 yaş kuralı

- 6698 sayılı Kanun ayrı bir rıza yaşı belirlemiyor; veli onayının ne zaman gerektiği konusunda [kaynaklar](https://www.kvkkdanisman.com/blog/cocuk-kisisel-verisi-veli-rizasi-yas-siniri-ayirt-etme-gucu-velayet-kvkk) farklı yorum yapıyor [İ].
- **Yeni:** sosyal ağ sağlayıcılar 1 Kasım 2026'dan beri 15 yaş altına hizmet veremiyor ve e-Devlet üzerinden yaş doğrulaması yapmak zorunda (Resmî Gazete 10 Ekim 2026, sayı 33396; [metin ve açıklama](https://mbkaya.com/sosyal-medya-cocuk-yas-dogrulama-yonetmeligi-sgb/)) [İ]. Tanım "sosyal etkileşim amacıyla" içerik paylaşımını esas alıyor ve aktarılan metinde küçük siteler için bir istisna yok.
- Kodla girilen, yalnızca ad, süre ve soru sayısı gösteren grup bu tanıma uzak görünüyor, ama kesin değil [?]. Sohbet, akış veya fotoğraf paylaşımı eklemek uygulamayı tanıma yaklaştırır. Kayıtta "15 yaşından büyüğüm" beyanı ucuz bir önlemdir; yaş doğrulaması yerine geçmez.
