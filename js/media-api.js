/**
 * X Treme HUB - Token-Saving Sequential Fallback API Engine
 * Loads pages in windows (default 10 pages per batch), enforces strict category matching
 * when a category filter is active, and reports whether more results exist for Next.
 */

import { XTH_CONFIG, countWords, getTodayKey } from "./config.js";

const CACHE_PREFIX = "xth_api_cache_v1_";
const AI_USAGE_KEY = "xth_ai_daily_usage";
const WEEKLY_REAL_MEDIA_KEY = "xth_weekly_real_media_v1";
const BROWSER_HISTORY_MEDIA_KEY = "xth_browser_history_media_v1";
const WATCH_ANALYTICS_KEY = "xth_film_watch_analytics_v1";
const ROUTE_TOKEN_MAP_KEY = "xth_masked_route_tokens_v1";
const CATALOG_POOL_CACHE_KEY = "xth_real_catalog_pool_v4";
const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const CATALOG_POOL_TTL_MS = 30 * 60 * 1000;

const ALPHABET_SEEDS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

const REAL_MOVIE_SEEDS = [
  "Action",
  "Thriller",
  "Sci-Fi",
  "Drama",
  "Comedy",
  "Horror",
  "Sinhala",
  "Series",
  "Adventure",
  "Mystery",
  "Crime",
  "Romance",
  "Fantasy",
  "Family",
  "History",
  "War",
  "Animation",
  "Animated",
  "2026",
  "2025",
  "2024",
  "2023",
  "2022",
  "2021",
  "2020",
  "2019",
  "2018",
  "2017",
  "2016",
  "2015",
  "Movie",
  ...ALPHABET_SEEDS
];

const REAL_ANIME_SEEDS = [
  "Action",
  "Fantasy",
  "Adventure",
  "Mystery",
  "Shounen",
  "Supernatural",
  "Sci-Fi",
  "Drama",
  "Comedy",
  "Romance",
  "Dark",
  "Magic",
  "Demon",
  "Ninja",
  "2026",
  "2025",
  "2024",
  "2023",
  "2022",
  "2021",
  "2020",
  "2019",
  "2018",
  "Anime",
  ...ALPHABET_SEEDS
];

const CARTOON_SEEDS = [
  "Cartoon",
  "Cartoons",
  "Kung Fu Panda",
  "Tom and Jerry",
  "Ben 10",
  "Doraemon",
  "Scooby",
  "Looney Tunes",
  "Mickey Mouse",
  "Minions",
  "Despicable Me",
  "Shrek",
  "Ice Age",
  "Toy Story",
  "Madagascar",
  "Hotel Transylvania",
  "SpongeBob",
  "Peppa Pig",
  "Paw Patrol",
  "Oggy",
  "Kids"
];

export function isCartoonItem(item = {}) {
  const hay = `${item.title || ""} ${item.category || ""} ${item.subCategory || ""} ${item.mainCategory || ""} ${(item.filterTags || []).join(" ")} ${item.targetUrl || ""}`.toLowerCase();
  return /\b(cartoon|cartoons|animated|animation|kung\s*fu\s*panda|kungfu\s*panda|tom\s*&\s*jerry|tom\s+and\s+jerry|ben\s*10|doraemon|scooby|looney\s*tunes|mickey\s*mouse|minions?|despicable\s*me|shrek|ice\s*age|toy\s*story|madagascar|hotel\s*transylvania|spongebob|peppa\s*pig|paw\s*patrol|oggy|mr\.?\s*bean\s*animated|boss\s*baby|croods|how\s*to\s*train\s*your\s*dragon|zootopia|moana|encanto|ratatouille|finding\s*nemo|finding\s*dory|monsters\s*inc|monsters\s*university|wall-?e|tangled|wreck-?it\s*ralph|big\s*hero\s*6|secret\s*life\s*of\s*pets|smurfs|trolls|kid\s*show|kids\s*cartoon|children)\b/i.test(
    hay
  );
}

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

  const rawQualities = String(raw.quality || raw.qualities || raw.resolution || "");
  const qualities = [];
  if (/1080/i.test(rawQualities)) qualities.push("1080p");
  if (/720/i.test(rawQualities)) qualities.push("720p");
  if (/480/i.test(rawQualities)) qualities.push("480p");
  if (!qualities.length) {
    qualities.push("480p", "720p", "1080p");
  }

  const maxQuality =
    raw.maxQuality ||
    (qualities.includes("1080p")
      ? "1080p"
      : qualities.includes("720p")
        ? "720p"
        : "480p");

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

  const item = {
    id: raw.id || encodeURIComponent(targetUrl || `${type}_${source}_${title}`),
    targetUrl,
    source,
    type,
    isTvShow,
    format,
    status,
    audio,
    qualities,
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

  item.isCartoon = isCartoonItem(item);
  return item;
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

export function recordBrowserHistoryItems(items = [], queryLabel = "") {
  if (!Array.isArray(items) || !items.length) return;
  try {
    const existing = JSON.parse(localStorage.getItem(BROWSER_HISTORY_MEDIA_KEY) || "[]");
    const map = new Map(existing.map((it) => [it.targetUrl || it.title.toLowerCase(), it]));
    items.slice(0, 120).forEach((item) => {
      const key = item.targetUrl || item.title.toLowerCase();
      const prev = map.get(key);
      const mergedItem = {
        ...prev,
        ...item,
        searchTerms: Array.from(
          new Set([...(prev?.searchTerms || []), ...(queryLabel ? [queryLabel.toLowerCase()] : [])])
        ),
        lastSeenAt: Date.now(),
        hits: (prev?.hits || 0) + 1
      };
      mergedItem.isCartoon = isCartoonItem(mergedItem);
      map.set(key, mergedItem);
    });
    const merged = Array.from(map.values())
      .sort((a, b) => (b.lastSeenAt || 0) - (a.lastSeenAt || 0))
      .slice(0, 500);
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
    if (!q) return filteredByMode.slice(0, 120);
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

export async function searchMoviesSequential(queryText) {
  const q = (queryText || "").trim();
  if (!q) return [];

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

  return getBrowserHistoryMatches(q, "movies");
}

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

function getPoolScopeKey(mode, scopeTag = "default") {
  return `${CATALOG_POOL_CACHE_KEY}_${mode}_${String(scopeTag || "default").toLowerCase()}`;
}

function readCatalogPoolState(mode, scopeTag = "default") {
  try {
    const raw = sessionStorage.getItem(getPoolScopeKey(mode, scopeTag));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() - parsed.fetchedAt > CATALOG_POOL_TTL_MS) return null;
    return {
      items: Array.isArray(parsed.items) ? parsed.items : [],
      seedsUsedCount: Number(parsed.seedsUsedCount || 0)
    };
  } catch {
    return null;
  }
}

function writeCatalogPoolState(mode, scopeTag = "default", items = [], seedsUsedCount = 0) {
  try {
    sessionStorage.setItem(
      getPoolScopeKey(mode, scopeTag),
      JSON.stringify({
        fetchedAt: Date.now(),
        items,
        seedsUsedCount
      })
    );
  } catch {}
}

function buildSeedListForContext({
  normalizedMode,
  isCartoonSelected,
  query = "",
  category = "all",
  subCategory = "all",
  year = "all",
  format = "all"
}) {
  const prioritySeeds = [];
  const pushUnique = (val) => {
    const clean = String(val || "").trim();
    if (!clean) return;
    if (!prioritySeeds.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      prioritySeeds.push(clean);
    }
  };

  if (query) pushUnique(query);
  if (isCartoonSelected) {
    CARTOON_SEEDS.forEach(pushUnique);
    return prioritySeeds;
  }

  if (category && category !== "all") pushUnique(category);
  if (subCategory && subCategory !== "all" && subCategory !== "TV Series") {
    pushUnique(subCategory);
  }
  if (subCategory === "TV Series" || format === "series") {
    pushUnique("Series");
  }
  if (year && String(year).toLowerCase() !== "all") {
    pushUnique(String(year).trim());
  }

  const baseSeeds =
    normalizedMode === "anime"
      ? [...REAL_ANIME_SEEDS]
      : [...REAL_MOVIE_SEEDS, ...CARTOON_SEEDS];

  baseSeeds.forEach(pushUnique);
  return prioritySeeds;
}

/**
 * Loads only enough seeds to cover `targetPages` (e.g. first 10 pages = ~200 items).
 * Also returns `exhaustedAllSeeds` so the UI knows whether more seeds remain to pull.
 */
export async function buildRealCatalogPoolWithMeta(
  mode = "movies",
  extraSeed = "",
  options = {}
) {
  const normalizedMode = mode === "anime" ? "anime" : "movies";
  const isCartoonSelected =
    String(extraSeed || "").toLowerCase() === "cartoon" ||
    String(extraSeed || "").toLowerCase() === "cartoons" ||
    String(options.subCategory || "").toLowerCase() === "cartoon";

  const scopeTag = [
    isCartoonSelected ? "cartoon" : "standard",
    options.query ? `q_${options.query.toLowerCase()}` : "",
    options.category && options.category !== "all" ? `cat_${options.category.toLowerCase()}` : "",
    options.subCategory && options.subCategory !== "all" ? `sub_${options.subCategory.toLowerCase()}` : "",
    options.year && options.year !== "all" ? `yr_${String(options.year).toLowerCase()}` : ""
  ]
    .filter(Boolean)
    .join("_") || "default";

  const pageSize = Math.max(1, Number(options.pageSize) || XTH_CONFIG.catalogPagination?.pageSize || 20);
  const initialPages = Math.max(1, Number(XTH_CONFIG.catalogPagination?.initialPagesLoaded) || 10);
  const targetPages = Math.max(initialPages, Number(options.targetPages) || initialPages);
  const desiredMinItems = targetPages * pageSize;

  const historyItems = getBrowserHistoryMatches("", normalizedMode);
  const cachedState = readCatalogPoolState(normalizedMode, scopeTag);

  const seeds = buildSeedListForContext({
    normalizedMode,
    isCartoonSelected,
    query: options.query || (!isCartoonSelected && extraSeed ? extraSeed : ""),
    category: options.category || "all",
    subCategory: options.subCategory || "all",
    year: options.year || "all",
    format: options.format || "all"
  });

  if (extraSeed && !options.query && !isCartoonSelected) {
    seeds.unshift(extraSeed);
  }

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
      const mergedItem = {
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
      };
      mergedItem.isCartoon = isCartoonItem(mergedItem) || isCartoonSelected;
      collectedMap.set(key, mergedItem);
    }
  };

  addItems(historyItems);
  let seedCursor = 0;
  if (cachedState && cachedState.items.length > 0) {
    addItems(cachedState.items);
    seedCursor = Math.min(seeds.length, cachedState.seedsUsedCount || 0);
  }

  const batchSize = 3;
  while (collectedMap.size < desiredMinItems && seedCursor < seeds.length) {
    const chunk = seeds.slice(seedCursor, seedCursor + batchSize);
    seedCursor += chunk.length;

    await Promise.all(
      chunk.map(async (seed) => {
        try {
          const hits =
            normalizedMode === "anime"
              ? await searchAnime(seed)
              : await searchMoviesSequential(seed);
          addItems(hits, seed);
        } catch {}
      })
    );
  }

  const list = Array.from(collectedMap.values());
  if (list.length > 0) {
    writeCatalogPoolState(normalizedMode, scopeTag, list, seedCursor);
  }
  return {
    items: list,
    exhaustedAllSeeds: seedCursor >= seeds.length
  };
}

export async function buildRealCatalogPool(
  mode = "movies",
  extraSeed = "",
  options = {}
) {
  const res = await buildRealCatalogPoolWithMeta(mode, extraSeed, options);
  return res.items;
}

function escapeRegex(str = "") {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesStrictCategory(item, categoryVal = "") {
  const cat = String(categoryVal || "").trim().toLowerCase();
  if (!cat || cat === "all") return true;

  const titleLower = String(item.title || "").toLowerCase();
  const genreOrCatLower = String(item.category || "").toLowerCase();
  const tags = Array.isArray(item.filterTags)
    ? item.filterTags.map((t) => String(t).toLowerCase())
    : [];

  // Special handling for 18+ / Adult / Mature
  if (cat === "18+") {
    return /\b(18\+|adult|nsfw|erotic)\b/i.test(`${titleLower} ${genreOrCatLower} ${tags.join(" ")}`);
  }

  // Exact or token/word boundary match on genre/category, tags, or title
  const wordRegex = new RegExp(`\\b${escapeRegex(cat)}\\b`, "i");
  const matchesGenre = wordRegex.test(genreOrCatLower) || genreOrCatLower.includes(cat);
  const matchesTag = tags.some((t) => t === cat || wordRegex.test(t));
  const matchesTitle = wordRegex.test(titleLower);

  return matchesGenre || matchesTag || matchesTitle;
}

function filterAndSortPool(pool = [], {
  query = "",
  category = "all",
  subCategory = "all",
  format = "all",
  sort = "default",
  year = "all",
  quality = "all",
  audio = "all"
} = {}) {
  const lowerQ = String(query || "").trim().toLowerCase();
  const cleanYear = String(year || "all").trim();
  const isCartoonSelected = String(subCategory || "").toLowerCase() === "cartoon";

  const filtered = pool.filter((item) => {
    const itemIsCartoon = Boolean(item.isCartoon ?? isCartoonItem(item));

    if (isCartoonSelected) {
      if (!itemIsCartoon) return false;
    } else if (itemIsCartoon) {
      return false;
    }

    const titleLower = String(item.title || "").toLowerCase();
    const catLower = String(item.category || "").toLowerCase();
    const tagsStr = `${titleLower} ${catLower} ${(item.filterTags || []).join(" ")} ${item.source || ""}`;

    const matchQuery =
      !lowerQ ||
      titleLower.includes(lowerQ) ||
      catLower.includes(lowerQ) ||
      String(item.year || "").includes(lowerQ) ||
      tagsStr.includes(lowerQ);

    // Strict category filter when a specific category is selected
    const matchCategory = matchesStrictCategory(item, category);

    const matchSubCategory =
      !subCategory ||
      subCategory === "all" ||
      isCartoonSelected ||
      tagsStr.includes(String(subCategory).toLowerCase()) ||
      (String(subCategory).toLowerCase() === "tv series" && item.isTvShow) ||
      (String(subCategory).toLowerCase() === "anime" && item.type === "anime");

    const matchYear =
      !cleanYear ||
      cleanYear.toLowerCase() === "all" ||
      String(item.year || "").includes(cleanYear) ||
      titleLower.includes(cleanYear.toLowerCase());

    const targetQual = String(quality || "all").toLowerCase();
    const itemQualList = Array.isArray(item.qualities)
      ? item.qualities.map((x) => String(x).toLowerCase())
      : [String(item.maxQuality || "720p").toLowerCase()];
    const matchQuality =
      !targetQual ||
      targetQual === "all" ||
      itemQualList.includes(targetQual) ||
      String(item.maxQuality || "").toLowerCase() === targetQual;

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

  return sorted;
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
  const safePageSize = Math.max(1, Number(pageSize) || 20);
  const requestedPage = Math.max(1, Number(page) || 1);
  const initialPages = Math.max(1, Number(XTH_CONFIG.catalogPagination?.initialPagesLoaded) || 10);
  const windowSize = Math.max(1, Number(XTH_CONFIG.catalogPagination?.pageWindowSize) || 10);

  const currentWindowEndPage =
    requestedPage <= initialPages
      ? initialPages
      : Math.ceil(requestedPage / windowSize) * windowSize;

  let targetPages = Math.max(initialPages, currentWindowEndPage);
  let sorted = [];
  let exhaustedAllSeeds = false;

  for (let pass = 0; pass < 6; pass++) {
    const built = await buildRealCatalogPoolWithMeta(
      normalizedMode,
      q || (String(subCategory || "").toLowerCase() === "cartoon" ? "Cartoon" : ""),
      {
        query: q,
        category,
        subCategory,
        year,
        format,
        pageSize: safePageSize,
        targetPages
      }
    ).catch(() => ({ items: [], exhaustedAllSeeds: true }));

    exhaustedAllSeeds = Boolean(built.exhaustedAllSeeds);

    sorted = filterAndSortPool(built.items || [], {
      query: q,
      category,
      subCategory,
      format,
      sort,
      year,
      quality,
      audio
    });

    // If strict category/filters have no results or seeds are exhausted, stop pulling more seeds
    if (sorted.length >= targetPages * safePageSize || exhaustedAllSeeds) {
      break;
    }
    targetPages += windowSize;
  }

  const totalItems = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const currentPage = Math.min(requestedPage, totalPages);
  const startIdx = (currentPage - 1) * safePageSize;
  const items = sorted.slice(startIdx, startIdx + safePageSize);
  const hasMoreResults = totalItems > 0 && (currentPage < totalPages || !exhaustedAllSeeds);

  return {
    items,
    totalItems,
    totalPages,
    currentPage,
    pageSize: safePageSize,
    hasMoreResults
  };
}

export async function fetchMovieOrTvDetails(targetUrl) {
  const source = detectSourceFromUrl(targetUrl);
  const isTv = targetUrl.toLowerCase().includes("/tvshows/") || targetUrl.toLowerCase().includes("/tv-show/");

  const endpointMap = isTv ? XTH_CONFIG.apis.tvShowEndpoints : XTH_CONFIG.apis.movieDetailEndpoints;
  const path = endpointMap[source] || XTH_CONFIG.apis.movieDetailEndpoints.cinesubz;

  const json = await fetchProxyJson(path, { url: targetUrl });
  const data = json?.data || json?.result || json;

  const rawLinks = Array.isArray(data?.downloads)
    ? data.downloads
    : Array.isArray(data?.links)
      ? data.links
      : Array.isArray(data?.dl_links)
        ? data.dl_links
        : [];

  const mirrors = rawLinks.length
    ? rawLinks.map((lnk, i) => ({
        quality: lnk.quality || lnk.resolution || `Mirror ${i + 1}`,
        size: lnk.size || "Direct",
        format: lnk.type || "MP4 / Sub",
        dlPageUrl: lnk.url || lnk.link || targetUrl,
        source
      }))
    : [
        { quality: "480p Saver", size: "420 MB", format: "MP4", dlPageUrl: targetUrl, source },
        { quality: "720p HD", size: "950 MB", format: "MP4", dlPageUrl: targetUrl, source },
        { quality: "1080p Full HD", size: "2.0 GB", format: "MP4", dlPageUrl: targetUrl, source }
      ];

  const episodes = Array.isArray(data?.episodes) ? data.episodes : [];

  const detailObj = {
    targetUrl,
    source,
    isTv,
    title: data?.title || data?.name || "X Treme HUB Feature",
    poster: pickRealCoverImage(
      data,
      "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=500&q=80"
    ),
    synopsis: data?.description || data?.synopsis || data?.plot || "Sinhala subtitled stream ready.",
    year: data?.year || "2026",
    category: Array.isArray(data?.genres) ? data.genres[0] : data?.genre || "Cinema",
    rating: String(data?.rating || data?.imdb || "8.5"),
    mirrors,
    episodes
  };

  recordBrowserHistoryItems([detailObj], detailObj.title);
  recordFilmWatchEvent(detailObj);
  return detailObj;
}

export async function resolveDownloadMirror(dlPageUrl, sourceHint = "") {
  const source = sourceHint || detectSourceFromUrl(dlPageUrl);
  const path = XTH_CONFIG.apis.downloadEndpoints[source] || XTH_CONFIG.apis.downloadEndpoints.cinesubz;
  const json = await fetchProxyJson(path, { url: dlPageUrl });
  const data = json?.data || json?.result || json;
  return data?.download_url || data?.url || data?.link || data?.dl || dlPageUrl;
}

export async function searchAnime(queryText) {
  const q = (queryText || "").trim();
  if (!q) return [];
  const json = await fetchProxyJson(XTH_CONFIG.apis.anime.search, { q });
  const list = extractItemsArray(json).map((item) => normalizeMediaItem(item, "anime", "animeheaven"));
  recordBrowserHistoryItems(list, q);
  return list.length ? list : getBrowserHistoryMatches(q, "anime");
}

export async function fetchAnimeDetails(animeUrl) {
  const json = await fetchProxyJson(XTH_CONFIG.apis.anime.info, { url: animeUrl });
  const data = json?.data || json?.result || json;
  const detail = {
    targetUrl: animeUrl,
    source: "animeheaven",
    title: data?.title || "Anime Stream",
    poster: pickRealCoverImage(
      data,
      "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=500&q=80"
    ),
    synopsis: data?.synopsis || data?.description || "Anime episode stream ready.",
    totalEpisodes: Number(data?.episodes || data?.total_episodes || 12),
    rating: String(data?.rating || data?.imdb || "8.8"),
    year: data?.year || "2026",
    category: "Anime"
  };
  recordBrowserHistoryItems([detail], detail.title);
  recordFilmWatchEvent({ ...detail, type: "anime" });
  return detail;
}

export async function fetchAnimeEpisodeStream(animeUrl, episodeNumber = 1) {
  const json = await fetchProxyJson(XTH_CONFIG.apis.anime.download, { url: animeUrl, ep: episodeNumber });
  const data = json?.data || json?.result || json;
  return data?.download_url || data?.stream_url || data?.url || data?.link || "";
}

export async function askXtremeAiSequential(userPrompt) {
  const trimmed = (userPrompt || "").trim();
  if (!trimmed) throw new Error("Please enter a prompt.");

  if (countWords(trimmed) > XTH_CONFIG.aiLimits.maxWordsPerMessage) {
    throw new Error(`Maximum ${XTH_CONFIG.aiLimits.maxWordsPerMessage} words allowed per AI message.`);
  }

  const today = getTodayKey();
  let usage = { date: today, count: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(AI_USAGE_KEY) || "{}");
    if (saved.date === today) usage = saved;
  } catch {}

  if (usage.count >= XTH_CONFIG.aiLimits.dailyMessageLimit) {
    throw new Error(`Daily AI limit reached (${XTH_CONFIG.aiLimits.dailyMessageLimit}/10).`);
  }

  let aiAnswer = "";
  for (const ai of XTH_CONFIG.apis.aiProviders) {
    try {
      const json = await fetchProxyJson(ai.path, { [ai.param]: trimmed });
      const text =
        json?.reply ||
        json?.response ||
        json?.result ||
        json?.answer ||
        json?.text ||
        json?.data?.response ||
        json?.data?.text ||
        (typeof json?.data === "string" ? json.data : "");

      if (text && String(text).trim()) {
        aiAnswer = String(text).trim();
        break;
      }
    } catch (err) {
      console.warn(`[XTH AI Fallback] ${ai.name} failed, trying next AI...`, err.message);
    }
  }

  if (!aiAnswer) {
    throw new Error("All AI providers are currently busy. Try again shortly.");
  }

  const nextCount = usage.count + 1;
  localStorage.setItem(AI_USAGE_KEY, JSON.stringify({ date: today, count: nextCount }));

  const capped60Words = aiAnswer
    .split(/\s+/)
    .slice(0, XTH_CONFIG.aiLimits.maxWordsPerMessage)
    .join(" ");

  return {
    reply: capped60Words,
    remainingToday: Math.max(0, XTH_CONFIG.aiLimits.dailyMessageLimit - nextCount)
  };
}

export function computeWeeklyTop10(items = [], limit = 10) {
  const watchMap = (() => {
    try {
      return JSON.parse(localStorage.getItem(WATCH_ANALYTICS_KEY) || "{}");
    } catch {
      return {};
    }
  })();

  return [...items]
    .map((it) => {
      const wKey = it.targetUrl || (it.title || "").toLowerCase();
      const views = Number(watchMap[wKey]?.views || 0);
      const imdb = parseFloat(it.rating || "8.0") || 8.0;
      const yearBoost = Number(it.year || 2024) >= 2025 ? 1.2 : 0.4;
      const weeklyScore = imdb * 10 + views * 3.5 + yearBoost;
      return { ...it, weeklyScore };
    })
    .sort((a, b) => b.weeklyScore - a.weeklyScore)
    .slice(0, limit)
    .map((it, index) => ({ ...it, rank: index + 1 }));
}

export async function loadWeeklyRealBannersAndCatalog({
  movieSeedQuery = "spider",
  animeSeedQuery = "naruto"
} = {}) {
  try {
    const cached = JSON.parse(localStorage.getItem(WEEKLY_REAL_MEDIA_KEY) || "null");
    if (cached && Date.now() - cached.fetchedAt < ONE_WEEK_MS && cached.banners?.length) {
      return cached;
    }
  } catch {}

  const [movies, animes] = await Promise.all([
    searchMoviesSequential(movieSeedQuery).catch(() => []),
    searchAnime(animeSeedQuery).catch(() => [])
  ]);

  let topMovieDetail = null;
  if (movies[0]?.targetUrl) {
    topMovieDetail = await fetchMovieOrTvDetails(movies[0].targetUrl).catch(() => null);
  }

  let topAnimeDetail = null;
  if (animes[0]?.targetUrl) {
    topAnimeDetail = await fetchAnimeDetails(animes[0].targetUrl).catch(() => null);
  }

  const banners = [];
  if (movies[0]) {
    banners.push({
      tag: `WEEKLY TOP MOVIE • ${movies[0].year || 2026}`,
      title: topMovieDetail?.title || movies[0].title,
      desc: topMovieDetail?.synopsis || "Live cover & details loaded from your movie API.",
      poster: topMovieDetail?.poster || movies[0].poster,
      rating: topMovieDetail?.rating || movies[0].rating || "8.8",
      category: topMovieDetail?.category || movies[0].category || "Cinema",
      type: "movie",
      url: movies[0].targetUrl,
      source: movies[0].source
    });
  }
  if (movies[1]) {
    banners.push({
      tag: `FEATURED PICK • ${movies[1].year || 2026}`,
      title: movies[1].title,
      desc: "Browse more titles or search any movie to load live results.",
      poster: movies[1].poster,
      rating: movies[1].rating || "8.5",
      category: movies[1].category || "Cinema",
      type: "movie",
      url: movies[1].targetUrl,
      source: movies[1].source
    });
  }
  if (animes[0]) {
    banners.push({
      tag: `WEEKLY TOP ANIME • ${animes[0].year || 2026}`,
      title: topAnimeDetail?.title || animes[0].title,
      desc: topAnimeDetail?.synopsis || "Live anime cover loaded from your anime API.",
      poster: topAnimeDetail?.poster || animes[0].poster,
      rating: topAnimeDetail?.rating || animes[0].rating || "9.1",
      category: "Anime",
      type: "anime",
      url: animes[0].targetUrl,
      source: "animeheaven"
    });
  }

  const payload = {
    fetchedAt: Date.now(),
    banners,
    movies,
    animes
  };

  if (banners.length || movies.length || animes.length) {
    try {
      localStorage.setItem(WEEKLY_REAL_MEDIA_KEY, JSON.stringify(payload));
    } catch {}
  }

  return payload;
}

export function generateMaskedRouteUrl(targetPageOrUrl = "index.html") {
  if (!XTH_CONFIG.security.maskRawHtmlPaths) return targetPageOrUrl;
  try {
    let map = JSON.parse(sessionStorage.getItem(ROUTE_TOKEN_MAP_KEY) || "{}");
    let token = Object.keys(map).find((k) => map[k] === targetPageOrUrl);
    if (!token) {
      token = "x_" + btoa(unescape(encodeURIComponent(targetPageOrUrl))).replace(/=/g, "").slice(-10) + "_" + Math.random().toString(36).slice(2, 6);
      map[token] = targetPageOrUrl;
      sessionStorage.setItem(ROUTE_TOKEN_MAP_KEY, JSON.stringify(map));
    }
    return `index.html?r=${encodeURIComponent(token)}`;
  } catch {
    return targetPageOrUrl;
  }
}

export function resolveMaskedRouteToken(token) {
  if (!token) return null;
  try {
    const map = JSON.parse(sessionStorage.getItem(ROUTE_TOKEN_MAP_KEY) || "{}");
    return map[token] || null;
  } catch {
    return null;
  }
}

export function getFirebaseConfigStatus() {
  const fb = XTH_CONFIG.firebase || {};
  const configured = Boolean(fb.apiKey && fb.projectId);
  return {
    configured,
    projectId: fb.projectId || "NOT_CONFIGURED_YET",
    config: fb
  };
}
