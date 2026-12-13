/**
 * X Treme HUB - Shared Shell
 * Top Navigation with 3D Dropdown & Circle Profile Slot,
 * Global + Private + Admin Support Chat Drawer, X Treme AI Drawer,
 * Auth Modal, Account Modal, Site Control (Admin), Transparent Bottom Dock & Footer.
 */

import { XTH_CONFIG, countWords } from "./config.js";
import {
  askXtremeAiSequential,
  getFirebaseConfigStatus,
  generateMaskedRouteUrl,
  resolveMaskedRouteToken,
  getMostWatchedFilms
} from "./media-api.js";

const AUTH_STORAGE_KEY = "xth_session_user_v1";
const XP_STORAGE_KEY = "xth_user_xp_v1";
const FRIENDS_STORAGE_KEY = "xth_friends_v1";
const BLOCKED_STORAGE_KEY = "xth_blocked_users_v1";
const CHAT_HISTORY_KEY = "xth_chat_messages_v1";
const SITE_CONTROL_STORAGE_KEY = "xth_admin_site_control_v1";
const ACTIVE_USERS_TRACK_KEY = "xth_active_members_v1";
const LOGO_ASSET_URL = "assets/xtreme-logo.png";

function getSiteControl() {
  try {
    const saved = JSON.parse(localStorage.getItem(SITE_CONTROL_STORAGE_KEY) || "null");
    return {
      ...XTH_CONFIG.siteControl,
      ...(saved || {}),
      effects: {
        ...XTH_CONFIG.siteControl.effects,
        ...(saved?.effects || {})
      }
    };
  } catch {
    return { ...XTH_CONFIG.siteControl };
  }
}

function saveSiteControl(nextObj) {
  localStorage.setItem(SITE_CONTROL_STORAGE_KEY, JSON.stringify(nextObj));
}

function resolveCurrentRouteTokenIfAny() {
  try {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("r");
    if (!token) return;
    const target = resolveMaskedRouteToken(token);
    if (target && target.endsWith(".html") && !window.location.pathname.endsWith("/" + target)) {
      window.location.replace(target);
    }
  } catch {}
}

resolveCurrentRouteTokenIfAny();

export function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || "null");
  } catch {
    return null;
  }
}

export function isAdminUser(user = getCurrentUser()) {
  if (!user) return false;
  const adminEmails = (XTH_CONFIG.firebase?.adminEmails || []).map((e) => e.toLowerCase());
  return Boolean(
    user.role === "admin" ||
      user.isAdmin ||
      (user.email && adminEmails.includes(String(user.email).toLowerCase()))
  );
}

function setCurrentUser(userObj) {
  if (userObj) {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(userObj));
    touchMemberActivity(userObj);
  } else {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  }
  window.dispatchEvent(new CustomEvent("xth:auth-changed", { detail: userObj }));
}

function touchMemberActivity(userObj) {
  if (!userObj?.name) return;
  try {
    const list = JSON.parse(localStorage.getItem(ACTIVE_USERS_TRACK_KEY) || "[]");
    const idx = list.findIndex((u) => u.name === userObj.name);
    const entry = {
      name: userObj.name,
      verified: Boolean(userObj.verified),
      lastActiveAt: Date.now()
    };
    if (idx >= 0) list[idx] = { ...list[idx], ...entry };
    else list.push(entry);
    localStorage.setItem(ACTIVE_USERS_TRACK_KEY, JSON.stringify(list.slice(0, 60)));
  } catch {}
}

export function getUserXp() {
  return Number(localStorage.getItem(XP_STORAGE_KEY) || 120);
}

export function addXp(points, reason = "") {
  if (!getCurrentUser()) return getUserXp();
  const next = getUserXp() + Number(points || 0);
  localStorage.setItem(XP_STORAGE_KEY, String(next));
  window.dispatchEvent(new CustomEvent("xth:xp-changed", { detail: { xp: next, reason } }));
  return next;
}

export function getTopMembersByXp(limit = 3) {
  const me = getCurrentUser();
  const myXp = getUserXp();
  const basePool = [
    { name: "Kavinda", xp: 640, verified: true },
    { name: "Nethmi", xp: 590, verified: true },
    { name: "Roshan", xp: 510, verified: false },
    { name: "Tharindu", xp: 430, verified: true }
  ];
  if (me?.name) {
    const existingIdx = basePool.findIndex((u) => u.name.toLowerCase() === me.name.toLowerCase());
    if (existingIdx >= 0) {
      basePool[existingIdx] = {
        ...basePool[existingIdx],
        xp: Math.max(basePool[existingIdx].xp, myXp),
        verified: Boolean(me.verified || basePool[existingIdx].verified)
      };
    } else {
      basePool.push({
        name: me.name,
        xp: myXp,
        verified: Boolean(me.verified)
      });
    }
  }
  return basePool.sort((a, b) => b.xp - a.xp).slice(0, limit);
}

export function showToast(message, duration = 2800) {
  let toast = document.getElementById("xth-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "xth-toast";
    toast.style.cssText = `
      position:fixed;bottom:78px;left:50%;transform:translateX(-50%) translateY(16px);
      background:#ffffff;color:#050505;padding:10px 18px;border-radius:999px;
      font-weight:750;font-size:0.84rem;z-index:2000;opacity:0;
      transition:all 0.24s ease;pointer-events:none;box-shadow:0 10px 28px rgba(0,0,0,0.65);
    `;
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.style.opacity = "1";
  toast.style.transform = "translateX(-50%) translateY(0)";
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(-50%) translateY(16px)";
  }, duration);
}

export function requireAuthOrPrompt(featureLabel = "use this feature") {
  if (getCurrentUser()) return true;
  showToast(`Sign in required to ${featureLabel}`);
  openAuthModal("signin");
  return false;
}

function getFriends() {
  try {
    return JSON.parse(localStorage.getItem(FRIENDS_STORAGE_KEY) || '["Kavinda","Nethmi"]');
  } catch {
    return ["Kavinda", "Nethmi"];
  }
}

function setFriends(arr) {
  localStorage.setItem(FRIENDS_STORAGE_KEY, JSON.stringify(arr));
}

function getBlockedUsers() {
  try {
    return JSON.parse(localStorage.getItem(BLOCKED_STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function setBlockedUsers(arr) {
  localStorage.setItem(BLOCKED_STORAGE_KEY, JSON.stringify(arr));
}

function getChatStore() {
  try {
    return JSON.parse(
      localStorage.getItem(CHAT_HISTORY_KEY) ||
        JSON.stringify({
          global: [
            {
              id: "m1",
              sender: "Admin Support",
              isAdminSupport: true,
              verified: true,
              text: "Welcome to X Treme HUB Global Chat! Type @ to mention members.",
              time: "10:00"
            },
            {
              id: "m2",
              sender: "Kavinda",
              isAdminSupport: false,
              verified: true,
              text: "Hey @Nethmi did you check the latest Sinhala sub & 2K releases?",
              time: "10:04"
            }
          ],
          privateThreads: {
            admin_support: [
              {
                id: "as1",
                sender: "Admin Support",
                isAdminSupport: true,
                verified: true,
                text: "Admin Support channel active. How can we help you today?",
                time: "09:30"
              }
            ],
            Kavinda: [
              {
                id: "p1",
                sender: "Kavinda",
                isAdminSupport: false,
                verified: true,
                text: "Yo! Ready for tonight's watch party?",
                time: "10:05"
              }
            ]
          },
          unread: {
            global: 1,
            admin_support: 1,
            Kavinda: 1
          }
        })
    );
  } catch {
    return { global: [], privateThreads: { admin_support: [] }, unread: {} };
  }
}

function saveChatStore(store) {
  localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(store));
}

function formatMentions(text) {
  return text.replace(/(@[A-Za-z0-9_]+)/g, '<span class="mention-tag">$1</span>');
}

function renderNavbar(activePage) {
  const host = document.getElementById("xth-navbar-root");
  if (!host) return;

  const user = getCurrentUser();
  const isAdmin = isAdminUser(user);
  const chatStore = getChatStore();
  const totalUnread = Object.values(chatStore.unread || {}).reduce((a, b) => a + Number(b || 0), 0);

  const navItems = [
    { id: "home", label: "Home", href: "index.html" },
    { id: "movies", label: "Movies", href: "movies.html" },
    { id: "anime", label: "Anime", href: "anime.html" },
    { id: "watch", label: "Watch", href: "watch.html" },
    { id: "account", label: "Account", href: "#account" }
  ];

  const profileAvatarSrc =
    user?.avatar ||
    `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(user?.name || "Guest")}`;

  host.innerHTML = `
    <nav class="xth-navbar" aria-label="Primary Navigation">
      <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;min-width:0;">
        <a href="index.html" class="xth-brand">
          <span class="xth-brand-logo"><img src="${LOGO_ASSET_URL}" alt="X Treme HUB Logo" onerror="this.parentElement.outerHTML='<span class=\\'xth-brand-mark\\'>X</span>'" /></span>
          <span>X TREME HUB</span>
        </a>

        <div class="xth-nav-links">
          ${navItems
            .map((item) => {
              if (item.id === "account") {
                return `
                  <div class="xth-nav-dropdown-wrap" id="xthAccountDropdownWrap">
                    <button type="button" class="xth-nav-link ${activePage === "account" ? "active" : ""}" id="xthAccountMenuBtn">
                      Account ▾
                    </button>
                    <div class="xth-nav-dropdown-menu" id="xthAccountDropdownMenu">
                      <button type="button" class="xth-nav-dropdown-item" data-acc-action="profile">
                        <span class="xth-3d-mini-icon">👤</span>
                        <span>Profile & Stats</span>
                      </button>
                      <button type="button" class="xth-nav-dropdown-item" data-acc-action="wishlist">
                        <span class="xth-3d-mini-icon">✦</span>
                        <span>Wishlist</span>
                      </button>
                      <button type="button" class="xth-nav-dropdown-item" data-acc-action="playlist">
                        <span class="xth-3d-mini-icon">▶</span>
                        <span>Watch Playlist</span>
                      </button>
                      <button type="button" class="xth-nav-dropdown-item" data-acc-action="friends">
                        <span class="xth-3d-mini-icon">◈</span>
                        <span>Friends</span>
                      </button>
                      ${
                        isAdmin
                          ? `<button type="button" class="xth-nav-dropdown-item" data-acc-action="sitecontrol">
                              <span class="xth-3d-mini-icon">⚙</span>
                              <span>Site Control (Admin)</span>
                            </button>`
                          : ""
                      }
                    </div>
                  </div>
                `;
              }
              return `<a href="${item.href}" class="xth-nav-link ${activePage === item.id ? "active" : ""}">${item.label}</a>`;
            })
            .join("")}
        </div>
      </div>

      <div class="xth-nav-actions">
        <button id="xthOpenAiBtn" class="btn btn-gold" title="X Treme AI (10/day, 60 words)">
          ✦ X Treme AI
        </button>

        <button id="xthOpenChatBtn" class="btn btn-ghost" title="Global, Private & Admin Support Chat">
          💬 Chat
          ${totalUnread > 0 ? `<span class="dot-green" id="xthNavUnreadDot"></span>` : `<span id="xthNavUnreadDot"></span>`}
        </button>

        ${
          user
            ? `
              <button type="button" class="xth-circle-avatar-btn" id="xthOpenAccountBtn" title="${user.name} — Account & XP">
                <img src="${profileAvatarSrc}" alt="${user.name}" />
              </button>
              <button id="xthLogoutBtn" class="btn btn-ghost">Sign Out</button>
            `
            : `
              <button type="button" class="xth-circle-avatar-btn" id="xthOpenGuestAccountBtn" title="Guest Profile">
                <img src="https://api.dicebear.com/9.x/initials/svg?seed=Guest" alt="Guest" />
              </button>
              <button id="xthOpenAuthBtn" class="btn btn-primary">Sign In</button>
            `
        }
      </div>
    </nav>
  `;

  const ddWrap = document.getElementById("xthAccountDropdownWrap");
  const ddBtn = document.getElementById("xthAccountMenuBtn");
  ddBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    ddWrap?.classList.toggle("open");
  });
  document.addEventListener("click", (e) => {
    if (ddWrap && !ddWrap.contains(e.target)) {
      ddWrap.classList.remove("open");
    }
  });

  document.querySelectorAll("[data-acc-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      ddWrap?.classList.remove("open");
      const act = btn.dataset.accAction;
      if (!requireAuthOrPrompt("open Account features")) return;
      if (act === "sitecontrol" && isAdmin) {
        openSiteControlModal();
      } else {
        openAccountModal(act || "profile");
      }
    });
  });

  document.getElementById("xthOpenAiBtn")?.addEventListener("click", () => {
    if (!requireAuthOrPrompt("chat with X Treme AI")) return;
    openDrawer("ai");
  });

  document.getElementById("xthOpenChatBtn")?.addEventListener("click", () => {
    if (!requireAuthOrPrompt("open Chat")) return;
    openDrawer("chat");
  });

  document.getElementById("xthOpenAuthBtn")?.addEventListener("click", () => openAuthModal("signin"));
  document.getElementById("xthOpenGuestAccountBtn")?.addEventListener("click", () => openAuthModal("signin"));
  document.getElementById("xthOpenAccountBtn")?.addEventListener("click", () => openAccountModal("profile"));
  document.getElementById("xthLogoutBtn")?.addEventListener("click", () => {
    setCurrentUser(null);
    showToast("Signed out");
    renderNavbar(activePage);
  });
}

function ensureDrawersAndModals() {
  if (!document.getElementById("xth-chat-drawer")) {
    const chatDrawer = document.createElement("aside");
    chatDrawer.id = "xth-chat-drawer";
    chatDrawer.className = "xth-drawer";
    chatDrawer.innerHTML = `
      <div style="padding:16px;border-bottom:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:space-between;">
        <div>
          <div style="font-weight:800;font-size:0.98rem;">X Treme HUB Messenger</div>
          <div style="font-size:0.74rem;color:var(--text-secondary);">Gold = Admin Support • Blue = Direct Chats • @Mention</div>
        </div>
        <button id="xthCloseChatDrawer" class="btn btn-ghost">✕</button>
      </div>

      <div style="display:flex;gap:8px;padding:10px 16px;border-bottom:1px solid var(--border-subtle);">
        <button id="tabGlobalChat" class="btn btn-primary" style="padding:6px 12px;font-size:0.78rem;">Global Chat</button>
        <button id="tabPrivateChats" class="btn btn-ghost" style="padding:6px 12px;font-size:0.78rem;">Private & Support</button>
      </div>

      <div id="chatThreadList" style="padding:12px 16px;display:flex;flex-direction:column;gap:8px;max-height:190px;overflow-y:auto;border-bottom:1px solid var(--border-subtle);"></div>

      <div id="chatMessagesArea" style="flex:1;padding:14px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:10px;position:relative;"></div>

      <div id="mentionSuggestions" style="display:none;padding:6px 16px;background:var(--bg-elevated);border-top:1px solid var(--border-subtle);gap:6px;flex-wrap:wrap;"></div>

      <form id="chatSendForm" style="padding:12px 16px;border-top:1px solid var(--border-subtle);display:flex;gap:8px;">
        <input id="chatMessageInput" type="text" placeholder="Message (@ to mention)..." style="flex:1;padding:9px 14px;border-radius:var(--radius-pill);background:var(--bg-elevated);border:1px solid var(--border-subtle);" />
        <button type="submit" class="btn btn-primary">Send</button>
      </form>
    `;
    document.body.appendChild(chatDrawer);
  }

  if (!document.getElementById("xth-ai-drawer")) {
    const aiDrawer = document.createElement("aside");
    aiDrawer.id = "xth-ai-drawer";
    aiDrawer.className = "xth-drawer";
    aiDrawer.innerHTML = `
      <div style="padding:16px;border-bottom:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:space-between;">
        <div>
          <div style="font-weight:800;font-size:0.98rem;color:var(--accent-gold);">✦ X Treme AI</div>
          <div style="font-size:0.74rem;color:var(--text-secondary);">10 messages/day • Max 60 words/msg • Sequential Fallback</div>
        </div>
        <button id="xthCloseAiDrawer" class="btn btn-ghost">✕</button>
      </div>

      <div id="aiMessagesArea" style="flex:1;padding:14px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:10px;">
        <div class="msg-bubble msg-bubble--gold">
          Ask me for movie, Sinhala sub, or anime recommendations! (Max 60 words per message, 10 per day.)
        </div>
      </div>

      <form id="aiSendForm" style="padding:12px 16px;border-top:1px solid var(--border-subtle);display:flex;gap:8px;">
        <input id="aiPromptInput" type="text" placeholder="Ask X Treme AI (up to 60 words)..." style="flex:1;padding:9px 14px;border-radius:var(--radius-pill);background:var(--bg-elevated);border:1px solid var(--border-subtle);" />
        <button type="submit" class="btn btn-gold">Ask</button>
      </form>
    `;
    document.body.appendChild(aiDrawer);
  }

  if (!document.getElementById("xth-modal-backdrop")) {
    const modalBackdrop = document.createElement("div");
    modalBackdrop.id = "xth-modal-backdrop";
    modalBackdrop.className = "xth-modal-backdrop";
    modalBackdrop.innerHTML = `<div class="xth-modal" id="xth-modal-card"></div>`;
    document.body.appendChild(modalBackdrop);

    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
  }

  bindChatAndAiEvents();
}

let activeChatChannel = "global";
let activePrivatePeer = "admin_support";

export function openDrawer(which) {
  ensureDrawersAndModals();
  const chatDrawer = document.getElementById("xth-chat-drawer");
  const aiDrawer = document.getElementById("xth-ai-drawer");
  if (which === "chat") {
    aiDrawer.classList.remove("open");
    chatDrawer.classList.add("open");
    renderChatDrawer();
  } else if (which === "ai") {
    chatDrawer.classList.remove("open");
    aiDrawer.classList.add("open");
  }
}

function closeDrawers() {
  document.getElementById("xth-chat-drawer")?.classList.remove("open");
  document.getElementById("xth-ai-drawer")?.classList.remove("open");
}

function renderChatDrawer() {
  const store = getChatStore();
  const blocked = getBlockedUsers();
  const friends = getFriends();
  const threadListEl = document.getElementById("chatThreadList");
  const msgAreaEl = document.getElementById("chatMessagesArea");

  const unreadDot = document.getElementById("xthNavUnreadDot");
  if (unreadDot) {
    unreadDot.className = "";
    store.unread = { global: 0, admin_support: 0 };
    saveChatStore(store);
  }

  if (activeChatChannel === "global") {
    threadListEl.innerHTML = `
      <div class="chat-item chat-item--admin-support">
        <div>
          <div style="font-weight:800;font-size:0.84rem;color:var(--accent-gold);">Global Lounge</div>
          <div style="font-size:0.72rem;color:var(--text-secondary);">Auto-clears daily at 12:00 PM (Asia/Colombo)</div>
        </div>
        <span style="font-size:0.72rem;color:var(--accent-gold);font-weight:700;">LIVE</span>
      </div>
    `;
    const msgs = store.global || [];
    msgAreaEl.innerHTML = msgs
      .map(
        (m) => `
        <div class="msg-bubble ${m.isAdminSupport ? "msg-bubble--gold" : "msg-bubble--blue"}">
          <div style="font-size:0.74rem;font-weight:800;margin-bottom:3px;color:${m.isAdminSupport ? "var(--accent-gold)" : "#93c5fd"};">
            ${m.sender} ${m.verified ? '<span class="badge-verified">Verified</span>' : ""}
            <span style="color:var(--text-muted);font-weight:400;">• ${m.time}</span>
          </div>
          <div>${formatMentions(m.text)}</div>
        </div>
      `
      )
      .join("");
  } else {
    const peers = ["admin_support", ...friends];
    threadListEl.innerHTML = peers
      .map((peer) => {
        const isSupport = peer === "admin_support";
        const label = isSupport ? "Admin Support" : peer;
        const isBlocked = !isSupport && blocked.includes(peer);
        const isSelected = activePrivatePeer === peer;
        return `
          <div class="chat-item ${isSupport ? "chat-item--admin-support" : ""}" style="${isSelected ? "outline:1px solid #fff;" : ""}">
            <div style="flex:1;cursor:pointer;" data-select-peer="${peer}">
              <div style="font-weight:800;font-size:0.84rem;color:${isSupport ? "var(--accent-gold)" : "#93c5fd"};">
                ${label} ${isSupport ? '<span class="badge-verified">Verified</span>' : ""}
              </div>
              <div style="font-size:0.72rem;color:var(--text-secondary);">
                ${isSupport ? "Pinned Support • 14-day retention" : isBlocked ? "Blocked by you" : "Direct Message"}
              </div>
            </div>
            ${
              !isSupport
                ? `<button class="btn btn-ghost" style="padding:4px 9px;font-size:0.72rem;" data-toggle-block="${peer}">
                    ${isBlocked ? "Unblock" : "Block"}
                   </button>`
                : ""
            }
          </div>
        `;
      })
      .join("");

    threadListEl.querySelectorAll("[data-select-peer]").forEach((el) => {
      el.addEventListener("click", () => {
        activePrivatePeer = el.dataset.selectPeer;
        renderChatDrawer();
      });
    });

    threadListEl.querySelectorAll("[data-toggle-block]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const target = btn.dataset.toggleBlock;
        const curr = getBlockedUsers();
        if (curr.includes(target)) {
          setBlockedUsers(curr.filter((x) => x !== target));
          showToast(`Unblocked ${target}`);
        } else {
          setBlockedUsers([...curr, target]);
          showToast(`Blocked ${target}`);
        }
        renderChatDrawer();
      });
    });

    const pMsgs = store.privateThreads?.[activePrivatePeer] || [];
    const peerBlocked = activePrivatePeer !== "admin_support" && blocked.includes(activePrivatePeer);
    msgAreaEl.innerHTML = peerBlocked
      ? `<div style="padding:16px;text-align:center;color:var(--text-secondary);font-size:0.84rem;">You blocked ${activePrivatePeer}. Unblock to send or view messages.</div>`
      : pMsgs
          .map(
            (m) => `
            <div class="msg-bubble ${activePrivatePeer === "admin_support" || m.isAdminSupport ? "msg-bubble--gold" : "msg-bubble--blue"}">
              <div style="font-size:0.74rem;font-weight:800;margin-bottom:3px;">${m.sender} • ${m.time}</div>
              <div>${formatMentions(m.text)}</div>
            </div>
          `
          )
          .join("");
  }

  msgAreaEl.scrollTop = msgAreaEl.scrollHeight;
}

let chatEventsBound = false;
function bindChatAndAiEvents() {
  if (chatEventsBound) return;
  chatEventsBound = true;

  document.getElementById("xthCloseChatDrawer")?.addEventListener("click", closeDrawers);
  document.getElementById("xthCloseAiDrawer")?.addEventListener("click", closeDrawers);

  document.getElementById("tabGlobalChat")?.addEventListener("click", () => {
    activeChatChannel = "global";
    document.getElementById("tabGlobalChat").className = "btn btn-primary";
    document.getElementById("tabPrivateChats").className = "btn btn-ghost";
    renderChatDrawer();
  });

  document.getElementById("tabPrivateChats")?.addEventListener("click", () => {
    activeChatChannel = "private";
    document.getElementById("tabPrivateChats").className = "btn btn-primary";
    document.getElementById("tabGlobalChat").className = "btn btn-ghost";
    renderChatDrawer();
  });

  const chatInput = document.getElementById("chatMessageInput");
  const mentionBox = document.getElementById("mentionSuggestions");

  chatInput?.addEventListener("input", () => {
    const val = chatInput.value;
    const match = val.match(/@([A-Za-z0-9_]*)$/);
    if (!match) {
      mentionBox.style.display = "none";
      return;
    }
    const q = match[1].toLowerCase();
    const candidates = ["AdminSupport", ...getFriends()].filter((n) => n.toLowerCase().includes(q));
    if (!candidates.length) {
      mentionBox.style.display = "none";
      return;
    }
    mentionBox.style.display = "flex";
    mentionBox.innerHTML = candidates
      .map((name) => `<button type="button" class="btn btn-ghost" style="padding:4px 10px;font-size:0.74rem;" data-mention="${name}">@${name}</button>`)
      .join("");

    mentionBox.querySelectorAll("[data-mention]").forEach((b) => {
      b.addEventListener("click", () => {
        chatInput.value = val.replace(/@([A-Za-z0-9_]*)$/, `@${b.dataset.mention} `);
        mentionBox.style.display = "none";
        chatInput.focus();
      });
    });
  });

  document.getElementById("chatSendForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requireAuthOrPrompt("send chat messages")) return;
    const text = chatInput.value.trim();
    if (!text) return;

    const user = getCurrentUser();
    const store = getChatStore();
    const msgObj = {
      id: "msg_" + Date.now(),
      sender: user?.name || "Member",
      isAdminSupport: false,
      verified: Boolean(user?.verified),
      text,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };

    if (activeChatChannel === "global") {
      store.global = [...(store.global || []), msgObj];
    } else {
      if (activePrivatePeer !== "admin_support" && getBlockedUsers().includes(activePrivatePeer)) {
        showToast("User is blocked");
        return;
      }
      store.privateThreads = store.privateThreads || {};
      store.privateThreads[activePrivatePeer] = [...(store.privateThreads[activePrivatePeer] || []), msgObj];
    }

    saveChatStore(store);
    chatInput.value = "";
    mentionBox.style.display = "none";
    addXp(2, "Sent chat message");
    renderChatDrawer();
  });

  document.getElementById("aiSendForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!requireAuthOrPrompt("use X Treme AI")) return;
    const input = document.getElementById("aiPromptInput");
    const area = document.getElementById("aiMessagesArea");
    const promptText = input.value.trim();
    if (!promptText) return;

    if (countWords(promptText) > XTH_CONFIG.aiLimits.maxWordsPerMessage) {
      showToast(`Max ${XTH_CONFIG.aiLimits.maxWordsPerMessage} words per message`);
      return;
    }

    area.innerHTML += `<div class="msg-bubble msg-bubble--blue" style="align-self:flex-end;">${promptText}</div>`;
    input.value = "";
    area.scrollTop = area.scrollHeight;

    const loadingId = "ai_load_" + Date.now();
    area.innerHTML += `<div id="${loadingId}" class="msg-bubble msg-bubble--gold" style="opacity:0.75;">Thinking via AI fallback chain...</div>`;
    area.scrollTop = area.scrollHeight;

    try {
      const res = await askXtremeAiSequential(promptText);
      document.getElementById(loadingId)?.remove();
      area.innerHTML += `
        <div class="msg-bubble msg-bubble--gold">
          <div>${res.reply}</div>
          <div style="font-size:0.68rem;color:var(--text-muted);margin-top:4px;">Remaining today: ${res.remainingToday}/10</div>
        </div>
      `;
    } catch (err) {
      document.getElementById(loadingId)?.remove();
      area.innerHTML += `<div class="msg-bubble" style="border-color:var(--danger);color:#fca5a5;">${err.message}</div>`;
    }
    area.scrollTop = area.scrollHeight;
  });
}

function openModal(htmlContent) {
  ensureDrawersAndModals();
  const backdrop = document.getElementById("xth-modal-backdrop");
  const card = document.getElementById("xth-modal-card");
  card.innerHTML = htmlContent;
  backdrop.classList.add("open");
}

export function closeModal() {
  document.getElementById("xth-modal-backdrop")?.classList.remove("open");
}

export function openAuthModal(mode = "signin") {
  const fbStatus = getFirebaseConfigStatus();
  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <h2 style="font-size:1.2rem;font-weight:850;">${mode === "signup" ? "Create X Treme HUB Account" : "Sign In to X Treme HUB"}</h2>
      <button type="button" class="btn btn-ghost" id="xthCloseModalBtn">✕</button>
    </div>
    <p style="font-size:0.8rem;color:var(--text-secondary);margin-bottom:14px;">
      Firebase Auth status: <strong>${fbStatus.configured ? "Connected (" + fbStatus.projectId + ")" : "Ready for Firebase Keys (Local Session Active)"}</strong>
    </p>
    <form id="xthAuthForm" style="display:flex;flex-direction:column;gap:12px;">
      <input id="authNameInput" type="text" required placeholder="Display Name (e.g., Kavinda)" style="padding:10px 14px;border-radius:var(--radius-sm);background:var(--bg-surface);border:1px solid var(--border-subtle);" />
      <input id="authEmailInput" type="email" required placeholder="Email address" style="padding:10px 14px;border-radius:var(--radius-sm);background:var(--bg-surface);border:1px solid var(--border-subtle);" />
      <label style="display:flex;align-items:center;gap:8px;font-size:0.78rem;color:var(--text-secondary);">
        <input id="authAdminCheck" type="checkbox" />
        <span>Demo Admin access (enables Site Control)</span>
      </label>
      <button type="submit" class="btn btn-primary">${mode === "signup" ? "Register & Continue" : "Sign In"}</button>
    </form>
  `);

  document.getElementById("xthCloseModalBtn")?.addEventListener("click", closeModal);
  document.getElementById("xthAuthForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("authNameInput").value.trim() || "Member";
    const email = document.getElementById("authEmailInput").value.trim();
    const demoAdmin = Boolean(document.getElementById("authAdminCheck")?.checked);
    setCurrentUser({
      name,
      email,
      verified: true,
      role: demoAdmin ? "admin" : "member",
      isAdmin: demoAdmin,
      avatar: `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(name)}`
    });
    closeModal();
    showToast(`Signed in as ${name}`);
    renderNavbar(document.body.dataset.activePage || "home");
  });
}

export function openAccountModal(defaultTab = "profile") {
  const user = getCurrentUser();
  if (!user) return openAuthModal("signin");
  const xp = getUserXp();
  const wishlist = JSON.parse(localStorage.getItem("xth_wishlist") || "[]");
  const playlist = JSON.parse(localStorage.getItem("xth_playlist") || "[]");
  const friends = getFriends();
  const topWatched = getMostWatchedFilms().slice(0, 5);

  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <div style="display:flex;align-items:center;gap:8px;">
        <h2 style="font-size:1.18rem;font-weight:850;">${user.name}</h2>
        ${user.verified ? '<span class="badge-verified">Verified</span>' : ""}
      </div>
      <button type="button" class="btn btn-ghost" id="xthCloseModalBtn">✕</button>
    </div>

    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
      <button class="btn ${defaultTab === "profile" ? "btn-primary" : "btn-ghost"}" data-acctab="profile">Profile & XP</button>
      <button class="btn ${defaultTab === "wishlist" ? "btn-primary" : "btn-ghost"}" data-acctab="wishlist">Wishlist (${wishlist.length})</button>
      <button class="btn ${defaultTab === "playlist" ? "btn-primary" : "btn-ghost"}" data-acctab="playlist">Playlist (${playlist.length})</button>
      <button class="btn ${defaultTab === "friends" ? "btn-primary" : "btn-ghost"}" data-acctab="friends">Friends (${friends.length})</button>
    </div>

    <div id="accTabBody" style="max-height:320px;overflow-y:auto;font-size:0.84rem;"></div>
  `);

  document.getElementById("xthCloseModalBtn")?.addEventListener("click", closeModal);
  const bodyEl = document.getElementById("accTabBody");

  function drawTab(tab) {
    if (tab === "wishlist") {
      bodyEl.innerHTML = wishlist.length
        ? wishlist.map((w) => `<div style="padding:8px 0;border-bottom:1px solid var(--border-subtle);">✦ <strong>${w.title}</strong> (${w.type}) ${w.quality ? `• ${w.quality}` : ""}</div>`).join("")
        : `<p style="color:var(--text-muted);">Your wishlist is empty.</p>`;
    } else if (tab === "playlist") {
      bodyEl.innerHTML = playlist.length
        ? playlist.map((p) => `<div style="padding:8px 0;border-bottom:1px solid var(--border-subtle);">▶ <strong>${p.title}</strong> ${p.quality ? `• ${p.quality}` : ""}</div>`).join("")
        : `<p style="color:var(--text-muted);">No items in your watch playlist yet.</p>`;
    } else if (tab === "friends") {
      bodyEl.innerHTML = friends
        .map(
          (f) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border-subtle);">
            <span>${f}</span>
            <button class="btn btn-ghost" style="padding:4px 10px;font-size:0.74rem;" data-dm-friend="${f}">Message</button>
          </div>
        `
        )
        .join("");
      bodyEl.querySelectorAll("[data-dm-friend]").forEach((b) => {
        b.addEventListener("click", () => {
          activeChatChannel = "private";
          activePrivatePeer = b.dataset.dmFriend;
          closeModal();
          openDrawer("chat");
        });
      });
    } else {
      bodyEl.innerHTML = `
        <div style="padding:14px;border-radius:var(--radius-md);background:var(--bg-surface);border:1px solid var(--border-subtle);margin-bottom:12px;">
          <div><strong>Leaderboard XP:</strong> <span style="color:var(--accent-gold);font-weight:800;">${xp} XP</span></div>
          <div style="margin-top:6px;color:var(--text-secondary);">Email: ${user.email || "Member session"}</div>
          <div style="margin-top:4px;color:var(--text-secondary);">Role: ${isAdminUser(user) ? "Admin" : "Member"}</div>
        </div>
        <div style="font-weight:800;margin-bottom:6px;">Most Watched Releases</div>
        ${
          topWatched.length
            ? topWatched
                .map(
                  (item, i) => `
                <div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border-subtle);font-size:0.8rem;">
                  <span>#${i + 1} ${item.title}</span>
                  <span style="color:var(--accent-gold);font-weight:700;">${item.views} views</span>
                </div>
              `
                )
                .join("")
            : `<p style="color:var(--text-muted);font-size:0.8rem;">Watch releases to build your top watched list.</p>`
        }
      `;
    }
  }

  drawTab(defaultTab);
  document.querySelectorAll("[data-acctab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-acctab]").forEach((b) => {
        b.classList.remove("btn-primary");
        b.classList.add("btn-ghost");
      });
      btn.classList.remove("btn-ghost");
      btn.classList.add("btn-primary");
      drawTab(btn.dataset.acctab);
    });
  });
}

export function openSiteControlModal() {
  if (!isAdminUser()) {
    showToast("Admin access required");
    return;
  }
  const sc = getSiteControl();
  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <h2 style="font-size:1.15rem;font-weight:850;color:var(--accent-gold);">Site Control (Admin)</h2>
      <button type="button" class="btn btn-ghost" id="xthCloseModalBtn">✕</button>
    </div>
    <form id="xthSiteControlForm" style="display:flex;flex-direction:column;gap:12px;font-size:0.84rem;">
      <label style="display:flex;align-items:center;gap:8px;">
        <input type="checkbox" id="scMaintEnabled" ${sc.maintenanceEnabled ? "checked" : ""} />
        <span>Enable Maintenance Mode (blocks public pages)</span>
      </label>
      <input id="scAnnouncementInput" type="text" value="${sc.announcement || ""}" placeholder="Global announcement banner text (leave empty to hide)" style="padding:9px 12px;border-radius:var(--radius-sm);background:var(--bg-surface);border:1px solid var(--border-subtle);" />
      <div style="font-weight:700;margin-top:4px;">Seasonal / Special Effects</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <label style="display:flex;align-items:center;gap:6px;"><input type="checkbox" id="fxSnow" ${sc.effects?.snow ? "checked" : ""} /> Snowfall</label>
        <label style="display:flex;align-items:center;gap:6px;"><input type="checkbox" id="fxFire" ${sc.effects?.fire ? "checked" : ""} /> Fire Embers</label>
        <label style="display:flex;align-items:center;gap:6px;"><input type="checkbox" id="fxIce" ${sc.effects?.iceShards ? "checked" : ""} /> Ice Shards</label>
        <label style="display:flex;align-items:center;gap:6px;"><input type="checkbox" id="fx2027" ${sc.effects?.year2027 ? "checked" : ""} /> 2027 Celebration</label>
      </div>
      <button type="submit" class="btn btn-gold" style="margin-top:6px;">Save Site Control</button>
    </form>
  `);

  document.getElementById("xthCloseModalBtn")?.addEventListener("click", closeModal);
  document.getElementById("xthSiteControlForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const updated = {
      ...sc,
      maintenanceEnabled: Boolean(document.getElementById("scMaintEnabled").checked),
      announcement: document.getElementById("scAnnouncementInput").value.trim() || null,
      effects: {
        snow: Boolean(document.getElementById("fxSnow").checked),
        fire: Boolean(document.getElementById("fxFire").checked),
        iceShards: Boolean(document.getElementById("fxIce").checked),
        year2027: Boolean(document.getElementById("fx2027").checked)
      }
    };
    saveSiteControl(updated);
    closeModal();
    showToast("Site Control settings saved");
    window.location.reload();
  });
}

function applySiteControlAndEffects() {
  const sc = getSiteControl();
  const user = getCurrentUser();

  if (sc.maintenanceEnabled && !isAdminUser(user)) {
    document.body.innerHTML = `
      <div class="xth-maintenance-overlay">
        <div class="xth-maintenance-card">
          <img src="${LOGO_ASSET_URL}" alt="X Treme HUB" class="xth-maintenance-logo" onerror="this.style.display='none'" />
          <div style="font-size:0.74rem;font-weight:800;letter-spacing:0.08em;color:var(--accent-gold);margin-bottom:8px;">MAINTENANCE MODE</div>
          <h1 style="font-size:1.5rem;font-weight:900;margin-bottom:10px;">${sc.maintenanceTitle || "Site Under Maintenance"}</h1>
          <p style="font-size:0.88rem;color:var(--text-secondary);line-height:1.6;margin-bottom:20px;">
            ${sc.maintenanceMessage || "We are performing scheduled upgrades. Please check back soon."}
          </p>
          <button id="xthMaintAdminLogin" class="btn btn-ghost">Admin Sign In</button>
        </div>
      </div>
    `;
    document.getElementById("xthMaintAdminLogin")?.addEventListener("click", () => openAuthModal("signin"));
    return;
  }

  if (sc.announcement) {
    const mainEl = document.querySelector("main.xth-container");
    if (mainEl && !document.getElementById("xthAnnouncementBar")) {
      const bar = document.createElement("div");
      bar.id = "xthAnnouncementBar";
      bar.className = "xth-announcement-bar";
      bar.innerHTML = `
        <div class="xth-announcement-inner">
          <span class="xth-announcement-tag">ANNOUNCEMENT</span>
          <span style="font-size:0.84rem;font-weight:600;">${sc.announcement}</span>
        </div>
      `;
      mainEl.prepend(bar);
    }
  }

  const fx = sc.effects || {};
  const activeTypes = Object.entries(fx)
    .filter(([, enabled]) => Boolean(enabled))
    .map(([key]) => key);

  document.getElementById("xthEffectsLayer")?.remove();
  if (activeTypes.length) {
    const layer = document.createElement("div");
    layer.id = "xthEffectsLayer";
    layer.className = "xth-effects-layer";
    const glyphs = {
      snow: { cls: "xth-fx-snow", char: "❄" },
      fire: { cls: "xth-fx-fire", char: "🔥" },
      iceShards: { cls: "xth-fx-ice", char: "❖" },
      year2027: { cls: "xth-fx-2027", char: "2027 ✦" }
    };
    let particlesHtml = "";
    activeTypes.forEach((type) => {
      const g = glyphs[type];
      if (!g) return;
      for (let i = 0; i < 10; i++) {
        const left = ((i * 11 + type.length * 7) % 96) + 1;
        const dur = 7 + ((i * 3) % 7);
        const delay = -((i * 1.7) % 6);
        particlesHtml += `<span class="${g.cls}" style="left:${left}%;animation-duration:${dur}s;animation-delay:${delay}s;">${g.char}</span>`;
      }
    });
    layer.innerHTML = particlesHtml;
    document.body.appendChild(layer);
  }
}

function renderTransparentBottomDock(activePage) {
  if (document.getElementById("xthTransparentDock")) return;
  const dock = document.createElement("nav");
  dock.id = "xthTransparentDock";
  dock.className = "xth-transparent-dock";
  dock.setAttribute("aria-label", "Quick Navigation Dock");

  const items = [
    { id: "home", label: "Home", href: "index.html" },
    { id: "movies", label: "Movies", href: "movies.html" },
    { id: "anime", label: "Anime", href: "anime.html" },
    { id: "watch", label: "Watch", href: "watch.html" },
    { id: "ai", label: "✦ AI", action: "ai" },
    { id: "chat", label: "💬 Chat", action: "chat" }
  ];

  dock.innerHTML = items
    .map((it) => {
      if (it.action) {
        return `<button type="button" class="xth-dock-item" data-dock-action="${it.action}">${it.label}</button>`;
      }
      return `<a href="${it.href}" class="xth-dock-item ${activePage === it.id ? "active" : ""}">${it.label}</a>`;
    })
    .join("");

  document.body.appendChild(dock);

  dock.querySelectorAll("[data-dock-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const act = btn.dataset.dockAction;
      if (!requireAuthOrPrompt(act === "ai" ? "chat with X Treme AI" : "open Chat")) return;
      openDrawer(act);
    });
  });
}

function renderFooter() {
  if (document.getElementById("xthSiteFooter")) return;
  const footer = document.createElement("footer");
  footer.id = "xthSiteFooter";
  footer.className = "xth-footer";

  const rHome = generateMaskedRouteUrl("index.html");
  const rMovies = generateMaskedRouteUrl("movies.html");
  const rAnime = generateMaskedRouteUrl("anime.html");
  const rWatch = generateMaskedRouteUrl("watch.html");

  footer.innerHTML = `
    <div class="xth-footer-inner">
      <div>
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
          <span class="xth-footer-logo-wrap">
            <img src="${LOGO_ASSET_URL}" alt="X Treme HUB Logo" class="xth-footer-logo-img" onerror="this.parentElement.style.display='none'" />
          </span>
          <span style="font-weight:900;letter-spacing:0.08em;font-size:1rem;">X TREME HUB</span>
        </div>
        <p style="font-size:0.8rem;color:var(--text-secondary);line-height:1.6;max-width:340px;">
          ${XTH_CONFIG.brand.tagline}. Black & white luxury cinema experience with instant stream resolution and community lounges.
        </p>
      </div>

      <div>
        <div class="xth-footer-heading">Explore</div>
        <div class="xth-footer-links">
          <a href="${rHome}">Home & Weekly Top 10</a>
          <a href="${rMovies}">Movies & Sinhala Sub / Cartoon</a>
          <a href="${rAnime}">Anime Directory</a>
          <a href="${rWatch}">Watch Player (144p – 2K)</a>
        </div>
      </div>

      <div>
        <div class="xth-footer-heading">Community & Info</div>
        <div class="xth-footer-links">
          <a href="index.html#topMembersSection">Top XP Leaderboard</a>
          <a href="#rules" id="xthFooterRulesLink">Community Guidelines</a>
          <a href="#privacy" id="xthFooterPrivacyLink">Privacy & Cookies</a>
          <a href="#support" id="xthFooterSupportLink">Admin Support</a>
        </div>
      </div>

      <div>
        <div class="xth-footer-heading">Connect With Us</div>
        <p style="font-size:0.78rem;color:var(--text-secondary);">Join official channels for updates, drops & watch alerts:</p>
        <div class="xth-social-row">
          <a href="https://youtube.com" target="_blank" rel="noopener noreferrer" class="xth-social-3d xth-social-3d--yt" aria-label="YouTube">
            <span class="xth-social-badge">▶</span>
            <span>YouTube</span>
          </a>
          <a href="https://t.me" target="_blank" rel="noopener noreferrer" class="xth-social-3d xth-social-3d--tg" aria-label="Telegram">
            <span class="xth-social-badge">✈</span>
            <span>Telegram</span>
          </a>
          <a href="https://discord.com" target="_blank" rel="noopener noreferrer" class="xth-social-3d xth-social-3d--dc" aria-label="Discord">
            <span class="xth-social-badge">◈</span>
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
      <span>Monochrome Cinema • 144p–1080p + 2K • Token-Smart Proxy</span>
    </div>
  `;

  document.body.appendChild(footer);

  document.getElementById("xthFooterRulesLink")?.addEventListener("click", (e) => {
    e.preventDefault();
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <h2 style="font-size:1.1rem;font-weight:850;">Community Guidelines</h2>
        <button type="button" class="btn btn-ghost" id="xthCloseModalBtn">✕</button>
      </div>
      <p style="font-size:0.84rem;color:var(--text-secondary);line-height:1.6;">
        Be respectful in Global and Private chats, avoid spam or harmful links, and keep discussions focused on cinema, cartoons, and anime.
      </p>
    `);
    document.getElementById("xthCloseModalBtn")?.addEventListener("click", closeModal);
  });

  document.getElementById("xthFooterPrivacyLink")?.addEventListener("click", (e) => {
    e.preventDefault();
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <h2 style="font-size:1.1rem;font-weight:850;">Privacy & Session Storage</h2>
        <button type="button" class="btn btn-ghost" id="xthCloseModalBtn">✕</button>
      </div>
      <p style="font-size:0.84rem;color:var(--text-secondary);line-height:1.6;">
        X Treme HUB caches search results locally to save API quota and stores your session preferences, wishlist, and XP in your browser.
      </p>
    `);
    document.getElementById("xthCloseModalBtn")?.addEventListener("click", closeModal);
  });

  document.getElementById("xthFooterSupportLink")?.addEventListener("click", (e) => {
    e.preventDefault();
    if (!requireAuthOrPrompt("contact Admin Support")) return;
    activeChatChannel = "private";
    activePrivatePeer = "admin_support";
    openDrawer("chat");
  });
}

export function initShell({ activePage = "home" } = {}) {
  document.body.dataset.activePage = activePage;
  renderNavbar(activePage);
  ensureDrawersAndModals();
  applySiteControlAndEffects();
  renderTransparentBottomDock(activePage);
  renderFooter();
}
