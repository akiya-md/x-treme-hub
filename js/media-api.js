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
const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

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
  const isTvShow =
    raw.type?.toLowerCase().includes("tv") ||
    targetUrl.toLowerCase().includes("/tvshows/") ||
    targetUrl.toLowerCase().includes("/tv-show/");

  const defaultPoster =
    type === "anime"
      ? "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=500&q=80"
      : "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=500&q=80";

  return {
    id: encodeURIComponent(targetUrl || `${source}_${title}`),
    targetUrl,
    source,
    type,
    isTvShow,
    title,
    year,
    category:
      raw.category ||
      raw.genre ||
      (source === "sinhalasub" || source === "cinesubz" ? "Sinhala Sub" : "HD"),
    rating: String(raw.rating || raw.imdb || "8.4"),
    poster: pickRealCoverImage(raw, defaultPoster)
  };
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
    items.slice(0, 30).forEach((item) => {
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
      .slice(0, 120);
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
    if (!q) return filteredByMode.slice(0, 12);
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
 * Tries browser history first, then CineSubz, then CineVibes if needed.
 */
export async function searchMoviesSequential(queryText) {
  const q = (queryText || "").trim();
  if (!q) return [];

  const historyHits = getBrowserHistoryMatches(q, "movies");
  if (historyHits.length >= 3) {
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
 * 2. MOVIE / TV SHOW DETAILS BY SOURCE URL
 */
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

/**
 * 3. RESOLVE DOWNLOAD / STREAM LINK
 */
export async function resolveDownloadMirror(dlPageUrl, sourceHint = "") {
  const source = sourceHint || detectSourceFromUrl(dlPageUrl);
  const path = XTH_CONFIG.apis.downloadEndpoints[source] || XTH_CONFIG.apis.downloadEndpoints.cinesubz;
  const json = await fetchProxyJson(path, { url: dlPageUrl });
  const data = json?.data || json?.result || json;
  return data?.download_url || data?.url || data?.link || data?.dl || dlPageUrl;
}

/**
 * 4. ANIME SEARCH, INFO & EPISODE DOWNLOAD
 */
export async function searchAnime(queryText) {
  const q = (queryText || "").trim();
  if (!q) return [];
  const historyHits = getBrowserHistoryMatches(q, "anime");
  if (historyHits.length >= 3) {
    return historyHits;
  }
  const json = await fetchProxyJson(XTH_CONFIG.apis.anime.search, { q });
  const list = extractItemsArray(json).map((item) => normalizeMediaItem(item, "anime", "animeheaven"));
  recordBrowserHistoryItems(list, q);
  return list;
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

/**
 * 5. SEQUENTIAL AI FALLBACK (Gemini -> DeepSeek -> OpenAI)
 */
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

/**
 * 6. WEEKLY TOP 10 ALGORITHM & REAL API HYDRATOR
 * Ranks weekly Top 10 Movies & Anime using IMDb rating + watch popularity + freshness,
 * and caches once per week to save API tokens.
 */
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

/**
 * 7. SPECIAL LINK / ROUTE GENERATOR (Masks raw .html filenames)
 */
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

/**
 * 8. FIREBASE HELPER PLACEHOLDER (Ready for your keys)
 */
export function getFirebaseConfigStatus() {
  const fb = XTH_CONFIG.firebase || {};
  const configured = Boolean(fb.apiKey && fb.projectId);
  return {
    configured,
    projectId: fb.projectId || "NOT_CONFIGURED_YET",
    config: fb
  };
}
