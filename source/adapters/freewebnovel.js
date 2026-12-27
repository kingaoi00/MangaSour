var Scraper = (function(){
  var BASE = "https://freewebnovel.com";
  function fail(message){ return {success:false,error:String(message || "Request failed")}; }
  function clean(node){ return node ? (node.textContent || "").replace(/\s+/g," ").trim() : ""; }
  function abs(href){ try { return new URL(href, BASE).href; } catch(e) { return ""; } }
  function request(url){
    return window.HikariBridge.nativeHttpGet(url, JSON.stringify({"User-Agent":"Mozilla/5.0","Accept":"text/html,application/xhtml+xml"}));
  }
  function getDoc(url){
    return request(url).then(function(raw){
      var text = typeof raw === "string" ? raw : (raw && (raw.body || raw.responseText || raw.data));
      if (typeof text !== "string") throw new Error("Unexpected HTTP response");
      if (/captcha|verify you are human|access denied/i.test(text) && !/<(html|body)/i.test(text)) throw new Error("Site access challenge or denial");
      return new DOMParser().parseFromString(text,"text/html");
    });
  }
  function novelLinks(doc){
    var seen = {}, out = [];
    Array.prototype.forEach.call(doc.querySelectorAll('a[href*="/novel/"]'), function(a){
      var url = abs(a.getAttribute("href"));
      if (!url || /\/chapter[-/]/i.test(url) || seen[url]) return;
      var title = clean(a);
      if (!title) return;
      seen[url] = true;
      out.push({title:title,url:url});
    });
    return out;
  }
  var HOME_SECTIONS = [
    {id:"novel_lists",label:"Novel lists",options:{section:"latest_novels"}},
    {id:"latest_release",label:"Latest Release",options:{section:"latest_release"}},
    {id:"popular",label:"Most Popular",options:{section:"popular"}},
    {id:"completed_novels",label:"Completed Novels",options:{section:"completed_novels"}},
    {id:"latest_release_english",label:"Latest Release — English Novel",options:{section:"latest_release_english"}},
    {id:"latest_release_chinese",label:"Latest Release — Chinese Novel",options:{section:"latest_release_chinese"}},
    {id:"popular_completed",label:"Most Popular — Completed",options:{section:"popular_completed"}}
  ];
  var HOME_PATHS = {
    latest_novels:"/sort/latest-novel",
    latest_release:"/sort/latest-release",
    popular:"/sort/most-popular",
    completed_novels:"/sort/completed-novel",
    latest_release_english:"/sort/latest-release/english-novel",
    latest_release_chinese:"/sort/latest-release/chinese-novel",
    popular_completed:"/sort/most-popular/completed"
  };
  function getHomeSections(){ return HOME_SECTIONS.map(function(s){ return {id:s.id,label:s.label,options:{section:s.options.section}}; }); }
  function scrapeHome(options){
    options = options && typeof options === "object" ? options : {};
    var section = options.section || "popular", path = HOME_PATHS[section];
    if (!path) return Promise.resolve(fail("Unknown home section"));
    var url = BASE + path;
    function fetchPage(target){
      return getDoc(target).then(function(doc){ return {success:true,data:{contentType:"novel",title:clean(doc.querySelector("h1")),items:novelLinks(doc),url:target}}; });
    }
    var page = Number(options.page || 1);
    if (!isFinite(page) || page < 1 || Math.floor(page) !== page) return Promise.resolve(fail("Invalid page number"));
    if (page === 1) return fetchPage(url).catch(fail);
    return getDoc(url).then(function(doc){
      var target = "";
      Array.prototype.forEach.call(doc.querySelectorAll("a[href]"),function(a){
        if (clean(a) === String(page)) { var href = abs(a.getAttribute("href")); if (href && href.indexOf(BASE + path) === 0) target = href; }
      });
      if (!target) throw new Error("Requested page link is not exposed by the listing page");
      return fetchPage(target);
    }).catch(fail);
  }
  function scrapeSearch(query){
    var q = typeof query === "string" ? query : (query && (query.query || query.keyword)) || "";
    return getDoc(BASE + "/search?keyword=" + encodeURIComponent(q)).then(function(doc){ return {success:true,data:{contentType:"novel",query:q,items:novelLinks(doc)}}; }).catch(fail);
  }
  function scrapeDetails(url){
    return getDoc(abs(url)).then(function(doc){
      var title = clean(doc.querySelector("h1"));
      var desc = "";
      var summary = Array.prototype.find.call(doc.querySelectorAll("h2,h3,h4"),function(h){ return /summary/i.test(clean(h)); });
      if(summary){ var n=summary.nextElementSibling; while(n && !desc){ if(clean(n)) desc=clean(n); n=n.nextElementSibling; } }
      var chapters = [];
      Array.prototype.forEach.call(doc.querySelectorAll('a[href*="/chapter-"]'),function(a){ var href=abs(a.getAttribute("href")); var text=clean(a); if(href && text) chapters.push({title:text,url:href}); });
      var dedup={}, unique=[]; chapters.forEach(function(c){ if(!dedup[c.url]){dedup[c.url]=1;unique.push(c);} });
      return {success:true,data:{contentType:"novel",title:title,url:abs(url),description:desc,chapters:unique}};
    }).catch(fail);
  }
  function scrapeChapters(url){
    return scrapeDetails(url).then(function(r){ if(!r.success)return r; return {success:true,data:{contentType:"novel",url:r.data.url,chapters:r.data.chapters}}; });
  }
  function scrapePages(url){
    return getDoc(abs(url)).then(function(doc){
      var title=clean(doc.querySelector("h1")), body="";
      var paras=Array.prototype.map.call(doc.querySelectorAll("p"),clean).filter(function(t){return t.length>0;});
      body=paras.join("\n\n");
      if(!body) return fail("No readable chapter paragraphs were found");
      var links=[]; Array.prototype.forEach.call(doc.querySelectorAll('a[href*="/chapter-"]'),function(a){var h=abs(a.getAttribute("href"));if(h)links.push({title:clean(a),url:h});});
      return {success:true,data:{contentType:"novel",title:title,url:abs(url),content:body,chapterLinks:links}};
    }).catch(fail);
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
