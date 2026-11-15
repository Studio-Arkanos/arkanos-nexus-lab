# DEPLOYMENT_CSP — Guide de déploiement et en-têtes HTTP de sécurité (NEXUS LAB)

Ce document fournit les configurations de référence pour servir le build statique de production (`pnpm build` → `apps/web/dist/`) avec des en-têtes de sécurité adaptés au fonctionnement de NEXUS LAB 0.5.0 (PWA, Web Worker RDKit WASM, rendu SVG, stockage local, recherche PubChem optionnelle et synchronisation ONE ID facultative).

## 1. Prérequis techniques dictés par l'application

| Fonctionnalité | Exigence sur la CSP | Justification |
|---|---|---|
| Bundle applicatif + VitePWA | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'` | Scripts auto-hébergés ; styles inline minimes dans `index.html` (splash) et JSX |
| **Web Worker + RDKit.js (WASM)** | `worker-src 'self'; script-src 'self' 'wasm-unsafe-eval'` | `'wasm-unsafe-eval'` permet la compilation WebAssembly sans ouvrir `eval()` JavaScript |
| Prévisualisation SVG RDKit & exports PNG | `img-src 'self' data: blob:` | `<img src="data:image/svg+xml;charset=utf-8,...">` et conversion canvas → PNG |
| Polices locales (`@fontsource`) | `font-src 'self'` | Aucune requête vers Google Fonts ou un CDN tiers |
| Données embarquées + Service Worker | `connect-src 'self'` | Fetch du manifeste, JSON embarqués et `.wasm` locaux |
| Recherche PubChem en ligne (optionnelle) | Ajouter `https://pubchem.ncbi.nlm.nih.gov` à `connect-src` | Uniquement sollicité lorsque l'utilisateur lance une recherche manuelle dans Molecule Studio |
| Sync Arkanos ONE ID (optionnelle) | Ajouter l'origine `VITE_SUPABASE_URL` à `connect-src` | Uniquement si configurée au build et activée dans Paramètres |
| **Visualiseur 3D (`3dmol@2.5.5`)** | Voir section 3 ci-dessous | `3dmol` contient un appel `eval` sur un chemin interne inutilisé ; sans `'unsafe-eval'`, le navigateur autorise l'exécution tant que ce chemin n'est pas appelé |

> **Règle importante sur `3dmol` et `eval()`** : Dans nos tests de bundle, le bloc `eval("(" + callback + ")")` de `3Dmol.js` n'est pas déclenché par les appels de `engine3dmol.ts` (chargement SDF, styles, mesures, caméra, PNG). **Ne pas activer `'unsafe-eval'` en production** : conserver `'wasm-unsafe-eval'` uniquement. Si une évolution de `3Dmol.js` ou d'un outil tiers déclenchait ce chemin en navigateur strict, le repli 2D reste actif et `3dmol` devra être patché ou remplacé avant tout ajout de `'unsafe-eval'`.

## 2. Politique CSP recommandée

### Mode strict hors ligne / sans intégration externe

```http
Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; worker-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; upgrade-insecure-requests
```

### Mode standard recommandé (avec recherche PubChem en ligne optionnelle et ONE ID)

Remplacer `<SUPABASE_PROJECT_ORIGIN>` par l'origine configurée dans `VITE_SUPABASE_URL` (ex. `https://xyz.supabase.co`), ou l'omettre si ONE ID est désactivé :

```http
Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; worker-src 'self'; connect-src 'self' https://pubchem.ncbi.nlm.nih.gov <SUPABASE_PROJECT_ORIGIN>; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; upgrade-insecure-requests
```

## 3. En-têtes HTTP complémentaires

```http
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
Cross-Origin-Opener-Policy: same-origin
```

Note : le type MIME `application/wasm` **doit** être servi pour `*.wasm` afin que `WebAssembly.instantiateStreaming` fonctionne de manière optimale dans les navigateurs.

## 4. Exemples de configuration hébergeur

### Nginx

```nginx
server {
    listen 443 ssl http2;
    server_name nexus-lab.example;
    root /var/www/nexus-lab/dist;
    index index.html;

    include mime.types;
    types {
        application/wasm wasm;
    }

    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; worker-src 'self'; connect-src 'self' https://pubchem.ncbi.nlm.nih.gov; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; upgrade-insecure-requests" always;

    # Ne pas mettre sw.js / index.html en cache navigateur agressif (mises à jour PWA prompt)
    location = /sw.js {
        add_header Cache-Control "no-cache, no-store, must-revalidate";
    }
    location = /index.html {
        add_header Cache-Control "no-cache";
    }
    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    # Repli SPA (React Router)
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

### Hébergeur statique (`_headers` type Cloudflare Pages / Netlify)

```text
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; worker-src 'self'; connect-src 'self' https://pubchem.ncbi.nlm.nih.gov; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; upgrade-insecure-requests

/sw.js
  Cache-Control: no-cache, no-store, must-revalidate

/assets/*
  Cache-Control: public, max-age=31536000, immutable
```
