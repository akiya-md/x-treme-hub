/**
 * X Treme HUB - Token-Saving Sequential Fallback API Engine
 * Calls ONE provider at a time (CineSubz -> CineVibes -> SinhalaSub, and Gemini -> DeepSeek -> OpenAI)
 * and caches responses in sessionStorage so repeated searches spend ZERO tokens.
 */

import { XTH_CONFIG, countWords, getTodayKey } from "./config.js";

const CACHE_PREFIX = "xth_api_cache_v1_";
const AI_USAGE_KEY = "xth_ai_daily_usage";

function getApiKey() {
  return localStorage.getItem("xth_shaggy_api_key") || XTH_CONFIG.apis.apiKey;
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

  return {
    id: encodeURIComponent(targetUrl || `${source}_${title}`),
    targetUrl,
    source,
    type,
    isTvShow,
    title,
    year,
    category: raw.category || raw.genre || (source === "sinhalasub" || source === "cinesubz" ? "Sinhala Sub" : "HD"),
    rating: raw.rating || raw.imdb || "8.4",
    poster:
      raw.poster ||
      raw.image ||
      raw.thumbnail ||
      raw.img ||
      "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=500&q=80"
  };
}

/**
 * 1. SEQUENTIAL MOVIE / TV SEARCH (Saves Tokens!)
 * Tries CineSubz first. ONLY if CineSubz fails or returns 0 items does it try CineVibes.
 */
export async function searchMoviesSequential(queryText) {
  const q = (queryText || "").trim();
  if (!q) return [];

  for (const provider of XTH_CONFIG.apis.movieSearchProviders) {
    try {
      const json = await fetchProxyJson(provider.path, { [provider.queryParam]: q });
      const rawList = extractItemsArray(json);
      if (rawList.length > 0) {
        return rawList.map((item) => normalizeMediaItem(item, "movie", provider.name));
      }
    } catch (err) {
      console.warn(`[XTH Fallback] ${provider.name} failed, trying next source...`, err.message);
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

  return {
    targetUrl,
    source,
    isTv,
    title: data?.title || data?.name || "X Treme HUB Feature",
    poster: data?.poster || data?.image || data?.thumbnail || "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=500&q=80",
    synopsis: data?.description || data?.synopsis || data?.plot || "Sinhala subtitled stream ready.",
    year: data?.year || "2026",
    category: Array.isArray(data?.genres) ? data.genres[0] : data?.genre || "Cinema",
    rating: data?.rating || data?.imdb || "8.5",
    mirrors,
    episodes
  };
}

/**
 * 3. RESOLVE DOWNLOAD / STREAM LINK (On-demand when user clicks 480p/720p/1080p)
 * Only spends 1 token when user actually clicks a quality button!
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
  const json = await fetchProxyJson(XTH_CONFIG.apis.anime.search, { q });
  return extractItemsArray(json).map((item) => normalizeMediaItem(item, "anime", "animeheaven"));
}

export async function fetchAnimeDetails(animeUrl) {
  const json = await fetchProxyJson(XTH_CONFIG.apis.anime.info, { url: animeUrl });
  const data = json?.data || json?.result || json;
  return {
    targetUrl: animeUrl,
    source: "animeheaven",
    title: data?.title || "Anime Stream",
    poster: data?.poster || data?.image || "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=500&q=80",
    synopsis: data?.synopsis || data?.description || "Anime episode stream ready.",
    totalEpisodes: Number(data?.episodes || data?.total_episodes || 12)
  };
}

export async function fetchAnimeEpisodeStream(animeUrl, episodeNumber = 1) {
  const json = await fetchProxyJson(XTH_CONFIG.apis.anime.download, {
    url: animeUrl,
    ep: episodeNumber
  });
  const data = json?.data || json?.result || json;
  return data?.download_url || data?.stream_url || data?.url || data?.link || "";
}

/**
 * 5. SEQUENTIAL AI FALLBACK (Gemini -> DeepSeek -> OpenAI)
 * Enforces 10 messages/day & max 60 words per message. Calls only ONE AI endpoint per prompt.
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
        break; // Stop immediately once one AI succeeds — saves remaining AI tokens!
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

  // Cap output strictly at 60 words
  const capped60Words = aiAnswer
    .split(/\s+/)
    .slice(0, XTH_CONFIG.aiLimits.maxWordsPerMessage)
    .join(" ");

  return {
    reply: capped60Words,
    remainingToday: Math.max(0, XTH_CONFIG.aiLimits.dailyMessageLimit - nextCount)
  };
}