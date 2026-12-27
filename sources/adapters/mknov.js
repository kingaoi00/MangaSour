var Scraper = (function () {
  var BASE = "https://mknov.com";
  var JSON_HEADERS = JSON.stringify({ Accept: "application/json" });
  var HTML_HEADERS = JSON.stringify({ Accept: "text/html" });

  function get(url, headers) {
    return window.HikariBridge.nativeHttpGet(url, headers || HTML_HEADERS).then(function (response) {
      if (typeof response !== "string") response = String(response == null ? "" : response);
      return response;
    });
  }
  function ok(data) { return { success: true, data: data }; }
  function fail(error) { return { success: false, error: String(error || "تعذر جلب المحتوى") }; }
  function abs(href) { try { return new URL(href, BASE).href; } catch (_) { return ""; } }
  function text(node) { return node ? (node.textContent || "").replace(/\s+/g, " ").trim() : ""; }
  function parse(html) { return new DOMParser().parseFromString(html, "text/html"); }
  function apiWorks(page) {
    return get(BASE + "/api/works?page=" + encodeURIComponent(page || 1), JSON_HEADERS).then(function (raw) {
      var data = JSON.parse(raw);
      if (!Array.isArray(data)) throw new Error("صيغة قائمة الأعمال غير متوقعة");
      return data.map(function (w) {
        return { id: String(w.id), url: BASE + "/novel/" + encodeURIComponent(w.slug || w.id), title: w.titleAr || w.title || "", description: w.description || "", author: w.author || "", translator: w.translator || "", genres: w.genres || [], year: w.year, status: w.status || "", chapterCount: w.totalChapters, views: w.totalViews, cover: w.image || "", contentType: "novel" };
      });
    });
  }
  var HOME_SECTIONS = [
    { id: "home", label: "قوائم المكتبة", options: [
      { section: "newest", label: "الروايات الجديدة" },
      { section: "views", label: "الأكثر مشاهدة" }
    ] }
  ];
  function getHomeSections() { return HOME_SECTIONS; }
  function scrapeLibrarySection(section, page) {
    var params = [];
    if (section === "newest") params.push("sort=newest");
    else if (section === "views") params.push("sort=views");
    else return Promise.reject(new Error("قسم قائمة غير معروف"));
    if (page && Number(page) > 1) params.push("page=" + encodeURIComponent(Number(page)));
    return get(BASE + "/library?" + params.join("&")).then(function (html) {
      var doc = parse(html), seen = {}, results = [];
      Array.prototype.forEach.call(doc.querySelectorAll('a[href*="/novel/"]'), function (a) {
        var href = abs(a.getAttribute("href")), match = href.match(/\/novel\/([^/?#]+)/);
        if (!match || /\/chapter\//.test(href) || seen[match[1]]) return;
        seen[match[1]] = true;
        var title = text(a).replace(/\s+\d+\s*ف.*$/u, "").trim();
        if (title) results.push({ id: match[1], url: href, title: title, contentType: "novel" });
      });
      return results;
    });
  }
  function scrapeHome(options) {
    options = options || {};
    if (!options.section) return apiWorks(1).then(ok).catch(fail);
    return scrapeLibrarySection(String(options.section), options.page).then(ok).catch(fail);
  }
  function scrapeSearch(query, page) {
    var url = BASE + "/library?search=" + encodeURIComponent(query || "");
    if (page && page > 1) url += "&page=" + encodeURIComponent(page);
    return get(url).then(function (html) {
      var doc = parse(html), seen = {}, results = [];
      Array.prototype.forEach.call(doc.querySelectorAll('a[href*="/novel/"]'), function (a) {
        var href = abs(a.getAttribute("href")), match = href.match(/\/novel\/([^/?#]+)/);
        if (!match || /\/chapter\//.test(href) || seen[match[1]]) return;
        seen[match[1]] = true;
        var title = text(a).replace(/\s+\d+\s*ف.*$/u, "").trim();
        if (title) results.push({ id: match[1], url: href, title: title, contentType: "novel" });
      });
      return ok(results);
    }).catch(fail);
  }
  function scrapeDetails(url) {
    return get(abs(url)).then(function (html) {
      var doc = parse(html), title = text(doc.querySelector("h1")), chapters = [], seen = {};
      Array.prototype.forEach.call(doc.querySelectorAll('a[href*="/novel/"][href*="/chapter/"]'), function (a) {
        var href = abs(a.getAttribute("href"));
        if (seen[href]) return;
        seen[href] = true;
        chapters.push({ title: text(a), url: href });
      });
      var description = "";
      Array.prototype.forEach.call(doc.querySelectorAll("p"), function (p) { if (!description && text(p).length > 40) description = text(p); });
      var status = "", info = text(doc.body);
      var sm = info.match(/الحالة\s*:\s*([^\n]+)/); if (sm) status = sm[1].trim();
      return ok({ id: (abs(url).match(/\/novel\/([^/?#]+)/) || [," "])[1].trim(), url: abs(url), title: title, description: description, status: status, chapters: chapters, contentType: "novel" });
    }).catch(fail);
  }
  function scrapeChapters(url) { return scrapeDetails(url).then(function (r) { return r.success ? ok(r.data.chapters || []) : r; }); }
  function scrapePages(url) {
    return get(abs(url)).then(function (html) {
      var doc = parse(html), title = text(doc.querySelector("h1")), body = text(doc.body);
      var chapterTitle = "";
      var m = body.match(/الفصل\s+[^\n]{1,180}/); if (m) chapterTitle = m[0].trim();
      var content = "";
      // الصفحات المرئية تعرض نص الفصل، لكن لم يظهر محدد DOM موثوق يمكن عزله؛ لا نعيد نص الصفحة الكامل الملوث بعناصر غير المحتوى.
      if (!title || !chapterTitle) return fail("تعذر تحديد عنوان الفصل ومحتواه من HTML العام دون محدد موثوق");
      return ok({ url: abs(url), title: chapterTitle, content: content, contentType: "novel" });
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
