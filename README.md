# ⚔️ RONIN — Küllerin Yolu

> *“Şafaktan önce beni bul.”*
>
> Kiri Vadisi'nin küllerinden dönen rōnin Ren'in, kız kardeşi Hana'yı bulmak için çıktığı yolculuk… Seçimlerinle şekillenen, üç farklı sona ulaşan interaktif bir samuray hikâyesi.

## 🔗 Canlı Demo

**[RONIN: Küllerin Yolu'nu oyna →](https://ronin-kullerin-yolu-7f8x.arcada.app/)**

> **Dağıtım notu:** AWS üzerinde yayınlama sırasında karşılaşılan teknik sorunlar nedeniyle uygulama şu anda AWS canlı ortamında değil; demo bağlantısı üzerinden erişilebilir. Repoda Vercel dağıtımı için temel yapılandırma (`vercel.json`) bulunuyor.

## 🎥 Site Tanıtım Videosu

[▶️ RONIN: Küllerin Yolu tanıtım videosunu Google Drive'da aç](https://drive.google.com/file/d/1mRSKsjIVj_cxyW1CcQ3vYYwlnETtijRb/view?usp=sharing)

## 📖 Proje Hakkında

**Küllerin Yolu**, Kaze Studios tarafından geliştirilen, hikâye anlatımını mini oyunlarla birleştiren interaktif bir web deneyimidir. Oyuncular Ren'in yolculuğunu Türkçe veya İngilizce takip eder, hikâyedeki seçimleriyle farklı sonlara ulaşır; ayrıca 3B koşu oyununu oynayıp muhafızlarla savaşabilir.

## 💡 İlham Kaynağı

Proje; **rōnin** ve samuray anlatılarından, Japon origami geleneğindeki umut simgesi **kızıl turnadan**, **sumi-e** mürekkep resimlerinden ve feodal Japonya'nın sinematik atmosferinden esinleniyor. Küller, yolculuk ve şafak imgeleri hikâyenin görsel dünyasını ve temasını şekillendiriyor.

## ✨ Öne Çıkan Özellikler

- **Seçimlere dayalı hikâye:** Dallanıp budaklanan anlatı ve üç farklı son.
- **Türkçe / İngilizce deneyim:** Arayüz ve hikâyede iki dil; sesli anlatım ve atmosferik müzik.
- **Karakterler:** Ren, Kaede ve Masaru ile oynama seçenekleri.
- **3B sonsuz koşu:** Kiri'de engelleri aş, kızıl turnaları topla ve en iyi skorunu geliştir.
- **Muhafız savaşları:** Guren, Yukari ve Raikō ile boss karşılaşmaları.
- **Kiri Atlası ve galeri:** Altı bölgeyi keşfet; karakter, manzara ve mühür çizimlerine göz at.
- **İlerleme ve skor kayıtları:** Supabase destekli API uçlarıyla hikâye, koşu ve savaş kayıtları.

## 🖼️ Görsel Galeri

| | | |
|---|---|---|
| ![Sürgündeki Rōnin](public/art/ronin.webp) | ![Kızıl Turna](public/art/miko.webp) | ![Son Muhafız](public/art/shogun.webp) |
| *Sürgündeki Rōnin* | *Kızıl Turna* | *Son Muhafız* |
| ![Kiri Geçidi](public/art/embers.webp) | ![Fener Nehri](public/art/lanterns.webp) | ![Kiri'de Şafak](public/art/dawn.webp) |
| *Kiri Geçidi* | *Fener Nehri* | *Kiri'de Şafak* |

## 🛠️ Teknolojiler

- React 19, TypeScript, Vite 7
- Tailwind CSS 4, Framer Motion
- Supabase (kayıt ve API altyapısı)
- Vercel uyumlu dağıtım yapılandırması

## 🚀 Yerel Çalıştırma

Node.js **20.19+** veya **22.12+** gerekir.

```bash
npm install
npm run dev
```

Üretim derlemesi:

```bash
npm run build
```

Supabase kullanacaksanız dağıtım ortamına uygun değişkenleri ekleyin: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `FULLSTACK_PROJECT_REF` ve `FULLSTACK_RESTORE_API_URL`. **`SUPABASE_SERVICE_ROLE_KEY` gizli tutulmalı; istemci tarafına veya Git'e eklenmemelidir.**

## ☁️ Dağıtım

Projeyi Vercel'e bağlayıp gerekli ortam değişkenlerini Vercel proje ayarlarında tanımlayın. Vercel ayarları repodaki `vercel.json` dosyasında bulunur.

## 👥 Ekip

**Hayabusa Team · Kaze Studios**

---

*Eğitim amaçlı proje.*
