export const LANGUAGE_OPTIONS = [
  { code: "english", label: "English", nativeLabel: "English", available: true },
  { code: "hindi", label: "Hindi", nativeLabel: "हिन्दी", available: true },
  { code: "tamil", label: "Tamil", nativeLabel: "தமிழ்", available: false },
  { code: "telugu", label: "Telugu", nativeLabel: "తెలుగు", available: false },
  { code: "marathi", label: "Marathi", nativeLabel: "मराठी", available: false },
];

export const LANG_STORAGE_KEY = "swadhyay_language";

export function getSelectedLanguage() {
  if (typeof window === "undefined") return "english";
  const urlLang = new URLSearchParams(window.location.search).get("lang")?.toLowerCase();
  const storedLang = window.localStorage.getItem(LANG_STORAGE_KEY)?.toLowerCase();
  const candidate = urlLang || storedLang || "english";
  const match = LANGUAGE_OPTIONS.find((opt) => opt.code === candidate && opt.available);
  return match ? match.code : "english";
}

export function setSelectedLanguageAndReload(code) {
  const match = LANGUAGE_OPTIONS.find((opt) => opt.code === code && opt.available);
  if (!match) return;
  window.localStorage.setItem(LANG_STORAGE_KEY, match.code);
  const url = new URL(window.location.href);
  if (url.searchParams.has("lang")) {
    url.searchParams.set("lang", match.code);
    window.history.replaceState({}, "", url.toString());
  }
  window.location.reload();
}

export function getLocalizedShlokaContent(shloka, lang = getSelectedLanguage()) {
  if (!shloka) {
    return {
      breakdown: [],
      overallMeaning: "",
      verseSubtitle: "",
    };
  }

  const translation = lang !== "english" ? shloka.translations?.[lang] : null;
  const breakdown =
    translation?.breakdown && translation.breakdown.length > 0
      ? translation.breakdown
      : shloka.breakdown || [];
  const overallMeaning =
    translation?.overall_meaning && translation.overall_meaning.trim()
      ? translation.overall_meaning
      : shloka.overall_meaning || "";
  const verseSubtitle =
    lang !== "english" && translation?.overall_meaning?.trim()
      ? translation.overall_meaning
      : shloka.text?.english || "";

  return {
    breakdown,
    overallMeaning,
    verseSubtitle,
  };
}
