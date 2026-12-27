/* Hentai18: public HTML adapter, Hikari private source. Adults only. */
var Scraper = (function () {
  "use strict";
  var BASE = "https://hentai18.net";
  function absolute(value, base) {
    var parsed = new URL(value || "", base || BASE + "/");
    if (parsed.protocol !== "https:" || parsed.hostname !== "hentai18.net") throw new Error("Invalid site URL");
    return parsed.href;
  }
  function text(node) { return (node && node.textContent || "").replace(/\s+/g, " ").trim(); }
  function attribute(node, key) { return node ? node.getAttribute(key) || "" : ""; }
  function imageUrl(value, base) {
    if (!value) return "";
    var u = new URL(value.trim(), base || BASE + "/");
    return u.protocol === "https:" ? u.href : "";
  }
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
  function result(promise) {
    return promise.then(function (data) { return { success: true, data: data }; }).catch(function (e) {
      return { success: false, error: String(e && e.message || e) };
    });
  }
  function cards(doc) {
    var seen = {}, out = [];
    Array.prototype.forEach.call(doc.querySelectorAll("article.hx-card"), function (card) {
      var a = card.querySelector("a.hx-card-cover[href]");
      var titleNode = card.querySelector(".hx-card-title a");
      var img = card.querySelector("img");
      if (!a) return;
      var url;
      try { url = absolute(attribute(a, "href")); } catch (_) { return; }
      if (!/^\/read-hentai\/[^/]+\/?$/.test(new URL(url).pathname) || /-ch\d+\/?$/.test(new URL(url).pathname) || seen[url]) return;
      var title = text(titleNode) || attribute(img, "alt");
      if (!title) return;
      seen[url] = true;
      out.push({ title: title, url: url, image: imageUrl(attribute(img, "data-src") || attribute(img, "src")), contentType: "image", is_adult: true });
    });
    return out;
  }
  function listing(url, cookies, userAgent) {
    return request(url, cookies, userAgent).then(function (doc) {
      var items = cards(doc), next = doc.querySelector('a[rel="next"]');
      if (!items.length) throw new Error("No readable source cards were found in public HTML");
      var nextUrl = null;
      try { if (next) nextUrl = absolute(attribute(next, "href"), url); } catch (_) {}
      return { contentType: "image", items: items, nextUrl: nextUrl };
    });
  }
  var HOME_SECTIONS = [
    { id: "latest", label: "Latest updates", path: "/new-manga-hentai" },
    { id: "top", label: "Top / most viewed", path: "/top-hentai" },
    { id: "completed", label: "Completed", path: "/completed-manhwa-hentai" },
    { id: "manga", label: "Manga", path: "/category/manga" },
    { id: "manhwa", label: "Manhwa", path: "/category/manhwa" },
    { id: "doujinshi", label: "Doujinshi", path: "/category/doujinshi" },
    { id: "raw", label: "Manhwa Raw", path: "/manhwa-raw" }
  ];
  function getHomeSections() {
    return HOME_SECTIONS.map(function (section) {
      return { id: section.id, label: section.label, options: { section: section.id } };
    });
  }
  function scrapeHome(options, cookies, userAgent) {
    options = options || {};
    var sectionId = options.section || "manga", section = null;
    for (var i = 0; i < HOME_SECTIONS.length; i++) {
      if (HOME_SECTIONS[i].id === sectionId) { section = HOME_SECTIONS[i]; break; }
    }
    if (!section) return Promise.resolve({ success: false, error: "Unknown home section" });
    var url = BASE + section.path, page = Number(options.page);
    if (page > 1 && isFinite(page)) url += "?page=" + encodeURIComponent(String(Math.floor(page)));
    return result(listing(url, cookies, userAgent));
  }
  function scrapeSearch(query, cookies, userAgent, page) {
    if (!String(query || "").trim()) return Promise.resolve({ success: false, error: "Search query is required" });
    var url = BASE + "/search?s=" + encodeURIComponent(String(query));
    if (Number(page) > 1) url += "&page=" + encodeURIComponent(String(page));
    return result(listing(url, cookies, userAgent));
  }
  function chapterList(doc) {
    var seen = {}, chapters = [];
    Array.prototype.forEach.call(doc.querySelectorAll("#chapter-list a.hx-ep[href]"), function (a) {
      var url; try { url = absolute(attribute(a, "href")); } catch (_) { return; }
      if (seen[url] || !/-ch\d+\/?$/.test(new URL(url).pathname)) return;
      seen[url] = true;
      chapters.push({ title: text(a), url: url });
    });
    return chapters;
  }
  function details(url, cookies, userAgent) {
    var target = absolute(url);
    if (!/^\/read-hentai\/[^/]+\/?$/.test(new URL(target).pathname) || /-ch\d+\/?$/.test(new URL(target).pathname)) throw new Error("Invalid series URL");
    return request(target, cookies, userAgent).then(function (doc) {
      var title = text(doc.querySelector("h1")), cover = doc.querySelector('meta[property="og:image"]');
      if (!title) throw new Error("Series heading not found in public HTML");
      var description = doc.querySelector('meta[property="og:description"]');
      return { title: title, url: target, image: imageUrl(attribute(cover, "content")), description: attribute(description, "content"), contentType: "image", is_adult: true, chapters: chapterList(doc) };
    });
  }
  function scrapeDetails(url, cookies, userAgent) { return result(Promise.resolve().then(function () { return details(url, cookies, userAgent); })); }
  function scrapeChapters(url, cookies, userAgent) {
    return result(Promise.resolve().then(function () { return details(url, cookies, userAgent); }).then(function (d) {
      if (!d.chapters.length) throw new Error("No chapter links found in public HTML");
      return { contentType: "image", chapters: d.chapters };
    }));
  }
  function scrapePages(url, cookies, userAgent) {
    return result(Promise.resolve().then(function () {
      var target = absolute(url);
      if (!/^\/read-hentai\/[^/]+-ch\d+\/?$/.test(new URL(target).pathname)) throw new Error("Invalid chapter URL");
      return request(target, cookies, userAgent).then(function (doc) {
        var pages = [];
        Array.prototype.forEach.call(doc.querySelectorAll(".hx-pages img[data-page]"), function (img) {
          var src = imageUrl(attribute(img, "data-src") || attribute(img, "src"), target);
          if (src) pages.push({ page_num: pages.length + 1, img_url: src });
        });
        if (!pages.length) throw new Error("No reader images found in public HTML");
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
