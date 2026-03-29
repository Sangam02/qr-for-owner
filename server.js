const path = require("path");
const express = require("express");
const dotenv = require("dotenv");

dotenv.config();

const app = express();

const PORT = Number(process.env.PORT || 3000);
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;

// Use E.164-ish digits only in env (e.g. 15551234567). We do minimal cleaning.
// Optional default when a scanned portal URL has no `?p=` (legacy single-owner deploys).
const RAW_PHONE = String(process.env.PHONE_NUMBER || "").trim();
const PHONE_DIGITS = RAW_PHONE.replace(/[^\d]/g, "");

if (!PHONE_DIGITS) {
  // eslint-disable-next-line no-console
  console.warn(
    "NOTE: PHONE_NUMBER is not set. Each QR should use /portal?p= digits, or set PHONE_NUMBER as a default."
  );
}

function digitsFromQueryP(req) {
  const raw = req.query.p;
  if (raw === undefined || raw === null) return null;
  const digits = String(raw).replace(/[^\d]/g, "");
  if (digits.length < 8 || digits.length > 15) return null;
  return digits;
}

/** @param {import("express").Request} req */
function resolvePhoneDigits(req) {
  const hasP =
    Object.prototype.hasOwnProperty.call(req.query, "p") &&
    String(req.query.p || "").trim().length > 0;
  if (hasP) return digitsFromQueryP(req);
  return PHONE_DIGITS || null;
}

app.set("trust proxy", true);

// Pages:
// - "/" -> redirects to generator for the owner/operator
// - "/generator" -> QR generator UI
// - "/portal" -> what people see after scanning the QR
const publicDir = path.join(__dirname, "public");
const indexHtml = path.join(publicDir, "index.html");

app.get("/", (_req, res) => {
  return res.redirect(302, "/generator");
});

app.get(["/generator", "/portal"], (_req, res) => {
  return res.sendFile(indexHtml);
});

app.use(express.static(publicDir));

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/config", (_req, res) => {
  // Frontend uses these to generate the QR to your own domain.
  // Per-user numbers are passed as `?p=` on /portal and forwarded to /w and /c.
  res.json({
    baseUrl: BASE_URL,
    hasDefaultPhone: Boolean(PHONE_DIGITS),
    endpoints: {
      whatsapp: "/w",
      call: "/c"
    }
  });
});

app.get("/w", (req, res) => {
  const text = String(req.query.text || "").slice(0, 1000);
  const encodedText = text ? `?text=${encodeURIComponent(text)}` : "";

  const digits = resolvePhoneDigits(req);
  if (!digits) {
    const hasBadP =
      Object.prototype.hasOwnProperty.call(req.query, "p") &&
      String(req.query.p || "").trim().length > 0;
    return res.status(hasBadP ? 400 : 500).send(
      hasBadP
        ? "Invalid phone parameter `p` (use 8–15 digits)."
        : "No phone available. Open a QR that includes ?p= or set PHONE_NUMBER in .env."
    );
  }

  // wa.me requires digits only, no plus sign.
  const target = `https://wa.me/${digits}${encodedText}`;
  return res.redirect(302, target);
});

app.get("/c", (req, res) => {
  const digits = resolvePhoneDigits(req);
  if (!digits) {
    const hasBadP =
      Object.prototype.hasOwnProperty.call(req.query, "p") &&
      String(req.query.p || "").trim().length > 0;
    return res.status(hasBadP ? 400 : 500).send(
      hasBadP
        ? "Invalid phone parameter `p` (use 8–15 digits)."
        : "No phone available. Open a QR that includes ?p= or set PHONE_NUMBER in .env."
    );
  }

  // tel: works on mobile, may be blocked on some desktop browsers.
  const target = `tel:+${digits}`;
  return res.redirect(302, target);
});

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`QR portal running on ${BASE_URL}`);
});

