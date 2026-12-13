(() => {
  'use strict';

  /* ==========================================================================
   * Manga & Comics — DownByIt Extension (app.js)
   * - Apple Books / HIG UI with full Light / Dark / OLED theme sync
   * - Manga, Manhwa, Comics (main focus) + E-Books (secondary)
   * - Lossless Max Quality Reader: Vertical Webtoon, Horizontal LTR & Manga RTL
   * - Offline Chapter Storage (IndexedDB) + Direct CBZ/PDF/EPUB Downloads
   * - History (delete single or all), Favorites, Genres, 18+ Filter & Recommendations
   * ========================================================================== */

  const STORAGE_KEYS = {
    FAVS: 'mh_favorites_v1',
    HISTORY: 'mh_history_v1',
    READ_CH: 'mh_read_chapters_v1',
    RECENT_Q: 'mh_recent_queries_v1',
    PREFS: 'mh_reader_prefs_v1',
    FEED_CACHE: 'mh_feed_cache_v5',
    CH_THUMBS: 'mh_ch_thumbs_v3'
  };

  const DEFAULT_PREFS = {
    discoverMode: 'manga',      // manga | manhwa | comics | ebooks
    adultMode: 'safe',          // safe | all
    readerMode: 'auto',         // auto | vertical | ltr | rtl
    fitMode: 'width',           // width | screen
    readerBg: 'black',          // black | dark | paper
    quality: 'auto',            // auto | fast | good | best
    preferredLang: 'EN',
    ebookFontPx: 17,
    ebookSerif: true
  };

  function loadJson(key, fb) {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fb; } catch (_) { return fb; }
  }
  function saveJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  const savedPrefs = loadJson(STORAGE_KEYS.PREFS, {});
  if (savedPrefs.discoverMode === 'adult') savedPrefs.discoverMode = 'manga';
  if (savedPrefs.adultMode === 'adult') savedPrefs.adultMode = 'all';
  if (savedPrefs.quality === 'original') savedPrefs.quality = 'best';
  if (savedPrefs.quality === 'saver') savedPrefs.quality = 'fast';

  const state = {
    route: '#/discover',
    prefs: { ...DEFAULT_PREFS, ...savedPrefs },
    favorites: loadJson(STORAGE_KEYS.FAVS, []),
    history: loadJson(STORAGE_KEYS.HISTORY, []),
    readChapters: loadJson(STORAGE_KEYS.READ_CH, {}),
    recentQueries: loadJson(STORAGE_KEYS.RECENT_Q, []),
    discoverGenre: 'all',
    discoverFeed: null,
    personalizedRail: null,
    discoverLoading: false,
    searchQuery: '',
    searchMode: 'all',          // all | manga | manhwa | comics | ebooks
    searchSource: 'all',        // all | mangadex | weebcentral | archive
    searchGenre: 'all',
    searchResults: [],
    searchLoading: false,
    searchDone: false,
    librarySubTab: 'favorites', // favorites | offline | history
    offlineSummary: [],         // [{ key, seriesId, seriesTitle, cover, chapterId, chapterLabel, pageCount, bytes, savedAt }]
    offlineJobs: {},            // { [chapterId]: { progress, done, total } }
    detailStack: [],            // stack of detail states for recommendations navigation
    detail: null,               // { item, loading, chapters, downloads, recs, sortDesc, chFilter, chLang, chChunk, synopsisExpanded, error }
    reader: null,               // { series, chapter, chaptersList, pages, pageUrls, pageIdx, hudVisible, loading, isEbook, ebookHtml, zoomed, error }
    objectUrls: []              // blob URLs to revoke on reader close
  };

  let measuredPageMs = 0;

  function resolveEffectiveQuality(pref = state.prefs.quality) {
    if (pref === 'fast' || pref === 'saver') return 'fast';
    if (pref === 'good') return 'good';
    if (pref === 'best' || pref === 'original') return 'best';
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn) {
      if (conn.saveData) return 'fast';
      const eff = String(conn.effectiveType || '').toLowerCase();
      if (eff === 'slow-2g' || eff === '2g') return 'fast';
      if (eff === '3g' || (typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 1.5)) return 'fast';
      if (typeof conn.downlink === 'number' && conn.downlink >= 1.5 && conn.downlink < 5) return 'good';
    }
    if (measuredPageMs > 2300) return 'fast';
    if (measuredPageMs > 1100) return 'good';
    return 'best';
  }

  function qualityShortLabel(pref = state.prefs.quality) {
    if (pref === 'fast' || pref === 'saver') return 'Fast Load';
    if (pref === 'good') return 'Good';
    if (pref === 'best' || pref === 'original') return 'Best HQ';
    const eff = resolveEffectiveQuality('auto');
    return `Auto · ${eff === 'fast' ? 'Fast' : (eff === 'good' ? 'Good' : 'Best')}`;
  }

  window.__mhPageTiming = function (t0) {
    const dt = Date.now() - Number(t0 || Date.now());
    if (dt > 0 && dt < 20000) {
      measuredPageMs = measuredPageMs ? Math.round(measuredPageMs * 0.6 + dt * 0.4) : dt;
    }
  };

  const preloadedChapterPages = new Map();
  const warmedImageUrls = new Set();
  const chapterThumbCache = loadJson(STORAGE_KEYS.CH_THUMBS, {});

  function saveChapterThumb(chId, url) {
    if (!chId || !url) return;
    chapterThumbCache[chId] = url;
    const entries = Object.entries(chapterThumbCache);
    if (entries.length > 280) {
      saveJson(STORAGE_KEYS.CH_THUMBS, Object.fromEntries(entries.slice(-260)));
    } else {
      saveJson(STORAGE_KEYS.CH_THUMBS, chapterThumbCache);
    }
  }

  const CACHE_TTL_MS = 25 * 60 * 1000;
  const memCache = loadJson(STORAGE_KEYS.FEED_CACHE, {});

  /* ===================== HOST THEME SYNC =================================== */

  function applyHostTheme(themeObj) {
    const t = themeObj || (window.DownByIt && window.DownByIt.getTheme ? window.DownByIt.getTheme() : null);
    if (!t || typeof t !== 'object') return;
    const mode = t.mode || (t.isDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', mode);
    const s = document.documentElement.style;
    if (t.background) s.setProperty('--bg', t.background);
    if (t.surface) s.setProperty('--surface', t.surface);
    if (t.surfaceSecondary) s.setProperty('--surface2', t.surfaceSecondary);
    if (t.accent) s.setProperty('--accent', t.accent);
    if (t.labelPrimary) s.setProperty('--label', t.labelPrimary);
    if (t.labelSecondary) s.setProperty('--label2', t.labelSecondary);
  }

  window.addEventListener('downbyit-theme-changed', (e) => applyHostTheme(e.detail));

  /* ===================== INDEXEDDB OFFLINE CHAPTER STORE =================== */

  const OfflineDB = {
    dbPromise: null,
    open() {
      if (this.dbPromise) return this.dbPromise;
      this.dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open('MangaHubOfflineV1', 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('chapters')) {
            db.createObjectStore('chapters', { keyPath: 'chapterId' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      return this.dbPromise;
    },
    async putChapter(record) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction('chapters', 'readwrite');
        tx.objectStore('chapters').put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    },
    async getChapter(chapterId) {
      const db = await this.open();
      return new Promise((resolve) => {
        const tx = db.transaction('chapters', 'readonly');
        const req = tx.objectStore('chapters').get(chapterId);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    },
    async deleteChapter(chapterId) {
      const db = await this.open();
      return new Promise((resolve) => {
        const tx = db.transaction('chapters', 'readwrite');
        tx.objectStore('chapters').delete(chapterId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    },
    async deleteSeries(seriesId) {
      const all = await this.listSummaries();
      const targets = all.filter(x => x.seriesId === seriesId);
      for (const t of targets) await this.deleteChapter(t.chapterId);
    },
    async listSummaries() {
      const db = await this.open();
      return new Promise((resolve) => {
        const tx = db.transaction('chapters', 'readonly');
        const req = tx.objectStore('chapters').getAll();
        req.onsuccess = () => {
          const rows = (req.result || []).map(r => ({
            chapterId: r.chapterId,
            seriesId: r.seriesId,
            seriesTitle: r.seriesTitle,
            cover: r.cover,
            source: r.source,
            chapterLabel: r.chapterLabel,
            pageCount: r.blobs ? r.blobs.length : 0,
            bytes: r.bytes || 0,
            savedAt: r.savedAt || 0,
            seriesSnapshot: r.seriesSnapshot
          }));
          resolve(rows.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0)));
        };
        req.onerror = () => resolve([]);
      });
    }
  };

  async function refreshOfflineIndex() {
    try {
      state.offlineSummary = await OfflineDB.listSummaries();
    } catch (_) {
      state.offlineSummary = [];
    }
  }

  /* ===================== HELPERS =========================================== */

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function toast(msg) {
    if (window.DownByIt && window.DownByIt.showToast) window.DownByIt.showToast(msg);
  }

  function resolvePosterSrc(rawUrl, width = 260) {
    if (!rawUrl || typeof rawUrl !== 'string') return '';
    if (
      rawUrl.startsWith('data:') ||
      rawUrl.startsWith('blob:') ||
      rawUrl.includes('.wp.com/') ||
      rawUrl.includes('duckduckgo.com/') ||
      rawUrl.includes('anilist.co/')
    ) return rawUrl;
    const stripped = rawUrl.replace(/^https?:\/\//i, '');
    let h = 0;
    for (let i = 0; i < stripped.length; i++) h = (h * 31 + stripped.charCodeAt(i)) | 0;
    const shard = Math.abs(h) % 4;
    if (stripped.startsWith('uploads.mangadex.org/') && (stripped.endsWith('.256.jpg') || stripped.endsWith('.512.jpg'))) {
      return `https://i${shard}.wp.com/${stripped}`;
    }
    if (
      stripped.startsWith('uploads.mangadex.org/') ||
      stripped.startsWith('archive.org/services/img/') ||
      stripped.startsWith('temp.compsci88.com/') ||
      stripped.startsWith('www.gutenberg.org/')
    ) {
      const join = stripped.includes('?') ? '&' : '?';
      return `https://i${shard}.wp.com/${stripped}${join}w=${width}&q=84`;
    }
    return rawUrl;
  }

  function extractRawImgUrl(src) {
    if (!src) return '';
    const wp = src.match(/^https:\/\/i\d\.wp\.com\/([^?]+(?:\?.*)?)$/i);
    if (wp) return `https://${wp[1].replace(/[?&](?:w|q)=\d+/g, '').replace(/\?$/, '')}`;
    const ddg = src.match(/external-content\.duckduckgo\.com\/iu\/\?u=([^&]+)/i);
    if (ddg) {
      try { return decodeURIComponent(ddg[1]); } catch (_) {}
    }
    return src;
  }

  window.__mhImgErr = function (img) {
    if (!img) return;
    const tier = Number(img.dataset.errTier || '0');
    const raw = img.dataset.origSrc || extractRawImgUrl(img.src);
    if (!raw) { img.style.display = 'none'; return; }
    if (tier === 0) {
      img.dataset.errTier = '1';
      img.src = `https://external-content.duckduckgo.com/iu/?u=${encodeURIComponent(raw)}`;
      return;
    }
    if (tier === 1 && !raw.includes('uploads.mangadex.org') && img.src !== raw) {
      img.dataset.errTier = '2';
      img.src = raw;
      return;
    }
    img.dataset.errTier = '3';
    img.style.display = 'none';
  };

  function warmFeedCovers(feed) {
    if (!feed) return;
    const urls = [];
    if (feed.spotlight) urls.push(resolvePosterSrc(feed.spotlight.cover || feed.spotlight.coverThumb, 520));
    for (const r of (feed.rails || []).slice(0, 3)) {
      for (const it of (r.items || []).slice(0, 6)) {
        const u = resolvePosterSrc(it.coverThumb || it.cover, 260);
        if (u) urls.push(u);
      }
    }
    for (const u of urls.slice(0, 14)) {
      if (warmedImageUrls.has(u)) continue;
      warmedImageUrls.add(u);
      const im = new Image();
      im.referrerPolicy = 'no-referrer';
      im.decoding = 'async';
      im.src = u;
    }
  }

  function proxyImg(url, referer) {
    if (!url) return '';
    if (window.DownByIt && window.DownByIt.proxyUrl) {
      return window.DownByIt.proxyUrl(url, referer || '');
    }
    return url;
  }

  function formatMb(bytes) {
    const mb = Number(bytes || 0) / (1024 * 1024);
    return mb < 1 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${mb.toFixed(1)} MB`;
  }

  function isFav(seriesId) {
    return state.favorites.some(f => f.id === seriesId);
  }

  function toggleFav(item) {
    if (!item || !item.id) return;
    if (isFav(item.id)) {
      state.favorites = state.favorites.filter(f => f.id !== item.id);
      toast('Removed from Library');
    } else {
      state.favorites = [{ ...item, savedAt: Date.now() }, ...state.favorites];
      toast('Saved to Library');
    }
    saveJson(STORAGE_KEYS.FAVS, state.favorites);
    render();
  }

  function recordHistory(series, chapter, pageIdx = 0, totalPages = 1) {
    if (!series || !chapter) return;
    const entry = {
      seriesId: series.id,
      series: { ...series },
      chapterId: chapter.id,
      chapterLabel: chapter.label,
      pageIdx,
      totalPages,
      updatedAt: Date.now()
    };
    state.history = [entry, ...state.history.filter(h => h.seriesId !== series.id)].slice(0, 100);
    state.readChapters[chapter.id] = Date.now();
    saveJson(STORAGE_KEYS.HISTORY, state.history);
    saveJson(STORAGE_KEYS.READ_CH, state.readChapters);
  }

  function deleteHistoryItem(seriesId) {
    state.history = state.history.filter(h => h.seriesId !== seriesId);
    saveJson(STORAGE_KEYS.HISTORY, state.history);
    toast('Removed from History');
    render();
  }

  function clearAllHistory() {
    state.history = [];
    saveJson(STORAGE_KEYS.HISTORY, []);
    toast('History cleared');
    render();
  }

  function effectiveReaderMode(series) {
    if (state.prefs.readerMode !== 'auto') return state.prefs.readerMode;
    if (series && (series.isWebtoon || series.mode === 'manhwa')) return 'vertical';
    if (series && series.mode === 'comics') return 'ltr';
    return 'rtl';
  }

  function syncNavState() {
    const canBack = Boolean(state.reader || state.detail);
    if (window.DownByIt && window.DownByIt.ui) {
      window.DownByIt.ui.setDockVisible(!state.reader);
    }
    if (window.DownByIt && window.DownByIt.updateNavState) {
      window.DownByIt.updateNavState(state.route, canBack);
    }
  }

  /* ===================== OFFLINE CHAPTER DOWNLOADER ======================== */

  async function downloadChapterOffline(chapter, series) {
    if (!chapter || !series || state.offlineJobs[chapter.id]) return;
    if (chapter.id.startsWith('gbread:')) {
      toast('Use direct EPUB/PDF download below for E-Books');
      return;
    }
    state.offlineJobs[chapter.id] = { progress: 4, done: 0, total: chapter.pagesCount || 1 };
    render();

    try {
      const pageList = await window.MangaHubSources.fetchChapterPages(chapter, resolveEffectiveQuality());
      if (!pageList.length) {
        delete state.offlineJobs[chapter.id];
        toast('No pages found to cache');
        render();
        return;
      }

      const blobs = new Array(pageList.length);
      let done = 0;
      let totalBytes = 0;
      const concurrency = 4;
      let cursor = 0;

      async function worker() {
        while (cursor < pageList.length) {
          const i = cursor++;
          const pg = pageList[i];
          let resp = await fetch(pg.url, { referrerPolicy: 'no-referrer' }).catch(() => null);
          if (!resp || !resp.ok) {
            const fbUrl = proxyImg(pg.rawUrl || pg.url, pg.referer);
            resp = await fetch(fbUrl);
          }
          if (!resp || !resp.ok) throw new Error('Page fetch error');
          const b = await resp.blob();
          blobs[i] = b;
          totalBytes += b.size;
          done++;
          state.offlineJobs[chapter.id] = {
            progress: Math.max(5, Math.round((done / pageList.length) * 100)),
            done,
            total: pageList.length
          };
          updateOfflineProgressEls(chapter.id);
        }
      }

      await Promise.all(Array.from({ length: Math.min(concurrency, pageList.length) }, worker));

      await OfflineDB.putChapter({
        chapterId: chapter.id,
        seriesId: series.id,
        seriesTitle: series.title,
        cover: series.cover,
        source: series.source,
        chapterLabel: chapter.label,
        blobs,
        bytes: totalBytes,
        savedAt: Date.now(),
        seriesSnapshot: { ...series }
      });

      delete state.offlineJobs[chapter.id];
      await refreshOfflineIndex();
      toast(`Saved offline (${formatMb(totalBytes)})`);
      render();
    } catch (_) {
      delete state.offlineJobs[chapter.id];
      toast('Offline save failed');
      render();
    }
  }

  function updateOfflineProgressEls(chId) {
    const job = state.offlineJobs[chId];
    if (!job) return;
    const btn = document.querySelector(`[data-dl-ch="${CSS.escape(chId)}"]`);
    if (btn) btn.textContent = `${job.progress}%`;
  }

  async function downloadNextUnreadChapters(count = 5) {
    const d = state.detail;
    if (!d || !d.chapters.length) return;
    const langPool = (!d.chLang || d.chLang === 'ALL') ? d.chapters : d.chapters.filter(c => c.lang === d.chLang);
    const activePool = langPool.length ? langPool : d.chapters;
    const sorted = [...activePool].sort((a, b) => (a.num || 0) - (b.num || 0));
    const offlineIds = new Set(state.offlineSummary.map(s => s.chapterId));
    const candidates = sorted.filter(c => !state.readChapters[c.id] && !offlineIds.has(c.id)).slice(0, count);
    if (!candidates.length) {
      toast('All chapters already read or offline');
      return;
    }
    toast(`Caching ${candidates.length} chapter(s) (${qualityShortLabel()})…`);
    for (const ch of candidates) {
      await downloadChapterOffline(ch, d.item);
    }
  }

  /* ===================== DATA LOADERS ====================================== */

  let discoverSeq = 0;
  let discoverRenderTimer = null;

  async function loadDiscover(force = false) {
    const seq = ++discoverSeq;
    const mode = state.prefs.discoverMode;
    const adultMode = state.prefs.adultMode;
    const genreId = state.discoverGenre || 'all';
    const cacheKey = `${mode}:${adultMode}:${genreId}`;
    const hit = memCache[cacheKey];
    if (!force && hit && (Date.now() - hit.ts) < CACHE_TTL_MS && hit.data) {
      state.discoverFeed = hit.data;
      state.discoverLoading = false;
      render();
      return;
    }
    state.discoverLoading = true;
    render();

    const feed = await window.MangaHubSources.fetchDiscoverFeed(
      { mode, adultMode, genreId },
      (partial) => {
        if (seq !== discoverSeq) return;
        state.discoverFeed = partial;
        state.discoverLoading = false;
        warmFeedCovers(partial);
        if (!discoverRenderTimer) {
          discoverRenderTimer = setTimeout(() => {
            discoverRenderTimer = null;
            if (seq === discoverSeq && !state.detail && !state.reader && state.route === '#/discover') {
              renderDiscoverBodyOnly();
            }
          }, 80);
        }
      }
    );

    if (seq !== discoverSeq) return;
    clearTimeout(discoverRenderTimer);
    discoverRenderTimer = null;
    memCache[cacheKey] = { ts: Date.now(), data: feed };
    saveJson(STORAGE_KEYS.FEED_CACHE, Object.fromEntries(Object.entries(memCache).slice(-14)));
    state.discoverFeed = feed;
    state.discoverLoading = false;
    warmFeedCovers(feed);
    if (!state.detail && !state.reader && state.route === '#/discover') render();
    loadPersonalizedRecs();
  }

  let recSeedKey = '';
  async function loadPersonalizedRecs() {
    const mode = state.prefs.discoverMode;
    const pool = [...state.history.map(h => h.series).filter(Boolean), ...state.favorites];
    const seed = pool.find(s => (mode === 'ebooks' ? s.mode === 'ebooks' : (mode === 'adult' ? s.isAdult : s.mode !== 'ebooks'))) || pool[0];
    if (!seed || !window.MangaHubSources?.fetchRecommendationsForItem) {
      state.personalizedRail = null;
      return;
    }
    const key = `${mode}:${seed.id}`;
    if (key === recSeedKey && state.personalizedRail?.items?.length) return;
    recSeedKey = key;
    try {
      const recs = await window.MangaHubSources.fetchRecommendationsForItem(seed);
      const filtered = (recs || []).filter(r => r.id !== seed.id && r.title !== seed.title).slice(0, 14);
      if (filtered.length) {
        state.personalizedRail = {
          title: `Because You Read ${seed.title.slice(0, 26)}${seed.title.length > 26 ? '…' : ''}`,
          sub: 'For You',
          items: filtered
        };
        if (!state.detail && !state.reader && state.route === '#/discover' && state.discoverGenre === 'all') {
          renderDiscoverBodyOnly();
        }
      }
    } catch (_) {}
  }

  function computeMatchScore(item) {
    if (!item || (!state.history.length && !state.favorites.length)) return 0;
    const userGenres = new Set();
    const userModes = new Set();
    for (const h of state.history.slice(0, 12)) {
      if (h.series?.mode) userModes.add(h.series.mode);
      for (const g of (h.series?.genres || [])) userGenres.add(String(g).toLowerCase());
    }
    for (const f of state.favorites.slice(0, 12)) {
      if (f.mode) userModes.add(f.mode);
      for (const g of (f.genres || [])) userGenres.add(String(g).toLowerCase());
    }
    let score = userModes.has(item.mode) ? 78 : 68;
    let overlap = 0;
    for (const g of (item.genres || [])) {
      if (userGenres.has(String(g).toLowerCase())) overlap++;
    }
    score += Math.min(18, overlap * 7);
    if (item.source === 'MangaDex' && overlap > 0) score += 2;
    return Math.min(99, score);
  }

  async function runSearch(overrideQuery) {
    if (overrideQuery != null) state.searchQuery = String(overrideQuery);
    const q = state.searchQuery.trim();
    if (q) {
      state.recentQueries = [q, ...state.recentQueries.filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 12);
      saveJson(STORAGE_KEYS.RECENT_Q, state.recentQueries);
    }
    state.searchLoading = true;
    state.searchDone = false;
    render();
    try {
      state.searchResults = await window.MangaHubSources.searchCatalog({
        mode: state.searchMode,
        query: q,
        genreId: state.searchGenre,
        adultMode: state.prefs.adultMode,
        source: state.searchSource
      });
    } catch (_) {
      state.searchResults = [];
    }
    state.searchLoading = false;
    state.searchDone = true;
    render();
  }

  async function openDetail(item, pushHistory = true) {
    if (pushHistory && state.detail) state.detailStack.push(state.detail);
    const det = {
      item,
      loading: true,
      chapters: [],
      downloads: [],
      recs: [],
      sortDesc: true,
      chFilter: '',
      chLang: 'ALL',
      chChunk: 0,
      synopsisExpanded: false,
      error: null
    };
    state.detail = det;
    syncNavState();
    render();
    window.scrollTo(0, 0);

    try {
      const detailPromise = window.MangaHubSources.fetchTitleDetail(item).then((detailData) => {
        if (state.detail !== det) return;
        if (detailData) {
          det.item = { ...item, ...detailData.item };
          det.chapters = detailData.chapters || [];
          det.downloads = detailData.downloads || [];
          const langs = Array.from(new Set(det.chapters.map(c => c.lang).filter(Boolean)));
          if (langs.length > 1) {
            det.chLang = langs.includes(state.prefs.preferredLang) ? state.prefs.preferredLang : (langs.includes('EN') ? 'EN' : langs[0]);
          } else {
            det.chLang = 'ALL';
          }
        }
        det.loading = false;
        render();
        // Background pre-warm first chapter pages so tapping Read feels instant
        if (det.chapters.length && !det.chapters[0].id.startsWith('gbread:')) {
          const hist = state.history.find(h => h.seriesId === det.item.id);
          const filtered = det.chLang === 'ALL' ? det.chapters : det.chapters.filter(c => c.lang === det.chLang);
          const pool = filtered.length ? filtered : det.chapters;
          const asc = [...pool].sort((a, b) => (a.num || 0) - (b.num || 0));
          const firstCh = (hist && det.chapters.find(c => c.id === hist.chapterId)) || asc[0];
          if (firstCh && !preloadedChapterPages.has(firstCh.id)) {
            setTimeout(() => {
              if (state.detail !== det || state.reader) return;
              window.MangaHubSources.fetchChapterPages(firstCh, resolveEffectiveQuality()).then(pgs => {
                if (pgs && pgs.length) {
                  preloadedChapterPages.set(firstCh.id, pgs);
                  for (let i = 0; i < Math.min(4, pgs.length); i++) warmSingleImage(pgs[i]);
                }
              }).catch(() => {});
            }, 220);
          }
        }
      });

      const recsPromise = window.MangaHubSources.fetchRecommendationsForItem(item).then((recs) => {
        if (state.detail !== det) return;
        det.recs = (recs || []).filter(r => r.title !== item.title).slice(0, 14);
        if (!det.loading) render();
      });

      await Promise.allSettled([detailPromise, recsPromise]);
      if (state.detail === det) {
        det.loading = false;
        render();
      }
    } catch (err) {
      if (state.detail !== det) return;
      det.loading = false;
      det.error = 'Failed to load title chapters.';
      render();
    }
  }

  function closeDetail() {
    if (state.detailStack.length) {
      state.detail = state.detailStack.pop();
    } else {
      state.detail = null;
    }
    syncNavState();
    render();
  }

  /* ===================== READER ENGINE ===================================== */

  function clearObjectUrls() {
    for (const u of state.objectUrls) {
      try { URL.revokeObjectURL(u); } catch (_) {}
    }
    state.objectUrls = [];
  }

  async function openChapterReader(chapter, seriesItem, chaptersList, startPage = 0) {
    clearObjectUrls();
    const isEbook = chapter.id.startsWith('gbread:');
    state.reader = {
      series: seriesItem,
      chapter,
      chaptersList: chaptersList || [],
      pageUrls: [],
      pageIdx: startPage || 0,
      hudVisible: true,
      loading: true,
      isEbook,
      ebookHtml: '',
      zoomed: false,
      offlineLoaded: false,
      error: null
    };
    syncNavState();
    render();

    try {
      if (isEbook) {
        const html = await window.MangaHubSources.fetchEbookContent(chapter.rawId);
        if (!state.reader) return;
        state.reader.ebookHtml = html;
        state.reader.loading = false;
        recordHistory(seriesItem, chapter, 0, 1);
        render();
        return;
      }

      // Check offline IndexedDB first for instant lossless load!
      const cached = await OfflineDB.getChapter(chapter.id);
      if (cached && Array.isArray(cached.blobs) && cached.blobs.length) {
        const urls = cached.blobs.map(b => {
          const u = URL.createObjectURL(b);
          state.objectUrls.push(u);
          return { url: u, referer: '' };
        });
        if (!state.reader) return;
        state.reader.pageUrls = urls;
        state.reader.offlineLoaded = true;
        state.reader.loading = false;
        recordHistory(seriesItem, chapter, state.reader.pageIdx, urls.length);
        render();
        restoreReaderScrollPosition();
        return;
      }

      const cachedPages = preloadedChapterPages.get(chapter.id);
      const effQ = resolveEffectiveQuality();
      const pages = cachedPages && cachedPages.length
        ? cachedPages
        : await window.MangaHubSources.fetchChapterPages(chapter, effQ);
      if (!state.reader) return;
      if (!pages.length) {
        state.reader.loading = false;
        state.reader.error = 'No pages available on this source.';
        render();
        return;
      }
      state.reader.pageUrls = pages;
      state.reader.loading = false;
      recordHistory(seriesItem, chapter, state.reader.pageIdx, pages.length);
      render();
      restoreReaderScrollPosition();
      scheduleRollingPrefetch(pages, state.reader.pageIdx);
      maybePreloadNextChapter();
    } catch (_) {
      if (!state.reader) return;
      state.reader.loading = false;
      state.reader.error = 'Unable to load chapter pages.';
      render();
    }
  }

  function getAdjacentChapter(r, delta) {
    if (!r || !r.chaptersList || !r.chaptersList.length) return null;
    const asc = [...r.chaptersList].sort((a, b) => (a.num || 0) - (b.num || 0));
    const idx = asc.findIndex(c => c.id === r.chapter.id);
    if (idx < 0) return null;
    const nextIdx = idx + delta;
    return (nextIdx >= 0 && nextIdx < asc.length) ? asc[nextIdx] : null;
  }

  function warmSingleImage(pg) {
    if (!pg || !pg.url || warmedImageUrls.has(pg.url)) return;
    warmedImageUrls.add(pg.url);
    try {
      const pre = new Image();
      pre.referrerPolicy = 'no-referrer';
      pre.decoding = 'async';
      pre.src = pg.url;
      if (pre.decode) pre.decode().catch(() => {});
    } catch (_) {}
  }

  function scheduleRollingPrefetch(pages, fromIdx, windowSize = 18) {
    if (!Array.isArray(pages) || !pages.length) return;
    const end = Math.min(pages.length - 1, fromIdx + windowSize);
    for (let i = fromIdx + 1; i <= end; i++) {
      warmSingleImage(pages[i]);
    }
  }

  async function maybePreloadNextChapter() {
    const r = state.reader;
    if (!r || r.isEbook || !r.pageUrls.length) return;
    const total = r.pageUrls.length;
    const nearEnd = r.pageIdx >= Math.floor(total * 0.55) || (total - r.pageIdx) <= 7;
    if (!nearEnd) return;
    const nextCh = getAdjacentChapter(r, 1);
    if (!nextCh || preloadedChapterPages.has(nextCh.id)) return;
    preloadedChapterPages.set(nextCh.id, []); // mark in-flight
    try {
      const nextPages = await window.MangaHubSources.fetchChapterPages(nextCh, resolveEffectiveQuality());
      if (nextPages && nextPages.length) {
        preloadedChapterPages.set(nextCh.id, nextPages);
        for (let i = 0; i < Math.min(6, nextPages.length); i++) warmSingleImage(nextPages[i]);
        const nextBtn = document.getElementById('mh-ch-next');
        if (nextBtn) nextBtn.textContent = 'Next Ch. Ready ✓ →';
      } else {
        preloadedChapterPages.delete(nextCh.id);
      }
    } catch (_) {
      preloadedChapterPages.delete(nextCh.id);
    }
  }

  function restoreReaderScrollPosition() {
    const r = state.reader;
    if (!r || !r.pageIdx) return;
    setTimeout(() => {
      const target = document.getElementById(`mh-page-${r.pageIdx}`);
      if (target) target.scrollIntoView({ behavior: 'auto', block: 'start' });
    }, 140);
  }

  function closeReader() {
    clearObjectUrls();
    state.reader = null;
    syncNavState();
    render();
  }

  function jumpChapterOffset(delta) {
    const r = state.reader;
    const targetCh = getAdjacentChapter(r, delta);
    if (!targetCh) {
      toast(delta > 0 ? 'Latest chapter reached' : 'First chapter reached');
      return;
    }
    openChapterReader(targetCh, r.series, r.chaptersList, 0);
  }

  function flipPaged(delta) {
    const r = state.reader;
    if (!r || !r.pageUrls.length) return;
    const next = r.pageIdx + delta;
    if (next < 0) { jumpChapterOffset(-1); return; }
    if (next >= r.pageUrls.length) { jumpChapterOffset(1); return; }
    r.pageIdx = next;
    r.zoomed = false;
    recordHistory(r.series, r.chapter, r.pageIdx, r.pageUrls.length);
    render();
    scheduleRollingPrefetch(r.pageUrls, r.pageIdx);
    maybePreloadNextChapter();
  }

  /* ===================== NATIVE NAVIGATION HOOKS =========================== */

  window.__downByItNavigate = function (route) {
    const clean = String(route || '#/discover');
    if (state.reader) {
      clearObjectUrls();
      state.reader = null;
    }
    if (clean.startsWith('#/')) {
      state.detail = null;
      state.detailStack = [];
      state.route = clean;
      syncNavState();
      if (clean === '#/library') refreshOfflineIndex().then(render);
      else render();
      window.scrollTo(0, 0);
    }
  };

  window.__downByItBack = function () {
    if (state.reader) { closeReader(); return true; }
    if (state.detail) { closeDetail(); return true; }
    return false;
  };

  window.__downByItReselect = function () {
    if (state.reader) return;
    if (state.detail) { closeDetail(); return; }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  window.addEventListener('hashchange', () => {
    const h = window.location.hash;
    if (h && h.startsWith('#/') && h !== state.route) {
      window.__downByItNavigate(h);
    }
  });

  /* ===================== UI RENDERERS ====================================== */

  function renderPosterCard(item, subtitleOverride, priority = false) {
    const rawCover = item.coverThumb || item.cover || '';
    const coverSrc = resolvePosterSrc(rawCover, 260);
    const origRaw = extractRawImgUrl(rawCover);
    const adultTag = item.isAdult ? '<span class="poster-tag adult">18+</span>' : `<span class="poster-tag">${esc(item.kind || 'Manga')}</span>`;
    const matchPct = computeMatchScore(item);
    const matchTag = matchPct >= 82 ? `<span class="poster-match">${matchPct}% Match</span>` : '';
    return `
      <div class="poster-card" data-open-item="${esc(item.id)}">
        <div class="poster-frame">
          <div class="poster-fallback">${esc(item.title)}</div>
          ${coverSrc ? `<img src="${esc(coverSrc)}" data-orig-src="${esc(origRaw)}" referrerpolicy="no-referrer" loading="${priority ? 'eager' : 'lazy'}" fetchpriority="${priority ? 'high' : 'auto'}" decoding="async" alt="" onerror="window.__mhImgErr(this)"/>` : ''}
          ${adultTag}
          ${matchTag}
        </div>
        <div class="poster-title">${esc(item.title)}</div>
        <div class="poster-sub">${esc(subtitleOverride || item.source || item.author || '')}</div>
      </div>
    `;
  }

  function getGenresForMode(mode) {
    if (mode === 'comics') return window.MangaHubSources.COMIC_GENRES;
    if (mode === 'ebooks') return window.MangaHubSources.EBOOK_GENRES;
    return window.MangaHubSources.MANGADEX_GENRES;
  }

  function renderAdultPillLabel() {
    return state.prefs.adultMode === 'all' ? '18+' : 'Safe';
  }

  function buildDiscoverBodyHtml() {
    const mode = state.prefs.discoverMode;
    const recentHist = state.history.filter(h => (mode === 'ebooks' ? h.series?.mode === 'ebooks' : h.series?.mode !== 'ebooks')).slice(0, 10);

    if (state.discoverLoading && !state.discoverFeed) {
      const skelRail = Array.from({ length: 4 }, () => '<div class="skeleton-card"></div>').join('');
      return `
        <div class="section-head"><h2 class="section-title">Loading Feed…</h2><span class="section-sub">Fast Parallel</span></div>
        <div class="rail">${skelRail}</div>
        <div class="section-head"><h2 class="section-title">Fetching Classics…</h2></div>
        <div class="rail">${skelRail}</div>
      `;
    }

    let bodyHtml = '';
    if (state.discoverFeed) {
      const { spotlight, rails } = state.discoverFeed;

      if (recentHist.length) {
        bodyHtml += `
          <div class="section-head">
            <h2 class="section-title">Continue Reading</h2>
            <span class="section-sub">${recentHist.length} active</span>
          </div>
          <div class="rail">
            ${recentHist.map((h, i) => {
              const rawC = h.series.coverThumb || h.series.cover || '';
              const resolvedC = resolvePosterSrc(rawC, 260);
              return `
              <div class="poster-card" data-resume-series="${esc(h.seriesId)}">
                <div class="poster-frame">
                  <div class="poster-fallback">${esc(h.series.title)}</div>
                  <img src="${esc(resolvedC)}" data-orig-src="${esc(extractRawImgUrl(rawC))}" referrerpolicy="no-referrer" loading="${i < 4 ? 'eager' : 'lazy'}" decoding="async" onerror="window.__mhImgErr(this)" alt=""/>
                  <span class="poster-tag">${esc(h.chapterLabel.slice(0, 14))}</span>
                </div>
                <div class="poster-title">${esc(h.series.title)}</div>
                <div class="poster-sub">Page ${Number(h.pageIdx || 0) + 1}${h.totalPages > 1 ? `/${h.totalPages}` : ''}</div>
              </div>`;
            }).join('')}
          </div>
        `;
      }

      if (spotlight) {
        const heroCov = resolvePosterSrc(spotlight.cover || spotlight.coverThumb || '', 520);
        bodyHtml += `
          <div class="hero-card" data-open-item="${esc(spotlight.id)}">
            ${heroCov ? `<div class="hero-bg-blur" style="background-image:url('${esc(heroCov)}')"></div>` : ''}
            <img class="hero-cover" src="${esc(heroCov)}" data-orig-src="${esc(extractRawImgUrl(spotlight.cover || spotlight.coverThumb || ''))}" referrerpolicy="no-referrer" fetchpriority="high" decoding="async" onerror="window.__mhImgErr(this)" alt=""/>
            <div class="hero-meta">
              <div class="badge-row">
                <span class="pill-badge">${esc(spotlight.kind || 'Featured')}</span>
                <span class="pill-badge neutral">${esc(spotlight.source)}</span>
                ${spotlight.score ? `<span class="pill-badge green">${esc(spotlight.score)}</span>` : ''}
                ${spotlight.isAdult ? '<span class="pill-badge rose">18+</span>' : ''}
              </div>
              <h2 class="hero-title">${esc(spotlight.title)}</h2>
              <p class="hero-desc">${esc(spotlight.synopsis || spotlight.author || 'Tap to view chapters and highest quality offline options.')}</p>
              <div class="hero-cta-row">
                <span class="hero-cta-pill">Read Chapters →</span>
              </div>
            </div>
          </div>
        `;
      }

      const effectiveRails = (state.personalizedRail && state.personalizedRail.items?.length && state.discoverGenre === 'all')
        ? [state.personalizedRail, ...rails]
        : rails;

      for (let rIdx = 0; rIdx < effectiveRails.length; rIdx++) {
        const rail = effectiveRails[rIdx];
        bodyHtml += `
          <div class="section-head">
            <h2 class="section-title">${esc(rail.title)}</h2>
            <span class="section-sub">${esc(rail.sub || '')}</span>
          </div>
          <div class="rail">
            ${rail.items.map((it, i) => renderPosterCard(it, null, rIdx < 2 && i < 4)).join('')}
          </div>
        `;
      }
    }
    return bodyHtml;
  }

  function renderDiscoverBodyOnly() {
    const slot = document.getElementById('mh-discover-body');
    if (slot) slot.innerHTML = buildDiscoverBodyHtml();
  }

  function renderDiscoverView() {
    const mode = state.prefs.discoverMode;
    const genres = getGenresForMode(mode);
    const bodyHtml = buildDiscoverBodyHtml();

    return `
      <div class="page">
        <header class="top-header">
          <div class="header-row">
            <h1 class="brand-title">${mode === 'ebooks' ? 'E-Books' : (mode === 'comics' ? 'Comics' : (mode === 'manhwa' ? 'Manhwa' : 'Manga'))}</h1>
            <div style="display:flex;gap:6px;align-items:center">
              <button class="chip" id="mh-surprise-pick" title="Random Pick">Pick</button>
              <button class="chip ${state.prefs.adultMode === 'all' ? 'adult-active' : ''}" id="mh-cycle-adult" title="Content Rating Filter">
                ${esc(renderAdultPillLabel())}
              </button>
            </div>
          </div>
          <div class="seg-bar four-col">
            <button class="seg-btn ${mode === 'manga' ? 'active' : ''}" data-discover-mode="manga">Manga</button>
            <button class="seg-btn ${mode === 'manhwa' ? 'active' : ''}" data-discover-mode="manhwa">Manhwa</button>
            <button class="seg-btn ${mode === 'comics' ? 'active' : ''}" data-discover-mode="comics">Comics</button>
            <button class="seg-btn ${mode === 'ebooks' ? 'active' : ''}" data-discover-mode="ebooks">Books</button>
          </div>
        </header>
        <div class="chip-row">
          ${genres.map(g => `
            <button class="chip ${state.discoverGenre === g.id ? 'active' : ''}" data-discover-genre="${esc(g.id)}">${esc(g.name)}</button>
          `).join('')}
        </div>
        <div id="mh-discover-body">${bodyHtml}</div>
      </div>
    `;
  }

  function renderSearchView() {
    const genres = getGenresForMode(state.searchMode === 'all' ? 'manga' : state.searchMode);
    let resultsHtml = '';

    if (state.searchLoading) {
      resultsHtml = '<div class="status-box"><div class="spinner"></div><div>Searching MangaDex, WeebCentral, Archive &amp; Books…</div></div>';
    } else if (state.searchDone && !state.searchResults.length) {
      resultsHtml = '<div class="status-box"><strong>No matching titles found.</strong><div style="margin-top:6px;font-size:13px">Try another title, author, or switch source / 18+ filter.</div></div>';
    } else if (state.searchResults.length) {
      resultsHtml = `
        <div class="section-head">
          <h2 class="section-title">Results</h2>
          <span class="section-sub">${state.searchResults.length} found</span>
        </div>
        <div class="poster-grid">
          ${state.searchResults.map((it, i) => renderPosterCard(it, null, i < 6)).join('')}
        </div>
      `;
    } else {
      const recents = state.recentQueries.length ? `
        <div class="section-head">
          <h2 class="section-title">Recent Searches</h2>
          <button class="btn-danger" id="mh-clear-recents">Clear</button>
        </div>
        <div class="chip-row" style="flex-wrap:wrap">
          ${state.recentQueries.map(q => `<button class="chip" data-quick-search="${esc(q)}">${esc(q)}</button>`).join('')}
        </div>
      ` : '';
      const suggestions = ['Solo Leveling', 'One Piece', 'Berserk', 'Invincible', 'Omniscient Reader', 'Batman', 'Chainsaw Man', 'Vagabond'];
      resultsHtml = `
        ${recents}
        <div class="section-head"><h2 class="section-title">Popular Worldwide</h2></div>
        <div class="chip-row" style="flex-wrap:wrap">
          ${suggestions.map(s => `<button class="chip" data-quick-search="${esc(s)}">${esc(s)}</button>`).join('')}
        </div>
      `;
    }

    return `
      <div class="page">
        <header class="top-header">
          <div class="header-row">
            <h1 class="brand-title">Search</h1>
            <button class="chip ${state.prefs.adultMode === 'all' ? 'adult-active' : ''}" id="mh-cycle-adult">${esc(renderAdultPillLabel())}</button>
          </div>
          <div class="search-box-wrap">
            <div class="search-input-shell">
              <input class="search-input" id="mh-search-input" type="search" value="${esc(state.searchQuery)}" placeholder="Manga, Manhwa, Comics or Books…" />
              ${state.searchQuery || state.searchResults.length ? '<button class="mini-action" id="mh-clear-search">✕</button>' : ''}
            </div>
            <button class="btn-primary" id="mh-search-go">Go</button>
          </div>
          <div class="seg-bar">
            <button class="seg-btn ${state.searchMode === 'all' ? 'active' : ''}" data-search-mode="all">All</button>
            <button class="seg-btn ${state.searchMode === 'manga' ? 'active' : ''}" data-search-mode="manga">Manga</button>
            <button class="seg-btn ${state.searchMode === 'manhwa' ? 'active' : ''}" data-search-mode="manhwa">Manhwa</button>
            <button class="seg-btn ${state.searchMode === 'comics' ? 'active' : ''}" data-search-mode="comics">Comics</button>
            <button class="seg-btn ${state.searchMode === 'ebooks' ? 'active' : ''}" data-search-mode="ebooks">Books</button>
          </div>
        </header>
        <div class="chip-row">
          ${['all', 'mangadex', 'weebcentral', 'archive'].map(src => {
            const label = src === 'all' ? 'All Sources' : (src === 'mangadex' ? 'MangaDex' : (src === 'weebcentral' ? 'WeebCentral' : 'Archive Comics'));
            return `<button class="chip ${state.searchSource === src ? 'active' : ''}" data-search-src="${src}">${label}</button>`;
          }).join('')}
          ${genres.slice(1, 10).map(g => `<button class="chip ${state.searchGenre === g.id ? 'active' : ''}" data-search-genre="${esc(g.id)}">${esc(g.name)}</button>`).join('')}
        </div>
        ${resultsHtml}
      </div>
    `;
  }

  function renderLibraryView() {
    const sub = state.librarySubTab;
    let body = '';

    if (sub === 'favorites') {
      body = state.favorites.length
        ? `<div class="poster-grid">${state.favorites.map(f => renderPosterCard(f, f.author)).join('')}</div>`
        : '<div class="status-box"><strong>Your Library is empty</strong><div style="margin-top:6px;font-size:13px">Open any Manga, Manhwa, Comic, or E-Book and tap + Library.</div></div>';
    } else if (sub === 'offline') {
      const totalBytes = state.offlineSummary.reduce((a, b) => a + (b.bytes || 0), 0);
      if (!state.offlineSummary.length) {
        body = '<div class="status-box"><strong>No Offline Chapters Yet</strong><div style="margin-top:6px;font-size:13px">Tap Save on any chapter for lossless offline reading without Wi-Fi. For .CBZ/.EPUB/.PDF files, check the Files tab.</div></div>';
      } else {
        body = `
          <div class="section-head">
            <h2 class="section-title">Offline Cache</h2>
            <span class="section-sub">${state.offlineSummary.length} ch · ${formatMb(totalBytes)}</span>
          </div>
          ${state.offlineSummary.map(off => `
            <div class="history-card">
              <img class="history-thumb" src="${esc(resolvePosterSrc(off.cover || '', 180))}" data-orig-src="${esc(extractRawImgUrl(off.cover || ''))}" referrerpolicy="no-referrer" onerror="window.__mhImgErr(this)" data-open-offline-ch="${esc(off.chapterId)}"/>
              <div class="history-meta" data-open-offline-ch="${esc(off.chapterId)}">
                <div class="chapter-name">${esc(off.seriesTitle)}</div>
                <div class="chapter-meta">${esc(off.chapterLabel)} · ${off.pageCount} pages · ${formatMb(off.bytes)}</div>
              </div>
              <button class="btn-danger" data-del-offline-ch="${esc(off.chapterId)}">Delete</button>
            </div>
          `).join('')}
        `;
      }
    } else {
      if (!state.history.length) {
        body = '<div class="status-box"><strong>No Reading History</strong><div style="margin-top:6px;font-size:13px">Chapters and books you open appear here so you can resume anytime.</div></div>';
      } else {
        body = `
          <div class="section-head">
            <h2 class="section-title">Reading History</h2>
            <button class="btn-danger" id="mh-clear-history">Clear All</button>
          </div>
          ${state.history.map(h => `
            <div class="history-card">
              <img class="history-thumb" src="${esc(resolvePosterSrc(h.series.cover || '', 180))}" data-orig-src="${esc(extractRawImgUrl(h.series.cover || ''))}" referrerpolicy="no-referrer" onerror="window.__mhImgErr(this)" data-resume-series="${esc(h.seriesId)}"/>
              <div class="history-meta" data-resume-series="${esc(h.seriesId)}">
                <div class="chapter-name">${esc(h.series.title)}</div>
                <div class="chapter-meta">${esc(h.chapterLabel)} · Page ${Number(h.pageIdx || 0) + 1}${h.totalPages > 1 ? `/${h.totalPages}` : ''}</div>
              </div>
              <button class="btn-danger" data-del-history="${esc(h.seriesId)}" title="Delete">✕</button>
            </div>
          `).join('')}
        `;
      }
    }

    return `
      <div class="page">
        <header class="top-header">
          <div class="header-row">
            <h1 class="brand-title">Library</h1>
          </div>
          <div class="seg-bar three-col">
            <button class="seg-btn ${sub === 'favorites' ? 'active' : ''}" data-lib-sub="favorites">My List (${state.favorites.length})</button>
            <button class="seg-btn ${sub === 'offline' ? 'active' : ''}" data-lib-sub="offline">Offline (${state.offlineSummary.length})</button>
            <button class="seg-btn ${sub === 'history' ? 'active' : ''}" data-lib-sub="history">History (${state.history.length})</button>
          </div>
        </header>
        ${body}
      </div>
    `;
  }

  const CH_PAGE_SIZE = 60;

  function getDetailChapterWindow(d) {
    const byLang = (!d.chLang || d.chLang === 'ALL')
      ? [...(d.chapters || [])]
      : (d.chapters || []).filter(c => c.lang === d.chLang);
    const sorted = byLang.length ? byLang : [...(d.chapters || [])];
    if (!d.sortDesc) sorted.reverse();
    const filtered = d.chFilter.trim()
      ? sorted.filter(c => c.label.toLowerCase().includes(d.chFilter.trim().toLowerCase()))
      : sorted;
    const chunk = Number(d.chChunk || 0);
    if (d.chFilter.trim() || chunk < 0 || filtered.length <= CH_PAGE_SIZE) {
      return { filtered, visible: filtered, totalChunks: 1, chunk: -1 };
    }
    const totalChunks = Math.ceil(filtered.length / CH_PAGE_SIZE);
    const safeChunk = Math.min(chunk, totalChunks - 1);
    const start = safeChunk * CH_PAGE_SIZE;
    return { filtered, visible: filtered.slice(start, start + CH_PAGE_SIZE), totalChunks, chunk: safeChunk };
  }

  function renderDetailChapterRows(visible, offlineSet) {
    const fallbackThumb = resolvePosterSrc(state.detail?.item?.coverThumb || state.detail?.item?.cover || '', 180);
    return visible.length ? visible.map(ch => {
      const isRead = !!state.readChapters[ch.id];
      const isOffline = offlineSet.has(ch.id);
      const job = state.offlineJobs[ch.id];
      const thumbRaw = ch.thumb || chapterThumbCache[ch.id] || '';
      const thumbUrl = resolvePosterSrc(thumbRaw, 180) || fallbackThumb;
      const chBtn = ch.id.startsWith('gbread:') ? '' : (
        isOffline
          ? `<button class="mini-action done" data-del-offline-ch="${esc(ch.id)}">✓ Offline</button>`
          : `<button class="mini-action" data-dl-ch="${esc(ch.id)}">${job ? `${job.progress}%` : 'Save'}</button>`
      );
      return `
        <div class="chapter-row ${isRead ? 'read' : ''}">
          <img class="chapter-thumb" data-ch-thumb="${esc(ch.id)}" src="${esc(thumbUrl)}" data-orig-src="${esc(extractRawImgUrl(thumbRaw || fallbackThumb))}" referrerpolicy="no-referrer" loading="lazy" decoding="async" data-read-ch="${esc(ch.id)}" alt="" onerror="window.__mhImgErr(this)"/>
          <div class="chapter-info" data-read-ch="${esc(ch.id)}">
            <div class="chapter-name">${isRead ? '✓ ' : ''}${esc(ch.label)}</div>
            <div class="chapter-meta">${esc(ch.lang)} · ${esc(ch.group)}${ch.date ? ` · ${esc(ch.date)}` : ''}</div>
          </div>
          ${chBtn}
        </div>
      `;
    }).join('') : '<div class="status-box">No readable chapters on this mirror yet. Tap <strong>Mirrors</strong> above to search alternate sources.</div>';
  }

  let chThumbObserver = null;
  function attachChapterThumbHydrator() {
    if (chThumbObserver) { chThumbObserver.disconnect(); chThumbObserver = null; }
    const d = state.detail;
    const listEl = document.getElementById('mh-detail-ch-list');
    if (!d || !listEl || !window.MangaHubSources?.fetchChapterThumbnail) return;
    if (typeof IntersectionObserver === 'undefined') return;

    const queue = [];
    let inFlight = 0;

    function pump() {
      while (inFlight < 2 && queue.length) {
        const job = queue.shift();
        if (!document.body.contains(job.img) || state.detail !== d) continue;
        inFlight++;
        window.MangaHubSources.fetchChapterThumbnail(job.ch).then((url) => {
          if (url && document.body.contains(job.img) && state.detail === d) {
            saveChapterThumb(job.ch.id, url);
            job.ch.thumb = url;
            job.img.dataset.errTier = '0';
            job.img.dataset.origSrc = extractRawImgUrl(url);
            job.img.style.display = 'block';
            job.img.src = resolvePosterSrc(url, 180);
            job.img.style.opacity = '1';
          }
        }).catch(() => {}).finally(() => {
          inFlight--;
          pump();
        });
      }
    }

    chThumbObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const img = entry.target;
        chThumbObserver.unobserve(img);
        const chId = img.dataset.chThumb;
        const ch = d.chapters.find(c => c.id === chId);
        if (ch && !ch.thumb && !chapterThumbCache[chId]) {
          queue.push({ img, ch });
        }
      }
      pump();
    }, { rootMargin: '220px' });

    listEl.querySelectorAll('img.chapter-thumb[data-ch-thumb]').forEach((img) => {
      const chId = img.dataset.chThumb;
      const ch = d.chapters.find(c => c.id === chId);
      if (ch && !ch.thumb && !chapterThumbCache[chId]) {
        chThumbObserver.observe(img);
      }
    });
  }

  function renderDetailChapterListOnly() {
    const d = state.detail;
    const listEl = document.getElementById('mh-detail-ch-list');
    if (!d || !listEl) return;
    const offlineSet = new Set(state.offlineSummary.map(s => s.chapterId));
    const { visible } = getDetailChapterWindow(d);
    listEl.innerHTML = renderDetailChapterRows(visible, offlineSet);
    attachChapterThumbHydrator();
  }

  function renderDetailView() {
    const d = state.detail;
    const item = d.item;
    const fav = isFav(item.id);
    const histEntry = state.history.find(h => h.seriesId === item.id);
    const offlineSet = new Set(state.offlineSummary.map(s => s.chapterId));
    const { visible, filtered, totalChunks, chunk } = getDetailChapterWindow(d);

    const primaryLabel = histEntry ? `▶ Resume ${histEntry.chapterLabel.slice(0, 18)}` : (d.chapters.length ? '▶ Start Reading' : (d.loading ? 'Loading Chapters…' : 'Open Mirror'));
    const synLong = item.synopsis && item.synopsis.length > 180;

    const langCounts = {};
    for (const c of (d.chapters || [])) {
      if (c.lang) langCounts[c.lang] = (langCounts[c.lang] || 0) + 1;
    }
    const availLangs = Object.keys(langCounts);
    const visibleDownloads = (d.downloads || []).filter(dl => !d.chLang || d.chLang === 'ALL' || !dl.lang || dl.lang === d.chLang);
    const dlList = visibleDownloads.length ? visibleDownloads : (d.downloads || []);

    return `
      <div class="page">
        <section class="detail-hero">
          ${item.cover ? `<div class="detail-backdrop" style="background-image:url('${esc(resolvePosterSrc(item.cover, 520))}')"></div>` : ''}
          <div class="detail-top-bar">
            <button class="icon-circle-btn" id="mh-detail-back" aria-label="Back">‹</button>
            <div class="badge-row">
              <span class="pill-badge">${esc(item.kind || 'Manga')}</span>
              <span class="pill-badge neutral">${esc(item.source)}</span>
              ${item.isAdult ? '<span class="pill-badge green">18+</span>' : ''}
            </div>
          </div>
          <div class="detail-main">
            <img class="detail-cover" src="${esc(resolvePosterSrc(item.cover || item.coverThumb || '', 520))}" data-orig-src="${esc(extractRawImgUrl(item.cover || item.coverThumb || ''))}" referrerpolicy="no-referrer" fetchpriority="high" decoding="async" onerror="window.__mhImgErr(this)" alt=""/>
            <div class="detail-info">
              <h1 class="detail-title">${esc(item.title)}</h1>
              <div class="detail-author">${esc(item.author || '')}${item.year ? ` · ${esc(item.year)}` : ''}</div>
              <div class="badge-row">
                ${item.status ? `<span class="pill-badge green">${esc(item.status)}</span>` : ''}
                ${item.score ? `<span class="pill-badge orange">${esc(item.score)}</span>` : ''}
                ${availLangs.length > 1 ? `<span class="pill-badge">${availLangs.length} Languages</span>` : ''}
              </div>
              <div class="badge-row" style="margin-top:2px">
                ${(item.genres || []).slice(0, 4).map(g => `<button class="genre-pill-btn" data-jump-genre="${esc(g)}">${esc(g)}</button>`).join('')}
              </div>
            </div>
          </div>
          <div class="detail-actions">
            <button class="btn-primary" id="mh-primary-read" ${d.loading && !d.chapters.length ? 'disabled' : ''}>${esc(primaryLabel)}</button>
            <div class="detail-actions-row">
              <button class="btn-secondary" id="mh-toggle-fav">${fav ? '✓ In Library' : '+ Add to Library'}</button>
              <button class="btn-secondary" id="mh-find-alt">Switch Mirror</button>
            </div>
          </div>
          ${item.synopsis ? `
            <p class="detail-synopsis ${d.synopsisExpanded ? '' : 'clamped'}">${esc(item.synopsis)}</p>
            ${synLong ? `<button class="text-link-btn" id="mh-toggle-syn">${d.synopsisExpanded ? 'Show Less' : 'Read More'}</button>` : ''}
          ` : ''}
        </section>

        ${dlList.length ? `
          <div class="section-head">
            <h2 class="section-title">Direct File Downloads</h2>
            <span class="section-sub">High-Speed DownByIt</span>
          </div>
          <div class="chapter-list">
            ${dlList.slice(0, 8).map((dl) => {
              const rawIdx = d.downloads.indexOf(dl);
              return `
              <div class="chapter-row">
                <div class="chapter-info">
                  <div class="chapter-name">${esc(dl.label)}</div>
                  <div class="chapter-meta">${esc(dl.ext)}${dl.lang ? ` · ${esc(dl.lang)}` : ''}${dl.size ? ` · ${esc(dl.size)}` : ''}</div>
                </div>
                <button class="btn-primary" style="padding:7px 12px;font-size:12px" data-native-dl="${rawIdx}">Download</button>
              </div>`;
            }).join('')}
          </div>
        ` : ''}

        <div class="chapter-toolbar">
          <strong style="font-size:19px;letter-spacing:-0.02em">Chapters (${filtered.length || d.chapters.length})</strong>
          <div style="display:flex;gap:6px">
            ${filtered.length && !filtered[0].id.startsWith('gbread:') ? '<button class="mini-action" id="mh-dl-next5">↓ Save 5</button>' : ''}
            <button class="mini-action" id="mh-sort-chapters">${d.sortDesc ? 'Newest ↓' : 'Oldest ↑'}</button>
          </div>
        </div>

        <div class="detail-controls-strip ${availLangs.length <= 1 ? 'single' : ''}">
          ${availLangs.length > 1 ? `
            <div class="apple-select-wrap">
              <span class="apple-select-label">Lang</span>
              <select class="apple-select" id="mh-lang-select">
                ${availLangs.map(ln => `<option value="${esc(ln)}" ${d.chLang === ln ? 'selected' : ''}>${esc(ln)} (${langCounts[ln]})</option>`).join('')}
                <option value="ALL" ${d.chLang === 'ALL' ? 'selected' : ''}>All (${d.chapters.length})</option>
              </select>
              <span class="apple-select-caret">▾</span>
            </div>
          ` : ''}
          <div class="apple-select-wrap">
            <span class="apple-select-label">Quality</span>
            <select class="apple-select" id="mh-quality-select">
              <option value="auto" ${state.prefs.quality === 'auto' ? 'selected' : ''}>Auto Speed</option>
              <option value="fast" ${state.prefs.quality === 'fast' ? 'selected' : ''}>Fast Load</option>
              <option value="good" ${state.prefs.quality === 'good' ? 'selected' : ''}>Good</option>
              <option value="best" ${state.prefs.quality === 'best' ? 'selected' : ''}>Best HQ</option>
            </select>
            <span class="apple-select-caret">▾</span>
          </div>
        </div>

        ${totalChunks > 1 ? `
          <div class="chip-row" style="padding-top:0;padding-bottom:10px">
            ${Array.from({ length: totalChunks }, (_, i) => {
              const firstItem = filtered[i * CH_PAGE_SIZE];
              const lastItem = filtered[Math.min(filtered.length - 1, (i + 1) * CH_PAGE_SIZE - 1)];
              const n1 = firstItem && firstItem.num > 0 ? firstItem.num : (i * CH_PAGE_SIZE + 1);
              const n2 = lastItem && lastItem.num > 0 ? lastItem.num : Math.min(filtered.length, (i + 1) * CH_PAGE_SIZE);
              const lbl = n1 === n2 ? `Ch. ${n1}` : `${n1}–${n2}`;
              return `<button class="chip ${chunk === i ? 'active' : ''}" data-ch-chunk="${i}">${esc(lbl)}</button>`;
            }).join('')}
          </div>
        ` : ''}

        ${filtered.length > 18 ? `
          <div style="padding:0 16px 10px">
            <div class="search-input-shell" style="height:36px">
              <input class="search-input" id="mh-ch-filter" type="search" value="${esc(d.chFilter)}" placeholder="Jump to chapter number…" style="font-size:13.5px" />
            </div>
          </div>
        ` : ''}

        ${d.loading && !d.chapters.length ? '<div class="status-box"><div class="spinner"></div><div>Loading chapters &amp; mirrors…</div></div>' : `
          <div class="chapter-list" id="mh-detail-ch-list">
            ${renderDetailChapterRows(visible, offlineSet)}
          </div>
        `}

        ${d.recs && d.recs.length ? `
          <div class="section-head">
            <h2 class="section-title">Recommendations</h2>
            <span class="section-sub">${d.recs.length} Similar Titles</span>
          </div>
          <div class="rail">
            ${d.recs.map(r => renderPosterCard(r)).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderReaderView() {
    const r = state.reader;
    const mode = effectiveReaderMode(r.series);
    const hudCls = r.hudVisible ? '' : 'hud-hidden';
    const bgCls = state.prefs.readerBg === 'paper' ? 'bg-paper' : (state.prefs.readerBg === 'dark' ? 'bg-dark' : '');

    let stageHtml = '';
    if (r.loading) {
      stageHtml = '<div style="margin:auto;text-align:center"><div class="spinner"></div><div>Loading max quality pages…</div></div>';
    } else if (r.error) {
      stageHtml = `<div style="margin:auto;text-align:center;padding:24px"><div style="margin-bottom:12px">${esc(r.error)}</div><button class="btn-primary" id="mh-reader-close">Go Back</button></div>`;
    } else if (r.isEbook) {
      const styleStr = `font-size:${state.prefs.ebookFontPx}px;font-family:${state.prefs.ebookSerif ? 'Georgia, serif' : '-apple-system, sans-serif'}`;
      stageHtml = `<div class="ebook-reader-body" id="mh-reader-tap-zone" style="${styleStr}">${r.ebookHtml}</div>`;
    } else if (mode === 'vertical') {
      const fitCls = state.prefs.fitMode === 'screen' ? 'fit-screen' : '';
      stageHtml = `
        <div class="reader-vertical ${fitCls}" id="mh-reader-scroll">
          ${r.pageUrls.map((pg, idx) => `
            <img id="mh-page-${idx}" src="${esc(pg.url)}" referrerpolicy="no-referrer" loading="lazy"
                 data-page-idx="${idx}" data-t0="${Date.now()}"
                 onload="window.__mhPageTiming(this.dataset.t0)"
                 onerror="if(!this.dataset.proxied){this.dataset.proxied='1';this.src='${esc(proxyImg(pg.rawUrl || pg.url, pg.referer))}'}" />
          `).join('')}
          <div style="padding:28px 16px 110px;display:flex;gap:10px;justify-content:center;width:100%">
            <button class="btn-secondary" id="mh-ch-prev">← Prev Chapter</button>
            <button class="btn-primary" id="mh-ch-next">Next Chapter →</button>
          </div>
        </div>
      `;
    } else {
      const pg = r.pageUrls[r.pageIdx] || r.pageUrls[0];
      stageHtml = `
        <div class="reader-paged" id="mh-paged-zone">
          <img class="${r.zoomed ? 'zoomed' : ''}" src="${esc(pg.url)}" referrerpolicy="no-referrer" data-t0="${Date.now()}"
               onload="window.__mhPageTiming(this.dataset.t0)"
               onerror="if(!this.dataset.proxied){this.dataset.proxied='1';this.src='${esc(proxyImg(pg.rawUrl || pg.url, pg.referer))}'}" />
        </div>
      `;
    }

    const total = r.pageUrls.length || 1;
    const footerControls = r.isEbook ? `
      <div class="reader-controls-row">
        <button class="reader-pill" id="mh-eb-smaller">A-</button>
        <button class="reader-pill" id="mh-eb-larger">A+</button>
        <button class="reader-pill" id="mh-eb-font">${state.prefs.ebookSerif ? 'Serif' : 'Sans'}</button>
        <button class="reader-pill" id="mh-cycle-bg">BG: ${esc(state.prefs.readerBg)}</button>
      </div>
    ` : `
      <div style="display:flex;align-items:center;gap:10px">
        <span style="font-size:12px;min-width:56px">${r.pageIdx + 1} / ${total}</span>
        <input type="range" id="mh-page-scrubber" min="0" max="${Math.max(0, total - 1)}" value="${r.pageIdx}" style="flex:1;accent-color:#0A84FF" />
      </div>
      <div class="reader-controls-row">
        <button class="reader-pill ${mode === 'vertical' ? 'active' : ''}" data-rmode="vertical">Vertical</button>
        <button class="reader-pill ${mode === 'rtl' ? 'active' : ''}" data-rmode="rtl">Manga R→L</button>
        <button class="reader-pill ${mode === 'ltr' ? 'active' : ''}" data-rmode="ltr">Comic L→R</button>
        <button class="reader-pill" id="mh-cycle-fit">${state.prefs.fitMode === 'width' ? 'Fit Width' : 'Fit Screen'}</button>
        <button class="reader-pill" id="mh-toggle-quality">${esc(qualityShortLabel())}</button>
        <button class="reader-pill" id="mh-cycle-bg">${esc(state.prefs.readerBg)}</button>
      </div>
      <div class="reader-controls-row">
        <button class="reader-pill" id="mh-ch-prev">← Prev Ch.</button>
        <button class="reader-pill" id="mh-save-page">Save Page</button>
        <button class="reader-pill" id="mh-ch-next">${(() => { const n = getAdjacentChapter(r, 1); return n && preloadedChapterPages.get(n.id)?.length ? 'Next Ch. Ready ✓ →' : 'Next Ch. →'; })()}</button>
      </div>
    `;

    return `
      <div class="reader-shell ${bgCls}">
        <div class="reader-hud-top ${hudCls}">
          <button class="icon-circle-btn" id="mh-reader-close" style="background:rgba(255,255,255,0.14);color:#fff;border:none">✕</button>
          <div style="flex:1;min-width:0">
            <div style="font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.series.title)}</div>
            <div style="font-size:11.5px;opacity:0.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.chapter.label)}${r.offlineLoaded ? ' · Offline' : ''}</div>
          </div>
          ${!r.isEbook && !r.offlineLoaded ? `<button class="reader-pill" data-dl-ch="${esc(r.chapter.id)}">${state.offlineJobs[r.chapter.id] ? `${state.offlineJobs[r.chapter.id].progress}%` : 'Save Offline'}</button>` : ''}
        </div>
        ${stageHtml}
        <div class="reader-hud-bottom ${hudCls}">
          ${footerControls}
        </div>
      </div>
    `;
  }

  /* ===================== ROOT RENDER & EVENTS ============================== */

  let scrollObserver = null;

  function attachReaderScrollTracker() {
    if (scrollObserver) { scrollObserver.disconnect(); scrollObserver = null; }
    const r = state.reader;
    if (!r || r.isEbook || effectiveReaderMode(r.series) !== 'vertical') return;
    const container = document.getElementById('mh-reader-scroll');
    if (!container) return;

    scrollObserver = new IntersectionObserver((entries) => {
      for (const ent of entries) {
        if (ent.isIntersecting) {
          const idx = Number(ent.target.dataset.pageIdx || 0);
          if (idx !== r.pageIdx) {
            r.pageIdx = idx;
            const scrub = document.getElementById('mh-page-scrubber');
            if (scrub) scrub.value = String(idx);
            const labelEl = scrub?.previousElementSibling;
            if (labelEl) labelEl.textContent = `${idx + 1} / ${r.pageUrls.length}`;
            recordHistory(r.series, r.chapter, idx, r.pageUrls.length);
            scheduleRollingPrefetch(r.pageUrls, idx);
            maybePreloadNextChapter();
          }
        }
      }
    }, { root: container, threshold: 0.35 });

    container.querySelectorAll('img[data-page-idx]').forEach(img => scrollObserver.observe(img));
  }

  function render() {
    const app = document.getElementById('app');
    if (!app) return;

    if (state.reader) {
      app.innerHTML = renderReaderView();
      attachReaderScrollTracker();
      return;
    }
    if (state.detail) {
      app.innerHTML = renderDetailView();
      attachChapterThumbHydrator();
      return;
    }
    if (state.route === '#/search') app.innerHTML = renderSearchView();
    else if (state.route === '#/library') app.innerHTML = renderLibraryView();
    else app.innerHTML = renderDiscoverView();
  }

  let lastTapAt = 0;

  document.addEventListener('click', async (e) => {
    const t = e.target;

    // Paged Reader click zones (Left/Center/Right) & Vertical HUD tap toggle
    if (state.reader && !t.closest('.reader-hud-top, .reader-hud-bottom, button, input')) {
      const mode = effectiveReaderMode(state.reader.series);
      if (state.reader.isEbook || mode === 'vertical') {
        state.reader.hudVisible = !state.reader.hudVisible;
        render();
        return;
      }
      const now = Date.now();
      if (now - lastTapAt < 260) {
        state.reader.zoomed = !state.reader.zoomed;
        lastTapAt = 0;
        render();
        return;
      }
      lastTapAt = now;
      const xRatio = e.clientX / Math.max(1, window.innerWidth);
      if (xRatio < 0.28) {
        flipPaged(mode === 'rtl' ? 1 : -1);
      } else if (xRatio > 0.72) {
        flipPaged(mode === 'rtl' ? -1 : 1);
      } else {
        state.reader.hudVisible = !state.reader.hudVisible;
        render();
      }
      return;
    }

    const el = t.closest('[data-discover-mode], [data-discover-genre], [data-open-item], [data-resume-series], [data-search-mode], [data-search-src], [data-search-genre], [data-quick-search], [data-lib-sub], [data-del-history], [data-del-offline-ch], [data-open-offline-ch], [data-read-ch], [data-dl-ch], [data-native-dl], [data-rmode], [data-ch-chunk], [data-ch-lang], [data-set-quality], [data-jump-genre], button');
    if (!el) return;

    if (el.id === 'mh-surprise-pick') {
      const pool = [
        ...(state.personalizedRail?.items || []),
        ...(state.discoverFeed?.rails || []).flatMap(r => r.items)
      ];
      if (!pool.length) { toast('Loading catalog…'); return; }
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick) openDetail(pick);
      return;
    }

    if (el.id === 'mh-cycle-adult') {
      state.prefs.adultMode = state.prefs.adultMode === 'safe' ? 'all' : 'safe';
      saveJson(STORAGE_KEYS.PREFS, state.prefs);
      if (state.route === '#/discover') loadDiscover(true);
      else if (state.route === '#/search' && state.searchDone) runSearch();
      else render();
      return;
    }

    if (el.dataset.discoverMode) {
      state.prefs.discoverMode = el.dataset.discoverMode;
      state.discoverGenre = 'all';
      state.discoverFeed = null;
      saveJson(STORAGE_KEYS.PREFS, state.prefs);
      loadDiscover();
      return;
    }

    if (el.dataset.discoverGenre) {
      state.discoverGenre = el.dataset.discoverGenre;
      state.discoverFeed = null;
      loadDiscover();
      return;
    }

    if (el.dataset.openItem) {
      const all = [
        ...(state.discoverFeed?.spotlight ? [state.discoverFeed.spotlight] : []),
        ...(state.personalizedRail?.items || []),
        ...(state.discoverFeed?.rails || []).flatMap(r => r.items),
        ...state.searchResults,
        ...state.favorites,
        ...(state.detail?.recs || [])
      ];
      const found = all.find(x => x.id === el.dataset.openItem);
      if (found) openDetail(found);
      return;
    }

    if (el.dataset.resumeSeries) {
      const h = state.history.find(x => x.seriesId === el.dataset.resumeSeries);
      if (!h) return;
      await openDetail(h.series);
      const targetCh = state.detail?.chapters?.find(c => c.id === h.chapterId);
      if (targetCh) openChapterReader(targetCh, state.detail.item, state.detail.chapters, h.pageIdx || 0);
      return;
    }

    if (el.id === 'mh-search-go') {
      const inp = document.getElementById('mh-search-input');
      runSearch(inp ? inp.value : state.searchQuery);
      return;
    }
    if (el.id === 'mh-clear-search') {
      state.searchQuery = '';
      state.searchResults = [];
      state.searchDone = false;
      render();
      return;
    }
    if (el.id === 'mh-clear-recents') {
      state.recentQueries = [];
      saveJson(STORAGE_KEYS.RECENT_Q, []);
      render();
      return;
    }
    if (el.dataset.quickSearch) { runSearch(el.dataset.quickSearch); return; }
    if (el.dataset.searchMode) {
      state.searchMode = el.dataset.searchMode;
      state.searchGenre = 'all';
      runSearch();
      return;
    }
    if (el.dataset.searchSrc) { state.searchSource = el.dataset.searchSrc; runSearch(); return; }
    if (el.dataset.searchGenre) {
      state.searchGenre = state.searchGenre === el.dataset.searchGenre ? 'all' : el.dataset.searchGenre;
      runSearch();
      return;
    }

    if (el.dataset.libSub) {
      state.librarySubTab = el.dataset.libSub;
      if (state.librarySubTab === 'offline') await refreshOfflineIndex();
      render();
      return;
    }
    if (el.dataset.delHistory) { deleteHistoryItem(el.dataset.delHistory); return; }
    if (el.id === 'mh-clear-history') { clearAllHistory(); return; }
    if (el.dataset.delOfflineCh) {
      await OfflineDB.deleteChapter(el.dataset.delOfflineCh);
      await refreshOfflineIndex();
      toast('Deleted offline chapter');
      render();
      return;
    }
    if (el.dataset.openOfflineCh) {
      const rec = await OfflineDB.getChapter(el.dataset.openOfflineCh);
      if (rec) {
        openChapterReader(
          { id: rec.chapterId, label: rec.chapterLabel, source: rec.source },
          rec.seriesSnapshot || { id: rec.seriesId, title: rec.seriesTitle, cover: rec.cover, source: rec.source },
          [],
          0
        );
      }
      return;
    }

    // Detail actions
    if (el.id === 'mh-detail-back') { closeDetail(); return; }
    if (el.id === 'mh-toggle-syn' && state.detail) { state.detail.synopsisExpanded = !state.detail.synopsisExpanded; render(); return; }
    if (el.dataset.chChunk != null && state.detail) { state.detail.chChunk = Number(el.dataset.chChunk); render(); return; }
    if (el.dataset.chLang && state.detail) {
      state.detail.chLang = el.dataset.chLang;
      state.detail.chChunk = 0;
      if (el.dataset.chLang !== 'ALL') {
        state.prefs.preferredLang = el.dataset.chLang;
        saveJson(STORAGE_KEYS.PREFS, state.prefs);
      }
      render();
      return;
    }
    if (el.dataset.setQuality) {
      state.prefs.quality = el.dataset.setQuality;
      saveJson(STORAGE_KEYS.PREFS, state.prefs);
      preloadedChapterPages.clear();
      toast(`Quality: ${qualityShortLabel()}`);
      render();
      return;
    }
    if (el.dataset.jumpGenre && state.detail) {
      const gName = el.dataset.jumpGenre;
      state.detail = null;
      state.detailStack = [];
      state.route = '#/search';
      syncNavState();
      runSearch(gName);
      return;
    }
    if (el.id === 'mh-toggle-fav' && state.detail) { toggleFav(state.detail.item); return; }
    if (el.id === 'mh-sort-chapters' && state.detail) { state.detail.sortDesc = !state.detail.sortDesc; state.detail.chChunk = 0; render(); return; }
    if (el.id === 'mh-dl-next5') { downloadNextUnreadChapters(5); return; }
    if ((el.id === 'mh-find-alt' || (el.id === 'mh-primary-read' && state.detail && !state.detail.chapters.length)) && state.detail) {
      const title = state.detail.item.title;
      state.detail = null;
      state.detailStack = [];
      state.route = '#/search';
      state.searchSource = 'all';
      syncNavState();
      runSearch(title);
      return;
    }
    if (el.id === 'mh-primary-read' && state.detail?.chapters?.length) {
      const lang = state.detail.chLang;
      const pool = (!lang || lang === 'ALL') ? state.detail.chapters : state.detail.chapters.filter(c => c.lang === lang);
      const activeList = pool.length ? pool : state.detail.chapters;
      const hist = state.history.find(h => h.seriesId === state.detail.item.id);
      const asc = [...activeList].sort((a, b) => (a.num || 0) - (b.num || 0));
      const ch = (hist && activeList.find(c => c.id === hist.chapterId)) || asc[0];
      openChapterReader(ch, state.detail.item, activeList, hist && ch.id === hist.chapterId ? hist.pageIdx : 0);
      return;
    }
    if (el.dataset.readCh && state.detail) {
      const ch = state.detail.chapters.find(c => c.id === el.dataset.readCh);
      const lang = state.detail.chLang;
      const pool = (!lang || lang === 'ALL') ? state.detail.chapters : state.detail.chapters.filter(c => c.lang === lang);
      const activeList = pool.length ? pool : state.detail.chapters;
      if (ch) openChapterReader(ch, state.detail.item, activeList, 0);
      return;
    }
    if (el.dataset.dlCh) {
      const ch = state.detail?.chapters?.find(c => c.id === el.dataset.dlCh) || (state.reader?.chapter?.id === el.dataset.dlCh ? state.reader.chapter : null);
      const ser = state.detail?.item || state.reader?.series;
      if (ch && ser) downloadChapterOffline(ch, ser);
      return;
    }
    if (el.dataset.nativeDl != null && state.detail) {
      const dl = state.detail.downloads[Number(el.dataset.nativeDl)];
      if (dl && window.DownByIt && window.DownByIt.download) {
        window.DownByIt.download(dl.url, dl.label, state.detail.item.cover || '', {});
      }
      return;
    }

    // Reader controls
    if (el.id === 'mh-reader-close') { closeReader(); return; }
    if (el.id === 'mh-ch-prev') { jumpChapterOffset(-1); return; }
    if (el.id === 'mh-ch-next') { jumpChapterOffset(1); return; }
    if (el.dataset.rmode && state.reader) {
      state.prefs.readerMode = el.dataset.rmode;
      saveJson(STORAGE_KEYS.PREFS, state.prefs);
      render();
      return;
    }
    if (el.id === 'mh-cycle-fit' && state.reader) {
      state.prefs.fitMode = state.prefs.fitMode === 'width' ? 'screen' : 'width';
      saveJson(STORAGE_KEYS.PREFS, state.prefs);
      render();
      return;
    }
    if (el.id === 'mh-cycle-bg' && state.reader) {
      const seq = ['black', 'dark', 'paper'];
      state.prefs.readerBg = seq[(seq.indexOf(state.prefs.readerBg) + 1) % seq.length];
      saveJson(STORAGE_KEYS.PREFS, state.prefs);
      render();
      return;
    }
    if (el.id === 'mh-toggle-quality' && state.reader) {
      const seq = ['auto', 'fast', 'good', 'best'];
      state.prefs.quality = seq[(seq.indexOf(state.prefs.quality) + 1) % seq.length];
      saveJson(STORAGE_KEYS.PREFS, state.prefs);
      preloadedChapterPages.clear();
      toast(`Quality: ${qualityShortLabel()}`);
      openChapterReader(state.reader.chapter, state.reader.series, state.reader.chaptersList, state.reader.pageIdx);
      return;
    }
    if (el.id === 'mh-save-page' && state.reader) {
      const pg = state.reader.pageUrls[state.reader.pageIdx];
      if (pg && window.DownByIt && window.DownByIt.quickDownload) {
        const cleanTitle = `${state.reader.series.title} - ${state.reader.chapter.label} - Page ${state.reader.pageIdx + 1}`;
        window.DownByIt.quickDownload(pg.url, cleanTitle, state.reader.series.cover || '', pg.referer ? { Referer: pg.referer } : {});
        toast('Saving full-res page…');
      }
      return;
    }
    if (el.id === 'mh-eb-smaller' && state.reader) {
      state.prefs.ebookFontPx = Math.max(13, state.prefs.ebookFontPx - 2);
      saveJson(STORAGE_KEYS.PREFS, state.prefs);
      render();
      return;
    }
    if (el.id === 'mh-eb-larger' && state.reader) {
      state.prefs.ebookFontPx = Math.min(28, state.prefs.ebookFontPx + 2);
      saveJson(STORAGE_KEYS.PREFS, state.prefs);
      render();
      return;
    }
    if (el.id === 'mh-eb-font' && state.reader) {
      state.prefs.ebookSerif = !state.prefs.ebookSerif;
      saveJson(STORAGE_KEYS.PREFS, state.prefs);
      render();
    }
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'mh-lang-select' && state.detail) {
      state.detail.chLang = t.value;
      state.detail.chChunk = 0;
      if (t.value !== 'ALL') {
        state.prefs.preferredLang = t.value;
        saveJson(STORAGE_KEYS.PREFS, state.prefs);
      }
      render();
    } else if (t.id === 'mh-quality-select') {
      state.prefs.quality = t.value;
      saveJson(STORAGE_KEYS.PREFS, state.prefs);
      preloadedChapterPages.clear();
      toast(`Quality: ${qualityShortLabel()}`);
      render();
    }
  });

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'mh-search-input') {
      state.searchQuery = t.value;
    } else if (t.id === 'mh-ch-filter' && state.detail) {
      state.detail.chFilter = t.value;
      renderDetailChapterListOnly();
    } else if (t.id === 'mh-page-scrubber' && state.reader) {
      const idx = Number(t.value || 0);
      state.reader.pageIdx = idx;
      scheduleRollingPrefetch(state.reader.pageUrls, idx);
      maybePreloadNextChapter();
      if (effectiveReaderMode(state.reader.series) === 'vertical') {
        const pgEl = document.getElementById(`mh-page-${idx}`);
        if (pgEl) pgEl.scrollIntoView({ behavior: 'auto', block: 'start' });
      } else {
        render();
      }
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target && e.target.id === 'mh-search-input') {
      runSearch(e.target.value);
    }
  });

  let booted = false;
  async function boot() {
    applyHostTheme();
    if (booted) {
      syncNavState();
      return;
    }
    booted = true;
    const h = window.location.hash;
    if (h && h.startsWith('#/')) state.route = h;
    syncNavState();
    await refreshOfflineIndex();
    loadDiscover();
  }

  window.addEventListener('downbyit-ready', boot);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
