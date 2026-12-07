# Tarjetas de versículos

Crea tarjetas minimalistas de versículos bíblicos y descárgalas como PNG o cópialas directo a WhatsApp.

Sitio estático hecho con [Astro](https://astro.build):

- `src/pages/index.astro`: landing
- `src/pages/crear.astro`: editor (`/crear`)
- `src/layouts/Base.astro`: `<head>` común (SEO, Open Graph, favicon)
- `src/scripts/`: lógica del editor (canvas, API bíblica) y animaciones de la landing
- `src/styles/`: estilos
- `public/`: favicon, imagen OG, manifest, robots.txt y sitemap.xml

## Desarrollo

Requiere Node 22.23.4 o superior (ver `.nvmrc`).

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # genera dist/
npm run preview
```

## Despliegue con Docker / Dokploy

El `Dockerfile` compila el sitio y lo sirve con nginx en el puerto **80**
(caché larga para `/_astro/`, gzip y cabeceras de seguridad en `nginx/nginx.conf`).

```bash
docker build -t tarjetas-versiculos .
docker run -p 8080:80 tarjetas-versiculos
```

En Dokploy: crea una aplicación desde este repositorio con build type **Dockerfile**,
añade el dominio `tarjetasdeversiculos.com` con puerto **80** y activa HTTPS (Let's Encrypt).

## Fuentes

- Texto bíblico: [Free Use Bible API](https://bible.helloao.org) y [bolls.life](https://bolls.life) (RVR1960, NTV, LBLA)
- Fotos: [Unsplash](https://unsplash.com)
- Tipografías: [Google Fonts](https://fonts.google.com)
