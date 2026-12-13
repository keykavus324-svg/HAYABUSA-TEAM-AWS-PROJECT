# ⚔️ RONIN — Küllerin Yolu

> *"Şafaktan önce beni bul."*
>
> Yedi yıl önce yanan Kiri Vadisi'nden kaçan efendisiz samuray **Ren**, kız kardeşi **Hana**'nın katladığı kızıl bir turnanın peşinde evine dönüyor. **Küllerin Yolu**, hikâyeyi okuduğunuz, karakterleri tanıdığınız, 3B sonsuz koşu oyununu oynadığınız ve boss savaşlarına girdiğiniz interaktif bir dijital hikâye deneyimidir.

---

## 🔗 Canlı Demo

**👉 Uygulamayı hemen deneyin: [https://ronin-kullerin-yolu-7f8x.arcada.app/](https://ronin-kullerin-yolu-7f8x.arcada.app/)**

> **Not:** Projenin AWS Amplify üzerinde yayınlanması planlanıyordu; ancak teknik sebeplerden dolayı (canlı ortamda yaşanan bazı teknik sorunlar vb.) dağıtım AWS'ye yapılamadı. Bu nedenle uygulama, üçüncü parti bir önizleme barındırıcısı üzerinde yayındadır. AWS Amplify dağıtım yapılandırması (`amplify.yml`) repo içinde hazır beklemektedir.

---

## 📖 Proje Hakkında

**Küllerin Yolu**, Kaze Studios tarafından geliştirilen, React + TypeScript ile yazılmış tek sayfalık (SPA) interaktif bir hikâye ve mini-oyun deneyimidir. Kullanıcı; sinematik bir girişle başlayan hikâyeyi sesli anlatımla okur, üç oynanabilir karakteri tanır, **"Şafaktan Önce"** adlı 3B sonsuz koşu oyununda kızıl turnaları toplar, üç boss'a karşı savaşır ve Kiri Vadisi'nin altı bölgesini keşfeder.

Proje; Supabase tabanlı bir arka uçla (skorlar, düello kayıtları, yolculuk verileri) ve AWS Amplify / GitHub Pages dağıtım altyapısıyla çalışır.

---

## 💡 İlham Kaynağı

Proje, Japon samuray kültüründen ve feodal Japonya mitolojisinden ilham almıştır:

- **Rōnin kavramı** — Efendisiz, onuruna bağlı savaşçı arketipi; hikâyenin merkezindeki yalnız yolculuk teması buradan gelir.
- **Kâğıt turna (origami)** — Japon kültüründe umut, uzun ömür ve dileklerin simgesi olan turna; hikâyede Hana'nın Ren'e bıraktığı mesajın taşıyıcısıdır.
- **Sumi-e (mürekkep resmi)** — Sitenin mürekkep çizim estetiği ve siyah-kızıl renk paleti, geleneksel Japon mürekkep resim sanatından esinlenmiştir.
- **Feodal Japonya atmosferi** — Kiri Vadisi, tapınaklar, fener nehirleri ve şafak temaları; anime ve sinematik oyun anlatılarından beslenmiştir.
- **"Küllerden doğuş" motifi** — Yanan bir vadi, geride bırakılan bir geçmiş ve şafakla gelen ikinci bir şans.

---

## ✨ Proje Özellikleri

| Özellik | Açıklama |
|---|---|
| 🎬 **Sinematik Giriş & Fragman** | Müzik ve ses efektleriyle açılan hero bölümü, izlenebilir fragman ve afiş oluşturma aracı |
| 📖 **Sesli Hikâye Okuyucu** | TR/EN sesli anlatım destekli, bölümlere ayrılmış interaktif hikâye |
| 🗡️ **Karakterler** | Ren, Kaede ve Masaru — portre, önden/arkadan görünüm ve mühür (seal) detaylarıyla |
| 🏃 **3B Sonsuz Koşu — "Şafaktan Önce"** | Karakter seçimi, çift sıçrayış, köprü geçişleri ve 7 kızıl turna toplama mekaniği |
| 👹 **Boss Savaşları** | 3 boss (Guren — Kül İfriti, Yukari, Raiko) ile 3B muhafız savaşları ve yetenek sistemi |
| 🗺️ **Kiri Atlası** | 6 keşfedilebilir bölge: Kiri Geçidi, Fener Nehri, Kara Kale, Ayna Gölü, Çan Tapınağı, Kiri'de Şafak |
| 🖼️ **Galeri** | Manzara, afiş ve mühür kategorilerinde filtrelenebilir görsel arşivi |
| 💾 **Supabase Entegrasyonu** | Koşu skorları, düello ve yolculuk kayıtları için arka uç API'leri (`api/` klasörü) |
| 📱 **Duyarlı Tasarım** | Mobil ve masaüstü için optimize edilmiş arayüz |

---

## 🖼️ Görsel İçerik

| | | |
|---|---|---|
| ![Sürgündeki Rōnin](https://raw.githubusercontent.com/keykavus324-svg/HAYABUSA-TEAM-AWS-PROJECT/main/public/art/ronin.webp) | ![Kızıl Turna](https://raw.githubusercontent.com/keykavus324-svg/HAYABUSA-TEAM-AWS-PROJECT/main/public/art/miko.webp) | ![Son Muhafız](https://raw.githubusercontent.com/keykavus324-svg/HAYABUSA-TEAM-AWS-PROJECT/main/public/art/shogun.webp) |
| *Sürgündeki Rōnin* | *Kızıl Turna* | *Son Muhafız* |
| ![Kiri Geçidi](https://raw.githubusercontent.com/keykavus324-svg/HAYABUSA-TEAM-AWS-PROJECT/main/public/art/embers.webp) | ![Fener Nehri](https://raw.githubusercontent.com/keykavus324-svg/HAYABUSA-TEAM-AWS-PROJECT/main/public/art/lanterns.webp) | ![Kara Kale](https://raw.githubusercontent.com/keykavus324-svg/HAYABUSA-TEAM-AWS-PROJECT/main/public/art/fortress.webp) |
| *Kiri Geçidi* | *Fener Nehri* | *Kara Kale* |
| ![Ayna Gölü](https://raw.githubusercontent.com/keykavus324-svg/HAYABUSA-TEAM-AWS-PROJECT/main/public/art/mirror.webp) | ![Çan Tapınağı](https://raw.githubusercontent.com/keykavus324-svg/HAYABUSA-TEAM-AWS-PROJECT/main/public/art/sanctuary.webp) | ![Kiri'de Şafak](https://raw.githubusercontent.com/keykavus324-svg/HAYABUSA-TEAM-AWS-PROJECT/main/public/art/dawn.webp) |
| *Ayna Gölü* | *Çan Tapınağı* | *Kiri'de Şafak* |

---

## 🛠️ Teknolojiler

- **React 19 + TypeScript + Vite 7** — Arayüz ve build altyapısı
- **Tailwind CSS 4** — Stil
- **Framer Motion** — Animasyonlar
- **React Router 7** — Sayfa yönlendirme
- **Supabase** — Veritabanı ve arka uç API'leri
- **Lucide React** — İkonlar
- **AWS Amplify Hosting** — Planlanan dağıtım platformu (`amplify.yml` hazır)

---

## 🚀 Kurulum ve Çalıştırma

```bash
# Bağımlılıkları kurun
npm install

# Geliştirme sunucusunu başlatın
npm run dev

# Üretim build'i alın
npm run build
```

Ortam değişkenleri için `.env.example` dosyasına bakın (Supabase URL ve anahtarları).

---

## ☁️ Dağıtım — AWS Amplify

Proje, Vite SPA'sıdır; `npm run build` çıktısı `dist/` dizinine üretilir ve `amplify.yml` Amplify tarafından otomatik okunur.

1. AWS Console → **Amplify Hosting** → **Host a web app** → GitHub reposunu (`HAYABUSA-TEAM-AWS-PROJECT`) ve `main` branch'ini seçin.
2. Ortam değişkenlerini **ilk build'den önce** *Settings → Environment variables* bölümüne ekleyin.
3. Dağıtım tamamlandığında `https://main.<app-id>.amplifyapp.com` adresi canlı olur.

> Not: Vite 7, Node 20.19+ veya 22.12+ gerektirir. Amplify'ın seçtiği Node sürümü eskiyse *Environment → Runtime* ayarından 22.x seçin.

---

## 👥 Ekip

**Hayabusa Team** — Kaze Studios

---

## 📄 Lisans

Bu proje eğitim amaçlı geliştirilmiştir.
