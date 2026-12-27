var Scraper = (function () {
  var BASE = "https://daoscans.com";
  var HEADERS = JSON.stringify({ "Accept": "text/html,application/json" });

  function ok(data) { return { success: true, data: data }; }
  function fail(error) { return { success: false, error: String(error || "Request failed") }; }
  function clean(s) { return (s || "").replace(/\s+/g, " ").trim(); }
  function absolute(url, base) {
    try { return new URL(url, base || BASE).href; } catch (_) { return url || ""; }
  }
  function text(el) { return el ? clean(el.textContent) : ""; }
  function getHtml(url) {
    return Promise.resolve(window.HikariBridge.nativeHttpGet(url, HEADERS)).then(function (res) {
      if (typeof res === "string") return res;
      if (res && typeof res.body === "string") return res.body;
      if (res && typeof res.data === "string") return res.data;
      if (res && typeof res.responseText === "string") return res.responseText;
      throw new Error("Unexpected nativeHttpGet response");
    });
  }
  function doc(html) { return new DOMParser().parseFromString(html, "text/html"); }
  function unique(items) {
    var seen = Object.create(null);
    return items.filter(function (x) { if (!x || seen[x]) return false; seen[x] = true; return true; });
  }
  var RATING_ONLY_RE = /^(?:10(?:\.0)?|[0-9](?:\.\d{1,2})?)$/;
  function cards(d) {
    var byUrl = Object.create(null);
    var order = [];
    d.querySelectorAll('a[href^="/manga/"]').forEach(function (a) {
      var href = a.getAttribute("href") || "";
      if (/\/chapter\//.test(href) || /\?tab=/.test(href)) return;
      var fullUrl = absolute(href);
      var img = a.querySelector("img");
      var cover = img ? absolute(img.getAttribute("src") || img.getAttribute("data-src")) : "";
      var rawTitle = text(a.querySelector("h2, h3, h4")) || (img && clean((img.getAttribute("alt") || "").replace(/^غلاف\s*/, ""))) || text(a);
      var rating = RATING_ONLY_RE.test(rawTitle) ? rawTitle : "";
      var title = rating ? "" : rawTitle;
      var existing = byUrl[fullUrl];
      if (!existing) {
        existing = { title: title, url: fullUrl, cover: cover, label: text(a) };
        if (rating) existing.rating = rating;
        byUrl[fullUrl] = existing;
        order.push(existing);
      } else {
        if (!existing.cover && cover) existing.cover = cover;
        if (!existing.rating && rating) existing.rating = rating;
        if ((!existing.title || RATING_ONLY_RE.test(existing.title)) && title) existing.title = title;
      }
    });
    return order.filter(function (item) { return Boolean(item.url && item.title); });
  }
  var HOME_SECTIONS = [
    { id: "updated", label: "آخر التحديثات", options: { section: "updated" } },
    { id: "newest", label: "الأحدث", options: { section: "newest" } },
    { id: "oldest", label: "الأقدم", options: { section: "oldest" } },
    { id: "views", label: "الأكثر مشاهدة", options: { section: "views" } },
    { id: "title", label: "أبجدياً", options: { section: "title" } },
    { id: "ongoing", label: "مستمرة", options: { section: "ongoing" } },
    { id: "completed", label: "مكتملة", options: { section: "completed" } },
    { id: "hiatus", label: "متوقفة مؤقتاً", options: { section: "hiatus" } },
    { id: "manhwa", label: "مانهوا كورية", options: { section: "manhwa" } },
    { id: "manga", label: "مانجا يابانية", options: { section: "manga" } },
    { id: "manhua", label: "مانها صينية", options: { section: "manhua" } },
    { id: "webtoon", label: "ويب تون إنجليزية", options: { section: "webtoon" } }
  ];
  function getHomeSections() { return HOME_SECTIONS; }
  function scrapeHome(options) {
    options = options && typeof options === "object" ? options : {};
    var section = String(options.section || "");
    var page = parseInt(options.page, 10);
    var url = BASE + "/";
    if (section) {
      var params = new URLSearchParams();
      if (["updated", "newest", "oldest", "views", "title"].indexOf(section) !== -1) params.set("sort", section);
      else if (["ongoing", "completed", "hiatus"].indexOf(section) !== -1) params.set("status", section);
      else if (["manhwa", "manga", "manhua", "webtoon"].indexOf(section) !== -1) params.set("kind", section);
      else return Promise.resolve(fail("Unknown home section: " + section));
      if (page > 1) params.set("page", String(page));
      url = BASE + "/manga?" + params.toString();
    } else if (page > 1) {
      url = BASE + "/?page=" + page + "#latest-releases";
    }
    return getHtml(url).then(function (html) {
      var d = doc(html);
      return ok({ contentType: "comic", items: cards(d), url: url });
    }).catch(function (e) { return fail(e); });
  }
  function scrapeSearch(query) {
    var q = typeof query === "string" ? query : (query && (query.query || query.keyword || query.title)) || "";
    return getHtml(BASE + "/search?q=" + encodeURIComponent(q)).then(function (html) {
      var d = doc(html);
      return ok({ contentType: "comic", query: q, items: cards(d), url: BASE + "/search?q=" + encodeURIComponent(q) });
    }).catch(function (e) { return fail(e); });
  }
  function scrapeDetails(url) {
    var target = absolute(typeof url === "string" ? url : (url && (url.url || url.mangaUrl || url.id)) || "");
    return getHtml(target).then(function (html) {
      var d = doc(html), h = d.querySelector("main h1") || d.querySelector("h1");
      var cover = d.querySelector('main img[alt^="غلاف"], img[alt^="غلاف"]');
      var chapterLinks = [];
      d.querySelectorAll('a[href*="/chapter/"]').forEach(function (a) {
        chapterLinks.push({ title: text(a), url: absolute(a.getAttribute("href"), target) });
      });
      var description = d.querySelector('meta[name="description"]');
      return ok({ contentType: "comic", title: text(h) || (d.title ? clean(d.title.textContent).replace(/\s*\|\s*DAO SCANS$/, "") : ""), url: target, cover: cover ? absolute(cover.getAttribute("src"), target) : "", description: description ? description.getAttribute("content") : "", chapters: chapterLinks });
    }).catch(function (e) { return fail(e); });
  }
  function scrapeChapters(url) {
    return scrapeDetails(url).then(function (r) {
      if (!r.success) return r;
      return ok({ contentType: "comic", title: r.data.title, chapters: r.data.chapters });
    });
  }
  function scrapePages(url) {
    var target = absolute(typeof url === "string" ? url : (url && (url.url || url.chapterUrl || url.id)) || "");
    return getHtml(target).then(function (html) {
      var d = doc(html), title = d.querySelector("h1") || d.querySelector("title");
      var pages = [];
      d.querySelectorAll('link[rel="preload"][as="image"][href], main img[src], img[data-src]').forEach(function (el) {
        var src = el.getAttribute("href") || el.getAttribute("src") || el.getAttribute("data-src") || "";
        if (src && (/\/api\/chapter-pages\//.test(src) || /\/chapters\//.test(src))) pages.push(absolute(src, target));
      });
      pages = unique(pages);
      return ok({ contentType: "comic", chapterTitle: text(title) || "", url: target, pages: pages });
    }).catch(function (e) { return fail(e); });
  }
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
