// Popup JS for TradingView Coin Info Helper

document.addEventListener("DOMContentLoaded", () => {
  const selectSource = document.getElementById("popup-select-source");
  const cgKeyGroup = document.getElementById("popup-cg-key-group");
  const cmcKeyGroup = document.getElementById("popup-cmc-key-group");
  const inputCgKey = document.getElementById("popup-input-cg-key");
  const inputCmcKey = document.getElementById("popup-input-cmc-key");
  const selectRefresh = document.getElementById("popup-select-refresh");
  const btnSave = document.getElementById("btn-save-popup");
  const saveStatus = document.getElementById("save-status");

  // Load Saved Config
  chrome.storage.local.get(["widgetConfig"], (result) => {
    let config = {
      source: "coingecko",
      cgKey: "",
      cmcKey: "",
      refreshInterval: 30
    };

    if (result.widgetConfig) {
      config = { ...config, ...result.widgetConfig };
    }

    selectSource.value = config.source;
    inputCgKey.value = config.cgKey;
    inputCmcKey.value = config.cmcKey;
    selectRefresh.value = config.refreshInterval;

    updateFieldsVisibility();
  });

  // Toggle fields visibility
  function updateFieldsVisibility() {
    const source = selectSource.value;
    cgKeyGroup.style.display = source === "coingecko" ? "flex" : "none";
    cmcKeyGroup.style.display = source === "coinmarketcap" ? "flex" : "none";
  }

  selectSource.addEventListener("change", updateFieldsVisibility);

  // Save Config
  btnSave.addEventListener("click", () => {
    const source = selectSource.value;
    const cgKey = inputCgKey.value.trim();
    const cmcKey = inputCmcKey.value.trim();
    const refreshInterval = parseInt(selectRefresh.value);

    chrome.storage.local.get(["widgetConfig"], (result) => {
      const existingConfig = result.widgetConfig || {
        position: { top: "80px", right: "20px" },
        minimized: false
      };

      const newConfig = {
        ...existingConfig,
        source,
        cgKey,
        cmcKey,
        refreshInterval
      };

      chrome.storage.local.set({ widgetConfig: newConfig }, () => {
        saveStatus.textContent = "Đã lưu thành công!";
        setTimeout(() => {
          saveStatus.textContent = "";
        }, 2000);

        // Notify active TradingView tabs of config update
        chrome.tabs.query({ url: "*://*.tradingview.com/*" }, (tabs) => {
          if (tabs) {
            tabs.forEach(tab => {
              chrome.tabs.sendMessage(tab.id, { action: "configUpdated" }).catch(() => {
                // Ignore errors for tabs without content scripts
              });
            });
          }
        });
      });
    });
  });
});
