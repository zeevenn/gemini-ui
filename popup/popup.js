(() => {
  const STORAGE_KEY = "enabled";
  const checkbox = document.getElementById("toggle-enabled");
  const badge = document.getElementById("status-badge");
  const hint = document.getElementById("switch-hint");

  function renderUI(enabled) {
    checkbox.checked = enabled;
    badge.textContent = enabled ? "已开启" : "原版模式";
    badge.classList.toggle("is-on", enabled);
    badge.classList.toggle("is-off", !enabled);
    hint.textContent = enabled
      ? "关闭后即时恢复 Gemini 原版样式"
      : "当前为 Gemini 原生样式";
  }

  chrome.storage.local.get({ [STORAGE_KEY]: true }, (result) => {
    renderUI(Boolean(result[STORAGE_KEY]));
  });

  checkbox.addEventListener("change", () => {
    const enabled = checkbox.checked;
    renderUI(enabled);
    chrome.storage.local.set({ [STORAGE_KEY]: enabled });
  });
})();
