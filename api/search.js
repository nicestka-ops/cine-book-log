const ANILIST_URL = 'https://graphql.anilist.co';
const WIKIDATA_API_URL = 'https://www.wikidata.org/w/api.php';
const WIKIDATA_SPARQL_URL = 'https://query.wikidata.org/sparql';
const JAWIKI_API_URL = 'https://ja.wikipedia.org/w/api.php';

const COMMON_HEADERS = {
  'User-Agent': 'CineBookLogApp/2.0 (https://cine-book-log.vercel.app)',
  Accept: 'application/json',
};

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatYmd(year, month, day) {
  if (!year) return '';
  const m = month ? pad2(month) : '01';
  const d = day ? pad2(day) : '01';
  return `${year}-${m}-${d}`;
}

function resizeImdbPoster(rawUrl) {
  if (!rawUrl) return '';
  return rawUrl.replace(/\._V1_.*?\.(jpg|jpeg|png|webp)$/i, '._V1_QL85_UX600_.$1');
}

function stripHtml(text) {
  if (!text) return '';
  return text.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

function truncateCleanly(text, targetLen = 1000) {
  if (!text) return '';
  const cleaned = text.replace(/\n{3,}/g, '\n\n').trim();
  if (cleaned.length <= targetLen + 60) return cleaned;
  const slice = cleaned.slice(0, targetLen + 60);
  const lastPeriod = slice.lastIndexOf('。');
  if (lastPeriod >= Math.max(40, Math.floor(targetLen * 0.55))) {
    return slice.slice(0, lastPeriod + 1);
  }
  return cleaned.slice(0, targetLen).trim() + '…';
}

/**
 * 複数シーズン（第1期・第2期、第一部・第二部、Season 1・2、第1章・第2章など）がある場合に
 * 片方に文字数が偏らないよう、各パートへ均等に文字数を配分して約1000文字に整形する
 */
function balanceMultiSectionText(rawSection, totalTargetLen = 1000) {
  const normalized = rawSection
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^====\s*(.+?)\s*====$/gm, '=== $1 ===')
    .trim();
  if (!normalized) return '';

  // 1) Wikipediaの === サブ見出し === で分割
  const subHeadingRegex = /^===\s*(.+?)\s*===$/gm;
  let matches = [...normalized.matchAll(subHeadingRegex)];

  // 2) === が無い場合でも、「第一部...」「第二部...」「第1期...」「第2期...」の単独行見出しを検出
  if (matches.length <= 1) {
    const plainPartRegex =
      /^(?:第[一二三四五六七八九十0-9０-９]+(?:部|期|章|シーズン)|Season\s*\d+|Part\s*\d+)(?:[「『（(].*?[」』）)])?$/gm;
    const plainMatches = [...normalized.matchAll(plainPartRegex)];
    if (plainMatches.length >= 2) {
      matches = plainMatches.map((m) => {
        const arr = [m[0], m[0]];
        arr.index = m.index;
        return arr;
      });
    }
  }

  if (matches.length <= 1) {
    const plain = normalized.replace(/^===\s*(.+?)\s*===$/gm, '【$1】').trim();
    return truncateCleanly(plain, totalTargetLen);
  }

  const parts = [];
  const preamble = normalized.slice(0, matches[0].index).trim();
  for (let i = 0; i < matches.length; i++) {
    const headingTitle = matches[i][1].replace(/^=+\s*|\s*=+$/g, '').trim();
    const startIdx = matches[i].index + matches[i][0].length;
    const endIdx = i + 1 < matches.length ? matches[i + 1].index : normalized.length;
    const body = normalized
      .slice(startIdx, endIdx)
      .replace(/^===\s*(.+?)\s*===$/gm, '【$1】')
      .trim();
    if (body) {
      parts.push({ heading: `【${headingTitle}】`, body });
    }
  }

  if (parts.length <= 1) {
    const plain = normalized.replace(/^===\s*(.+?)\s*===$/gm, '【$1】').trim();
    return truncateCleanly(plain, totalTargetLen);
  }

  const preambleLen = preamble ? Math.min(preamble.length, 100) : 0;
  const available = Math.max(300, totalTargetLen - preambleLen);
  const perPartBudget = Math.max(60, Math.floor(available / parts.length));

  const balanced = parts.map((p) => `${p.heading}\n${truncateCleanly(p.body, perPartBudget)}`);
  if (preamble) {
    return `${truncateCleanly(preamble, 100)}\n\n${balanced.join('\n\n')}`;
  }
  return balanced.join('\n\n');
}

/**
 * 日本語Wikipediaの全文テキストから「概要（導入部）」と「あらすじ（ネタバレあり・均等配分約1000文字）」を抽出する
 */
function parseJaWikiArticle(fullText) {
  if (!fullText) return { overview: '', synopsis: '', isDisambiguation: false };
  const text = fullText.trim();
  const firstHeadingIdx = text.search(/^==\s*[^=]+?\s*==$/m);
  const overview = (firstHeadingIdx >= 0 ? text.slice(0, firstHeadingIdx) : text).trim();

  const isDisambiguation =
    overview.length < 140 &&
    (overview.includes('曖昧さ回避') ||
      overview.includes('以下を指す') ||
      overview.includes('以下のいずれか') ||
      text.includes('{{aimai}}'));

  if (isDisambiguation) {
    return { overview: '', synopsis: '', isDisambiguation: true };
  }

  // あらすじ・ストーリーセクションを探す（部分一致も含む）
  const sectionRegex =
    /^={2,3}\s*[^=\n]*(?:あらすじ|ストーリー|物語|プロット)[^=\n]*\s*={2,3}$/m;
  let match = sectionRegex.exec(text);

  // あらすじ見出しが無い場合は「内容」「概要」などを補助チェック
  if (!match) {
    const fallbackSectionRegex = /^={2,3}\s*(?:内容|作品内容)\s*={2,3}$/m;
    match = fallbackSectionRegex.exec(text);
  }

  let synopsis = '';
  if (match) {
    const afterHeading = text.slice(match.index + match[0].length).trim();
    const nextMainHeading = afterHeading.search(/^==(?!=)\s*[^=]+?\s*==(?!=)$/m);
    const rawSection =
      nextMainHeading >= 0 ? afterHeading.slice(0, nextMainHeading) : afterHeading;
    synopsis = balanceMultiSectionText(rawSection, 1000);
  }

  return {
    overview: truncateCleanly(overview, 400),
    synopsis,
    isDisambiguation: false,
  };
}

function extractDatesFromJaOverview(overview, category) {
  if (!overview) return { releaseDate: '', endDate: '' };

  if (category === 'drama' || category === 'anime') {
    const periodMatch = overview.match(
      /(\d{4})年(\d{1,2})月(\d{1,2})日から(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日まで/
    );
    if (periodMatch) {
      const startY = periodMatch[1];
      const startM = pad2(periodMatch[2]);
      const startD = pad2(periodMatch[3]);
      const endY = periodMatch[4] || startY;
      const endM = pad2(periodMatch[5]);
      const endD = pad2(periodMatch[6]);
      return {
        releaseDate: `${startY}-${startM}-${startD}`,
        endDate: `${endY}-${endM}-${endD}`,
      };
    }
  }

  if (category === 'movie') {
    const movieJpMatch = overview.match(/(\d{4})年(\d{1,2})月(\d{1,2})日(?:に)?公開/);
    if (movieJpMatch) {
      return {
        releaseDate: `${movieJpMatch[1]}-${pad2(movieJpMatch[2])}-${pad2(movieJpMatch[3])}`,
        endDate: '',
      };
    }
  }

  return { releaseDate: '', endDate: '' };
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJaWikiArticles(titles) {
  const unique = [...new Set(titles.filter(Boolean))].slice(0, 12);
  const map = new Map();
  if (unique.length === 0) return map;

  try {
    const url =
      `${JAWIKI_API_URL}?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=` +
      encodeURIComponent(unique.join('|'));
    const json = await fetchJsonWithTimeout(url, { headers: COMMON_HEADERS }, 4500);
    const redirects = new Map();
    for (const r of json.query?.redirects || []) {
      redirects.set(r.to, r.from);
    }
    for (const page of Object.values(json.query?.pages || {})) {
      if (page.title && page.extract) {
        const parsed = parseJaWikiArticle(page.extract);
        map.set(page.title, parsed);
        const origFrom = redirects.get(page.title);
        if (origFrom) map.set(origFrom, parsed);
      }
    }
  } catch {
    // ignore optional Wikipedia enrichment timeout
  }
  return map;
}

async function searchAnime(query) {
  const gql = `
    query ($search: String) {
      Page(page: 1, perPage: 10) {
        media(search: $search, type: ANIME, isAdult: false) {
          id
          format
          title { native romaji english }
          startDate { year month day }
          endDate { year month day }
          description(asHtml: false)
          coverImage { extraLarge large }
          studios(isMain: true) { nodes { name } }
        }
      }
    }
  `;

  const json = await fetchJsonWithTimeout(
    ANILIST_URL,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': COMMON_HEADERS['User-Agent'],
      },
      body: JSON.stringify({ query: gql, variables: { search: query } }),
    },
    5000
  );

  const mediaList = json.data?.Page?.media || [];
  const nativeTitles = mediaList.map((m) => m.title?.native).filter(Boolean);
  const wikiMap = await fetchJaWikiArticles(nativeTitles);

  return mediaList.map((m) => {
    const nativeTitle = m.title?.native || m.title?.romaji || m.title?.english || '無題';
    const studio = m.studios?.nodes?.[0]?.name || '';
    const subtitle = [studio, m.title?.english || m.title?.romaji]
      .filter((v) => v && v !== nativeTitle)
      .slice(0, 1)
      .join(' / ');
    const releaseDate = formatYmd(m.startDate?.year, m.startDate?.month, m.startDate?.day);
    const endDate = formatYmd(m.endDate?.year, m.endDate?.month, m.endDate?.day);
    const wiki = wikiMap.get(nativeTitle);
    const overview = wiki?.overview || stripHtml(m.description) || '';
    const synopsis = wiki?.synopsis || '';

    return {
      externalId: `anilist-anime-${m.id}`,
      category: 'anime',
      title: nativeTitle,
      subtitle: subtitle || undefined,
      posterUrl: m.coverImage?.extraLarge || m.coverImage?.large || '',
      releaseDate,
      endDate,
      year: m.startDate?.year ? String(m.startDate.year) : '',
      overview,
      synopsis,
      source: 'tmdb',
    };
  });
}

async function fetchImdbById(imdbId) {
  try {
    const url = `https://v3.sg.media-imdb.com/suggestion/t/${encodeURIComponent(imdbId)}.json`;
    const json = await fetchJsonWithTimeout(
      url,
      {
        headers: {
          'Accept-Language': 'ja-JP,ja;q=0.9',
          'User-Agent': 'Mozilla/5.0',
        },
      },
      3000
    );
    return (json.d || []).find((it) => it.id === imdbId) || null;
  } catch {
    return null;
  }
}

async function searchWikidataJapaneseImdbIds(query) {
  try {
    const searchUrl =
      `${WIKIDATA_API_URL}?action=wbsearchentities&search=` +
      encodeURIComponent(query) +
      `&language=ja&limit=6&format=json`;
    const searchJson = await fetchJsonWithTimeout(searchUrl, { headers: COMMON_HEADERS }, 3000);
    const qIds = (searchJson.search || []).map((s) => s.id).filter(Boolean);
    if (qIds.length === 0) return [];

    const entUrl =
      `${WIKIDATA_API_URL}?action=wbgetentities&ids=` +
      encodeURIComponent(qIds.join('|')) +
      `&props=claims&format=json`;
    const entJson = await fetchJsonWithTimeout(entUrl, { headers: COMMON_HEADERS }, 3000);
    const imdbIds = [];
    for (const qId of qIds) {
      const imdb = entJson.entities?.[qId]?.claims?.P345?.[0]?.mainsnak?.datavalue?.value;
      if (typeof imdb === 'string' && imdb.startsWith('tt')) {
        imdbIds.push(imdb);
      }
    }
    return [...new Set(imdbIds)];
  } catch {
    return [];
  }
}

async function searchMovieOrDrama(category, query) {
  const sugUrl = `https://v3.sg.media-imdb.com/suggestion/x/${encodeURIComponent(query)}.json`;

  const [sugJson, extraImdbIds] = await Promise.all([
    fetchJsonWithTimeout(
      sugUrl,
      {
        headers: {
          'Accept-Language': 'ja-JP,ja;q=0.9',
          'User-Agent': 'Mozilla/5.0',
        },
      },
      4000
    ).catch(() => ({ d: [] })),
    searchWikidataJapaneseImdbIds(query),
  ]);

  const matchesCategory = (item) => {
    if (!item || !item.id || !item.id.startsWith('tt')) return false;
    if (category === 'movie') {
      return item.qid === 'movie' || item.qid === 'tvMovie' || item.qid === 'short';
    }
    return item.qid === 'tvSeries' || item.qid === 'tvMiniSeries';
  };

  const directItems = (sugJson.d || []).filter(matchesCategory);
  const seenIds = new Set(directItems.map((i) => i.id));

  const missingIds = extraImdbIds.filter((id) => !seenIds.has(id)).slice(0, 4);
  if (missingIds.length > 0) {
    const lookedUp = await Promise.all(missingIds.map((id) => fetchImdbById(id)));
    for (const item of lookedUp) {
      if (matchesCategory(item) && !seenIds.has(item.id)) {
        seenIds.add(item.id);
        directItems.unshift(item);
      }
    }
  }

  const rawItems = directItems.slice(0, 10);
  if (rawItems.length === 0) return [];

  const imdbValues = rawItems.map((it) => `"${it.id}"`).join(' ');
  const wdMap = new Map();

  try {
    const sparql = `
      SELECT ?imdb ?jaLabel ?jawikiTitle ?pubDate ?startDate ?endDate WHERE {
        VALUES ?imdb { ${imdbValues} }
        ?item wdt:P345 ?imdb .
        OPTIONAL { ?item rdfs:label ?jaLabel FILTER(LANG(?jaLabel) = "ja") }
        OPTIONAL { ?jawiki schema:about ?item ; schema:isPartOf <https://ja.wikipedia.org/> ; schema:name ?jawikiTitle }
        OPTIONAL { ?item wdt:P577 ?pubDate }
        OPTIONAL { ?item wdt:P580 ?startDate }
        OPTIONAL { ?item wdt:P582 ?endDate }
      }
    `;
    const wdJson = await fetchJsonWithTimeout(
      `${WIKIDATA_SPARQL_URL}?format=json&query=${encodeURIComponent(sparql)}`,
      {
        headers: {
          'User-Agent': COMMON_HEADERS['User-Agent'],
          Accept: 'application/sparql-results+json',
        },
      },
      4000
    );

    for (const b of wdJson.results?.bindings || []) {
      const id = b.imdb?.value;
      if (!id) continue;
      const prev = wdMap.get(id) || {};
      wdMap.set(id, {
        jaLabel: prev.jaLabel || b.jaLabel?.value,
        jawikiTitle: prev.jawikiTitle || b.jawikiTitle?.value,
        pubDate: prev.pubDate || b.pubDate?.value?.slice(0, 10),
        startDate: prev.startDate || b.startDate?.value?.slice(0, 10),
        endDate: prev.endDate || b.endDate?.value?.slice(0, 10),
      });
    }
  } catch {
    // ignore
  }

  const wikiTitles = [...wdMap.values()].map((v) => v.jawikiTitle).filter(Boolean);
  const wikiArticleMap = await fetchJaWikiArticles(wikiTitles);

  return rawItems.map((it) => {
    const wd = wdMap.get(it.id) || {};
    const cleanWikiTitle = wd.jawikiTitle ? wd.jawikiTitle.replace(/\s*\(.*?\)$/, '') : '';
    const jaTitle = wd.jaLabel || cleanWikiTitle || it.l || '無題';
    const wiki = (wd.jawikiTitle && wikiArticleMap.get(wd.jawikiTitle)) || {
      overview: '',
      synopsis: '',
    };
    const extracted = extractDatesFromJaOverview(wiki.overview, category);

    const releaseDate =
      category === 'drama'
        ? extracted.releaseDate || wd.startDate || wd.pubDate || (it.y ? `${it.y}-01-01` : '')
        : extracted.releaseDate || wd.pubDate || wd.startDate || (it.y ? `${it.y}-01-01` : '');

    const endDate = category === 'drama' ? extracted.endDate || wd.endDate || '' : '';

    const posterUrl = resizeImdbPoster(it.i?.imageUrl || '');
    const subtitleParts = [];
    if (it.l && it.l !== jaTitle) subtitleParts.push(it.l);
    if (it.s) subtitleParts.push(it.s);

    return {
      externalId: `imdb-${category}-${it.id}`,
      category,
      title: jaTitle,
      subtitle: subtitleParts.join(' / ') || undefined,
      posterUrl,
      releaseDate,
      endDate,
      year: it.y ? String(it.y) : releaseDate.slice(0, 4),
      overview: wiki.overview,
      synopsis: wiki.synopsis,
      source: 'tmdb',
    };
  });
}

const CATEGORY_WIKI_SUFFIXES = {
  movie: ['(映画)', '映画'],
  drama: ['(テレビドラマ)', 'テレビドラマ', 'ドラマ'],
  anime: ['(アニメ)', 'アニメ'],
  novel: ['(小説)', '(漫画)', '小説'],
};

/**
 * 単一タイトルの日本語Wikipediaから「概要」「あらすじ（ネタバレあり均等配分約1000文字）」を取得
 * 曖昧さ回避ページに当たった場合はカテゴリーに応じた記事（(映画)/(テレビドラマ)/(アニメ)/(小説)）を自動再検索する
 */
export async function lookupJaSynopsisByTitle(title, mediaCategory = '') {
  const clean = (title || '').trim();
  if (!clean) return { overview: '', synopsis: '' };

  const suffixes = CATEGORY_WIKI_SUFFIXES[mediaCategory] || ['(映画)', '(アニメ)', '(小説)', '(漫画)'];
  const candidateTitles = [
    clean,
    ...suffixes.filter((s) => s.startsWith('(')).map((s) => `${clean} ${s}`),
  ];

  const batchMap = await fetchJaWikiArticles(candidateTitles);
  const direct = batchMap.get(clean);
  if (direct && !direct.isDisambiguation && direct.synopsis) {
    return { overview: direct.overview, synopsis: direct.synopsis };
  }

  for (const t of candidateTitles.slice(1)) {
    const f = batchMap.get(t);
    if (f && !f.isDisambiguation && (f.synopsis || f.overview)) {
      return {
        overview: f.overview || (direct && direct.overview.length >= 100 ? direct.overview : ''),
        synopsis: f.synopsis || '',
      };
    }
  }

  if (direct && !direct.isDisambiguation && direct.overview.length >= 120) {
    return { overview: direct.overview, synopsis: '' };
  }

  // 直接一致・サフィックス一致がヒットしない場合は Wikipedia 検索APIで最有力記事を取得
  const searchTerms = mediaCategory
    ? [`${clean} ${suffixes[1] || ''}`.trim(), clean]
    : [clean];

  for (const term of searchTerms) {
    try {
      const searchUrl =
        `${JAWIKI_API_URL}?action=query&list=search&srsearch=${encodeURIComponent(term)}&srlimit=4&format=json`;
      const searchJson = await fetchJsonWithTimeout(searchUrl, { headers: COMMON_HEADERS }, 3500);
      const titles = (searchJson.query?.search || []).map((s) => s.title).filter(Boolean);
      if (titles.length > 0) {
        const m2 = await fetchJaWikiArticles(titles);
        for (const t of titles) {
          const item = m2.get(t);
          if (item && !item.isDisambiguation && (item.synopsis || item.overview)) {
            return { overview: item.overview, synopsis: item.synopsis };
          }
        }
      }
    } catch {
      // ignore
    }
  }

  return { overview: '', synopsis: '' };
}

export async function handleMediaSearchRequest(category, query, mediaCategory = '') {
  const trimmed = (query || '').trim();
  if (!trimmed) {
    return { candidates: [], providerLabel: 'メディア検索API' };
  }

  if (category === 'synopsis') {
    const res = await lookupJaSynopsisByTitle(trimmed, mediaCategory);
    return { ...res, candidates: [], providerLabel: 'Wikipedia JP' };
  }

  if (category === 'anime') {
    const candidates = await searchAnime(trimmed);
    return {
      candidates,
      providerLabel: 'AniList + Wikipedia JP (実物画像・放映期間・概要・あらすじ)',
    };
  }

  if (category === 'movie' || category === 'drama') {
    const candidates = await searchMovieOrDrama(category, trimmed);
    return {
      candidates,
      providerLabel: 'IMDb + Wikidata/Wikipedia JP (実物ポスター・概要・あらすじ)',
    };
  }

  return { candidates: [], providerLabel: 'メディア検索API' };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');

  const category = String(req.query?.category || 'movie');
  const q = String(req.query?.q || '');
  const mediaCategory = String(req.query?.mediaCategory || '');

  try {
    const result = await handleMediaSearchRequest(category, q, mediaCategory);
    return res.status(200).json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : '検索中にエラーが発生しました';
    return res.status(500).json({
      candidates: [],
      providerLabel: 'メディア検索API',
      errorMessage: message,
    });
  }
}
