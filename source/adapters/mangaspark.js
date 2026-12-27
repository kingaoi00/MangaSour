var Scraper = (function(){
  var BASE = "https://sparkmanga.net";
  var HEADERS = JSON.stringify({"User-Agent":"Mozilla/5.0"});
  var HOME_SECTIONS = [{id:"latest_chapters",label:"جديد الفصول",options:{section:"latest_chapters"}}];
  function fail(message) { return {success:false,error:message}; }
  function getDocument(url) {
    return window.HikariBridge.nativeHttpGet(url, HEADERS).then(function(response) {
      if (!response || response.status < 200 || response.status >= 300) {
        throw new Error("HTTP response unavailable or blocked" + (response && response.status ? " (" + response.status + ")" : ""));
      }
      var body = typeof response === "string" ? response : (response.body || response.data || response.responseText || "");
      if (!body) throw new Error("Empty HTML response");
      return new DOMParser().parseFromString(body, "text/html");
    });
  }
  function abs(href) { try { return new URL(href, BASE).href; } catch (_) { return ""; } }
  function cards(doc) {
    return Array.prototype.map.call(doc.querySelectorAll(".page-item-detail.manga"), function(card) {
      var a = card.querySelector(".post-title a");
      if (!a || !a.href) return null;
      var image = card.querySelector(".item-thumb img");
      return {
        title: (a.textContent || "").trim(),
        url: abs(a.getAttribute("href")),
        image: image ? (image.getAttribute("src") || image.getAttribute("data-src") || "") : "",
        chapters: Array.prototype.map.call(card.querySelectorAll(".list-chapter a"), function(ch) {
          return {title:(ch.textContent || "").trim(),url:abs(ch.getAttribute("href"))};
        })
      };
    }).filter(Boolean);
  }
  function getHomeSections() { return HOME_SECTIONS; }
  function scrapeHome(options) {
    options = options || {};
    var section = options.section || "latest_chapters";
    var page = options.page == null ? 1 : Number(options.page);
    if (section !== "latest_chapters") return Promise.resolve(fail("قسم الفهرس غير معروف"));
    if (!isFinite(page) || page !== 1) return Promise.resolve(fail("لم يتم التحقق من ترقيم صفحات هذا القسم"));
    return getDocument(BASE + "/").then(function(doc) {
      var data = cards(doc);
      if (!data.length) return fail("لم يُعثر على بطاقات الفهرس المعروفة في HTML العام");
      return {success:true,data:{contentType:"manga",items:data}};
    }).catch(function(e) { return fail(String(e.message || e)); });
  }
  function scrapeSearch(query) {
    var term = typeof query === "string" ? query : (query && (query.query || query.keyword || query.title)) || "";
    var url = BASE + "/?s=" + encodeURIComponent(term) + "&post_type=wp-manga&m_orderby=trending";
    return getDocument(url).then(function(doc) {
      return {success:true,data:{contentType:"manga",items:cards(doc)}};
    }).catch(function(e) { return fail(String(e.message || e)); });
  }
  function scrapeDetails(url) {
    if (!url) return fail("يلزم رابط صفحة المانغا");
    return getDocument(abs(url)).then(function(doc) {
      var title = doc.querySelector("h1");
      if (!title) return fail("تعذر تحديد عنوان التفاصيل من HTML المتاح");
      return fail("صفحات التفاصيل حُجبت عند الفحص المباشر؛ لا تتوفر محددات تفاصيل مؤكدة");
    }).catch(function(e) { return fail(String(e.message || e)); });
  }
  function scrapeChapters(url) {
    if (!url) return fail("يلزم رابط صفحة المانغا");
    return getDocument(abs(url)).then(function() {
      return fail("صفحات التفاصيل حُجبت عند الفحص المباشر؛ لا تتوفر محددات قائمة الفصول مؤكدة");
    }).catch(function(e) { return fail(String(e.message || e)); });
  }
  function scrapePages(url) {
    if (!url) return fail("يلزم رابط صفحة الفصل");
    return getDocument(abs(url)).then(function() {
      return fail("HTML الفصل لم يكن متاحًا للفحص المباشر، لذلك لم يُخمن محدد صور الصفحات");
    }).catch(function(e) { return fail(String(e.message || e)); });
  }
  return {scrapeHome:scrapeHome,getHomeSections:getHomeSections,scrapeSearch:scrapeSearch,scrapeDetails:scrapeDetails,scrapeChapters:scrapeChapters,scrapePages:scrapePages};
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
