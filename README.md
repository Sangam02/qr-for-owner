# QR Code Portal (WhatsApp + Call) — hides your number in the QR

This project generates a QR code that points to **your own portal URL**, not directly to `wa.me` or `tel:`.  
So **your phone number is not visible in the QR code**.

When someone scans the QR and opens your portal, they can:

- **Message you on WhatsApp**
- **Call you**

Your phone number stays only on the server in `.env`.

## Setup

1. Install Node.js (LTS recommended).
2. In this folder, install dependencies:

```bash
npm install
```

3. Create your env file:

```bash
copy .env.example .env
```

4. Edit `.env` and set:

- `PHONE_NUMBER` (digits only recommended, e.g. `15551234567`)
- `BASE_URL` (when deployed: `https://your-domain.com`)

## Run

```bash
npm run dev
```

Open `http://localhost:3000` (it will redirect to the generator).

## Use

- **Generator (create/download QR)**: `http://localhost:3000/generator`
- **Portal (what scanners see after scanning QR)**: `http://localhost:3000/portal`

## How it hides your number

- The QR code contains only your portal URL (`BASE_URL`), like `https://your-domain.com/#msg=...`
- The portal uses server routes:
  - `/w` redirects to `https://wa.me/<YOUR_NUMBER>?text=...`
  - `/c` redirects to `tel:+<YOUR_NUMBER>`
- Because the QR contains only your domain, the number is **not embedded in the QR**.

## Deploy

Deploy to any Node hosting (Render, Railway, VPS, etc). After deploying:

- Set `PHONE_NUMBER` and `BASE_URL` in environment variables
- Use the portal page to generate a QR that points to your deployed domain

