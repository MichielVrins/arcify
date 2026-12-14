(function(){"use strict";const g={URL_SUGGESTION:"url-suggestion",SEARCH_QUERY:"search-query",AUTOCOMPLETE_SUGGESTION:"autocomplete-suggestion",OPEN_TAB:"open-tab",PINNED_TAB:"pinned-tab",BOOKMARK:"bookmark",HISTORY:"history",TOP_SITE:"top-site"},k={CURRENT_TAB:"current-tab",NEW_TAB:"new-tab"},Z={"google.com":"Google","bing.com":"Bing","duckduckgo.com":"DuckDuckGo","yahoo.com":"Yahoo","chatgpt.com":"ChatGPT","openai.com":"OpenAI","anthropic.com":"Anthropic","claude.ai":"Claude","copilot.microsoft.com":"Copilot","bard.google.com":"Bard","perplexity.ai":"Perplexity","facebook.com":"Facebook","meta.com":"Meta","twitter.com":"Twitter","x.com":"X","linkedin.com":"LinkedIn","instagram.com":"Instagram","tiktok.com":"TikTok","snapchat.com":"Snapchat","pinterest.com":"Pinterest","tumblr.com":"Tumblr","reddit.com":"Reddit","discord.com":"Discord","telegram.org":"Telegram","whatsapp.com":"WhatsApp","signal.org":"Signal","github.com":"GitHub","gitlab.com":"GitLab","bitbucket.org":"Bitbucket","stackoverflow.com":"Stack Overflow","stackexchange.com":"Stack Exchange","codepen.io":"CodePen","jsfiddle.net":"JSFiddle","codesandbox.io":"CodeSandbox","replit.com":"Replit","vercel.com":"Vercel","netlify.com":"Netlify","heroku.com":"Heroku","aws.amazon.com":"AWS","cloud.google.com":"Google Cloud","azure.microsoft.com":"Azure","digitalocean.com":"DigitalOcean","youtube.com":"YouTube","netflix.com":"Netflix","hulu.com":"Hulu","disneyplus.com":"Disney+","primevideo.com":"Prime Video","hbomax.com":"HBO Max","twitch.tv":"Twitch","vimeo.com":"Vimeo","dailymotion.com":"Dailymotion","tiktok.com":"TikTok","spotify.com":"Spotify","apple.com/music":"Apple Music","music.youtube.com":"YouTube Music","soundcloud.com":"SoundCloud","pandora.com":"Pandora","amazon.com":"Amazon","ebay.com":"eBay","etsy.com":"Etsy","walmart.com":"Walmart","target.com":"Target","bestbuy.com":"Best Buy","costco.com":"Costco","alibaba.com":"Alibaba","aliexpress.com":"AliExpress","shopify.com":"Shopify","squarespace.com":"Squarespace","wix.com":"Wix","wordpress.com":"WordPress","cnn.com":"CNN","bbc.com":"BBC","nytimes.com":"New York Times","washingtonpost.com":"Washington Post","theguardian.com":"The Guardian","reuters.com":"Reuters","ap.org":"Associated Press","npr.org":"NPR","foxnews.com":"Fox News","msnbc.com":"MSNBC","bloomberg.com":"Bloomberg","wsj.com":"Wall Street Journal","economist.com":"The Economist","techcrunch.com":"TechCrunch","theverge.com":"The Verge","ars-technica.com":"Ars Technica","microsoft.com":"Microsoft","apple.com":"Apple","adobe.com":"Adobe","salesforce.com":"Salesforce","atlassian.com":"Atlassian","slack.com":"Slack","zoom.us":"Zoom","teams.microsoft.com":"Microsoft Teams","meet.google.com":"Google Meet","notion.so":"Notion","airtable.com":"Airtable","trello.com":"Trello","asana.com":"Asana","monday.com":"Monday.com","dropbox.com":"Dropbox","box.com":"Box","onedrive.live.com":"OneDrive","drive.google.com":"Google Drive","figma.com":"Figma","sketch.com":"Sketch","canva.com":"Canva","behance.net":"Behance","dribbble.com":"Dribbble","unsplash.com":"Unsplash","pexels.com":"Pexels","shutterstock.com":"Shutterstock","gettyimages.com":"Getty Images","paypal.com":"PayPal","venmo.com":"Venmo","stripe.com":"Stripe","square.com":"Square","coinbase.com":"Coinbase","binance.com":"Binance","robinhood.com":"Robinhood","etrade.com":"E*TRADE","fidelity.com":"Fidelity","schwab.com":"Charles Schwab","expedia.com":"Expedia","booking.com":"Booking.com","airbnb.com":"Airbnb","uber.com":"Uber","lyft.com":"Lyft","maps.google.com":"Google Maps","waze.com":"Waze","tripadvisor.com":"TripAdvisor","kayak.com":"Kayak","priceline.com":"Priceline","coursera.org":"Coursera","udemy.com":"Udemy","edx.org":"edX","khanacademy.org":"Khan Academy","duolingo.com":"Duolingo","skillshare.com":"Skillshare","masterclass.com":"MasterClass","pluralsight.com":"Pluralsight","linkedin.com/learning":"LinkedIn Learning","gmail.com":"Gmail","outlook.com":"Outlook","mail.yahoo.com":"Yahoo Mail","protonmail.com":"ProtonMail","tutanota.com":"Tutanota","wikipedia.org":"Wikipedia","wikimedia.org":"Wikimedia","archive.org":"Internet Archive","dictionary.com":"Dictionary.com","merriam-webster.com":"Merriam-Webster","translate.google.com":"Google Translate","deepl.com":"DeepL","steam.com":"Steam","epicgames.com":"Epic Games","battle.net":"Battle.net","xbox.com":"Xbox","playstation.com":"PlayStation","nintendo.com":"Nintendo","roblox.com":"Roblox","minecraft.net":"Minecraft","webmd.com":"WebMD","mayoclinic.org":"Mayo Clinic","healthline.com":"Healthline","fitbit.com":"Fitbit","myfitnesspal.com":"MyFitnessPal","strava.com":"Strava"};let R=!1,C=!1,S=null;async function N(){if(!C)return S||(S=(async()=>{try{R=(await chrome.storage.sync.get({debugLoggingEnabled:!1})).debugLoggingEnabled||!1,chrome.storage.onChanged.addListener((e,n)=>{n==="sync"&&e.debugLoggingEnabled&&(R=e.debugLoggingEnabled.newValue||!1)}),C=!0}catch(t){console.error("[Logger] Failed to initialize:",t),R=!1,C=!0}})(),S)}function x(){return C?R:(typeof chrome<"u"&&chrome.storage&&!S&&N(),!1)}const a={log:function(...t){x()&&console.log(...t)},error:function(...t){x()&&console.error(...t)},warn:function(...t){x()&&console.warn(...t)},info:function(...t){x()&&console.info(...t)},debug:function(...t){x()&&console.debug(...t)},initialize:N};typeof chrome<"u"&&chrome.storage&&N();class X{constructor(){}extractWebsiteName(e){try{const n=this.normalizeHostname(e);if(!n)return e;const i=this.getCuratedName(n);return i||this.parseHostnameToName(n)}catch(n){return a.error("[WebsiteNameExtractor] Error extracting name:",n),this.parseHostnameToName(this.normalizeHostname(e))||e}}normalizeHostname(e){try{const n=/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(e)?e:`https://${e}`;let o=new URL(n).hostname.toLowerCase();return o.startsWith("www.")&&(o=o.substring(4)),o}catch{const n=e.match(/(?:https?:\/\/)?(?:www\.)?([^\/\?#]+)/);return n?n[1].toLowerCase():e}}getCuratedName(e){return Z[e]||null}parseHostnameToName(e){if(!e)return null;try{let n=e.replace(/^(www|m|mobile|app|api|cdn|static)\./,"");if(n=n.replace(/\.(com|org|net|edu|gov|mil|int|co|io|ly|me|tv|app|dev|ai)$/,""),n.includes(".")){const i=n.split(".");n=i[i.length-1]}return n.charAt(0).toUpperCase()+n.slice(1)}catch{return e}}}const Q=new X,G={INSTANT_SEARCH_QUERY:110,INSTANT_URL_SUGGESTION:110},z=100,P="archivedTabs",U="sidebarState",M="main",d={LINK:"link",FOLDER:"folder"},E={SIDEBAR:"sidebar",FAVORITE:"favorite"};function L(t){return Array.isArray(t)?t.map(e=>{if(!e||typeof e!="object")return null;const n=e.type===d.FOLDER?d.FOLDER:d.LINK,i={id:e.id||crypto.randomUUID?.()||`item-${Date.now()}-${Math.random().toString(16).slice(2)}`,type:n,title:e.title||(n===d.FOLDER?"Untitled":"Bookmark")};return n===d.FOLDER?i.children=L(e.children):(i.url=e.url||"",i.customTitle=e.customTitle===void 0?!0:!!e.customTitle,i.placement=e.placement===E.FAVORITE?E.FAVORITE:E.SIDEBAR),i}).filter(Boolean):[]}const H={generateUUID:function(){return"xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,function(t){var e=Math.random()*16|0,n=t=="x"?e:e&3|8;return n.toString(16)})},getFaviconUrl:function(t,e="16"){const n=new URL(chrome.runtime.getURL("/_favicon/"));return n.searchParams.set("pageUrl",t),n.searchParams.set("size",e),n.toString()},getPinnedUrlKey:function(t){if(!t)return"";try{const e=new URL(t);return`${e.origin}${e.pathname}`}catch{return String(t).split("#")[0].split("?")[0]}},getSettings:async function(){const t={autoArchiveEnabled:!1,autoArchiveIdleMinutes:360,enableSpotlight:!0,debugLoggingEnabled:!1,showAllOpenTabsInCollapsedFolders:!1,newTabPosition:"bottom"},e=await chrome.storage.sync.get(t);return a.log("Retrieved settings:",e),e},getDefaultSidebarState:async function(){const t="Home";return{id:M,uuid:this.generateUUID(),name:t,color:await this.getTabGroupColor(t),pinnedItems:[],pinnedTabIds:[],temporaryTabs:[],lastTab:null}},getSidebarState:async function(){const t=await chrome.storage.local.get([U]),e=await this.getDefaultSidebarState(),n=t[U]||e;return{...e,...n,id:M,pinnedItems:L(n?.pinnedItems),pinnedTabIds:Array.isArray(n?.pinnedTabIds)?n.pinnedTabIds:[],temporaryTabs:Array.isArray(n?.temporaryTabs)?n.temporaryTabs:[]}},saveSidebarState:async function(t){const e={...await this.getDefaultSidebarState(),...t,id:M,pinnedItems:L(t?.pinnedItems),pinnedTabIds:Array.isArray(t?.pinnedTabIds)?t.pinnedTabIds:[],temporaryTabs:Array.isArray(t?.temporaryTabs)?t.temporaryTabs:[]};return await chrome.storage.local.set({[U]:e}),e},getTabNameOverrides:async function(){return(await chrome.storage.local.get("tabNameOverridesById")).tabNameOverridesById||{}},saveTabNameOverrides:async function(t){await chrome.storage.local.set({tabNameOverridesById:t})},setTabNameOverride:async function(t,e,n){if(!t||!e||!n)return;const i=await this.getTabNameOverrides();try{const o=new URL(e).hostname;i[t]={name:n,originalDomain:o},await this.saveTabNameOverrides(i),a.log(`Override set for tab ${t}: ${n}`)}catch(o){a.error("Error setting override - invalid URL?",e,o)}},removeTabNameOverride:async function(t){if(!t)return;const e=await this.getTabNameOverrides();e[t]&&(delete e[t],await this.saveTabNameOverrides(e),a.log(`Override removed for tab ${t}`))},getPinnedTabStates:async function(){return(await chrome.storage.local.get("pinnedTabStatesById")).pinnedTabStatesById||{}},savePinnedTabStates:async function(t){await chrome.storage.local.set({pinnedTabStatesById:t||{}})},getPinnedTabState:async function(t){return t&&(await this.getPinnedTabStates())[t]||null},setPinnedTabState:async function(t,e){if(!t||!e)return;const n=await this.getPinnedTabStates();n[t]={pinnedUrl:e.pinnedUrl||null,bookmarkId:e.bookmarkId||null,pinnedItemId:e.pinnedItemId||null},await this.savePinnedTabStates(n)},walkPinnedItems:function(t,e,n=null){Array.isArray(t)&&t.forEach((i,o)=>{e(i,{parent:n,index:o}),i?.type===d.FOLDER&&this.walkPinnedItems(i.children||[],e,i)})},findPinnedItemById:function(t,e,n=null){if(!Array.isArray(t)||!e)return null;for(let i=0;i<t.length;i+=1){const o=t[i];if(o.id===e)return{item:o,parent:n,index:i,siblings:t};if(o.type===d.FOLDER){const r=this.findPinnedItemById(o.children||[],e,o);if(r)return r}}return null},findPinnedItemByUrl:function(t,e,n=null){if(!Array.isArray(t)||!e)return null;for(let i=0;i<t.length;i+=1){const o=t[i];if(o.type===d.LINK&&o.url===e)return{item:o,parent:n,index:i,siblings:t};if(o.type===d.FOLDER){const r=this.findPinnedItemByUrl(o.children||[],e,o);if(r)return r}}return null},removePinnedItemById:function(t,e){const n=this.findPinnedItemById(t,e);if(!n?.siblings)return null;const[i]=n.siblings.splice(n.index,1);return i||null},removePinnedItemByUrl:function(t,e){const n=this.findPinnedItemByUrl(t,e);if(!n?.siblings)return null;const[i]=n.siblings.splice(n.index,1);return i||null},createPinnedLinkItem:function({id:t,title:e,url:n,customTitle:i=!1}){return{id:t||this.generateUUID(),type:d.LINK,title:e||"Bookmark",url:n||"",customTitle:!!i,placement:E.SIDEBAR}},createPinnedFolderItem:function({id:t,title:e,children:n=[]}){return{id:t||this.generateUUID(),type:d.FOLDER,title:e||"Untitled",children:L(n)}},getPinnedItemTypeConstants:function(){return{...d}},getPinnedItemPlacementConstants:function(){return{...E}},removePinnedTabState:async function(t){if(!t)return;const e=await this.getPinnedTabStates();e[t]&&(delete e[t],await this.savePinnedTabStates(e))},getTabGroupColor:async function(t){const e=["grey","blue","red","yellow","green","pink","purple","cyan"],n=String(t||"Home");let i=0;for(let o=0;o<n.length;o+=1)i=(i<<5)-i+n.charCodeAt(o),i|=0;return e[Math.abs(i)%e.length]},isArchivingEnabled:async function(){return(await this.getSettings()).autoArchiveEnabled},getArchivedTabs:async function(){return(await chrome.storage.local.get(P))[P]||[]},saveArchivedTabs:async function(t){await chrome.storage.local.set({[P]:t})},addArchivedTab:async function(t){if(!t||!t.url||!t.name)return;const e=await this.getArchivedTabs();if(e.find(o=>o.url===t.url)){a.log(`Tab with URL already archived: ${t.name} (${t.url})`);return}const i={url:t.url,name:t.name,archivedAt:Date.now()};e.push(i),e.sort((o,r)=>r.archivedAt-o.archivedAt),e.length>z&&e.splice(z),await this.saveArchivedTabs(e),a.log(`Archived tab: ${t.name}`)},archiveTab:async function(t){try{const e=await chrome.tabs.get(t);if(!e)return;const n={url:e.url,name:e.title};await this.addArchivedTab(n),await chrome.tabs.remove(t)}catch(e){a.error(`Error archiving tab ${t}:`,e)}},removeArchivedTab:async function(t){if(!t)return;let e=await this.getArchivedTabs();e=e.filter(n=>n.url!==t),await this.saveArchivedTabs(e),a.log(`Removed archived tab: ${t}`)},restoreArchivedTab:async function(t){try{const e=await chrome.tabs.create({url:t.url,active:!0});return await this.removeArchivedTab(t.url),e}catch(e){throw a.error(`Error restoring archived tab ${t.url}:`,e),e}},setArchivingEnabled:async function(t){const e=await this.getSettings();e.autoArchiveEnabled=t,await chrome.storage.sync.set({autoArchiveEnabled:t})},setArchiveTime:async function(t){const e=await this.getSettings();e.autoArchiveIdleMinutes=t,await chrome.storage.sync.set({autoArchiveIdleMinutes:t})},adjustMenuPosition:function(t,e,n){if(!t.isConnected){a.warn("Menu must be in DOM to adjust position");return}const i=t.getBoundingClientRect(),o=window.innerWidth,r=window.innerHeight;let s=e,u=n;s+i.width>o&&(s=o-i.width-5),u+i.height>r&&(u=r-i.height-5),s<0&&(s=5),u<0&&(u=5),t.style.left=`${s}px`,t.style.top=`${u}px`}};class l{static normalizeURL(e){return/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(e)?e:`https://${e}`}static isURL(e){try{return new URL(e),!0}catch{}return/^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/.test(e)||e==="localhost"||e.startsWith("localhost:")?!0:/^(\d{1,3}\.){3}\d{1,3}(:\d+)?$/.test(e)?e.split(":")[0].split(".").every(o=>{const r=parseInt(o,10);return r>=0&&r<=255}):!!/^[a-zA-Z0-9-]+\.(com|org|net|edu|gov|mil|int|co|io|ly|me|tv|app|dev|ai)([/\?#].*)?$/.test(e)}static generateInstantSuggestion(e){const n=e.trim();if(!n)return null;if(l.isURL(n)){const i=l.normalizeURL(n),o=l.extractWebsiteName(i);return{type:g.URL_SUGGESTION,title:o,url:i,score:G.INSTANT_URL_SUGGESTION,metadata:{originalInput:n},domain:"",favicon:null}}else return{type:g.SEARCH_QUERY,title:`Search for "${n}"`,url:"",score:G.INSTANT_SEARCH_QUERY,metadata:{query:n},domain:"",favicon:null}}static escapeHtml(e){const n=document.createElement("div");return n.textContent=e,n.innerHTML}static extractWebsiteName(e){try{return Q.extractWebsiteName(e)}catch(n){a.error("[SpotlightUtils] Error extracting website name:",n);try{const i=l.normalizeURL(e);let r=new URL(i).hostname;return r.startsWith("www.")&&(r=r.substring(4)),r.charAt(0).toUpperCase()+r.slice(1)}catch{return e}}}static getFaviconUrl(e){if(e.favicon&&e.favicon.startsWith("http"))return e.favicon;if(e.type===g.AUTOCOMPLETE_SUGGESTION){if(e.metadata?.isUrl&&e.url)try{return H.getFaviconUrl(e.url,"64")}catch{}return`data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.35-4.35"></path></svg>')}`}if(e.url)try{return H.getFaviconUrl(e.url,"64")}catch{}return`data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.35-4.35"></path></svg>')}`}static formatResult(e,n){const i={[g.URL_SUGGESTION]:{title:e.title,subtitle:e.url,action:"↵"},[g.SEARCH_QUERY]:{title:e.title,subtitle:"",action:"↵"},[g.AUTOCOMPLETE_SUGGESTION]:{title:e.title,subtitle:e.metadata?.isUrl?e.url:"",action:"↵"},[g.OPEN_TAB]:{title:e.title,subtitle:e.domain,action:"Switch to Tab"},[g.PINNED_TAB]:{title:e.title,subtitle:e.domain,action:e.metadata?.isActive?"Switch to Tab":"Open Pinned Tab"},[g.BOOKMARK]:{title:e.title,subtitle:e.domain,action:"↵"},[g.HISTORY]:{title:e.title,subtitle:e.domain,action:"↵"},[g.TOP_SITE]:{title:e.title,subtitle:e.domain,action:"↵"}};return a.log("---- Formatting result type",e.type),i[e.type]||{title:e.title,subtitle:e.url,action:"↵"}}static getAccentColorCSS(){const e="214, 166, 255";return`
            :root {
                --spotlight-accent-color: rgb(${e});
                --spotlight-accent-color-15: rgba(${e}, 0.15);
                --spotlight-accent-color-20: rgba(${e}, 0.2);
                --spotlight-accent-color-80: rgba(${e}, 0.8);
            }
        `}static areResultsDuplicate(e,n){if(!e||!n)return!1;if(e.url&&n.url){const i=e.url.toLowerCase().replace(/\/+$/,""),o=n.url.toLowerCase().replace(/\/+$/,"");return i===o}return e.type==="search-query"&&n.type==="search-query"?e.title===n.title:!1}static setupFaviconErrorHandling(e){e.querySelectorAll('.arcify-spotlight-result-favicon[data-fallback-icon="true"]').forEach(i=>{i.addEventListener("error",function(){this.src=l.getFaviconUrl({url:null,favicon:null})})})}static formatDebugInfo(e){return""}}class A{static sendWithoutResponse(e,n){try{chrome.runtime.sendMessage(e)?.catch(o=>{a.error(n,o)})}catch(i){a.error(n,i)}}static async getSuggestions(e,n){try{const i={action:"getSpotlightSuggestions",query:e.trim(),mode:n},o=await chrome.runtime.sendMessage(i);return o&&o.success?o.results:(a.error("[SpotlightMessageClient] Get suggestions failed:",o?.error),[])}catch(i){return a.error("[SpotlightMessageClient] Get suggestions error:",i),[]}}static async handleResult(e,n){try{const i={action:"spotlightHandleResult",result:e,mode:n,tabId:window.arcifyCurrentTabId||null},o=await chrome.runtime.sendMessage(i);return!o||o.success===!1?(a.error("[SpotlightMessageClient] Result action failed:",o?.error||"No response"),!1):!0}catch(i){return a.error("[SpotlightMessageClient] Error handling result action:",i),!1}}static notifyOpened(){this.sendWithoutResponse({action:"spotlightOpened"},"[SpotlightMessageClient] Error notifying spotlight opened:")}static notifyClosed(){this.sendWithoutResponse({action:"spotlightClosed"},"[SpotlightMessageClient] Error notifying spotlight closed:")}static async switchToTab(e,n){try{return(await chrome.runtime.sendMessage({action:"switchToTab",tabId:e,windowId:n}))?.success===!0}catch(i){return a.error("[SpotlightMessageClient] Error switching to tab:",i),!1}}static async navigateCurrentTab(e){try{return(await chrome.runtime.sendMessage({action:"navigateCurrentTab",url:e}))?.success===!0}catch(n){return a.error("[SpotlightMessageClient] Error navigating current tab:",n),!1}}static async openNewTab(e){try{return(await chrome.runtime.sendMessage({action:"openNewTab",url:e}))?.success===!0}catch(n){return a.error("[SpotlightMessageClient] Error opening new tab:",n),!1}}static async performSearch(e,n){try{return(await chrome.runtime.sendMessage({action:"performSearch",query:e,mode:n}))?.success===!0}catch(i){return a.error("[SpotlightMessageClient] Error performing search:",i),!1}}static setupGlobalCloseListener(e){const n=i=>{i.action==="closeSpotlight"&&e()};return chrome.runtime.onMessage.addListener(n),()=>{chrome.runtime.onMessage.removeListener(n)}}}class J{constructor(e){this.container=e,this.selectedIndex=0,this.results=[]}updateResults(e){this.results=e,this.selectedIndex=0,this.updateVisualSelection()}moveSelection(e){const n=this.results.length-1;e==="down"?this.selectedIndex=Math.min(this.selectedIndex+1,n):e==="up"&&(this.selectedIndex=Math.max(this.selectedIndex-1,0)),this.updateVisualSelection()}moveToFirst(){this.selectedIndex=0,this.updateVisualSelection()}moveToLast(){this.selectedIndex=Math.max(0,this.results.length-1),this.updateVisualSelection()}getSelectedResult(){return this.results[this.selectedIndex]||null}updateVisualSelection(){const e=this.container.querySelectorAll(".arcify-spotlight-result-item");e.forEach((n,i)=>{n.classList.toggle("selected",i===this.selectedIndex)}),e[this.selectedIndex]&&e[this.selectedIndex].scrollIntoView({behavior:"smooth",block:"nearest"})}handleKeyDown(e,n=!1){if(!n&&!this.container.contains(document.activeElement))return!1;switch(e.key){case"ArrowDown":return e.preventDefault(),e.stopPropagation(),this.moveSelection("down"),!0;case"ArrowUp":return e.preventDefault(),e.stopPropagation(),this.moveSelection("up"),!0;case"Home":return e.preventDefault(),e.stopPropagation(),this.moveToFirst(),!0;case"End":return e.preventDefault(),e.stopPropagation(),this.moveToLast(),!0;default:return!1}}}class f{static getResultBucket(e){switch(e?.type){case"pinned-tab":return 3;case"open-tab":return 2;case"search-query":case"url-suggestion":return 1;default:return 0}}static combineResults(e,n){const i=[];e&&i.push(e);for(const o of n)e&&l.areResultsDuplicate(e,o)||i.push(o);return i.sort((o,r)=>f.getResultBucket(r)-f.getResultBucket(o)||(r.score||0)-(o.score||0))}static generateResultsHTML(e,n){return!e||e.length===0?'<div class="arcify-spotlight-empty">Start typing to search tabs, bookmarks, and history</div>':e.map((i,o)=>{const r=l.formatResult(i,n);return`
                <button class="arcify-spotlight-result-item ${o===0?"selected":""}" 
                        data-index="${o}">
                    <img class="arcify-spotlight-result-favicon" 
                         src="${l.getFaviconUrl(i)}" 
                         alt="favicon"
                         data-fallback-icon="true">
                    <div class="arcify-spotlight-result-content">
                        <div class="arcify-spotlight-result-title">${l.escapeHtml(r.title)}</div>
                        <div class="arcify-spotlight-result-url">${l.escapeHtml(r.subtitle)}${l.formatDebugInfo(i)}</div>
                    </div>
                    <div class="arcify-spotlight-result-action">${l.escapeHtml(r.action)}</div>
                </button>
            `}).join("")}static updateResultsDisplay(e,n,i,o){const r=f.generateResultsHTML(i,o);e.innerHTML=r,l.setupFaviconErrorHandling(e)}static createKeyDownHandler(e,n,i,o=!0){return r=>{if(!e.handleKeyDown(r,o))switch(r.key){case"Enter":if(n){r.preventDefault(),r.stopPropagation();const s=e.getSelectedResult();s&&n(s,r)}break;case"Escape":i&&(r.preventDefault(),r.stopPropagation(),i(r));break}}}static setupResultClickHandling(e,n,i){e.addEventListener("click",o=>{const r=o.target.closest(".arcify-spotlight-result-item");if(r){const s=i();if(s){const u=parseInt(r.dataset.index),m=s[u];m&&n&&n(m,u)}}})}}function ee(t){return`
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
    `}function $(t){if(!t)return;const e=()=>{t.isConnected&&(t.ownerDocument.defaultView?.focus(),t.focus({preventScroll:!0}),t.select(),t.scrollLeft=0)};e(),requestAnimationFrame(e),setTimeout(e,50)}function te({root:t,mode:e,initialValue:n="",onBeforeAction:i=()=>{},onEscape:o=()=>{}}){const r=t.querySelector(".arcify-spotlight-input"),s=t.querySelector(".arcify-spotlight-results");if(!r||!s)throw new Error("Spotlight shell is missing its input or results container");const u=new J(s);let m=[],w=null,p=[],I=0;function b(){s.innerHTML='<div class="arcify-spotlight-empty">Start typing to search tabs, bookmarks, and history</div>',m=[],w=null,p=[],u.updateResults([])}function O(){if(m=f.combineResults(w,p),u.updateResults(m),m.length===0){b();return}f.updateResultsDisplay(s,[],m,e)}async function D(c){const v=++I;try{const T=await A.getSuggestions(c,e);if(v!==I)return;p=T||[],O()}catch(T){if(v!==I)return;a.error("[Spotlight] Search failed:",T),p=[],O()}}function W(){const c=r.value.trim();w=c?l.generateInstantSuggestion(c):null,c||(p=[]),O()}function ce(){D(r.value.trim())}async function q(c){if(c)try{i(c),await A.handleResult(c,e)}catch(v){a.error("[Spotlight] Result action failed:",v)}}r.addEventListener("input",()=>{W(),ce()}),r.addEventListener("keydown",f.createKeyDownHandler(u,q,o));const le=({key:c,code:v,altKey:T,ctrlKey:V,metaKey:j,shiftKey:Y})=>{if(c.length===1&&!T&&!V&&!j||c==="Backspace"||c==="Delete"){const h=r.selectionStart??r.value.length,B=r.selectionEnd??h;c.length===1?r.setRangeText(c,h,B,"end"):h!==B?r.setRangeText("",h,B,"end"):c==="Backspace"&&h>0?r.setRangeText("",h-1,h,"end"):c==="Delete"&&h<r.value.length&&r.setRangeText("",h,h+1,"end"),r.dispatchEvent(new InputEvent("input",{bubbles:!0,inputType:"insertText"}));return}const ue=c==="Tab"?Y?"ArrowUp":"ArrowDown":c;r.dispatchEvent(new KeyboardEvent("keydown",{key:ue,code:v,altKey:T,ctrlKey:V,metaKey:j,shiftKey:Y,bubbles:!0,cancelable:!0}))};return f.setupResultClickHandling(s,q,()=>m),r.value=n,b(),n.trim()&&W(),D(n.trim()),$(r),{focus:()=>$(r),refresh:()=>D(r.value.trim()),relayKey:le}}document.getElementById("arcify-spotlight-dialog")?.remove(),document.getElementById("arcify-spotlight-styles")?.remove();const y=window.arcifyPinnedNavigationGuard||{enabled:!1,pinnedUrl:null,pinnedOrigin:null};window.arcifyPinnedNavigationGuard=y;function F(t={}){y.enabled=!!(t.enabled&&t.pinnedUrl&&t.pinnedOrigin),y.pinnedUrl=t.pinnedUrl||null,y.pinnedOrigin=t.pinnedOrigin||null}function ne(t){return typeof t=="string"&&/^(https?:)?\/\//i.test(t)}function ie(t){return(t.key==="Alt"||t.code==="AltLeft"||t.code==="AltRight")&&!t.altKey}window.arcifyTabSwitcherKeyListenerInstalled||(window.arcifyTabSwitcherKeyListenerInstalled=!0,window.addEventListener("keyup",t=>{ie(t)&&chrome.runtime.sendMessage({action:"tabSwitcherKeyUp"}).catch(()=>{})},!0));function oe(t,e){return!!(!e||t.defaultPrevented||t.button!==0||t.metaKey||t.ctrlKey||t.shiftKey||t.altKey||e.target&&e.target!=="_self"||e.hasAttribute("download"))}function re(t){if(!y.enabled||!y.pinnedOrigin||!ne(t))return!1;try{return new URL(t,window.location.href).origin!==y.pinnedOrigin}catch{return!1}}async function ae(){try{const t=await chrome.runtime.sendMessage({action:"getPinnedNavigationGuardState"});t?.success&&F(t)}catch(t){a.log("[PinnedNavigationGuard] Failed to sync state:",t)}}async function _(t){const e=t.target instanceof Element?t.target.closest("a[href]"):null;if(oe(t,e))return;const n=e.href;if(re(n)){t.preventDefault(),t.stopPropagation();try{await chrome.runtime.sendMessage({action:"openPinnedNavigationLink",url:n})}catch(i){a.log("[PinnedNavigationGuard] Failed to open outbound link in new tab:",i),window.location.href=n}}}if(window.arcifyPinnedNavigationClickListener)try{document.removeEventListener("click",window.arcifyPinnedNavigationClickListener,!0)}catch{}window.arcifyPinnedNavigationClickListener=_,document.addEventListener("click",_,!0);function K(t,e,n){if(t.action==="activateSpotlight")return window.arcifySpotlightTabMode=t.mode,window.arcifyCurrentTabUrl=t.tabUrl,window.arcifyCurrentTabId=t.tabId,se(t.mode).then(()=>n({success:!0})).catch(i=>{a.error("[Spotlight] Activation failed:",i),n({success:!1,error:i instanceof Error?i.message:String(i)})}),!0;if(t.action==="updatePinnedNavigationGuard")F(t),n({success:!0});else if(t.action==="spotlightRelayKey"){if(!window.arcifySpotlightRelayKey)return!1;window.arcifySpotlightRelayKey(t.keyEvent),n({success:!0})}return!1}if(window.arcifyRuntimeMessageListener)try{chrome.runtime.onMessage.removeListener(window.arcifyRuntimeMessageListener)}catch{}window.arcifyRuntimeMessageListener=K,chrome.runtime.onMessage.addListener(K),ae();async function se(t="current-tab"){const e=document.getElementById("arcify-spotlight-dialog");if(e){if(e.open){e.close();return}e.remove(),document.getElementById("arcify-spotlight-styles")?.remove(),window.arcifySpotlightInjected=!1,window.arcifySpotlightRelayKey=null}window.arcifySpotlightInjected=!0;const i=`
        ${l.getAccentColorCSS()}
        
        /* Smooth transitions for color changes */
        :root {
            transition: --spotlight-accent-color 0.3s ease,
                       --spotlight-accent-color-15 0.3s ease,
                       --spotlight-accent-color-20 0.3s ease,
                       --spotlight-accent-color-80 0.3s ease;
        }
        
        #arcify-spotlight-dialog {
            margin: 0;
            position: fixed;
            /* Not fully centered but this looks better than 50vh */
            top: calc(35vh);
            left: 50%;
            transform: translateX(-50%);
            border: none;
            padding: 0;
            background: transparent;
            border-radius: 12px;
            width: 650px;
            max-width: 90vw;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
        }

        #arcify-spotlight-dialog::backdrop {
            background: transparent;
        }

        .arcify-spotlight-container {
            background: #2D2D2D;
            border-radius: 12px;
            border: 1px solid rgba(255, 255, 255, 0.1);
            padding: 0;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            color: #ffffff;
            position: relative;
            overflow: hidden;
        }

        #arcify-spotlight-dialog .arcify-spotlight-input-wrapper {
            display: flex;
            align-items: center;
            padding: 12px 24px 12px 20px;
            border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }

        #arcify-spotlight-dialog .arcify-spotlight-search-icon {
            width: 20px;
            height: 20px;
            margin-right: 12px;
            opacity: 0.6;
            flex-shrink: 0;
        }

        /* 
            Specific CSS directives to override styling on specific pages (stackoverflow, chrome docs).
            Otherwise the spotlight bar has a white background and some other weird UI.
        */
        #arcify-spotlight-dialog .arcify-spotlight-input {
            flex: 1 !important;
            background: transparent !important;
            background-color: transparent !important;
            background-image: none !important;
            border: none !important;
            border-style: none !important;
            border-width: 0 !important;
            border-color: transparent !important;
            color: #ffffff !important;
            font-size: 18px !important;
            line-height: 24px !important;
            padding: 8px 0 !important;
            margin: 0 !important;
            outline: none !important;
            outline-style: none !important;
            outline-width: 0 !important;
            font-weight: 400 !important;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            appearance: none !important;
            -webkit-appearance: none !important;
            -moz-appearance: none !important;
            text-indent: 0 !important;
            text-shadow: none !important;
            vertical-align: baseline !important;
            text-decoration: none !important;
            box-sizing: border-box !important;
        }

        #arcify-spotlight-dialog .arcify-spotlight-input::placeholder {
            color: rgba(255, 255, 255, 0.5) !important;
            opacity: 1 !important;
        }

        #arcify-spotlight-dialog .arcify-spotlight-input:focus {
            outline: none !important;
            outline-style: none !important;
            outline-width: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: transparent !important;
            background-color: transparent !important;
        }

        .arcify-spotlight-results {
            max-height: 270px;
            overflow-y: auto;
            padding: 8px 0;
            scroll-behavior: smooth;
            scrollbar-width: none; /* Firefox */
            -ms-overflow-style: none; /* IE and Edge */
        }

        .arcify-spotlight-results::-webkit-scrollbar {
            display: none; /* Chrome, Safari and Opera */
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

        #arcify-spotlight-dialog {
            animation: arcify-spotlight-show 0.2s ease-out;
        }

        @keyframes arcify-spotlight-show {
            from {
                opacity: 0;
                transform: translateX(-50%) scale(0.95);
            }
            to {
                opacity: 1;
                transform: translateX(-50%) scale(1);
            }
        }

        @media (max-width: 640px) {
            #arcify-spotlight-dialog {
                width: 95vw;
                margin: 20px auto;
            }
            
            #arcify-spotlight-dialog .arcify-spotlight-input {
                font-size: 16px !important;
            }
        }
    `,o=document.createElement("style");o.id="arcify-spotlight-styles",o.textContent=i,document.head.appendChild(o);const r=document.createElement("dialog");r.id="arcify-spotlight-dialog",r.innerHTML=`
        <div class="arcify-spotlight-container">
            ${ee("Search or enter URL...")}
        </div>
    `,document.body.appendChild(r);const s=t===k.NEW_TAB?k.NEW_TAB:k.CURRENT_TAB,u=s===k.CURRENT_TAB&&window.arcifyCurrentTabUrl||"";let m=!1,w=()=>{};function p(){m||(m=!0,w(),r.open&&r.close(),A.notifyClosed(),r.remove(),o.remove(),window.arcifySpotlightInjected=!1)}r.addEventListener("click",b=>{b.target===r&&p()}),r.addEventListener("close",p),w=A.setupGlobalCloseListener(()=>{const b=document.getElementById("arcify-spotlight-dialog");b&&b.open&&p()}),r.showModal(),A.notifyOpened();const I=te({root:r,mode:s,initialValue:u,onBeforeAction:p,onEscape:p});window.arcifySpotlightRelayKey=I.relayKey}})();
