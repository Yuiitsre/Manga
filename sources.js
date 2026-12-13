(() => {
  'use strict';

  /* ==========================================================================
   * Manga & Comics Multi-Source Engine v1.1.0 (sources.js)
   * - MangaDex API v5 (non-browser User-Agent -> ~450ms fast JSON + lossless `data`)
   * - AniList GraphQL (fast curated Trending / Top Rated / Manhwa / Recommendations)
   * - WeebCentral (Official Shonen/Seinen/Manhwa/OEL lossless PNG chapters)
   * - Internet Archive (58,000+ Western Comics .cbz/.pdf + BookReader scale=1)
   * - Gutendex & OpenLibrary (70,000+ Public Domain EPUB/HTML/PDF E-Books)
   * ========================================================================== */

  const BROWSER_UA = 'Mozilla/5.0 (Linux; Android 15; Pixel 9 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Mobile Safari/537.36';
  const MDX_UA = 'DownByIt-MangaHub/1.1';

  const MANGADEX_GENRES = [
    { id: 'all', name: 'All Genres' },
    { id: '391b0423-d847-456f-aff0-8b0cfc03066b', name: 'Action', wc: 'Action', ia: 'superheroes', al: 'Action' },
    { id: 'cdc58593-87dd-415e-bbc0-2ec27bf404cc', name: 'Fantasy', wc: 'Fantasy', ia: 'fantasy', al: 'Fantasy' },
    { id: 'ace04997-f6bd-436e-b261-779182193d3d', name: 'Isekai', wc: 'Isekai', ia: 'fantasy', al: 'Fantasy' },
    { id: '423e2eae-a7a2-4a8b-ac03-a8351462d71d', name: 'Romance', wc: 'Romance', ia: 'romance', al: 'Romance' },
    { id: 'b9af3a63-f058-46de-a9a0-e0c13906197a', name: 'Drama', wc: 'Drama', ia: 'drama', al: 'Drama' },
    { id: 'cdad7e68-1419-41dd-a62c-ee6838d16268', name: 'Horror', wc: 'Horror', ia: 'horror', al: 'Horror' },
    { id: '3b60b75c-a2d7-4860-ab56-05f391bb889c', name: 'Psychological', wc: 'Psychological', ia: 'mystery', al: 'Psychological' },
    { id: '256c8bd9-4904-4360-bf4f-508a76d67183', name: 'Sci-Fi', wc: 'Sci-fi', ia: 'science fiction', al: 'Sci-Fi' },
    { id: '4d32cc48-9f00-4cca-9b5a-a839f0764984', name: 'Comedy', wc: 'Comedy', ia: 'humor', al: 'Comedy' },
    { id: 'ee968100-4191-4968-93d3-f82d72be7e46', name: 'Mystery', wc: 'Mystery', ia: 'mystery', al: 'Mystery' },
    { id: 'e5301a23-ebd9-49dd-a0cb-2add944c7fe9', name: 'Slice of Life', wc: 'Slice of Life', ia: 'fiction', al: 'Slice of Life' },
    { id: '69964a64-2f90-4d33-beeb-f3ed2875eb4c', name: 'Sports', wc: 'Sports', ia: 'sports', al: 'Sports' },
    { id: '0bc90acb-ccc1-44ca-a34a-b9f3a73259d0', name: 'Reincarnation', wc: 'Reincarnation', ia: 'adventure', al: 'Fantasy' },
    { id: 'eabc5b4c-6aff-42f3-b657-3e90cbd00b75', name: 'Supernatural', wc: 'Supernatural', ia: 'supernatural', al: 'Supernatural' },
    { id: '33771934-028e-4cb3-8744-691e866a923e', name: 'Historical', wc: 'Historical', ia: 'historical', al: 'Historical' },
    { id: '07251805-a27e-4d59-b488-f0bfbec15168', name: 'Thriller', wc: 'Thriller', ia: 'crime', al: 'Thriller' },
    { id: 'f5ba408b-0e7a-484d-8d49-4e9125ac96de', name: 'Full Color', wc: 'Full Color', ia: 'color', al: '' }
  ];

  const COMIC_GENRES = [
    { id: 'all', name: 'All Comics' },
    { id: 'superheroes', name: 'Superheroes', ia: 'superheroes' },
    { id: 'science fiction', name: 'Sci-Fi', ia: 'science fiction' },
    { id: 'horror', name: 'Horror', ia: 'horror' },
    { id: 'fantasy', name: 'Fantasy', ia: 'fantasy' },
    { id: 'crime', name: 'Crime & Noir', ia: 'crime' },
    { id: 'adventure', name: 'Adventure', ia: 'adventure' },
    { id: 'humor', name: 'Humor', ia: 'humor' },
    { id: 'golden age', name: 'Golden & Silver Age', ia: 'golden age' }
  ];

  const EBOOK_GENRES = [
    { id: 'all', name: 'Popular' },
    { id: 'science fiction', name: 'Sci-Fi' },
    { id: 'fantasy', name: 'Fantasy' },
    { id: 'mystery', name: 'Mystery' },
    { id: 'romance', name: 'Romance' },
    { id: 'adventure', name: 'Adventure' },
    { id: 'horror', name: 'Horror' },
    { id: 'philosophy', name: 'Philosophy' }
  ];

  const ADULT_GENRES = [
    { id: 'all', name: 'All 18+' },
    { id: '423e2eae-a7a2-4a8b-ac03-a8351462d71d', name: '18+ Romance', wc: 'Romance' },
    { id: 'b9af3a63-f058-46de-a9a0-e0c13906197a', name: 'Mature Drama', wc: 'Drama' },
    { id: 'cdc58593-87dd-415e-bbc0-2ec27bf404cc', name: '18+ Fantasy', wc: 'Fantasy' },
    { id: '391b0423-d847-456f-aff0-8b0cfc03066b', name: 'Mature Action', wc: 'Action' },
    { id: '3b60b75c-a2d7-4860-ab56-05f391bb889c', name: 'Psychological', wc: 'Psychological' },
    { id: 'cdad7e68-1419-41dd-a62c-ee6838d16268', name: 'Uncensored Horror', wc: 'Horror' },
    { id: '65761a2a-415e-47f3-bef2-a9dababba7a6', name: 'Reverse Harem', wc: 'Harem' },
    { id: '5920b825-4181-44a7-beeb-9918b0ff7a30', name: "Boys' Love", wc: '' }
  ];

  function withTimeout(promise, ms = 7500) {
    let timer;
    return Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), ms);
      })
    ]).finally(() => clearTimeout(timer));
  }

  async function netFetch(url, opts = {}, timeoutMs = 7500) {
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

  async function netJson(url, opts = {}, timeoutMs = 7500) {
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
    if (adultMode === 'adult') return ['erotica', 'pornographic'];
    if (adultMode === 'all') return ['safe', 'suggestive', 'erotica', 'pornographic'];
    return ['safe', 'suggestive'];
  }

  function mapMediaKind(originalLang, tags = []) {
    const tagNames = tags.map(t => (t.attributes?.name?.en || t || '').toLowerCase());
    if (originalLang === 'ko') return 'Manhwa';
    if (originalLang === 'zh' || originalLang === 'zh-hk') return 'Manhua';
    if (tagNames.includes('long strip') && originalLang === 'ko') return 'Manhwa';
    return 'Manga';
  }

  /* ===================== MANGADEX v5 CONNECTOR ============================= */

  function normalizeMangaDexEntry(m) {
    const a = m.attributes || {};
    const coverRel = (m.relationships || []).find(r => r.type === 'cover_art');
    const coverFile = coverRel?.attributes?.fileName || '';
    const coverUrl = coverFile
      ? `https://uploads.mangadex.org/covers/${m.id}/${coverFile}.512.jpg`
      : '';
    const authorRel = (m.relationships || []).find(r => r.type === 'author' || r.type === 'artist');
    const authorName = authorRel?.attributes?.name || '';
    const genres = (a.tags || [])
      .filter(t => t.attributes?.group === 'genre' || t.attributes?.group === 'theme' || t.attributes?.group === 'format')
      .map(t => t.attributes?.name?.en)
      .filter(Boolean);
    const lang = a.originalLanguage || 'ja';
    const isLongStrip = genres.some(g => g === 'Long Strip' || g === 'Web Comic');
    const kind = mapMediaKind(lang, a.tags || []);
    const rating = a.contentRating || 'safe';

    return {
      id: `mdx:${m.id}`,
      rawId: m.id,
      source: 'MangaDex',
      kind,
      mode: kind === 'Manhwa' ? 'manhwa' : 'manga',
      title: pickLocText(a.title) || (a.altTitles?.[0] ? pickLocText(a.altTitles[0]) : 'Untitled'),
      author: authorName || kind,
      cover: coverUrl,
      status: a.status ? a.status.charAt(0).toUpperCase() + a.status.slice(1) : '',
      year: a.year || '',
      rating,
      isAdult: rating === 'erotica' || rating === 'pornographic',
      isWebtoon: kind === 'Manhwa' || kind === 'Manhua' || isLongStrip,
      synopsis: stripHtml(pickLocText(a.description)),
      genres: genres.slice(0, 10),
      alId: a.links?.al || null
    };
  }

  async function queryMangaDex({ langs = [], order = 'followedCount', genreId = 'all', adultMode = 'safe', query = '', limit = 16 }) {
    const params = new URLSearchParams();
    params.set('limit', String(limit));
    params.append('includes[]', 'cover_art');
    params.append('includes[]', 'author');
    params.set('hasAvailableChapters', 'true');
    if (query.trim()) {
      params.set('title', query.trim());
    } else {
      params.set(`order[${order}]`, 'desc');
    }
    langs.forEach(l => params.append('originalLanguage[]', l));
    contentRatingsFor(adultMode).forEach(r => params.append('contentRating[]', r));
    if (genreId && genreId !== 'all') {
      params.append('includedTags[]', genreId);
    }
    const data = await netJson(`https://api.mangadex.org/manga?${params.toString()}`, {
      headers: { Accept: 'application/json', 'User-Agent': MDX_UA }
    }, 6500);
    if (!data || !Array.isArray(data.data)) return [];
    return data.data.map(normalizeMangaDexEntry);
  }

  async function fetchMangaDexDetail(rawId) {
    const metaJson = await netJson(`https://api.mangadex.org/manga/${rawId}?includes[]=cover_art&includes[]=author&includes[]=artist`, {
      headers: { Accept: 'application/json', 'User-Agent': MDX_UA }
    }, 7000);
    if (!metaJson || !metaJson.data) return null;
    const item = normalizeMangaDexEntry(metaJson.data);

    let feed = await netJson(
      `https://api.mangadex.org/manga/${rawId}/feed?limit=400&translatedLanguage[]=en&order[chapter]=desc&includes[]=scanlation_group`,
      { headers: { Accept: 'application/json', 'User-Agent': MDX_UA } },
      7500
    );
    let rows = feed?.data || [];
    if (!rows.length) {
      feed = await netJson(
        `https://api.mangadex.org/manga/${rawId}/feed?limit=300&order[chapter]=desc&includes[]=scanlation_group`,
        { headers: { Accept: 'application/json', 'User-Agent': MDX_UA } },
        7500
      );
      rows = feed?.data || [];
    }

    let chapters = rows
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
          label,
          lang: (a.translatedLanguage || 'en').toUpperCase(),
          group,
          pagesCount: a.pages || 0,
          date: (a.publishAt || a.createdAt || '').slice(0, 10)
        };
      });

    // Seamless cross-source fallback: licensed titles (One Piece, Solo Leveling, etc.) fetch lossless PNG chapters from WeebCentral automatically!
    if (!chapters.length && item.title) {
      try {
        const wcHits = await queryWeebCentral({ query: item.title, adultMode: 'all', limit: 3 });
        if (wcHits.length) {
          const cleanNeedle = item.title.toLowerCase().replace(/[^a-z0-9]/g, '');
          const bestWc = wcHits.find(w => w.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes(cleanNeedle.slice(0, 10))) || wcHits[0];
          const wcDetail = await fetchWeebCentralDetail(`${bestWc.rawId}|${bestWc.slug}`);
          if (wcDetail && wcDetail.chapters && wcDetail.chapters.length) {
            chapters = wcDetail.chapters;
            item.source = `${item.source} + WeebCentral`;
          }
        }
      } catch (_) {}
    }

    return { item, chapters, downloads: [] };
  }

  async function fetchMangaDexPages(rawChapterId, quality = 'original') {
    const atHome = await netJson(`https://api.mangadex.org/at-home/server/${rawChapterId}`, {
      headers: { Accept: 'application/json', 'User-Agent': MDX_UA }
    }, 8000);
    if (!atHome || !atHome.baseUrl || !atHome.chapter) return [];
    const base = atHome.baseUrl.replace(/\/+$/, '');
    const hash = atHome.chapter.hash;
    const useSaver = quality === 'saver' && Array.isArray(atHome.chapter.dataSaver) && atHome.chapter.dataSaver.length;
    const list = useSaver ? atHome.chapter.dataSaver : (atHome.chapter.data || []);
    const segment = useSaver ? 'data-saver' : 'data';
    return list.map(file => ({
      url: `${base}/${segment}/${hash}/${file}`,
      referer: 'https://mangadex.org/'
    }));
  }

  /* ===================== ANILIST GRAPHQL CURATED CATALOG =================== */

  async function queryAniList({ sort = 'TRENDING_DESC', country = null, genre = null, adultMode = 'safe', perPage = 16 }) {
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
            coverImage { extraLarge large }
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
    }, 6000);
    const list = res?.data?.Page?.media || [];
    return list.map(r => {
      const title = r.title?.english || r.title?.romaji || 'Untitled';
      const isKr = r.countryOfOrigin === 'KR';
      const isCn = r.countryOfOrigin === 'CN' || r.countryOfOrigin === 'TW';
      const kind = isKr ? 'Manhwa' : (isCn ? 'Manhua' : 'Manga');
      return {
        id: `search:${title}`,
        rawId: title,
        source: 'AniList Pick',
        kind,
        mode: isKr ? 'manhwa' : 'manga',
        title,
        author: r.averageScore ? `Score ${r.averageScore}%` : kind,
        score: r.averageScore ? `${r.averageScore}%` : '',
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

      const imgEl = a.querySelector('img');
      const rawImg = imgEl?.getAttribute('src') || '';
      const cover = rawImg.startsWith('http') ? rawImg : `https://temp.compsci88.com/cover/normal/${ulid}.webp`;
      const tooltipEl = a.querySelector('[data-tip]');
      const kind = tooltipEl?.getAttribute('data-tip') || (modeHint === 'manhwa' ? 'Manhwa' : (modeHint === 'comics' ? 'Comic' : 'Manga'));
      const titleText =
        a.querySelector('.text-ellipsis, .truncate')?.textContent?.trim() ||
        imgEl?.getAttribute('alt')?.replace(/\s*cover$/i, '')?.trim() ||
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
        cover,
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

  async function queryWeebCentral({ type = '', query = '', sort = 'Popularity', genreTag = '', adultMode = 'safe', limit = 16 }) {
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
    }, 9000);
    if (!res || !res.ok || !res.text) return [];
    const modeHint = type === 'Manhwa' ? 'manhwa' : (type === 'OEL' ? 'comics' : 'manga');
    return parseWeebCentralCards(res.text, modeHint).slice(0, limit);
  }

  async function fetchWeebCentralDetail(rawIdWithSlug) {
    const [ulid, slug = 'Series'] = rawIdWithSlug.split('|');
    const [pageRes, chRes] = await Promise.all([
      netFetch(`https://weebcentral.com/series/${ulid}/${slug}`, { headers: { 'User-Agent': BROWSER_UA } }, 9000),
      netFetch(`https://weebcentral.com/series/${ulid}/full-chapter-list`, { headers: { 'User-Agent': BROWSER_UA, Referer: `https://weebcentral.com/series/${ulid}/${slug}` } }, 9000)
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
      cover,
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

  async function fetchWeebCentralPages(rawChapterId) {
    const res = await netFetch(
      `https://weebcentral.com/chapters/${rawChapterId}/images?is_prev=False&current_page=1&reading_style=long_strip`,
      { headers: { 'User-Agent': BROWSER_UA, Referer: `https://weebcentral.com/chapters/${rawChapterId}` } },
      9000
    );
    if (!res || !res.text) return [];
    const doc = new DOMParser().parseFromString(res.text, 'text/html');
    const urls = [];
    doc.querySelectorAll('img').forEach(img => {
      const u = img.getAttribute('src') || img.getAttribute('data-src') || '';
      if (u && u.startsWith('http') && !u.includes('/static/images/')) {
        urls.push({ url: u, referer: 'https://weebcentral.com/' });
      }
    });
    return urls;
  }

  /* ===================== INTERNET ARCHIVE COMICS CONNECTOR =================== */

  async function queryArchiveComics({ query = '', genre = 'all', sort = 'downloads desc', rows = 16 }) {
    const parts = ['mediatype:texts', 'collection:(comics OR comics_inbox OR digitalcomicmuseum OR pulpmagazinearchive)', '(format:"Comic Book ZIP" OR format:"Comic Book RAR" OR format:"Text PDF")'];
    if (query.trim()) {
      const cleanQ = query.trim().replace(/["()]/g, ' ');
      parts.push(`(title:(${cleanQ}) OR creator:(${cleanQ}) OR subject:(${cleanQ}))`);
    }
    if (genre && genre !== 'all') {
      parts.push(`subject:(${genre})`);
    }
    const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(parts.join(' AND '))}&fl[]=identifier,title,creator,date,downloads,subject,description&sort[]=${encodeURIComponent(sort)}&rows=${rows}&output=json`;
    const data = await netJson(url, { headers: { Accept: 'application/json', 'User-Agent': MDX_UA } }, 7000);
    const docs = data?.response?.docs || [];
    return docs.map(d => ({
      id: `ia:${d.identifier}`,
      rawId: d.identifier,
      source: 'Archive Comics',
      kind: 'Comic',
      mode: 'comics',
      title: String(d.title || d.identifier),
      author: Array.isArray(d.creator) ? d.creator[0] : (d.creator || 'Comic Archive'),
      cover: `https://archive.org/services/img/${d.identifier}`,
      status: d.downloads ? `${Number(d.downloads).toLocaleString()} downloads` : 'Issue / Vol',
      year: String(d.date || '').slice(0, 4),
      rating: 'safe',
      isAdult: false,
      isWebtoon: false,
      synopsis: stripHtml(Array.isArray(d.description) ? d.description[0] : (d.description || '')),
      genres: (Array.isArray(d.subject) ? d.subject : (d.subject ? [d.subject] : ['Comic'])).slice(0, 8)
    }));
  }

  async function fetchArchiveComicDetail(identifier) {
    const meta = await netJson(`https://archive.org/metadata/${encodeURIComponent(identifier)}`, {
      headers: { Accept: 'application/json', 'User-Agent': MDX_UA }
    }, 8000);
    if (!meta || !meta.files) return null;
    const m = meta.metadata || {};
    const server = meta.d1 || meta.server || 'archive.org';
    const dir = meta.dir || '';

    const downloads = [];
    const readerChapters = [];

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
          lang: 'EN',
          group: 'Archive BookReader HD',
          pagesCount: pageCount,
          date: String(m.date || '').slice(0, 10)
        });
      }
    });

    const item = {
      id: `ia:${identifier}`,
      rawId: identifier,
      source: 'Archive Comics',
      kind: 'Comic',
      mode: 'comics',
      title: String(m.title || identifier),
      author: Array.isArray(m.creator) ? m.creator[0] : (m.creator || 'Comic Archive'),
      cover: `https://archive.org/services/img/${identifier}`,
      status: downloads.length ? `${downloads.length} file(s)` : 'Digital Comic',
      year: String(m.date || '').slice(0, 4),
      rating: 'safe',
      isAdult: false,
      isWebtoon: false,
      synopsis: stripHtml(Array.isArray(m.description) ? m.description[0] : (m.description || 'High-resolution archived comic book.')),
      genres: (Array.isArray(m.subject) ? m.subject : (m.subject ? [m.subject] : ['Comics'])).slice(0, 8)
    };
    return { item, chapters: readerChapters, downloads };
  }

  function buildArchiveComicPages(rawPayload, quality = 'original') {
    const [identifier, enc] = rawPayload.split('|');
    const decoded = decodeURIComponent(enc || '');
    const [stem, dir, server, countStr] = decoded.split('::');
    const total = Number(countStr || 0);
    if (!stem || !dir || !server || !total) return [];
    const scale = quality === 'saver' ? 3 : 1;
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

  /* ===================== E-BOOKS (GUTENDEX + OPENLIBRARY) ==================== */

  function normalizeGutendexBook(b) {
    const fmts = b.formats || {};
    const cover = fmts['image/jpeg'] || `https://www.gutenberg.org/cache/epub/${b.id}/pg${b.id}.cover.medium.jpg`;
    const author = (b.authors || []).map(a => a.name).join(', ') || 'Classic Author';
    return {
      id: `gb:${b.id}`,
      rawId: String(b.id),
      source: 'Gutenberg',
      kind: 'E-Book',
      mode: 'ebooks',
      title: b.title || 'Book',
      author,
      cover,
      status: `${(b.download_count || 0).toLocaleString()} reads`,
      year: '',
      rating: 'safe',
      isAdult: false,
      isWebtoon: false,
      synopsis: (b.summaries && b.summaries[0]) || (b.subjects || []).slice(0, 5).join(' · '),
      genres: (b.subjects || []).slice(0, 6),
      formats: fmts
    };
  }

  async function queryEbooks({ query = '', topic = '' }) {
    const gUrl = query.trim()
      ? `https://gutendex.com/books/?search=${encodeURIComponent(query.trim())}`
      : (topic && topic !== 'all'
        ? `https://gutendex.com/books/?topic=${encodeURIComponent(topic)}`
        : 'https://gutendex.com/books/?sort=popular');

    const [gbData, olData] = await Promise.allSettled([
      netJson(gUrl, { headers: { Accept: 'application/json', 'User-Agent': MDX_UA } }, 7000),
      query.trim()
        ? netJson(`https://openlibrary.org/search.json?q=${encodeURIComponent(query.trim())}&limit=10&fields=key,title,author_name,first_publish_year,cover_i,ia,subject`, { headers: { Accept: 'application/json', 'User-Agent': MDX_UA } }, 7000)
        : Promise.resolve(null)
    ]);

    const items = [];
    if (gbData.status === 'fulfilled' && Array.isArray(gbData.value?.results)) {
      gbData.value.results.slice(0, 16).forEach(b => items.push(normalizeGutendexBook(b)));
    }
    if (olData.status === 'fulfilled' && Array.isArray(olData.value?.docs)) {
      olData.value.docs.forEach(d => {
        if (!d.cover_i && (!d.ia || !d.ia.length)) return;
        const iaId = Array.isArray(d.ia) ? d.ia[0] : '';
        items.push({
          id: iaId ? `ia:${iaId}` : `ol:${String(d.key || '').replace('/works/', '')}`,
          rawId: iaId || String(d.key || ''),
          source: iaId ? 'OpenLibrary + IA' : 'OpenLibrary',
          kind: 'E-Book',
          mode: 'ebooks',
          title: d.title || 'Book',
          author: (d.author_name || []).slice(0, 2).join(', ') || 'Author',
          cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : `https://archive.org/services/img/${iaId}`,
          status: d.first_publish_year ? String(d.first_publish_year) : 'Book',
          year: d.first_publish_year ? String(d.first_publish_year) : '',
          rating: 'safe',
          isAdult: false,
          isWebtoon: false,
          synopsis: (d.subject || []).slice(0, 6).join(' · '),
          genres: (d.subject || []).slice(0, 6)
        });
      });
    }
    return items;
  }

  async function fetchGutendexDetail(bookId) {
    const b = await netJson(`https://gutendex.com/books/${bookId}`, { headers: { Accept: 'application/json', 'User-Agent': MDX_UA } }, 7000);
    if (!b || !b.id) return null;
    const item = normalizeGutendexBook(b);
    const f = b.formats || {};
    const downloads = [];
    if (f['application/epub+zip']) downloads.push({ label: `${item.title}.epub`, ext: 'EPUB', size: 'Standard E-Book', url: f['application/epub+zip'] });
    if (f['application/pdf']) downloads.push({ label: `${item.title}.pdf`, ext: 'PDF', size: 'Print Layout', url: f['application/pdf'] });
    if (f['application/x-mobipocket-ebook']) downloads.push({ label: `${item.title}.azw3`, ext: 'KF8', size: 'Kindle Format', url: f['application/x-mobipocket-ebook'] });
    if (f['text/plain; charset=utf-8']) downloads.push({ label: `${item.title}.txt`, ext: 'TXT', size: 'Plain Text', url: f['text/plain; charset=utf-8'] });

    const htmlUrl = f['text/html'] || f['text/html; charset=utf-8'];
    const chapters = htmlUrl ? [{
      id: `gbread:${bookId}|${encodeURIComponent(htmlUrl)}`,
      rawId: htmlUrl,
      source: 'Gutenberg',
      num: 1,
      label: 'Read Full Book Online',
      lang: 'EN',
      group: 'Clean Reader',
      pagesCount: 1,
      date: ''
    }] : [];

    return { item, chapters, downloads };
  }

  /* ===================== ANILIST RECOMMENDATIONS ============================= */

  async function fetchRecommendationsForItem(item) {
    if (item.mode === 'comics' || item.mode === 'ebooks') {
      const g = item.genres?.[0] || '';
      return item.mode === 'comics'
        ? await queryArchiveComics({ genre: g || 'superheroes', rows: 12 })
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
                    coverImage { large }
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
            cover: r.coverImage?.large || '',
            rating: r.isAdult ? 'pornographic' : 'safe',
            isAdult: Boolean(r.isAdult),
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
    const combined = [...alRes, ...mdxRes].filter(r => r && r.cover && r.title && r.title.toLowerCase() !== item.title.toLowerCase());
    const seenTitle = new Set();
    return combined.filter(r => {
      const k = r.title.toLowerCase().trim();
      if (seenTitle.has(k)) return false;
      seenTitle.add(k);
      return true;
    }).slice(0, 14);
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

  /**
   * Streams curated rails immediately as each fast request completes so first paint takes <600ms.
   */
  async function fetchDiscoverFeed({ mode = 'manga', adultMode = 'safe', genreId = 'all' }, onProgress) {
    const tagObj = MANGADEX_GENRES.find(g => g.id === genreId);
    const alGenre = tagObj?.al || null;
    const jobs = [];

    if (mode === 'manga') {
      jobs.push({ key: 'trending', title: 'Trending Worldwide', sub: 'MangaDex', fn: () => queryMangaDex({ langs: ['ja', 'zh'], order: 'followedCount', genreId, adultMode, limit: 16 }) });
      jobs.push({ key: 'top_al', title: 'Top Rated Classics', sub: 'AniList Picks', fn: () => queryAniList({ sort: 'SCORE_DESC', country: 'JP', genre: alGenre, adultMode, perPage: 16 }) });
      jobs.push({ key: 'action', title: 'Action & Shonen Legends', sub: 'High-Rated', fn: () => queryMangaDex({ langs: ['ja'], order: 'followedCount', genreId: genreId !== 'all' ? genreId : '391b0423-d847-456f-aff0-8b0cfc03066b', adultMode, limit: 14 }) });
      jobs.push({ key: 'fantasy', title: 'Fantasy & Isekai Worlds', sub: 'MangaDex', fn: () => queryMangaDex({ langs: ['ja', 'zh'], order: 'followedCount', genreId: genreId !== 'all' ? genreId : 'cdc58593-87dd-415e-bbc0-2ec27bf404cc', adultMode, limit: 14 }) });
      jobs.push({ key: 'romance', title: 'Romance & Slice of Life', sub: 'Favorites', fn: () => queryMangaDex({ langs: ['ja'], order: 'rating', genreId: genreId !== 'all' ? genreId : '423e2eae-a7a2-4a8b-ac03-a8351462d71d', adultMode, limit: 14 }) });
      jobs.push({ key: 'latest', title: 'Fresh Chapter Drops', sub: 'Live Updates', fn: () => queryMangaDex({ langs: ['ja'], order: 'latestUploadedChapter', genreId, adultMode, limit: 14 }) });
      jobs.push({ key: 'wc', title: 'Official & Color Mirrors', sub: 'WeebCentral', fn: () => queryWeebCentral({ type: 'Manga', sort: 'Popularity', genreTag: tagObj?.wc || '', adultMode, limit: 14 }) });
    } else if (mode === 'manhwa') {
      jobs.push({ key: 'ko_pop', title: 'Popular Korean Manhwa', sub: 'MangaDex', fn: () => queryMangaDex({ langs: ['ko'], order: 'followedCount', genreId, adultMode, limit: 16 }) });
      jobs.push({ key: 'ko_al', title: 'Top Rated Korean Webtoons', sub: 'AniList KR', fn: () => queryAniList({ sort: 'POPULARITY_DESC', country: 'KR', genre: alGenre, adultMode, perPage: 16 }) });
      jobs.push({ key: 'ko_act', title: 'Dungeons, Action & Leveling', sub: 'Full Color', fn: () => queryMangaDex({ langs: ['ko'], order: 'followedCount', genreId: genreId !== 'all' ? genreId : '391b0423-d847-456f-aff0-8b0cfc03066b', adultMode, limit: 14 }) });
      jobs.push({ key: 'ko_reinc', title: 'Reincarnation & Isekai', sub: 'Long Strip', fn: () => queryMangaDex({ langs: ['ko'], order: 'rating', genreId: genreId !== 'all' ? genreId : '0bc90acb-ccc1-44ca-a34a-b9f3a73259d0', adultMode, limit: 14 }) });
      jobs.push({ key: 'ko_rom', title: 'Romance & Drama Manhwa', sub: 'Latest', fn: () => queryMangaDex({ langs: ['ko'], order: 'latestUploadedChapter', genreId: genreId !== 'all' ? genreId : '423e2eae-a7a2-4a8b-ac03-a8351462d71d', adultMode, limit: 14 }) });
      jobs.push({ key: 'ko_wc', title: 'Official Manhwa Mirrors', sub: 'WeebCentral', fn: () => queryWeebCentral({ type: 'Manhwa', sort: 'Popularity', genreTag: tagObj?.wc || '', adultMode, limit: 14 }) });
    } else if (mode === 'adult') {
      const aTag = ADULT_GENRES.find(g => g.id === genreId);
      jobs.push({ key: 'ad_mdx', title: '18+ Popular Manga & Ecchi', sub: 'MangaDex 18+', fn: () => queryMangaDex({ langs: ['ja'], order: 'followedCount', genreId, adultMode: 'adult', limit: 16 }) });
      jobs.push({ key: 'ad_ko', title: '18+ Korean Adult Manhwa', sub: '19+ Webtoons', fn: () => queryMangaDex({ langs: ['ko'], order: 'followedCount', genreId, adultMode: 'adult', limit: 16 }) });
      jobs.push({ key: 'ad_top', title: 'Top Rated Mature & Erotica', sub: 'MangaDex Rated', fn: () => queryMangaDex({ langs: [], order: 'rating', genreId, adultMode: 'adult', limit: 14 }) });
      jobs.push({ key: 'ad_wc', title: 'Uncensored & Mature Mirrors', sub: 'WeebCentral 18+', fn: () => queryWeebCentral({ type: '', sort: 'Popularity', genreTag: aTag?.wc || '', adultMode: 'adult', limit: 16 }) });
      jobs.push({ key: 'ad_lat', title: 'Fresh 18+ Chapter Drops', sub: 'Live Updates', fn: () => queryMangaDex({ langs: [], order: 'latestUploadedChapter', genreId, adultMode: 'adult', limit: 14 }) });
    } else if (mode === 'comics') {
      jobs.push({ key: 'ia_pop', title: 'Most Downloaded Comics (.CBZ)', sub: 'Archive 58k+', fn: () => queryArchiveComics({ genre: genreId, sort: 'downloads desc', rows: 16 }) });
      jobs.push({ key: 'ia_hero', title: 'Superhero & Classic Runs', sub: 'Full Issues', fn: () => queryArchiveComics({ genre: 'superheroes', sort: 'downloads desc', rows: 14 }) });
      jobs.push({ key: 'ia_sf', title: 'Sci-Fi & Cyberpunk Novels', sub: 'Archive HD', fn: () => queryArchiveComics({ genre: 'science fiction', sort: 'downloads desc', rows: 12 }) });
      jobs.push({ key: 'ia_hor', title: 'Horror, Crime & Mystery', sub: 'Graphic Archive', fn: () => queryArchiveComics({ genre: 'horror', sort: 'downloads desc', rows: 12 }) });
      jobs.push({ key: 'wc_oel', title: 'Indie & Western Originals', sub: 'WeebCentral OEL', fn: () => queryWeebCentral({ type: 'OEL', sort: 'Popularity', adultMode, limit: 14 }) });
    } else {
      jobs.push({ key: 'eb_pop', title: 'Classic E-Books (.EPUB)', sub: 'Gutenberg 70k+', fn: () => queryEbooks({ topic: genreId }) });
      jobs.push({ key: 'eb_mys', title: 'Mystery & Thriller Novels', sub: 'Free EPUB', fn: () => queryEbooks({ topic: 'mystery' }) });
      jobs.push({ key: 'eb_sf', title: 'Sci-Fi & Adventure', sub: 'Free Reader', fn: () => queryEbooks({ topic: 'science fiction' }) });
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
      if (items && items.length) {
        if (!spotlight) spotlight = items.find(x => x.cover && x.synopsis) || items[0];
        railMap[idx] = { title: job.title, sub: job.sub, items };
        emitSnapshot();
      }
    }));

    return emitSnapshot();
  }

  async function searchCatalog({ mode = 'all', query = '', genreId = 'all', adultMode = 'safe', source = 'all' }) {
    const tasks = [];
    const tagObj = MANGADEX_GENRES.find(g => g.id === genreId);

    if (mode === 'all' || mode === 'manga' || mode === 'manhwa' || mode === 'adult') {
      const effectiveAdult = mode === 'adult' ? 'adult' : adultMode;
      const langs = mode === 'manhwa' ? ['ko'] : (mode === 'manga' ? ['ja', 'zh'] : []);
      if (source === 'all' || source === 'mangadex') {
        tasks.push(queryMangaDex({ langs, query, genreId, adultMode: effectiveAdult, order: query.trim() ? 'relevance' : 'followedCount', limit: 20 }));
      }
      if (source === 'all' || source === 'weebcentral') {
        const wcType = mode === 'manhwa' ? 'Manhwa' : (mode === 'manga' ? 'Manga' : '');
        tasks.push(queryWeebCentral({ type: wcType, query, genreTag: tagObj?.wc || '', adultMode: effectiveAdult, limit: 16 }));
      }
    }
    if (mode === 'all' || mode === 'comics') {
      if (source === 'all' || source === 'archive') {
        tasks.push(queryArchiveComics({ query, genre: genreId, rows: mode === 'comics' ? 20 : 10 }));
      }
      if (source === 'all' || source === 'weebcentral') {
        tasks.push(queryWeebCentral({ type: 'OEL', query, adultMode, limit: 10 }));
      }
    }
    if (mode === 'ebooks') {
      tasks.push(queryEbooks({ query, topic: genreId }));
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
    return dedupeItems(merged);
  }

  async function fetchTitleDetail(item) {
    if (!item || !item.id) return null;
    if (item.id.startsWith('mdx:')) return await fetchMangaDexDetail(item.id.slice(4));
    if (item.id.startsWith('wc:')) return await fetchWeebCentralDetail(item.id.slice(3));
    if (item.id.startsWith('ia:')) return await fetchArchiveComicDetail(item.id.slice(3));
    if (item.id.startsWith('gb:')) return await fetchGutendexDetail(item.id.slice(3));
    if (item.id.startsWith('search:')) {
      const langs = item.mode === 'manhwa' ? ['ko'] : [];
      const [mdxMatches, wcMatches] = await Promise.allSettled([
        queryMangaDex({ langs, query: item.rawId, adultMode: 'all', limit: 3 }),
        queryWeebCentral({ query: item.rawId, adultMode: 'all', limit: 3 })
      ]);
      const firstMdx = mdxMatches.status === 'fulfilled' ? mdxMatches.value[0] : null;
      const firstWc = wcMatches.status === 'fulfilled' ? wcMatches.value[0] : null;
      const best = firstMdx || firstWc;
      if (best) return await fetchTitleDetail(best);
    }
    return { item, chapters: [], downloads: [] };
  }

  async function fetchChapterPages(chapter, quality = 'original') {
    if (!chapter || !chapter.id) return [];
    if (chapter.id.startsWith('mdxch:')) return await fetchMangaDexPages(chapter.id.slice(6), quality);
    if (chapter.id.startsWith('wcch:')) return await fetchWeebCentralPages(chapter.id.slice(5));
    if (chapter.id.startsWith('iach:')) return buildArchiveComicPages(chapter.id.slice(5), quality);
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
    ADULT_GENRES,
    COMIC_GENRES,
    EBOOK_GENRES,
    fetchDiscoverFeed,
    searchCatalog,
    fetchTitleDetail,
    fetchChapterPages,
    fetchEbookContent,
    fetchRecommendationsForItem
  };
})();
