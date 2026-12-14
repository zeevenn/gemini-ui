(() => {
  const STORAGE_KEY = "enabled";
  const CACHE_KEY = "gemini_ui_enabled";
  const ATTR_NAME = "data-gemini-ui";

  function applyState(enabled) {
    if (enabled) {
      document.documentElement.setAttribute(ATTR_NAME, "on");
    } else {
      document.documentElement.removeAttribute(ATTR_NAME);
    }
    try {
      localStorage.setItem(CACHE_KEY, enabled ? "1" : "0");
    } catch {
      // Ignore storage access errors in restricted contexts
    }
  }

  // 1. Apply cached state synchronously at document_start to prevent any flash
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    applyState(cached !== "0");
  } catch {
    applyState(true);
  }

  // 2. Sync authoritative state from chrome.storage.local
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get({ [STORAGE_KEY]: true }, (result) => {
      applyState(Boolean(result[STORAGE_KEY]));
    });

    // 3. React immediately when user flips the switch in the popup (no reload needed)
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === "local" && changes[STORAGE_KEY]) {
        applyState(Boolean(changes[STORAGE_KEY].newValue));
      }
    });
  }
})();
