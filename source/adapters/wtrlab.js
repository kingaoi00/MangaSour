var Scraper = (function () {
  var BASE = "https://wtr-lab.com";
  var HEADERS = JSON.stringify({ "User-Agent": "Mozilla/5.0" });
  var HOME_SECTIONS = [
    { id: "catalog", label: "Novel List", options: { section: "catalog", page: 1 } },
    { id: "trending", label: "Trending", options: { section: "trending" } }
  ];

  function get(url) {
    return window.HikariBridge.nativeHttpGet(url, HEADERS).then(function (r) {
      if (typeof r === "string") return r;
      if (r && typeof r.body === "string") return r.body;
      if (r && typeof r.data === "string") return r.data;
      throw new Error("Unexpected nativeHttpGet response");
    });
  }
  function text(node) { return node ? node.textContent.trim() : ""; }
  function absolute(href) { return new URL(href, BASE).href; }
  function fail(e) { return { success: false, error: String(e && e.message ? e.message : e) }; }
  function novelLinks(doc) {
    return Array.prototype.slice.call(doc.querySelectorAll('a[href*="/en/novel/"]')).map(function (a) {
      var href = a.getAttribute("href");
      if (!href || /\/chapter-|\/continue/.test(href)) return null;
      var m = href.match(/^\/en\/novel\/(\d+)\/([^/?#]+)/);
      if (!m) return null;
      return { id: m[1], slug: m[2], title: text(a), url: absolute(href) };
    }).filter(function (x, i, all) { return x && x.title && all.findIndex(function (y) { return y && y.url === x.url; }) === i; });
  }
  function getHomeSections() {
    return HOME_SECTIONS.map(function (item) {
      return { id: item.id, label: item.label, options: Object.assign({}, item.options) };
    });
  }
  function scrapeHome(options) {
    options = options || {};
    var section = options.section || "home";
    var url;
    if (section === "home") {
      url = BASE + "/en";
    } else if (section === "catalog") {
      var page = Number(options.page);
      if (!isFinite(page) || page < 1) page = 1;
      page = Math.floor(page);
      url = BASE + "/en/novel-list?page=" + encodeURIComponent(String(page));
    } else if (section === "trending") {
      url = BASE + "/en/trending";
    } else {
      return Promise.resolve({ success: false, error: "Unknown home section: " + String(section) });
    }
    return get(url).then(function (html) {
      var doc = new DOMParser().parseFromString(html, "text/html");
      return { success: true, data: { contentType: "novel", title: text(doc.querySelector("title")), novels: novelLinks(doc) } };
    }).catch(fail);
  }
  function scrapeSearch(query) {
    return Promise.resolve({ success: false, error: "Search results route/API is not confirmed from inspected public HTML; no speculative request was made." });
  }
  function scrapeDetails(url) {
    return get(url).then(function (html) {
      var doc = new DOMParser().parseFromString(html, "text/html");
      var title = text(doc.querySelector("h1")) || text(doc.querySelector("title"));
      var start = doc.querySelector('a[href*="/chapter-"]');
      var description = doc.querySelector('meta[name="description"]');
      if (!title) throw new Error("Novel title not found in public HTML");
      return { success: true, data: { contentType: "novel", title: title, url: url, description: description ? description.getAttribute("content") : "", firstChapterUrl: start ? absolute(start.getAttribute("href")) : "" } };
    }).catch(fail);
  }
  function scrapeChapters(url) {
    return get(url).then(function (html) {
      var doc = new DOMParser().parseFromString(html, "text/html");
      var links = Array.prototype.slice.call(doc.querySelectorAll('a[href*="/chapter-"]')).map(function (a) {
        return { title: text(a), url: absolute(a.getAttribute("href")) };
      }).filter(function (x) { return x.url && x.title; });
      if (!links.length) throw new Error("No chapter links found in the inspected public page");
      return { success: true, data: { contentType: "novel", chapters: links } };
    }).catch(fail);
  }
  function scrapePages(url) {
    return get(url).then(function (html) {
      var doc = new DOMParser().parseFromString(html, "text/html");
      var title = text(doc.querySelector("h1")) || text(doc.querySelector("title"));
      var paragraphs = Array.prototype.slice.call(doc.querySelectorAll("article p")).map(text).filter(Boolean);
      if (!paragraphs.length) throw new Error("Novel chapter text was not found in an article paragraph container");
      return { success: true, data: { contentType: "novel", title: title, pages: [{ text: paragraphs.join("\n\n"), url: url }] } };
    }).catch(fail);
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
