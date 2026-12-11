/**
 * X Treme HUB - Internationalization (i18n) Module
 * Default: English ("en")
 * Supported: English ("en"), Tamil ("ta"), Sinhala ("si"),
 *            Korean ("ko"), Japanese ("ja"), Arabic ("ar")
 */

import { XTH_CONFIG } from "./config.js";

const STORAGE_LANG_KEY = "xth_selected_language";

export const XTH_TRANSLATIONS = {
  en: {
    brandName: "X Treme HUB",
    welcomeTitle: "Welcome to X Treme HUB",
    welcomeMessage: "Step into the monochrome cinema & community hub. Browse and watch freely, or sign in with Google to chat, build playlists, and rank in the Top 100.",
    signInGoogle: "Continue with Google",
    signOut: "Sign Out",
    guestNotice: "Guest mode active: browse and watch anytime. Sign in with Google for chats, friends, library, and AI.",
    navHome: "Home",
    navAnime: "Anime",
    navMovies: "Movies",
    navFriends: "Friends & Chat",
    navProfile: "Profile",
    navLeaderboard: "Top 100",
    navAdmin: "Admin Panel",
    switchToAnime: "Anime Mode",
    switchToMovies: "Movies Mode",
    trendingMovies: "Trending Movies",
    trendingAnime: "Trending Anime",
    animeSeries: "Anime TV Series",
    movieSeries: "Movie Series",
    searchPlaceholder: "Search anime, movies, genres, or years...",
    allCategories: "All Categories",
    allYears: "All Years",
    watchNow: "Watch Now",
    downloadQuality: "Quality & Mirrors (480p / 720p / 1080p)",
    wishlist: "Wishlist",
    playlists: "Playlists",
    likes: "Liked",
    watchHistory: "Watch History",
    globalChat: "Global Community",
    hideMessages: "Hide Messages",
    showMessages: "Show Messages",
    lastMessageAt: "Last message",
    adminSupport: "Admin Support",
    blockUser: "Block",
    unblockUser: "Unblock",
    aiSupporter: "X Treme AI",
    aiQuotaLabel: "Daily AI messages left",
    aiWordLimitNote: "Max 60 words per message • 10 messages/day",
    languageLabel: "Language"
  },

  ta: {
    brandName: "X Treme HUB",
    welcomeTitle: "X Treme HUB-க்கு வரவேற்கிறோம்",
    welcomeMessage: "கருப்பு-வெள்ளை சினிமா மற்றும் சமூக தளத்திற்கு வருக. சுதந்திரமாக பார்க்கலாம்; அரட்டை, பிளேலிஸ்ட் மற்றும் டாப் 100-க்கு Google மூலம் இணையுங்கள்.",
    signInGoogle: "Google மூலம் தொடரவும்",
    signOut: "வெளியேறு",
    guestNotice: "விருந்தினர் முறை: படங்களைப் பார்க்கலாம். அரட்டை, நண்பர்கள், லைப்ரரி மற்றும் AI-க்கு உள்நுழையவும்.",
    navHome: "முகப்பு",
    navAnime: "அனிமே",
    navMovies: "திரைப்படங்கள்",
    navFriends: "நண்பர்கள் & அரட்டை",
    navProfile: "சுயவிவரம்",
    navLeaderboard: "டாப் 100",
    navAdmin: "நிர்வாகப் பலகம்",
    switchToAnime: "அனிமே முறை",
    switchToMovies: "படங்கள் முறை",
    trendingMovies: "டிரெண்டிங் படங்கள்",
    trendingAnime: "டிரெண்டிங் அனிமே",
    animeSeries: "அனிமே தொடர்கள்",
    movieSeries: "திரைப்படத் தொடர்கள்",
    searchPlaceholder: "அனிமே, படங்கள், வகை அல்லது ஆண்டு தேடுங்கள்...",
    allCategories: "அனைத்து வகைகள்",
    allYears: "அனைத்து ஆண்டுகள்",
    watchNow: "இப்போது பார்",
    downloadQuality: "தரம் & மிரர்கள் (480p / 720p / 1080p)",
    wishlist: "விருப்பப்பட்டியல்",
    playlists: "பிளேலிஸ்ட்கள்",
    likes: "விரும்பியவை",
    watchHistory: "பார்த்த வரலாறு",
    globalChat: "உலகளாவிய சமூகம்",
    hideMessages: "செய்திகளை மறை",
    showMessages: "செய்திகளைக் காட்டு",
    lastMessageAt: "கடைசி செய்தி",
    adminSupport: "நிர்வாக உதவி",
    blockUser: "தடு",
    unblockUser: "தடை நீக்கு",
    aiSupporter: "X Treme AI",
    aiQuotaLabel: "இன்றைய மீதமுள்ள AI செய்திகள்",
    aiWordLimitNote: "ஒரு செய்திக்கு அதிகபட்சம் 60 வார்த்தைகள் • நாளுக்கு 10 செய்திகள்",
    languageLabel: "மொழி"
  },

  si: {
    brandName: "X Treme HUB",
    welcomeTitle: "X Treme HUB වෙත සාදරයෙන් පිළිගනිමු",
    welcomeMessage: "Black & White cinema සහ community hub එකට සාදරයෙන් පිළිගනිමු. නිදහසේ බලන්න; Chat, Playlists, Friends, AI සහ Top 100 සඳහා Google login වන්න.",
    signInGoogle: "Google සමඟ පිවිසෙන්න",
    signOut: "ඉවත් වන්න",
    guestNotice: "Guest mode: Movies & Anime බලන්න පුළුවන්. Chat, Friends, Library සහ AI සඳහා Google login අවශ්‍යයි.",
    navHome: "මුල් පිටුව",
    navAnime: "ඇනිමේ (Anime)",
    navMovies: "චිත්‍රපට (Movies)",
    navFriends: "මිතුරන් & Chat",
    navProfile: "ගිණුම",
    navLeaderboard: "Top 100",
    navAdmin: "Admin Panel",
    switchToAnime: "Anime Mode",
    switchToMovies: "Movies Mode",
    trendingMovies: "Trending Movies",
    trendingAnime: "Trending Anime",
    animeSeries: "Anime TV Series",
    movieSeries: "Movie Series",
    searchPlaceholder: "Anime, Movies, categories හෝ year සොයන්න...",
    allCategories: "සියලු Categories",
    allYears: "සියලු Years",
    watchNow: "දැන් බලන්න",
    downloadQuality: "Quality & Mirrors (480p / 720p / 1080p)",
    wishlist: "Wishlist",
    playlists: "Playlists",
    likes: "Liked",
    watchHistory: "Watch History",
    globalChat: "Global Community",
    hideMessages: "Messages සඟවන්න",
    showMessages: "Messages පෙන්වන්න",
    lastMessageAt: "අවසන් message එක",
    adminSupport: "Admin Support",
    blockUser: "Block",
    unblockUser: "Unblock",
    aiSupporter: "X Treme AI",
    aiQuotaLabel: "අද ඉතිරි AI messages",
    aiWordLimitNote: "එක message එකකට උපරිම words 60 • දිනකට messages 10",
    languageLabel: "භාෂාව"
  },

  ko: {
    brandName: "X Treme HUB",
    welcomeTitle: "X Treme HUB에 오신 것을 환영합니다",
    welcomeMessage: "모노크롬 시네마 & 커뮤니티 허브입니다. 자유롭게 시청하고, Google 로그인으로 채팅, 플레이리스트, Top 100을 즐겨보세요.",
    signInGoogle: "Google로 계속하기",
    signOut: "로그아웃",
    guestNotice: "게스트 모드: 감상은 자유롭게 가능하며, 채팅·친구·보관함·AI는 로그인이 필요합니다.",
    navHome: "홈",
    navAnime: "애니메이션",
    navMovies: "영화",
    navFriends: "친구 & 채팅",
    navProfile: "프로필",
    navLeaderboard: "Top 100",
    navAdmin: "관리자 패널",
    switchToAnime: "애니 모드",
    switchToMovies: "영화 모드",
    trendingMovies: "인기 영화",
    trendingAnime: "인기 애니메이션",
    animeSeries: "애니 시리즈",
    movieSeries: "영화 시리즈",
    searchPlaceholder: "애니, 영화, 장르 또는 연도 검색...",
    allCategories: "모든 카테고리",
    allYears: "모든 연도",
    watchNow: "지금 시청",
    downloadQuality: "화질 & 미러 (480p / 720p / 1080p)",
    wishlist: "위시리스트",
    playlists: "플레이리스트",
    likes: "좋아요",
    watchHistory: "시청 기록",
    globalChat: "글로벌 커뮤니티",
    hideMessages: "메시지 숨기기",
    showMessages: "메시지 보기",
    lastMessageAt: "마지막 메시지",
    adminSupport: "관리자 지원",
    blockUser: "차단",
    unblockUser: "차단 해제",
    aiSupporter: "X Treme AI",
    aiQuotaLabel: "오늘 남은 AI 메시지",
    aiWordLimitNote: "메시지당 최대 60단어 • 하루 10개 제한",
    languageLabel: "언어"
  },

  ja: {
    brandName: "X Treme HUB",
    welcomeTitle: "X Treme HUBへようこそ",
    welcomeMessage: "モノクローム映画＆コミュニティハブへ。視聴はそのまま楽しめ、Googleログインでチャット、プレイリスト、Top 100が使えます。",
    signInGoogle: "Googleでログイン",
    signOut: "ログアウト",
    guestNotice: "ゲスト表示中：そのまま視聴できます。チャット・フレンド・ライブラリ・AIにはログインが必要です。",
    navHome: "ホーム",
    navAnime: "アニメ",
    navMovies: "映画",
    navFriends: "フレンド＆チャット",
    navProfile: "プロフィール",
    navLeaderboard: "Top 100",
    navAdmin: "管理パネル",
    switchToAnime: "アニメモード",
    switchToMovies: "映画モード",
    trendingMovies: "トレンド映画",
    trendingAnime: "トレンドアニメ",
    animeSeries: "アニメシリーズ",
    movieSeries: "映画シリーズ",
    searchPlaceholder: "アニメ、映画、ジャンル、公開年で検索...",
    allCategories: "すべてのカテゴリー",
    allYears: "すべての年",
    watchNow: "今すぐ視聴",
    downloadQuality: "画質＆ミラー (480p / 720p / 1080p)",
    wishlist: "ウィッシュリスト",
    playlists: "プレイリスト",
    likes: "いいね",
    watchHistory: "視聴履歴",
    globalChat: "グローバルコミュニティ",
    hideMessages: "メッセージを隠す",
    showMessages: "メッセージを表示",
    lastMessageAt: "最終メッセージ",
    adminSupport: "管理者サポート",
    blockUser: "ブロック",
    unblockUser: "ブロック解除",
    aiSupporter: "X Treme AI",
    aiQuotaLabel: "本日の残りAIメッセージ",
    aiWordLimitNote: "1メッセージ最大60語 • 1日10件まで",
    languageLabel: "言語"
  },

  ar: {
    brandName: "X Treme HUB",
    welcomeTitle: "مرحبًا بك في X Treme HUB",
    welcomeMessage: "مرحبًا بك في منصة السينما والأنمي والمجتمع. تصفح وشاهد بحرية، أو سجل دخولك عبر Google للدردشة والقوائم وTop 100.",
    signInGoogle: "المتابعة باستخدام Google",
    signOut: "تسجيل الخروج",
    guestNotice: "وضع الضيف: يمكنك المشاهدة مباشرة، بينما تتطلب الدردشة والأصدقاء والمكتبة والذكاء الاصطناعي تسجيل الدخول.",
    navHome: "الرئيسية",
    navAnime: "أنمي",
    navMovies: "أفلام",
    navFriends: "الأصدقاء والدردشة",
    navProfile: "الملف الشخصي",
    navLeaderboard: "أفضل 100",
    navAdmin: "لوحة الإدارة",
    switchToAnime: "وضع الأنمي",
    switchToMovies: "وضع الأفلام",
    trendingMovies: "أفلام رائجة",
    trendingAnime: "أنمي رائج",
    animeSeries: "مسلسلات أنمي",
    movieSeries: "سلاسل أفلام",
    searchPlaceholder: "ابحث عن أنمي أو أفلام أو تصنيف أو سنة...",
    allCategories: "كل التصنيفات",
    allYears: "كل السنوات",
    watchNow: "شاهد الآن",
    downloadQuality: "الجودة والسيرفرات (480p / 720p / 1080p)",
    wishlist: "قائمة الأمنيات",
    playlists: "قوائم التشغيل",
    likes: "الإعجابات",
    watchHistory: "سجل المشاهدة",
    globalChat: "المجتمع العام",
    hideMessages: "إخفاء الرسائل",
    showMessages: "إظهار الرسائل",
    lastMessageAt: "آخر رسالة",
    adminSupport: "دعم الإدارة",
    blockUser: "حظر",
    unblockUser: "إلغاء الحظر",
    aiSupporter: "X Treme AI",
    aiQuotaLabel: "رسائل الذكاء الاصطناعي المتبقية اليوم",
    aiWordLimitNote: "بحد أقصى 60 كلمة لكل رسالة • 10 رسائل يوميًا",
    languageLabel: "اللغة"
  }
};

export function getCurrentLanguage() {
  const saved = localStorage.getItem(STORAGE_LANG_KEY);
  const validCodes = XTH_CONFIG.languages.map((l) => l.code);
  return validCodes.includes(saved) ? saved : XTH_CONFIG.defaultLanguage;
}

export function t(key, lang = getCurrentLanguage()) {
  const dict = XTH_TRANSLATIONS[lang] || XTH_TRANSLATIONS[XTH_CONFIG.defaultLanguage];
  return dict[key] ?? XTH_TRANSLATIONS.en[key] ?? key;
}

export function setLanguage(langCode) {
  const meta = XTH_CONFIG.languages.find((l) => l.code === langCode);
  const targetLang = meta ? meta.code : XTH_CONFIG.defaultLanguage;
  const targetDir = meta ? meta.dir : "ltr";

  localStorage.setItem(STORAGE_LANG_KEY, targetLang);
  document.documentElement.lang = targetLang;
  document.documentElement.dir = targetDir;
  applyTranslations(targetLang);
  window.dispatchEvent(new CustomEvent("xth:languageChanged", { detail: { lang: targetLang } }));
  return targetLang;
}

export function applyTranslations(lang = getCurrentLanguage()) {
  const meta = XTH_CONFIG.languages.find((l) => l.code === lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = meta ? meta.dir : "ltr";

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    el.textContent = t(key, lang);
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.getAttribute("data-i18n-placeholder");
    el.setAttribute("placeholder", t(key, lang));
  });
}
