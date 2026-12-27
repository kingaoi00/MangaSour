var Scraper = (function () {
  var baseUrl = 'https://manhuaus.club';
  function ok(data) { return { success: true, data: data }; }
  function fail(e) { return { success: false, error: String(e && e.message ? e.message : e) }; }
  function get(url) {
    return window.HikariBridge.nativeHttpGet(url, JSON.stringify({ 'User-Agent': 'Mozilla/5.0' }));
  }
  function html(url) {
    var r = get(url);
    if (typeof r === 'string') return new DOMParser().parseFromString(r, 'text/html');
    if (r && typeof r.body === 'string') return new DOMParser().parseFromString(r.body, 'text/html');
    if (r && typeof r.data === 'string') return new DOMParser().parseFromString(r.data, 'text/html');
    throw new Error('Unexpected HTTP response');
  }
  function abs(v, from) { try { return new URL(v, from || baseUrl).href; } catch (_) { return v || ''; } }
  function text(el) { return el ? (el.textContent || '').replace(/\\s+/g, ' ').trim() : ''; }
  function parseCards(doc) {
    var found = {}, out = [];
    var cardNodes = doc.querySelectorAll('.c-tabs-item a[href*="/manga/"]');
    if (!cardNodes || !cardNodes.length) cardNodes = doc.querySelectorAll('.page-item-detail a[href*="/manga/"], .bsx a[href*="/manga/"], .manga__item a[href*="/manga/"], a[href*="/manga/"]');
    Array.prototype.forEach.call(cardNodes, function (a) {
      var href = abs(a.getAttribute('href'));
      if (!/\/manga\/[^/]+\//.test(href) || found[href]) return;
      found[href] = true;
      var card = a.closest('.c-tabs-item') || a.parentElement;
      var title = a.getAttribute('title') || text(a);
      var img = card && card.querySelector('img');
      out.push({ title: title, url: href, image: img ? abs(img.getAttribute('data-src') || img.getAttribute('src')) : '', latest: text(card && card.querySelector('.chapter-item a, .latest-chapter a')) });
    });
    return out;
  }
  var homeSections = [
    { id: 'all', label: 'All', options: { section: 'all', page: 1 } },
    { id: 'popular', label: 'Popular', options: { section: 'popular', page: 1 } },
    { id: 'latest', label: 'Latest', options: { section: 'latest', page: 1 } },
    { id: 'newest', label: 'Newest', options: { section: 'newest', page: 1 } },
    { id: 'alphabetical', label: 'A–Z', options: { section: 'alphabetical', page: 1 } },
    { id: 'rating', label: 'Rating', options: { section: 'rating', page: 1 } },
    { id: 'ongoing', label: 'Ongoing', options: { section: 'ongoing', page: 1 } },
    { id: 'completed', label: 'Completed', options: { section: 'completed', page: 1 } },
    { id: 'genre:action', label: 'Action', options: { section: 'genre:action', page: 1 } },
    { id: 'genre:fantasy', label: 'Fantasy', options: { section: 'genre:fantasy', page: 1 } },
    { id: 'genre:adventure', label: 'Adventure', options: { section: 'genre:adventure', page: 1 } },
    { id: 'genre:drama', label: 'Drama', options: { section: 'genre:drama', page: 1 } },
    { id: 'genre:martial-arts', label: 'Martial Arts', options: { section: 'genre:martial-arts', page: 1 } },
    { id: 'genre:shounen', label: 'Shounen', options: { section: 'genre:shounen', page: 1 } },
    { id: 'genre:manhwa', label: 'Manhwa', options: { section: 'genre:manhwa', page: 1 } },
    { id: 'genre:manhua', label: 'Manhua', options: { section: 'genre:manhua', page: 1 } },
    { id: 'genre:comedy', label: 'Comedy', options: { section: 'genre:comedy', page: 1 } },
    { id: 'genre:supernatural', label: 'Supernatural', options: { section: 'genre:supernatural', page: 1 } },
    { id: 'genre:romance', label: 'Romance', options: { section: 'genre:romance', page: 1 } },
    { id: 'genre:historical', label: 'Historical', options: { section: 'genre:historical', page: 1 } },
    { id: 'genre:long-strip', label: 'Long Strip', options: { section: 'genre:long-strip', page: 1 } },
    { id: 'genre:seinen', label: 'Seinen', options: { section: 'genre:seinen', page: 1 } },
    { id: 'genre:harem', label: 'Harem', options: { section: 'genre:harem', page: 1 } },
    { id: 'genre:full-color', label: 'Full Color', options: { section: 'genre:full-color', page: 1 } },
    { id: 'genre:webtoon', label: 'Webtoon', options: { section: 'genre:webtoon', page: 1 } },
    { id: 'genre:manga', label: 'Manga', options: { section: 'genre:manga', page: 1 } },
    { id: 'genre:school-life', label: 'School Life', options: { section: 'genre:school-life', page: 1 } },
    { id: 'genre:mystery', label: 'Mystery', options: { section: 'genre:mystery', page: 1 } },
    { id: 'genre:magic', label: 'Magic', options: { section: 'genre:magic', page: 1 } },
    { id: 'genre:horror', label: 'Horror', options: { section: 'genre:horror', page: 1 } },
    { id: 'genre:sci-fi', label: 'Sci-fi', options: { section: 'genre:sci-fi', page: 1 } },
    { id: 'genre:isekai', label: 'Isekai', options: { section: 'genre:isekai', page: 1 } },
    { id: 'genre:reincarnation', label: 'Reincarnation', options: { section: 'genre:reincarnation', page: 1 } },
    { id: 'genre:slice-of-life', label: 'Slice of Life', options: { section: 'genre:slice-of-life', page: 1 } },
    { id: 'genre:psychological', label: 'Psychological', options: { section: 'genre:psychological', page: 1 } },
    { id: 'genre:web-comic', label: 'Web Comic', options: { section: 'genre:web-comic', page: 1 } },
    { id: 'genre:mangatoon', label: 'mangatoon', options: { section: 'genre:mangatoon', page: 1 } },
    { id: 'genre:tragedy', label: 'Tragedy', options: { section: 'genre:tragedy', page: 1 } },
    { id: 'genre:ecchi', label: 'Ecchi', options: { section: 'genre:ecchi', page: 1 } },
    { id: 'genre:comic', label: 'Comic', options: { section: 'genre:comic', page: 1 } },
    { id: 'genre:adaptation', label: 'Adaptation', options: { section: 'genre:adaptation', page: 1 } },
    { id: 'genre:webtoons', label: 'Webtoons', options: { section: 'genre:webtoons', page: 1 } },
    { id: 'genre:super-power', label: 'Super power', options: { section: 'genre:super-power', page: 1 } },
    { id: 'genre:office-workers', label: 'Office workers', options: { section: 'genre:office-workers', page: 1 } },
    { id: 'genre:cartoon', label: 'Cartoon', options: { section: 'genre:cartoon', page: 1 } },
    { id: 'genre:system', label: 'System', options: { section: 'genre:system', page: 1 } },
    { id: 'genre:mature', label: 'Mature', options: { section: 'genre:mature', page: 1 } },
    { id: 'genre:thriller', label: 'Thriller', options: { section: 'genre:thriller', page: 1 } }
  ];
  function getHomeSections() { return homeSections; }
  function scrapeHome(options) {
    try {
      options = options || {};
      var section = options.section || '';
      var page = Math.max(1, parseInt(options.page, 10) || 1);
      if (!section) { var home = html(baseUrl + '/'); return ok({ contentType: 'manga', items: parseCards(home) }); }
      var sort = { all: 'trending', popular: 'views', latest: 'latest', newest: 'new-manga', alphabetical: 'alphabet', rating: 'rating' };
      var url;
      if (section.indexOf('genre:') === 0) {
        var slug = section.slice(6);
        if (!/^[a-z0-9-]+$/.test(slug) || !homeSections.some(function (s) { return s.id === section; })) throw new Error('Unknown home section');
        url = baseUrl + '/manga-genre/' + slug + (page > 1 ? '/page/' + page : '') + '/';
      } else {
        var status = section === 'ongoing' ? 'ongoing' : (section === 'completed' ? 'completed' : '');
        var order = sort[section] || (status ? 'trending' : '');
        if (!order) throw new Error('Unknown home section');
        url = baseUrl + '/manga/' + (page > 1 ? 'page/' + page + '/' : '') + '?m_orderby=' + encodeURIComponent(order) + (status ? '&status=' + status : '');
      }
      var d = html(url);
      return ok({ contentType: 'manga', items: parseCards(d) });
    } catch (e) { return fail(e); }
  }
  function scrapeSearch(query) {
    try { var q = typeof query === 'string' ? query : (query && (query.query || query.keyword || query.search) || '');
      var d = html(baseUrl + '/?s=' + encodeURIComponent(q) + '&post_type=wp-manga');
      return ok({ contentType: 'manga', items: parseCards(d) });
    } catch (e) { return fail(e); }
  }
  function scrapeDetails(url) {
    try {
      var d = html(abs(url));
      var title = text(d.querySelector('.post-title h1')) || text(d.querySelector('h1'));
      var desc = text(d.querySelector('.description-summary .summary__content, .summary__content, .post-content_item'));
      var image = d.querySelector('.summary_image img, .tab-thumb img');
      var chapters = [];
      Array.prototype.forEach.call(d.querySelectorAll('a[href*="/chapter-"]'), function (a) {
        var href = abs(a.getAttribute('href'));
        if (chapters.some(function (c) { return c.url === href; })) return;
        chapters.push({ title: text(a), url: href });
      });
      return ok({ contentType: 'manga', title: title, url: abs(url), image: image ? abs(image.getAttribute('data-src') || image.getAttribute('src')) : '', description: desc, chapters: chapters });
    } catch (e) { return fail(e); }
  }
  function scrapeChapters(url) {
    var r = scrapeDetails(url);
    return r.success ? ok({ contentType: 'manga', chapters: r.data.chapters }) : r;
  }
  function scrapePages(url) {
    try {
      var d = html(abs(url));
      var pages = [];
      Array.prototype.forEach.call(d.querySelectorAll('.reading-content img.wp-manga-chapter-img'), function (img) {
        var src = img.getAttribute('data-src') || img.getAttribute('src');
        if (src) pages.push({ url: abs(src), image: abs(src), alt: img.getAttribute('alt') || '' });
      });
      return ok({ contentType: 'manga', pages: pages });
    } catch (e) { return fail(e); }
  }
  return { getHomeSections: getHomeSections, scrapeHome: scrapeHome, scrapeSearch: scrapeSearch, scrapeDetails: scrapeDetails, scrapeChapters: scrapeChapters, scrapePages: scrapePages };
})();

/* HIKARI_QUERY_BRIDGE_V1 */
;(function () {
  if (typeof Scraper === "undefined" || !Scraper ||
      typeof Scraper.scrapeHome !== "function" ||
      Scraper.__hikariQueryBridgeWrapped) return;

  var originalScrapeHome = Scraper.scrapeHome;
  Scraper.scrapeHome = function (options, cookies, userAgent) {
    if (options && typeof options === "object" &&
        typeof options.query === "string") {
      var incoming = options;
      var queryOptions = {};
      var parsed = null;
      try { parsed = JSON.parse(incoming.query); } catch (ignored) {}

      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        queryOptions = parsed;
      } else {
        queryOptions.section = incoming.query;
      }

      for (var key in incoming) {
        if (Object.prototype.hasOwnProperty.call(incoming, key) && key !== "query") {
          queryOptions[key] = incoming[key];
        }
      }
      options = queryOptions;
    }
    return originalScrapeHome.call(this, options, cookies, userAgent);
  };
  Scraper.__hikariQueryBridgeWrapped = true;
})();

/* HIKARI_ADVANCED_ENGINE_V1 */
;(function () {
  if (typeof Scraper === "undefined" || !Scraper || Scraper.__hikariAdvancedV1) return;

  var RATING_ONLY_RE = /^(?:10(?:\.0)?|[0-9](?:\.\d{1,2})?)$/;
  var GLUED_RATING_RE = /^(10(?:\.0)?|[0-9]\.\d{1,2})(?=\s*[A-Za-z\u0600-\u06FF])/;
  var JUNK_IMG_PATH_RE = /(?:^|\/)(?:avatar|avatars|logo|favicon|discord|spinner|loading|placeholder|pixel|blank|badge)(?:[/_.-]|$)/i;
  var JUNK_LINK_RE = /^(?:#|javascript:|mailto:|tel:)/i;
  var FULL_RES_KEYS = ["original_url", "full_url", "high_res_url", "raw_url", "hd_url", "original", "full"];
  var PRIMARY_IMG_KEYS = ["url", "img_url", "src", "image", "page"];

  function cleanText(v) {
    return String(v == null ? "" : v)
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/\s+/g, " ")
      .trim();
  }

  function splitTitleAndRating(raw) {
    var s = cleanText(raw);
    if (!s) return { title: "", rating: "" };
    if (RATING_ONLY_RE.test(s)) return { title: "", rating: s };
    var m = s.match(GLUED_RATING_RE);
    if (m) return { title: s.slice(m[0].length).trim(), rating: m[1] };
    return { title: s, rating: "" };
  }

  function isValidHttpUrl(u) {
    return typeof u === "string" && /^https?:\/\//i.test(u.trim());
  }

  function isUsefulPageImage(u) {
    if (!isValidHttpUrl(u)) return false;
    var pathOnly = u.split("?")[0].split("#")[0];
    return !JUNK_IMG_PATH_RE.test(pathOnly);
  }

  function isBetterTitle(nextTitle, curTitle) {
    if (!nextTitle) return false;
    if (!curTitle) return true;
    var nextIsNum = RATING_ONLY_RE.test(nextTitle);
    var curIsNum = RATING_ONLY_RE.test(curTitle);
    if (curIsNum && !nextIsNum) return true;
    if (!curIsNum && nextIsNum) return false;
    return nextTitle.length > curTitle.length;
  }

  function normalizeItems(items) {
    if (!Array.isArray(items)) return items;
    var byUrl = Object.create(null);
    var order = [];
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (!item || typeof item !== "object") continue;
      var url = typeof item.url === "string" ? item.url.trim() : "";
      if (!url || JUNK_LINK_RE.test(url)) continue;
      var copy = {};
      for (var k in item) {
        if (Object.prototype.hasOwnProperty.call(item, k)) copy[k] = item[k];
      }
      var parsed = splitTitleAndRating(copy.title || copy.name || "");
      copy.title = parsed.title;
      if (!copy.rating && parsed.rating) copy.rating = parsed.rating;
      if (!copy.cover && typeof copy.image === "string") copy.cover = copy.image;
      if (!copy.latestChapter && (copy.chapter || copy.lastChapter)) {
        copy.latestChapter = cleanText(copy.chapter || copy.lastChapter);
      }
      if (typeof copy.cover === "string" && copy.cover.indexOf("data:image") === 0) copy.cover = "";

      var existing = byUrl[url];
      if (!existing) {
        byUrl[url] = copy;
        order.push(copy);
      } else {
        if (!existing.cover && copy.cover) existing.cover = copy.cover;
        if (!existing.rating && copy.rating) existing.rating = copy.rating;
        if (!existing.latestChapter && copy.latestChapter) existing.latestChapter = copy.latestChapter;
        if (isBetterTitle(copy.title, existing.title)) existing.title = copy.title;
      }
    }
    return order.filter(function (x) { return Boolean(x.url && (x.title || x.rating)); });
  }

  function normalizeChapters(chapters) {
    if (!Array.isArray(chapters)) return chapters;
    var byUrl = Object.create(null);
    var order = [];
    for (var i = 0; i < chapters.length; i++) {
      var ch = chapters[i];
      if (!ch || typeof ch !== "object") continue;
      var url = typeof ch.url === "string" ? ch.url.trim() : "";
      if (!url || JUNK_LINK_RE.test(url)) continue;
      var copy = {};
      for (var k in ch) {
        if (Object.prototype.hasOwnProperty.call(ch, k)) copy[k] = ch[k];
      }
      copy.title = cleanText(copy.title || copy.name || "");
      var existing = byUrl[url];
      if (!existing) {
        byUrl[url] = copy;
        order.push(copy);
      } else if ((!existing.title && copy.title) || (copy.title && copy.title.length > existing.title.length)) {
        existing.title = copy.title;
      }
    }
    return order;
  }

  function pickBestPageUrl(entry) {
    if (typeof entry === "string") return entry.trim();
    if (!entry || typeof entry !== "object") return "";
    var i, val;
    for (i = 0; i < FULL_RES_KEYS.length; i++) {
      val = entry[FULL_RES_KEYS[i]];
      if (isValidHttpUrl(val)) return val.trim();
    }
    for (i = 0; i < PRIMARY_IMG_KEYS.length; i++) {
      val = entry[PRIMARY_IMG_KEYS[i]];
      if (isValidHttpUrl(val)) return val.trim();
    }
    return "";
  }

  function normalizePages(pages) {
    if (!Array.isArray(pages)) return pages;
    var seen = Object.create(null);
    var out = [];
    for (var i = 0; i < pages.length; i++) {
      var raw = pages[i];
      var bestUrl = pickBestPageUrl(raw);
      if (!bestUrl || !isUsefulPageImage(bestUrl) || seen[bestUrl]) continue;
      seen[bestUrl] = true;
      if (raw && typeof raw === "object") {
        var copy = {};
        for (var k in raw) {
          if (Object.prototype.hasOwnProperty.call(raw, k)) copy[k] = raw[k];
        }
        copy.url = bestUrl;
        out.push(copy);
      } else {
        out.push({ url: bestUrl });
      }
    }
    return out;
  }

  function enhanceResult(methodName, res) {
    if (!res || typeof res !== "object" || !res.success || !res.data || typeof res.data !== "object") return res;
    var d = res.data;
    if (methodName === "scrapeHome" || methodName === "scrapeSearch") {
      if (Array.isArray(d.items)) d.items = normalizeItems(d.items);
      if (Array.isArray(d.results)) d.results = normalizeItems(d.results);
      if (Array.isArray(d.latestChapters)) d.latestChapters = normalizeChapters(d.latestChapters);
    } else if (methodName === "scrapeDetails") {
      if (typeof d.title === "string") {
        var parsed = splitTitleAndRating(d.title);
        if (parsed.title) d.title = parsed.title;
        if (!d.rating && parsed.rating) d.rating = parsed.rating;
      }
      if (typeof d.description === "string") d.description = cleanText(d.description);
      if (Array.isArray(d.chapters)) d.chapters = normalizeChapters(d.chapters);
    } else if (methodName === "scrapeChapters") {
      if (Array.isArray(d.chapters)) d.chapters = normalizeChapters(d.chapters);
    } else if (methodName === "scrapePages") {
      if (Array.isArray(d.pages)) d.pages = normalizePages(d.pages);
      if (Array.isArray(d.images)) d.images = normalizePages(d.images);
    }
    return res;
  }

  function wrapMethod(name) {
    var orig = Scraper[name];
    if (typeof orig !== "function") return;
    Scraper[name] = function () {
      var out;
      try {
        out = orig.apply(this, arguments);
      } catch (err) {
        return { success: false, error: String((err && err.message) || err) };
      }
      if (out && typeof out.then === "function") {
        return out.then(
          function (res) { return enhanceResult(name, res); },
          function (err) { return { success: false, error: String((err && err.message) || err) }; }
        );
      }
      return enhanceResult(name, out);
    };
  }

  ["scrapeHome", "scrapeSearch", "scrapeDetails", "scrapeChapters", "scrapePages"].forEach(wrapMethod);
  Scraper.__hikariAdvancedV1 = true;
})();
