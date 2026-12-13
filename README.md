# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

## Dağıtım — AWS Amplify Hosting

Bu proje Vite SPA'sıdır: `npm run build` çalıştırıldığında çıktı `dist/` dizininde üretilir. Amplify kurulumu `amplify.yml` dosyasını otomatik okur.

1. AWS Console → **Amplify Hosting** → **Host a web app** → GitHub hesabını seçin (`keykavus324-svg/HAYABUSA-TEAM-AWS-PROJECT`), branch olarak `main`.
2. Build ayarları `amplify.yml`'den gelir; gerekirse build command `npm run build` olduğundan emin olun.
3. Ortam değişkenlerini (`.env.example` dosyasına bakın) **ilk build'den önce** *Settings → Environment variables* ekleyin.
4. Dağıtım tamamlandığında `https://main.<app-id>.amplifyapp.com` adresi canlı olur.

Not: Vite 7, Node 20.19+ veya 22.12+ gerektirir. Amplify'un seçtiği Node sürümü eskiyse build `engine` hatası verir; o zaman *Environment → Runtime* ayarından 22.x seçin.

## Ortam değişkenleri

| Değişken | Build'de gerekli mi? | Açıklama |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Hayır | Supabase proje URL'si |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Hayır | Supabase anon anahtarı |
| `SUPABASE_SERVICE_ROLE_KEY` | Hayır | **Gizli** — yalnızca `api/` tarafında kullanılır |
| `FULLSTACK_PROJECT_REF` | Hayır | `api/db-wake.js` için proje referansı |
| `FULLSTACK_RESTORE_API_URL` | Hayır | `api/db-wake.js` için restore API adresi |


## Canlı demo

Proje şu adreste yayında ve çalışıyor:

**https://ronin-kullerin-yolu-7f8x.arcada.app/**

Not: Bu adres üçüncü parti bir önizleme barındırıcısıdır; resmi dağıtım için yukarıdaki AWS Amplify veya GitHub Pages adımlarını kullanın.
