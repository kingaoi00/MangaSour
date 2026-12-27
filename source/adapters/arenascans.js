var Scraper = (function () {
  var base = 'https://arenascan.com';
  var headers = JSON.stringify({ 'User-Agent': 'Mozilla/5.0' });
  var homeSections = [
    { id: 'popular', label: 'Popular Today', options: { section: 'popular' } },
    { id: 'new_series', label: 'New Series', options: { section: 'new_series' } },
    { id: 'latest_update', label: 'Latest Update', options: { section: 'latest_update' } },
    { id: 'completed', label: 'Completed Series', options: { section: 'completed' } }
  ];
  var sectionUrls = {
    popular: base + '/manga/?order=popular',
    new_series: base + '/manga/?order=latest',
    latest_update: base + '/manga/?order=update',
    completed: base + '/manga/?status=completed&order=update'
  };
  function fail(e) { return { success: false, error: String(e && e.message ? e.message : e) }; }
  function get(url) {
    return window.HikariBridge.nativeHttpGet(url, headers).then(function (r) {
      var text = typeof r === 'string' ? r : (r && (r.body || r.responseText || r.data));
      if (typeof text !== 'string') throw new Error('Unexpected HTTP response');
      return new DOMParser().parseFromString(text, 'text/html');
    });
  }
  function abs(v, doc) { try { return new URL(v, doc.baseURI || base).href; } catch (_) { return v || ''; } }
  function text(el) { return el ? (el.textContent || '').trim().replace(/\\s+/g, ' ') : ''; }
  function wrap(p) { return p.then(function (data) { return { success: true, data: data }; }).catch(fail); }
  function cards(doc) {
    var out = [], seen = {};
    Array.prototype.forEach.call(doc.querySelectorAll('.mrc-img, .ts-post-image'), function (img) {
      var a = img.closest('a[href]'); if (!a) return;
      var u = abs(a.getAttribute('href'), doc); if (seen[u]) return; seen[u] = 1;
      out.push({ title: img.getAttribute('alt') || a.getAttribute('title') || text(a), url: u, cover: abs(img.getAttribute('src'), doc) });
    });
    return out;
  }
  function getHomeSections() { return homeSections; }
  function scrapeHome(options) {
    options = options || {};
    var page = options.page == null ? 1 : Number(options.page);
    if (!isFinite(page) || page !== 1) return Promise.resolve({ success: false, error: 'Pagination beyond page 1 is not verified for this source' });
    var url = options.section ? sectionUrls[options.section] : base + '/';
    if (!url) return Promise.resolve({ success: false, error: 'Unknown home section' });
    return wrap(get(url).then(function (d) { return { contentType: 'manga', items: cards(d) }; }));
  }
  function scrapeSearch(query) { return wrap(get(base + '/?s=' + encodeURIComponent(query || '')).then(function (d) { return { contentType: 'manga', items: cards(d) }; })); }
  function scrapeDetails(url) { return wrap(get(url).then(function (d) {
    var h = d.querySelector('h1'), cover = d.querySelector('.mrc-series__cover img');
    return { contentType: 'manga', title: text(h), url: url, cover: cover ? abs(cover.getAttribute('src'), d) : '', description: text(d.querySelector('.entry-content, .description')), chapters: Array.prototype.map.call(d.querySelectorAll('.mrc-chapters a[href]'), function (a) { return { title: text(a), url: abs(a.getAttribute('href'), d) }; }) };
  })); }
  function scrapeChapters(url) { return wrap(get(url).then(function (d) { return { contentType: 'manga', items: Array.prototype.map.call(d.querySelectorAll('.mrc-chapters a[href]'), function (a) { return { title: text(a), url: abs(a.getAttribute('href'), d) }; }) }; })); }
  function scrapePages(url) { return wrap(get(url).then(function (d) {
    var root = d.querySelector('#readerarea'), imgs = [];
    if (root) {
      Array.prototype.forEach.call(root.querySelectorAll('img[src]'), function (im) { imgs.push(abs(im.getAttribute('src'), d)); });
      Array.prototype.forEach.call(root.querySelectorAll('noscript'), function (ns) {
        var nd = new DOMParser().parseFromString(ns.textContent || ns.innerHTML || '', 'text/html');
        Array.prototype.forEach.call(nd.querySelectorAll('img[src]'), function (im) { imgs.push(abs(im.getAttribute('src'), d)); });
      });
    }
    return { contentType: 'manga', pages: imgs.filter(function (v, i, a) { return a.indexOf(v) === i; }) };
  })); }
  return { scrapeHome: scrapeHome, getHomeSections: getHomeSections, scrapeSearch: scrapeSearch, scrapeDetails: scrapeDetails, scrapeChapters: scrapeChapters, scrapePages: scrapePages };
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
