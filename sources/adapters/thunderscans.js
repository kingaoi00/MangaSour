var Scraper = (function(){
  var BASE = "https://en-thunderscans.com";
  var HEADERS = JSON.stringify({"User-Agent":"Mozilla/5.0 (compatible; HikariManga/1.0)"});
  function ok(data){ return {success:true,data:data}; }
  function fail(error){ return {success:false,error:String(error)}; }
  function argValue(x, keys){
    if (typeof x === "string") return x;
    x = x || {};
    for (var i=0;i<keys.length;i++) if (x[keys[i]] != null) return x[keys[i]];
    return "";
  }
  function getDoc(url){
    var raw = window.HikariBridge.nativeHttpGet(url, HEADERS);
    if (raw && typeof raw === "object" && raw.body != null) raw = raw.body;
    if (typeof raw !== "string") raw = String(raw || "");
    if (!raw) throw new Error("Empty response");
    return new DOMParser().parseFromString(raw, "text/html");
  }
  function abs(url){ try { return new URL(url, BASE).href; } catch(e){ return url || ""; } }
  function text(el){ return el ? (el.textContent || "").replace(/\s+/g," ").trim() : ""; }
  function cardData(card){
    var a = card.querySelector(".bsx a[href]") || card.querySelector("a[href]");
    if (!a) return null;
    var title = a.getAttribute("title") || text(card.querySelector(".tt")) || text(a);
    var img = card.querySelector("img");
    var chapter = card.querySelector(".epxs");
    var status = card.querySelector(".status");
    var score = card.querySelector(".numscore");
    return {title:title,url:abs(a.getAttribute("href")),cover:img ? abs(img.getAttribute("src") || img.getAttribute("data-src")) : "",latestChapter:text(chapter),status:text(status),rating:text(score)};
  }
  var HOME_SECTIONS = [
    {id:"latest",label:"Latest Comics",options:{section:"latest"}},
    {id:"popular",label:"Popular Comics",options:{section:"popular"}},
    {id:"completed",label:"Completed",options:{section:"completed"}},
    {id:"ongoing",label:"Ongoing",options:{section:"ongoing"}},
    {id:"hiatus",label:"Hiatus",options:{section:"hiatus"}},
    {id:"manga",label:"Manga",options:{section:"manga"}},
    {id:"manhwa",label:"Manhwa",options:{section:"manhwa"}},
    {id:"manhua",label:"Manhua",options:{section:"manhua"}},
    {id:"comic",label:"Comics",options:{section:"comic"}},
    {id:"novel",label:"Novels",options:{section:"novel"}}
  ];
  function getHomeSections(){ return HOME_SECTIONS; }
  function scrapeHome(options){
    try {
      var opts=options||{}; var section=opts.section; var page=parseInt(opts.page,10); var url=BASE;
      if(section){
        var params=[];
        if(section==="latest") params.push("order=latest");
        else if(section==="popular") params.push("order=popular");
        else if(section==="completed"||section==="ongoing"||section==="hiatus") params.push("status="+encodeURIComponent(section));
        else if(section==="manga"||section==="manhwa"||section==="manhua"||section==="comic"||section==="novel") params.push("type="+encodeURIComponent(section));
        else return fail("Unknown home section: "+section);
        if(page>1) params.push("page="+page);
        url=BASE+"/comics/?"+params.join("&");
      }
      var d=getDoc(url); var items=[]; Array.prototype.forEach.call(d.querySelectorAll(".bs"),function(c){var x=cardData(c);if(x)items.push(x);}); return ok({contentType:"comic",items:items});
    }
    catch(e){ return fail(e.message || e); }
  }
  function scrapeSearch(query){
    try { var q=argValue(query,["query","keyword","search"]); var d=getDoc(BASE + "/?s=" + encodeURIComponent(q)); var items=[]; Array.prototype.forEach.call(d.querySelectorAll(".bs"),function(c){var x=cardData(c);if(x)items.push(x);}); return ok({contentType:"comic",query:q,items:items}); }
    catch(e){ return fail(e.message || e); }
  }
  function scrapeDetails(input){
    try { var url=abs(argValue(input,["url","link","id"])); if(url===BASE+"/") return fail("Series URL required"); var d=getDoc(url); var root=d.querySelector(".manga-info") || d.querySelector("#content"); if(!root) return fail("Series detail structure not found");
      var title=text(root.querySelector("h1")) || text(d.querySelector("h1")); var chapters=[];
      Array.prototype.forEach.call(d.querySelectorAll(".chapterlist a[href]"),function(a){chapters.push({title:text(a),url:abs(a.getAttribute("href"))});});
      var cover=root.querySelector("img"); var synopsis=root.querySelector(".description") || root.querySelector(".desc");
      return ok({contentType:"comic",title:title,url:url,cover:cover?abs(cover.getAttribute("src")||cover.getAttribute("data-src")):"",synopsis:text(synopsis),chapters:chapters});
    } catch(e){ return fail(e.message || e); }
  }
  function scrapeChapters(input){
    var r=scrapeDetails(input); if(!r.success) return r;
    return ok({contentType:"comic",seriesTitle:r.data.title,chapters:r.data.chapters});
  }
  function scrapePages(input){
    try { var url=abs(argValue(input,["url","link","id"])); if(url===BASE+"/") return fail("Chapter URL required"); var d=getDoc(url); var body=d.querySelector(".readercontent .chapterbody"); if(!body) body=d.querySelector(".chapterbody");
      var allText=text(body || d.querySelector("#content"));
      if(/This chapter is locked|Buy now|Free in/i.test(allText)) return fail("Chapter is locked behind purchase/coins; access not attempted");
      if(!body) return fail("Chapter reader not found");
      var pages=[]; Array.prototype.forEach.call(body.querySelectorAll("img"),function(img){var src=img.getAttribute("data-src")||img.getAttribute("src"); if(src && !/readerarea\.svg/i.test(src)) pages.push(abs(src));});
      if(!pages.length) return fail("No publicly available chapter page images found");
      return ok({contentType:"comic",chapterTitle:text(body.querySelector("h1"))||text(d.querySelector("h1")),pages:pages});
    } catch(e){ return fail(e.message || e); }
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
