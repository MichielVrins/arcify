const m={URL_SUGGESTION:"url-suggestion",SEARCH_QUERY:"search-query",AUTOCOMPLETE_SUGGESTION:"autocomplete-suggestion",OPEN_TAB:"open-tab",PINNED_TAB:"pinned-tab",BOOKMARK:"bookmark",HISTORY:"history",TOP_SITE:"top-site"},Y={"google.com":"Google","bing.com":"Bing","duckduckgo.com":"DuckDuckGo","yahoo.com":"Yahoo","chatgpt.com":"ChatGPT","openai.com":"OpenAI","anthropic.com":"Anthropic","claude.ai":"Claude","copilot.microsoft.com":"Copilot","bard.google.com":"Bard","perplexity.ai":"Perplexity","facebook.com":"Facebook","meta.com":"Meta","twitter.com":"Twitter","x.com":"X","linkedin.com":"LinkedIn","instagram.com":"Instagram","tiktok.com":"TikTok","snapchat.com":"Snapchat","pinterest.com":"Pinterest","tumblr.com":"Tumblr","reddit.com":"Reddit","discord.com":"Discord","telegram.org":"Telegram","whatsapp.com":"WhatsApp","signal.org":"Signal","github.com":"GitHub","gitlab.com":"GitLab","bitbucket.org":"Bitbucket","stackoverflow.com":"Stack Overflow","stackexchange.com":"Stack Exchange","codepen.io":"CodePen","jsfiddle.net":"JSFiddle","codesandbox.io":"CodeSandbox","replit.com":"Replit","vercel.com":"Vercel","netlify.com":"Netlify","heroku.com":"Heroku","aws.amazon.com":"AWS","cloud.google.com":"Google Cloud","azure.microsoft.com":"Azure","digitalocean.com":"DigitalOcean","youtube.com":"YouTube","netflix.com":"Netflix","hulu.com":"Hulu","disneyplus.com":"Disney+","primevideo.com":"Prime Video","hbomax.com":"HBO Max","twitch.tv":"Twitch","vimeo.com":"Vimeo","dailymotion.com":"Dailymotion","tiktok.com":"TikTok","spotify.com":"Spotify","apple.com/music":"Apple Music","music.youtube.com":"YouTube Music","soundcloud.com":"SoundCloud","pandora.com":"Pandora","amazon.com":"Amazon","ebay.com":"eBay","etsy.com":"Etsy","walmart.com":"Walmart","target.com":"Target","bestbuy.com":"Best Buy","costco.com":"Costco","alibaba.com":"Alibaba","aliexpress.com":"AliExpress","shopify.com":"Shopify","squarespace.com":"Squarespace","wix.com":"Wix","wordpress.com":"WordPress","cnn.com":"CNN","bbc.com":"BBC","nytimes.com":"New York Times","washingtonpost.com":"Washington Post","theguardian.com":"The Guardian","reuters.com":"Reuters","ap.org":"Associated Press","npr.org":"NPR","foxnews.com":"Fox News","msnbc.com":"MSNBC","bloomberg.com":"Bloomberg","wsj.com":"Wall Street Journal","economist.com":"The Economist","techcrunch.com":"TechCrunch","theverge.com":"The Verge","ars-technica.com":"Ars Technica","microsoft.com":"Microsoft","apple.com":"Apple","adobe.com":"Adobe","salesforce.com":"Salesforce","atlassian.com":"Atlassian","slack.com":"Slack","zoom.us":"Zoom","teams.microsoft.com":"Microsoft Teams","meet.google.com":"Google Meet","notion.so":"Notion","airtable.com":"Airtable","trello.com":"Trello","asana.com":"Asana","monday.com":"Monday.com","dropbox.com":"Dropbox","box.com":"Box","onedrive.live.com":"OneDrive","drive.google.com":"Google Drive","figma.com":"Figma","sketch.com":"Sketch","canva.com":"Canva","behance.net":"Behance","dribbble.com":"Dribbble","unsplash.com":"Unsplash","pexels.com":"Pexels","shutterstock.com":"Shutterstock","gettyimages.com":"Getty Images","paypal.com":"PayPal","venmo.com":"Venmo","stripe.com":"Stripe","square.com":"Square","coinbase.com":"Coinbase","binance.com":"Binance","robinhood.com":"Robinhood","etrade.com":"E*TRADE","fidelity.com":"Fidelity","schwab.com":"Charles Schwab","expedia.com":"Expedia","booking.com":"Booking.com","airbnb.com":"Airbnb","uber.com":"Uber","lyft.com":"Lyft","maps.google.com":"Google Maps","waze.com":"Waze","tripadvisor.com":"TripAdvisor","kayak.com":"Kayak","priceline.com":"Priceline","coursera.org":"Coursera","udemy.com":"Udemy","edx.org":"edX","khanacademy.org":"Khan Academy","duolingo.com":"Duolingo","skillshare.com":"Skillshare","masterclass.com":"MasterClass","pluralsight.com":"Pluralsight","linkedin.com/learning":"LinkedIn Learning","gmail.com":"Gmail","outlook.com":"Outlook","mail.yahoo.com":"Yahoo Mail","protonmail.com":"ProtonMail","tutanota.com":"Tutanota","wikipedia.org":"Wikipedia","wikimedia.org":"Wikimedia","archive.org":"Internet Archive","dictionary.com":"Dictionary.com","merriam-webster.com":"Merriam-Webster","translate.google.com":"Google Translate","deepl.com":"DeepL","steam.com":"Steam","epicgames.com":"Epic Games","battle.net":"Battle.net","xbox.com":"Xbox","playstation.com":"PlayStation","nintendo.com":"Nintendo","roblox.com":"Roblox","minecraft.net":"Minecraft","webmd.com":"WebMD","mayoclinic.org":"Mayo Clinic","healthline.com":"Healthline","fitbit.com":"Fitbit","myfitnesspal.com":"MyFitnessPal","strava.com":"Strava"};let x=!1,S=!1,w=null;async function U(){if(!S)return w||(w=(async()=>{try{x=(await chrome.storage.sync.get({debugLoggingEnabled:!1})).debugLoggingEnabled||!1,chrome.storage.onChanged.addListener((e,o)=>{o==="sync"&&e.debugLoggingEnabled&&(x=e.debugLoggingEnabled.newValue||!1)}),S=!0}catch(t){console.error("[Logger] Failed to initialize:",t),x=!1,S=!0}})(),w)}function v(){return S?x:(typeof chrome<"u"&&chrome.storage&&!w&&U(),!1)}const a={log:function(...t){v()&&console.log(...t)},error:function(...t){v()&&console.error(...t)},warn:function(...t){v()&&console.warn(...t)},info:function(...t){v()&&console.info(...t)},debug:function(...t){v()&&console.debug(...t)},initialize:U};typeof chrome<"u"&&chrome.storage&&U();class j{constructor(){}extractWebsiteName(e){try{const o=this.normalizeHostname(e);if(!o)return e;const r=this.getCuratedName(o);return r||this.parseHostnameToName(o)}catch(o){return a.error("[WebsiteNameExtractor] Error extracting name:",o),this.parseHostnameToName(this.normalizeHostname(e))||e}}normalizeHostname(e){try{const o=/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(e)?e:`https://${e}`;let n=new URL(o).hostname.toLowerCase();return n.startsWith("www.")&&(n=n.substring(4)),n}catch{const o=e.match(/(?:https?:\/\/)?(?:www\.)?([^\/\?#]+)/);return o?o[1].toLowerCase():e}}getCuratedName(e){return Y[e]||null}parseHostnameToName(e){if(!e)return null;try{let o=e.replace(/^(www|m|mobile|app|api|cdn|static)\./,"");if(o=o.replace(/\.(com|org|net|edu|gov|mil|int|co|io|ly|me|tv|app|dev|ai)$/,""),o.includes(".")){const r=o.split(".");o=r[r.length-1]}return o.charAt(0).toUpperCase()+o.slice(1)}catch{return e}}}const Z=new j,$={INSTANT_SEARCH_QUERY:110,INSTANT_URL_SUGGESTION:110},G=100,L="archivedTabs",N="sidebarState",P="main",d={LINK:"link",FOLDER:"folder"},T={SIDEBAR:"sidebar",FAVORITE:"favorite"};function A(t){return Array.isArray(t)?t.map(e=>{if(!e||typeof e!="object")return null;const o=e.type===d.FOLDER?d.FOLDER:d.LINK,r={id:e.id||crypto.randomUUID?.()||`item-${Date.now()}-${Math.random().toString(16).slice(2)}`,type:o,title:e.title||(o===d.FOLDER?"Untitled":"Bookmark")};return o===d.FOLDER?r.children=A(e.children):(r.url=e.url||"",r.customTitle=e.customTitle===void 0?!0:!!e.customTitle,r.placement=e.placement===T.FAVORITE?T.FAVORITE:T.SIDEBAR),r}).filter(Boolean):[]}const F={generateUUID:function(){return"xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,function(t){var e=Math.random()*16|0,o=t=="x"?e:e&3|8;return o.toString(16)})},getFaviconUrl:function(t,e="16"){const o=new URL(chrome.runtime.getURL("/_favicon/"));return o.searchParams.set("pageUrl",t),o.searchParams.set("size",e),o.toString()},getPinnedUrlKey:function(t){if(!t)return"";try{const e=new URL(t);return`${e.origin}${e.pathname}`}catch{return String(t).split("#")[0].split("?")[0]}},getSettings:async function(){const t={autoArchiveEnabled:!1,autoArchiveIdleMinutes:360,enableSpotlight:!0,debugLoggingEnabled:!1,showAllOpenTabsInCollapsedFolders:!1,newTabPosition:"bottom"},e=await chrome.storage.sync.get(t);return a.log("Retrieved settings:",e),e},getDefaultSidebarState:async function(){const t="Home";return{id:P,uuid:this.generateUUID(),name:t,color:await this.getTabGroupColor(t),pinnedItems:[],pinnedTabIds:[],temporaryTabs:[],lastTab:null}},getSidebarState:async function(){const t=await chrome.storage.local.get([N]),e=await this.getDefaultSidebarState(),o=t[N]||e;return{...e,...o,id:P,pinnedItems:A(o?.pinnedItems),pinnedTabIds:Array.isArray(o?.pinnedTabIds)?o.pinnedTabIds:[],temporaryTabs:Array.isArray(o?.temporaryTabs)?o.temporaryTabs:[]}},saveSidebarState:async function(t){const e={...await this.getDefaultSidebarState(),...t,id:P,pinnedItems:A(t?.pinnedItems),pinnedTabIds:Array.isArray(t?.pinnedTabIds)?t.pinnedTabIds:[],temporaryTabs:Array.isArray(t?.temporaryTabs)?t.temporaryTabs:[]};return await chrome.storage.local.set({[N]:e}),e},getTabNameOverrides:async function(){return(await chrome.storage.local.get("tabNameOverridesById")).tabNameOverridesById||{}},saveTabNameOverrides:async function(t){await chrome.storage.local.set({tabNameOverridesById:t})},setTabNameOverride:async function(t,e,o){if(!t||!e||!o)return;const r=await this.getTabNameOverrides();try{const n=new URL(e).hostname;r[t]={name:o,originalDomain:n},await this.saveTabNameOverrides(r),a.log(`Override set for tab ${t}: ${o}`)}catch(n){a.error("Error setting override - invalid URL?",e,n)}},removeTabNameOverride:async function(t){if(!t)return;const e=await this.getTabNameOverrides();e[t]&&(delete e[t],await this.saveTabNameOverrides(e),a.log(`Override removed for tab ${t}`))},getPinnedTabStates:async function(){return(await chrome.storage.local.get("pinnedTabStatesById")).pinnedTabStatesById||{}},savePinnedTabStates:async function(t){await chrome.storage.local.set({pinnedTabStatesById:t||{}})},getPinnedTabState:async function(t){return t&&(await this.getPinnedTabStates())[t]||null},setPinnedTabState:async function(t,e){if(!t||!e)return;const o=await this.getPinnedTabStates();o[t]={pinnedUrl:e.pinnedUrl||null,bookmarkId:e.bookmarkId||null,pinnedItemId:e.pinnedItemId||null},await this.savePinnedTabStates(o)},walkPinnedItems:function(t,e,o=null){Array.isArray(t)&&t.forEach((r,n)=>{e(r,{parent:o,index:n}),r?.type===d.FOLDER&&this.walkPinnedItems(r.children||[],e,r)})},findPinnedItemById:function(t,e,o=null){if(!Array.isArray(t)||!e)return null;for(let r=0;r<t.length;r+=1){const n=t[r];if(n.id===e)return{item:n,parent:o,index:r,siblings:t};if(n.type===d.FOLDER){const i=this.findPinnedItemById(n.children||[],e,n);if(i)return i}}return null},findPinnedItemByUrl:function(t,e,o=null){if(!Array.isArray(t)||!e)return null;for(let r=0;r<t.length;r+=1){const n=t[r];if(n.type===d.LINK&&n.url===e)return{item:n,parent:o,index:r,siblings:t};if(n.type===d.FOLDER){const i=this.findPinnedItemByUrl(n.children||[],e,n);if(i)return i}}return null},removePinnedItemById:function(t,e){const o=this.findPinnedItemById(t,e);if(!o?.siblings)return null;const[r]=o.siblings.splice(o.index,1);return r||null},removePinnedItemByUrl:function(t,e){const o=this.findPinnedItemByUrl(t,e);if(!o?.siblings)return null;const[r]=o.siblings.splice(o.index,1);return r||null},createPinnedLinkItem:function({id:t,title:e,url:o,customTitle:r=!1}){return{id:t||this.generateUUID(),type:d.LINK,title:e||"Bookmark",url:o||"",customTitle:!!r,placement:T.SIDEBAR}},createPinnedFolderItem:function({id:t,title:e,children:o=[]}){return{id:t||this.generateUUID(),type:d.FOLDER,title:e||"Untitled",children:A(o)}},getPinnedItemTypeConstants:function(){return{...d}},getPinnedItemPlacementConstants:function(){return{...T}},removePinnedTabState:async function(t){if(!t)return;const e=await this.getPinnedTabStates();e[t]&&(delete e[t],await this.savePinnedTabStates(e))},getTabGroupColor:async function(t){const e=["grey","blue","red","yellow","green","pink","purple","cyan"],o=String(t||"Home");let r=0;for(let n=0;n<o.length;n+=1)r=(r<<5)-r+o.charCodeAt(n),r|=0;return e[Math.abs(r)%e.length]},isArchivingEnabled:async function(){return(await this.getSettings()).autoArchiveEnabled},getArchivedTabs:async function(){return(await chrome.storage.local.get(L))[L]||[]},saveArchivedTabs:async function(t){await chrome.storage.local.set({[L]:t})},addArchivedTab:async function(t){if(!t||!t.url||!t.name)return;const e=await this.getArchivedTabs();if(e.find(n=>n.url===t.url)){a.log(`Tab with URL already archived: ${t.name} (${t.url})`);return}const r={url:t.url,name:t.name,archivedAt:Date.now()};e.push(r),e.sort((n,i)=>i.archivedAt-n.archivedAt),e.length>G&&e.splice(G),await this.saveArchivedTabs(e),a.log(`Archived tab: ${t.name}`)},archiveTab:async function(t){try{const e=await chrome.tabs.get(t);if(!e)return;const o={url:e.url,name:e.title};await this.addArchivedTab(o),await chrome.tabs.remove(t)}catch(e){a.error(`Error archiving tab ${t}:`,e)}},removeArchivedTab:async function(t){if(!t)return;let e=await this.getArchivedTabs();e=e.filter(o=>o.url!==t),await this.saveArchivedTabs(e),a.log(`Removed archived tab: ${t}`)},restoreArchivedTab:async function(t){try{const e=await chrome.tabs.create({url:t.url,active:!0});return await this.removeArchivedTab(t.url),e}catch(e){throw a.error(`Error restoring archived tab ${t.url}:`,e),e}},setArchivingEnabled:async function(t){const e=await this.getSettings();e.autoArchiveEnabled=t,await chrome.storage.sync.set({autoArchiveEnabled:t})},setArchiveTime:async function(t){const e=await this.getSettings();e.autoArchiveIdleMinutes=t,await chrome.storage.sync.set({autoArchiveIdleMinutes:t})},adjustMenuPosition:function(t,e,o){if(!t.isConnected){a.warn("Menu must be in DOM to adjust position");return}const r=t.getBoundingClientRect(),n=window.innerWidth,i=window.innerHeight;let s=e,u=o;s+r.width>n&&(s=n-r.width-5),u+r.height>i&&(u=i-r.height-5),s<0&&(s=5),u<0&&(u=5),t.style.left=`${s}px`,t.style.top=`${u}px`}};class l{static normalizeURL(e){return/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(e)?e:`https://${e}`}static isURL(e){try{return new URL(e),!0}catch{}return/^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/.test(e)||e==="localhost"||e.startsWith("localhost:")?!0:/^(\d{1,3}\.){3}\d{1,3}(:\d+)?$/.test(e)?e.split(":")[0].split(".").every(n=>{const i=parseInt(n,10);return i>=0&&i<=255}):!!/^[a-zA-Z0-9-]+\.(com|org|net|edu|gov|mil|int|co|io|ly|me|tv|app|dev|ai)([/\?#].*)?$/.test(e)}static generateInstantSuggestion(e){const o=e.trim();if(!o)return null;if(l.isURL(o)){const r=l.normalizeURL(o),n=l.extractWebsiteName(r);return{type:m.URL_SUGGESTION,title:n,url:r,score:$.INSTANT_URL_SUGGESTION,metadata:{originalInput:o},domain:"",favicon:null}}else return{type:m.SEARCH_QUERY,title:`Search for "${o}"`,url:"",score:$.INSTANT_SEARCH_QUERY,metadata:{query:o},domain:"",favicon:null}}static escapeHtml(e){const o=document.createElement("div");return o.textContent=e,o.innerHTML}static extractWebsiteName(e){try{return Z.extractWebsiteName(e)}catch(o){a.error("[SpotlightUtils] Error extracting website name:",o);try{const r=l.normalizeURL(e);let i=new URL(r).hostname;return i.startsWith("www.")&&(i=i.substring(4)),i.charAt(0).toUpperCase()+i.slice(1)}catch{return e}}}static getFaviconUrl(e){if(e.favicon&&e.favicon.startsWith("http"))return e.favicon;if(e.type===m.AUTOCOMPLETE_SUGGESTION){if(e.metadata?.isUrl&&e.url)try{return F.getFaviconUrl(e.url,"64")}catch{}return`data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.35-4.35"></path></svg>')}`}if(e.url)try{return F.getFaviconUrl(e.url,"64")}catch{}return`data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.35-4.35"></path></svg>')}`}static formatResult(e,o){const r={[m.URL_SUGGESTION]:{title:e.title,subtitle:e.url,action:"↵"},[m.SEARCH_QUERY]:{title:e.title,subtitle:"",action:"↵"},[m.AUTOCOMPLETE_SUGGESTION]:{title:e.title,subtitle:e.metadata?.isUrl?e.url:"",action:"↵"},[m.OPEN_TAB]:{title:e.title,subtitle:e.domain,action:"Switch to Tab"},[m.PINNED_TAB]:{title:e.title,subtitle:e.domain,action:e.metadata?.isActive?"Switch to Tab":"Open Pinned Tab"},[m.BOOKMARK]:{title:e.title,subtitle:e.domain,action:"↵"},[m.HISTORY]:{title:e.title,subtitle:e.domain,action:"↵"},[m.TOP_SITE]:{title:e.title,subtitle:e.domain,action:"↵"}};return a.log("---- Formatting result type",e.type),r[e.type]||{title:e.title,subtitle:e.url,action:"↵"}}static getAccentColorCSS(){const e="214, 166, 255";return`
            :root {
                --spotlight-accent-color: rgb(${e});
                --spotlight-accent-color-15: rgba(${e}, 0.15);
                --spotlight-accent-color-20: rgba(${e}, 0.2);
                --spotlight-accent-color-80: rgba(${e}, 0.8);
            }
        `}static areResultsDuplicate(e,o){if(!e||!o)return!1;if(e.url&&o.url){const r=e.url.toLowerCase().replace(/\/+$/,""),n=o.url.toLowerCase().replace(/\/+$/,"");return r===n}return e.type==="search-query"&&o.type==="search-query"?e.title===o.title:!1}static setupFaviconErrorHandling(e){e.querySelectorAll('.arcify-spotlight-result-favicon[data-fallback-icon="true"]').forEach(r=>{r.addEventListener("error",function(){this.src=l.getFaviconUrl({url:null,favicon:null})})})}static formatDebugInfo(e){return""}}class Q{constructor(e){this.container=e,this.selectedIndex=0,this.results=[]}updateResults(e){this.results=e,this.selectedIndex=0,this.updateVisualSelection()}moveSelection(e){const o=this.results.length-1;e==="down"?this.selectedIndex=Math.min(this.selectedIndex+1,o):e==="up"&&(this.selectedIndex=Math.max(this.selectedIndex-1,0)),this.updateVisualSelection()}moveToFirst(){this.selectedIndex=0,this.updateVisualSelection()}moveToLast(){this.selectedIndex=Math.max(0,this.results.length-1),this.updateVisualSelection()}getSelectedResult(){return this.results[this.selectedIndex]||null}updateVisualSelection(){const e=this.container.querySelectorAll(".arcify-spotlight-result-item");e.forEach((o,r)=>{o.classList.toggle("selected",r===this.selectedIndex)}),e[this.selectedIndex]&&e[this.selectedIndex].scrollIntoView({behavior:"smooth",block:"nearest"})}handleKeyDown(e,o=!1){if(!o&&!this.container.contains(document.activeElement))return!1;switch(e.key){case"ArrowDown":return e.preventDefault(),e.stopPropagation(),this.moveSelection("down"),!0;case"ArrowUp":return e.preventDefault(),e.stopPropagation(),this.moveSelection("up"),!0;case"Home":return e.preventDefault(),e.stopPropagation(),this.moveToFirst(),!0;case"End":return e.preventDefault(),e.stopPropagation(),this.moveToLast(),!0;default:return!1}}}class _{static sendWithoutResponse(e,o){try{chrome.runtime.sendMessage(e)?.catch(n=>{a.error(o,n)})}catch(r){a.error(o,r)}}static async getSuggestions(e,o){try{const r={action:"getSpotlightSuggestions",query:e.trim(),mode:o},n=await chrome.runtime.sendMessage(r);return n&&n.success?n.results:(a.error("[SpotlightMessageClient] Get suggestions failed:",n?.error),[])}catch(r){return a.error("[SpotlightMessageClient] Get suggestions error:",r),[]}}static async handleResult(e,o){try{const r={action:"spotlightHandleResult",result:e,mode:o,tabId:window.arcifyCurrentTabId||null},n=await chrome.runtime.sendMessage(r);return!n||n.success===!1?(a.error("[SpotlightMessageClient] Result action failed:",n?.error||"No response"),!1):!0}catch(r){return a.error("[SpotlightMessageClient] Error handling result action:",r),!1}}static notifyOpened(){this.sendWithoutResponse({action:"spotlightOpened"},"[SpotlightMessageClient] Error notifying spotlight opened:")}static notifyClosed(){this.sendWithoutResponse({action:"spotlightClosed"},"[SpotlightMessageClient] Error notifying spotlight closed:")}static async switchToTab(e,o){try{return(await chrome.runtime.sendMessage({action:"switchToTab",tabId:e,windowId:o}))?.success===!0}catch(r){return a.error("[SpotlightMessageClient] Error switching to tab:",r),!1}}static async navigateCurrentTab(e){try{return(await chrome.runtime.sendMessage({action:"navigateCurrentTab",url:e}))?.success===!0}catch(o){return a.error("[SpotlightMessageClient] Error navigating current tab:",o),!1}}static async openNewTab(e){try{return(await chrome.runtime.sendMessage({action:"openNewTab",url:e}))?.success===!0}catch(o){return a.error("[SpotlightMessageClient] Error opening new tab:",o),!1}}static async performSearch(e,o){try{return(await chrome.runtime.sendMessage({action:"performSearch",query:e,mode:o}))?.success===!0}catch(r){return a.error("[SpotlightMessageClient] Error performing search:",r),!1}}static setupGlobalCloseListener(e){const o=r=>{r.action==="closeSpotlight"&&e()};return chrome.runtime.onMessage.addListener(o),()=>{chrome.runtime.onMessage.removeListener(o)}}}class h{static getResultBucket(e){switch(e?.type){case"pinned-tab":return 3;case"open-tab":return 2;case"search-query":case"url-suggestion":return 1;default:return 0}}static combineResults(e,o){const r=[];e&&r.push(e);for(const n of o)e&&l.areResultsDuplicate(e,n)||r.push(n);return r.sort((n,i)=>h.getResultBucket(i)-h.getResultBucket(n)||(i.score||0)-(n.score||0))}static generateResultsHTML(e,o){return!e||e.length===0?'<div class="arcify-spotlight-empty">Start typing to search tabs, bookmarks, and history</div>':e.map((r,n)=>{const i=l.formatResult(r,o);return`
                <button class="arcify-spotlight-result-item ${n===0?"selected":""}" 
                        data-index="${n}">
                    <img class="arcify-spotlight-result-favicon" 
                         src="${l.getFaviconUrl(r)}" 
                         alt="favicon"
                         data-fallback-icon="true">
                    <div class="arcify-spotlight-result-content">
                        <div class="arcify-spotlight-result-title">${l.escapeHtml(i.title)}</div>
                        <div class="arcify-spotlight-result-url">${l.escapeHtml(i.subtitle)}${l.formatDebugInfo(r)}</div>
                    </div>
                    <div class="arcify-spotlight-result-action">${l.escapeHtml(i.action)}</div>
                </button>
            `}).join("")}static updateResultsDisplay(e,o,r,n){const i=h.generateResultsHTML(r,n);e.innerHTML=i,l.setupFaviconErrorHandling(e)}static createKeyDownHandler(e,o,r,n=!0){return i=>{if(!e.handleKeyDown(i,n))switch(i.key){case"Enter":if(o){i.preventDefault(),i.stopPropagation();const s=e.getSelectedResult();s&&o(s,i)}break;case"Escape":r&&(i.preventDefault(),i.stopPropagation(),r(i));break}}}static setupResultClickHandling(e,o,r){e.addEventListener("click",n=>{const i=n.target.closest(".arcify-spotlight-result-item");if(i){const s=r();if(s){const u=parseInt(i.dataset.index),p=s[u];p&&o&&o(p,u)}}})}}function X(t){return`
        <div class="arcify-spotlight-input-wrapper">
            <svg class="arcify-spotlight-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="11" cy="11" r="8"></circle>
                <path d="m21 21-4.35-4.35"></path>
            </svg>
            <input
                type="text"
                class="arcify-spotlight-input"
                placeholder="${l.escapeHtml(t)}"
                spellcheck="false"
                autocomplete="off"
                autocorrect="off"
                autocapitalize="off"
            >
        </div>
        <div class="arcify-spotlight-results">
            <div class="arcify-spotlight-loading">Loading...</div>
        </div>
    `}function W(t){if(!t)return;const e=()=>{t.isConnected&&(t.ownerDocument.defaultView?.focus(),t.focus({preventScroll:!0}),t.select(),t.scrollLeft=0)};e(),requestAnimationFrame(e),setTimeout(e,50)}function J({root:t,mode:e,initialValue:o="",onBeforeAction:r=()=>{},onEscape:n=()=>{}}){const i=t.querySelector(".arcify-spotlight-input"),s=t.querySelector(".arcify-spotlight-results");if(!i||!s)throw new Error("Spotlight shell is missing its input or results container");const u=new Q(s);let p=[],E=null,b=[],I=0;function D(){s.innerHTML='<div class="arcify-spotlight-empty">Start typing to search tabs, bookmarks, and history</div>',p=[],E=null,b=[],u.updateResults([])}function R(){if(p=h.combineResults(E,b),u.updateResults(p),p.length===0){D();return}h.updateResultsDisplay(s,[],p,e)}async function k(c){const f=++I;try{const y=await _.getSuggestions(c,e);if(f!==I)return;b=y||[],R()}catch(y){if(f!==I)return;a.error("[Spotlight] Search failed:",y),b=[],R()}}function M(){const c=i.value.trim();E=c?l.generateInstantSuggestion(c):null,c||(b=[]),R()}function q(){k(i.value.trim())}async function O(c){if(c)try{r(c),await _.handleResult(c,e)}catch(f){a.error("[Spotlight] Result action failed:",f)}}i.addEventListener("input",()=>{M(),q()}),i.addEventListener("keydown",h.createKeyDownHandler(u,O,n));const K=({key:c,code:f,altKey:y,ctrlKey:B,metaKey:H,shiftKey:z})=>{if(c.length===1&&!y&&!B&&!H||c==="Backspace"||c==="Delete"){const g=i.selectionStart??i.value.length,C=i.selectionEnd??g;c.length===1?i.setRangeText(c,g,C,"end"):g!==C?i.setRangeText("",g,C,"end"):c==="Backspace"&&g>0?i.setRangeText("",g-1,g,"end"):c==="Delete"&&g<i.value.length&&i.setRangeText("",g,g+1,"end"),i.dispatchEvent(new InputEvent("input",{bubbles:!0,inputType:"insertText"}));return}const V=c==="Tab"?z?"ArrowUp":"ArrowDown":c;i.dispatchEvent(new KeyboardEvent("keydown",{key:V,code:f,altKey:y,ctrlKey:B,metaKey:H,shiftKey:z,bubbles:!0,cancelable:!0}))};return h.setupResultClickHandling(s,O,()=>p),i.value=o,D(),o.trim()&&M(),k(o.trim()),W(i),{focus:()=>W(i),refresh:()=>k(i.value.trim()),relayKey:K}}document.addEventListener("DOMContentLoaded",async()=>{const t=document.getElementById("spotlight-container");if(!(await chrome.storage.sync.get({enableSpotlight:!0})).enableSpotlight){try{await chrome.runtime.sendMessage({action:"navigateToDefaultNewTab"})}catch(o){a.error("[NewTab] Error navigating to default new tab:",o)}return}t&&(t.style.visibility="visible"),await ee()});async function ee(){const t=document.getElementById("spotlight-container"),o=`
        ${l.getAccentColorCSS()}
        
        /* Smooth transitions for color changes */
        :root {
            transition: --spotlight-accent-color 0.3s ease,
                       --spotlight-accent-color-15 0.3s ease,
                       --spotlight-accent-color-20 0.3s ease,
                       --spotlight-accent-color-80 0.3s ease;
        }
        
        .arcify-spotlight-wrapper {
            background: #2D2D2D;
            border-radius: 12px;
            border: 1px solid rgba(255, 255, 255, 0.1);
            padding: 0;
            color: #ffffff;
            position: relative;
            overflow: hidden;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
            animation: spotlight-appear 0.3s ease-out;
        }

        @keyframes spotlight-appear {
            from {
                opacity: 0;
                transform: scale(0.95);
            }
            to {
                opacity: 1;
                transform: scale(1);
            }
        }

        .arcify-spotlight-input-wrapper {
            display: flex;
            align-items: center;
            padding: 12px 24px 12px 20px;
            border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }

        .arcify-spotlight-search-icon {
            width: 20px;
            height: 20px;
            margin-right: 12px;
            opacity: 0.6;
            flex-shrink: 0;
        }

        .arcify-spotlight-input {
            flex: 1;
            background: transparent;
            border: none;
            color: #ffffff;
            font-size: 18px;
            line-height: 24px;
            padding: 8px 0;
            outline: none;
            font-weight: 400;
        }

        .arcify-spotlight-input::placeholder {
            color: rgba(255, 255, 255, 0.5);
        }

        .arcify-spotlight-results {
            max-height: 270px;
            overflow-y: auto;
            padding: 8px 0;
            scroll-behavior: smooth;
            scrollbar-width: none;
            -ms-overflow-style: none;
        }

        .arcify-spotlight-results::-webkit-scrollbar {
            display: none;
        }

        .arcify-spotlight-result-item {
            display: flex;
            align-items: center;
            padding: 12px 24px 12px 20px;
            min-height: 44px;
            cursor: pointer;
            transition: background-color 0.15s ease;
            border: none;
            background: none;
            width: 100%;
            text-align: left;
            color: inherit;
            font-family: inherit;
        }

        .arcify-spotlight-result-item:hover,
        .arcify-spotlight-result-item:focus {
            background: var(--spotlight-accent-color-15);
            outline: none;
        }

        .arcify-spotlight-result-item.selected {
            background: var(--spotlight-accent-color-20);
        }

        .arcify-spotlight-result-favicon {
            width: 20px;
            height: 20px;
            margin-right: 12px;
            border-radius: 4px;
            flex-shrink: 0;
        }

        .arcify-spotlight-result-content {
            flex: 1;
            min-width: 0;
            min-height: 32px;
            display: flex;
            flex-direction: column;
            justify-content: center;
        }

        .arcify-spotlight-result-title {
            font-size: 14px;
            font-weight: 500;
            color: #ffffff;
            margin: 0 0 2px 0;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        .arcify-spotlight-result-url {
            font-size: 12px;
            color: rgba(255, 255, 255, 0.6);
            margin: 0;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        .arcify-spotlight-result-url:empty {
            display: none;
        }

        .arcify-spotlight-result-action {
            font-size: 12px;
            color: var(--spotlight-accent-color-80);
            margin-left: 12px;
            flex-shrink: 0;
        }

        .arcify-spotlight-loading {
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 24px;
            color: rgba(255, 255, 255, 0.6);
        }

        .arcify-spotlight-empty {
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 24px;
            color: rgba(255, 255, 255, 0.6);
            font-size: 14px;
        }

        @media (max-width: 640px) {
            .arcify-spotlight-input {
                font-size: 16px;
            }
        }
    `,r=document.createElement("style");r.id="arcify-spotlight-styles",r.textContent=o,document.head.appendChild(r),t.innerHTML=`
        <div class="arcify-spotlight-wrapper">
            ${X("Search or enter URL...")}
        </div>
    `;const n=J({root:t,mode:"current-tab"});chrome.runtime.onMessage.addListener(i=>{i.action==="focusSpotlightNewTab"&&n.focus()})}
