(() => {
  'use strict';

  /* ==========================================================================
   * Manga & Comics Multi-Source Engine v2.0.0 (sources.js)
   * - MangaDex API v5 (fast .256.jpg covers, non-browser UA, lossless `data`)
   * - AniList GraphQL (Trending, Top Rated & Personalized Recommendations)
   * - WeebCentral (Official Manga, Manhwa & OEL lossless PNG chapters + 18+)
   * - Internet Archive (58,000+ Comics auto-grouped into Series & Volumes + 18+ Erotica)
   * - Gutendex, OpenLibrary & Archive Books (70,000+ EPUB/PDF + 2,500+ Adult Erotica)
   * ========================================================================== */

  const BROWSER_UA = 'Mozilla/5.0 (Linux; Android 15; Pixel 9 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Mobile Safari/537.36';
  const MDX_UA = 'DownByIt-MangaHub/2.0';

  function cdnPoster(rawUrl, width = 280) {
    if (!rawUrl || typeof rawUrl !== 'string') return '';
    if (
      rawUrl.startsWith('data:') ||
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

  const MANGADEX_GENRES = [
    { id: 'all', name: 'All Genres' },
    { id: '391b0423-d847-456f-aff0-8b0cfc03066b', name: 'Action', wc: 'Action', al: 'Action' },
    { id: 'cdc58593-87dd-415e-bbc0-2ec27bf404cc', name: 'Fantasy', wc: 'Fantasy', al: 'Fantasy' },
    { id: 'ace04997-f6bd-436e-b261-779182193d3d', name: 'Isekai', wc: 'Isekai', al: 'Fantasy' },
    { id: '423e2eae-a7a2-4a8b-ac03-a8351462d71d', name: 'Romance', wc: 'Romance', al: 'Romance' },
    { id: 'b9af3a63-f058-46de-a9a0-e0c13906197a', name: 'Drama', wc: 'Drama', al: 'Drama' },
    { id: 'cdad7e68-1419-41dd-bdce-27753074a640', name: 'Horror', wc: 'Horror', al: 'Horror' },
    { id: '3b60b75c-a2d7-4860-ab56-05f391bb889c', name: 'Psychological', wc: 'Psychological', al: 'Psychological' },
    { id: '256c8bd9-4904-4360-bf4f-508a76d67183', name: 'Sci-Fi', wc: 'Sci-fi', al: 'Sci-Fi' },
    { id: '4d32cc48-9f00-4cca-9b5a-a839f0764984', name: 'Comedy', wc: 'Comedy', al: 'Comedy' },
    { id: 'ee968100-4191-4968-93d3-f82d72be7e46', name: 'Mystery', wc: 'Mystery', al: 'Mystery' },
    { id: 'e5301a23-ebd9-49dd-a0cb-2add944c7fe9', name: 'Slice of Life', wc: 'Slice of Life', al: 'Slice of Life' },
    { id: '0bc90acb-ccc1-44ca-a34a-b9f3a73259d0', name: 'Reincarnation', wc: 'Reincarnation', al: 'Fantasy' },
    { id: 'd14322ac-4d6f-4e9b-afd9-629d5f4d8a41', name: 'Villainess', wc: 'Villainess', al: 'Fantasy' },
    { id: 'dd1f77c5-dea9-4e2b-97ae-224af09caf99', name: 'Supernatural', wc: 'Supernatural', al: 'Supernatural' },
    { id: 'fad12b5e-68ba-460e-b933-9ae8318f5b65', name: 'School Life', wc: 'School Life', al: 'Romance' },
    { id: 'f5ba408b-0e7a-484d-8d49-4e9125ac96de', name: 'Full Color', wc: 'Full Color', al: '' }
  ];

  const COMIC_GENRES = [
    { id: 'all', name: 'All Series' },
    { id: 'batman', name: 'Batman & DC', iaQuery: '(title:batman OR title:superman OR title:"justice league" OR title:wonder+woman)' },
    { id: 'spiderman', name: 'Marvel & X-Men', iaQuery: '(title:"spider-man" OR title:"x-men" OR title:avengers OR title:daredevil)' },
    { id: 'indie', name: 'Invincible & Indie', iaQuery: '(title:invincible OR title:spawn OR title:hellboy OR title:walking+dead OR title:saga)' },
    { id: 'superheroes', name: 'Superheroes', ia: 'superheroes' },
    { id: 'science fiction', name: 'Sci-Fi', ia: 'science fiction' },
    { id: 'horror', name: 'Horror', ia: 'horror' },
    { id: 'crime', name: 'Crime & Noir', ia: 'crime' },
    { id: 'fantasy', name: 'Fantasy', ia: 'fantasy' }
  ];

  const EBOOK_GENRES = [
    { id: 'all', name: 'Popular' },
    { id: 'science fiction', name: 'Sci-Fi' },
    { id: 'fantasy', name: 'Fantasy' },
    { id: 'mystery', name: 'Mystery' },
    { id: 'romance', name: 'Romance' },
    { id: 'adventure', name: 'Adventure' },
    { id: 'horror', name: 'Horror' },
    { id: 'philosophy', name: 'Philosophy' },
    { id: 'history', name: 'History' }
  ];

  const LANG_MAP = {
    eng: 'EN', en: 'EN', english: 'EN',
    jpn: 'JA', ja: 'JA', japanese: 'JA',
    kor: 'KO', ko: 'KO', korean: 'KO',
    spa: 'ES', es: 'ES', spanish: 'ES',
    fre: 'FR', fra: 'FR', fr: 'FR', french: 'FR',
    ger: 'DE', deu: 'DE', de: 'DE', german: 'DE',
    ita: 'IT', it: 'IT', italian: 'IT',
    por: 'PT', pt: 'PT', portuguese: 'PT',
    rus: 'RU', ru: 'RU', russian: 'RU',
    chi: 'ZH', zho: 'ZH', zh: 'ZH', chinese: 'ZH',
    ara: 'AR', ar: 'AR', arabic: 'AR',
    ind: 'ID', id: 'ID', indonesian: 'ID'
  };

  function normLangCode(raw) {
    if (!raw) return 'EN';
    const s = String(raw).trim().toLowerCase();
    return LANG_MAP[s] || s.slice(0, 5).toUpperCase() || 'EN';
  }

  function withTimeout(promise, ms = 7000) {
    let timer;
    return Promise.race([
      promise,
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), ms); })
    ]).finally(() => clearTimeout(timer));
  }

  async function netFetch(url, opts = {}, timeoutMs = 7000) {
    try {
      const p = (window.DownByIt && window.DownByIt.fetch)
        ? window.DownByIt.fetch(url, opts)
        : fetch(url, { method: opts.method || 'GET', headers: opts.headers || {}, body: opts.body })
          .then(async r => ({ ok: r.ok, status: r.status, text: await r.text(), finalUrl: r.url || url }));
      return await withTimeout(p, timeoutMs);
    } catch (_) {
      return { ok: false, status: 0, text: '' };
    }
  }

  async function netJson(url, opts = {}, timeoutMs = 7000) {
    const res = await netFetch(url, opts, timeoutMs);
    if (!res || !res.text) return null;
    try { return JSON.parse(res.text); } catch (_) { return null; }
  }

  function stripHtml(html) {
    return String(html || '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim();
  }

  function pickLocText(obj) {
    if (!obj || typeof obj !== 'object') return '';
    if (obj.en) return obj.en;
    if (obj['ja-ro']) return obj['ja-ro'];
    if (obj['ko-ro']) return obj['ko-ro'];
    const vals = Object.values(obj).filter(Boolean);
    return vals[0] || '';
  }

  function contentRatingsFor(adultMode) {
    if (adultMode === 'all' || adultMode === 'adult') return ['safe', 'suggestive', 'erotica', 'pornographic'];
    return ['safe', 'suggestive'];
  }

  function resolveGenreSpec(genreId) {
    const g = MANGADEX_GENRES.find(x => x.id === genreId);
    if (!g) return { mdxTag: genreId !== 'all' ? genreId : 'all', wc: '', al: null };
    return {
      mdxTag: g.tagId || g.id,
      wc: g.wc || '',
      al: g.al || null
    };
  }

  /* ===================== MANGADEX v5 CONNECTOR ============================= */

  function normalizeMangaDexEntry(m) {
    const a = m.attributes || {};
    const coverRel = (m.relationships || []).find(r => r.type === 'cover_art');
    const coverFile = coverRel?.attributes?.fileName || '';
    const coverThumbRaw = coverFile ? `https://uploads.mangadex.org/covers/${m.id}/${coverFile}.256.jpg` : '';
    const coverLargeRaw = coverFile ? `https://uploads.mangadex.org/covers/${m.id}/${coverFile}.512.jpg` : '';
    const coverThumb = cdnPoster(coverThumbRaw, 260);
    const coverLarge = cdnPoster(coverLargeRaw || coverThumbRaw, 520);
    const authorRel = (m.relationships || []).find(r => r.type === 'author' || r.type === 'artist');
    const authorName = authorRel?.attributes?.name || '';
    const genres = (a.tags || [])
      .filter(t => t.attributes?.group === 'genre' || t.attributes?.group === 'theme' || t.attributes?.group === 'format')
      .map(t => t.attributes?.name?.en)
      .filter(Boolean);
    const lang = a.originalLanguage || 'ja';
    const isLongStrip = genres.some(g => g === 'Long Strip' || g === 'Web Comic');
    const kind = lang === 'ko' ? 'Manhwa' : ((lang === 'zh' || lang === 'zh-hk') ? 'Manhua' : 'Manga');
    const rating = a.contentRating || 'safe';

    const titleCandidates = [];
    const pushCand = (v) => {
      const s = String(v || '').trim();
      if (s && !titleCandidates.some(x => x.toLowerCase() === s.toLowerCase())) titleCandidates.push(s);
    };
    if (a.title) {
      pushCand(a.title.en);
      pushCand(a.title['ja-ro']);
      pushCand(a.title['ko-ro']);
      Object.values(a.title).forEach(pushCand);
    }
    if (Array.isArray(a.altTitles)) {
      for (const alt of a.altTitles) {
        if (!alt || typeof alt !== 'object') continue;
        pushCand(alt.en);
        pushCand(alt['ja-ro']);
        pushCand(alt['ko-ro']);
      }
    }

    return {
      id: `mdx:${m.id}`,
      rawId: m.id,
      source: 'MangaDex',
      kind,
      mode: kind === 'Manhwa' ? 'manhwa' : 'manga',
      title: pickLocText(a.title) || titleCandidates[0] || 'Untitled',
      altTitles: titleCandidates.slice(0, 6),
      author: authorName || kind,
      coverThumb,
      cover: coverLarge || coverThumb,
      status: a.status ? a.status.charAt(0).toUpperCase() + a.status.slice(1) : '',
      year: a.year || '',
      rating,
      isAdult: rating === 'erotica' || rating === 'pornographic',
      isWebtoon: kind === 'Manhwa' || kind === 'Manhua' || isLongStrip,
      languages: Array.isArray(a.availableTranslatedLanguages) ? a.availableTranslatedLanguages.map(normLangCode) : ['EN'],
      synopsis: stripHtml(pickLocText(a.description)),
      genres: genres.slice(0, 10),
      alId: a.links?.al || null
    };
  }

  async function queryMangaDex({ langs = [], order = 'followedCount', genreId = 'all', adultMode = 'safe', query = '', limit = 14 }) {
    const spec = resolveGenreSpec(genreId);
    const params = new URLSearchParams();
    params.set('limit', String(limit));
    params.append('includes[]', 'cover_art');
    params.append('includes[]', 'author');
    params.set('hasAvailableChapters', 'true');
    if (query.trim()) params.set('title', query.trim());
    else params.set(`order[${order}]`, 'desc');

    langs.forEach(l => params.append('originalLanguage[]', l));
    contentRatingsFor(adultMode).forEach(r => params.append('contentRating[]', r));
    if (spec.mdxTag && spec.mdxTag !== 'all') {
      params.append('includedTags[]', spec.mdxTag);
    }
    const data = await netJson(`https://api.mangadex.org/manga?${params.toString()}`, {
      headers: { Accept: 'application/json', 'User-Agent': MDX_UA }
    }, 4800);
    if (!data || !Array.isArray(data.data)) return [];
    const list = data.data.map(normalizeMangaDexEntry);
    return adultMode === 'safe' ? list.filter(x => !x.isAdult) : list;
  }

  function mapMangaDexFeedRows(rows) {
    return (rows || [])
      .filter(ch => !ch.attributes?.externalUrl)
      .map(ch => {
        const a = ch.attributes || {};
        const group = (ch.relationships || []).find(r => r.type === 'scanlation_group')?.attributes?.name || 'Community';
        const chNum = a.chapter ? `Ch. ${a.chapter}` : (a.volume ? `Vol. ${a.volume}` : 'Oneshot');
        const label = a.title ? `${chNum} — ${a.title}` : chNum;
        return {
          id: `mdxch:${ch.id}`,
          rawId: ch.id,
          source: 'MangaDex',
          num: parseFloat(a.chapter) || 0,
          rawCh: a.chapter || '',
          label,
          lang: normLangCode(a.translatedLanguage || 'en'),
          group,
          pagesCount: a.pages || 0,
          date: (a.publishAt || a.createdAt || '').slice(0, 10)
        };
      });
  }

  function dedupeAndSortChapters(list) {
    const byKey = new Map();
    for (const ch of list) {
      if (!ch || !ch.id) continue;
      // Deduplicate multiple scanlations of the exact same chapter number within one language,
      // keeping official/WeebCentral or highest page-count named scanlation
      const numKey = ch.num > 0 ? String(ch.num) : ch.label.toLowerCase();
      const key = `${ch.lang || 'EN'}::${numKey}`;
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, ch);
      } else {
        const srcRank = s => (s === 'WeebCentral' ? 300 : (s === 'MangaPill' ? 200 : 100));
        const scoreNew = srcRank(ch.source) + (ch.group !== 'Community' ? 20 : 0) + (ch.pagesCount || 0);
        const scoreOld = srcRank(existing.source) + (existing.group !== 'Community' ? 20 : 0) + (existing.pagesCount || 0);
        if (scoreNew > scoreOld) byKey.set(key, ch);
      }
    }
    return Array.from(byKey.values()).sort((a, b) => (b.num || 0) - (a.num || 0));
  }

  function normCmp(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function buildCandidateTitleQueries(primary, alts = []) {
    const rawList = [];
    const pushQ = (q) => {
      const s = String(q || '').trim();
      if (s.length >= 2 && !rawList.some(x => x.toLowerCase() === s.toLowerCase())) rawList.push(s);
    };
    const cleanPrimary = String(primary || '').replace(/[,.:!?"'()]+/g, ' ').replace(/\s+/g, ' ').trim();
    const isCleanLatin = s => /^[A-Za-z0-9\s:,'\-!&+.]+$/.test(s || '');
    pushQ(cleanPrimary || primary);
    const enAlt = (alts || []).find(a => isCleanLatin(a) && normCmp(a) !== normCmp(primary));
    if (enAlt) pushQ(enAlt.replace(/[,.:!?"'()]+/g, ' ').replace(/\s+/g, ' ').trim());
    if (cleanPrimary) {
      const words = cleanPrimary.split(' ').filter(Boolean);
      if (words.length >= 3) pushQ(words.slice(0, 3).join(' '));
      if (cleanPrimary.includes(':')) pushQ(cleanPrimary.split(':')[0].trim());
      const sigWord = words.find(w => w.length >= 5 && !/^(anime|manga|level|world)$/i.test(w));
      if (sigWord) pushQ(sigWord.replace(/-san$|-kun$|-chan$|-sama$/i, ''));
    }
    (alts || []).slice(0, 3).forEach(a => pushQ(String(a || '').replace(/[,.:!?"'()]+/g, ' ').replace(/\s+/g, ' ').trim()));
    return rawList.slice(0, 5);
  }

  function rankSeriesMatches(hits, candidates) {
    if (!hits || !hits.length) return [];
    const normCands = candidates.map(normCmp).filter(Boolean);
    const scored = hits.map(h => {
      const ht = normCmp(h.title);
      const slugNorm = normCmp(h.slug || h.rawId || '');
      let s = 0;
      for (const nc of normCands) {
        if (!nc) continue;
        if (ht === nc || slugNorm === nc) s = Math.max(s, 1000);
        else if (ht.startsWith(nc) || nc.startsWith(ht)) s = Math.max(s, 450);
        else if (ht.includes(nc.slice(0, 10)) || nc.includes(ht.slice(0, 10))) s = Math.max(s, 220);
      }
      if (/novel|anthology|doujin|fanbook|ragnarok/i.test(h.title || h.rawId || '') && !candidates.some(c => /novel|ragnarok/i.test(c))) {
        s -= 500;
      }
      return { hit: h, score: s };
    });
    return scored.sort((a, b) => b.score - a.score).map(x => x.hit);
  }

  function pickBestSeriesMatch(hits, candidates) {
    return rankSeriesMatches(hits, candidates)[0] || null;
  }

  async function resolveWeebCentralByCandidates(candidates) {
    let bestCh = [];
    for (const q of candidates.slice(0, 4)) {
      const hits = await queryWeebCentral({ query: q, adultMode: 'all', limit: 6 }).catch(() => []);
      if (hits && hits.length) {
        const ranked = rankSeriesMatches(hits, candidates).slice(0, 2);
        const dets = await Promise.all(ranked.map(h => fetchWeebCentralDetail(`${h.rawId}|${h.slug}`).catch(() => null)));
        for (const det of dets) {
          if (det?.chapters?.length > bestCh.length) bestCh = det.chapters;
        }
        if (bestCh.length >= 10) return bestCh;
      }
    }
    return bestCh;
  }

  async function resolveMangaPillByCandidates(candidates) {
    let bestCh = [];
    for (const q of candidates.slice(0, 4)) {
      const hits = await queryMangaPill(q).catch(() => []);
      if (hits && hits.length) {
        const ranked = rankSeriesMatches(hits, candidates).slice(0, 2);
        const dets = await Promise.all(ranked.map(h => fetchMangaPillDetail(h.rawId).catch(() => null)));
        for (const det of dets) {
          if (det?.chapters?.length > bestCh.length) bestCh = det.chapters;
        }
        if (bestCh.length >= 10) return bestCh;
      }
    }
    return bestCh;
  }

  async function fetchMangaDexDetail(rawId, hintTitle = '', hintAlts = []) {
    // Launch MangaDex metadata + EN feed + All-language feed + initial WeebCentral search IN PARALLEL
    const initialCands = hintTitle ? buildCandidateTitleQueries(hintTitle, hintAlts) : [];
    const wcEarlyPromise = initialCands.length
      ? Promise.all(initialCands.slice(0, 2).map(q => queryWeebCentral({ query: q, adultMode: 'all', limit: 5 }).catch(() => [])))
      : Promise.resolve([]);

    const [metaJson, enFeed, allFeed, wcEarlyBuckets] = await Promise.all([
      netJson(`https://api.mangadex.org/manga/${rawId}?includes[]=cover_art&includes[]=author&includes[]=artist`, {
        headers: { Accept: 'application/json', 'User-Agent': MDX_UA }
      }, 6000),
      netJson(
        `https://api.mangadex.org/manga/${rawId}/feed?limit=500&translatedLanguage[]=en&order[chapter]=desc&includes[]=scanlation_group`,
        { headers: { Accept: 'application/json', 'User-Agent': MDX_UA } },
        6500
      ),
      netJson(
        `https://api.mangadex.org/manga/${rawId}/feed?limit=500&order[chapter]=desc&includes[]=scanlation_group`,
        { headers: { Accept: 'application/json', 'User-Agent': MDX_UA } },
        6500
      ),
      wcEarlyPromise
    ]);

    if (!metaJson || !metaJson.data) return null;
    const item = normalizeMangaDexEntry(metaJson.data);

    let mdxChapters = [
      ...mapMangaDexFeedRows(enFeed?.data),
      ...mapMangaDexFeedRows(allFeed?.data)
    ];

    // If series has > 500 English chapters on MangaDex, pull the next page
    if ((enFeed?.total || 0) > 500) {
      const enPage2 = await netJson(
        `https://api.mangadex.org/manga/${rawId}/feed?limit=500&offset=500&translatedLanguage[]=en&order[chapter]=desc&includes[]=scanlation_group`,
        { headers: { Accept: 'application/json', 'User-Agent': MDX_UA } },
        6500
      );
      if (enPage2?.data) mdxChapters = mdxChapters.concat(mapMangaDexFeedRows(enPage2.data));
    }

    const mdxEnDeduped = dedupeAndSortChapters(mdxChapters.filter(c => c.lang === 'EN'));
    const mdxEnCount = mdxEnDeduped.length;
    const allCands = buildCandidateTitleQueries(item.title, [...(item.altTitles || []), ...hintAlts]);

    let wcChapters = [];
    let mpChapters = [];

    // Check early WeebCentral hits first; if no hit, search remaining altTitles & short forms
    const earlyFlatHits = (wcEarlyBuckets || []).flat();
    if (earlyFlatHits.length) {
      const bestWc = pickBestSeriesMatch(earlyFlatHits, allCands);
      if (bestWc) {
        const wcDet = await fetchWeebCentralDetail(`${bestWc.rawId}|${bestWc.slug}`).catch(() => null);
        if (wcDet?.chapters?.length) wcChapters = wcDet.chapters;
      }
    }

    // If WeebCentral didn't resolve a full run yet, check remaining altTitles & short forms
    if (wcChapters.length < 10) {
      const moreWc = await resolveWeebCentralByCandidates(allCands);
      if (moreWc.length > wcChapters.length) wcChapters = moreWc;
    }

    // If BOTH MangaDex EN & WeebCentral are missing or sparse (< 15 chapters), pull MangaPill EN archive!
    const currentEnBest = Math.max(mdxEnCount, wcChapters.length);
    if (currentEnBest < 15) {
      mpChapters = await resolveMangaPillByCandidates(allCands);
    }

    if (wcChapters.length) {
      item.source = mdxEnCount === 0 ? `${item.source} · WeebCentral` : `${item.source} + WeebCentral`;
    } else if (mpChapters.length) {
      item.source = `${item.source} · MangaPill`;
    }

    const merged = dedupeAndSortChapters([...wcChapters, ...mpChapters, ...mdxChapters]);
    const langSet = Array.from(new Set(merged.map(c => c.lang).filter(Boolean)));
    langSet.sort((a, b) => (a === 'EN' ? -1 : (b === 'EN' ? 1 : a.localeCompare(b))));
    if (langSet.length) item.languages = langSet;

    return { item, chapters: merged, downloads: [] };
  }

  async function fetchMangaDexPages(rawChapterId, quality = 'best') {
    const atHome = await netJson(`https://api.mangadex.org/at-home/server/${rawChapterId}`, {
      headers: { Accept: 'application/json', 'User-Agent': MDX_UA }
    }, 6500);
    if (!atHome || !atHome.baseUrl || !atHome.chapter) return [];
    const base = atHome.baseUrl.replace(/\/+$/, '');
    const hash = atHome.chapter.hash;
    const isBest = quality === 'best' || quality === 'original';
    const useSaver = !isBest && Array.isArray(atHome.chapter.dataSaver) && atHome.chapter.dataSaver.length;
    const list = useSaver ? atHome.chapter.dataSaver : (atHome.chapter.data || []);
    const segment = useSaver ? 'data-saver' : 'data';
    return list.map(file => {
      const rawUrl = `${base}/${segment}/${hash}/${file}`;
      const finalUrl = quality === 'fast' || quality === 'saver'
        ? `https://i${Math.abs(file.charCodeAt(0) || 0) % 4}.wp.com/${rawUrl.replace(/^https?:\/\//i, '')}?w=760&q=74`
        : (base.includes('uploads.mangadex.org') ? cdnPoster(rawUrl, isBest ? 1600 : 1180) : rawUrl);
      return { url: finalUrl, rawUrl, referer: 'https://mangadex.org/' };
    });
  }

  /* ===================== ANILIST GRAPHQL CURATED CATALOG =================== */

  async function queryAniList({ sort = 'TRENDING_DESC', country = null, genre = null, adultMode = 'safe', perPage = 14 }) {
    const query = `
      query ($perPage: Int, $sort: [MediaSort], $country: CountryCode, $genre: String, $isAdult: Boolean) {
        Page(perPage: $perPage) {
          media(type: MANGA, sort: $sort, countryOfOrigin: $country, genre: $genre, isAdult: $isAdult) {
            id
            countryOfOrigin
            averageScore
            status
            startDate { year }
            genres
            isAdult
            description(asHtml: false)
            coverImage { extraLarge large medium }
            title { english romaji }
          }
        }
      }
    `;
    const variables = {
      perPage,
      sort: [sort],
      country: country || undefined,
      genre: (genre && genre !== 'All Genres') ? genre : undefined,
      isAdult: adultMode === 'adult' ? true : (adultMode === 'safe' ? false : undefined)
    };
    const res = await netJson('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': MDX_UA },
      body: JSON.stringify({ query, variables })
    }, 5500);
    const list = res?.data?.Page?.media || [];
    return list.map(r => {
      const title = r.title?.english || r.title?.romaji || 'Untitled';
      const isKr = r.countryOfOrigin === 'KR';
      const isCn = r.countryOfOrigin === 'CN' || r.countryOfOrigin === 'TW';
      const kind = isKr ? 'Manhwa' : (isCn ? 'Manhua' : 'Manga');
      return {
        id: `search:${title}`,
        rawId: title,
        source: 'AniList',
        kind,
        mode: isKr ? 'manhwa' : 'manga',
        title,
        author: r.averageScore ? `Score ${r.averageScore}%` : kind,
        score: r.averageScore ? `${r.averageScore}%` : '',
        coverThumb: r.coverImage?.medium || r.coverImage?.large || '',
        cover: r.coverImage?.extraLarge || r.coverImage?.large || '',
        status: r.status || '',
        year: r.startDate?.year || '',
        rating: r.isAdult ? 'pornographic' : 'safe',
        isAdult: Boolean(r.isAdult),
        isWebtoon: isKr || isCn,
        synopsis: stripHtml(r.description || ''),
        genres: (r.genres || []).slice(0, 6),
        alId: r.id
      };
    });
  }

  /* ===================== WEEBCENTRAL CONNECTOR =============================== */

  function parseWeebCentralCards(html, modeHint = 'manga') {
    if (!html) return [];
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const seen = new Set();
    const out = [];
    doc.querySelectorAll('a[href*="/series/"]').forEach(a => {
      const href = a.getAttribute('href') || '';
      const m = href.match(/\/series\/([A-Z0-9]+)\/([^/?#]+)/i);
      if (!m) return;
      const ulid = m[1];
      const slug = m[2];
      const id = `wc:${ulid}|${slug}`;
      if (seen.has(id)) return;
      seen.add(id);

      const smallThumb = cdnPoster(`https://temp.compsci88.com/cover/small/${ulid}.webp`, 260);
      const normalCover = cdnPoster(`https://temp.compsci88.com/cover/normal/${ulid}.webp`, 480);
      const tooltipEl = a.querySelector('[data-tip]');
      const kind = tooltipEl?.getAttribute('data-tip') || (modeHint === 'manhwa' ? 'Manhwa' : (modeHint === 'comics' ? 'Comic' : 'Manga'));
      const titleText =
        a.querySelector('.text-ellipsis, .truncate')?.textContent?.trim() ||
        a.querySelector('img')?.getAttribute('alt')?.replace(/\s*cover$/i, '')?.trim() ||
        slug.replace(/-/g, ' ');

      out.push({
        id,
        rawId: ulid,
        slug,
        source: 'WeebCentral',
        kind,
        mode: kind.toLowerCase().includes('manhwa') ? 'manhwa' : (kind.toLowerCase().includes('oel') || kind.toLowerCase().includes('comic') ? 'comics' : 'manga'),
        title: titleText,
        author: 'Official / Mirror',
        coverThumb: smallThumb,
        cover: normalCover,
        status: '',
        year: '',
        rating: 'safe',
        isAdult: false,
        isWebtoon: kind.toLowerCase().includes('manhwa') || kind.toLowerCase().includes('manhua'),
        synopsis: '',
        genres: [kind]
      });
    });
    return out;
  }

  async function queryWeebCentral({ type = '', query = '', sort = 'Popularity', genreTag = '', adultMode = 'safe', limit = 14 }) {
    const params = new URLSearchParams();
    if (query.trim()) params.set('text', query.trim());
    params.set('sort', sort);
    params.set('order', 'Descending');
    params.set('display_mode', 'Full Display');
    params.set('limit', String(limit));
    params.set('offset', '0');
    if (type) params.set('included_type', type);
    if (genreTag && genreTag !== 'All Genres') params.append('included_tag', genreTag);
    if (adultMode === 'adult') params.set('adult', 'True');
    else if (adultMode === 'all') params.set('adult', 'Any');
    else params.set('adult', 'False');

    const res = await netFetch(`https://weebcentral.com/search/data?${params.toString()}`, {
      headers: { 'User-Agent': BROWSER_UA, Referer: 'https://weebcentral.com/search' }
    }, 8500);
    if (!res || !res.ok || !res.text) return [];
    const modeHint = type === 'Manhwa' ? 'manhwa' : (type === 'OEL' ? 'comics' : 'manga');
    return parseWeebCentralCards(res.text, modeHint).slice(0, limit);
  }

  async function fetchWeebCentralDetail(rawIdWithSlug) {
    const [ulid, slug = 'Series'] = rawIdWithSlug.split('|');
    const [pageRes, chRes] = await Promise.all([
      netFetch(`https://weebcentral.com/series/${ulid}/${slug}`, { headers: { 'User-Agent': BROWSER_UA } }, 8500),
      netFetch(`https://weebcentral.com/series/${ulid}/full-chapter-list`, { headers: { 'User-Agent': BROWSER_UA, Referer: `https://weebcentral.com/series/${ulid}/${slug}` } }, 8500)
    ]);

    let title = slug.replace(/-/g, ' ');
    let synopsis = '';
    let author = 'WeebCentral';
    let status = '';
    let year = '';
    let kind = 'Manga';
    const genres = [];
    let cover = `https://temp.compsci88.com/cover/normal/${ulid}.webp`;

    if (pageRes?.text) {
      const doc = new DOMParser().parseFromString(pageRes.text, 'text/html');
      title = doc.querySelector('h1')?.textContent?.trim() || title;
      const metaDesc = doc.querySelector('meta[property="og:description"], meta[name="description"]')?.getAttribute('content');
      const pDesc = Array.from(doc.querySelectorAll('section p')).map(p => p.textContent.trim()).sort((a, b) => b.length - a.length)[0];
      synopsis = pDesc || metaDesc || '';
      const coverEl = doc.querySelector('img[alt*="cover" i], section img');
      if (coverEl?.getAttribute('src')?.startsWith('http')) cover = coverEl.getAttribute('src');
      doc.querySelectorAll('a[href*="author="]').forEach(el => {
        if (author === 'WeebCentral') author = el.textContent.trim();
      });
      doc.querySelectorAll('a[href*="included_tag="]').forEach(el => {
        const g = el.textContent.trim();
        if (g && !genres.includes(g)) genres.push(g);
      });
      doc.querySelectorAll('a[href*="included_type="]').forEach(el => {
        kind = el.textContent.trim() || kind;
      });
      const textBody = doc.body?.textContent || '';
      const stMatch = textBody.match(/Status:\s*(Ongoing|Complete|Hiatus|Canceled)/i);
      if (stMatch) status = stMatch[1];
      const yrMatch = textBody.match(/Released:\s*(\d{4})/i);
      if (yrMatch) year = yrMatch[1];
    }

    const chapters = [];
    if (chRes?.text) {
      const cDoc = new DOMParser().parseFromString(chRes.text, 'text/html');
      cDoc.querySelectorAll('a[href*="/chapters/"]').forEach(a => {
        const href = a.getAttribute('href') || '';
        const cm = href.match(/\/chapters\/([A-Z0-9]+)/i);
        if (!cm) return;
        const chId = cm[1];
        const spans = Array.from(a.querySelectorAll('span')).map(s => s.textContent.trim()).filter(Boolean);
        const rawLabel = spans.find(s => /chapter|episode|ch\.|vol\.|#/i.test(s)) || spans[0] || 'Chapter';
        const timeEl = a.querySelector('time');
        const date = (timeEl?.getAttribute('datetime') || timeEl?.textContent || '').slice(0, 10);
        const numMatch = rawLabel.match(/(\d+(?:\.\d+)?)/);
        chapters.push({
          id: `wcch:${chId}`,
          rawId: chId,
          source: 'WeebCentral',
          num: numMatch ? parseFloat(numMatch[1]) : chapters.length,
          label: rawLabel,
          lang: 'EN',
          group: 'Official / Mirror',
          pagesCount: 0,
          date
        });
      });
    }

    const item = {
      id: `wc:${ulid}|${slug}`,
      rawId: ulid,
      slug,
      source: 'WeebCentral',
      kind,
      mode: kind.toLowerCase().includes('manhwa') ? 'manhwa' : (kind.toLowerCase().includes('oel') ? 'comics' : 'manga'),
      title,
      author,
      coverThumb: cdnPoster(`https://temp.compsci88.com/cover/small/${ulid}.webp`, 260),
      cover: cdnPoster(cover, 480),
      status,
      year,
      rating: 'safe',
      isAdult: false,
      isWebtoon: kind.toLowerCase().includes('manhwa') || kind.toLowerCase().includes('manhua'),
      synopsis,
      genres: genres.slice(0, 10)
    };
    return { item, chapters, downloads: [] };
  }

  /* ===================== MANGAPILL FALLBACK CONNECTOR ===================== */

  async function queryMangaPill(query) {
    if (!query || !query.trim()) return [];
    const res = await netFetch(`https://mangapill.com/search?q=${encodeURIComponent(query.trim())}`, {
      headers: { 'User-Agent': BROWSER_UA }
    }, 6000);
    if (!res || !res.ok || !res.text) return [];
    const doc = new DOMParser().parseFromString(res.text, 'text/html');
    const seen = new Set();
    const out = [];
    doc.querySelectorAll('a[href^="/manga/"]').forEach(a => {
      const path = a.getAttribute('href') || '';
      if (!path || seen.has(path) || path.includes('-novel')) return;
      seen.add(path);
      const titleEl = a.querySelector('.font-black, div.leading-tight, div');
      const title = (titleEl?.textContent || a.textContent || path.split('/').pop().replace(/-/g, ' ')).trim();
      const img = a.querySelector('img');
      const cov = img?.getAttribute('data-src') || img?.getAttribute('src') || '';
      out.push({
        id: `mp:${path}`,
        rawId: path,
        slug: path,
        source: 'MangaPill',
        kind: 'Manga',
        mode: 'manga',
        title,
        coverThumb: cdnPoster(cov, 260),
        cover: cdnPoster(cov, 480)
      });
    });
    return out;
  }

  async function fetchMangaPillDetail(path) {
    const res = await netFetch(`https://mangapill.com${path}`, { headers: { 'User-Agent': BROWSER_UA } }, 6500);
    if (!res || !res.ok || !res.text) return null;
    const doc = new DOMParser().parseFromString(res.text, 'text/html');
    const title = doc.querySelector('h1')?.textContent?.trim() || path.split('/').pop().replace(/-/g, ' ');
    const chapters = [];
    const seen = new Set();
    doc.querySelectorAll('a[href^="/chapters/"]').forEach(a => {
      const href = a.getAttribute('href') || '';
      if (!href || seen.has(href)) return;
      seen.add(href);
      const label = (a.textContent || 'Chapter').replace(/\s+/g, ' ').trim();
      const numMatch = label.match(/(\d+(?:\.\d+)?)/);
      chapters.push({
        id: `mpch:${href}`,
        rawId: href,
        source: 'MangaPill',
        num: numMatch ? parseFloat(numMatch[1]) : chapters.length,
        label,
        lang: 'EN',
        group: 'MangaPill Mirror',
        pagesCount: 0,
        date: ''
      });
    });
    return { item: { id: `mp:${path}`, rawId: path, title, source: 'MangaPill' }, chapters, downloads: [] };
  }

  async function fetchMangaPillPages(href, quality = 'best') {
    const res = await netFetch(`https://mangapill.com${href}`, { headers: { 'User-Agent': BROWSER_UA, Referer: 'https://mangapill.com/' } }, 7000);
    if (!res || !res.text) return [];
    const doc = new DOMParser().parseFromString(res.text, 'text/html');
    const urls = [];
    doc.querySelectorAll('chapter-page img, img.js-page, img[data-src]').forEach(img => {
      const u = img.getAttribute('data-src') || img.getAttribute('src') || '';
      if (u && u.startsWith('http')) {
        const finalUrl = (quality === 'fast' || quality === 'saver')
          ? `https://i${urls.length % 4}.wp.com/${u.replace(/^https?:\/\//i, '')}?w=760&q=74`
          : (quality === 'good' ? `https://i${urls.length % 4}.wp.com/${u.replace(/^https?:\/\//i, '')}?w=1180&q=85` : u);
        urls.push({ url: finalUrl, rawUrl: u, referer: 'https://mangapill.com/' });
      }
    });
    return urls;
  }

  async function fetchWeebCentralPages(rawChapterId, quality = 'best') {
    const res = await netFetch(
      `https://weebcentral.com/chapters/${rawChapterId}/images?is_prev=False&current_page=1&reading_style=long_strip`,
      { headers: { 'User-Agent': BROWSER_UA, Referer: `https://weebcentral.com/chapters/${rawChapterId}` } },
      7000
    );
    if (!res || !res.text) return [];
    const doc = new DOMParser().parseFromString(res.text, 'text/html');
    const urls = [];
    doc.querySelectorAll('img').forEach(img => {
      const u = img.getAttribute('src') || img.getAttribute('data-src') || '';
      if (u && u.startsWith('http') && !u.includes('/static/images/')) {
        const finalUrl = (quality === 'fast' || quality === 'saver')
          ? `https://i${urls.length % 4}.wp.com/${u.replace(/^https?:\/\//i, '')}?w=760&q=74`
          : (quality === 'good' ? `https://i${urls.length % 4}.wp.com/${u.replace(/^https?:\/\//i, '')}?w=1180&q=85` : u);
        urls.push({ url: finalUrl, rawUrl: u, referer: 'https://weebcentral.com/' });
      }
    });
    return urls;
  }

  /* ===================== ORGANIZED ARCHIVE COMIC SERIES & VOLUMES ============ */

  function extractSeriesRootName(rawTitle) {
    let s = String(rawTitle || '')
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/\([^)]*(?:\d{4}|digital|scan|cbz|cbr|c2c|ita|eng)[^)]*\)/gi, ' ')
      .replace(/#?\s*\b(?:vol(?:ume)?\.?|v|issue|ch\.?|chapter|part|tpb|book|no\.?)\s*\d+.*$/i, '')
      .replace(/#\s*\d+.*$/i, '')
      .replace(/\s+\d{1,4}$/, '')
      .replace(/[:\-–—]+\s*$/, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    return s.length >= 3 ? s : String(rawTitle || '').trim();
  }

  function groupComicIssuesBySeries(docs) {
    const groups = new Map();
    for (const d of docs) {
      const baseTitle = extractSeriesRootName(d.title);
      const key = baseTitle.toLowerCase().replace(/[^a-z0-9]/g, '') || d.identifier;
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          title: baseTitle,
          issues: []
        });
      }
      groups.get(key).issues.push(d);
    }

    const out = [];
    for (const g of groups.values()) {
      const first = g.issues[0];
      const langs = Array.from(new Set(g.issues.flatMap(x => Array.isArray(x.language) ? x.language : (x.language ? [x.language] : ['eng'])).map(normLangCode)));
      const subj = Array.isArray(first.subject) ? first.subject.join(' ') : String(first.subject || '');
      const isMature = /erotica|adult|nsfw|porn/i.test(subj);
      if (g.issues.length === 1) {
        out.push({
          id: `ia:${first.identifier}`,
          rawId: first.identifier,
          source: 'Archive Comics',
          kind: 'Comic',
          mode: 'comics',
          title: String(first.title || first.identifier),
          author: Array.isArray(first.creator) ? first.creator[0] : (first.creator || 'Comic Archive'),
          coverThumb: cdnPoster(`https://archive.org/services/img/${first.identifier}`, 260),
          cover: cdnPoster(`https://archive.org/services/img/${first.identifier}`, 480),
          status: first.downloads ? `${Number(first.downloads).toLocaleString()} reads` : 'Issue',
          year: String(first.date || '').slice(0, 4),
          rating: isMature ? 'erotica' : 'safe',
          isAdult: isMature,
          isWebtoon: false,
          languages: langs.length ? langs : ['EN'],
          synopsis: stripHtml(Array.isArray(first.description) ? first.description[0] : (first.description || '')),
          genres: (Array.isArray(first.subject) ? first.subject : (first.subject ? [first.subject] : ['Comics'])).slice(0, 6)
        });
      } else {
        const payload = g.issues.slice(0, 30).map(x => ({
          id: x.identifier,
          title: String(x.title || x.identifier),
          date: String(x.date || '').slice(0, 10),
          lang: normLangCode(Array.isArray(x.language) ? x.language[0] : (x.language || 'eng'))
        }));
        const encoded = btoa(unescape(encodeURIComponent(JSON.stringify({ title: g.title, author: Array.isArray(first.creator) ? first.creator[0] : (first.creator || 'Series'), isAdult: isMature, issues: payload }))));
        out.push({
          id: `iaseries:${g.key}`,
          rawId: encoded,
          source: 'Comic Series',
          kind: `${g.issues.length} Vols`,
          mode: 'comics',
          title: g.title,
          author: `${g.issues.length} Issues / Volumes`,
          coverThumb: cdnPoster(`https://archive.org/services/img/${first.identifier}`, 260),
          cover: cdnPoster(`https://archive.org/services/img/${first.identifier}`, 480),
          status: `${g.issues.length} Volumes`,
          year: String(first.date || '').slice(0, 4),
          rating: isMature ? 'erotica' : 'safe',
          isAdult: isMature,
          isWebtoon: false,
          languages: langs.length ? langs : ['EN'],
          synopsis: `Organized comic collection containing ${g.issues.length} volumes/issues of ${g.title}. Tap any volume below to read HD pages or download .CBZ/.PDF.`,
          genres: (Array.isArray(first.subject) ? first.subject : (first.subject ? [first.subject] : ['Comics'])).slice(0, 6)
        });
      }
    }
    return out;
  }

  async function queryArchiveComics({ query = '', genre = 'all', sort = 'downloads desc', rows = 24, adultMode = 'safe', groupSeries = true }) {
    const spec = COMIC_GENRES.find(g => g.id === genre);
    const parts = [
      'mediatype:texts',
      'collection:(comics OR comics_inbox OR digitalcomicmuseum OR pulpmagazinearchive)',
      '(format:"Comic Book ZIP" OR format:"Comic Book RAR" OR format:"Text PDF")'
    ];
    if (query.trim()) {
      const cleanQ = query.trim().replace(/["()]/g, ' ');
      parts.push(`(title:(${cleanQ}) OR creator:(${cleanQ}) OR subject:(${cleanQ}))`);
    }
    if (spec?.iaQuery) {
      parts.push(spec.iaQuery);
    } else if (genre && genre !== 'all') {
      parts.push(`subject:(${spec?.ia || genre})`);
    }
    const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(parts.join(' AND '))}&fl[]=identifier,title,creator,date,downloads,subject,description,language&sort[]=${encodeURIComponent(sort)}&rows=${rows}&output=json`;
    const data = await netJson(url, { headers: { Accept: 'application/json', 'User-Agent': MDX_UA } }, 5000);
    const docs = data?.response?.docs || [];
    const grouped = groupComicIssuesBySeries(docs);
    return adultMode === 'safe' ? grouped.filter(x => !x.isAdult) : grouped;
  }

  async function fetchArchiveSeriesDetail(item) {
    try {
      const info = JSON.parse(decodeURIComponent(escape(atob(item.rawId))));
      const issues = Array.isArray(info.issues) ? info.issues : [];
      // Sort volumes naturally (Vol 1, #1, #2, ...)
      issues.sort((a, b) => String(a.title).localeCompare(String(b.title), undefined, { numeric: true, sensitivity: 'base' }));

      // Inspect first 6 issues' Archive metadata in parallel so Volume rows get direct HD BookReader chapters + Download files + own thumbnails!
      const metas = await Promise.allSettled(
        issues.slice(0, 12).map(iss =>
          netJson(`https://archive.org/metadata/${encodeURIComponent(iss.id)}`, { headers: { Accept: 'application/json', 'User-Agent': MDX_UA } }, 6500)
            .then(m => ({ iss, meta: m }))
        )
      );

      const chapters = [];
      const downloads = [];

      for (const mRes of metas) {
        if (mRes.status !== 'fulfilled' || !mRes.value?.meta?.files) continue;
        const { iss, meta } = mRes.value;
        const server = meta.d1 || meta.server || 'archive.org';
        const dir = meta.dir || '';
        const issThumb = cdnPoster(`https://archive.org/services/img/${iss.id}`, 180);
        const volLang = normLangCode(meta.metadata?.language || iss.lang || 'EN');

        meta.files.forEach(f => {
          const name = String(f.name || '');
          const low = name.toLowerCase();
          const fmt = String(f.format || '');
          if (low.endsWith('.cbz') || low.endsWith('.cbr') || low.endsWith('.pdf')) {
            const sizeMb = f.size ? `${(Number(f.size) / (1024 * 1024)).toFixed(1)} MB` : '';
            downloads.push({
              label: `${iss.title} — ${name}`,
              ext: low.split('.').pop().toUpperCase(),
              size: sizeMb,
              url: `https://archive.org/download/${iss.id}/${encodeURIComponent(name).replace(/%2F/g, '/')}`
            });
          }
          if (fmt === 'Single Page Processed JP2 ZIP' && dir) {
            const stem = name.replace(/_jp2\.zip$/i, '');
            const pageCount = Math.min(Number(f.filecount || 40), 1200);
            const enc = encodeURIComponent(`${stem}::${dir}::${server}::${pageCount}`);
            chapters.push({
              id: `iach:${iss.id}|${enc}`,
              rawId: `${iss.id}|${enc}`,
              source: 'Comic Volume',
              num: chapters.length + 1,
              label: `${iss.title} (${pageCount} pages)`,
              lang: volLang,
              group: 'Archive HD Volume',
              pagesCount: pageCount,
              date: iss.date || '',
              thumb: issThumb
            });
          }
        });
      }

      // Append remaining volumes cleanly via lazy detail lookup if > 12 issues
      issues.slice(12).forEach((iss) => {
        chapters.push({
          id: `iaresolve:${iss.id}`,
          rawId: iss.id,
          source: 'Comic Volume',
          num: chapters.length + 1,
          label: iss.title,
          lang: iss.lang || 'EN',
          group: 'Archive Volume',
          pagesCount: 0,
          date: iss.date || '',
          thumb: cdnPoster(`https://archive.org/services/img/${iss.id}`, 180)
        });
      });

      return { item, chapters, downloads };
    } catch (_) {
      return { item, chapters: [], downloads: [] };
    }
  }

  async function fetchArchiveComicDetail(identifier) {
    const meta = await netJson(`https://archive.org/metadata/${encodeURIComponent(identifier)}`, {
      headers: { Accept: 'application/json', 'User-Agent': MDX_UA }
    }, 7500);
    if (!meta || !meta.files) return null;
    const m = meta.metadata || {};
    const server = meta.d1 || meta.server || 'archive.org';
    const dir = meta.dir || '';

    const docLang = normLangCode(Array.isArray(m.language) ? m.language[0] : (m.language || 'en'));
    const downloads = [];
    const readerChapters = [];
    const issThumb = `https://archive.org/services/img/${identifier}`;

    meta.files.forEach(f => {
      const name = String(f.name || '');
      const low = name.toLowerCase();
      const fmt = String(f.format || '');
      if (low.endsWith('.cbz') || low.endsWith('.cbr') || low.endsWith('.pdf') || low.endsWith('.epub')) {
        const sizeMb = f.size ? `${(Number(f.size) / (1024 * 1024)).toFixed(1)} MB` : '';
        const ext = low.split('.').pop().toUpperCase();
        downloads.push({
          label: name,
          ext,
          lang: docLang,
          size: sizeMb,
          url: `https://archive.org/download/${identifier}/${encodeURIComponent(name).replace(/%2F/g, '/')}`
        });
      }
      if (fmt === 'Single Page Processed JP2 ZIP' && dir) {
        const stem = name.replace(/_jp2\.zip$/i, '');
        const pageCount = Math.min(Number(f.filecount || 40), 1200);
        const enc = encodeURIComponent(`${stem}::${dir}::${server}::${pageCount}`);
        readerChapters.push({
          id: `iach:${identifier}|${enc}`,
          rawId: `${identifier}|${enc}`,
          source: 'Archive Comics',
          num: readerChapters.length + 1,
          label: stem === identifier ? `Full Issue (${pageCount} pages)` : `${stem} (${pageCount} pages)`,
          lang: docLang,
          group: 'Archive BookReader HD',
          pagesCount: pageCount,
          date: String(m.date || '').slice(0, 10),
          thumb: cdnPoster(`https://${server}/BookReader/BookReaderImages.php?zip=${encodeURIComponent(`${dir}/${stem}_jp2.zip`)}&file=${encodeURIComponent(`${stem}_jp2/${stem}_0000.jp2`)}&id=${encodeURIComponent(identifier)}&scale=6&rotate=0`, 180)
        });
      }
    });

    const subjStr = Array.isArray(m.subject) ? m.subject.join(' ') : String(m.subject || '');
    const isMature = /erotica|adult|nsfw/i.test(subjStr);

    const item = {
      id: `ia:${identifier}`,
      rawId: identifier,
      source: 'Archive Comics',
      kind: 'Comic',
      mode: 'comics',
      title: String(m.title || identifier),
      author: Array.isArray(m.creator) ? m.creator[0] : (m.creator || 'Comic Archive'),
      coverThumb: cdnPoster(issThumb, 260),
      cover: cdnPoster(issThumb, 480),
      status: downloads.length ? `${downloads.length} file(s)` : 'Digital Comic',
      year: String(m.date || '').slice(0, 4),
      rating: isMature ? 'erotica' : 'safe',
      isAdult: isMature,
      isWebtoon: false,
      languages: [docLang],
      synopsis: stripHtml(Array.isArray(m.description) ? m.description[0] : (m.description || 'High-resolution archived comic book.')),
      genres: (Array.isArray(m.subject) ? m.subject : (m.subject ? [m.subject] : ['Comics'])).slice(0, 8)
    };
    return { item, chapters: readerChapters, downloads };
  }

  function buildArchiveComicPages(rawPayload, quality = 'best') {
    const [identifier, enc] = rawPayload.split('|');
    const decoded = decodeURIComponent(enc || '');
    const [stem, dir, server, countStr] = decoded.split('::');
    const total = Number(countStr || 0);
    if (!stem || !dir || !server || !total) return [];
    const scale = (quality === 'fast' || quality === 'saver') ? 4 : (quality === 'good' ? 2 : 1);
    const pages = [];
    for (let i = 0; i < total; i++) {
      const idx = String(i).padStart(4, '0');
      const zipPath = `${dir}/${stem}_jp2.zip`;
      const filePath = `${stem}_jp2/${stem}_${idx}.jp2`;
      const u = `https://${server}/BookReader/BookReaderImages.php?zip=${encodeURIComponent(zipPath)}&file=${encodeURIComponent(filePath)}&id=${encodeURIComponent(identifier)}&scale=${scale}&rotate=0`;
      pages.push({ url: u, referer: `https://archive.org/details/${identifier}` });
    }
    return pages;
  }

  /* ===================== E-BOOKS (GUTENDEX + OPENLIBRARY + MULTI-LANG) ===== */

  function normalizeGutendexBook(b) {
    const fmts = b.formats || {};
    const coverRaw = fmts['image/jpeg'] || `https://www.gutenberg.org/cache/epub/${b.id}/pg${b.id}.cover.medium.jpg`;
    const author = (b.authors || []).map(a => a.name).join(', ') || 'Classic Author';
    const langs = Array.isArray(b.languages) && b.languages.length ? b.languages.map(normLangCode) : ['EN'];
    return {
      id: `gb:${b.id}`,
      rawId: String(b.id),
      source: 'Gutenberg',
      kind: 'E-Book',
      mode: 'ebooks',
      title: b.title || 'Book',
      author,
      coverThumb: cdnPoster(coverRaw, 260),
      cover: cdnPoster(coverRaw, 480),
      status: langs.length > 1 ? `${langs.join('/')} · EPUB` : `${(b.download_count || 0).toLocaleString()} reads`,
      year: '',
      rating: 'safe',
      isAdult: false,
      isWebtoon: false,
      languages: langs,
      synopsis: (b.summaries && b.summaries[0]) || (b.subjects || []).slice(0, 5).join(' · '),
      genres: (b.subjects || []).slice(0, 6),
      formats: fmts
    };
  }

  async function queryEbooks({ query = '', topic = '', adultMode = 'safe' }) {
    const gUrl = query.trim()
      ? `https://gutendex.com/books/?search=${encodeURIComponent(query.trim())}`
      : (topic && topic !== 'all'
        ? `https://gutendex.com/books/?topic=${encodeURIComponent(topic)}`
        : 'https://gutendex.com/books/?sort=popular');

    const tasks = [
      netJson(gUrl, { headers: { Accept: 'application/json', 'User-Agent': MDX_UA } }, 5000),
      query.trim()
        ? netJson(`https://openlibrary.org/search.json?q=${encodeURIComponent(query.trim())}&limit=10&fields=key,title,author_name,first_publish_year,cover_i,ia,subject,language`, { headers: { Accept: 'application/json', 'User-Agent': MDX_UA } }, 5000)
        : Promise.resolve(null)
    ];

    if (query.trim() && adultMode === 'all') {
      const iaUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(`mediatype:texts AND (format:"EPUB" OR format:"Text PDF") AND title:(${query.trim().replace(/["()]/g, ' ')})`)}&fl[]=identifier,title,creator,date,downloads,subject,description,language&sort[]=downloads+desc&rows=12&output=json`;
      tasks.push(netJson(iaUrl, { headers: { Accept: 'application/json', 'User-Agent': MDX_UA } }, 5000));
    }

    const [gbData, olData, iaData] = await Promise.allSettled(tasks);

    const items = [];
    if (gbData.status === 'fulfilled' && Array.isArray(gbData.value?.results)) {
      gbData.value.results.slice(0, 16).forEach(b => items.push(normalizeGutendexBook(b)));
    }
    if (olData.status === 'fulfilled' && Array.isArray(olData.value?.docs)) {
      olData.value.docs.forEach(d => {
        if (!d.cover_i && (!d.ia || !d.ia.length)) return;
        const iaId = Array.isArray(d.ia) ? d.ia[0] : '';
        const langs = Array.isArray(d.language) ? d.language.slice(0, 5).map(normLangCode) : ['EN'];
        items.push({
          id: iaId ? `ia:${iaId}` : `ol:${String(d.key || '').replace('/works/', '')}`,
          rawId: iaId || String(d.key || ''),
          source: 'OpenLibrary',
          kind: 'E-Book',
          mode: 'ebooks',
          title: d.title || 'Book',
          author: (d.author_name || []).slice(0, 2).join(', ') || 'Author',
          coverThumb: cdnPoster(d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : `https://archive.org/services/img/${iaId}`, 260),
          cover: cdnPoster(d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : `https://archive.org/services/img/${iaId}`, 480),
          status: langs.length > 1 ? langs.join('/') : (d.first_publish_year ? String(d.first_publish_year) : 'Book'),
          year: d.first_publish_year ? String(d.first_publish_year) : '',
          rating: 'safe',
          isAdult: false,
          isWebtoon: false,
          languages: langs.length ? langs : ['EN'],
          synopsis: (d.subject || []).slice(0, 6).join(' · '),
          genres: (d.subject || []).slice(0, 6)
        });
      });
    }
    if (iaData?.status === 'fulfilled' && Array.isArray(iaData.value?.response?.docs)) {
      iaData.value.response.docs.forEach(d => {
        const subj = Array.isArray(d.subject) ? d.subject.join(' ') : String(d.subject || '');
        const isMature = /erotica|adult|nsfw/i.test(subj);
        const langs = Array.isArray(d.language) ? d.language.map(normLangCode) : (d.language ? [normLangCode(d.language)] : ['EN']);
        items.push({
          id: `ia:${d.identifier}`,
          rawId: d.identifier,
          source: 'Archive Books',
          kind: 'E-Book',
          mode: 'ebooks',
          title: String(d.title || d.identifier),
          author: Array.isArray(d.creator) ? d.creator[0] : (d.creator || 'Author'),
          coverThumb: cdnPoster(`https://archive.org/services/img/${d.identifier}`, 260),
          cover: cdnPoster(`https://archive.org/services/img/${d.identifier}`, 480),
          status: d.downloads ? `${Number(d.downloads).toLocaleString()} reads` : 'EPUB / PDF',
          year: String(d.date || '').slice(0, 4),
          rating: isMature ? 'erotica' : 'safe',
          isAdult: isMature,
          isWebtoon: false,
          languages: langs.length ? langs : ['EN'],
          synopsis: stripHtml(Array.isArray(d.description) ? d.description[0] : (d.description || '')),
          genres: (Array.isArray(d.subject) ? d.subject : ['Books']).slice(0, 6)
        });
      });
    }
    return items;
  }

  async function fetchGutendexDetail(bookId) {
    const b = await netJson(`https://gutendex.com/books/${bookId}`, { headers: { Accept: 'application/json', 'User-Agent': MDX_UA } }, 5500);
    if (!b || !b.id) return null;
    const item = normalizeGutendexBook(b);
    const primaryLang = (item.languages && item.languages[0]) || 'EN';
    const f = b.formats || {};
    const downloads = [];
    if (f['application/epub+zip']) downloads.push({ label: `${item.title} (${primaryLang}).epub`, ext: 'EPUB', lang: primaryLang, size: 'Standard E-Book', url: f['application/epub+zip'] });
    if (f['application/pdf']) downloads.push({ label: `${item.title} (${primaryLang}).pdf`, ext: 'PDF', lang: primaryLang, size: 'Print Layout', url: f['application/pdf'] });
    if (f['application/x-mobipocket-ebook']) downloads.push({ label: `${item.title} (${primaryLang}).azw3`, ext: 'KF8', lang: primaryLang, size: 'Kindle Format', url: f['application/x-mobipocket-ebook'] });
    if (f['text/plain; charset=utf-8']) downloads.push({ label: `${item.title} (${primaryLang}).txt`, ext: 'TXT', lang: primaryLang, size: 'Plain Text', url: f['text/plain; charset=utf-8'] });

    const chapters = [];
    const htmlUrl = f['text/html'] || f['text/html; charset=utf-8'];
    if (htmlUrl) {
      chapters.push({
        id: `gbread:${bookId}|${encodeURIComponent(htmlUrl)}`,
        rawId: htmlUrl,
        source: 'Gutenberg',
        num: 1,
        label: `Read Full Book (${primaryLang})`,
        lang: primaryLang,
        group: 'Clean Reader',
        pagesCount: 1,
        date: '',
        thumb: item.coverThumb
      });
    }

    // Look for translations / other language editions of this classic title in parallel
    try {
      const shortTitle = item.title.split(/[:;(]/)[0].trim();
      if (shortTitle.length >= 3) {
        const alt = await netJson(`https://gutendex.com/books/?search=${encodeURIComponent(shortTitle)}`, { headers: { Accept: 'application/json', 'User-Agent': MDX_UA } }, 4500);
        const seenLang = new Set([primaryLang]);
        for (const ob of (alt?.results || [])) {
          const obLang = normLangCode(ob.languages?.[0] || 'en');
          if (ob.id === b.id || seenLang.has(obLang)) continue;
          const oh = ob.formats?.['text/html'] || ob.formats?.['text/html; charset=utf-8'];
          const oepub = ob.formats?.['application/epub+zip'];
          if (!oh && !oepub) continue;
          seenLang.add(obLang);
          if (oh) {
            chapters.push({
              id: `gbread:${ob.id}|${encodeURIComponent(oh)}`,
              rawId: oh,
              source: 'Gutenberg Translation',
              num: chapters.length + 1,
              label: `${ob.title || shortTitle} (${obLang})`,
              lang: obLang,
              group: 'Translated Edition',
              pagesCount: 1,
              date: '',
              thumb: cdnPoster(ob.formats?.['image/jpeg'] || item.coverThumb, 180)
            });
          }
          if (oepub) {
            downloads.push({ label: `${ob.title || shortTitle} (${obLang}).epub`, ext: 'EPUB', lang: obLang, size: 'Translation', url: oepub });
          }
        }
        item.languages = Array.from(seenLang);
      }
    } catch (_) {}

    return { item, chapters, downloads };
  }

  /* ===================== NETFLIX-GRADE RECOMMENDATIONS & CHAPTER THUMBS ====== */

  async function fetchRecommendationsForItem(item) {
    if (item.mode === 'comics' || item.mode === 'ebooks') {
      const g = item.genres?.[0] || '';
      return item.mode === 'comics'
        ? await queryArchiveComics({ genre: g || 'superheroes', rows: 14 })
        : await queryEbooks({ topic: g || 'adventure' });
    }

    const firstGenre = MANGADEX_GENRES.find(g => item.genres?.includes(g.name));
    const alPromise = (async () => {
      try {
        const query = `
          query ($search: String, $id: Int) {
            Media(id: $id, search: $search, type: MANGA) {
              id
              recommendations(perPage: 14, sort: RATING_DESC) {
                nodes {
                  mediaRecommendation {
                    id
                    countryOfOrigin
                    averageScore
                    isAdult
                    genres
                    coverImage { medium large }
                    title { english romaji }
                  }
                }
              }
            }
          }
        `;
        const variables = item.alId ? { id: Number(item.alId) } : { search: item.title };
        const res = await netJson('https://graphql.anilist.co', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': MDX_UA },
          body: JSON.stringify({ query, variables })
        }, 5500);
        const recs = res?.data?.Media?.recommendations?.nodes || [];
        return recs.map(n => n.mediaRecommendation).filter(Boolean).map(r => {
          const recTitle = r.title?.english || r.title?.romaji || 'Recommended';
          const isKr = r.countryOfOrigin === 'KR';
          return {
            id: `search:${recTitle}`,
            rawId: recTitle,
            source: 'AniList',
            kind: isKr ? 'Manhwa' : 'Manga',
            mode: isKr ? 'manhwa' : 'manga',
            title: recTitle,
            author: r.averageScore ? `Score ${r.averageScore}%` : 'Similar',
            score: r.averageScore ? `${r.averageScore}%` : '',
            coverThumb: r.coverImage?.medium || r.coverImage?.large || '',
            cover: r.coverImage?.large || r.coverImage?.medium || '',
            rating: r.isAdult ? 'pornographic' : 'safe',
            isAdult: Boolean(r.isAdult),
            genres: (r.genres || []).slice(0, 5),
            alId: r.id
          };
        });
      } catch (_) {
        return [];
      }
    })();

    const mdxPromise = queryMangaDex({
      langs: item.mode === 'manhwa' ? ['ko'] : (item.isAdult ? [] : ['ja']),
      genreId: firstGenre ? firstGenre.id : 'all',
      order: 'followedCount',
      adultMode: item.isAdult ? 'adult' : 'safe',
      limit: 12
    }).catch(() => []);

    const [alRes, mdxRes] = await Promise.all([alPromise, mdxPromise]);
    const combined = [...alRes, ...mdxRes].filter(r => r && (r.coverThumb || r.cover) && r.title && r.title.toLowerCase() !== item.title.toLowerCase());
    const seenTitle = new Set();
    return combined.filter(r => {
      const k = r.title.toLowerCase().trim();
      if (seenTitle.has(k)) return false;
      seenTitle.add(k);
      return true;
    }).slice(0, 14);
  }

  /**
   * Fetches page-1 preview JPEG URL for chapter row thumbnail hydration (lazy/cached).
   */
  async function fetchChapterThumbnail(chapter) {
    if (!chapter || !chapter.id) return '';
    if (chapter.thumb) return chapter.thumb;
    if (chapter.id.startsWith('mdxch:')) {
      const atHome = await netJson(`https://api.mangadex.org/at-home/server/${chapter.rawId}`, {
        headers: { Accept: 'application/json', 'User-Agent': MDX_UA }
      }, 5000);
      const file = atHome?.chapter?.dataSaver?.[0] || atHome?.chapter?.data?.[0];
      const seg = atHome?.chapter?.dataSaver?.[0] ? 'data-saver' : 'data';
      if (atHome?.baseUrl && atHome?.chapter?.hash && file) {
        return cdnPoster(`${atHome.baseUrl.replace(/\/+$/, '')}/${seg}/${atHome.chapter.hash}/${file}`, 180);
      }
    } else if (chapter.id.startsWith('wcch:')) {
      const pages = await fetchWeebCentralPages(chapter.rawId, 'fast');
      if (pages[0]?.url) return pages[0].url;
    } else if (chapter.id.startsWith('mpch:')) {
      const pages = await fetchMangaPillPages(chapter.rawId, 'fast');
      if (pages[0]?.url) return pages[0].url;
    } else if (chapter.id.startsWith('iach:')) {
      const p = buildArchiveComicPages(chapter.rawId, 'saver');
      if (p[0]?.url) return p[0].url;
    }
    return '';
  }

  /* ===================== STREAMING DISCOVER & SEARCH ========================= */

  function dedupeItems(list) {
    const seen = new Set();
    const out = [];
    for (const item of list) {
      if (!item || !item.title) continue;
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
    }
    return out;
  }

  async function fetchDiscoverFeed({ mode = 'manga', adultMode = 'safe', genreId = 'all' }, onProgress) {
    const spec = resolveGenreSpec(genreId);
    const effAdult = adultMode === 'all' ? 'all' : 'safe';
    const jobs = [];

    if (mode === 'manga') {
      jobs.push({ key: 'trending', title: 'Trending Worldwide', sub: 'MangaDex', fn: () => queryMangaDex({ langs: ['ja', 'zh'], order: 'followedCount', genreId, adultMode: effAdult, limit: 14 }) });
      jobs.push({ key: 'top_al', title: 'Top Rated Masterpieces', sub: 'AniList Picks', fn: () => queryAniList({ sort: 'SCORE_DESC', country: 'JP', genre: spec.al, adultMode: effAdult, perPage: 14 }) });
      jobs.push({ key: 'action', title: 'Action & Shonen Legends', sub: 'Popular', fn: () => queryMangaDex({ langs: ['ja'], order: 'followedCount', genreId: genreId !== 'all' ? genreId : '391b0423-d847-456f-aff0-8b0cfc03066b', adultMode: effAdult, limit: 12 }) });
      jobs.push({ key: 'fantasy', title: 'Fantasy & Isekai Worlds', sub: 'MangaDex', fn: () => queryMangaDex({ langs: ['ja', 'zh'], order: 'followedCount', genreId: genreId !== 'all' ? genreId : 'cdc58593-87dd-415e-bbc0-2ec27bf404cc', adultMode: effAdult, limit: 12 }) });
      jobs.push({ key: 'romance', title: 'Romance & Slice of Life', sub: 'Favorites', fn: () => queryMangaDex({ langs: ['ja'], order: 'rating', genreId: genreId !== 'all' ? genreId : '423e2eae-a7a2-4a8b-ac03-a8351462d71d', adultMode: effAdult, limit: 12 }) });
      jobs.push({ key: 'latest', title: 'Fresh Chapter Drops', sub: 'Live Updates', fn: () => queryMangaDex({ langs: ['ja'], order: 'latestUploadedChapter', genreId, adultMode: effAdult, limit: 12 }) });
      jobs.push({ key: 'wc', title: 'Official & Mirror Library', sub: 'WeebCentral', fn: () => queryWeebCentral({ type: 'Manga', sort: 'Popularity', genreTag: spec.wc, adultMode: effAdult, limit: 12 }) });
    } else if (mode === 'manhwa') {
      jobs.push({ key: 'ko_pop', title: 'Popular Korean Manhwa', sub: 'MangaDex', fn: () => queryMangaDex({ langs: ['ko'], order: 'followedCount', genreId, adultMode: effAdult, limit: 14 }) });
      jobs.push({ key: 'ko_al', title: 'Top Korean Webtoons', sub: 'AniList KR', fn: () => queryAniList({ sort: 'POPULARITY_DESC', country: 'KR', genre: spec.al, adultMode: effAdult, perPage: 14 }) });
      jobs.push({ key: 'ko_act', title: 'Dungeons, Action & Leveling', sub: 'Full Color', fn: () => queryMangaDex({ langs: ['ko'], order: 'followedCount', genreId: genreId !== 'all' ? genreId : '391b0423-d847-456f-aff0-8b0cfc03066b', adultMode: effAdult, limit: 12 }) });
      jobs.push({ key: 'ko_reinc', title: 'Reincarnation & Villainess', sub: 'Long Strip', fn: () => queryMangaDex({ langs: ['ko'], order: 'rating', genreId: genreId !== 'all' ? genreId : '0bc90acb-ccc1-44ca-a34a-b9f3a73259d0', adultMode: effAdult, limit: 12 }) });
      jobs.push({ key: 'ko_rom', title: 'Romance & Drama Manhwa', sub: 'Latest', fn: () => queryMangaDex({ langs: ['ko'], order: 'latestUploadedChapter', genreId: genreId !== 'all' ? genreId : '423e2eae-a7a2-4a8b-ac03-a8351462d71d', adultMode: effAdult, limit: 12 }) });
      jobs.push({ key: 'ko_wc', title: 'Official Manhwa Mirrors', sub: 'WeebCentral', fn: () => queryWeebCentral({ type: 'Manhwa', sort: 'Popularity', genreTag: spec.wc, adultMode: effAdult, limit: 12 }) });
    } else if (mode === 'comics') {
      jobs.push({ key: 'ia_pop', title: 'Popular Organized Comic Series', sub: 'Multi-Volume .CBZ', fn: () => queryArchiveComics({ genre: genreId, sort: 'downloads desc', rows: 24, adultMode: effAdult }) });
      jobs.push({ key: 'ia_bat', title: 'Batman & DC Universe Runs', sub: 'Grouped Volumes', fn: () => queryArchiveComics({ genre: 'batman', sort: 'downloads desc', rows: 20, adultMode: effAdult }) });
      jobs.push({ key: 'ia_mar', title: 'Spider-Man & Marvel Classics', sub: 'Grouped Volumes', fn: () => queryArchiveComics({ genre: 'spiderman', sort: 'downloads desc', rows: 20, adultMode: effAdult }) });
      jobs.push({ key: 'ia_ind', title: 'Invincible, Hellboy & Indie', sub: 'Compendiums', fn: () => queryArchiveComics({ genre: 'indie', sort: 'downloads desc', rows: 20, adultMode: effAdult }) });
      jobs.push({ key: 'wc_oel', title: 'Webcomics & OEL Originals', sub: 'WeebCentral', fn: () => queryWeebCentral({ type: 'OEL', sort: 'Popularity', adultMode: effAdult, limit: 12 }) });
    } else {
      jobs.push({ key: 'eb_pop', title: 'Popular World E-Books (.EPUB)', sub: 'Gutenberg 70k+', fn: () => queryEbooks({ topic: genreId, adultMode: effAdult }) });
      jobs.push({ key: 'eb_mys', title: 'Mystery & Thriller Novels', sub: 'Multi-Language', fn: () => queryEbooks({ topic: 'mystery', adultMode: effAdult }) });
      jobs.push({ key: 'eb_adv', title: 'Adventure & Sci-Fi Classics', sub: 'Free EPUB', fn: () => queryEbooks({ topic: 'adventure', adultMode: effAdult }) });
    }

    const railMap = new Array(jobs.length).fill(null);
    let spotlight = null;

    const emitSnapshot = () => {
      const rails = railMap.filter(Boolean).map((r, idx) => {
        if (idx === 0 && spotlight) {
          const rest = r.items.filter(x => x.id !== spotlight.id);
          return rest.length ? { ...r, items: rest } : r;
        }
        return r;
      });
      const snapshot = { spotlight, rails };
      if (onProgress && rails.length) onProgress(snapshot);
      return snapshot;
    };

    await Promise.allSettled(jobs.map(async (job, idx) => {
      const items = await job.fn().catch(() => []);
      const filtered = effAdult === 'safe' ? (items || []).filter(x => !x.isAdult) : (items || []);
      if (filtered.length) {
        if (!spotlight) spotlight = filtered.find(x => (x.cover || x.coverThumb) && x.synopsis) || filtered[0];
        railMap[idx] = { title: job.title, sub: job.sub, items: filtered };
        emitSnapshot();
      }
    }));

    return emitSnapshot();
  }

  async function searchCatalog({ mode = 'all', query = '', genreId = 'all', adultMode = 'safe', source = 'all' }) {
    const tasks = [];
    const spec = resolveGenreSpec(genreId);
    const effAdult = adultMode === 'all' ? 'all' : 'safe';

    if (mode === 'all' || mode === 'manga' || mode === 'manhwa') {
      const langs = mode === 'manhwa' ? ['ko'] : (mode === 'manga' ? ['ja', 'zh'] : []);
      if (source === 'all' || source === 'mangadex') {
        tasks.push(queryMangaDex({ langs, query, genreId, adultMode: effAdult, order: query.trim() ? 'relevance' : 'followedCount', limit: 20 }));
      }
      if (source === 'all' || source === 'weebcentral') {
        const wcType = mode === 'manhwa' ? 'Manhwa' : (mode === 'manga' ? 'Manga' : '');
        tasks.push(queryWeebCentral({ type: wcType, query, genreTag: spec.wc, adultMode: effAdult, limit: 16 }));
      }
    }
    if (mode === 'all' || mode === 'comics') {
      if (source === 'all' || source === 'archive') {
        tasks.push(queryArchiveComics({ query, genre: genreId, rows: mode === 'comics' ? 26 : 14, adultMode: effAdult }));
      }
      if (source === 'all' || source === 'weebcentral') {
        tasks.push(queryWeebCentral({ type: 'OEL', query, adultMode: effAdult, limit: 10 }));
      }
    }
    if (mode === 'ebooks') {
      tasks.push(queryEbooks({ query, topic: genreId, adultMode: effAdult }));
    }

    const res = await Promise.allSettled(tasks);
    const buckets = res.filter(r => r.status === 'fulfilled').map(r => r.value || []);
    const merged = [];
    const maxLen = buckets.reduce((acc, b) => Math.max(acc, b.length), 0);
    for (let i = 0; i < maxLen; i++) {
      for (const b of buckets) {
        if (b[i]) merged.push(b[i]);
      }
    }
    const deduped = dedupeItems(merged);
    return effAdult === 'safe' ? deduped.filter(x => !x.isAdult) : deduped;
  }

  async function fetchTitleDetail(item) {
    if (!item || !item.id) return null;
    if (item.id.startsWith('mdx:')) return await fetchMangaDexDetail(item.id.slice(4), item.title || '', item.altTitles || []);
    if (item.id.startsWith('wc:')) return await fetchWeebCentralDetail(item.id.slice(3));
    if (item.id.startsWith('mp:')) return await fetchMangaPillDetail(item.id.slice(3));
    if (item.id.startsWith('iaseries:')) return await fetchArchiveSeriesDetail(item);
    if (item.id.startsWith('ia:')) return await fetchArchiveComicDetail(item.id.slice(3));
    if (item.id.startsWith('gb:')) return await fetchGutendexDetail(item.id.slice(3));
    if (item.id.startsWith('search:')) {
      const cands = buildCandidateTitleQueries(item.rawId, item.altTitles || []);
      const langs = item.mode === 'manhwa' ? ['ko'] : [];
      const [mdxMatches, wcMatches] = await Promise.allSettled([
        queryMangaDex({ langs, query: item.rawId, adultMode: 'all', limit: 3 }),
        queryWeebCentral({ query: cands[0] || item.rawId, adultMode: 'all', limit: 3 })
      ]);
      const firstMdx = mdxMatches.status === 'fulfilled' ? mdxMatches.value[0] : null;
      const firstWc = wcMatches.status === 'fulfilled' ? wcMatches.value[0] : null;
      const best = firstMdx || firstWc;
      if (best) return await fetchTitleDetail(best);
    }
    return { item, chapters: [], downloads: [] };
  }

  async function fetchChapterPages(chapter, quality = 'best') {
    if (!chapter || !chapter.id) return [];
    if (chapter.id.startsWith('mdxch:')) return await fetchMangaDexPages(chapter.id.slice(6), quality);
    if (chapter.id.startsWith('wcch:')) return await fetchWeebCentralPages(chapter.rawId, quality);
    if (chapter.id.startsWith('mpch:')) return await fetchMangaPillPages(chapter.rawId, quality);
    if (chapter.id.startsWith('iach:')) return buildArchiveComicPages(chapter.id.slice(5), quality);
    if (chapter.id.startsWith('iaresolve:')) {
      const det = await fetchArchiveComicDetail(chapter.rawId);
      if (det && det.chapters && det.chapters[0]) {
        return await fetchChapterPages(det.chapters[0], quality);
      }
    }
    return [];
  }

  async function fetchEbookContent(htmlUrl) {
    const res = await netFetch(htmlUrl, { headers: { 'User-Agent': BROWSER_UA } }, 9000);
    if (!res || !res.text) return '<p>Unable to load book text.</p>';
    const doc = new DOMParser().parseFromString(res.text, 'text/html');
    doc.querySelectorAll('script,style,link').forEach(el => el.remove());
    return doc.body ? doc.body.innerHTML : res.text;
  }

  window.MangaHubSources = {
    MANGADEX_GENRES,
    COMIC_GENRES,
    EBOOK_GENRES,
    fetchDiscoverFeed,
    searchCatalog,
    fetchTitleDetail,
    fetchChapterPages,
    fetchChapterThumbnail,
    fetchEbookContent,
    fetchRecommendationsForItem
  };
})();
