const THEME_META = {
  ramadan: { label: "رمضان (هلال + فانوس)", cssClass: "theme-ramadan", themeColor: "#051b17", icon: "./assets/icons/icon-ramadan.svg" },
  christmas: { label: "كريسماس (ثلج + شجرة)", cssClass: "theme-christmas", themeColor: "#091b29", icon: "./assets/icons/icon-christmas.svg" },
  "eid-fitr": { label: "عيد الفطر (هلال + هدية + زينة)", cssClass: "theme-eid-fitr", themeColor: "#0c2233", icon: "./assets/icons/icon-eid-fitr.svg" },
  "eid-adha": { label: "عيد الأضحى (خروف + طابع ذهبي)", cssClass: "theme-eid-adha", themeColor: "#24120e", icon: "./assets/icons/icon-eid-adha.svg" },
  default: { label: "الوضع الافتراضي (ملغى)", cssClass: "theme-default", themeColor: "#0b1120", icon: "./assets/icons/icon-default.svg" }
};

const WORKER_KEY = "nazamly_worker_url";
const SECRET_KEY = "nazamly_admin_secret";
const LOCAL_THEME_KEY = "nazamly_local_theme";

let currentThemeKey = "default";
let isAdminVerified = false;

const buttons = [...document.querySelectorAll("[data-theme-btn]")];
const userThemeBar = document.getElementById("nzUserThemeBar");
const statusEl = document.getElementById("nzStatus");
const brandIcon = document.getElementById("nzBrandIcon");
const favicon = document.getElementById("nzFavicon");
const appleIcon = document.getElementById("nzAppleIcon");
const metaTheme = document.getElementById("nzMetaThemeColor");

const adminGate = document.getElementById("nzAdminGate");
const gateWorkerInput = document.getElementById("nzGateWorkerUrl");
const gateSecretInput = document.getElementById("nzGateSecret");
const gateVerifyBtn = document.getElementById("nzGateVerifyBtn");
const gateCloseBtn = document.getElementById("nzGateCloseBtn");
const gateMsg = document.getElementById("nzGateMsg");

const adminPanel = document.getElementById("nzAdminPanel");
const adminLockBtn = document.getElementById("nzAdminLockBtn");
const workerInput = document.getElementById("nzWorkerUrl");
const secretInput = document.getElementById("nzAdminKey");
const publishBtn = document.getElementById("nzPublishBtn");
const disableBtn = document.getElementById("nzDisableBtn");
const adminMsg = document.getElementById("nzAdminMsg");

function normalizeUrl(raw) {
  return (raw || "").trim().replace(/\/$/, "");
}

function setNazamlyTheme(themeKey, version = Date.now()) {
  const key = THEME_META[themeKey] ? themeKey : "default";
  const cfg = THEME_META[key];
  const iconHref = `${cfg.icon}?v=${version}`;

  currentThemeKey = key;
  document.body.dataset.nazamlyTheme = key;
  document.body.className = cfg.cssClass;

  if (metaTheme) metaTheme.setAttribute("content", cfg.themeColor);
  if (brandIcon) brandIcon.src = iconHref;
  if (favicon) favicon.href = iconHref;
  if (appleIcon) appleIcon.href = iconHref;

  statusEl.textContent = `الثيم الحالي: ${cfg.label}`;
  buttons.forEach((b) => b.classList.toggle("active", b.dataset.themeBtn === key));
  localStorage.setItem(LOCAL_THEME_KEY, key);
}

function showAdminGate() {
  if (isAdminVerified) {
    openVerifiedAdminPanel();
    return;
  }
  adminPanel.hidden = true;
  adminGate.hidden = false;
  gateWorkerInput.value = localStorage.getItem(WORKER_KEY) || "";
  gateSecretInput.value = "";
  gateMsg.textContent = "";
  gateSecretInput.focus();
}

function openVerifiedAdminPanel() {
  isAdminVerified = true;
  adminGate.hidden = true;
  adminPanel.hidden = false;
  userThemeBar.hidden = false;
  workerInput.value = localStorage.getItem(WORKER_KEY) || "";
  secretInput.value = localStorage.getItem(SECRET_KEY) || "";
  adminMsg.textContent = "تم التحقق من الصلاحية. يمكنك النشر أو الإلغاء للجميع.";
}

function lockAdminUI() {
  isAdminVerified = false;
  adminPanel.hidden = true;
  adminGate.hidden = true;
  userThemeBar.hidden = true;
  sessionStorage.removeItem(SECRET_KEY);
}

async function verifyAdminSecret(url, secret) {
  const cleanUrl = normalizeUrl(url);
  const cleanSecret = (secret || "").trim();
  if (!cleanUrl || !cleanSecret) {
    return { ok: false, message: "أدخل رابط الـ Worker و ADMIN_SECRET أولاً." };
  }
  try {
    const res = await fetch(`${cleanUrl}/admin/verify`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${cleanSecret}`
      }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.valid) {
      return { ok: false, message: "فشل التحقق: ADMIN_SECRET غير صحيح أو المسار غير مفعّل." };
    }
    localStorage.setItem(WORKER_KEY, cleanUrl);
    localStorage.setItem(SECRET_KEY, cleanSecret);
    return { ok: true, message: "تم التحقق بنجاح." };
  } catch (err) {
    return { ok: false, message: `تعذر الاتصال بالـ Worker: ${err.message}` };
  }
}

async function syncFromWorker() {
  const url = normalizeUrl(localStorage.getItem(WORKER_KEY));
  if (!url) {
    setNazamlyTheme(localStorage.getItem(LOCAL_THEME_KEY) || "default");
    return;
  }
  try {
    const res = await fetch(`${url}/theme-config?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    const effective = data.enabled ? (data.activeTheme || "default") : "default";
    setNazamlyTheme(effective, data.version || Date.now());
  } catch (_) {}
}

async function publishState(enabled) {
  const url = normalizeUrl(workerInput.value);
  const secret = secretInput.value.trim();
  if (!url || !secret) {
    adminMsg.textContent = "أدخل رابط الـ Worker و ADMIN_SECRET أولاً.";
    return;
  }
  localStorage.setItem(WORKER_KEY, url);
  localStorage.setItem(SECRET_KEY, secret);

  adminMsg.textContent = "جاري النشر...";
  try {
    const res = await fetch(`${url}/admin/theme`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${secret}` },
      body: JSON.stringify({ enabled, activeTheme: enabled ? currentThemeKey : "default" })
    });
    const data = await res.json();
    if (!res.ok) {
      adminMsg.textContent = `فشل: ${data.error || res.status}`;
      return;
    }
    setNazamlyTheme(data.enabled ? data.activeTheme : "default", data.version);
    adminMsg.textContent = `تم التحديث للجميع (v${data.version}).`;
  } catch (e) {
    adminMsg.textContent = `خطأ: ${e.message}`;
  }
}

buttons.forEach((btn) => {
  btn.addEventListener("click", () => setNazamlyTheme(btn.dataset.themeBtn));
});

gateVerifyBtn.addEventListener("click", async () => {
  gateMsg.textContent = "جاري التحقق...";
  const result = await verifyAdminSecret(gateWorkerInput.value, gateSecretInput.value);
  if (!result.ok) {
    gateMsg.textContent = result.message;
    return;
  }
  openVerifiedAdminPanel();
});

gateCloseBtn.addEventListener("click", lockAdminUI);
adminLockBtn.addEventListener("click", lockAdminUI);
publishBtn.addEventListener("click", () => publishState(true));
disableBtn.addEventListener("click", () => publishState(false));

const params = new URLSearchParams(window.location.search);
if (params.get("admin") === "1") {
  showAdminGate();
}

window.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === "a") {
    e.preventDefault();
    showAdminGate();
  }
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

syncFromWorker();
setInterval(syncFromWorker, 60000);
