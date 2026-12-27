var Scraper = (function(){
  var BASE = "https://wuxiaworld.site";
  var HEADERS = JSON.stringify({"User-Agent":"Mozilla/5.0"});
  function fail(e){ return {success:false,error:String(e && e.message ? e.message : e)}; }
  function text(el){ return el ? (el.textContent || "").trim().replace(/\s+/g," ") : ""; }
  function abs(url){ try { return new URL(url, BASE).href; } catch(e) { return url || ""; } }
  function request(url){
    try {
      var raw = window.HikariBridge.nativeHttpGet(url, HEADERS);
      if (typeof raw === "string") return raw;
      if (raw && typeof raw.body === "string") return raw.body;
      if (raw && typeof raw.data === "string") return raw.data;
      throw new Error("Unexpected nativeHttpGet response");
    } catch(e) { throw e; }
  }
  function doc(url){ return new DOMParser().parseFromString(request(url), "text/html"); }
  function novelCard(a){
    var box = a;
    for (var i=0; i<4 && box.parentElement; i++) box=box.parentElement;
    var title = text(a.querySelector("h3")) || text(a);
    var ps = box.querySelectorAll("p");
    var synopsis = "";
    for (var j=0;j<ps.length;j++){ var s=text(ps[j]); if(s.length>90){ synopsis=s; break; } }
    return {title:title,url:abs(a.getAttribute("href")),cover:"",description:synopsis,contentType:"novel"};
  }
  var HOME_SECTIONS = [
    {id:"all_novels",label:"All Novels",options:{section:"all_novels"}},
    {id:"popular",label:"Popular Right Now",options:{section:"popular"}},
    {id:"latest_releases",label:"Latest Releases",options:{section:"latest_releases"}},
    {id:"weekly_rankings",label:"Weekly Rankings",options:{section:"weekly_rankings"}},
    {id:"latest_updates",label:"Latest Chapter Updates",options:{section:"latest_updates"}}
  ];
  function getHomeSections(){ return HOME_SECTIONS; }
  function homeUrl(options){
    var section=options && options.section;
    var page=options && options.page;
    var url;
    if(!section) return BASE+"/";
    if(section==="all_novels") url=BASE+"/novels-list";
    else if(section==="popular" || section==="weekly_rankings") url=BASE+"/novels-list?sortBy=rating&sortOrder=desc";
    else if(section==="latest_releases") url=BASE+"/novels-list?sortBy=createdAt&sortOrder=desc";
    else if(section==="latest_updates") url=BASE+"/latest-updates";
    else throw new Error("Unknown home section: "+section);
    if(page && Number(page)>1 && section!=="latest_updates") url+=(url.indexOf("?")>=0?"&":"?")+"page="+encodeURIComponent(String(Math.floor(Number(page))));
    return url;
  }
  function scrapeHome(options){
    try {
      var d=doc(homeUrl(options));
      var seen={}, items=[];
      var links=d.querySelectorAll('a[href^="/novel/"]');
      for(var i=0;i<links.length;i++){
        var href=links[i].getAttribute("href");
        if(!href || /\/(chapter-[^/]+|chapters)$/.test(href) || seen[href]) continue;
        seen[href]=1; items.push(novelCard(links[i]));
      }
      return {success:true,data:{contentType:"novel",items:items}};
    } catch(e){ return fail(e); }
  }
  function scrapeSearch(query){
    try {
      var q=typeof query==="string"?query:(query&& (query.query||query.keyword||query.search))||"";
      var url=BASE+"/novels-list"+(q?"?search="+encodeURIComponent(q):"");
      var d=doc(url), links=d.querySelectorAll('a[href^="/novel/"]'), items=[], seen={};
      for(var i=0;i<links.length;i++){
        var h=links[i].getAttribute("href");
        if(!h || /\/(chapter-[^/]+|chapters)$/.test(h) || seen[h]) continue;
        seen[h]=1; items.push(novelCard(links[i]));
      }
      return {success:true,data:{contentType:"novel",items:items}};
    } catch(e){ return fail(e); }
  }
  function scrapeDetails(input){
    try {
      var url=typeof input==="string"?input:(input&&(input.url||input.link||input.id))||"";
      if(!url) throw new Error("Novel URL is required");
      var d=doc(abs(url)), h=d.querySelector("main h1")||d.querySelector("h1");
      var description="", heads=d.querySelectorAll("h2");
      for(var i=0;i<heads.length;i++) if(text(heads[i]).toLowerCase()==="synopsis"){
        var p=heads[i].nextElementSibling; while(p && p.tagName!=="P") p=p.nextElementSibling;
        description=text(p); break;
      }
      return {success:true,data:{title:text(h),url:abs(url),description:description,contentType:"novel",chaptersUrl:abs(url).replace(/\/$/,"")+"/chapters"}};
    } catch(e){ return fail(e); }
  }
  function scrapeChapters(input){
    try {
      var url=typeof input==="string"?input:(input&&(input.url||input.link||input.id))||"";
      if(!url) throw new Error("Novel URL is required");
      url=abs(url).replace(/\/(chapters|chapter-[^/]+)\/?$/,"").replace(/\/$/,"");
      var d=doc(url+"/chapters"), links=d.querySelectorAll('a[href*="/chapter-"]'), chapters=[], seen={};
      for(var i=0;i<links.length;i++){
        var h=abs(links[i].getAttribute("href"));
        if(seen[h]) continue; seen[h]=1;
        chapters.push({title:text(links[i]),url:h,contentType:"novel"});
      }
      return {success:true,data:{contentType:"novel",chapters:chapters}};
    } catch(e){ return fail(e); }
  }
  function scrapePages(input){
    try {
      var url=typeof input==="string"?input:(input&&(input.url||input.link||input.id))||"";
      if(!url) throw new Error("Chapter URL is required");
      var d=doc(abs(url)), article=d.querySelector("article.chapter-content");
      if(!article) throw new Error("Chapter content article not found");
      var title=text(article.querySelector("h1")), paragraphs=article.querySelectorAll("p"), out=[];
      for(var i=0;i<paragraphs.length;i++){ var s=text(paragraphs[i]); if(s) out.push(s); }
      return {success:true,data:{contentType:"novel",title:title,content:out.join("\n\n"),pages:[]}};
    } catch(e){ return fail(e); }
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
