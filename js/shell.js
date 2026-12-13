/**
 * X Treme HUB - Shared UI Shell (Navbar, Welcome Popup, Chat Drawer, AI Drawer, Dock & Controls)
 */

import { XTH_CONFIG, countWords, getTodayKey } from "./config.js";
import { askXtremeAiSequential, resolveMaskedRouteToken } from "./media-api.js";

let _applyTranslations = () => {};
let _getCurrentLanguage = () => XTH_CONFIG.defaultLanguage || "en";
let _setLanguage = (lang) => {
  localStorage.setItem("xth_lang", lang);
  _applyTranslations(lang);
};
let _t = (_key, fallback = "") => fallback || _key;

try {
  const i18nMod = await import("./i18n.js");
  if (i18nMod.applyTranslations) _applyTranslations = i18nMod.applyTranslations;
  if (i18nMod.getCurrentLanguage) _getCurrentLanguage = i18nMod.getCurrentLanguage;
  if (i18nMod.setLanguage) _setLanguage = i18nMod.setLanguage;
  if (i18nMod.t) _t = i18nMod.t;
} catch (err) {
  console.warn("[XTH] i18n fallback active:", err?.message || err);
}

const applyTranslations = _applyTranslations;
const getCurrentLanguage = _getCurrentLanguage;
const setLanguage = _setLanguage;
const t = _t;

const SESSION_USER_KEY = "xth_current_user";
const WELCOME_SEEN_PREFIX = "xth_welcome_shown_";
const GLOBAL_MSGS_KEY = "xth_global_messages";
const GLOBAL_CLEAR_STAMP_KEY = "xth_global_last_clear_slot";
const HIDE_GLOBAL_KEY = "xth_hide_global_msgs";
const UNREAD_GLOBAL_KEY = "xth_unread_global_dot";
const UNREAD_DM_KEY = "xth_unread_dm_dot";
const AI_USAGE_KEY = "xth_ai_daily_usage";
const SITE_CONTROL_STORAGE_KEY = "xth_admin_site_control_v1";
const XP_STORAGE_KEY = "xth_user_xp_total";

const NAV_LOGO_SRC = "assets/logo.png";
const FOOTER_LOGO_SRC = "assets/footer-logo.png";

export function showToast(message = "") {
  if (!message) return;
  let toastEl = document.getElementById("xth-floating-toast");
  if (!toastEl) {
    toastEl = document.createElement("div");
    toastEl.id = "xth-floating-toast";
    toastEl.style.cssText =
      "position:fixed;bottom:76px;right:18px;z-index:990;max-width:340px;padding:10px 16px;border-radius:999px;background:#151515;color:#fff;border:1px solid rgba(245,158,11,0.55);box-shadow:0 12px 28px rgba(0,0,0,0.75);font-size:0.8rem;font-weight:700;opacity:0;transform:translateY(8px);transition:all 0.22s ease;pointer-events:none;";
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = message;
  requestAnimationFrame(() => {
    toastEl.style.opacity = "1";
    toastEl.style.transform = "translateY(0)";
  });
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toastEl.style.opacity = "0";
    toastEl.style.transform = "translateY(8px)";
  }, 2600);
}

export function addXp(points = 0, reason = "") {
  const numeric = Number(points) || 0;
  if (numeric <= 0) return 0;
  const current = Number(localStorage.getItem(XP_STORAGE_KEY) || "0") + numeric;
  localStorage.setItem(XP_STORAGE_KEY, String(current));
  if (reason) {
    console.debug(`[XTH XP] +${numeric} (${reason}) — Total: ${current}`);
  }
  return current;
}

export function positionMobileDropdown(btnEl, panelEl) {
  if (!btnEl || !panelEl) return;
  if (window.innerWidth <= 768) {
    const rect = btnEl.getBoundingClientRect();
    const desiredTop = Math.min(window.innerHeight - 220, Math.max(12, rect.bottom + 8));
    panelEl.style.position = "fixed";
    panelEl.style.top = `${desiredTop}px`;
    panelEl.style.left = "12px";
    panelEl.style.right = "12px";
    panelEl.style.width = "auto";
    panelEl.style.maxWidth = "calc(100vw - 24px)";
  } else {
    panelEl.style.position = "";
    panelEl.style.top = "";
    panelEl.style.left = "";
    panelEl.style.right = "";
    panelEl.style.width = "";
    panelEl.style.maxWidth = "";
  }
}

export function getEffectiveSiteControl() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(SITE_CONTROL_STORAGE_KEY) || "null");
  } catch {}
  return {
    ...XTH_CONFIG.siteControl,
    ...(saved || {}),
    effects: {
      ...XTH_CONFIG.siteControl.effects,
      ...(saved?.effects || {})
    }
  };
}

export function saveEffectiveSiteControl(nextObj) {
  localStorage.setItem(SITE_CONTROL_STORAGE_KEY, JSON.stringify(nextObj));
}

function handleMaskedRouteOnLoad() {
  try {
    const params = new URLSearchParams(window.location.search);
    const rToken = params.get("r");
    if (!rToken) return;
    const resolved = resolveMaskedRouteToken(rToken);
    if (resolved && !resolved.startsWith("index.html")) {
      window.location.replace(resolved);
    }
  } catch {}
}

function applyNewTabLinkPolicy() {
  document.addEventListener("click", (e) => {
    const anchor = e.target.closest("a[href]");
    if (!anchor) return;
    const href = anchor.getAttribute("href") || "";
    if (!href || href.startsWith("#") || href.startsWith("javascript:") || href.startsWith("mailto:")) {
      return;
    }
    const isExternal = /^https?:\/\//i.test(href) && !href.includes(window.location.hostname);
    const openNewTab = anchor.hasAttribute("data-new-tab") || isExternal;
    if (openNewTab) {
      anchor.setAttribute("target", "_blank");
      anchor.setAttribute("rel", "noopener noreferrer");
    }
  });
}

function renderMaintenanceBlockerIfActive(control) {
  const existing = document.getElementById("xth-maintenance-blocker");
  if (!control.maintenanceEnabled) {
    if (existing) existing.remove();
    return false;
  }

  if (!existing) {
    const blocker = document.createElement("div");
    blocker.id = "xth-maintenance-blocker";
    blocker.className = "xth-maintenance-overlay";
    blocker.innerHTML = `
      <div class="xth-maintenance-card">
        <img src="${NAV_LOGO_SRC}" alt="X Treme HUB" class="xth-maintenance-logo" onerror="this.src='${FOOTER_LOGO_SRC}';" />
        <div style="font-size:0.74rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--accent-gold);font-weight:800;margin-bottom:6px;">
          MAINTENANCE MODE ACTIVE
        </div>
        <h2 style="font-size:1.45rem;margin-bottom:10px;">${control.maintenanceTitle || "Site Under Maintenance"}</h2>
        <p style="font-size:0.88rem;color:var(--text-secondary);margin-bottom:18px;">
          ${control.maintenanceMessage || "Temporarily unavailable while maintenance is in progress."}
        </p>
        <a href="admin.html" class="btn btn-gold" style="font-size:0.78rem;">Admin Access</a>
      </div>
    `;
    document.body.appendChild(blocker);
  }
  return true;
}

function renderAnnouncementBanner(control) {
  const existing = document.getElementById("xth-admin-announcement-bar");
  const ann = control.announcement;
  if (!ann || (!ann.title && !ann.message)) {
    if (existing) existing.remove();
    return;
  }

  const html = `
    <div id="xth-admin-announcement-bar" class="xth-announcement-bar">
      <div class="xth-announcement-inner">
        <span class="xth-announcement-tag">★ ANNOUNCEMENT</span>
        <div style="min-width:0;flex:1;">
          ${ann.title ? `<strong style="margin-right:8px;">${ann.title}</strong>` : ""}
          <span style="color:var(--text-secondary);font-size:0.82rem;">${ann.message || ""}</span>
        </div>
      </div>
    </div>
  `;

  if (existing) {
    existing.outerHTML = html;
  } else {
    const mainEl = document.querySelector("main.xth-container");
    if (mainEl) {
      mainEl.insertAdjacentHTML("afterbegin", html);
    }
  }
}

function renderAdminEffectsLayer(control) {
  let layer = document.getElementById("xth-admin-effects-layer");
  const fx = control.effects || {};
  const anyActive = Boolean(fx.snow || fx.fire || fx.iceShards || fx.year2027);

  if (!anyActive) {
    if (layer) layer.remove();
    return;
  }

  if (!layer) {
    layer = document.createElement("div");
    layer.id = "xth-admin-effects-layer";
    layer.className = "xth-effects-layer";
    layer.setAttribute("aria-hidden", "true");
    document.body.appendChild(layer);
  }

  let particlesHtml = "";
  if (fx.snow) {
    for (let i = 0; i < 24; i++) {
      const left = (i * 4.2) % 100;
      const delay = (i * 0.45) % 8;
      const dur = 7 + (i % 6);
      particlesHtml += `<span class="xth-fx-snow" style="left:${left}%;animation-delay:-${delay}s;animation-duration:${dur}s;">❄</span>`;
    }
  }
  if (fx.fire) {
    for (let i = 0; i < 20; i++) {
      const left = (i * 5.1) % 100;
      const delay = (i * 0.35) % 6;
      const dur = 4.5 + (i % 4);
      particlesHtml += `<span class="xth-fx-fire" style="left:${left}%;animation-delay:-${delay}s;animation-duration:${dur}s;">🔥</span>`;
    }
  }
  if (fx.iceShards) {
    for (let i = 0; i < 18; i++) {
      const left = (i * 5.5) % 100;
      const delay = (i * 0.5) % 7;
      const dur = 5.5 + (i % 5);
      particlesHtml += `<span class="xth-fx-ice" style="left:${left}%;animation-delay:-${delay}s;animation-duration:${dur}s;">❖</span>`;
    }
  }
  if (fx.year2027) {
    for (let i = 0; i < 16; i++) {
      const left = (i * 6.2) % 100;
      const delay = (i * 0.4) % 7;
      const dur = 6 + (i % 4);
      particlesHtml += `<span class="xth-fx-2027" style="left:${left}%;animation-delay:-${delay}s;animation-duration:${dur}s;">2027✦</span>`;
    }
  }

  layer.innerHTML = particlesHtml;
}

function mountFloatingTransparentDock(activePage) {
  if (document.getElementById("xth-floating-dock")) return;
  const dock = document.createElement("nav");
  dock.id = "xth-floating-dock";
  dock.className = "xth-transparent-dock";
  dock.setAttribute("aria-label", "Quick Navigation Dock");
  dock.innerHTML = `
    <a href="index.html" class="xth-dock-item ${activePage === "index.html" ? "active" : ""}">Home</a>
    <a href="watch.html" class="xth-dock-item ${activePage === "watch.html" ? "active" : ""}">Watch</a>
    <a href="friends.html" class="xth-dock-item ${activePage === "friends.html" ? "active" : ""}">Friends</a>
    <a href="profile.html" class="xth-dock-item ${activePage === "profile.html" ? "active" : ""}">Profile</a>
    <a href="leaderboard.html" class="xth-dock-item ${activePage === "leaderboard.html" ? "active" : ""}">Leaderboard</a>
  `;
  document.body.appendChild(dock);
}

function ensureFavicon() {
  let link = document.querySelector('link[rel="icon"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    link.type = "image/png";
    document.head.appendChild(link);
  }
  link.href = NAV_LOGO_SRC;
}

function renderNavLogoHtml() {
  return `
    <span class="xth-brand-logo">
      <img
        src="${NAV_LOGO_SRC}"
        alt="X Treme HUB"
        onerror="this.parentElement.outerHTML='<span class=&quot;xth-brand-mark&quot;>X</span>';"
      />
    </span>
  `;
}

function renderFooterLogoHtml() {
  return `
    <span class="xth-footer-logo-wrap">
      <img
        src="${FOOTER_LOGO_SRC}"
        alt="X Treme HUB"
        class="xth-footer-logo-img"
        onerror="this.src='${NAV_LOGO_SRC}';"
      />
    </span>
  `;
}

function renderGuestHeadEyeSketchSvg() {
  return `
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="#e4e4e7" stroke-width="1.6" />
      <path d="M7.2 12C8.6 9.8 10.2 8.8 12 8.8C13.8 8.8 15.4 9.8 16.8 12C15.4 14.2 13.8 15.2 12 15.2C10.2 15.2 8.6 14.2 7.2 12Z" stroke="#f59e0b" stroke-width="1.5" stroke-linejoin="round" />
      <circle cx="12" cy="12" r="1.8" fill="#ffffff" />
    </svg>
  `;
}

function render3dNavBadgeSvg(kind) {
  if (kind === "fire") {
    return `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 2c.3 3.4-1.5 5.4-3.4 7.3C8.2 11.2 7 13.1 7 15.6A5 5 0 0 0 12 20.6a5 5 0 0 0 5-5c0-3.2-1.8-5.3-3.5-7.4-.9-1.1-1.7-2.2-2-6.2Z"/></svg>`;
  }
  if (kind === "star") {
    return `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5-4.8-4.6 6.6-.9L12 2.5Z"/></svg>`;
  }
  if (kind === "spark") {
    return `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.3 6.7L21 11l-6.7 2.3L12 20l-2.3-6.7L3 11l6.7-2.3L12 2Z"/></svg>`;
  }
  if (kind === "tv") {
    return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M8 2l4 4 4-4"/></svg>`;
  }
  return `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M5 18h14v2H5v-2Zm1-3h12l1.5-8-4.5 3-3-5-3 5-4.5-3L6 15Z"/></svg>`;
}

export function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_USER_KEY) || "null");
  } catch {
    return null;
  }
}

function getLatest12PMCycleStamp(now = new Date()) {
  const cycle = new Date(now);
  cycle.setHours(12, 0, 0, 0);
  if (now < cycle) {
    cycle.setDate(cycle.getDate() - 1);
  }
  return cycle.toISOString();
}

function enforceDaily12PMGlobalClear() {
  const currentSlot = getLatest12PMCycleStamp();
  const savedSlot = localStorage.getItem(GLOBAL_CLEAR_STAMP_KEY);
  if (savedSlot !== currentSlot) {
    localStorage.setItem(GLOBAL_CLEAR_STAMP_KEY, currentSlot);
    localStorage.setItem(GLOBAL_MSGS_KEY, JSON.stringify([]));
  }
}

function getGlobalMessages() {
  enforceDaily12PMGlobalClear();
  try {
    return JSON.parse(localStorage.getItem(GLOBAL_MSGS_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveGlobalMessages(msgs) {
  enforceDaily12PMGlobalClear();
  localStorage.setItem(GLOBAL_MSGS_KEY, JSON.stringify(msgs));
}

function getAiUsageToday() {
  const today = getTodayKey();
  try {
    const data = JSON.parse(localStorage.getItem(AI_USAGE_KEY) || "{}");
    if (data.date !== today) {
      return { date: today, count: 0 };
    }
    return data;
  } catch {
    return { date: today, count: 0 };
  }
}

function formatMentions(text = "") {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return escaped.replace(/(^|\s)(@[a-zA-Z0-9_.-]+)/g, '$1<span class="mention-tag">$2</span>');
}

function formatTimeShort(isoString) {
  if (!isoString) return "--:--";
  const d = new Date(isoString);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function renderVerifiedBadge(userObj) {
  if (!userObj?.isVerified) return "";
  if (userObj.verifiedUntil && Date.now() > new Date(userObj.verifiedUntil).getTime()) {
    return "";
  }
  return `<span class="badge-verified">${XTH_CONFIG.verification.badgeLabel}</span>`;
}

export function mountShell(activePage = "index.html") {
  handleMaskedRouteOnLoad();
  ensureFavicon();
  applyNewTabLinkPolicy();

  const control = getEffectiveSiteControl();
  if (renderMaintenanceBlockerIfActive(control)) {
    return;
  }

  enforceDaily12PMGlobalClear();
  const lang = getCurrentLanguage();
  const user = getCurrentUser();
  const hasGlobalUnread = localStorage.getItem(UNREAD_GLOBAL_KEY) === "1";
  const hasDmUnread = localStorage.getItem(UNREAD_DM_KEY) === "1";

  if (!document.getElementById("xth-shell-root")) {
    const shellRoot = document.createElement("div");
    shellRoot.id = "xth-shell-root";
    shellRoot.innerHTML = `
      <header class="xth-navbar">
        <a href="index.html" class="xth-brand">
          ${renderNavLogoHtml()}
          <span data-i18n="brandName">X Treme HUB</span>
        </a>

        <nav class="xth-nav-links" aria-label="Primary Navigation">
          <div class="xth-nav-dropdown-wrap" id="xth-trending-dd-wrap">
            <button type="button" id="xth-trending-dd-btn" class="xth-nav-link" aria-expanded="false">
              Trending Now ▾
            </button>
            <div class="xth-nav-dropdown-menu" id="xth-trending-dd-menu" role="menu">
              <a href="movies.html?sort=trending" class="xth-nav-dropdown-item">
                <span class="xth-3d-mini-icon">${render3dNavBadgeSvg("fire")}</span>
                <span>Trending Now</span>
              </a>
              <a href="movies.html?sort=top_rated" class="xth-nav-dropdown-item">
                <span class="xth-3d-mini-icon">${render3dNavBadgeSvg("star")}</span>
                <span>Top Rated</span>
              </a>
              <a href="movies.html?sort=upcoming" class="xth-nav-dropdown-item">
                <span class="xth-3d-mini-icon">${render3dNavBadgeSvg("spark")}</span>
                <span>Upcoming Movies</span>
              </a>
              <a href="movies.html?format=series" class="xth-nav-dropdown-item">
                <span class="xth-3d-mini-icon">${render3dNavBadgeSvg("tv")}</span>
                <span>TV Series</span>
              </a>
              <a href="movies.html?sub=Cartoon" class="xth-nav-dropdown-item">
                <span class="xth-3d-mini-icon">${render3dNavBadgeSvg("spark")}</span>
                <span>Cartoon</span>
              </a>
              <a href="leaderboard.html" class="xth-nav-dropdown-item">
                <span class="xth-3d-mini-icon">${render3dNavBadgeSvg("crown")}</span>
                <span data-i18n="navLeaderboard">Top 100</span>
              </a>
            </div>
          </div>

          <a href="anime.html" class="xth-nav-link ${activePage === "anime.html" ? "active" : ""}" data-i18n="navAnime">Anime</a>
        </nav>

        <div class="xth-nav-actions">
          <button type="button" id="xth-back-btn" class="btn btn-ghost" style="padding:6px 11px;font-size:0.78rem;" title="Go Back">← Back</button>

          <select id="xth-lang-select" aria-label="Language" style="background:var(--bg-elevated);border:1px solid var(--border-subtle);border-radius:999px;padding:7px 12px;font-size:0.82rem;">
            ${XTH_CONFIG.languages.map((l) => `<option value="${l.code}" ${l.code === lang ? "selected" : ""}>${l.native}</option>`).join("")}
          </select>

          <button type="button" id="xth-open-chat-btn" class="btn btn-ghost">
            <span>Chat</span>
            <span class="dot-green" id="shell-chat-dot" style="${hasGlobalUnread || hasDmUnread ? "" : "display:none;"}"></span>
          </button>

          <button type="button" id="xth-open-ai-btn" class="btn btn-ghost" data-i18n="aiSupporter">X Treme AI</button>

          <div id="xth-auth-slot"></div>
        </div>
      </header>

      <aside id="xth-chat-drawer" class="xth-drawer" aria-label="Chat Drawer">
        <div style="padding:14px 16px;border-bottom:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div>
            <div style="font-weight:700;font-size:0.95rem;" data-i18n="globalChat">Global Community</div>
            <div id="xth-last-msg-time" style="font-size:0.75rem;color:var(--text-secondary);">Last message: --:--</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <button type="button" id="xth-toggle-hide-global" class="btn btn-ghost" style="padding:5px 10px;font-size:0.76rem;" data-i18n="hideMessages">Hide Messages</button>
            <button type="button" id="xth-close-chat-drawer" class="btn btn-ghost" style="padding:5px 10px;">✕</button>
          </div>
        </div>

        <div style="padding:10px 14px;display:flex;flex-direction:column;gap:8px;border-bottom:1px solid var(--border-subtle);">
          <div class="chat-item chat-item--admin-support" id="xth-admin-support-bar">
            <div>
              <div style="font-weight:700;font-size:0.86rem;color:var(--accent-gold);">★ <span data-i18n="adminSupport">Admin Support</span></div>
              <div style="font-size:0.73rem;color:var(--text-secondary);">Pinned • Block/Unblock disabled</div>
            </div>
            <span class="btn btn-gold" style="padding:4px 10px;font-size:0.73rem;">Official</span>
          </div>

          <div class="chat-item" id="xth-normal-chat-bar">
            <div>
              <div style="font-weight:600;font-size:0.85rem;color:#93c5fd;">Direct Chats (Blue)</div>
              <div style="font-size:0.73rem;color:var(--text-secondary);">Auto-clears in 14 days • 100 msgs/day</div>
            </div>
            <span class="dot-green" id="drawer-dm-dot" style="${hasDmUnread ? "" : "display:none;"}"></span>
          </div>
        </div>

        <div id="xth-global-messages-list" style="flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;"></div>

        <div id="xth-mention-suggestions" style="display:none;padding:6px 14px;background:var(--bg-elevated);border-top:1px solid var(--border-subtle);font-size:0.78rem;gap:6px;flex-wrap:wrap;"></div>

        <form id="xth-global-chat-form" style="padding:12px 14px;border-top:1px solid var(--border-subtle);display:flex;gap:8px;">
          <input type="text" id="xth-global-input" placeholder="Type message... use @username to mention" style="flex:1;background:var(--bg-elevated);border:1px solid var(--border-subtle);border-radius:999px;padding:9px 14px;font-size:0.85rem;" />
          <button type="submit" class="btn btn-primary" style="padding:8px 14px;">Send</button>
        </form>
      </aside>

      <aside id="xth-ai-drawer" class="xth-drawer" aria-label="X Treme AI Supporter">
        <div style="padding:14px 16px;border-bottom:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:space-between;">
          <div>
            <div style="font-weight:700;font-size:0.95rem;" data-i18n="aiSupporter">X Treme AI</div>
            <div id="xth-ai-quota-status" style="font-size:0.74rem;color:var(--text-secondary);"></div>
          </div>
          <button type="button" id="xth-close-ai-drawer" class="btn btn-ghost" style="padding:5px 10px;">✕</button>
        </div>

        <div style="padding:8px 16px;font-size:0.74rem;color:var(--text-muted);border-bottom:1px solid var(--border-subtle);" data-i18n="aiWordLimitNote">
          Max 60 words per message • 10 messages/day
        </div>

        <div id="xth-ai-messages" style="flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;"></div>

        <form id="xth-ai-form" style="padding:12px 14px;border-top:1px solid var(--border-subtle);display:flex;flex-direction:column;gap:6px;">
          <div style="display:flex;gap:8px;">
            <input type="text" id="xth-ai-input" placeholder="Ask X Treme AI (max 60 words)..." style="flex:1;background:var(--bg-elevated);border:1px solid var(--border-subtle);border-radius:999px;padding:9px 14px;font-size:0.85rem;" />
            <button type="submit" id="xth-ai-submit-btn" class="btn btn-primary" style="padding:8px 14px;">Ask</button>
          </div>
          <div id="xth-ai-word-counter" style="font-size:0.72rem;color:var(--text-secondary);text-align:right;">0 / 60 words</div>
        </form>
      </aside>

      <div id="xth-login-modal" class="xth-modal-backdrop">
        <div class="xth-modal">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <h3 style="font-size:1.1rem;" data-i18n="signInGoogle">Continue with Google</h3>
            <button type="button" id="xth-close-login-modal" class="btn btn-ghost" style="padding:4px 10px;">✕</button>
          </div>
          <p style="font-size:0.88rem;color:var(--text-secondary);margin-bottom:18px;" data-i18n="guestNotice">
            Guest mode active: browse and watch anytime. Sign in with Google for chats, friends, library, and X Treme AI.
          </p>
          <div style="display:flex;gap:10px;justify-content:flex-end;">
            <button type="button" id="xth-demo-google-login" class="btn btn-primary" data-i18n="signInGoogle">Continue with Google</button>
          </div>
        </div>
      </div>

      <div id="xth-welcome-modal" class="xth-modal-backdrop">
        <div class="xth-modal" style="text-align:center;">
          <img id="xth-welcome-dp" src="${XTH_CONFIG.brand.defaultAvatarFallback}" alt="Google DP" style="width:68px;height:68px;border-radius:50%;margin:0 auto 12px;border:2px solid var(--border-strong);object-fit:cover;" />
          <h3 style="font-size:1.2rem;margin-bottom:6px;" data-i18n="welcomeTitle">Welcome to X Treme HUB</h3>
          <p id="xth-welcome-user-name" style="font-size:0.9rem;color:var(--accent-gold);font-weight:600;margin-bottom:8px;"></p>
          <p style="font-size:0.85rem;color:var(--text-secondary);margin-bottom:18px;" data-i18n="welcomeMessage">
            Step into the monochrome cinema &amp; community hub.
          </p>
          <button type="button" id="xth-close-welcome-modal" class="btn btn-primary">Enter X Treme HUB</button>
        </div>
      </div>
    `;
    document.body.prepend(shellRoot);
  }

  renderAuthButton(user);
  applyTranslations(lang);
  bindShellEvents();
  renderGlobalChat();
  updateAiQuotaUI();
  renderAnnouncementBanner(control);
  renderAdminEffectsLayer(control);
  mountFloatingTransparentDock(activePage);
  mountSiteFooter();
}

export function initShell(opts = {}) {
  const pageKey = opts.activePage ? `${opts.activePage}.html` : "index.html";
  mountShell(pageKey);
}

function renderAuthButton(user) {
  const slot = document.getElementById("xth-auth-slot");
  if (!slot) return;

  if (!user) {
    slot.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;">
        <button type="button" id="xth-nav-login-btn" class="btn btn-primary" data-i18n="signInGoogle">Continue with Google</button>
        <button type="button" id="xth-guest-circle-btn" class="xth-circle-avatar-btn" title="Guest Account — Sign in or view profile" aria-label="Guest Profile Sketch">
          ${renderGuestHeadEyeSketchSvg()}
        </button>
      </div>
    `;
    document.getElementById("xth-nav-login-btn")?.addEventListener("click", openLoginModal);
    document.getElementById("xth-guest-circle-btn")?.addEventListener("click", openLoginModal);
  } else {
    const dp = user.photoURL || XTH_CONFIG.brand.defaultAvatarFallback;
    slot.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;min-width:0;">
        <a href="profile.html" class="xth-circle-avatar-btn" title="${user.name} — Open Profile">
          <img src="${dp}" alt="${user.name}" />
        </a>
        <span style="font-size:0.82rem;font-weight:600;max-width:110px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${user.name}</span>
        ${renderVerifiedBadge(user)}
        <button type="button" id="xth-nav-logout-btn" class="btn btn-ghost" style="padding:6px 11px;font-size:0.78rem;flex-shrink:0;" data-i18n="signOut">Sign Out</button>
      </div>
    `;
    document.getElementById("xth-nav-logout-btn")?.addEventListener("click", () => {
      localStorage.removeItem(SESSION_USER_KEY);
      window.location.reload();
    });
  }
}

export function openLoginModal() {
  document.getElementById("xth-login-modal")?.classList.add("open");
}

function closeLoginModal() {
  document.getElementById("xth-login-modal")?.classList.remove("open");
}

export function requireAuthOrPrompt(onAuthenticatedOrAction) {
  const user = getCurrentUser();
  if (user) {
    if (typeof onAuthenticatedOrAction === "function") {
      onAuthenticatedOrAction(user);
    }
    return true;
  }
  if (typeof onAuthenticatedOrAction === "string") {
    showToast(`Sign in with Google to ${onAuthenticatedOrAction}`);
  }
  openLoginModal();
  return false;
}

function showWelcomePopupIfNeeded(user) {
  const key = `${WELCOME_SEEN_PREFIX}${user.uid}`;
  if (sessionStorage.getItem(key) === "1") return;
  sessionStorage.setItem(key, "1");

  const dpEl = document.getElementById("xth-welcome-dp");
  const nameEl = document.getElementById("xth-welcome-user-name");
  if (dpEl) dpEl.src = user.photoURL || XTH_CONFIG.brand.defaultAvatarFallback;
  if (nameEl) nameEl.textContent = `${user.name} (${user.email})`;
  document.getElementById("xth-welcome-modal")?.classList.add("open");
}

function completeGoogleSignIn(profile) {
  const userRecord = {
    uid: profile.uid || `u_${Date.now()}`,
    name: profile.name || "Member",
    handle: profile.handle || `@${(profile.name || "member").toLowerCase().replace(/\s+/g, "_")}`,
    email: profile.email || "member@gmail.com",
    photoURL: profile.photoURL || XTH_CONFIG.brand.defaultAvatarFallback,
    isVerified: Boolean(profile.isVerified),
    verifiedUntil: profile.verifiedUntil || null,
    joinedGlobalCommunity: true
  };

  localStorage.setItem(SESSION_USER_KEY, JSON.stringify(userRecord));
  closeLoginModal();
  renderAuthButton(userRecord);
  showWelcomePopupIfNeeded(userRecord);
  renderGlobalChat();
}

function renderGlobalChat() {
  const listEl = document.getElementById("xth-global-messages-list");
  const lastTimeEl = document.getElementById("xth-last-msg-time");
  const hideBtn = document.getElementById("xth-toggle-hide-global");
  if (!listEl) return;

  const msgs = getGlobalMessages();
  const isHidden = localStorage.getItem(HIDE_GLOBAL_KEY) === "1";

  if (hideBtn) {
    hideBtn.textContent = isHidden ? t("showMessages") : t("hideMessages");
  }

  if (lastTimeEl) {
    const latest = msgs[msgs.length - 1];
    lastTimeEl.textContent = `${t("lastMessageAt")}: ${latest ? formatTimeShort(latest.createdAt) : "--:--"} (Clears 12:00 PM)`;
  }

  if (isHidden) {
    listEl.innerHTML = `<div style="padding:24px;text-align:center;color:var(--text-secondary);font-size:0.84rem;">Global messages hidden. Click "${t("showMessages")}" to view.</div>`;
    return;
  }

  if (!msgs.length) {
    listEl.innerHTML = `<div style="padding:24px;text-align:center;color:var(--text-muted);font-size:0.84rem;">No messages since 12:00 PM reset. Start the conversation!</div>`;
    return;
  }

  listEl.innerHTML = msgs
    .map((m) => {
      const bubbleClass = m.isAdmin ? "msg-bubble msg-bubble--gold" : "msg-bubble msg-bubble--blue";
      return `
        <div class="${bubbleClass}">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;font-size:0.76rem;">
            <img src="${m.photoURL || XTH_CONFIG.brand.defaultAvatarFallback}" alt="${m.senderName}" style="width:18px;height:18px;border-radius:50%;object-fit:cover;" />
            <strong style="color:${m.isAdmin ? "var(--accent-gold)" : "#93c5fd"};">${m.senderName}</strong>
            <span style="color:var(--text-muted);">${m.handle || ""}</span>
            ${renderVerifiedBadge(m)}
            <span style="margin-left:auto;color:var(--text-muted);font-size:0.7rem;">${formatTimeShort(m.createdAt)}</span>
          </div>
          <div style="font-size:0.86rem;">${formatMentions(m.text)}</div>
        </div>
      `;
    })
    .join("");

  listEl.scrollTop = listEl.scrollHeight;
}

function updateAiQuotaUI() {
  const quotaEl = document.getElementById("xth-ai-quota-status");
  if (!quotaEl) return;
  const usage = getAiUsageToday();
  const remaining = Math.max(0, XTH_CONFIG.aiLimits.dailyMessageLimit - usage.count);
  quotaEl.textContent = `${t("aiQuotaLabel")}: ${remaining} / ${XTH_CONFIG.aiLimits.dailyMessageLimit}`;
}

function bindShellEvents() {
  if (bindShellEvents._bound) return;
  bindShellEvents._bound = true;

  const chatDrawer = document.getElementById("xth-chat-drawer");
  const aiDrawer = document.getElementById("xth-ai-drawer");
  const ddWrap = document.getElementById("xth-trending-dd-wrap");
  const ddBtn = document.getElementById("xth-trending-dd-btn");
  const ddMenu = document.getElementById("xth-trending-dd-menu");

  ddBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = ddWrap?.classList.toggle("open");
    ddBtn.setAttribute("aria-expanded", isOpen ? "true" : "false");
    if (isOpen) positionMobileDropdown(ddBtn, ddMenu);
  });

  document.addEventListener("click", (e) => {
    if (ddWrap && !ddWrap.contains(e.target)) {
      ddWrap.classList.remove("open");
      ddBtn?.setAttribute("aria-expanded", "false");
    }
  });

  document.getElementById("xth-back-btn")?.addEventListener("click", () => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.location.href = "index.html";
    }
  });

  document.getElementById("xth-lang-select")?.addEventListener("change", (e) => {
    setLanguage(e.target.value);
    renderGlobalChat();
    updateAiQuotaUI();
  });

  document.getElementById("xth-open-chat-btn")?.addEventListener("click", () => {
    requireAuthOrPrompt(() => {
      aiDrawer?.classList.remove("open");
      chatDrawer?.classList.toggle("open");
      localStorage.setItem(UNREAD_GLOBAL_KEY, "0");
      localStorage.setItem(UNREAD_DM_KEY, "0");
      const navDot = document.getElementById("nav-dm-dot");
      const shellDot = document.getElementById("shell-chat-dot");
      const drawerDot = document.getElementById("drawer-dm-dot");
      if (navDot) navDot.style.display = "none";
      if (shellDot) shellDot.style.display = "none";
      if (drawerDot) drawerDot.style.display = "none";
      renderGlobalChat();
    });
  });

  document.getElementById("xth-close-chat-drawer")?.addEventListener("click", () => {
    chatDrawer?.classList.remove("open");
  });

  document.getElementById("xth-open-ai-btn")?.addEventListener("click", () => {
    requireAuthOrPrompt(() => {
      chatDrawer?.classList.remove("open");
      aiDrawer?.classList.toggle("open");
      updateAiQuotaUI();
    });
  });

  document.getElementById("xth-close-ai-drawer")?.addEventListener("click", () => {
    aiDrawer?.classList.remove("open");
  });

  document.getElementById("xth-toggle-hide-global")?.addEventListener("click", () => {
    const next = localStorage.getItem(HIDE_GLOBAL_KEY) === "1" ? "0" : "1";
    localStorage.setItem(HIDE_GLOBAL_KEY, next);
    renderGlobalChat();
  });

  const globalInput = document.getElementById("xth-global-input");
  const mentionBox = document.getElementById("xth-mention-suggestions");
  const sampleMembers = ["@admin_support", "@cinema_pro", "@anime_otaku", "@noir_watcher"];

  globalInput?.addEventListener("input", () => {
    const val = globalInput.value;
    const match = val.match(/@([a-zA-Z0-9_]*)$/);
    if (!match || !mentionBox) {
      if (mentionBox) mentionBox.style.display = "none";
      return;
    }
    const query = match[1].toLowerCase();
    const matches = sampleMembers.filter((m) => m.toLowerCase().includes(`@${query}`));
    if (!matches.length) {
      mentionBox.style.display = "none";
      return;
    }
    mentionBox.style.display = "flex";
    mentionBox.innerHTML = matches
      .map((tag) => `<button type="button" class="btn btn-blue" style="padding:3px 9px;font-size:0.74rem;" data-mention="${tag}">${tag}</button>`)
      .join("");

    mentionBox.querySelectorAll("[data-mention]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tag = btn.getAttribute("data-mention");
        globalInput.value = val.replace(/@([a-zA-Z0-9_]*)$/, `${tag} `);
        mentionBox.style.display = "none";
        globalInput.focus();
      });
    });
  });

  document.getElementById("xth-global-chat-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    requireAuthOrPrompt((user) => {
      const text = (globalInput?.value || "").trim();
      if (!text) return;
      const msgs = getGlobalMessages();
      msgs.push({
        id: `gm_${Date.now()}`,
        senderUid: user.uid,
        senderName: user.name,
        handle: user.handle,
        photoURL: user.photoURL,
        isVerified: user.isVerified,
        verifiedUntil: user.verifiedUntil,
        isAdmin: false,
        text,
        createdAt: new Date().toISOString()
      });
      saveGlobalMessages(msgs);
      if (globalInput) globalInput.value = "";
      if (mentionBox) mentionBox.style.display = "none";
      renderGlobalChat();
    });
  });

  const aiInput = document.getElementById("xth-ai-input");
  const wordCounter = document.getElementById("xth-ai-word-counter");
  const aiSubmitBtn = document.getElementById("xth-ai-submit-btn");

  aiInput?.addEventListener("input", () => {
    const words = countWords(aiInput.value);
    if (wordCounter) {
      wordCounter.textContent = `${words} / ${XTH_CONFIG.aiLimits.maxWordsPerMessage} words`;
      wordCounter.style.color = words > XTH_CONFIG.aiLimits.maxWordsPerMessage ? "var(--danger)" : "var(--text-secondary)";
    }
  });

  document.getElementById("xth-ai-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    requireAuthOrPrompt(async () => {
      const promptText = (aiInput?.value || "").trim();
      if (!promptText) return;

      const wordCount = countWords(promptText);
      if (wordCount > XTH_CONFIG.aiLimits.maxWordsPerMessage) {
        alert(`Limit exceeded: maximum ${XTH_CONFIG.aiLimits.maxWordsPerMessage} words per AI message.`);
        return;
      }

      const aiFeed = document.getElementById("xth-ai-messages");
      const cappedWords = promptText
        .split(/\s+/)
        .slice(0, XTH_CONFIG.aiLimits.maxWordsPerMessage)
        .join(" ");

      if (aiSubmitBtn) {
        aiSubmitBtn.disabled = true;
        aiSubmitBtn.textContent = "...";
      }

      try {
        const result = await askXtremeAiSequential(cappedWords);
        updateAiQuotaUI();

        if (aiFeed) {
          aiFeed.innerHTML += `
            <div class="msg-bubble msg-bubble--blue" style="align-self:flex-end;">
              <div style="font-size:0.84rem;">${cappedWords}</div>
            </div>
            <div class="msg-bubble msg-bubble--gold" style="align-self:flex-start;">
              <div style="font-size:0.72rem;color:var(--accent-gold);margin-bottom:2px;">X Treme AI (${result.remainingToday} left today)</div>
              <div style="font-size:0.84rem;">${result.reply}</div>
            </div>
          `;
          aiFeed.scrollTop = aiFeed.scrollHeight;
        }

        if (aiInput) aiInput.value = "";
        if (wordCounter) {
          wordCounter.textContent = `0 / ${XTH_CONFIG.aiLimits.maxWordsPerMessage} words`;
          wordCounter.style.color = "var(--text-secondary)";
        }
      } catch (err) {
        alert(err.message);
      } finally {
        if (aiSubmitBtn) {
          aiSubmitBtn.disabled = false;
          aiSubmitBtn.textContent = "Ask";
        }
      }
    });
  });

  document.getElementById("xth-close-login-modal")?.addEventListener("click", closeLoginModal);
  document.getElementById("xth-close-welcome-modal")?.addEventListener("click", () => {
    document.getElementById("xth-welcome-modal")?.classList.remove("open");
  });

  document.getElementById("xth-demo-google-login")?.addEventListener("click", () => {
    completeGoogleSignIn({
      uid: "google_user_001",
      name: "Kusal Perera",
      handle: "@kusal_xth",
      email: "kusal.perera@gmail.com",
      photoURL: "https://api.dicebear.com/9.x/avataaars/svg?seed=Kusal",
      isVerified: false,
      verifiedUntil: null
    });
  });
}

export function renderMediaCardHtml(item, buildWatchUrlFn) {
  const yearBadge = item.year ? `<span class="ribbon-year">${item.year}</span>` : "";
  const seriesLabel =
    item.seriesBadge ||
    (item.isCompleted ? "COMPLETED" : item.episodes ? `EP ${item.episodes}` : "");
  const redRibbon = seriesLabel
    ? `<span class="ribbon-series-red">${seriesLabel}</span>`
    : "";

  return `
    <a href="${buildWatchUrlFn(item)}" class="media-card" title="${item.title}">
      <div class="media-card-poster-wrap">
        ${yearBadge}
        ${redRibbon}
        <img src="${item.poster}" alt="${item.title}" class="media-card-poster" loading="lazy" />
        <div class="media-card-hover-title">${item.title}</div>
      </div>
      <div class="media-card-body">
        <div class="media-card-title">${item.title}</div>
        <div class="media-card-meta">
          <span>${item.category || "Media"} • ${item.year || ""}</span>
          <span class="xth-imdb-pill">★ IMDb ${item.rating || "8.5"}</span>
        </div>
      </div>
    </a>
  `;
}

export function mountSiteFooter() {
  if (document.getElementById("xth-site-footer")) return;
  const footer = document.createElement("footer");
  footer.id = "xth-site-footer";
  footer.className = "xth-footer";
  footer.innerHTML = `
    <div class="xth-footer-inner">
      <div>
        <div class="xth-brand" style="margin-bottom:12px;">
          ${renderFooterLogoHtml()}
          <span>X Treme HUB</span>
        </div>
        <p>
          X Treme HUB is a cinema, Sinhala subtitles, anime, and global community platform built for fast browsing, quality mirrors, and real-time discussions.
        </p>
      </div>

      <div>
        <div class="xth-footer-heading">Legal &amp; Help</div>
        <div class="xth-footer-links">
          <a href="support.html">Support Center</a>
          <a href="terms.html">Terms &amp; Conditions</a>
          <a href="friends.html">Admin Support Thread</a>
        </div>
      </div>

      <div>
        <div class="xth-footer-heading">Contact Emails</div>
        <div class="xth-footer-links">
          <a href="mailto:support@xtremehub.lk">support@xtremehub.lk</a>
          <a href="mailto:admin@xtremehub.lk">admin@xtremehub.lk</a>
        </div>
      </div>

      <div>
        <div class="xth-footer-heading">Social Media</div>
        <p style="margin-bottom:8px;">Follow X Treme HUB channels:</p>
        <div class="xth-social-row">
          <a href="https://youtube.com" target="_blank" rel="noopener noreferrer" class="xth-social-3d xth-social-3d--yt" aria-label="YouTube">
            <span class="xth-social-badge">▶</span>
            <span>YouTube</span>
          </a>
          <a href="https://telegram.org" target="_blank" rel="noopener noreferrer" class="xth-social-3d xth-social-3d--tg" aria-label="Telegram">
            <span class="xth-social-badge">✈</span>
            <span>Telegram</span>
          </a>
          <a href="https://discord.com" target="_blank" rel="noopener noreferrer" class="xth-social-3d xth-social-3d--dc" aria-label="Discord">
            <span class="xth-social-badge">💬</span>
            <span>Discord</span>
          </a>
          <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" class="xth-social-3d xth-social-3d--ig" aria-label="Instagram">
            <span class="xth-social-badge">◎</span>
            <span>Instagram</span>
          </a>
        </div>
      </div>
    </div>

    <div class="xth-footer-bottom">
      <span>© ${new Date().getFullYear()} X Treme HUB. All rights reserved.</span>
      <span>Cinema &amp; Community Hub</span>
    </div>
  `;
  document.body.appendChild(footer);
}
