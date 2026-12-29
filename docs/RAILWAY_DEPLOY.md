# Deploying Adhar Generic Medicine Store on Railway

This project is pre-configured as a **two-service Railway deployment** from a single GitHub repository, paired with **MongoDB Atlas** (replica set required for production transactions) and a **Railway Persistent Volume** for uploads.

```text
Browser ──HTTPS──▶ client (Nginx + React SPA)
                        │
                        │  Railway Private Networking (IPv6)
                        │  /api/, /socket.io/, /uploads/catalog/
                        ▼
                   server (Node.js + Express + Socket.IO)
                        ├── Persistent Volume: /usr/src/app/uploads
                        │     ├── prescriptions/  (private, never proxied)
                        │     └── catalog/        (public read via proxy)
                        └── MongoDB Atlas (replica set, TLS)
```

---

## 1. Push the Project to GitHub

1. Create a **private** GitHub repository.
2. Commit and push your code (confirm `.env`, `server/.env`, `server/.env.demo.local`, `backups/`, and `server/uploads/` are **not** committed — they are ignored in `.gitignore`).

---

## 2. Create a MongoDB Atlas Database

The backend enforces MongoDB transactions in production ([server/src/config/db.js](../server/src/config/db.js)) and rejects `localhost`/`127.0.0.1` URIs ([server/src/config/env.js](../server/src/config/env.js)).

1. Create a cluster in **MongoDB Atlas** (M0 free tier for testing; M10+ for live commerce/backups).
2. Create a database user with read/write access to your database (e.g. `adhar`).
3. Under **Network Access**, allow connections from Railway (`0.0.0.0/0` for standard Railway outbound IPs, or static egress IPs if enabled on Railway Pro).
4. Copy the `mongodb+srv://...` connection string (include the database name, e.g. `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/adhar?retryWrites=true&w=majority`).

---

## 3. Create the Railway Project & `server` Service

1. In Railway, click **New Project → Deploy from GitHub repo** and pick your repository.
2. Rename the service to **`server`** (exact lowercase name makes private networking variables clean).
3. Open **Settings**:
   - **Root Directory:** `server`
   - **Config File Path:** `railway.json` (auto-detected inside `server/`)
4. Open **Variables** and add:

   | Variable | Value |
   | --- | --- |
   | `NODE_ENV` | `production` |
   | `PORT` | `5000` |
   | `MONGODB_URI` | `mongodb+srv://...` (your Atlas URI) |
   | `JWT_SECRET` | Random 32+ char string (e.g. `openssl rand -hex 32`) |
   | `JWT_EXPIRES_IN` | `7d` |
   | `UPLOAD_DIR` | `/usr/src/app/uploads` |
   | `CLIENT_URL` | `https://<your-client-domain>` *(set right after creating `client`)* |
   | `SERVER_URL` | `https://<your-client-domain>` *(same public origin since Nginx proxies `/api`, `/socket.io`, and `/uploads/catalog`; or your `server` public domain if using direct Razorpay webhooks)* |

   Optional integration variables (leave blank until ready):
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
   - `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`
   - `DELIVERY_ROUTING_URL`, `DELIVERY_GEOCODING_URL`
   - `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX_REQUESTS`

5. **Attach a Persistent Volume** to the `server` service:
   - Right-click the `server` service (or **+ New → Volume**).
   - **Mount Path:** `/usr/src/app/uploads`
   - The `server/docker-entrypoint.sh` script automatically creates `prescriptions/` and `catalog/` inside it and assigns ownership to the non-root `node` user on every boot (no `RAILWAY_RUN_UID=0` needed).

6. *(Optional)* Only generate a public domain for `server` if you want Razorpay webhooks to hit `server` directly instead of going through `client` — routing webhooks through `https://<your-client-domain>/api/payments/webhook` works cleanly out of the box.

---

## 4. Create the `client` Service

1. In the **same** Railway project and environment, click **+ New → GitHub Repo** and pick the same repository.
2. Rename the service to **`client`**.
3. Open **Settings**:
   - **Root Directory:** `client`
   - **Config File Path:** `railway.json` (auto-detected inside `client/`)
4. Open **Variables** and add:

   | Variable | Value |
   | --- | --- |
   | `PORT` | `8080` |
   | `BACKEND_URL` | `http://${{server.RAILWAY_PRIVATE_DOMAIN}}:${{server.PORT}}` |

   > If you prefer connecting via a public backend domain instead of private networking, set `BACKEND_URL` to `https://<your-server-domain>` (no trailing slash). `nginx.conf.template` supports both HTTP internal and HTTPS external upstreams.

5. Open **Settings → Networking → Public Networking** and click **Generate Domain** (or attach your custom domain).
6. Go back to **`server` → Variables** and set:
   - `CLIENT_URL=https://<your-client-domain>`
   - `SERVER_URL=https://<your-client-domain>`
7. Deploy `server` first, then `client`.

---

## 5. One-Time Post-Deploy Setup

Run these once from your machine using the [Railway CLI](https://docs.railway.com/guides/cli) (`railway link` → select project & `server` service):

1. **Sync MongoDB indexes** (`autoIndex` is disabled in production):
   ```bash
   railway run -s server npm run sync:indexes
   ```

2. **Bootstrap the initial Store Admin account**:
   ```bash
   railway run -s server sh -c 'ADMIN_EMAIL="admin@yourstore.com" ADMIN_PASSWORD="ReplaceWithStrongPassword!" ADMIN_NAME="Store Admin" npm run bootstrap:admin'
   ```
   *(You can also use `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD`, `INITIAL_ADMIN_NAME`, and `INITIAL_ADMIN_PHONE`.)*

3. *(Optional)* **Razorpay Webhook**:
   - Set webhook URL in Razorpay Dashboard to `https://<your-client-domain>/api/payments/webhook`.
   - Set `RAZORPAY_WEBHOOK_SECRET` on the `server` service and test in Test Mode before switching to Live keys.

---

## 6. Verification Checklist

- [ ] `https://<your-client-domain>/health` returns `healthy`
- [ ] `https://<your-client-domain>/api/health` returns `{"status":"ok",...}`
- [ ] Storefront loads, login works with the bootstrapped admin account
- [ ] Real-time Socket.IO connection succeeds (check DevTools → Network → WS for `/socket.io/`)
- [ ] Uploading a category/medicine image displays under `/uploads/catalog/...` and persists across a `server` redeploy
- [ ] `/uploads/prescriptions/...` is **not** publicly reachable (returns SPA/404, only accessible via authenticated API)
- [ ] Verify `server` logs confirm `MongoDB ReplicaSet status: Supported (Transactions enabled)`
