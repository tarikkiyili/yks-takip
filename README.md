<div align="center">

<img src="public/icon.svg" width="84" alt="">

# YKS Takip

**TYT ve AYT'ye hazırlanırken her gün açacağın çalışma defteri.**<br>
Konu, program, tekrar, deneme, yanlış ve sıralama tek yerde. Ücretsiz, reklamsız, hesap açmak isteğe bağlı.

### [Uygulamayı aç →](https://tarikkiyili.github.io/yks-takip/)

[![Test ve yayın](https://github.com/tarikkiyili/yks-takip/actions/workflows/yayinla.yml/badge.svg)](https://github.com/tarikkiyili/yks-takip/actions/workflows/yayinla.yml)
[![MIT](https://img.shields.io/badge/lisans-MIT-0b63d8)](LICENSE)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/gorseller/bugun-masaustu-koyu.png">
  <img src="docs/gorseller/bugun-masaustu.png" alt="Bugün sayfası: günlük hedef halkaları, sınava kalan gün, bugünün programı ve sıradaki adımlar">
</picture>

<p align="center">
  <img src="docs/gorseller/siralama-telefon.png" width="19%" alt="Telefonda sıralama hesaplama">
  <img src="docs/gorseller/calisma-gunlugu-telefon-koyu.png" width="19%" alt="Telefonda pomodoro sayacı, koyu tema">
  <img src="docs/gorseller/denemeler-telefon.png" width="19%" alt="Telefonda deneme sonuçları ve net grafiği">
  <img src="docs/gorseller/tekrar-telefon-koyu.png" width="19%" alt="Telefonda tekrar sırası, koyu tema">
  <img src="docs/gorseller/takvim-telefon.png" width="19%" alt="Telefonda takvim">
</p>

## Neler var?

| Sayfa | Ne işe yarar? |
| --- | --- |
| **Bugün** | Süre, soru ve program halkaları; sınava kalan gün; çalışma serisi; o an en çok işe yarayacak adım |
| **Program** | Kalan konularını süresine ve zorluğuna göre günlere dağıtır. Hafta içi ve hafta sonu süresi, günlük paragraf ve problem, pazar denemesi seçilir. Konuların sınava yetişip yetişmediğini söyler, gecikenleri tek dokunuşla yayar |
| **Takvim** | Program, deneme, gün/hafta/ay planları ve YKS takvimi bir arada |
| **Dersler** | 23 derste 325 konu; hâkimiyet yıldızı, kalan ve biten süzgeci, arama |
| **Tekrar** | Biten konuları 1, 3, 7, 14, 30 ve 60 gün sonra yeniden sorar; unutulan başa döner |
| **Sayaç** | Pomodoro ve kronometre. Sayfayı kapatsan da saymayı sürdürür, bitince günlüğe yazar |
| **Sorular** | Ders ders doğru, yanlış, boş; günlük hedef ve başarı yüzdesi |
| **Yanlışlar** | Yapamadığın sorunun fotoğrafını çek, nedenini seç, çözene kadar karşına gelsin |
| **Kaynaklar** | Soru bankası, kitap ve video serilerinde nerede kaldığın; sınava yetişmek için haftada kaç test gerektiği |
| **Denemeler** | Genel ve branş denemesi, ders ders giriş, net grafiği, eksik konular |
| **Sıralama** | Netten puana, puandan sıraya. "Bir net daha yapsam kaç kişi geçerim?" ve "bu sıra için kaç puan gerekir?" sorularının cevabı |
| **Hedefler** | Bölüm, sıra, ders ders net hedefi; şimdiki halinle arandaki fark |
| **Grup** | Arkadaşlarınla kodla kurduğun grupta haftalık süre ve soru sıralaması (hesap ister) |
| **Analiz** | Çalışma ritmi, net gelişimi, öncelikli dersler, yanlışlarının nedeni |

Sayısal, eşit ağırlık, sözel, dil ve yalnızca TYT için ayrı ayrı düzenlenir.

<table>
  <tr>
    <td width="50%"><img src="docs/gorseller/siralama-masaustu.png" alt="Sıralama hesaplama sayfası"></td>
    <td width="50%"><img src="docs/gorseller/analiz-masaustu.png" alt="Analiz sayfası"></td>
  </tr>
  <tr>
    <td><img src="docs/gorseller/program-masaustu.png" alt="Program sayfası"></td>
    <td align="center"><img src="docs/gorseller/dersler-tablet.png" width="58%" alt="Tablette dersler sayfası"></td>
  </tr>
</table>

## Verin nerede durur?

- **Hesapsız:** kayıtların yalnızca tarayıcının `localStorage` ve `IndexedDB` alanında durur, hiçbir yere gönderilmez.
- **Hesaplı** (yukarıdaki GitHub Pages adresinde henüz yok, sunuculu yayında açılır): aynı kayıtlar hesabına da yazılır; telefon, tablet ve bilgisayar kendiliğinden eşitlenir. İki cihazda ayrı ayrı yapılan değişiklikler üç yönlü birleştirilir, biri ötekini ezmez. Son 14 günün herhangi birine dönülebilir.
- **İnternetsiz:** ilk açılıştan sonra her iki durumda da çalışır. Yazdıkların cihazda bekler, bağlantı gelince hesabına gider.
- **Koç veya aile için** salt okunur özet bağlantısı açılabilir; notlar ve fotoğraflar görünmez.
- **Ayarlar → Yedekle** fotoğraflar dahil tek dosya verir. Hesap ve içindeki her şey aynı sayfadan silinir.

## Sıralama nasıl hesaplanıyor?

1. Netler, 2026'ya ait yaklaşık katsayılarla sınav puanına çevrilir.
2. Diploma notu girilmişse `not × 5 × 0,12` eklenir. Geçen yıl bir programa yerleşenlerde bu katkı yarıya iner.
3. Puan, [ÖSYM'nin 2026-YKS puan dağılımındaki](https://cdn.osym.gov.tr/pdfdokuman/2026/YKS/SB/sayisal_ykdd21072026.pdf) iki satırın arasına yerleştirilir. Aday sayısı puanla üstel değiştiği için ara değer sıranın logaritması üzerinden alınır.

> [!NOTE]
> ÖSYM net katsayılarını yayımlamaz; katsayılar [üçüncü taraf bir tablodan](https://liderrehberin.com/puan-hesaplama) alınmıştır. Sonuç bir tahmindir, tercih yaparken tek dayanağın olmasın.

Bütün kaynaklar, tablolar ve sınırlar: [docs/ARASTIRMA.md](docs/ARASTIRMA.md)

## Tasarım

Arayüz, Apple'ın WWDC tasarım konuşmalarındaki ilkelerle kuruldu:

- **Anında tepki.** Basınca karşılık verir, bırakınca değil.
- **Fizik gibi hareket.** Paneller parmağı bire bir izler, fırlatma hızını devralır ve hareketin ortasında yakalanabilir. Yay fonksiyonu [42 satır](src/lib/spring.ts), animasyon kütüphanesi yok.
- **Onay yerine geri al.** Silinen her kayıt "Geri al" ile döner. Yalnızca dönüşü olmayan işlemler onay ister.
- **Her göz için.** Seçtiğin vurgu rengi ne olursa olsun yazı karşıtlığı WCAG AA'nın altına inmez. Yazı boyutu, koyu tema, azaltılmış hareket ve azaltılmış saydamlık desteklenir.

## Geliştirme

Node.js 22 veya üstü gerekir. Hesap özellikleri olmadan denemek için ortam değişkeni gerekmez.

```bash
git clone https://github.com/tarikkiyili/yks-takip.git
cd yks-takip
npm install
npm run dev
```

Giriş ve eşitleme için `.env.local` dosyasına [Clerk](https://clerk.com) ve Postgres ([Neon](https://neon.com) gibi) bilgilerini yaz, sonra tabloları kur:

```bash
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
DATABASE_URL=
```

| Komut | Ne yapar? |
| --- | --- |
| `npm run db:kur` | Hesap tablolarını kurar; yinelemek güvenlidir |
| `npm run build`, `npm start` | Hesaplı, sunuculu sürümü derler ve çalıştırır |
| `npm run build:statik`, `npm run start:statik` | Hesapsız statik sürümü `out/` klasörüne üretir ve sunar |
| `npm test` | Kural, bileşen, sunucu ve eşitleme testleri (Vitest, bellek içi Postgres) |
| `npm run test:e2e` | Telefon, tablet ve bilgisayar boyutunda uçtan uca testler (Playwright, axe). Önce `npm run build:statik` |
| `npm run typecheck`, `npm run lint` | Tip ve kod denetimi |

```
src/
  app/                 rotalar; *.server.ts(x) dosyaları yalnızca sunuculu sürüme girer
  components/pages/    her sayfanın görünümü
  components/account/  giriş, eşitleme durumu, grup, paylaşım
  components/shared/   sayfalar arası ortak parçalar
  components/ui/       düğme, alan, panel, grafik, halka
  lib/actions.ts       veriyi değiştiren bütün kurallar, saf fonksiyonlar
  lib/schedule.ts      program dağıtma
  lib/review.ts        aralıklı tekrar
  lib/store/           cihazda saklama, doğrulama, yedek
  lib/sync/            hesapla eşitleme ve üç yönlü birleştirme
  lib/server/          /api kuralları ve veritabanı
  lib/yks/             müfredat, puan ve sıralama tabloları
tests/                 birim, bileşen ve uçtan uca testler
```

Next.js 16, React 19, TypeScript, Tailwind CSS 4, Base UI, Clerk, Postgres. Grafik ve durum yönetimi için ek kütüphane yok. Sayfalar her iki sürümde de önceden hazırlanmış HTML'dir; sunucu yalnızca `/api` için çalışır.

### Kendi kopyanı yayınla

- **Hesaplı:** Next.js çalıştıran bir yere (Vercel gibi) bağla, yukarıdaki değişkenleri ekle.
- **Hesapsız, GitHub Pages:** depoyu çatalla, **Settings → Pages → Source** alanında **GitHub Actions** seç. Depo adını değiştirdiysen `.github/workflows/yayinla.yml` içindeki `NEXT_PUBLIC_BASE_PATH` değerini de değiştir. Testler geçerse `master` dalına her gönderim yayınlanır.

## Katkı

Müfredatta eksik bir konu, yanlış bir sayı veya hata görürsen [konu aç](https://github.com/tarikkiyili/yks-takip/issues). Puan ve sıralama düzeltmelerinde lütfen kaynağı da ekle.

[MIT lisansı](LICENSE) ile yayımlanır. ÖSYM ile bir bağı yoktur.
