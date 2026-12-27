var Scraper = (function () {
  var BASE = 'https://rawkuma.net';
  var HEADERS = JSON.stringify({ 'User-Agent': 'Mozilla/5.0' });

  function fail(message) { return { success: false, error: String(message || 'Request failed') }; }
  function ok(data) { return { success: true, data: data }; }
  function text(el) { return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function absolute(url) { try { return new URL(url, BASE).href; } catch (_) { return url || ''; } }
  function get(url) {
    return Promise.resolve(window.HikariBridge.nativeHttpGet(url, HEADERS)).then(function (response) {
      if (typeof response === 'string') return response;
      if (response && typeof response.body === 'string') return response.body;
      if (response && typeof response.data === 'string') return response.data;
      if (response && typeof response.response === 'string') return response.response;
      throw new Error('Unexpected nativeHttpGet response');
    });
  }
  function documentFor(html) { return new DOMParser().parseFromString(html, 'text/html'); }
  function card(el) {
    var link = el.querySelector('a.mangaLink');
    var cover = el.querySelector('.cover img');
    return {
      title: text(el.querySelector('.title')) || (link && (link.getAttribute('title') || text(link))) || '',
      url: absolute(link && link.getAttribute('href')),
      cover: absolute(cover && (cover.getAttribute('src') || cover.getAttribute('data-src'))),
      latestChapter: text(el.querySelector('.latestChapterLabel')),
      updatedAt: text(el.querySelector('.latestTime')),
      contentType: 'image'
    };
  }
  function getPage(args) { return args && (args.page || args.url) || BASE + '/library?page=1'; }

  function scrapeHome(options) {
    options = options || {};
    return get(BASE + '/').then(function (html) {
      var doc = documentFor(html);
      var items = Array.prototype.map.call(doc.querySelectorAll('article.v17LatestCard'), function (el) {
        var link = el.querySelector('a.v17LatestTitle');
        var img = el.querySelector('img');
        var chapters = Array.prototype.map.call(el.querySelectorAll('a.v17LatestChapter'), function (a) {
          return { title: text(a), url: absolute(a.getAttribute('href')) };
        });
        return { title: text(link), url: absolute(link && link.getAttribute('href')), cover: absolute(img && img.getAttribute('src')), chapters: chapters, contentType: 'image' };
      }).filter(function (x) { return x.title && x.url; });
      if (!items.length) {
        items = Array.prototype.map.call(doc.querySelectorAll('article.card'), card).filter(function (x) { return x.title && x.url; });
      }
      if (!items.length) {
        Array.prototype.forEach.call(doc.querySelectorAll('a[href*="/series/"], a[href*="/manga/"]'), function (a) {
          var href = absolute(a.getAttribute('href'));
          if (!href || /\/chapter/i.test(href)) return;
          var img = a.querySelector('img') || (a.parentElement && a.parentElement.querySelector('img'));
          var title = text(a.querySelector('h1, h2, h3, h4, .title')) || text(a) || (a.getAttribute('title') || '') || (img && img.getAttribute('alt') || '');
          if (title) items.push({ title: title, url: href, cover: img ? absolute(img.getAttribute('data-src') || img.getAttribute('src')) : '', contentType: 'image' });
        });
      }
      return ok({ items: items, contentType: 'image' });
    }).catch(function (e) { return fail(e); });
  }

  function scrapeSearch(args) {
    args = args || {};
    var query = args.query || args.keyword || '';
    var url = args.url || (BASE + '/search?q=' + encodeURIComponent(query));
    return get(url).then(function (html) {
      var doc = documentFor(html);
      var items = Array.prototype.map.call(doc.querySelectorAll('article.card'), card).filter(function (x) { return x.title && x.url; });
      return ok({ items: items, contentType: 'image' });
    }).catch(function (e) { return fail(e); });
  }

  function scrapeDetails(args) {
    args = args || {};
    var url = args.url || args.seriesUrl || (args.id ? BASE + '/series/' + args.id : '');
    if (!url) return Promise.resolve(fail('Series URL is required'));
    return get(url).then(function (html) {
      var doc = documentFor(html);
      var h = doc.querySelector('main h1') || doc.querySelector('h1');
      var cover = doc.querySelector('main img[alt$=" cover"]');
      var description = doc.querySelector('meta[name="description"]');
      var chapterLinks = Array.prototype.map.call(doc.querySelectorAll('a[href*="/chapter/"]'), function (a) {
        return { title: text(a), url: absolute(a.getAttribute('href')) };
      }).filter(function (x) { return x.title && x.url; });
      var genres = Array.prototype.map.call(doc.querySelectorAll('a[href*="/genre/"]'), function (a) { return text(a); }).filter(Boolean);
      return ok({ title: text(h), url: url, cover: absolute(cover && cover.getAttribute('src')), description: description ? description.getAttribute('content') : '', genres: genres, chapters: chapterLinks, contentType: 'image' });
    }).catch(function (e) { return fail(e); });
  }

  function scrapeChapters(args) {
    args = args || {};
    var url = args.url || args.seriesUrl || (args.id ? BASE + '/series/' + args.id : '');
    if (!url) return Promise.resolve(fail('Series URL is required'));
    return get(url).then(function (html) {
      var doc = documentFor(html);
      var chapters = Array.prototype.map.call(doc.querySelectorAll('a[href*="/chapter/"]'), function (a) {
        return { title: text(a), url: absolute(a.getAttribute('href')) };
      }).filter(function (x) { return x.title && x.url; });
      return ok({ chapters: chapters, contentType: 'image' });
    }).catch(function (e) { return fail(e); });
  }

  function scrapePages(args) {
    args = args || {};
    var url = args.url || args.chapterUrl;
    if (!url) return Promise.resolve(fail('Chapter URL is required'));
    return get(url).then(function (html) {
      var doc = documentFor(html);
      var images = Array.prototype.map.call(doc.querySelectorAll('#readerContent img.readerPage'), function (img) {
        return absolute(img.getAttribute('src') || img.getAttribute('data-src'));
      }).filter(Boolean);
      var heading = doc.querySelector('#readerContent h1');
      return ok({ title: text(heading), pages: images, contentType: 'image' });
    }).catch(function (e) { return fail(e); });
  }

  function getHomeSections() { return []; }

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
