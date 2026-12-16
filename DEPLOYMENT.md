# Deploying Dekora

There are two ways to run Dekora online:

| | Free test deployment | Production |
|---|---|---|
| For | Letting people try the shop and give feedback | The real launch on `dekora.mk` |
| Shop + owner dashboard | Netlify (browser-rendered) | Own server, Docker (shop server-rendered for SEO) |
| API | Render (free web service) | Same server, Docker |
| Database | Neon (free PostgreSQL) | Same server, PostgreSQL in Docker |
| Cost | Free | Server rental (e.g. Hetzner CX23) |
| Search engines | Hidden (`noindex`) | Indexed, with sitemap |

Product photos are stored in the database in both setups, so a database backup contains everything.

---

## Part A · Free test deployment

You need free accounts on **GitHub** (the code), **Neon** (database), **Render** (API) and **Netlify**
(the two websites). Sign in to Render and Netlify with GitHub so they can see the repository.

The code is deployed from the `redesign` branch.

### A1. Database on Neon

1. [neon.tech](https://neon.tech) → **Create project**. Name: `dekora`. Pick the newest PostgreSQL
   version offered and the region closest to Macedonia (Frankfurt).
2. On the project dashboard, open **Connect** and copy the **connection string**. It looks like
   `postgresql://neondb_owner:xxxx@ep-xxxx.eu-central-1.aws.neon.tech/neondb?sslmode=require`.
   Keep it private, it is the database password.

### A2. Copy the local shop data into Neon (products, photos, settings, owner account)

On the computer where the shop runs locally (PostgreSQL installed), in PowerShell from the repo folder:

```powershell
.\scripts\copy-db-to-cloud.ps1 -TargetUrl "PASTE-THE-NEON-CONNECTION-STRING"
```

It ends with `Done. Products in the cloud database: 16` (or however many products there are).
Do this **before** step A3, while the Neon database is still empty.

> Skipping this step gives an empty shop. Then create the first owner account as described in
> Part B, step B8 (run the SQL in Neon's **SQL Editor**).

### A3. API on Render

1. [render.com](https://render.com) → **New** → **Blueprint** → choose this repository.
   Render reads `render.yaml` and proposes a web service called `dekora-api`.
2. It asks for the values marked "sync: false". For now fill in:
   - `DATABASE_URL`: the Neon connection string from A1.
   - `Cors__AllowedOrigins__0`, `Cors__AllowedOrigins__1`, `Frontend__BaseUrl`, `Frontend__AdminBaseUrl`:
     type `https://example.com` for now; you'll replace them in A6 once the Netlify addresses exist.
   - Email fields: leave empty (emails are then only written to the log).
3. **Apply**. The first build takes ~5–10 minutes. When it says **Live**, open
   `https://dekora-api.onrender.com/api/products` (your address is shown at the top of the service).
   You should see the product list as JSON.

Note: on the free plan the API falls asleep after 15 minutes without visitors; the next visit then
waits ~50 seconds. Step A7 keeps it awake.

### A4. The shop on Netlify

1. [netlify.com](https://netlify.com) → **Add new project** → **Import an existing project** → GitHub →
   this repository.
2. Settings:
   - **Branch to deploy:** `redesign`
   - **Base directory:** `frontend`
   - **Build command:** `bash scripts/netlify-build.sh shop`
   - **Publish directory:** `frontend/dist/customer-app/browser` (if the field already shows
     `frontend/` in front, type only `dist/customer-app/browser`)
3. **Environment variables** (same screen, "Add environment variables"):
   - `API_URL` = `https://dekora-api.onrender.com/api` (your Render address + `/api`)
   - `TEST_SITE` = `true`
4. **Deploy**. When it's done, Netlify shows an address like `https://amazing-name-123.netlify.app`.
   Optional: **Site configuration → Change site name** to e.g. `dekora-shop` →
   `https://dekora-shop.netlify.app`.
5. Add one more variable, `SITE_URL` = the shop's address (e.g. `https://dekora-shop.netlify.app`),
   then **Deploys → Trigger deploy → Deploy site**.

### A5. The owner dashboard on Netlify

Same as A4, as a second project:

- **Build command:** `bash scripts/netlify-build.sh admin`
- **Publish directory:** `frontend/dist/admin-app/browser` (or `dist/admin-app/browser` after the shown `frontend/`)
- Variables: `API_URL` (same as the shop) and `SITE_URL` (the shop's address, used by "View shop").
- Optional site name: `dekora-admin` → `https://dekora-admin.netlify.app`.

### A6. Connect the API to the two sites

Render → `dekora-api` → **Environment**, set:

- `Cors__AllowedOrigins__0` = the shop address (`https://dekora-shop.netlify.app`)
- `Cors__AllowedOrigins__1` = the dashboard address (`https://dekora-admin.netlify.app`)
- `Frontend__BaseUrl` = the shop address
- `Frontend__AdminBaseUrl` = the dashboard address

**Save changes** (Render restarts the API). No trailing `/` on any of them.

### A7. Keep the API awake (optional, recommended)

[cron-job.org](https://cron-job.org) (free) → **Create cronjob** → URL
`https://dekora-api.onrender.com/api/business-rules`, every **10 minutes**. The free Render plan
includes enough hours to stay awake all month.

### A8. Check it

- Open the shop address on your phone and on a computer, switch languages, add something to the bag.
- Open the dashboard address and sign in with the owner account.
- Place a test order and see it appear in the dashboard. Delete test orders afterwards
  (cancel → delete for good).

### Updating the test site

Push to the `redesign` branch on GitHub: Netlify and Render rebuild automatically.

### Real emails (optional)

Create a free [Brevo](https://brevo.com) account → **SMTP & API** → SMTP key. In Render's environment:
`Email__Enabled=true`, `Email__SmtpHost=smtp-relay.brevo.com`, `Email__SmtpPort=587`,
`Email__Username` (your Brevo login), `Email__Password` (the SMTP key),
`Email__FromAddress` (a sender verified in Brevo).

---

## Part B · Production on your own server (Docker)

Docker Compose runs PostgreSQL, the API and both Angular apps behind Caddy (automatic HTTPS,
compression, security headers, `www` redirect).

### B1. Server and DNS

- A Linux server (e.g. Hetzner CX23, Ubuntu 24.04) with your SSH key.
- DNS A records pointing at the server's IP: `dekora.mk`, `www.dekora.mk` and `admin.dekora.mk`.
  Caddy needs them resolving before it starts, to get certificates.

### B2. Docker and a firewall

```bash
curl -fsSL https://get.docker.com | sh
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw enable
adduser deploy && usermod -aG docker,sudo deploy
```

Also turn off password SSH login (`PasswordAuthentication no` in `/etc/ssh/sshd_config`).

### B3. Code and secrets

```bash
git clone <repo-url> /opt/dekora && cd /opt/dekora
cp .env.example .env && nano .env
```

- `POSTGRES_PASSWORD`: a strong random password.
- `JWT_KEY`: `openssl rand -base64 48`.
- `CUSTOMER_DOMAIN` / `ADMIN_DOMAIN`: e.g. `dekora.mk` / `admin.dekora.mk`.
- `EMAIL_ENABLED` and `SMTP_*`: needed for order emails and password reset (see "Real emails" above).
- `TELEGRAM_BOT_TOKEN` (optional): new-order messages on Telegram (create a bot with @BotFather).

### B4. Start

```bash
docker compose up -d --build
docker compose logs -f
```

The API applies database migrations and default data by itself on startup.

### B5. Move the data (optional)

To start with the products from the test deployment, restore a dump of the Neon database into the
server's PostgreSQL before the first start, or use `scripts/copy-db-to-cloud.ps1` against a
reachable database.

### B6. Check

- `https://dekora.mk` (shop), `https://admin.dekora.mk` (dashboard)
- `https://dekora.mk/api/products`, `https://dekora.mk/sitemap.xml`, `https://dekora.mk/robots.txt`

### B7. Search engines

1. Google Search Console: add `https://dekora.mk`, choose "HTML tag", paste only the code into the
   dashboard (**Settings → Instagram, ads & Google**), save, then **Verify**.
2. Submit `https://dekora.mk/sitemap.xml` under **Sitemaps**.
3. Create a Google Business Profile for "Dekora · Tetovo".

### B8. First owner account (only on an empty database)

Register a normal account in the shop, then make it an owner once:

```bash
docker compose exec postgres psql -U dekora -d dekora -c "
INSERT INTO \"AspNetUserRoles\" (\"UserId\", \"RoleId\")
SELECT u.\"Id\", r.\"Id\" FROM \"AspNetUsers\" u, \"AspNetRoles\" r
WHERE u.\"Email\" = 'your-email@example.com' AND r.\"Name\" = 'Admin';"
```

Add other people later from the dashboard: **Settings → Order alerts & team → Team & sign-in**.

### Updating

```bash
cd /opt/dekora && git pull && docker compose up -d --build
```

### Backups

Everything (including photos) is in PostgreSQL. Nightly dump, e.g. with cron:

```bash
docker compose exec -T postgres pg_dump -U dekora -Fc dekora > /root/backups/dekora-$(date +%F).dump
```

Copy the dumps off the server (another machine or cloud storage) regularly.
