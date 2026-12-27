var Scraper = (function () {
  var baseUrl = 'https://realmnovel.com';
  var headers = '{}';

  function ok(data) { return { success: true, data: data }; }
  function fail(error) { return { success: false, error: String(error || 'تعذر جلب البيانات') }; }
  function text(node) { return node ? String(node.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function absolute(href) {
    try { return new URL(href, baseUrl).href; } catch (_) { return ''; }
  }
  function get(url) {
    return window.HikariBridge.nativeHttpGet(url, headers);
  }
  function parseHtml(raw) {
    return new DOMParser().parseFromString(String(raw), 'text/html');
  }
  function novelIdFrom(url) {
    var m = String(url || '').match(/\/novel\/([^/?#]+)/);
    return m ? m[1] : '';
  }
  function readListing(raw) {
    var json = JSON.parse(String(raw));
    var docs = Array.isArray(json.docs) ? json.docs : [];
    return docs.map(function (item) {
      return {
        id: item.id,
        title: item.title,
        titleEn: item.titleEn,
        url: baseUrl + '/novel/' + item.id,
        category: item.category,
        tags: item.tags || [],
        status: item.status,
        chapters: item.chapters,
        views: item.views,
        contentType: 'novel'
      };
    });
  }
  var homeSections = [{ id: 'latest', label: 'آخر التحديثات', options: { section: 'latest' } }];
  function getHomeSections() { return homeSections; }
  function scrapeHome(options) {
    options = options || {};
    var section = options.section || 'latest';
    if (section !== 'latest') return Promise.resolve(fail('القسم المطلوب غير متحقق منه'));
    var page = parseInt(options.page, 10);
    if (!isFinite(page) || page < 1) page = 1;
    return Promise.resolve().then(function () {
      return get(baseUrl + '/_more?page=' + page + '&limit=15');
    }).then(function (raw) {
      var parsed = JSON.parse(String(raw));
      return ok({ items: readListing(raw), hasMore: !!parsed.hasMore, contentType: 'novel' });
    }).catch(fail);
  }
  function scrapeSearch(query) {
    var q = String(query || '').trim().toLocaleLowerCase();
    if (!q) return scrapeHome();
    return Promise.resolve().then(function () {
      return get(baseUrl + '/_more?page=1&limit=15');
    }).then(function (raw) {
      var parsed = JSON.parse(String(raw));
      var matches = readListing(raw).filter(function (item) {
        return (String(item.title || '') + ' ' + String(item.titleEn || '')).toLocaleLowerCase().indexOf(q) !== -1;
      });
      return ok({ items: matches, hasMore: !!parsed.hasMore, contentType: 'novel', note: 'مطابقة نصية محلية في صفحة المكتبة العامة الأولى فقط؛ لم يُتحقق من واجهة بحث نصي على الخادم.' });
    }).catch(fail);
  }
  function scrapeDetails(url) {
    var id = novelIdFrom(url);
    if (!id) return Promise.resolve(fail('رابط الرواية مطلوب'));
    return Promise.resolve().then(function () { return get(baseUrl + '/novel/' + id); }).then(function (raw) {
      var doc = parseHtml(raw);
      var heading = doc.querySelector('h1');
      var title = text(heading);
      var allText = text(doc.body);
      var descriptionMatch = allText.match(/الوصف:\s*([\s\S]*?)(?:\s*الفصول|$)/);
      var links = Array.prototype.slice.call(doc.querySelectorAll('a[href]'));
      var chapters = links.map(function (a) {
        var href = absolute(a.getAttribute('href'));
        var match = href.match(/\/novel\/([^/]+)\/chapter\/(\d+)/);
        return match ? { id: match[2], title: text(a), url: href } : null;
      }).filter(Boolean);
      return ok({ id: id, title: title, url: baseUrl + '/novel/' + id, description: descriptionMatch ? descriptionMatch[1].trim() : '', chapters: chapters, contentType: 'novel', pageText: allText });
    }).catch(fail);
  }
  function scrapeChapters(url) {
    return scrapeDetails(url).then(function (result) {
      if (!result.success) return result;
      return ok({ items: result.data.chapters, contentType: 'novel' });
    });
  }
  function scrapePages(chapterUrl) {
    var url = absolute(chapterUrl);
    if (!/\/novel\/[^/]+\/chapter\/\d+/.test(url)) return Promise.resolve(fail('رابط فصل عام صالح مطلوب'));
    return Promise.resolve().then(function () { return get(url); }).then(function (raw) {
      var doc = parseHtml(raw);
      var heading = doc.querySelector('h1');
      var body = text(doc.querySelector('main') || doc.querySelector('article') || doc.body);
      var next = Array.prototype.slice.call(doc.querySelectorAll('a[href]')).map(function (a) {
        return { title: text(a), url: absolute(a.getAttribute('href')) };
      }).filter(function (a) { return /\/novel\/[^/]+\/chapter\/\d+/.test(a.url); });
      return ok({ items: [{ url: url, title: text(heading), content: body, contentType: 'novel', nextChapters: next }], contentType: 'novel' });
    }).catch(fail);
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
