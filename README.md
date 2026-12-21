# Truckside Dispatch

Bilingual English/Spanish landing page for truck dispatch services with a seven-day free trial, lead application form, and six rotating routes with radar animation. No Google Maps link or runtime mapping API is required.

## Project structure

- `worker/index.js` — bilingual content, markup, styles, animation, form validation, and original Cloudflare Worker endpoints.
- `assets/` — original Truckside logo and six route maps.
- `server/hostinger.mjs` — production Node.js HTTP entry point.
- `server/mysql-store.mjs` — durable MySQL storage and automatic table initialization.
- `scripts/` — build, validation, and local development server.
- `tests/` — HTTP and SQL adapter tests with an isolated test double.
- `.openai/hosting.json` — original ChatGPT Sites deployment configuration.
- `dist/` — generated deployment output (not committed).

## Hostinger deployment

Use a Hostinger Node.js application and connect the GitHub repository `sabtrixUS/dispatch` on branch `main`. Set the build configuration:

| Setting | Value |
|---|---|
| Framework preset | Other |
| Branch | main |
| Node version | 20.x or later |
| Runtime | Node.js |
| Root directory | ./ |
| Build command | npm run build |
| Package manager | npm |
| Output directory | dist |
| Entry file | dist/server/hostinger.mjs |

The build bundles the existing Worker and images and copies the Node.js production server to the output directory. Node listens on the port configured by the hosting platform.

### Database

Create a MySQL database and assign a database user with SELECT, INSERT and CREATE privileges on that database. Configure these variables in Hostinger hPanel (do not commit passwords):

| Key | Value |
|---|---|
| DB_HOST | localhost, or the local host provided by Hostinger |
| DB_PORT | 3306 |
| DB_NAME | Actual database name, including any account prefix |
| DB_USER | Actual database user, including any account prefix |
| DB_PASSWORD | Database user's password |

Alternatively use a valid MySQL `DATABASE_URL` instead of the five variables. For remote database connections use a properly secured transport; this deployment configuration assumes Hostinger's local MySQL service. Set `LEAD_ADMIN_TOKEN` optionally to a long random secret to enable authenticated access to the lead listing; it is disabled when unset. Do not set secrets in GitHub source.

Save and redeploy. On the first database operation the server automatically creates `truckside_leads`. Visit `/healthz`: HTTP 200 with `database: "connected"` confirms the database and schema are accessible. The public website and maps remain accessible without a database, but form submissions fail safely and never claim success without writing the record.

The table stores lead ID, receipt timestamp, name, company, email, phone, equipment, fleet, request type, language, and the complete validated application in JSON. View records in Hostinger's private database manager. An optional authenticated GET `/admin/leads` endpoint returns up to 100 records; use its returned cursor as `?cursor=...` to continue. Never share the admin token publicly or expose lead data. This version does not send email notifications automatically.

## Local development and verification

Requires Node.js 20 or later and Bash.

```sh
npm ci
npm run build
npm run validate
npm test
```

To test the marketing page only, `npm run dev` serves http://localhost:4173 with a mock bucket. It does not persist form submissions. To run the production server locally, export DB credentials in the shell and run `npm start` (default port 3000). Tests exercise HTTP responses, both languages, images, validation, parameterized SQL writes and failure handling using a simulated SQL pool, not a live MySQL database. For production acceptance, check `/healthz` and submit a test application, then verify its row in MySQL.

## Original ChatGPT Sites deployment

https://truckside-dispatch.diego681936.chatgpt.site

The generated Cloudflare Worker remains at `dist/server/index.js`; ChatGPT Sites uses its own original R2 binding named `BUCKET`. The production Hostinger server instead uses MySQL. Existing R2 application records are not migrated to MySQL automatically. Route mileages/times are illustrative, not live freight availability or truck-specific navigation.
