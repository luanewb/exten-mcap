// Content Script for TradingView Coin Info Helper

(function () {
  // Prevent duplicate injection
  if (document.getElementById("tv-coin-info-widget")) return;

  let config = {
    source: "coingecko",
    cgKey: "",
    cmcKey: "",
    refreshInterval: 30, // seconds
    position: { top: "80px", right: "20px" },
    minimized: false
  };

  let currentSymbol = "";
  let refreshTimer = null;
  let isFetching = false;

  // 1. Create and Inject Styles
  const styleEl = document.createElement("style");
  styleEl.textContent = `
    #tv-coin-info-widget {
      position: fixed;
      width: 250px;
      background: rgba(24, 28, 41, 0.85);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 12px;
      box-shadow: 0 12px 36px rgba(0, 0, 0, 0.5);
      color: #d1d4dc;
      font-family: -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, sans-serif;
      font-size: 13px;
      z-index: 99999999;
      user-select: none;
      box-sizing: border-box;
      box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.05), 0 8px 30px rgba(0,0,0,0.6);
      transition: width 0.3s cubic-bezier(0.25, 0.8, 0.25, 1), height 0.3s cubic-bezier(0.25, 0.8, 0.25, 1), border-radius 0.3s ease, background 0.3s ease;
      overflow: hidden;
    }
    
    #tv-coin-info-widget.minimized {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: rgba(41, 98, 255, 0.9);
      border: 1px solid rgba(255, 255, 255, 0.2);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      box-shadow: 0 0 15px rgba(41, 98, 255, 0.5);
    }
    
    #tv-coin-info-widget.minimized:hover {
      background: rgba(41, 98, 255, 1);
      transform: scale(1.05);
    }

    #tv-coin-info-widget.minimized #widget-expanded-content,
    #tv-coin-info-widget.minimized #widget-header-drag,
    #tv-coin-info-widget.minimized #widget-settings {
      display: none !important;
    }

    #tv-coin-info-widget.minimized #widget-minimized-icon {
      display: flex !important;
    }

    #widget-minimized-icon {
      display: none;
      font-size: 20px;
      color: #ffffff;
      font-weight: bold;
      animation: pulse 2s infinite;
    }

    @keyframes pulse {
      0% { opacity: 0.8; }
      50% { opacity: 1; }
      100% { opacity: 0.8; }
    }

    /* Expanded UI styles */
    #widget-header-drag {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 14px;
      background: rgba(0, 0, 0, 0.2);
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
      cursor: move;
    }

    #widget-title-container {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    #widget-logo {
      color: #2962ff;
      font-weight: bold;
    }

    #widget-title {
      font-weight: 600;
      color: #ffffff;
      letter-spacing: 0.5px;
    }

    #widget-controls {
      display: flex;
      gap: 8px;
      align-items: center;
    }

    .widget-btn {
      background: none;
      border: none;
      color: #868996;
      cursor: pointer;
      padding: 2px;
      font-size: 14px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 4px;
      transition: color 0.2s, background-color 0.2s;
    }

    .widget-btn:hover {
      color: #ffffff;
      background-color: rgba(255, 255, 255, 0.1);
    }

    #widget-expanded-content {
      padding: 12px 14px;
    }

    .info-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
    }

    .info-row:last-child {
      margin-bottom: 0;
    }

    .info-label {
      color: #868996;
      font-size: 12px;
    }

    .info-value {
      color: #ffffff;
      font-weight: 600;
      font-size: 14px;
    }

    .info-value.up {
      color: #089981;
    }

    .info-value.down {
      color: #f23645;
    }

    .tag-badge {
      font-size: 9px;
      padding: 1px 5px;
      border-radius: 4px;
      font-weight: bold;
      margin-left: 6px;
      display: inline-flex;
      align-items: center;
      vertical-align: middle;
    }

    .monitoring-badge {
      background: rgba(242, 54, 69, 0.15);
      color: #f23645;
      border: 1px solid rgba(242, 54, 69, 0.3);
      animation: pulse-border 2s infinite;
    }

    .seed-badge {
      background: rgba(255, 152, 0, 0.15);
      color: #ff9800;
      border: 1px solid rgba(255, 152, 0, 0.3);
    }

    @keyframes pulse-border {
      0% { border-color: rgba(242, 54, 69, 0.3); box-shadow: 0 0 0 rgba(242, 54, 69, 0); }
      50% { border-color: rgba(242, 54, 69, 0.7); box-shadow: 0 0 6px rgba(242, 54, 69, 0.25); }
      100% { border-color: rgba(242, 54, 69, 0.3); box-shadow: 0 0 0 rgba(242, 54, 69, 0); }
    }

    /* Settings Panel */
    #widget-settings {
      display: none;
      padding: 12px 14px;
      border-top: 1px solid rgba(255, 255, 255, 0.05);
      background: rgba(0, 0, 0, 0.15);
    }

    .settings-group {
      margin-bottom: 10px;
    }

    .settings-label {
      display: block;
      color: #868996;
      font-size: 11px;
      margin-bottom: 4px;
    }

    .settings-input, .settings-select {
      width: 100%;
      background: #1e222d;
      border: 1px solid #363c4e;
      border-radius: 4px;
      color: #ffffff;
      padding: 6px;
      font-size: 12px;
      box-sizing: border-box;
      outline: none;
    }

    .settings-input:focus, .settings-select:focus {
      border-color: #2962ff;
    }

    #settings-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 12px;
    }

    .btn-action {
      padding: 5px 10px;
      font-size: 11px;
      border-radius: 4px;
      cursor: pointer;
      font-weight: 600;
      border: none;
    }

    .btn-save {
      background: #2962ff;
      color: #ffffff;
    }

    .btn-save:hover {
      background: #1e50d6;
    }

    .btn-cancel {
      background: #363c4e;
      color: #d1d4dc;
    }

    .btn-cancel:hover {
      background: #475069;
    }

    /* Footer / Metadata */
    #widget-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 12px;
      padding-top: 8px;
      border-top: 1px dashed rgba(255, 255, 255, 0.05);
      font-size: 10px;
      color: #636673;
    }

    #loading-spinner {
      width: 12px;
      height: 12px;
      border: 2px solid rgba(255, 255, 255, 0.1);
      border-radius: 50%;
      border-top-color: #2962ff;
      animation: spin 1s linear infinite;
      display: none;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .source-badge {
      background: rgba(255, 255, 255, 0.05);
      padding: 2px 4px;
      border-radius: 3px;
      font-size: 9px;
      text-transform: uppercase;
    }
  `;
  document.head.appendChild(styleEl);

  // 2. Create Widget Element
  const widget = document.createElement("div");
  widget.id = "tv-coin-info-widget";
  widget.innerHTML = `
    <!-- Minimized Icon -->
    <div id="widget-minimized-icon">🪙</div>

    <!-- Drag Header -->
    <div id="widget-header-drag">
      <div id="widget-title-container">
        <span id="widget-logo">📊</span>
        <span id="widget-title">COIN INFO</span>
      </div>
      <div id="widget-controls">
        <button id="btn-toggle-settings" class="widget-btn" title="Cài đặt">⚙️</button>
        <button id="btn-minimize" class="widget-btn" title="Thu nhỏ">—</button>
      </div>
    </div>

    <!-- Main Content -->
    <div id="widget-expanded-content">
      <div class="info-row">
        <span class="info-label">Giá</span>
        <span id="info-price" class="info-value">-</span>
      </div>
      <div class="info-row">
        <span class="info-label">Vốn hóa (Market Cap)</span>
        <span id="info-marketcap" class="info-value">-</span>
      </div>
      <div class="info-row">
        <span class="info-label">Vol 24h Binance (USDT)</span>
        <span id="info-volume" class="info-value">-</span>
      </div>
      <div class="info-row" id="row-binance-tag" style="display: none;">
        <span class="info-label">Nhãn Binance</span>
        <span id="info-binance-tag" class="info-value">-</span>
      </div>
      
      <div id="widget-footer">
        <span id="widget-source" class="source-badge">CoinGecko</span>
        <div id="loading-spinner"></div>
        <span id="widget-time">Cập nhật: -</span>
      </div>
    </div>

    <!-- Settings Panel -->
    <div id="widget-settings">
      <div class="settings-group">
        <label class="settings-label">Nguồn dữ liệu Market Cap</label>
        <select id="select-source" class="settings-select">
          <option value="coingecko">CoinGecko</option>
          <option value="coinmarketcap">CoinMarketCap</option>
          <option value="dexscreener">DexScreener (Keyless)</option>
        </select>
      </div>
      <div class="settings-group" id="cg-key-group">
        <label class="settings-label">CoinGecko Demo API Key</label>
        <input type="password" id="input-cg-key" class="settings-input" placeholder="Nhập CG-xxxxxx">
      </div>
      <div class="settings-group" id="cmc-key-group" style="display:none;">
        <label class="settings-label">CoinMarketCap API Key</label>
        <input type="password" id="input-cmc-key" class="settings-input" placeholder="Nhập API Key">
      </div>
      <div class="settings-group">
        <label class="settings-label">Tự động làm mới (Auto-Refresh)</label>
        <select id="select-refresh" class="settings-select">
          <option value="0">Tắt tự động</option>
          <option value="10">Mỗi 10 giây</option>
          <option value="30">Mỗi 30 giây</option>
          <option value="60">Mỗi 60 giây</option>
        </select>
      </div>
      <div id="settings-actions">
        <button id="btn-save-settings" class="btn-action btn-save">Lưu</button>
        <button id="btn-cancel-settings" class="btn-action btn-cancel">Hủy</button>
      </div>
    </div>
  `;
  document.body.appendChild(widget);

  // 3. Load Saved State & Apply Coordinates
  chrome.storage.local.get(["widgetConfig"], (result) => {
    if (result.widgetConfig) {
      config = { ...config, ...result.widgetConfig };
    }
    
    // Set position
    widget.style.top = config.position.top || "80px";
    if (config.position.left) {
      widget.style.left = config.position.left;
      widget.style.right = "auto";
    } else {
      widget.style.right = config.position.right || "20px";
      widget.style.left = "auto";
    }

    // Set minimized state
    if (config.minimized) {
      widget.classList.add("minimized");
    }

    // Apply values in settings inputs
    document.getElementById("select-source").value = config.source;
    document.getElementById("input-cg-key").value = config.cgKey;
    document.getElementById("input-cmc-key").value = config.cmcKey;
    document.getElementById("select-refresh").value = config.refreshInterval;

    updateSettingsFieldsVisibility();
    startTracking();
  });

  // 4. Input Visibility based on source
  function updateSettingsFieldsVisibility() {
    const source = document.getElementById("select-source").value;
    document.getElementById("cg-key-group").style.display = source === "coingecko" ? "block" : "none";
    document.getElementById("cmc-key-group").style.display = source === "coinmarketcap" ? "block" : "none";
  }

  document.getElementById("select-source").addEventListener("change", updateSettingsFieldsVisibility);

  // 5. Drag and Drop Logic
  const dragHeader = document.getElementById("widget-header-drag");
  let isDragging = false;
  let offsetX = 0, offsetY = 0;

  dragHeader.addEventListener("mousedown", (e) => {
    // Prevent dragging when clicking buttons in header
    if (e.target.closest(".widget-btn")) return;
    
    isDragging = true;
    offsetX = e.clientX - widget.getBoundingClientRect().left;
    offsetY = e.clientY - widget.getBoundingClientRect().top;
    
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  });

  function onMouseMove(e) {
    if (!isDragging) return;
    let newLeft = e.clientX - offsetX;
    let newTop = e.clientY - offsetY;

    // Boundary check (prevent moving off screen)
    newLeft = Math.max(10, Math.min(newLeft, window.innerWidth - widget.offsetWidth - 10));
    newTop = Math.max(10, Math.min(newTop, window.innerHeight - widget.offsetHeight - 10));

    widget.style.left = newLeft + "px";
    widget.style.top = newTop + "px";
    widget.style.right = "auto"; // override right
  }

  function onMouseUp() {
    if (isDragging) {
      isDragging = false;
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
      
      // Save position
      config.position = {
        top: widget.style.top,
        left: widget.style.left
      };
      saveConfig();
    }
  }

  // 6. Minimize / Maximize Toggle
  const btnMinimize = document.getElementById("btn-minimize");
  const minimizedIcon = document.getElementById("widget-minimized-icon");

  btnMinimize.addEventListener("click", () => {
    widget.classList.add("minimized");
    config.minimized = true;
    saveConfig();
  });

  minimizedIcon.addEventListener("click", () => {
    widget.classList.remove("minimized");
    config.minimized = false;
    saveConfig();
    // After expanding, check if widget is out of screen
    const rect = widget.getBoundingClientRect();
    if (rect.right > window.innerWidth || rect.bottom > window.innerHeight) {
      widget.style.top = "80px";
      widget.style.right = "20px";
      widget.style.left = "auto";
      config.position = { top: "80px", right: "20px" };
      saveConfig();
    }
  });

  // 7. Settings Toggle & Save/Cancel
  const btnToggleSettings = document.getElementById("btn-toggle-settings");
  const settingsPanel = document.getElementById("widget-settings");
  const expandedContent = document.getElementById("widget-expanded-content");

  btnToggleSettings.addEventListener("click", () => {
    if (settingsPanel.style.display === "block") {
      settingsPanel.style.display = "none";
    } else {
      settingsPanel.style.display = "block";
    }
  });

  document.getElementById("btn-cancel-settings").addEventListener("click", () => {
    settingsPanel.style.display = "none";
    // Reset fields to saved config
    document.getElementById("select-source").value = config.source;
    document.getElementById("input-cg-key").value = config.cgKey;
    document.getElementById("input-cmc-key").value = config.cmcKey;
    document.getElementById("select-refresh").value = config.refreshInterval;
    updateSettingsFieldsVisibility();
  });

  document.getElementById("btn-save-settings").addEventListener("click", () => {
    config.source = document.getElementById("select-source").value;
    config.cgKey = document.getElementById("input-cg-key").value.trim();
    config.cmcKey = document.getElementById("input-cmc-key").value.trim();
    config.refreshInterval = parseInt(document.getElementById("select-refresh").value);
    
    saveConfig();
    settingsPanel.style.display = "none";
    
    // Restart timer and refetch
    setupAutoRefresh();
    fetchCurrentCoinData();
  });

  function saveConfig() {
    chrome.storage.local.set({ widgetConfig: config });
  }

  // 8. Number Formatting Utility
  function formatUSD(num) {
    if (num === null || num === undefined || isNaN(num)) return "N/A";
    if (num >= 1e9) {
      return "$" + (num / 1e9).toFixed(2) + "B";
    }
    if (num >= 1e6) {
      return "$" + (num / 1e6).toFixed(2) + "M";
    }
    if (num >= 1e3) {
      return "$" + (num / 1e3).toFixed(2) + "K";
    }
    return "$" + num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  }

  // 9. Parse Symbol from Document Title
  function getSymbolFromTitle() {
    const title = document.title;
    if (!title) return null;
    
    // Matches first word containing uppercase letters and numbers, possibly colon or hyphen
    const match = title.match(/^([A-Z0-9\.\-_:]+)/);
    if (match) {
      let symbol = match[1];
      if (symbol.includes(':')) {
        symbol = symbol.split(':')[1];
      }
      // Remove trailing dot indicator (e.g. BTCUSDT.P -> BTCUSDT)
      symbol = symbol.replace(/\..*$/, '');
      return symbol;
    }
    return null;
  }

  // 10. Fetch and Render Logic
  function fetchCurrentCoinData() {
    if (!currentSymbol || isFetching) return;
    
    isFetching = true;
    document.getElementById("loading-spinner").style.display = "block";
    
    chrome.runtime.sendMessage(
      {
        action: "fetchCoinData",
        symbol: currentSymbol,
        config: {
          source: config.source,
          cgKey: config.cgKey,
          cmcKey: config.cmcKey
        }
      },
      (response) => {
        isFetching = false;
        document.getElementById("loading-spinner").style.display = "none";
        
        if (chrome.runtime.lastError) {
          console.error("Connection error:", chrome.runtime.lastError.message);
          return;
        }

        if (response && response.success) {
          renderData(response.data);
        } else {
          console.error("Fetch failed:", response ? response.error : "Unknown error");
          renderError(response ? response.error : "API Error");
        }
      }
    );
  }

  function renderData(data) {
    const titleContainer = document.getElementById("widget-title-container");
    titleContainer.innerHTML = `
      <span id="widget-logo">📊</span>
      <span id="widget-title">${data.symbol}</span>
    `;

    if (data.binance) {
      if (data.binance.isMonitoring) {
        const badge = document.createElement("span");
        badge.className = "tag-badge monitoring-badge";
        badge.textContent = "⚠️ Monitoring";
        badge.title = "Đồng coin thuộc danh sách Cảnh báo rủi ro (Monitoring Tag) của Binance. Có nguy cơ bị hủy niêm yết.";
        titleContainer.appendChild(badge);
      } else if (data.binance.isSeed) {
        const badge = document.createElement("span");
        badge.className = "tag-badge seed-badge";
        badge.textContent = "🌱 Seed";
        badge.title = "Đồng coin thuộc danh sách Dự án mới (Seed Tag) của Binance. Biên độ dao động mạnh và rủi ro cao.";
        titleContainer.appendChild(badge);
      }
    }

    document.getElementById("widget-source").textContent = config.source === "coingecko" ? "CoinGecko" : config.source === "coinmarketcap" ? "CoinMarketCap" : "DexScreener";
    
    // Render Price and 24h Change
    const priceEl = document.getElementById("info-price");
    // Default price to Binance, fallback to Market Cap source price
    const finalPrice = data.binance ? data.binance.price : (data.marketCapData ? data.marketCapData.price : null);
    const finalChange = data.binance ? data.binance.change24h : (data.marketCapData ? data.marketCapData.change24h : null);

    if (finalPrice !== null && finalPrice !== undefined) {
      let changeHtml = "";
      if (finalChange !== null && finalChange !== undefined) {
        const isUp = finalChange >= 0;
        const changeClass = isUp ? "up" : "down";
        const sign = isUp ? "+" : "";
        changeHtml = ` <span class="info-value ${changeClass}" style="font-size: 11px; margin-left: 5px;">(${sign}${finalChange.toFixed(2)}%)</span>`;
      }
      priceEl.innerHTML = formatUSD(finalPrice) + changeHtml;
    } else {
      priceEl.textContent = "N/A";
    }

    // Render Market Cap
    const mcEl = document.getElementById("info-marketcap");
    if (data.marketCapData && data.marketCapData.marketCap) {
      mcEl.textContent = formatUSD(data.marketCapData.marketCap);
      mcEl.className = "info-value";
    } else if (data.marketCapData && data.marketCapData.error) {
      mcEl.textContent = "Error: Key/Limit";
      mcEl.className = "info-value down";
      mcEl.title = data.marketCapData.error;
    } else {
      mcEl.textContent = "N/A";
      mcEl.className = "info-value";
    }

    // Render Binance 24h Vol (USDT)
    const volEl = document.getElementById("info-volume");
    if (data.binance && data.binance.volume24h !== null) {
      volEl.textContent = formatUSD(data.binance.volume24h);
    } else {
      volEl.textContent = "N/A (Không có trên Binance)";
    }

    // Render Binance Tag row
    const tagRow = document.getElementById("row-binance-tag");
    const tagVal = document.getElementById("info-binance-tag");
    if (tagRow && tagVal) {
      if (data.binance && (data.binance.isMonitoring || data.binance.isSeed)) {
        tagRow.style.display = "flex";
        if (data.binance.isMonitoring) {
          tagVal.innerHTML = `<span class="tag-badge monitoring-badge" style="margin-left: 0;">⚠️ Monitoring</span>`;
        } else if (data.binance.isSeed) {
          tagVal.innerHTML = `<span class="tag-badge seed-badge" style="margin-left: 0;">🌱 Seed</span>`;
        }
      } else {
        tagRow.style.display = "none";
      }
    }

    // Render Updated Time
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    document.getElementById("widget-time").textContent = `Cập nhật: ${timeStr}`;
  }

  function renderError(errorMsg) {
    document.getElementById("info-price").textContent = "Lỗi tải...";
    document.getElementById("info-marketcap").textContent = "Lỗi kết nối";
    document.getElementById("info-marketcap").title = errorMsg;
    document.getElementById("info-volume").textContent = "Lỗi kết nối";
  }

  // 11. Auto-Refresh Setup
  function setupAutoRefresh() {
    if (refreshTimer) {
      clearInterval(refreshTimer);
      refreshTimer = null;
    }
    
    if (config.refreshInterval > 0) {
      refreshTimer = setInterval(() => {
        fetchCurrentCoinData();
      }, config.refreshInterval * 1000);
    }
  }

  // 12. Main Control Flow
  function startTracking() {
    setupAutoRefresh();

    // Check title initially and start observer
    function checkTitle() {
      const symbol = getSymbolFromTitle();
      if (symbol && symbol !== currentSymbol) {
        currentSymbol = symbol;
        fetchCurrentCoinData();
      }
    }

    const titleEl = document.querySelector("title");
    if (titleEl) {
      const observer = new MutationObserver(() => {
        checkTitle();
      });
      observer.observe(titleEl, { childList: true });
    }

    // Double check with a fallback interval just in case title observer misses dynamic SPA transitions
    setInterval(checkTitle, 2000);
    checkTitle();
  }

  // 13. Listen for Config Updates from Popup
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === "configUpdated") {
      chrome.storage.local.get(["widgetConfig"], (result) => {
        if (result.widgetConfig) {
          config = { ...config, ...result.widgetConfig };
          
          // Update popup input values in DOM if open
          document.getElementById("select-source").value = config.source;
          document.getElementById("input-cg-key").value = config.cgKey;
          document.getElementById("input-cmc-key").value = config.cmcKey;
          document.getElementById("select-refresh").value = config.refreshInterval;
          updateSettingsFieldsVisibility();
          
          // Re-apply refresh timer and refetch
          setupAutoRefresh();
          fetchCurrentCoinData();
        }
      });
    }
  });

})();
