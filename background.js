// Background Service Worker for TradingView Coin Info Helper

// Helper to extract base symbol (e.g. KAITOUSDT -> KAITO)
function getBaseSymbol(symbol) {
  let cleanSymbol = symbol.replace(/[^A-Z0-9]/g, '').toUpperCase();
  const quotes = ["USDT", "USDC", "BUSD", "FDUSD", "TUSD", "USD", "BTC", "ETH"];
  for (const quote of quotes) {
    if (cleanSymbol.endsWith(quote) && cleanSymbol !== quote) {
      return cleanSymbol.slice(0, -quote.length);
    }
  }
  return cleanSymbol;
}

let productsCache = null;
let cacheTime = 0;
const CACHE_DURATION = 4 * 60 * 60 * 1000; // 4 hours in milliseconds

async function fetchProductsList() {
  const url = "https://www.binance.com/bapi/asset/v2/public/asset-service/product/get-products";
  try {
    const response = await fetch(url);
    if (response.ok) {
      const json = await response.json();
      if (json && json.data) {
        // Save to chrome storage for persistence across Service Worker restarts
        await chrome.storage.local.set({
          productsCache: json.data,
          productsCacheTime: Date.now()
        });
        productsCache = json.data;
        cacheTime = Date.now();
        return json.data;
      }
    }
  } catch (err) {
    console.error("Failed to fetch Binance products BAPI:", err.message);
  }
  return null;
}

async function getBinanceProductTags(cleanSymbol) {
  const now = Date.now();
  
  // 1. Try memory cache first
  if (productsCache && (now - cacheTime < CACHE_DURATION)) {
    const product = productsCache.find(p => p.s === cleanSymbol);
    return getTagsFromProduct(product);
  }
  
  // 2. Try chrome storage cache
  try {
    const result = await chrome.storage.local.get(["productsCache", "productsCacheTime"]);
    if (result.productsCache && result.productsCacheTime && (now - result.productsCacheTime < CACHE_DURATION)) {
      productsCache = result.productsCache;
      cacheTime = result.productsCacheTime;
      const product = productsCache.find(p => p.s === cleanSymbol);
      return getTagsFromProduct(product);
    }
  } catch (err) {
    console.error("Error reading cache from storage:", err);
  }
  
  // 3. Cache expired or missing, fetch new
  const list = await fetchProductsList();
  if (list) {
    const product = list.find(p => p.s === cleanSymbol);
    return getTagsFromProduct(product);
  }
  
  // Fallback: try to use expired storage cache if available
  try {
    const result = await chrome.storage.local.get(["productsCache"]);
    if (result.productsCache) {
      const product = result.productsCache.find(p => p.s === cleanSymbol);
      return getTagsFromProduct(product);
    }
  } catch (e) {}
  
  return { isMonitoring: false, isSeed: false };
}

function getTagsFromProduct(product) {
  if (!product || !product.tags) {
    return { isMonitoring: false, isSeed: false };
  }
  const isMonitoring = product.tags.includes("Monitoring");
  const isSeed = product.tags.includes("Seed");
  return { isMonitoring, isSeed };
}

// Fetch Binance 24h ticker info and BAPI tags (Monitoring, Seed)
async function fetchBinanceData(symbol) {
  let cleanSymbol = symbol.replace(/[^A-Z0-9]/g, '').toUpperCase();
  
  // Default to USDT if symbol is just base
  if (!cleanSymbol.endsWith("USDT") && 
      !cleanSymbol.endsWith("USDC") && 
      !cleanSymbol.endsWith("BUSD") && 
      !cleanSymbol.endsWith("FDUSD")) {
    cleanSymbol += "USDT";
  }

  const tickerUrl = `https://api.binance.com/api/v3/ticker/24hr?symbol=${cleanSymbol}`;

  const [tickerRes, tagsData] = await Promise.all([
    fetch(tickerUrl).catch(() => null),
    getBinanceProductTags(cleanSymbol).catch(() => ({ isMonitoring: false, isSeed: false }))
  ]);

  if (!tickerRes || !tickerRes.ok) {
    throw new Error("Binance fetch failed: ticker endpoint not responding");
  }

  const tickerData = await tickerRes.json();

  return {
    price: parseFloat(tickerData.lastPrice),
    change24h: parseFloat(tickerData.priceChangePercent),
    volume24h: parseFloat(tickerData.quoteVolume), // Volume in USDT
    baseVolume: parseFloat(tickerData.volume), // Volume in Coin
    isMonitoring: tagsData.isMonitoring,
    isSeed: tagsData.isSeed
  };
}

// Fetch CoinGecko market cap using the symbols filter
async function fetchCoinGeckoData(baseSymbol, apiKey) {
  const symbolLower = baseSymbol.toLowerCase();
  let url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&symbols=${symbolLower}`;
  const headers = {};
  
  if (apiKey) {
    headers["x-cg-demo-api-key"] = apiKey;
    url = `https://demo-api.coingecko.com/api/v3/coins/markets?vs_currency=usd&symbols=${symbolLower}`;
  }
  
  const response = await fetch(url, { headers });
  if (!response.ok) {
    if (response.status === 429) {
      throw new Error("CoinGecko rate limit. Hãy thử lại sau hoặc thêm API Key.");
    }
    throw new Error(`CoinGecko error: ${response.status} ${response.statusText}`);
  }
  
  const data = await response.json();
  if (data && data.length > 0) {
    const match = data.find(c => c.symbol.toLowerCase() === symbolLower);
    const result = match || data[0];
    return {
      marketCap: result.market_cap,
      price: result.current_price,
      change24h: result.price_change_percentage_24h,
      rank: result.market_cap_rank,
      name: result.name,
      id: result.id
    };
  }
  throw new Error(`CoinGecko: Không tìm thấy dữ liệu cho ${baseSymbol}`);
}

// Robust CoinGecko Fetcher falling back to search API
async function fetchCoinGeckoDataRobust(baseSymbol, apiKey) {
  try {
    return await fetchCoinGeckoData(baseSymbol, apiKey);
  } catch (error) {
    console.log("CoinGecko /coins/markets failed, trying Search API...", error.message);
    const symbolLower = baseSymbol.toLowerCase();
    let searchUrl = `https://api.coingecko.com/api/v3/search?query=${symbolLower}`;
    const headers = {};
    if (apiKey) {
      headers["x-cg-demo-api-key"] = apiKey;
      searchUrl = `https://demo-api.coingecko.com/api/v3/search?query=${symbolLower}`;
    }
    
    const searchResponse = await fetch(searchUrl, { headers });
    if (!searchResponse.ok) throw error;
    
    const searchData = await searchResponse.json();
    if (searchData && searchData.coins && searchData.coins.length > 0) {
      const matchedCoin = searchData.coins.find(c => c.symbol.toLowerCase() === symbolLower) || searchData.coins[0];
      const coinId = matchedCoin.id;
      
      let priceUrl = `https://api.coingecko.com/api/v3/simple/price?ids=${coinId}&vs_currencies=usd&include_market_cap=true&include_24hr_change=true`;
      if (apiKey) {
        priceUrl = `https://demo-api.coingecko.com/api/v3/simple/price?ids=${coinId}&vs_currencies=usd&include_market_cap=true&include_24hr_change=true`;
      }
      
      const priceResponse = await fetch(priceUrl, { headers });
      if (!priceResponse.ok) throw error;
      
      const priceData = await priceResponse.json();
      if (priceData && priceData[coinId]) {
        const coinData = priceData[coinId];
        return {
          marketCap: coinData.usd_market_cap,
          price: coinData.usd,
          change24h: coinData.usd_24h_change,
          rank: matchedCoin.market_cap_rank,
          name: matchedCoin.name,
          id: coinId
        };
      }
    }
    throw error;
  }
}

// Fetch CoinMarketCap data
async function fetchCoinMarketCapData(baseSymbol, apiKey) {
  if (!apiKey) {
    throw new Error("Vui lòng nhập CoinMarketCap API Key trong phần cài đặt.");
  }
  
  const url = `https://pro-api.coinmarketcap.com/v1/cryptocurrency/quotes/latest?symbol=${baseSymbol}&convert=USD`;
  const response = await fetch(url, {
    headers: {
      "X-CMC_PRO_API_KEY": apiKey,
      "Accept": "application/json"
    }
  });
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const errorMsg = errorData.status?.error_message || response.statusText;
    throw new Error(`CoinMarketCap error: ${errorMsg}`);
  }
  
  const data = await response.json();
  if (data && data.data && data.data[baseSymbol]) {
    const coin = data.data[baseSymbol];
    const result = Array.isArray(coin) ? coin[0] : coin;
    const usdQuote = result.quote?.USD;
    return {
      marketCap: usdQuote?.market_cap,
      price: usdQuote?.price,
      change24h: usdQuote?.percent_change_24h,
      rank: result.cmc_rank,
      name: result.name,
      id: result.id
    };
  }
  throw new Error(`CoinMarketCap: Không tìm thấy dữ liệu cho ${baseSymbol}`);
}

// Fetch DexScreener data
async function fetchDexScreenerData(baseSymbol) {
  const url = `https://api.dexscreener.com/latest/dex/search?q=${baseSymbol}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`DexScreener error: ${response.statusText}`);
  }
  const data = await response.json();
  if (data && data.pairs && data.pairs.length > 0) {
    const matchingPairs = data.pairs.filter(p => p.baseToken?.symbol?.toUpperCase() === baseSymbol.toUpperCase());
    const pairsToUse = matchingPairs.length > 0 ? matchingPairs : data.pairs;
    
    pairsToUse.sort((a, b) => {
      const volA = a.volume?.h24 || 0;
      const volB = b.volume?.h24 || 0;
      return volB - volA;
    });
    
    const bestPair = pairsToUse[0];
    return {
      marketCap: bestPair.marketCap || 0,
      price: parseFloat(bestPair.priceUsd),
      change24h: parseFloat(bestPair.priceChange?.h24 || 0),
      rank: null,
      name: bestPair.baseToken?.name || baseSymbol,
      id: bestPair.baseToken?.address
    };
  }
  throw new Error(`DexScreener: Không tìm thấy cặp giao dịch cho ${baseSymbol}`);
}

// Handle fetching all data in parallel
async function handleFetchCoinData(symbol, config) {
  const baseSymbol = getBaseSymbol(symbol);
  
  // 1. Fetch Binance data (if it fails, keep it null)
  const binancePromise = fetchBinanceData(symbol).catch(err => {
    console.error("Binance API Error:", err.message);
    return null;
  });
  
  // 2. Fetch Market Cap data based on config
  let mcPromise;
  const source = config.source || "coingecko";
  
  if (source === "coinmarketcap") {
    mcPromise = fetchCoinMarketCapData(baseSymbol, config.cmcKey);
  } else if (source === "dexscreener") {
    mcPromise = fetchDexScreenerData(baseSymbol);
  } else {
    mcPromise = fetchCoinGeckoDataRobust(baseSymbol, config.cgKey);
  }
  
  const [binanceData, mcData] = await Promise.all([
    binancePromise,
    mcPromise.catch(err => {
      console.error("Market Cap API Error:", err.message);
      return { error: err.message };
    })
  ]);
  
  return {
    symbol: baseSymbol,
    pair: symbol,
    binance: binanceData,
    marketCapData: mcData
  };
}

// Listen for messages from content scripts or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "fetchCoinData") {
    handleFetchCoinData(message.symbol, message.config)
      .then(data => sendResponse({ success: true, data }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true; // Keep message channel open for async response
  }
});
