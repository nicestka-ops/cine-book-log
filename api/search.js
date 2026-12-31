// Lightweight multi-source media search & AI synopsis polisher (0 extra npm deps, 0 KB client overhead)
const ANILIST_URL = 'https://graphql.anilist.co';
const WIKIDATA_API_URL = 'https://www.wikidata.org/w/api.php';
const WIKIDATA_SPARQL_URL = 'https://query.wikidata.org/sparql';
const JAWIKI_API_URL = 'https://ja.wikipedia.org/w/api.php';
const ENWIKI_API_URL = 'https://en.wikipedia.org/w/api.php';
const GOOGLE_BOOKS_URL = 'https://www.googleapis.com/books/v1/volumes';
const ITUNES_URL = 'https://itunes.apple.com/search';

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
 * テキストが予算文字数を超える場合、冒頭だけで途中切れしないよう
 * 「冒頭（導入）」と「末尾（結末・展開）」をバランスよく抽出する
 */
function summarizeHeadAndTail(text, targetLen = 1000) {
  if (!text) return '';
  const cleaned = text.replace(/\n{3,}/g, '\n\n').trim();
  if (cleaned.length <= targetLen + 60) return cleaned;

  const sentences = cleaned.split(/(?<=。)/).map((s) => s.trim()).filter(Boolean);
  if (sentences.length <= 2) {
    return truncateCleanly(cleaned, targetLen);
  }

  const headBudget = Math.floor(targetLen * 0.56);
  const tailBudget = targetLen - headBudget - 6;

  let head = '';
  let headIdx = 0;
  while (headIdx < sentences.length && (head + sentences[headIdx]).length <= headBudget) {
    head += sentences[headIdx];
    headIdx++;
  }
  if (!head) {
    head = truncateCleanly(sentences[0], headBudget);
    headIdx = 1;
  }

  let tail = '';
  let tailIdx = sentences.length - 1;
  while (tailIdx >= headIdx && (sentences[tailIdx] + tail).length <= tailBudget) {
    tail = sentences[tailIdx] + tail;
    tailIdx--;
  }

  if (!tail) return head;
  if (tailIdx < headIdx) return `${head}${tail}`;
  return `${head}\n……${tail}`;
}

function balanceMultiSectionText(rawSection, totalTargetLen = 1000) {
  const normalized = rawSection
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^====\s*(.+?)\s*====$/gm, '=== $1 ===')
    .trim();
  if (!normalized) return '';

  const subHeadingRegex = /^===\s*(.+?)\s*===$/gm;
  let matches = [...normalized.matchAll(subHeadingRegex)];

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
    return summarizeHeadAndTail(plain, totalTargetLen);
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
    return summarizeHeadAndTail(plain, totalTargetLen);
  }

  const preambleLen = preamble ? Math.min(preamble.length, 100) : 0;
  const available = Math.max(300, totalTargetLen - preambleLen);
  const perPartBudget = Math.max(60, Math.floor(available / parts.length));

  const balanced = parts.map((p) => `${p.heading}\n${summarizeHeadAndTail(p.body, perPartBudget)}`);
  if (preamble) {
    return `${truncateCleanly(preamble, 100)}\n\n${balanced.join('\n\n')}`;
  }
  return balanced.join('\n\n');
}

function normalizeTitleForMatch(str) {
  return (str || '')
    .replace(/\s*[\(（][^\)）]*[\)）]\s*$/g, '')
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (s) => String.fromCharCode(s.charCodeAt(0) - 0xfee0))
    .toLowerCase()
    .replace(/[\s・:：\-－―ー!！?？'"「」『』.,、。/／]+/g, '');
}

function isRelevantWikiTitle(wikiTitle, queryTitle) {
  const w = normalizeTitleForMatch(wikiTitle);
  const q = normalizeTitleForMatch(queryTitle);
  if (!w || !q) return false;
  if (w === q || w.includes(q) || q.includes(w)) return true;

  // トークン単位での一致チェック（例: "Vivant 25" vs "VIVANT"）
  const qTokens = (queryTitle || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !/^\d+$/.test(t));
  if (qTokens.length === 0) return false;
  return qTokens.some((t) => w.includes(t));
}

function isPersonOrNonMediaWiki(overview) {
  if (!overview) return false;
  const firstSentence = overview.split('。')[0] || overview.slice(0, 180);
  const hasMediaWord =
    /(?:映画|テレビドラマ|ドラマ|アニメ|小説|漫画|ライトノベル|作品|連載|放送|公開|出版|シリーズ)/.test(
      firstSentence
    );
  if (hasMediaWord) return false;

  const isNonMedia =
    /は、.{0,28}?(?:女優|俳優|男性俳優|女性俳優|タレント|声優|歌手|アイドル|お笑い芸人|お笑いタレント|芸人|漫画家|小説家|作家|ライトノベル作家|映画監督|演出家|脚本家|写真家|ファッションモデル|モデル|ミュージシャン|アーティスト|アナウンサー|実業家|起業家|創業者|共同創業者|発明家|科学者|学者|研究者|政治家|プロデューサー|YouTuber|スポーツ選手|野球選手|サッカー選手|企業|株式会社|自治体|大学|駅)/.test(
      firstSentence
    ) ||
    /(?:日本の?(?:女優|俳優|タレント|声優|歌手|漫画家|小説家|映画監督|脚本家|写真家|お笑いコンビ|企業|市|町|村)|の(?:シングル|アルバム|楽曲))/.test(
      firstSentence
    );
  return isNonMedia;
}

function extractBaseTitle(title) {
  const cleaned = (title || '').trim();
  const stripped = cleaned
    .replace(/\s*[\(（]\d{4}[\)）]\s*$/g, '')
    .replace(/\s+\d{1,4}\s*$/g, '')
    .replace(/\s*[:：\-－―〜]\s*[^:：\-－―〜]{2,}$/g, '')
    .trim();
  return stripped && stripped !== cleaned && stripped.length >= 2 ? stripped : '';
}

const CATEGORY_SECTION_CONFIG = {
  movie: {
    mainHeading: /^==\s*(?:映画|劇場版|実写映画|アニメ映画|劇場アニメ)(?:\s*[（(][^）)]*[）)])?\s*==$/m,
    subSynopsis: /^={2,4}\s*(?:あらすじ|ストーリー|物語|プロット)\s*[（(](?:映画版|劇場版|映画)[）)]\s*={2,4}$/m,
    overviewKeywords: /(?:日本の)?(?:映画|劇場版|アニメーション映画|公開)/,
    bracketTag: /\((?:映画|劇場版)\)/,
  },
  drama: {
    mainHeading: /^==\s*(?:テレビドラマ|実写ドラマ|ドラマ)(?:\s*[（(][^）)]*[）)])?\s*==$/m,
    subSynopsis: /^={2,4}\s*(?:あらすじ|ストーリー|物語|プロット)\s*[（(](?:テレビドラマ|ドラマ版|ドラマ)[）)]\s*={2,4}$/m,
    overviewKeywords: /(?:テレビドラマ|ドラマ|放送)/,
    bracketTag: /\((?:テレビドラマ|ドラマ)\)/,
  },
  anime: {
    mainHeading: /^==\s*(?:テレビアニメ|アニメ|Webアニメ|OVA)(?:\s*[（(][^）)]*[）)])?\s*==$/m,
    subSynopsis: /^={2,4}\s*(?:あらすじ|ストーリー|物語|プロット)\s*[（(](?:テレビアニメ|アニメ版|アニメ)[）)]\s*={2,4}$/m,
    overviewKeywords: /(?:テレビアニメ|アニメ|アニメーション|放送)/,
    bracketTag: /\((?:アニメ|テレビアニメ)\)/,
  },
  novel: {
    mainHeading: /^==\s*(?:小説|小説版|ノベライズ)(?:\s*[（(][^）)]*[）)])?\s*==$/m,
    subSynopsis: /^={2,4}\s*(?:あらすじ|ストーリー|物語|プロット)\s*[（(](?:小説版|小説)[）)]\s*={2,4}$/m,
    overviewKeywords: /(?:日本の)?(?:小説|ライトノベル|漫画|出版|連載|刊行)/,
    bracketTag: /\((?:小説|ライトノベル|漫画)\)/,
  },
};

function parseJaWikiArticle(fullText, mediaCategory = '') {
  if (!fullText) return { overview: '', synopsis: '', isDisambiguation: false, isPerson: false };
  const text = fullText.trim();
  const firstHeadingIdx = text.search(/^==\s*[^=]+?\s*==$/m);
  let overview = (firstHeadingIdx >= 0 ? text.slice(0, firstHeadingIdx) : text).trim();

  const isDisambiguation =
    overview.length < 140 &&
    (overview.includes('曖昧さ回避') ||
      overview.includes('以下を指す') ||
      overview.includes('以下のいずれか') ||
      text.includes('{{aimai}}'));

  if (isDisambiguation) {
    return { overview: '', synopsis: '', isDisambiguation: true, isPerson: false };
  }

  const isPerson = isPersonOrNonMediaWiki(overview);
  const catCfg = CATEGORY_SECTION_CONFIG[mediaCategory];

  let categorySectionText = '';
  if (catCfg) {
    const catMainMatch = catCfg.mainHeading.exec(text);
    if (catMainMatch) {
      const afterCatHeading = text.slice(catMainMatch.index + catMainMatch[0].length).trim();
      const nextMainHeading = afterCatHeading.search(/^==(?!=)\s*[^=]+?\s*==(?!=)$/m);
      categorySectionText =
        nextMainHeading >= 0
          ? afterCatHeading.slice(0, nextMainHeading).trim()
          : afterCatHeading.trim();

      const firstSubInCat = categorySectionText.search(/^===\s*[^=]+?\s*===$/m);
      const catIntro = (
        firstSubInCat >= 0 ? categorySectionText.slice(0, firstSubInCat) : categorySectionText
      ).trim();

      // 記事冒頭が別メディア（例: ドラマや原作漫画）で、対象カテゴリー専用セクションに十分な概要がある場合のみ上書き
      const introFirstSentence = overview.split('。')[0] || '';
      const alreadyMatchesCategory = catCfg.overviewKeywords.test(introFirstSentence);
      if (catIntro.length >= 30 && (!alreadyMatchesCategory || mediaCategory === 'movie')) {
        overview = catIntro;
      }
    }
  }

  let match = null;
  let searchBaseText = text;
  if (catCfg) {
    match = catCfg.subSynopsis.exec(text);
    if (!match && categorySectionText) {
      const inCatSectionRegex =
        /^={3,4}\s*[^=\n]*(?:あらすじ|ストーリー|物語|プロット)[^=\n]*\s*={3,4}$/m;
      const subMatch = inCatSectionRegex.exec(categorySectionText);
      if (subMatch) {
        match = subMatch;
        searchBaseText = categorySectionText;
      }
    }
  }

  if (!match) {
    const sectionRegex =
      /^={2,3}\s*[^=\n]*(?:あらすじ|ストーリー|物語|プロット)[^=\n]*\s*={2,3}$/m;
    match = sectionRegex.exec(text);
  }

  if (!match) {
    const fallbackSectionRegex = /^={2,3}\s*(?:内容|作品内容)\s*={2,3}$/m;
    match = fallbackSectionRegex.exec(text);
  }

  let synopsis = '';
  let rawSynopsisSection = '';
  if (match) {
    const afterHeading = searchBaseText.slice(match.index + match[0].length).trim();
    const isSubHeading = /^===/.test(match[0]);
    const nextHeadingPattern = isSubHeading
      ? /^={2,3}(?!=)\s*[^=]+?\s*={2,3}(?!=)$/m
      : /^==(?!=)\s*[^=]+?\s*==(?!=)$/m;
    const nextHeading = afterHeading.search(nextHeadingPattern);
    rawSynopsisSection =
      nextHeading >= 0 ? afterHeading.slice(0, nextHeading).trim() : afterHeading.trim();
    synopsis = balanceMultiSectionText(rawSynopsisSection, 1000);
  }

  return {
    overview: truncateCleanly(overview, 400),
    synopsis,
    rawSynopsisSection: rawSynopsisSection.slice(0, 9000),
    isDisambiguation: false,
    isPerson,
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

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 4000) {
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

async function fetchJaWikiArticles(titles, mediaCategory = '') {
  const unique = [...new Set(titles.filter(Boolean))].slice(0, 12);
  const map = new Map();
  if (unique.length === 0) return map;

  try {
    const url =
      `${JAWIKI_API_URL}?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=` +
      encodeURIComponent(unique.join('|'));
    const json = await fetchJsonWithTimeout(url, { headers: COMMON_HEADERS }, 4000);
    const redirects = new Map();
    for (const r of json.query?.redirects || []) {
      redirects.set(r.to, r.from);
    }
    for (const page of Object.values(json.query?.pages || {})) {
      if (page.title && page.extract) {
        const parsed = parseJaWikiArticle(page.extract, mediaCategory);
        map.set(page.title, parsed);
        const origFrom = redirects.get(page.title);
        if (origFrom) map.set(origFrom, parsed);
      }
    }
  } catch {
    // ignore
  }
  return map;
}

/**
 * 補助ソース1: 英語WikipediaのPlot節（日本語Wikiにない作品のあらすじ補完用）
 */
async function fetchEnWikiPlot(title) {
  try {
    const searchUrl =
      `${ENWIKI_API_URL}?action=query&list=search&srsearch=${encodeURIComponent(title)}&srlimit=2&format=json`;
    const sj = await fetchJsonWithTimeout(searchUrl, { headers: COMMON_HEADERS }, 3000);
    const firstTitle = sj.query?.search?.[0]?.title;
    if (!firstTitle) return '';

    const artUrl =
      `${ENWIKI_API_URL}?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=` +
      encodeURIComponent(firstTitle);
    const aj = await fetchJsonWithTimeout(artUrl, { headers: COMMON_HEADERS }, 3000);
    const page = Object.values(aj.query?.pages || {})[0];
    const text = page?.extract || '';
    const plotMatch = /^==\s*(?:Plot|Synopsis|Premise|Story)\s*==$/im.exec(text);
    if (plotMatch) {
      const after = text.slice(plotMatch.index + plotMatch[0].length).trim();
      const next = after.search(/^==(?!=)\s*[^=]+?\s*==(?!=)$/m);
      return (next >= 0 ? after.slice(0, next) : after).slice(0, 2600).trim();
    }
    return text.slice(0, 1200).trim();
  } catch {
    return '';
  }
}

/**
 * 補助ソース2: Google Books / iTunes JP / AniList から補足テキストを取得
 */
async function fetchSecondaryMediaSummary(title, mediaCategory) {
  const snippets = [];

  if (mediaCategory === 'novel') {
    try {
      const gb = await fetchJsonWithTimeout(
        `${GOOGLE_BOOKS_URL}?q=${encodeURIComponent(title)}&maxResults=2&printType=books`,
        { headers: COMMON_HEADERS },
        3000
      );
      const desc = gb.items?.[0]?.volumeInfo?.description;
      if (desc) snippets.push(stripHtml(desc));
    } catch {
      // ignore
    }
    if (snippets.length === 0) {
      try {
        const it = await fetchJsonWithTimeout(
          `${ITUNES_URL}?term=${encodeURIComponent(title)}&country=jp&media=ebook&limit=2`,
          { headers: COMMON_HEADERS },
          3000
        );
        const desc = it.results?.[0]?.description;
        if (desc) snippets.push(stripHtml(desc));
      } catch {
        // ignore
      }
    }
  } else if (mediaCategory === 'anime') {
    try {
      const gql = `query ($search: String) { Page(page: 1, perPage: 1) { media(search: $search, type: ANIME) { description(asHtml: false) } } }`;
      const al = await fetchJsonWithTimeout(
        ANILIST_URL,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ query: gql, variables: { search: title } }),
        },
        3000
      );
      const desc = al.data?.Page?.media?.[0]?.description;
      if (desc) snippets.push(stripHtml(desc));
    } catch {
      // ignore
    }
  }

  return snippets.join('\n').trim();
}

/**
 * 軽量サーバー側AI文章整形（環境変数 GEMINI_API_KEY がある場合のみ実行、軽量REST fetch、失敗時は即フォールバック）
 * - Wikipedia・AniList・Google Books等の複数ソースを統合し、自然な日本語の「概要」と
 *   「あらすじ（ネタバレあり・1部2部や複数シーズンは均等配分で約1000文字）」に仕上げる。
 */
async function polishWithGeminiIfConfigured({ title, mediaCategory, rawSources }) {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;

  const combinedSource = rawSources.filter(Boolean).join('\n\n---\n\n').slice(0, 12000);
  if (!combinedSource) return null;

  const catLabel =
    mediaCategory === 'movie'
      ? '映画'
      : mediaCategory === 'drama'
        ? 'ドラマ'
        : mediaCategory === 'anime'
          ? 'アニメ'
          : '小説・書籍';

  const prompt = `あなたは映画・ドラマ・アニメ・書籍アーカイブの編集者です。
以下の参考情報をもとに、${catLabel}『${title}』について、自然な日本語で以下のJSON形式のみを出力してください（前置き・マークダウン記法不要）。

要件:
1. "overview": 作品全体の概要（ネタバレなし・120〜250文字程度。ジャンル、制作/著者、基本設定を簡潔にまとめる）
2. "synopsis": 作品のあらすじ（ネタバレあり・800〜1000文字程度。結末まで含めた物語の流れを自然な文章でまとめる。もし第1部/第2部やSeason 1/Season 2など複数部・複数シーズンに分かれている場合は、特定の部に偏らず各部へ均等な文字数を配分すること。"overview"と同じ文章にしないこと）

参考情報:
${combinedSource}`;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const json = await fetchJsonWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            responseMimeType: 'application/json',
          },
        }),
      },
      4500
    );

    const text = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(text);
    if (parsed && (parsed.overview || parsed.synopsis)) {
      return {
        overview: String(parsed.overview || '').trim(),
        synopsis: String(parsed.synopsis || '').trim(),
      };
    }
  } catch {
    // Fallback cleanly to deterministic multi-source extractor
  }
  return null;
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
  const wikiMap = await fetchJaWikiArticles(nativeTitles, 'anime');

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
  const wikiArticleMap = await fetchJaWikiArticles(wikiTitles, category);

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

function scoreWikiCandidate(wikiTitle, item, clean, baseTitle, mediaCategory) {
  if (!item || item.isDisambiguation || item.isPerson || (!item.synopsis && !item.overview)) {
    return -1000;
  }
  let score = 0;
  const normWiki = normalizeTitleForMatch(wikiTitle);
  const normClean = normalizeTitleForMatch(clean);
  const normBase = normalizeTitleForMatch(baseTitle);

  if (normWiki && normWiki === normClean) score += 100;
  else if (normBase && normWiki === normBase) score += 65;
  else if (normWiki && normClean && (normWiki.includes(normClean) || normClean.includes(normWiki))) {
    score += 40;
  }

  const catCfg = CATEGORY_SECTION_CONFIG[mediaCategory];
  if (catCfg) {
    if (catCfg.bracketTag.test(wikiTitle)) score += 80;
    if (catCfg.overviewKeywords.test(item.overview || '')) score += 30;
  }

  if (item.synopsis) score += 25;
  if ((item.overview || '').length >= 80) score += 10;
  return score;
}

/**
 * 複数ソース（日本語Wikipedia + 英語Wikipedia + GoogleBooks/iTunes/AniList）を統合し、
 * GEMINI_API_KEY がある場合は生成AIで自然な日本語に整形して「概要」と「あらすじ」を返す
 */
export async function lookupJaSynopsisByTitle(title, mediaCategory = '') {
  const clean = (title || '').trim();
  if (!clean) return { overview: '', synopsis: '' };

  const suffixes = CATEGORY_WIKI_SUFFIXES[mediaCategory] || ['(映画)', '(アニメ)', '(小説)', '(漫画)'];
  const baseTitle = extractBaseTitle(clean);
  const candidateTitles = [
    clean,
    ...suffixes.filter((s) => s.startsWith('(')).map((s) => `${clean} ${s}`),
    ...(baseTitle
      ? [baseTitle, ...suffixes.filter((s) => s.startsWith('(')).map((s) => `${baseTitle} ${s}`)]
      : []),
  ];

  let jaResult = { overview: '', synopsis: '', rawSynopsisSection: '' };

  const batchMap = await fetchJaWikiArticles(candidateTitles, mediaCategory);
  let bestScore = -1;
  for (const t of candidateTitles) {
    const item = batchMap.get(t);
    const sc = scoreWikiCandidate(t, item, clean, baseTitle, mediaCategory);
    if (sc > bestScore) {
      bestScore = sc;
      jaResult = {
        overview: item.overview || '',
        synopsis: item.synopsis || '',
        rawSynopsisSection: item.rawSynopsisSection || '',
      };
    }
  }

  // 日本語Wikipediaで見つからなかった場合のみ検索APIで再取得（人物記事・無関係タイトルを厳格に除外しスコアリングで選定）
  if (!jaResult.synopsis) {
    const searchTerms = [];
    if (mediaCategory) searchTerms.push(`${clean} ${suffixes[1] || ''}`.trim());
    searchTerms.push(clean);
    if (baseTitle) {
      if (mediaCategory) searchTerms.push(`${baseTitle} ${suffixes[1] || ''}`.trim());
      searchTerms.push(baseTitle);
    }

    for (const term of searchTerms) {
      try {
        const searchUrl =
          `${JAWIKI_API_URL}?action=query&list=search&srsearch=${encodeURIComponent(term)}&srlimit=6&format=json`;
        const searchJson = await fetchJsonWithTimeout(searchUrl, { headers: COMMON_HEADERS }, 3000);
        const titles = (searchJson.query?.search || [])
          .map((s) => s.title)
          .filter((t) => Boolean(t) && isRelevantWikiTitle(t, baseTitle || clean));
        if (titles.length > 0) {
          const m2 = await fetchJaWikiArticles(titles, mediaCategory);
          let bestSearchScore = -1;
          let bestSearchItem = null;
          for (const t of titles) {
            const item = m2.get(t);
            const sc = scoreWikiCandidate(t, item, clean, baseTitle, mediaCategory);
            if (sc > bestSearchScore) {
              bestSearchScore = sc;
              bestSearchItem = item;
            }
          }
          if (bestSearchItem) {
            jaResult = {
              overview: jaResult.overview || bestSearchItem.overview,
              synopsis: bestSearchItem.synopsis || jaResult.synopsis,
              rawSynopsisSection: bestSearchItem.rawSynopsisSection || jaResult.rawSynopsisSection,
            };
          }
          if (jaResult.synopsis) break;
        }
      } catch {
        // ignore
      }
    }
  }

  // 他サイト（Google Books / iTunes / AniList / 英語Wikipedia）からの補助情報取得
  const [secondarySnippet, enPlot] = await Promise.all([
    !jaResult.overview || !jaResult.synopsis
      ? fetchSecondaryMediaSummary(clean, mediaCategory)
      : Promise.resolve(''),
    !jaResult.synopsis ? fetchEnWikiPlot(clean) : Promise.resolve(''),
  ]);

  // 生成AI（GEMINI_API_KEY設定時）で全文ソースから自然な日本語の「概要」＆「均等配分あらすじ」に仕上げる
  const aiPolished = await polishWithGeminiIfConfigured({
    title: clean,
    mediaCategory,
    rawSources: [jaResult.overview, jaResult.rawSynopsisSection || jaResult.synopsis, secondarySnippet, enPlot],
  });

  if (aiPolished) {
    return {
      overview: aiPolished.overview || jaResult.overview || truncateCleanly(secondarySnippet, 300),
      synopsis: aiPolished.synopsis || jaResult.synopsis || truncateCleanly(enPlot, 1000),
    };
  }

  const finalOverview = jaResult.overview || truncateCleanly(secondarySnippet, 320);
  const finalSynopsis =
    jaResult.synopsis ||
    (secondarySnippet && secondarySnippet !== finalOverview
      ? truncateCleanly(secondarySnippet, 900)
      : '');

  return {
    overview: finalOverview,
    synopsis: finalSynopsis,
  };
}

export async function handleMediaSearchRequest(category, query, mediaCategory = '') {
  const trimmed = (query || '').trim();
  if (!trimmed) {
    return { candidates: [], providerLabel: 'メディア検索API' };
  }

  if (category === 'synopsis') {
    const res = await lookupJaSynopsisByTitle(trimmed, mediaCategory);
    return { ...res, candidates: [], providerLabel: 'Multi-Source + AI' };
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
