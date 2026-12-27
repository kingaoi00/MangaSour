var Scraper = (function () {
  var BASE = "https://lightnovelworld.net";
  var HEADERS = JSON.stringify({ "User-Agent": "Mozilla/5.0" });

  function get(url) {
    return window.HikariBridge.nativeHttpGet(url, HEADERS).then(function (response) {
      var text = typeof response === "string" ? response : (response && (response.body || response.data || response.responseText)) || "";
      if (!text && response && response.status && response.status >= 400) throw new Error("HTTP " + response.status);
      return new DOMParser().parseFromString(text, "text/html");
    });
  }
  function txt(el) { return el ? el.textContent.replace(/\s+/g, " ").trim() : ""; }
  function abs(href) { try { return new URL(href, BASE).href; } catch (_) { return ""; } }
  function fail(e) { return { success: false, error: String(e && e.message || e) }; }
  function novelCards(doc) {
    return Array.prototype.map.call(doc.querySelectorAll("article.maindet"), function (card) {
      var a = card.querySelector('.mdthumb a[href*="/novel/"]') || card.querySelector('a[href*="/novel/"]');
      if (!a) return null;
      var img = card.querySelector(".mdthumb img");
      var ch = card.querySelector(".nchapter a");
      return { title: a.getAttribute("title") || txt(a), url: abs(a.getAttribute("href")), cover: img ? abs(img.getAttribute("src")) : "", latestChapter: ch ? txt(ch) : "", latestChapterUrl: ch ? abs(ch.getAttribute("href")) : "" };
    }).filter(Boolean);
  }
  var HOME_SECTIONS = [
    { id: "series_lists", label: "Series Lists (Latest Update)", options: { section: "series_lists", page: 1 } },
    { id: "web_novel", label: "Web Novel", options: { section: "web_novel", page: 1 } },
    { id: "action", label: "Action", options: { section: "action", page: 1 } }
  ];
  function homeUrl(options) {
    options = options || {};
    var section = options.section || "";
    var page = Math.max(1, parseInt(options.page, 10) || 1);
    if (!section) return BASE + "/";
    var url;
    if (section === "series_lists") {
      url = new URL("/novel/", BASE);
      url.searchParams.set("status", "");
      url.searchParams.set("type", "");
      url.searchParams.set("order", "update");
    } else if (section === "web_novel") {
      url = new URL("/type/web-novel/", BASE);
    } else if (section === "action") {
      url = new URL("/genre/action/", BASE);
    } else {
      throw new Error("قسم غير مدعوم؛ استخدم getHomeSections() لمعرفة الأقسام المثبتة");
    }
    if (page > 1) url.searchParams.set("page", String(page));
    return url.href;
  }
  function scrapeHome(options) {
    var url;
    try { url = homeUrl(options); } catch (e) { return Promise.resolve(fail(e)); }
    return get(url).then(function (doc) { return { success: true, data: { contentType: "novel", novels: novelCards(doc) } }; }).catch(fail);
  }
  function getHomeSections() { return HOME_SECTIONS; }
  function scrapeSearch(query) {
    return get(BASE + "/novel/?status=&type=&order=update").then(function (doc) {
      var forms = Array.prototype.slice.call(doc.querySelectorAll("form"));
      var form = forms.filter(function (f) { return f.querySelector('input[type="search"],input[name="s"],input[name="search"],input[placeholder*="Search" i]'); })[0];
      if (!form) throw new Error("لم يُعثر على نموذج بحث قابل للتحقق في الفهرس العام");
      var field = form.querySelector('input[type="search"],input[name="s"],input[name="search"],input[placeholder*="Search" i]');
      var name = field.getAttribute("name");
      if (!name) throw new Error("حقل البحث بلا اسم إرسال ظاهر");
      var url = new URL(form.getAttribute("action") || "/novel/", BASE);
      url.searchParams.set(name, String(query || ""));
      return get(url.href);
    }).then(function (doc) { return { success: true, data: { contentType: "novel", novels: novelCards(doc) } }; }).catch(fail);
  }
  function scrapeDetails(url) {
    return get(abs(url)).then(function (doc) {
      var title = txt(doc.querySelector("h1"));
      var synopsis = "";
      var headings = Array.prototype.slice.call(doc.querySelectorAll("h2,h3"));
      var synopsisHead = headings.filter(function (h) { return /^Synopsis$/i.test(txt(h)); })[0];
      if (synopsisHead) { var next = synopsisHead.nextElementSibling; synopsis = txt(next); }
      var chapters = Array.prototype.map.call(doc.querySelectorAll('a[href*="chapter-"]'), function (a) { return { title: txt(a), url: abs(a.getAttribute("href")) }; }).filter(function (c) { return c.title && c.url; });
      var firstLast = Array.prototype.map.call(doc.querySelectorAll(".lastend a"), function (a) { return { title: txt(a), url: abs(a.getAttribute("href")) }; });
      return { success: true, data: { contentType: "novel", title: title, url: abs(url), synopsis: synopsis, chapters: chapters, firstAndLatest: firstLast } };
    }).catch(fail);
  }
  function scrapeChapters(url) {
    return scrapeDetails(url).then(function (result) {
      if (!result.success) return result;
      return { success: true, data: { contentType: "novel", chapters: result.data.chapters, firstAndLatest: result.data.firstAndLatest } };
    });
  }
  function scrapePages(url) {
    return get(abs(url)).then(function (doc) {
      var title = txt(doc.querySelector("h1")) || txt(doc.querySelector("h2"));
      var body = doc.querySelector(".entry-content") || doc.querySelector("article");
      if (!body) throw new Error("لم يمكن تحديد حاوية نص الفصل من HTML المستلم");
      return { success: true, data: { contentType: "novel", title: title, url: abs(url), text: txt(body), pages: [] } };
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
