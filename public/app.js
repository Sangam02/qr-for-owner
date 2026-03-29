/* global QRCode */

const STORAGE_PHONE = "qrPortal.phone";
const STORAGE_TEXT = "qrPortal.whatsappText";

async function getConfig() {
  const res = await fetch("/config", { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Failed to load config (${res.status})`);
  return res.json();
}

/** @param {string} raw */
function normalizeDigits(raw) {
  const digits = String(raw || "").replace(/[^\d]/g, "");
  if (digits.length < 8 || digits.length > 15) return null;
  return digits;
}

/**
 * @param {string} baseUrl
 * @param {{ phoneDigits: string, text: string }} opts
 */
function buildPortalQrUrl(baseUrl, opts) {
  const url = new URL(baseUrl);
  url.pathname = "/portal";
  url.searchParams.set("p", opts.phoneDigits);
  const t = String(opts.text || "").trim();
  if (t) url.searchParams.set("text", t.slice(0, 1000));
  return url.toString();
}

function isGeneratorMode() {
  const params = new URLSearchParams(window.location.search);
  return params.get("mode") === "generator" || window.location.pathname === "/generator";
}

function setHidden(el, hidden) {
  el.hidden = Boolean(hidden);
}

/** @param {string} qrUrl */
async function renderQr(qrUrl) {
  const qrEl = document.getElementById("qr");
  qrEl.innerHTML = "";
  await QRCode.toString(
    qrUrl,
    {
      type: "svg",
      errorCorrectionLevel: "M",
      margin: 2,
      width: 320
    },
    (err, svg) => {
      if (err) throw err;
      qrEl.innerHTML = svg;
    }
  );
}

const DOWNLOAD_CAPTION = "Please Scan to connect";

/**
 * @param {string} qrUrl
 */
function enableDownloadPng(qrUrl) {
  const btn = document.getElementById("downloadPng");
  if (!btn) return;
  btn.disabled = false;
  btn.onclick = async () => {
    const qrSize = 512;
    const padding = 28;
    const captionMarginTop = 22;
    const captionFontSize = 26;

    const qrDataUrl = await QRCode.toDataURL(qrUrl, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: qrSize
    });

    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = qrDataUrl;
    });

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available");

    ctx.font = `600 ${captionFontSize}px ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
    const textWidth = ctx.measureText(DOWNLOAD_CAPTION).width;
    const captionBlock = captionFontSize * 1.35;

    const minWidth = qrSize + padding * 2;
    canvas.width = Math.ceil(Math.max(minWidth, textWidth + padding * 2));
    canvas.height = Math.ceil(padding + qrSize + captionMarginTop + captionBlock + padding);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const qrX = (canvas.width - qrSize) / 2;
    ctx.drawImage(img, qrX, padding, qrSize, qrSize);

    ctx.fillStyle = "#121a2b";
    ctx.font = `600 ${captionFontSize}px ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(DOWNLOAD_CAPTION, canvas.width / 2, padding + qrSize + captionMarginTop);

    const finalUrl = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = finalUrl;
    a.download = "qr-portal.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
}

function disableDownloadPng() {
  const btn = document.getElementById("downloadPng");
  if (!btn) return;
  btn.disabled = true;
  btn.onclick = null;
}

/**
 * @param {{ whatsapp: string, call: string }} endpoints
 * @param {{ phoneDigits: string | null, text: string }} linkOpts
 */
function setTestLinks(endpoints, linkOpts) {
  const testWhatsapp = document.getElementById("testWhatsapp");
  const testCall = document.getElementById("testCall");
  for (const a of [testWhatsapp, testCall]) {
    if (!a) continue;
    a.onclick = null;
    a.style.opacity = "";
    a.style.pointerEvents = "";
  }

  const w = new URL(endpoints.whatsapp, window.location.origin);
  const c = new URL(endpoints.call, window.location.origin);
  if (linkOpts.phoneDigits) {
    w.searchParams.set("p", linkOpts.phoneDigits);
    c.searchParams.set("p", linkOpts.phoneDigits);
  }
  const msg = String(linkOpts.text || "").trim();
  if (msg) w.searchParams.set("text", msg.slice(0, 1000));

  testWhatsapp.href = w.toString();
  testCall.href = c.toString();
}

function portalParamsFromLocation() {
  const sp = new URLSearchParams(window.location.search);
  return {
    phoneDigits: normalizeDigits(sp.get("p") || ""),
    text: String(sp.get("text") || "")
  };
}

async function main() {
  const errorEl = document.getElementById("error");
  const qrUrlEl = document.getElementById("qrUrl");
  const generatorControls = document.getElementById("generatorControls");
  const footerText = document.getElementById("footerText");
  const portalHint = document.getElementById("portalHint");

  try {
    const cfg = await getConfig();
    const generator = isGeneratorMode();

    if (footerText) {
      footerText.innerHTML = generator
        ? `Values are saved in this browser. Deploy with <code>BASE_URL</code> set to your public URL.`
        : `Creator mode: open <code>/generator</code> to build a QR for any number.`;
    }

    if (generatorControls) setHidden(generatorControls, !generator);

    if (portalHint) {
      setHidden(portalHint, generator);
    }

    if (generator) {
      const phoneInput = document.getElementById("phoneInput");
      const textInput = document.getElementById("whatsappText");

      const readForm = () => ({
        phoneDigits: normalizeDigits(phoneInput && phoneInput.value),
        text: textInput ? String(textInput.value || "") : ""
      });

      const persist = () => {
        if (phoneInput) localStorage.setItem(STORAGE_PHONE, phoneInput.value || "");
        if (textInput) localStorage.setItem(STORAGE_TEXT, textInput.value || "");
      };

      const loadStored = () => {
        if (phoneInput) phoneInput.value = localStorage.getItem(STORAGE_PHONE) || "";
        if (textInput) textInput.value = localStorage.getItem(STORAGE_TEXT) || "";
      };

      loadStored();

      const refresh = async () => {
        setHidden(errorEl, true);
        const { phoneDigits, text } = readForm();

        if (!phoneDigits) {
          disableDownloadPng();
          const qrEl = document.getElementById("qr");
          if (qrEl) qrEl.innerHTML = "";
          if (qrUrlEl) qrUrlEl.textContent = "—";
          setTestLinks(cfg.endpoints, { phoneDigits: null, text });
          setHidden(errorEl, false);
          errorEl.textContent =
            "Enter a valid phone number (8–15 digits, with country code, e.g. 15551234567).";
          return;
        }

        const qrUrl = buildPortalQrUrl(cfg.baseUrl, { phoneDigits, text });
        if (qrUrlEl) qrUrlEl.textContent = qrUrl;
        setTestLinks(cfg.endpoints, { phoneDigits, text });
        await renderQr(qrUrl);
        enableDownloadPng(qrUrl);
      };

      ["input", "change"].forEach((evt) => {
        phoneInput && phoneInput.addEventListener(evt, () => {
          persist();
          refresh();
        });
        textInput && textInput.addEventListener(evt, () => {
          persist();
          refresh();
        });
      });

      await refresh();
    } else {
      const sp = new URLSearchParams(window.location.search);
      const rawP = sp.get("p");
      const hasP =
        rawP !== null && String(rawP).trim().length > 0;
      const { phoneDigits, text } = portalParamsFromLocation();
      const invalidP = hasP && !phoneDigits;

      if (invalidP) {
        setHidden(errorEl, false);
        errorEl.textContent =
          "This link has an invalid phone (?p=). It must be 8–15 digits (country code included).";
        const testWhatsapp = document.getElementById("testWhatsapp");
        const testCall = document.getElementById("testCall");
        const block = (a) => {
          if (!a) return;
          a.href = "#";
          a.onclick = (e) => e.preventDefault();
          a.style.opacity = "0.45";
          a.style.pointerEvents = "none";
        };
        block(testWhatsapp);
        block(testCall);
      } else {
      const effectiveDigits = phoneDigits || null;
      const canLink = Boolean(effectiveDigits || cfg.hasDefaultPhone);

      if (!canLink) {
        setHidden(errorEl, false);
        errorEl.textContent =
          "This portal link is missing a phone (?p=). Open /generator to create a QR, or set PHONE_NUMBER on the server.";
        const testWhatsapp = document.getElementById("testWhatsapp");
        const testCall = document.getElementById("testCall");
        const block = (a) => {
          if (!a) return;
          a.href = "#";
          a.onclick = (e) => e.preventDefault();
          a.style.opacity = "0.45";
          a.style.pointerEvents = "none";
        };
        block(testWhatsapp);
        block(testCall);
      } else {
        setTestLinks(cfg.endpoints, {
          phoneDigits: effectiveDigits,
          text
        });
        const qrEl = document.getElementById("qr");
        if (qrEl) qrEl.innerHTML = "";
      }
      }
    }
  } catch (e) {
    setHidden(errorEl, false);
    errorEl.textContent = e && e.message ? e.message : String(e);
  }
}

main();
