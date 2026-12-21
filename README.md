# Truckside Dispatch

Bilingual English/Spanish landing page for truck dispatch services with a seven-day free trial, lead application form, and six rotating example routes with a radar animation. No Google Maps link or runtime mapping API is required.

## Project structure

- `worker/index.js` — bilingual content, markup, styles, animation, and server endpoints.
- `assets/` — original Truckside logo and six route maps.
- `scripts/` — asset embedding, build, validation, and local development server.
- `.openai/hosting.json` — original Sites deployment configuration.
- `dist/` — generated deployment output (not committed).

## Getting started

Requires Node.js 20 or later and Bash. No third-party npm dependencies.

```sh
npm run dev
```

Open http://localhost:4173. Switch to Spanish with `/?lang=es`.

```sh
npm run build
npm run validate
```

Build generates a self-contained Cloudflare Worker ES module at `dist/server/index.js`. The bundler embeds images without changing the site behavior.

## Production configuration

The Worker requires an R2 bucket binding named `BUCKET` for persistent form submissions through `POST /api/apply`. Set the optional `LEAD_ADMIN_TOKEN` as a secret to enable authenticated `GET /admin/leads`. Never commit production secrets or lead records. The local development server uses a mock bucket; it does not persist form submissions.

To deploy outside ChatGPT Sites, configure a compatible Cloudflare Workers runtime and its R2 binding. Ordinary static web hosting alone cannot receive or store form submissions. Route mileages and times are illustrative, not live freight availability or truck-specific navigation.

## Original published version

https://truckside-dispatch.diego681936.chatgpt.site
