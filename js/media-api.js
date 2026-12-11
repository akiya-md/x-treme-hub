/**
 * X Treme HUB - Token-Saving Sequential Fallback API Engine
 * Calls ONE provider at a time (CineSubz -> CineVibes -> SinhalaSub, and Gemini -> DeepSeek -> OpenAI)
 * and caches responses in sessionStorage so repeated searches spend ZERO tokens.
 */

import { XTH_CONFIG, countWords, getTodayKey } from "./config.js";

const CACHE_PREFIX = "xth_api_cache_v1_";
const AI_USAGE_KEY = "xth_ai_daily_usage";
const WEEKLY_REAL_MEDIA_KEY = "xth_weekly_real_media_v1";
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
    throw new Error(`Proxy HTTP ${res.status} on${path}`);
  }
  const json = await res.json();
  if (json?.status === false || json?.error) {
    throw new Error(json.error || `API returned error on ${path}`); }  writeCache(cacheKey, json); return json; }  function detectSourceFromUrl(targetUrl = "") { const lower = targetUrl.toLowerCase(); if (lower.includes("sinhalasub")) return "sinhalasub"; if (lower.includes("cinevibes")) return "cinevibes"; return "cinesubz"; }  function extractItemsArray(payload) { if (Array.isArray(payload)) return payload; if (Array.isArray(payload?.results)) return payload.results; if (Array.isArray(payload?.data)) return payload.data; if (Array.isArray(payload?.data?.results)) return payload.data.results; if (Array.isArray(payload?.movies)) return payload.movies; if (Array.isArray(payload?.animes)) return payload.animes; return []; }  function normalizeMediaItem(raw, type = "movie", forcedSource = "") { const targetUrl = raw.url \vert{}\vert{} raw.link \vert{}\vert{} raw.href \vert{}\vert{} ""; const source = forcedSource \vert{}\vert{} detectSourceFromUrl(targetUrl); const title = raw.title \vert{}\vert{} raw.name \vert{}\vert{} "Untitled"; const yearMatch = String(raw.year \vert{}\vert{} title).match(/\b(19\vert{}20)\d{2}\b/); const year = yearMatch ? Number(yearMatch[0]) : 2026; const isTvShow = raw.type?.toLowerCase().includes("tv") \vert{}\vert{} targetUrl.toLowerCase().includes("/tvshows/") \vert{}\vert{} targetUrl.toLowerCase().includes("/tv-show/");  const defaultPoster = type === "anime" ? "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=500&q=80" : "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=500&q=80";  return { id: encodeURIComponent(targetUrl \vert{}\vert{} `${source}_${title}`), targetUrl, source, type, isTvShow, title, year, category: raw.category \vert{}\vert{} raw.genre \vert{}\vert{} (source === "sinhalasub" \vert{}\vert{} source === "cinesubz" ? "Sinhala Sub" : "HD"), rating: raw.rating \vert{}\vert{} raw.imdb \vert{}\vert{} "8.4", poster: pickRealCoverImage(raw, defaultPoster) }; }  /** * 1. SEQUENTIAL MOVIE / TV SEARCH (Saves Tokens!) * Tries CineSubz first. ONLY if CineSubz fails or returns 0 items does it try CineVibes. */ export async function searchMoviesSequential(queryText) { const q = (queryText \vert{}\vert{} "").trim(); if (!q) return [];  for (const provider of XTH_CONFIG.apis.movieSearchProviders) { try { const json = await fetchProxyJson(provider.path, { [provider.queryParam]: q }); const rawList = extractItemsArray(json); if (rawList.length > 0) { return rawList.map((item) => normalizeMediaItem(item, "movie", provider.name)); } } catch (err) { console.warn(`[XTH Fallback] ${provider.name} failed, trying next source...`, err.message);
    }
  }

  return [];
}

/**
 * 2. MOVIE / TV SHOW DETAILS BY SOURCE URL
 * Automatically routes to CineSubz, SinhalaSub, or CineVibes based on the item URL.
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
        quality: lnk.quality || lnk.resolution || `Mirror ${i + 1}`, size: lnk.size \vert{}\vert{} "Direct", format: lnk.type \vert{}\vert{} "MP4 / Sub", dlPageUrl: lnk.url \vert{}\vert{} lnk.link \vert{}\vert{} targetUrl, source })) : [ { quality: "480p Saver", size: "420 MB", format: "MP4", dlPageUrl: targetUrl, source }, { quality: "720p HD", size: "950 MB", format: "MP4", dlPageUrl: targetUrl, source }, { quality: "1080p Full HD", size: "2.0 GB", format: "MP4", dlPageUrl: targetUrl, source } ];  const episodes = Array.isArray(data?.episodes) ? data.episodes : [];  return { targetUrl, source, isTv, title: data?.title \vert{}\vert{} data?.name \vert{}\vert{} "X Treme HUB Feature", poster: pickRealCoverImage( data, "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=500&q=80" ), synopsis: data?.description \vert{}\vert{} data?.synopsis \vert{}\vert{} data?.plot \vert{}\vert{} "Sinhala subtitled stream ready.", year: data?.year \vert{}\vert{} "2026", category: Array.isArray(data?.genres) ? data.genres[0] : data?.genre \vert{}\vert{} "Cinema", rating: data?.rating \vert{}\vert{} data?.imdb \vert{}\vert{} "8.5", mirrors, episodes }; }  /** * 3. RESOLVE DOWNLOAD / STREAM LINK (On-demand when user clicks 480p/720p/1080p) * Only spends 1 token when user actually clicks a quality button! */ export async function resolveDownloadMirror(dlPageUrl, sourceHint = "") { const source = sourceHint \vert{}\vert{} detectSourceFromUrl(dlPageUrl); const path = XTH_CONFIG.apis.downloadEndpoints[source] \vert{}\vert{} XTH_CONFIG.apis.downloadEndpoints.cinesubz; const json = await fetchProxyJson(path, { url: dlPageUrl }); const data = json?.data \vert{}\vert{} json?.result \vert{}\vert{} json; return data?.download_url \vert{}\vert{} data?.url \vert{}\vert{} data?.link \vert{}\vert{} data?.dl \vert{}\vert{} dlPageUrl; }  /** * 4. ANIME SEARCH, INFO & EPISODE DOWNLOAD */ export async function searchAnime(queryText) { const q = (queryText \vert{}\vert{} "").trim(); if (!q) return []; const json = await fetchProxyJson(XTH_CONFIG.apis.anime.search, { q }); return extractItemsArray(json).map((item) => normalizeMediaItem(item, "anime", "animeheaven")); }  export async function fetchAnimeDetails(animeUrl) { const json = await fetchProxyJson(XTH_CONFIG.apis.anime.info, { url: animeUrl }); const data = json?.data \vert{}\vert{} json?.result \vert{}\vert{} json; return { targetUrl: animeUrl, source: "animeheaven", title: data?.title \vert{}\vert{} "Anime Stream", poster: pickRealCoverImage( data, "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=500&q=80" ), synopsis: data?.synopsis \vert{}\vert{} data?.description \vert{}\vert{} "Anime episode stream ready.", totalEpisodes: Number(data?.episodes \vert{}\vert{} data?.total_episodes \vert{}\vert{} 12) }; }  export async function fetchAnimeEpisodeStream(animeUrl, episodeNumber = 1) { const json = await fetchProxyJson(XTH_CONFIG.apis.anime.download, { url: animeUrl, ep: episodeNumber }); const data = json?.data \vert{}\vert{} json?.result \vert{}\vert{} json; return data?.download_url \vert{}\vert{} data?.stream_url \vert{}\vert{} data?.url \vert{}\vert{} data?.link \vert{}\vert{} ""; }  /** * 5. SEQUENTIAL AI FALLBACK (Gemini -> DeepSeek -> OpenAI) * Enforces 10 messages/day & max 60 words per message. Calls only ONE AI endpoint per prompt. */ export async function askXtremeAiSequential(userPrompt) { const trimmed = (userPrompt \vert{}\vert{} "").trim(); if (!trimmed) throw new Error("Please enter a prompt.");  if (countWords(trimmed) > XTH_CONFIG.aiLimits.maxWordsPerMessage) { throw new Error(`Maximum ${XTH_CONFIG.aiLimits.maxWordsPerMessage} words allowed per AI message.`);
  }

  const today = getTodayKey();
  let usage = { date: today, count: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(AI_USAGE_KEY) || "{}");
    if (saved.date === today) usage = saved;
  } catch {}

  if (usage.count >= XTH_CONFIG.aiLimits.dailyMessageLimit) {
    throw new Error(`Daily AI limit reached (${XTH_CONFIG.aiLimits.dailyMessageLimit}/10).`); }  let aiAnswer = ""; for (const ai of XTH_CONFIG.apis.aiProviders) { try { const json = await fetchProxyJson(ai.path, { [ai.param]: trimmed }); const text = json?.reply \vert{}\vert{} json?.response \vert{}\vert{} json?.result \vert{}\vert{} json?.answer \vert{}\vert{} json?.text \vert{}\vert{} json?.data?.response \vert{}\vert{} json?.data?.text \vert{}\vert{} (typeof json?.data === "string" ? json.data : "");  if (text && String(text).trim()) { aiAnswer = String(text).trim(); break; // Stop immediately once one AI succeeds — saves remaining AI tokens! } } catch (err) { console.warn(`[XTH AI Fallback] ${ai.name} failed, trying next AI...`, err.message);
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
 * 6. REAL API BANNERS & CATALOG HYDRATOR (Token-Safe Weekly Cache)
 * Fetches real covers/banners from the API once per week and caches in localStorage.
 */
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
      tag: `REAL API MOVIE • ${movies[0].year || 2026}`,
      title: topMovieDetail?.title || movies[0].title,
      desc: topMovieDetail?.synopsis || "Live cover & details loaded from your movie API.",
      poster: topMovieDetail?.poster || movies[0].poster,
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
      type: "movie",
      url: movies[1].targetUrl,
      source: movies[1].source
    });
  }
  if (animes[0]) {
    banners.push({
      tag: `REAL API ANIME • ${animes[0].year || 2026}`,
      title: topAnimeDetail?.title || animes[0].title,
      desc: topAnimeDetail?.synopsis || "Live anime cover loaded from your anime API.",
      poster: topAnimeDetail?.poster || animes[0].poster,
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
