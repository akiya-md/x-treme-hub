/**
 * X Treme HUB - Central Configuration
 * Wired with ShaggyTech Proxy APIs (CineSubz, SinhalaSub, CineVibes, Anime, & 3-Tier AI Fallback)
 */

export const XTH_CONFIG = {
  brand: {
    name: "X Treme HUB",
    tagline: "Monochrome Cinema, Sinhala Subtitles, Anime & Global Community",
    defaultAvatarFallback: "https://api.dicebear.com/9.x/initials/svg?seed=XTH"
  },

  // Supported UI Languages (English is default)
  languages: [
    { code: "en", label: "English", native: "English", dir: "ltr" },
    { code: "ta", label: "Tamil", native: "தமிழ்", dir: "ltr" },
    { code: "si", label: "Sinhala", native: "සිංහල", dir: "ltr" },
    { code: "ko", label: "Korean", native: "한국어", dir: "ltr" },
    { code: "ja", label: "Japanese", native: "日本語", dir: "ltr" },
    { code: "ar", label: "Arabic", native: "العربية", dir: "rtl" }
  ],
  defaultLanguage: "en",

  // Catalog Pagination Defaults
  catalogPagination: {
    pageSize: 20,
    maxPageButtons: 5
  },

  // 22 Main Film Categories
  mainCategories: [
    "Action",
    "Adventure",
    "Animation",
    "Biography",
    "Comedy",
    "Crime",
    "Documentary",
    "Drama",
    "18+",
    "Family",
    "Fantasy",
    "History",
    "Horror",
    "Musical",
    "Mystery",
    "Romance",
    "Sci-Fi",
    "Sport",
    "Superhero",
    "Thriller",
    "War",
    "Western"
  ],

  // Sub-Categories
  subCategories: [
    "Sinhala",
    "English",
    "Tamil",
    "Hindi",
    "Telugu",
    "Malayalam",
    "Korean",
    "Chinese",
    "Japanese",
    "TV Series",
    "Anime"
  ],

  // Admin-Controlled Site Control, Announcement & Effects (2027 & weather off until Admin enables)
  siteControl: {
    maintenanceEnabled: false,
    maintenanceTitle: "Site Under Scheduled Maintenance",
    maintenanceMessage: "X Treme HUB is temporarily paused by Admin for maintenance and API updates. Please check back shortly.",
    announcement: null,
    effects: {
      snow: false,
      fire: false,
      iceShards: false,
      year2027: false
    }
  },

  // Security & Route Masking Settings
  security: {
    maskRawHtmlPaths: true,
    preventDirectKeyLeak: true,
    openExternalInNewTab: true
  },

  // Access Policy: Guest can browse & watch; login required for social/AI/library
  accessPolicy: {
    guestCanBrowseAndWatch: true,
    requireLoginFor: [
      "globalChat",
      "privateChat",
      "adminSupportChat",
      "friends",
      "wishlist",
      "playlists",
      "likes",
      "watchHistory",
      "leaderboardXp",
      "aiSupporter"
    ]
  },

  // AI Supporter ("X Treme AI") Limits
  aiLimits: {
    dailyMessageLimit: 10,
    maxWordsPerMessage: 60
  },

  // Messaging Quotas & Allowed Content Types
  messaging: {
    normalUserDailyPrivateLimit: 100,
    adminUnlimitedMessages: true,
    globalChatAutoJoinOnLogin: true,
    globalChatCanLeave: false,
    allowedTypes: {
      normalUser: ["text", "link", "emoji", "gif"],
      admin: ["text", "link", "photo", "emoji"]
    },
    autoClear: {
      globalChatDailyTime: "12:00",
      globalChatTimezone: "Asia/Colombo",
      privateChatRetentionDays: 14,
      adminPrivateMonitorHours: 24
    }
  },

  // Admin Support Special Thread Rules
  adminSupport: {
    id: "admin_support",
    displayName: "Admin Support",
    accent: "gold",
    allowUserBlock: false,
    allowUserUnblock: false
  },

  // Green Verification Badge Configuration
  verification: {
    badgeColor: "green",
    badgeLabel: "Verified",
    showIn: ["globalChat", "privateChat", "accountDetails"],
    supportsScheduledExpiry: true
  },

  // ShaggyTech Proxy APIs
  apis: {
    baseUrl: "https://free.shaggytech.online/api/proxy/v1",
    apiKey: "shaggy_5236b99603ab629848f4503628d9a942",
    cacheTtlMs: 15 * 60 * 1000,

    // Sequential Movie Search Providers (Tries index 0 first; only calls next if 0 fails/empty)
    movieSearchProviders: [
      { name: "cinesubz", path: "/cine/search", queryParam: "q" },
      { name: "cinevibes", path: "/vibes/search", queryParam: "q" }
    ],

    // Movie Details & TV Shows by source
    movieDetailEndpoints: {
      cinesubz: "/cine/movie",
      sinhalasub: "/media/movie",
      cinevibes: "/vibes/info"
    },
    tvShowEndpoints: {
      cinesubz: "/cine/tvshow",
      sinhalasub: "/media/tvshow",
      cinevibes: "/vibes/tvshow"
    },
    episodeEndpoints: {
      cinesubz: "/cine/episode",
      cinevibes: "/vibes/episode"
    },
    downloadEndpoints: {
      cinesubz: "/cine/dl",
      sinhalasub: "/media/dl",
      cinevibes: "/vibes/dl"
    },

    // Anime Endpoints
    anime: {
      search: "/anime/search",
      info: "/anime/info",
      download: "/anime/dl"
    },

    // Sequential AI Providers (Tries Gemini -> DeepSeek -> OpenAI one at a time)
    aiProviders: [
      { name: "gemini", path: "/ai/gemini", param: "prompt" },
      { name: "deepseek", path: "/ai/deepseek", param: "text" },
      { name: "openai", path: "/ai/chat", param: "q" }
    ]
  },

  // Firebase Placeholders
  firebase: {
    apiKey: "",
    authDomain: "",
    databaseURL: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: "",
    measurementId: "",
    adminEmails: []
  }
};

export function countWords(text = "") {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function getTodayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
```[cite: 32]

---

### 2. `js/media-api.js` (from `media-api_2.js`)

```javascript
/**
 * X Treme HUB - Token-Saving Sequential Fallback API Engine
 * Calls ONE provider at a time (CineSubz -> CineVibes -> SinhalaSub, and Gemini -> DeepSeek -> OpenAI)
 * and caches responses in sessionStorage + browser history so repeated searches spend ZERO tokens.
 */

import { XTH_CONFIG, countWords, getTodayKey } from "./config.js";

const CACHE_PREFIX = "xth_api_cache_v1_";
const AI_USAGE_KEY = "xth_ai_daily_usage";
const WEEKLY_REAL_MEDIA_KEY = "xth_weekly_real_media_v1";
const BROWSER_HISTORY_MEDIA_KEY = "xth_browser_history_media_v1";
const WATCH_ANALYTICS_KEY = "xth_film_watch_analytics_v1";
const ROUTE_TOKEN_MAP_KEY = "xth_masked_route_tokens_v1";
const CATALOG_POOL_CACHE_KEY = "xth_real_catalog_pool_v1";
const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const CATALOG_POOL_TTL_MS = 30 * 60 * 1000;

const REAL_MOVIE_SEEDS = [
  "Action",
  "Thriller",
  "Sci-Fi",
  "Drama",
  "Comedy",
  "Horror",
  "Sinhala",
  "Series"
];

const REAL_ANIME_SEEDS = [
  "Action",
  "Fantasy",
  "Adventure",
  "Mystery",
  "Shounen",
  "Supernatural",
  "Sci-Fi",
  "Drama"
];

function getApiKey() {
  return (
    sessionStorage.getItem("xth_shaggy_api_key") ||
    localStorage.getItem("xth_shaggy_api_key") ||
    XTH_CONFIG.apis.apiKey
  );
}

function readCache(cacheKey) {
  try {
    const raw = sessionStorage.getItem(`${CACHE_PREFIX}${cacheKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() > parsed.expiresAt) {
      sessionStorage.removeItem(`${CACHE_PREFIX}${cacheKey}`);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCache(cacheKey, data) {
  try {
    sessionStorage.setItem(
      `${CACHE_PREFIX}${cacheKey}`,
      JSON.stringify({
        expiresAt: Date.now() + XTH_CONFIG.apis.cacheTtlMs,
        data
      })
    );
  } catch {}
}

function sanitizeImageUrl(urlVal = "", fallbackUrl = "") {
  if (typeof urlVal !== "string") return fallbackUrl;
  const trimmed = urlVal.trim();
  if (!trimmed) return fallbackUrl;
  if (/^https:\/\//i.test(trimmed)) return trimmed;
  if (/^http:\/\//i.test(trimmed)) return trimmed.replace(/^http:\/\//i, "https://");
  return fallbackUrl;
}

export function pickRealCoverImage(raw = {}, fallbackUrl = "") {
  if (!raw || typeof raw !== "object") return fallbackUrl;
  const candidates = [
    raw.banner,
    raw.backdrop,
    raw.cover,
    raw.poster,
    raw.image,
    raw.thumbnail,
    raw.img,
    raw.data?.banner,
    raw.data?.backdrop,
    raw.data?.cover,
    raw.data?.poster,
    raw.data?.image,
    raw.data?.thumbnail
  ];

  for (const candidate of candidates) {
    const clean = sanitizeImageUrl(candidate, "");
    if (clean) return clean;
  }
  return fallbackUrl;
}

async function fetchProxyJson(path, paramsObj = {}) {
  const url = new URL(`${XTH_CONFIG.apis.baseUrl}${path}`);
  Object.entries(paramsObj).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") {
      url.searchParams.set(k, String(v));
    }
  });
  url.searchParams.set("api_key", getApiKey());

  const cacheKey = url.pathname + url.search;
  const cached = readCache(cacheKey);
  if (cached) return cached;

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Proxy HTTP ${res.status} on ${path}`);
  }
  const json = await res.json();
  if (json?.status === false || json?.error) {
    throw new Error(json.error || `API returned error on ${path}`);
  }
  writeCache(cacheKey, json);
  return json;
}

function detectSourceFromUrl(targetUrl = "") {
  const lower = targetUrl.toLowerCase();
  if (lower.includes("sinhalasub")) return "sinhalasub";
  if (lower.includes("cinevibes")) return "cinevibes";
  return "cinesubz";
}

function extractItemsArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.results)) return payload.data.results;
  if (Array.isArray(payload?.movies)) return payload.movies;
  if (Array.isArray(payload?.animes)) return payload.animes;
  return [];
}

function normalizeMediaItem(raw, type = "movie", forcedSource = "") {
  const targetUrl = raw.url || raw.link || raw.href || "";
  const source = forcedSource || detectSourceFromUrl(targetUrl);
  const title = raw.title || raw.name || "Untitled";
  const yearMatch = String(raw.year || title).match(/\b(19|20)\d{2}\b/);
  const year = yearMatch ? Number(yearMatch[0]) : 2026;
  const lowerUrl = targetUrl.toLowerCase();
  const lowerTitle = title.toLowerCase();
  const isTvShow =
    Boolean(raw.isTvShow) ||
    /tv|series|season|episode|ep\s*\d+/i.test(String(raw.type || "")) ||
    lowerUrl.includes("/tvshows/") ||
    lowerUrl.includes("/tv-show/") ||
    lowerTitle.includes("season") ||
    lowerTitle.includes("series");

  const defaultPoster =
    type === "anime"
      ? "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=500&q=80"
      : "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=500&q=80";

  const rawQualities = String(raw.quality || raw.qualities || "");
  const maxQuality =
    raw.maxQuality ||
    (rawQualities.includes("1080")
      ? "1080p"
      : rawQualities.includes("480")
        ? "480p"
        : "720p");

  const audio =
    raw.audio ||
    (/dub/i.test(`${title} ${raw.category || ""}`) ? "DUB" : "SUB");

  const status =
    raw.status ||
    (/airing|ongoing/i.test(`${title} ${raw.status || ""}`) ? "airing" : "completed");

  const format =
    raw.format ||
    (type === "anime"
      ? isTvShow
        ? "series"
        : "movie"
      : isTvShow
        ? "series"
        : "single");

  const numericRating = parseFloat(String(raw.rating || raw.imdb || "8.4").replace(/[^\d.]/g, ""));
  const rating = Number.isFinite(numericRating) && numericRating > 0 ? numericRating.toFixed(1) : "8.4";

  return {
    id: raw.id || encodeURIComponent(targetUrl || `${type}_${source}_${title}`),
    targetUrl,
    source,
    type,
    isTvShow,
    format,
    status,
    audio,
    maxQuality,
    title,
    year,
    category:
      raw.category ||
      raw.genre ||
      (type === "anime"
        ? "Anime"
        : source === "sinhalasub" || source === "cinesubz"
          ? "Sinhala Sub"
          : "HD"),
    rating,
    episodes: raw.episodes || (isTvShow ? "Series" : type === "anime" ? "12 Eps" : null),
    isCompleted: Boolean(raw.isCompleted ?? (status === "completed")),
    poster: pickRealCoverImage(raw, defaultPoster)
  };
}

export function getHistoryItemById(itemId = "") {
  if (!itemId) return null;
  try {
    const list = JSON.parse(localStorage.getItem(BROWSER_HISTORY_MEDIA_KEY) || "[]");
    return (
      list.find(
        (it) =>
          String(it.id) === String(itemId) ||
          encodeURIComponent(it.targetUrl || "") === String(itemId)
      ) || null
    );
  } catch {
    return null;
  }
}

/**
 * Browser / Local History Cache: saves searched or opened items so repeat lookups
 * never send duplicate requests to the server/API.
 */
export function recordBrowserHistoryItems(items = [], queryLabel = "") {
  if (!Array.isArray(items) || !items.length) return;
  try {
    const existing = JSON.parse(localStorage.getItem(BROWSER_HISTORY_MEDIA_KEY) || "[]");
    const map = new Map(existing.map((it) => [it.targetUrl || it.title.toLowerCase(), it]));
    items.slice(0, 60).forEach((item) => {
      const key = item.targetUrl || item.title.toLowerCase();
      const prev = map.get(key);
      map.set(key, {
        ...prev,
        ...item,
        searchTerms: Array.from(
          new Set([...(prev?.searchTerms || []), ...(queryLabel ? [queryLabel.toLowerCase()] : [])])
        ),
        lastSeenAt: Date.now(),
        hits: (prev?.hits || 0) + 1
      });
    });
    const merged = Array.from(map.values())
      .sort((a, b) => (b.lastSeenAt || 0) - (a.lastSeenAt || 0))
      .slice(0, 180);
    localStorage.setItem(BROWSER_HISTORY_MEDIA_KEY, JSON.stringify(merged));
  } catch {}
}

export function getBrowserHistoryMatches(queryText = "", mode = "all") {
  const q = String(queryText || "").trim().toLowerCase();
  try {
    const list = JSON.parse(localStorage.getItem(BROWSER_HISTORY_MEDIA_KEY) || "[]");
    const filteredByMode = list.filter((it) => {
      if (mode === "anime") return it.type === "anime";
      if (mode === "movies") return it.type !== "anime";
      return true;
    });
    if (!q) return filteredByMode.slice(0, 20);
    return filteredByMode.filter((it) => {
      const inTitle = (it.title || "").toLowerCase().includes(q);
      const inCat = (it.category || "").toLowerCase().includes(q);
      const inYear = String(it.year || "").toLowerCase().includes(q);
      const inTerms = (it.searchTerms || []).some((t) => t.includes(q));
      return inTitle || inCat || inYear || inTerms;
    });
  } catch {
    return [];
  }
}

/**
 * Most-Watched Film Analytics for Admin Panel
 */
export function recordFilmWatchEvent(item = {}) {
  if (!item?.title) return;
  try {
    const mapObj = JSON.parse(localStorage.getItem(WATCH_ANALYTICS_KEY) || "{}");
    const key = item.targetUrl || item.title.toLowerCase();
    const prev = mapObj[key] || {
      title: item.title,
      type: item.type || "movie",
      category: item.category || "Cinema",
      rating: item.rating || "8.5",
      targetUrl: item.targetUrl || "",
      source: item.source || "cinesubz",
      views: 0,
      lastWatchedAt: null
    };
    prev.views += 1;
    prev.lastWatchedAt = new Date().toISOString();
    mapObj[key] = prev;
    localStorage.setItem(WATCH_ANALYTICS_KEY, JSON.stringify(mapObj));
  } catch {}
}

export function getMostWatchedFilms() {
  try {
    const mapObj = JSON.parse(localStorage.getItem(WATCH_ANALYTICS_KEY) || "{}");
    return Object.values(mapObj).sort((a, b) => (b.views || 0) - (a.views || 0));
  } catch {
    return [];
  }
}

/**
 * 1. SEQUENTIAL MOVIE / TV SEARCH (Saves Tokens + Uses Browser History First)
 */
export async function searchMoviesSequential(queryText) {
  const q = (queryText || "").trim();
  if (!q) return [];

  const historyHits = getBrowserHistoryMatches(q, "movies");
  if (historyHits.length >= 4) {
    return historyHits;
  }

  for (const provider of XTH_CONFIG.apis.movieSearchProviders) {
    try {
      const json = await fetchProxyJson(provider.path, { [provider.queryParam]: q });
      const rawList = extractItemsArray(json);
      if (rawList.length > 0) {
        const normalized = rawList.map((item) => normalizeMediaItem(item, "movie", provider.name));
        recordBrowserHistoryItems(normalized, q);
        return normalized;
      }
    } catch (err) {
      console.warn(`[XTH Fallback] ${provider.name} failed, trying next source...`, err.message);
    }
  }

  return historyHits;
}

/**
 * Case-insensitive suggestions helper (CAPITAL or simple letters)
 */
export async function getCaseInsensitiveSuggestions(queryText, mode = "all") {
  const q = (queryText || "").trim();
  if (!q) return [];
  const lowerQ = q.toLowerCase();

  const hist = getBrowserHistoryMatches(lowerQ, mode);
  if (hist.length > 0) {
    return hist.slice(0, 8);
  }

  if (mode === "anime") {
    const animeRes = await searchAnime(q).catch(() => []);
    return animeRes.filter((x) => (x.title || "").toLowerCase().includes(lowerQ)).slice(0, 8);
  }
  if (mode === "movies") {
    const movieRes = await searchMoviesSequential(q).catch(() => []);
    return movieRes.filter((x) => (x.title || "").toLowerCase().includes(lowerQ)).slice(0, 8);
  }

  const mRes = await searchMoviesSequential(q).catch(() => []);
  if (mRes.length > 0) {
    return mRes.filter((x) => (x.title || "").toLowerCase().includes(lowerQ)).slice(0, 8);
  }
  const aRes = await searchAnime(q).catch(() => []);
  return aRes.filter((x) => (x.title || "").toLowerCase().includes(lowerQ)).slice(0, 8);
}

/**
 * Real Catalog Pool Hydrator + 20-Card Paginated Filter Engine
 * Fetches real API results across seed/category/format queries and paginates into pages of 20 cards.
 */
function readCatalogPoolCache(mode) {
  try {
    const raw = sessionStorage.getItem(`${CATALOG_POOL_CACHE_KEY}_${mode}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() - parsed.fetchedAt > CATALOG_POOL_TTL_MS) return null;
    return Array.isArray(parsed.items) ? parsed.items : null;
  } catch {
    return null;
  }
}

function writeCatalogPoolCache(mode, items) {
  try {
    sessionStorage.setItem(
      `${CATALOG_POOL_CACHE_KEY}_${mode}`,
      JSON.stringify({ fetchedAt: Date.now(), items })
    );
  } catch {}
}

export async function buildRealCatalogPool(mode = "movies", extraSeed = "") {
  const normalizedMode = mode === "anime" ? "anime" : "movies";
  const cachedPool = readCatalogPoolCache(normalizedMode);
  const historyItems = getBrowserHistoryMatches("", normalizedMode);

  if (cachedPool && cachedPool.length >= 20 && !extraSeed) {
    return cachedPool;
  }

  const baseSeeds =
    normalizedMode === "anime" ? [...REAL_ANIME_SEEDS] : [...REAL_MOVIE_SEEDS];
  const seeds = extraSeed
    ? [extraSeed, ...baseSeeds.filter((s) => s.toLowerCase() !== extraSeed.toLowerCase())]
    : baseSeeds;

  const collectedMap = new Map();
  const addItems = (arr, tagCategory = "") => {
    for (const item of arr || []) {
      if (!item?.title) continue;
      const key = item.targetUrl || `${item.type}_${item.title.toLowerCase()}`;
      const existing = collectedMap.get(key);
      const mergedCategory =
        tagCategory && !String(item.category || "").toLowerCase().includes(tagCategory.toLowerCase())
          ? `${item.category || (normalizedMode === "anime" ? "Anime" : "Cinema")} • ${tagCategory}`
          : item.category || (normalizedMode === "anime" ? "Anime" : "Cinema");
      collectedMap.set(key, {
        ...existing,
        ...item,
        category: existing?.category || mergedCategory,
        filterTags: Array.from(
          new Set([
            ...(existing?.filterTags || []),
            ...(item.filterTags || []),
            ...(tagCategory ? [tagCategory.toLowerCase()] : []),
            String(item.category || "").toLowerCase()
          ])
        )
      });
    }
  };

  addItems(historyItems);

  for (const seed of seeds) {
    try {
      const hits =
        normalizedMode === "anime"
          ? await searchAnime(seed)
          : await searchMoviesSequential(seed);
      addItems(hits, seed);
    } catch {}
    if (collectedMap.size >= 80 && !extraSeed) break;
  }

  const list = Array.from(collectedMap.values());
  if (list.length > 0 && !extraSeed) {
    writeCatalogPoolCache(normalizedMode, list);
  }
  return list;
}

export async function fetchRealCatalogPage({
  mode = "movies",
  query = "",
  category = "all",
  subCategory = "all",
  format = "all",
  sort = "default",
  year = "all",
  quality = "all",
  audio = "all",
  page = 1,
  pageSize = XTH_CONFIG.catalogPagination?.pageSize || 20
} = {}) {
  const normalizedMode = mode === "anime" ? "anime" : "movies";
  const q = String(query || "").trim();
  const lowerQ = q.toLowerCase();

  let pool = [];
  if (q) {
    const directHits =
      normalizedMode === "anime"
        ? await searchAnime(q).catch(() => [])
        : await searchMoviesSequential(q).catch(() => []);
    const basePool = await buildRealCatalogPool(normalizedMode).catch(() => []);
    const combined = [...directHits, ...basePool];
    const dedup = new Map();
    combined.forEach((it) => {
      const k = it.targetUrl || it.title.toLowerCase();
      if (!dedup.has(k)) dedup.set(k, it);
    });
    pool = Array.from(dedup.values());
  } else {
    const extraSeed =
      category && category !== "all"
        ? category
        : subCategory && subCategory !== "all"
          ? subCategory
          : format === "series"
            ? "Series"
            : "";
    pool = await buildRealCatalogPool(normalizedMode, extraSeed).catch(() => []);
  }

  const filtered = pool.filter((item) => {
    const titleLower = String(item.title || "").toLowerCase();
    const catLower = String(item.category || "").toLowerCase();
    const tagsStr = `${titleLower} ${catLower} ${(item.filterTags || []).join(" ")} ${item.source || ""}`;

    const matchQuery =
      !lowerQ ||
      titleLower.includes(lowerQ) ||
      catLower.includes(lowerQ) ||
      String(item.year || "").includes(lowerQ) ||
      tagsStr.includes(lowerQ);

    const matchCategory =
      !category ||
      category === "all" ||
      catLower.includes(String(category).toLowerCase()) ||
      tagsStr.includes(String(category).toLowerCase());

    const matchSubCategory =
      !subCategory ||
      subCategory === "all" ||
      tagsStr.includes(String(subCategory).toLowerCase()) ||
      (String(subCategory).toLowerCase() === "tv series" && item.isTvShow) ||
      (String(subCategory).toLowerCase() === "anime" && item.type === "anime");

    const matchYear =
      !year || year === "all" || String(item.year || "") === String(year);

    const matchQuality =
      !quality ||
      quality === "all" ||
      String(item.maxQuality || "720p").toLowerCase() === String(quality).toLowerCase();

    const matchAudio =
      !audio ||
      audio === "all" ||
      String(item.audio || "SUB").toUpperCase() === String(audio).toUpperCase();

    const ratingVal = parseFloat(item.rating || "8.0") || 8.0;
    let matchFormat = true;
    if (format && format !== "all") {
      if (format === "top") {
        matchFormat = ratingVal >= 8.5;
      } else if (format === "series") {
        matchFormat = Boolean(item.isTvShow || item.format === "series");
      } else if (format === "single") {
        matchFormat = !item.isTvShow && item.format !== "series";
      } else if (format === "movie") {
        matchFormat = item.format === "movie" || !item.isTvShow;
      } else if (format === "airing" || format === "completed") {
        matchFormat = String(item.status || "").toLowerCase() === format;
      } else {
        matchFormat = String(item.format || "").toLowerCase() === String(format).toLowerCase();
      }
    }

    return (
      matchQuery &&
      matchCategory &&
      matchSubCategory &&
      matchYear &&
      matchQuality &&
      matchAudio &&
      matchFormat
    );
  });

  const sorted = [...filtered];
  if (sort === "top_rated") {
    sorted.sort((a, b) => (parseFloat(b.rating || 0) || 0) - (parseFloat(a.rating || 0) || 0));
  } else if (sort === "upcoming") {
    sorted.sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
  } else if (sort === "trending") {
    sorted.sort((a, b) => {
      const scoreA = (parseFloat(a.rating || 8) || 8) + (Number(a.year || 2024) >= 2025 ? 1.5 : 0);
      const scoreB = (parseFloat(b.rating || 8) || 8) + (Number(b.year || 2024) >= 2025 ? 1.5 : 0);
      return scoreB - scoreA;
    });
  }

  const safePageSize = Math.max(1, Number(pageSize) || 20);
  const totalItems = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const currentPage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const startIdx = (currentPage - 1) * safePageSize;
  const items = sorted.slice(startIdx, startIdx + safePageSize);

  return {
    items,
    totalItems,
    totalPages,
    currentPage,
    pageSize: safePageSize
  };
}
