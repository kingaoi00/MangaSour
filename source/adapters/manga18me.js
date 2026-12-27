/* Manga18.me: partial public HTML adapter. Adults only. */
var Scraper = (function () {
  "use strict";
  var BASE = "https://manga18.me";
  function siteUrl(value, base) {
    var u = new URL(value || "", base || BASE + "/");
    if (u.protocol !== "https:" || u.hostname !== "manga18.me") throw new Error("Invalid site URL");
    return u.href;
  }
  function imgUrl(value, base) {
    if (!value) return "";
    var u = new URL(value.trim(), base || BASE + "/");
    return u.protocol === "https:" ? u.href : "";
  }
  function attr(node, key) { return node ? node.getAttribute(key) || "" : ""; }
  function text(node) { return (node && node.textContent || "").replace(/\s+/g, " ").trim(); }
  function request(url, cookies, userAgent) {
    var h = { "Accept": "text/html", "User-Agent": userAgent || "Mozilla/5.0" };
    if (cookies) h.Cookie = cookies;
    return Promise.resolve().then(function () { return window.HikariBridge.nativeHttpGet(url, JSON.stringify(h)); }).then(function (r) {
      if (r && typeof r === "object" && typeof r.status === "number" && r.status >= 400) throw new Error("Site HTTP " + r.status);
      var html = typeof r === "string" ? r : r && (r.body || r.data || r.responseText);
      if (typeof html !== "string" || !html.trim()) throw new Error("Site returned no HTML text");
      return new DOMParser().parseFromString(html, "text/html");
    });
  }
  function result(p) { return p.then(function (data) { return { success: true, data: data }; }).catch(function (e) { return { success: false, error: String(e && e.message || e) }; }); }
  function workItems(doc) {
    var seen = {}, out = [];
    Array.prototype.forEach.call(doc.querySelectorAll("a[href]"), function (a) {
      var url; try { url = siteUrl(attr(a, "href")); } catch (_) { return; }
      if (!/^\/manga\/[^/]+\/?$/.test(new URL(url).pathname)) return;
      var img = a.querySelector("img"), title = attr(a, "title") || text(a) || attr(img, "alt");
      if (!title || seen[url]) return;
      seen[url] = true;
      out.push({ title: title, url: url, image: imgUrl(attr(img, "data-src") || attr(img, "src")), contentType: "image", is_adult: true });
    });
    return out;
  }
  function chapters(doc, series) {
    var prefix = new URL(series).pathname.replace(/\/$/, "") + "/chapter-", out = [], seen = {};
    Array.prototype.forEach.call(doc.querySelectorAll("a[href]"), function (a) {
      var u; try { u = siteUrl(attr(a, "href")); } catch (_) { return; }
      if (new URL(u).pathname.indexOf(prefix) !== 0 || seen[u]) return;
      seen[u] = true; out.push({ title: text(a) || attr(a, "title"), url: u });
    });
    return out;
  }
  function details(url, cookies, userAgent) {
    var target = siteUrl(url);
    if (!/^\/manga\/[^/]+\/?$/.test(new URL(target).pathname)) throw new Error("Invalid series URL");
    return request(target, cookies, userAgent).then(function (doc) {
      var title = text(doc.querySelector("h1"));
      if (!title) throw new Error("Series title not found in public HTML");
      return { title: title, url: target, image: imgUrl(attr(doc.querySelector('meta[property="og:image"]'), "content")), description: attr(doc.querySelector('meta[property="og:description"]'), "content"), contentType: "image", is_adult: true, chapters: chapters(doc, target) };
    });
  }
  var HOME_SECTIONS = [
    { id: "latest", label: "Latest (home)", options: { section: "latest" } },
    { id: "completed-latest", label: "Completed — Latest", options: { section: "completed-latest" } },
    { id: "completed-alphabet", label: "Completed — A-Z", options: { section: "completed-alphabet" } },
    { id: "completed-rating", label: "Completed — Rating", options: { section: "completed-rating" } },
    { id: "completed-trending", label: "Completed — Trending", options: { section: "completed-trending" } },
    { id: "adult-latest", label: "Adult — Latest", options: { section: "adult-latest" } },
    { id: "adult-alphabet", label: "Adult — A-Z", options: { section: "adult-alphabet" } },
    { id: "adult-rating", label: "Adult — Rating", options: { section: "adult-rating" } },
    { id: "adult-trending", label: "Adult — Trending", options: { section: "adult-trending" } },
    { id: "josei-latest", label: "Josei — Latest", options: { section: "josei-latest" } },
    { id: "josei-alphabet", label: "Josei — A-Z", options: { section: "josei-alphabet" } },
    { id: "josei-rating", label: "Josei — Rating", options: { section: "josei-rating" } },
    { id: "josei-trending", label: "Josei — Trending", options: { section: "josei-trending" } }
  ];
  var HOME_ROUTES = {
    "latest": { path: "/" },
    "completed-latest": { path: "/completed", order: "latest" },
    "completed-alphabet": { path: "/completed", order: "alphabet" },
    "completed-rating": { path: "/completed", order: "rating" },
    "completed-trending": { path: "/completed", order: "trending" },
    "adult-latest": { path: "/genre/adult", order: "latest" },
    "adult-alphabet": { path: "/genre/adult", order: "alphabet" },
    "adult-rating": { path: "/genre/adult", order: "rating" },
    "adult-trending": { path: "/genre/adult", order: "trending" },
    "josei-latest": { path: "/genre/josei", order: "latest" },
    "josei-alphabet": { path: "/genre/josei", order: "alphabet" },
    "josei-rating": { path: "/genre/josei", order: "rating" },
    "josei-trending": { path: "/genre/josei", order: "trending" }
  };
  function getHomeSections() { return HOME_SECTIONS.map(function (s) { return { id: s.id, label: s.label, options: Object.assign({}, s.options) }; }); }
  function homeUrl(options) {
    options = options || {};
    var key = options.section || "latest", route = HOME_ROUTES[key];
    if (!route) throw new Error("Unknown or unverified home section");
    var page = options.page == null ? 1 : Number(options.page);
    if (!Number.isInteger(page) || page < 1 || page > 1000) throw new Error("Invalid page number");
    if (page > 1 && key === "latest") throw new Error("Pagination is not verified for the home page");
    var path = route.path;
    if (page > 1) path += "/" + page;
    var url = BASE + path + (route.order ? "?orderby=" + encodeURIComponent(route.order) : "");
    return siteUrl(url);
  }
  function scrapeHome(options, cookies, userAgent) {
    var target; try { target = homeUrl(options); } catch (e) { return Promise.resolve({ success: false, error: String(e.message || e) }); }
    return result(request(target, cookies, userAgent).then(function (doc) {
      var items = workItems(doc); if (!items.length) throw new Error("No public series cards found");
      return { contentType: "image", items: items };
    }));
  }
  function scrapeSearch() { return Promise.resolve({ success: false, error: "Search endpoint has not been verified for this source" }); }
  function scrapeDetails(url, cookies, userAgent) { return result(Promise.resolve().then(function () { return details(url, cookies, userAgent); })); }
  function scrapeChapters(url, cookies, userAgent) {
    return result(Promise.resolve().then(function () { return details(url, cookies, userAgent); }).then(function (d) {
      if (!d.chapters.length) throw new Error("No chapter links found in public HTML");
      return { contentType: "image", chapters: d.chapters };
    }));
  }
  function scrapePages(url, cookies, userAgent) {
    return result(Promise.resolve().then(function () {
      var target = siteUrl(url);
      if (!/^\/manga\/[^/]+\/chapter-[^/]+\/?$/.test(new URL(target).pathname)) throw new Error("Invalid chapter URL");
      return request(target, cookies, userAgent).then(function (doc) {
        var pages = [];
        Array.prototype.forEach.call(doc.querySelectorAll("img[alt]"), function (img) {
          if (!/\bpage\s*\d+\s*$/i.test(attr(img, "alt"))) return;
          var src = imgUrl(attr(img, "data-src") || attr(img, "src"), target);
          if (src) pages.push({ page_num: pages.length + 1, img_url: src });
        });
        if (!pages.length) throw new Error("No chapter image tags with verified page labels found");
        return { contentType: "image", pages: pages };
      });
    }));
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
