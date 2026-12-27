var Scraper = (function () {
  var BASE = "https://fareeqx.com";
  var headers = JSON.stringify({ "User-Agent": "Mozilla/5.0" });

  function get(url) {
    return window.HikariBridge.nativeHttpGet(url, headers).then(function (response) {
      var text = typeof response === "string" ? response : (response && (response.body || response.data || response.responseText)) || "";
      var status = response && response.status;
      if (status && status >= 400) throw new Error("HTTP " + status);
      if (!text) throw new Error("Empty response");
      return new DOMParser().parseFromString(text, "text/html");
    });
  }

  function abs(href) {
    try { return new URL(href, BASE).href; } catch (_) { return ""; }
  }

  function seriesLinks(doc) {
    var found = [], seen = {};
    Array.prototype.forEach.call(doc.querySelectorAll('a[href]'), function (a) {
      var url = abs(a.getAttribute("href"));
      if (!url || !/^https:\/\/fareeqx\.com\/series\/[^/?#]+(?:\?[^#]*)?$/.test(url)) return;
      var path = new URL(url).pathname;
      if (path.split("/").filter(Boolean).length !== 2 || seen[path]) return;
      var title = (a.textContent || "").trim().replace(/\s+/g, " ");
      if (!title) return;
      seen[path] = true;
      found.push({ title: title, url: url, cover: a.querySelector("img") ? abs(a.querySelector("img").getAttribute("src")) : "" });
    });
    return found;
  }

  function chapterLinks(doc, seriesUrl) {
    var found = [], seen = {};
    Array.prototype.forEach.call(doc.querySelectorAll('a[href]'), function (a) {
      var url = abs(a.getAttribute("href"));
      if (!url || url.indexOf(seriesUrl.replace(/\/$/, "") + "/") !== 0) return;
      var rest = url.slice((seriesUrl.replace(/\/$/, "") + "/").length).split(/[/?#]/)[0];
      if (!/^\d+(?:\.\d+)?$/.test(rest) || seen[url]) return;
      seen[url] = true;
      found.push({ title: (a.textContent || "").trim() || ("Chapter " + rest), url: url });
    });
    return found;
  }

  function result(p) {
    return p.then(function (data) { return { success: true, data: data }; }).catch(function (e) {
      return { success: false, error: String(e && e.message || e) };
    });
  }

  return {
    getHomeSections: function () {
      return [{ id: "catalog", label: "قائمة المانجا", options: { section: "catalog", page: 1 } }];
    },
    scrapeHome: function (options) {
      options = options || {};
      var url = BASE + "/";
      if (options.section === "catalog") {
        var page = parseInt(options.page, 10);
        if (!(page > 0)) page = 1;
        url = BASE + "/series?page=" + encodeURIComponent(page);
      }
      return result(get(url).then(function (doc) {
        return { contentType: "image", items: seriesLinks(doc) };
      }));
    },
    scrapeSearch: function (query) {
      var q = encodeURIComponent(query || "");
      return result(get(BASE + "/?s=" + q).then(function (doc) {
        return { contentType: "image", items: seriesLinks(doc) };
      }));
    },
    scrapeDetails: function (url) {
      return result(get(abs(url)).then(function (doc) {
        var heading = doc.querySelector("h1, h2, h3, h4, h5, h6");
        var title = heading ? (heading.textContent || "").trim() : "";
        var cover = doc.querySelector("img") ? abs(doc.querySelector("img").getAttribute("src")) : "";
        var description = "";
        var paragraphs = doc.querySelectorAll("p");
        if (paragraphs.length) description = (paragraphs[paragraphs.length - 1].textContent || "").trim();
        return { contentType: "image", title: title, url: abs(url), cover: cover, description: description, chapters: chapterLinks(doc, abs(url)) };
      }));
    },
    scrapeChapters: function (url) {
      return result(get(abs(url)).then(function (doc) {
        return { contentType: "image", chapters: chapterLinks(doc, abs(url)) };
      }));
    },
    scrapePages: function (url) {
      return result(get(abs(url)).then(function (doc) {
        var pages = [];
        Array.prototype.forEach.call(doc.querySelectorAll("img[src]"), function (img) {
          var src = abs(img.getAttribute("src"));
          if (src && pages.indexOf(src) < 0) pages.push(src);
        });
        return { contentType: "image", pages: pages };
      }));
    }
  };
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
