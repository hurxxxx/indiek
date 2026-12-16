import {readFileSync, writeFileSync, mkdirSync, copyFileSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {loadStories,storyListeningRecords,validateStory} from './editorial/content.mjs';
import {publishedStories,storyIndex,storyPath} from '../site/stories.mjs';
import {storyViews,storyPromotion} from './story-pages.mjs';
import {albumSections} from './album-feature.mjs';
import {spawnSync} from 'node:child_process';
import {loadCatalogue} from './catalogue.mjs';
import {lastmodTracker, sitemapXML} from './sitemap.mjs';
import {songPageStatus, readingPath, lyricsPath, lyricsAnchor, similarSongs, songStructuredData, backgroundSources} from './song-pages.mjs';
import {resolveHome,renderHome} from './home.mjs';
import {validatePolls,pollPath} from './polls.mjs';
import {validIndexNowKey} from './search-console/core.mjs';
import {kstLabel,countWord,requestTextLimit} from '../site/participation.mjs';
import {shareImagePath, editorialEntries, relatedRecords} from '../site/editorial.mjs';
import {escapeHTML as e, artistId, artistPath, trackPath, trackAnchor, getArtistRecords, imageHTML, coverHTML, videoLabel, externalLink as out, saveButton, getFeaturedArtists, getListeningGuides, guidePath, formatPosition, youtubeConsentHTML, getArtistDirectory, navigationSection, getPlaybackRecords, songPath} from '../site/shared.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(path.join(root, file), 'utf8');
const catalogue = loadCatalogue(root);
const media = JSON.parse(read('content/media.json'));
const rights = JSON.parse(read('content/image-rights.json'));
const updates = JSON.parse(read('content/updates.json'));
const preview = process.argv.includes('--preview');
const {site, records, editorPick: pick} = catalogue;
const features = getFeaturedArtists(catalogue);
const guides = getListeningGuides(catalogue);
const all = [...records, pick];
const artists = getArtistRecords(catalogue);
const playbackRecords = getPlaybackRecords(catalogue);
const version = '20261110-participation';
const authors=JSON.parse(read('content/authors.json'));
const allStories=loadStories(root);
const pageStories=publishedStories(allStories);
const stories=pageStories.filter(story => !story.unlisted);
for(const s of pageStories) {
  validateStory(s,{authors,tracks:all,approved:true});
  const pictures = [s.cover, ...s.blocks.filter(block => block.type === 'image')].filter(Boolean);
  for (const picture of pictures) {
    if (!media[picture.file] || !rights.images.some(image => image.file === picture.file)) throw new Error(`Uncredited story image: ${s.id}/${picture.file}`);
  }
}
if(new Set(pageStories.map(s=>s.slug)).size!==pageStories.length||new Set(pageStories.map(s=>s.id)).size!==pageStories.length)throw new Error('Duplicate story identity');
const storyRecordings = pageStories.flatMap(story => storyListeningRecords(story,all).filter(recording => recording.storyPath));
getPlaybackRecords({...catalogue,storyRecordings});
const albumFeatures = stories.filter(s=>s.edition?.type==='album').map(story=>({story,...albumSections(story,all)}));
function albumLinks(r,section) {
  return albumFeatures.map(({story,profile,songs,recordings})=>{
    const link=(anchor,text)=>`<p class="song-page-link"><a href="${storyPath(story)}#${anchor}">${e(text)} in ${e(story.title)} <span aria-hidden="true">↗</span></a></p>`;
    if (section==='profile') return profile[0].artistId===artistId(r)?link('artist-profile',r.artist):'';
    const song=songs.find(s=>recordings.get(s.links.recordingId)?.id===r.id);
    return song?.lyrics?link(song.heading.anchor+'-lyrics','Lyrics and translation'):'';
  }).join('');
}
const storyView=storyViews({stories,authors,media,tracks:all,pick,images:rights.images});
const homeConfig=resolveHome(JSON.parse(read('content/home.json')),{catalogue,stories:allStories,media,rights});
const polls=validatePolls(JSON.parse(read('content/polls.json')),all);
const pagePolls=polls.filter(poll=>poll.status!=='draft'||preview);
const lastmod = lastmodTracker(root);
rmSync(path.join(root,'dist/stories'),{recursive:true,force:true});
for (const story of allStories.filter(story => !pageStories.includes(story))) {
  rmSync(path.join(root, 'dist', shareImagePath(storyPath(story))), {force:true});
}
// Draft polls appear only in local previews; a publication build removes any preview output.
rmSync(path.join(root,'dist/polls'),{recursive:true,force:true});
if(!preview)for(const poll of polls.filter(p=>p.status==='draft'))rmSync(path.join(root,'dist',shareImagePath(pollPath(poll))),{force:true});
const entries = editorialEntries(catalogue, guides);
entries.push(...stories.map(s=>({id:s.id,path:storyPath(s),title:s.title,description:s.description,type:'Story',published:s.published,updated:s.updated})));
// Published polls can be announced in content/updates.json; they carry no publication date, so they never enter New on indiek on their own.
entries.push(...polls.filter(p=>p.status==='published').map(p=>({id:p.id,path:pollPath(p),title:p.title,description:p.description,type:'Poll'})));
const socialImages = [];
const promotionItems = [];
const pages = [];
const findArtist = id => artists.find(r => artistId(r) === id);
const guideMembers = guide => [...guide.records, ...(guide.moreRecords || [])];
const sourceLink = (url, label, language = '') => out(url, `${label}${language ? ` (${language})` : ''}`);
const creditId = name => `image-${name.replace(/\.[^.]+$/,'')}`;
function photoCredit(name) {
  const image = rights.images.find(image=>image.file===name);
  return image?.license || image?.showCredit ? `<a class="photo-credit" href="/about/#${creditId(name)}">Photo: ${e(image.credit)}${image.license?` · ${e(image.license)}`:''}</a>` : '';
}

function header(url) {
  const section = navigationSection(url);
  const links = [['home','/','Home'],['stories','/stories/','Stories'],['artists','/artists/','Artists'],['guides','/notes/first-listens/','Guides']];
  return `<a class="skip-link" href="#main">Skip to content</a><header class="topbar wrap">
    <a href="/" class="small-logo" aria-label="indiek home">ik<span class="logo-dot">.</span></a>
    <nav aria-label="Main navigation">${links.map(([id,href,label])=>`<a href="${href}" data-nav-section="${id}"${section===id?` aria-current="${url===href?'page':'true'}"`:''}>${label}</a>`).join('')}</nav>
    <div class="header-actions" data-js-only hidden><button class="text-button saved-link" data-library>Saved <span class="saved-count">0</span></button><button class="search-button" data-search aria-label="Find music or stories"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg></button></div>
  </header>`;
}
function footer() {
  return `<footer class="footer wrap"><a class="small-logo" href="/" aria-label="indiek home">indiek.</a><span class="mono">KOREAN MUSIC. OPEN EARS.</span><div><a href="/about/">About & contact</a><a href="/privacy-and-terms/">Privacy & terms</a><a href="mailto:${site.email}">Get in touch</a><button class="analytics-settings" data-analytics-settings hidden>Cookie settings</button><span class="mono">© 2026 INDIEK</span></div></footer>`;
}
function overlays() {
  return `<section class="analytics-notice" id="analytics-notice" aria-labelledby="analytics-title" hidden><div><h2 id="analytics-title">Cookies on indiek</h2><p>We use optional analytics cookies to understand visits and how people listen, save and share on indiek. Change your choice anytime.</p><p id="analytics-status" class="analytics-status" role="status"></p></div><div class="analytics-actions"><button data-analytics-allow>Allow cookies</button><button data-analytics-decline>Reject</button><a href="/privacy-and-terms/#analytics">Details</a></div></section>
  <dialog id="content-dialog" aria-labelledby="dialog-title"><div class="dialog-top"><h2 id="dialog-title">Find music</h2><button class="close-button" aria-label="Close dialog">Close <span aria-hidden="true">×</span></button></div><div id="dialog-content"></div></dialog><div class="toast" id="toast" role="status" aria-live="polite"></div>
  <div id="player-backdrop" class="player-backdrop" aria-hidden="true" hidden></div>
  <section id="persistent-player" class="persistent-player" aria-label="YouTube listening window" hidden>
    <span class="sr-only" tabindex="0" data-player-focus="start" hidden></span>
    <div class="persistent-player-heading"><div><p class="mono">NOW LISTENING</p><a data-current-track href="/#records"></a></div><button class="player-saved-toggle" data-library data-mobile-queue aria-label="Open saved tracks" hidden>Saved <span class="saved-count">0</span></button><button class="player-size-toggle" data-resize-player aria-label="Minimize and keep listening">Minimize</button><button data-unload-player aria-label="Stop and close YouTube player" title="Stop and close">×</button></div>
    <div class="persistent-player-body"><div class="persistent-player-stage" data-player-stage></div>
      <aside class="player-playlist" data-player-playlist aria-labelledby="playlist-title" hidden><div class="playlist-heading"><h2 id="playlist-title">Your saved tracks</h2><span class="mono" data-playlist-count></span></div><ol data-playlist-rows></ol><div class="playlist-footer"><p>Play all starts from the first track.<br>Auto-next follows the order shown.</p><button data-library>Manage saved tracks ↗</button></div></aside>
    </div><div class="player-transport"><div class="queue-controls" data-queue-controls hidden><button data-play-all title="Play saved tracks from the beginning">Play all</button><button data-previous-track aria-label="Previous saved track" disabled>← Previous</button><button data-next-track aria-label="Next saved track" disabled>Next →</button><button data-auto-next aria-pressed="true">Auto-next: on</button></div><div class="playback-message"><p data-playback-status role="status" aria-live="polite"></p><button data-retry-player hidden>Try again</button></div></div><span class="sr-only" tabindex="0" data-player-focus="end" hidden></span>
  </section>`;
}
const searchTrackName = track => track.track.replace(/\s*\(feat\.[^)]*\)/i, '');
// Korean titles can carry the featuring credit too; inside a parenthesis it would nest brackets.
const searchKoreanTitle = track => track.koreanTitle?.replace(/\s*\(feat\.[^)]*\)/i, '');
// Instrumental pieces carry music notes in the same lyricNotes structure and anchors; only the words change.
const notesWords = r => r?.instrumental
  ? {eyebrow:'INSIDE THE MUSIC', section:'Inside the music', read:'Read the music notes', title:'music notes', meta:'Music notes in English', themes:'Musical themes'}
  : {eyebrow:'INSIDE THE LYRICS', section:'Inside the lyrics', read:'Read the lyric notes', title:'lyrics meaning', meta:'Lyrics meaning in English', themes:'Lyrical themes'};
// Search titles follow observed queries ("<artist> <song> lyrics meaning"); share cards keep their shorter title.
function artistSearchMeta(r, tracks) {
  const korean = r.korean && r.korean !== r.artist ? ` (${r.korean})` : '';
  // Only songs with lyric notes (or an adaptation) are named before "lyrics meaning"; grade B songs have none.
  const explained = tracks.filter(track => track.lyricNotes?.paragraphs?.length || track.lyricNotes?.translation);
  const named = (explained.length ? explained : tracks).slice(0, 2).map(track => `“${searchTrackName(track)}”`).join(', ');
  const adaptation = tracks.some(track => track.lyricNotes?.translation && !track.lyricNotes.paragraphs?.length);
  const more = tracks.length - 1;
  return {
    title:`${r.artist}${korean} — ${named} ${adaptation ? 'in English' : notesWords((explained.length ? explained : tracks)[0]).title} | indiek`,
    description:`${r.artist}${korean}: ${adaptation ? 'an English adaptation of' : 'what'} “${searchTrackName(r)}”${r.koreanTitle ? ` (${searchKoreanTitle(r)})` : ''}${adaptation ? '' : ' is about, in English'}${more ? `, plus ${more} more ${more === 1 ? 'song' : 'songs'}` : ''}. ${r.note} Official recording, release details and sources.`,
  };
}
function artistStructuredData(r, tracks) {
  const artistURL = site.url + artistPath(r);
  const group = {'@type':'MusicGroup','@id':`${artistURL}#artist`,name:r.artist,...(r.korean && r.korean !== r.artist ? {alternateName:r.korean} : {}),url:artistURL};
  return [group, ...tracks.map((track, i) => ({'@type':'MusicRecording',name:track.track,...(track.koreanTitle ? {alternateName:track.koreanTitle} : {}),url:songPageStatus(track).ready ? site.url + songPath(track) : `${artistURL}#${i === 0 ? 'listen' : `track-${track.id}`}`,byArtist:{'@id':group['@id']},...(track.release ? {inAlbum:{'@type':'MusicAlbum',name:track.release}} : {})}))];
}
// options.shareTitle keeps share cards stable when the search title changes; options.structured adds schema.org nodes.
function page(url, title, description, main, kind = '', editorial = null, options = {}) {
  const canonical = site.url + url;
  const image = shareImagePath(url);
  socialImages.push({image, title:options.shareTitle || title.replace(/ \| indiek$/, '').replace(' — Listening guide',''), subtitle:'Find your next listen at indiek.com', label:options.shareLabel || (editorial ? 'Listening notes' : 'Music from Korea')});
  const article = editorial ? {'@type':'Article',headline:title.replace(/ \| indiek$/, ''),description,url:canonical,image:site.url + image,author:{'@type':editorial.authorType||'Organization',name:editorial.author,url:new URL(editorial.authorURL||'/about/',site.url).href},...(editorial.published ? {datePublished:editorial.published} : {}),dateModified:editorial.updated,mainEntityOfPage:canonical} : null;
  const nodes = [article, ...(options.structured || [])].filter(Boolean);
  const structured = nodes.length > 1 ? {'@context':'https://schema.org','@graph':nodes} : nodes.length ? {'@context':'https://schema.org',...nodes[0]} : null;
  const html = `<!doctype html>
<html lang="en"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
${site.googleSiteVerification ? `<meta name="google-site-verification" content="${e(site.googleSiteVerification)}">` : ''}
<title>${e(title)}</title><meta name="description" content="${e(description)}">${options.noindex ? '<meta name="robots" content="noindex">' : ''}<meta name="theme-color" content="#f5f3ed">
<link rel="canonical" href="${canonical}"><meta property="og:type" content="${editorial?'article':'website'}"><meta property="og:site_name" content="indiek">
<meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(description)}"><meta property="og:url" content="${canonical}">
<meta property="og:image" content="${site.url}${image}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${e(title)} — indiek listening notes">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${e(title)}"><meta name="twitter:description" content="${e(description)}"><meta name="twitter:image" content="${site.url}${image}"><meta name="twitter:image:alt" content="${e(title)} — indiek listening notes">
${structured?`<script type="application/ld+json">${JSON.stringify(structured).replaceAll('<','\\u003c')}</script>`:''}
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/assets/fonts.css"><link rel="stylesheet" href="/styles.css?v=${version}"><script type="module" src="/app.js?v=${version}"></script>
</head><body${kind ? ` class="${kind}"` : ''}><div id="page-content">${header(url)}${main}${footer()}</div>${overlays()}</body></html>\n`;
  const file = path.join(root, 'dist', url, 'index.html');
  mkdirSync(path.dirname(file), {recursive:true});
  const output = html.replace(/[\t ]+$/gm, '');
  writeFileSync(file, output);
  // noindex pages stay reachable but out of the sitemap until their content is complete.
  pages.push({url:canonical, lastmod:options.noindex ? null : lastmod(canonical, output), index:!options.noindex});
}
function artistCard(r) {
  const feature = features.find(feature => feature.id === artistId(r));
  return `<article class="artist-card" data-directory-artist="${artistId(r)}">
    <a class="artist-card-image artist-card-image-${feature.kind}" href="${artistPath(r)}" aria-label="Meet ${e(r.artist)}">${imageHTML(media,feature.image,feature.alt,{sizes:'(max-width: 760px) 88px, (max-width: 1050px) 45vw, 30vw',style:`object-position:${feature.position}`})}</a>
    <div class="artist-card-heading"><p class="eyebrow">${e(r.genre)}</p><h2><a href="${artistPath(r)}">${e(r.artist)} <span aria-hidden="true">↗</span></a></h2><p lang="ko">${e(r.korean)}</p>${photoCredit(feature.image)}</div>
    <p class="artist-card-intro">${e(r.artistIntro)}</p>
    <div class="artist-card-track"><a href="${trackPath(r)}"><span class="mono">A SONG TO START WITH</span><strong>${e(r.track)}</strong><span class="artist-card-format">${videoLabel(r)}</span></a><div class="artist-card-actions"><button class="underlink" data-load-player="${r.id}" aria-label="Agree &amp; play: ${e(r.track)} by ${e(r.artist)}" data-js-only hidden>Agree &amp; play</button>${r!==pick?saveButton(r):''}</div></div>
  </article>`;
}
function guideCards(heading = 'h3', compact = false, selection = guides, imageGuideIds = null) {
  return `<div class="guide-grid${compact?' guide-grid-home':''}">${selection.map((guide,i)=>{
    const members = guideMembers(guide);
    const first = members[0];
    const artwork = guide.cardArtwork || (guide.cardImageArtistId ? members.find(r=>artistId(r)===guide.cardImageArtistId) : first);
    if (!artwork) throw new Error(`Card image artist is not in guide: ${guide.id}`);
    const preview = members.slice(0,3).map(r=>e(r.artist)).join(' · ');
    const more = members.length - 3;
    return `<article class="guide-card" data-guide="${guide.id}" data-track-count="${members.length}"><a class="guide-card-link" href="${guidePath(guide)}" aria-label="Explore the guide: ${e(guide.title)}">
      <div class="guide-card-top mono"><span>GUIDE ${formatPosition(i+1)}</span><span>${members.length} ${members.length===1?'TRACK':'TRACKS'}</span></div>
      ${imageGuideIds&&!imageGuideIds.includes(guide.id)?'':`<div class="guide-artwork">${coverHTML(media,artwork,{sizes:'(max-width: 760px) 90vw, 45vw'})}</div><p class="guide-featured">${e(artwork.artist)} / ${e(artwork.release || artwork.album)}</p>`}
      <${heading}>${e(guide.title)}</${heading}><p class="guide-description">${e(guide.description)}</p>
      <p class="guide-preview">${preview}${more>0?` <span>+ ${more} more</span>`:''}</p>
      <span class="guide-cta">Explore the guide <span aria-hidden="true">↗</span></span>
    </a></article>`;
  }).join('')}</div>`;
}
function guideTrack(r,i,guide) {
  const detail = guide?.trackDetails?.[r.id];
  const next = detail && findArtist(detail.nextArtistId);
  return `<li id="guide-${r.id}"${detail?' class="guide-track-expanded"':''}><a class="guide-track" href="${readingPath(r)}" data-guide-track="${r.id}">
    <span class="guide-track-number mono" aria-hidden="true">${formatPosition(i+1)}</span>${!guide || guide.records.findIndex(track=>track.image===r.image)===i ? coverHTML(media,r,{sizes:'(max-width: 760px) 76px, 100px'}) : '<span aria-hidden="true"></span>'}
    <div class="guide-track-copy"><p class="eyebrow">${e(r.artist)} / <span lang="ko">${e(r.korean)}</span></p><h2>${e(r.track)}</h2><p class="guide-track-note">${e(guide?.trackNotes?.[r.id] || r.note)}</p></div>
    <span class="guide-track-action"><span class="mono">${videoLabel(r)}</span><span>Listen & read <span aria-hidden="true">↗</span></span></span>
  </a>${detail?`<div class="guide-track-details"><p><strong>Behind the song.</strong> ${e(detail.listenFor)}</p><p><strong>You might also like:</strong> <a href="${artistPath(next)}">${e(next.artist)} / ${e(next.track)}</a>. ${e(detail.nextNote)}</p></div>`:''}<div class="guide-track-controls"><button class="underlink" data-load-player="${r.id}" data-js-only hidden>Agree &amp; play</button>${r!==pick?saveButton(r,true):''}${lyricNotesLink(r)}${readingPath(r)!==trackPath(r)?`<a class="underlink" href="${artistPath(r)}">More from ${e(r.artist)} ↗</a>`:''}</div></li>`;
}

const countWords = ['No','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten'];
// Curated guides open with an in-page contents list: the opening songs, the follow-on artists and sources.
function guideContents(guide) {
  const songs = guide.records.length;
  const items = [
    `<li><a href="#guide-tracks">${countWords[songs] || songs} ${songs===1?'song':'songs'} to start with</a><ol>${guide.records.map(r=>`<li><a href="#guide-${r.id}">${e(r.artist)} — ${e(r.track)}</a></li>`).join('')}</ol></li>`,
    guide.moreRecords?.length && `<li><a href="#guide-catalogue-title">More artists to spend time with</a></li>`,
    guide.sources?.length && `<li><a href="#guide-sources">Sources &amp; song context</a></li>`,
    `<li><a href="#guide-next">Other listening guides</a></li>`,
  ].filter(Boolean);
  return `<nav class="guide-contents" aria-labelledby="guide-contents-title"><p class="eyebrow" id="guide-contents-title">IN THIS GUIDE</p><ol>${items.join('')}</ol></nav>`;
}
function lyricNotesLink(r) {
  const label = r.lyricNotes?.translation ? 'English adaptation' : notesWords(r).section;
  return r.lyricNotes ? `<a class="underlink" href="${lyricsPath(r)}" aria-label="${label}: ${e(r.track)} by ${e(r.artist)}">${label} ↗</a>` : '';
}

function guideCatalogue(guide) {
  if (!guide.moreRecords?.length) return '';
  return `<section class="related-listening guide-catalogue" aria-labelledby="guide-catalogue-title"><p class="eyebrow">MORE TO HEAR / ${guide.moreRecords.length} ARTISTS</p><h2 id="guide-catalogue-title">More artists to spend time with.</h2><p class="guide-catalogue-intro">Folk, pop, R&B and more, from artists elsewhere in the journal. Each has a song here and a little of their story.</p><div class="related-tracks">${guide.moreRecords.map(r=>`<article data-guide-more="${r.id}"><a href="${artistPath(r)}"><h3>${e(r.artist)}</h3><span>${e(r.track)} / ${videoLabel(r)}</span><p>${e(r.artistIntro)}</p><span class="guide-catalogue-link">Meet the artist ↗</span></a><div class="guide-track-controls"><button class="underlink" data-load-player="${r.id}" data-js-only hidden>Agree &amp; play</button>${r!==pick?saveButton(r,true):''}${lyricNotesLink(r)}</div></article>`).join('')}</div></section>`;
}
function player(r, cover = false) {
  if(r.externalOnly) return `<div class="external-player"><p class="eyebrow">${videoLabel(r)} · ${r.duration}</p><p>${e(r.performance)}</p>${out(r.url,'Watch live on YouTube','room-button')}<p class="embed-caption">This performance opens on YouTube.</p></div>`;
  return `<div class="player-shell${cover?' player-with-cover':''}" data-player="${r.id}">
  <div class="player-stage"><div class="player-placeholder">${cover ? coverHTML(media,r,{sizes:'(max-width: 760px) 90vw, 560px',className:'player-cover'}) : `<p class="eyebrow">${videoLabel(r)}${r.duration ? ` · ${r.duration}` : ''}</p><p>${e(r.performance || r.channel)}</p>`}<button class="video-load" data-load-player="${r.id}" data-js-only hidden><span class="play-triangle" aria-hidden="true"></span> Agree &amp; play</button></div></div>
  <div class="video-caption"><span class="mono">VIA ${e(r.channel)}</span>${out(r.url,r.videoType==='live'?'Watch live on YouTube':'Open on YouTube','underlink')}</div>
  ${youtubeConsentHTML()}
  <button class="underlink disconnect-player" data-unload-player hidden>Disconnect YouTube</button></div>`;
}
function lyricNotes(r, {id = lyricsAnchor(r), level = 3} = {}) {
  const notes = r.lyricNotes;
  if (!notes) return '';
  return `<section class="lyric-notes" id="${id}" aria-labelledby="${id}-title">
    <p class="eyebrow">${notesWords(r).eyebrow}</p><h${level} id="${id}-title">${e(notes.heading)}</h${level}>
    <ul class="lyric-themes" aria-label="${notesWords(r).themes}">${notes.themes.map(theme=>`<li>${e(theme)}</li>`).join('')}</ul>
    ${notes.paragraphs.map(text=>`<p>${e(text)}</p>`).join('')}
    ${notes.translation?`<div class="lyric-translation" lang="en"><p class="eyebrow">${e(notes.translation.label)}</p>${notes.translation.stanzas.map(stanza=>`<p class="lyric-stanza">${e(stanza).replaceAll('\n','<br>')}</p>`).join('')}</div>`:''}
    ${notes.excerpt?`<figure class="lyric-excerpt"><blockquote lang="ko">${e(notes.excerpt.korean)}</blockquote><figcaption><span lang="en">${e(notes.excerpt.english)}</span><small>Brief excerpt · English translation by indiek</small></figcaption></figure><p>${e(notes.excerpt.note)}</p>`:''}
    ${[notes.source,...(notes.backgroundSources||[])].map(source=>`<p class="lyric-source">${sourceLink(source.url,source.label,source.language)}</p>`).join('')}
  </section>`;
}
function performances(r) {
  return (r.performances || []).map(video=>{
    const playable = playbackRecords.find(item=>item.id===video.id);
    return `<section class="artist-performance" id="${video.id}" aria-labelledby="${video.id}-title"><p class="eyebrow">ON STAGE / FULL SESSION</p><h2 id="${video.id}-title">${e(video.track)}</h2><p>${e(video.description)}</p>
      <ol class="performance-chapters" aria-label="Songs in this live session">${(video.chapters||[]).map(chapter=>`<li><span class="mono">${e(chapter.time)}</span><span>${e(chapter.title)} <span lang="ko">${e(chapter.korean)}</span></span></li>`).join('')}</ol>
      ${player(playable)}
    </section>`;
  }).join('');
}
const releaseLine = r => r.releaseYear ? `Single: ${r.year} · ${e(r.release)}: ${r.releaseYear}` : `${e(r.release || r.album)} · ${e(r.releaseDate || r.year)}`;
const releaseLink = r => `<p class="release-link">${out(r.source,new URL(r.source).hostname==='music.apple.com'?'View release on Apple Music':'Release details','underlink')}</p>`;
const featuredLines = r => (r.featuredArtistIds || []).map(id=>{const guest=findArtist(id);return `<p class="pick-credits">Meet featured artist <a href="${artistPath(guest)}">${e(guest.artist)}</a> through <a href="${readingPath(guest)}">${e(guest.track)} ↗</a>.</p>`;}).join('');
// A complete song page carries the background and lyric notes; its artist-page section keeps
// the old anchors, the recording and a short pointer, so existing links still land on the song.
function lyricPreview(r) {
  const notes = r.lyricNotes, id = lyricsAnchor(r);
  const adaptation = notes.translation && !notes.paragraphs.length;
  return `<section class="lyric-notes lyric-preview" id="${id}" aria-labelledby="${id}-title"><p class="eyebrow">${notesWords(r).eyebrow}</p><h3 id="${id}-title">${e(notes.heading)}</h3><ul class="lyric-themes" aria-label="${notesWords(r).themes}">${notes.themes.map(theme=>`<li>${e(theme)}</li>`).join('')}</ul><p><a class="underlink" href="${lyricsPath(r)}">${adaptation?'Read the English adaptation':notesWords(r).read} <span aria-hidden="true">↗</span></a></p></section>`;
}
function trackSection(r, showCover = true) {
  const titleId = trackAnchor(r) === 'listen' ? 'track-title' : `track-title-${r.id}`;
  const song = songPageStatus(r);
  const summary = `<div class="track-summary">${showCover ? coverHTML(media,r,{sizes:'(max-width: 760px) 45vw, 300px',className:'detail-cover'}) : ''}<p class="eyebrow">${e(r.genre)} / ${r.year}</p><h2 id="${titleId}">${e(r.track)}${r.koreanTitle?`<span class="track-korean" lang="ko">${e(r.koreanTitle)}</span>`:''}</h2><p class="record-format mono">${videoLabel(r)}</p>${r.releaseYear?`<p class="embed-caption">${releaseLine(r)}</p>`:''}${r!==pick?saveButton(r,true):''}${releaseLink(r)}</div>`;
  const reading = song.ready
    ? `<p class="track-description">${e(r.description)}</p>${r.credits?`<p class="pick-credits">${e(r.credits)}</p>`:''}${featuredLines(r)}${player(r)}${lyricPreview(r)}<a class="room-button song-page-button" href="${song.path}">${e(r.track)}: ${notesWords(r).title}, credits &amp; background <span aria-hidden="true">↗</span></a>`
    : `<p class="track-description">${e(r.description)}</p>${r.listeningNote?`<section class="listening-note"><h3>A little background</h3><p>${e(r.listeningNote)}</p></section>`:''}${r.credits?`<p class="pick-credits">${e(r.credits)}</p>`:''}${featuredLines(r)}${player(r)}${lyricNotes(r)}${song.path?`<p class="song-page-link"><a class="underlink" href="${song.path}">Song page: ${e(r.track)} <span aria-hidden="true">↗</span></a></p>`:''}`;
  return `<section class="track-page${song.ready?' track-hub':''}" id="${trackAnchor(r)}" aria-labelledby="${titleId}">${summary}<div class="track-reading">${reading}</div></section>`;
}
function songSources(r, artist) {
  const list = [{url:r.source,label:r.sourceName,language:r.sourceLanguage},...(r.lyricNotes?[r.lyricNotes.source]:[]),...backgroundSources(r),{url:artist.artistSource,label:artist.artistSourceName,language:artist.artistSourceLanguage}];
  return list.filter((source,i)=>list.findIndex(other=>other.url===source.url)===i);
}
function songMain(r) {
  const status = songPageStatus(r);
  const artist = findArtist(artistId(r));
  const guests = (r.featuredArtistIds || []).map(findArtist);
  const moreSongs = [...all.filter(track=>artistId(track)===artistId(r)&&track!==r).sort((a,b)=>Number(b.id===b.primaryTrackId)-Number(a.id===a.primaryTrackId)),...all.filter(track=>track.featuredArtistIds?.includes(artistId(r)))];
  const portrait = features.find(f=>f.id===artistId(r) && f.kind==='portrait');
  const facts = [
    ['Artist',`<a href="${artistPath(r)}">${e(r.artist)}</a> <span lang="ko">${e(r.korean)}</span>`],
    guests.length && ['Featuring',guests.map(guest=>`<a href="${artistPath(guest)}">${e(guest.artist)}</a>`).join(', ')],
    r.koreanTitle && ['Korean title',`<span lang="ko">${e(r.koreanTitle)}</span>`],
    r.credits && ['Credits',e(r.credits)],
    ['Release',releaseLine(r)],
    ['This recording',e(r.performance || `${videoLabel(r)} · ${r.channel}`)],
  ].filter(Boolean);
  const sections = [['listen','Listen'],['credits','Credits & release'],r.listeningNote&&['background','Background'],r.lyricNotes&&['lyrics',r.lyricNotes.translation&&!r.lyricNotes.paragraphs.length?'English adaptation':notesWords(r).section],['similar','Similar songs'],['about-artist',`About ${r.artist}`]].filter(Boolean);
  const similar = similarSongs(r, catalogue, {guides});
  return `<main id="main" class="wrap artist-page song-page" data-song-page="${r.id}"><nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">indiek</a><span aria-hidden="true">/</span><a href="/artists/">Artists</a><span aria-hidden="true">/</span><a href="${artistPath(r)}">${e(r.artist)}</a></nav>
  <header class="artist-heading song-heading"><p class="eyebrow">SONG / ${e(r.artist)} / <span lang="ko">${e(r.korean)}</span></p><h1>${e(r.track)}${r.koreanTitle?`<span class="song-korean" lang="ko">${e(r.koreanTitle)}</span>`:''}</h1><p class="artist-lead">${e(r.description)}</p>${shareControl()}<nav class="artist-sections" aria-label="On this song page">${sections.map(([id,label])=>`<a href="#${id}">${e(label)} ↓</a>`).join('')}</nav></header>
  <section class="track-page" id="listen" aria-labelledby="listen-title"><div class="track-summary">${coverHTML(media,r,{priority:true,sizes:'(max-width: 760px) 45vw, 300px',className:'detail-cover'})}<p class="eyebrow">${e(r.genre)} / ${r.year}</p><h2 id="listen-title" class="sr-only">Listen to ${e(r.track)}</h2><p class="record-format mono">${videoLabel(r)}</p>${r!==pick?saveButton(r,true):''}${releaseLink(r)}</div>
  <div class="track-reading">${player(r)}
    <section class="song-facts" id="credits" aria-labelledby="credits-title"><p class="eyebrow">CREDITS &amp; RELEASE</p><h2 id="credits-title">About the recording</h2><dl>${facts.map(([term,value])=>`<div><dt>${term}</dt><dd>${value}</dd></div>`).join('')}</dl></section>
    ${r.listeningNote?`<section class="listening-note" id="background" aria-labelledby="background-title"><p class="eyebrow">BACKGROUND</p><h2 id="background-title">A little background</h2><p>${e(r.listeningNote)}</p><ul class="song-source-list">${backgroundSources(r).map(source=>`<li>${sourceLink(source.url,source.label,source.language)}</li>`).join('')}</ul></section>`:''}
    ${lyricNotes(r,{id:'lyrics',level:2})}${albumLinks(r,'lyrics')}
  </div></section>
  <section class="related-listening song-similar" id="similar" aria-labelledby="similar-title"><p class="eyebrow">SIMILAR SONGS</p><h2 id="similar-title">Three more to try.</h2><div class="related-tracks">${similar.map(({track,note,guide})=>`<article data-similar-song="${track.id}"><a href="${readingPath(track)}"><h3>${e(track.artist)}</h3><span>${e(track.track)} / ${videoLabel(track)}</span><p>${e(note)}</p>${guide?`<span class="similar-reason mono">${guide.selection==='curated'?'SUGGESTED IN':'ALSO IN'} ${e(guide.title.toUpperCase())}</span>`:''}</a><div class="guide-track-controls"><button class="underlink" data-load-player="${track.id}" data-js-only hidden>Agree &amp; play</button>${track!==pick?saveButton(track,true):''}</div></article>`).join('')}</div></section>
  <section class="song-artist${portrait?' song-artist-with-photo':''}" id="about-artist" aria-labelledby="about-artist-title">${portrait?`<figure>${imageHTML(media,portrait.image,portrait.alt,{sizes:'(max-width: 760px) 40vw, 280px',style:`object-position:${portrait.position}`})}<figcaption>${photoCredit(portrait.image) || '<a href="/about/#image-credits">Image credits</a>'}</figcaption></figure>`:''}<div><p class="eyebrow">ABOUT THE ARTIST / <span lang="ko">${e(r.korean)}</span></p><h2 id="about-artist-title">${e(r.artist)}</h2><p>${e(artist.artistIntro)}</p>${artist.biography?`<p>${e(artist.biography)}</p>`:''}
    ${moreSongs.length?`<h3>More from ${e(r.artist)}</h3><ul class="song-list">${moreSongs.map(track=>`<li><a href="${readingPath(track)}">${e(track.track)}${artistId(track)!==artistId(r)?` <span>with ${e(track.artist)}</span>`:''} <span aria-hidden="true">↗</span></a></li>`).join('')}</ul>`:''}
    <a class="underlink" href="${artistPath(r)}">Meet ${e(r.artist)} <span aria-hidden="true">↗</span></a></div></section>
  ${requestPrompt(`Is there something more you’d like to know about “${e(r.track)}”?`,`track=${r.id}`)}
  <section class="page-sources" aria-labelledby="sources-title"><h2 id="sources-title">Sources & further reading</h2><ul>${songSources(r,artist).map(source=>`<li>${sourceLink(source.url,source.label,source.language)}</li>`).join('')}</ul><p>These are independent listening notes, not an interview or an official artist statement. For a correction, email <a href="mailto:${site.email}">${site.email}</a>.</p><p><a href="/about/#image-credits">Image credits</a></p></section><a class="underlink back-to-shelf" href="${artistPath(r)}">All about ${e(r.artist)} <span aria-hidden="true">↗</span></a></main>`;
}
function songMeta(r) {
  const korean = r.koreanTitle ? ` (${searchKoreanTitle(r)})` : '';
  const adaptation = r.lyricNotes?.translation && !r.lyricNotes.paragraphs.length;
  // Grade B songs have no lyric notes yet, so their titles promise only what the page holds.
  const explained = r.lyricNotes?.paragraphs?.length;
  const lead = adaptation ? 'English adaptation' : explained ? notesWords(r).title : '';
  const covers = lead ? `${lead}${r.listeningNote ? ' & background' : ''}` : [r.listeningNote && 'background', r.credits && 'credits'].filter(Boolean).join(' & ') || 'release details';
  const parts = [adaptation ? 'An English adaptation' : explained && notesWords(r).meta, r.credits && 'credits', r.listeningNote && 'background', 'release details'].filter(Boolean);
  parts[0] = parts[0][0].toUpperCase() + parts[0].slice(1);
  return {
    title:`${r.artist} — ${searchTrackName(r)}${korean}: ${covers} | indiek`,
    description:`${r.description} ${parts.length > 1 ? `${parts.slice(0,-1).join(', ')} and ${parts.at(-1)}` : parts[0]}.`,
  };
}
function collaborations(r) {
  const tracks = all.filter(track => track.featuredArtistIds?.includes(artistId(r)));
  if (!tracks.length) return '';
  return `<section class="related-listening" id="collaborations" aria-labelledby="collaborations-title"><p class="eyebrow">AS A FEATURED ARTIST</p><h2 id="collaborations-title">With other artists.</h2><div class="related-tracks">${tracks.map(track=>`<article><a href="${readingPath(track)}"><h3>${e(track.artist)}</h3><span>${e(track.track)}</span><p>${e(track.description)}</p></a><div class="guide-track-controls"><button class="underlink" data-load-player="${track.id}" data-js-only hidden>Agree &amp; play</button>${track!==pick?saveButton(track,true):''}${lyricNotesLink(track)}</div></article>`).join('')}</div></section>`;
}
function moreTracks(r) {
  if(!r.moreTracks) return '';
  return `<aside class="artist-listens" aria-labelledby="more-listens-title"><p class="eyebrow">MORE SONGS TO EXPLORE</p><h3 id="more-listens-title">Keep listening.</h3><ol class="artist-track-links">${r.moreTracks.map((track,i)=>`<li><a href="${track.url}" target="_blank" rel="noopener noreferrer"><span class="mono">0${i+1} / ${track.year}</span><span><strong>${e(track.title)}</strong><small>${e(track.note)}</small></span><span aria-hidden="true">↗</span></a></li>`).join('')}</ol><p class="artist-listens-note mono">LISTEN ON YOUTUBE ↗</p></aside>`;
}
function shareControl() { return '<div class="share-tools" data-js-only hidden><button class="underlink" data-share-page data-js-only hidden>Share this page ↗</button></div>'; }
function byline(editorial) {
  if (!editorial) return '';
  return `<p class="editorial-byline mono">BY <a href="/about/">${e(editorial.author.toUpperCase())}</a>${editorial.published?` / PUBLISHED <time datetime="${editorial.published}">${editorial.published}</time>`:''}${editorial.updated && editorial.updated!==editorial.published?` / UPDATED <time datetime="${editorial.updated}">${editorial.updated}</time>`:''}</p>`;
}
function related(r) {
  const next = relatedRecords(r,guides);
  return `<section class="related-listening" aria-labelledby="related-title"><p class="eyebrow">WHERE TO NEXT</p><h2 id="related-title">More music you might like.</h2><div class="related-tracks">${next.records.map(other=>`<a href="${artistPath(other)}"><strong>${e(other.artist)}</strong><span>${e(other.track)}</span></a>`).join('')}</div><p class="related-guide-links">${next.guides.map(g=>`<a class="underlink" href="${guidePath(g)}">${e(g.title)} ↗</a>`).join('')}</p></section>`;
}
// Reader requests and listener polls use the optional /api/; without it these stay plain pages.
function requestPrompt(question, query) {
  return `<aside class="request-prompt" aria-label="Reader requests"><p>${question}</p><a class="underlink" href="/request/?${query}">Send a request <span aria-hidden="true">↗</span></a></aside>`;
}
const byArtistAndTrack = (a,b) => a.artist.localeCompare(b.artist,'en',{sensitivity:'base',ignorePunctuation:true}) || a.track.localeCompare(b.track,'en',{sensitivity:'base'});
function requestMain() {
  const tracks = [...all].sort(byArtistAndTrack);
  const people = getArtistDirectory(catalogue);
  return `<main id="main" class="wrap prose-page request-page" data-request-page>
  <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">indiek</a><span aria-hidden="true">/</span><span>Requests</span></nav>
  <p class="eyebrow">READER REQUESTS</p><h1>What should we write about next?</h1>
  <p class="prose-lead">Ask for a song to be explained or an artist to be introduced, whether they’re on indiek already or not yet.</p>
  <p class="request-fallback" data-request-fallback>The request form needs JavaScript. You can also email <a href="mailto:${site.email}">${site.email}</a>.</p>
  <div class="request-status" data-js-only hidden><p data-request-status role="status"></p><button class="underlink" data-request-retry hidden>Try again</button></div>
  <form class="request-form" data-request-form aria-label="Send a request" novalidate hidden>
    <fieldset class="request-kind"><legend>What would you like to read about?</legend>
      <label><input type="radio" name="type" value="song" checked><span><strong>A song</strong><small>What it’s about, or the story behind it</small></span></label>
      <label><input type="radio" name="type" value="artist"><span><strong>An artist</strong><small>An introduction, or more about them</small></span></label>
    </fieldset>
    <div class="request-field" data-request-for="song"><label for="request-track">A song already on indiek <span>(optional)</span></label><select id="request-track"><option value="">None, I’ll name it below</option>${tracks.map(r=>`<option value="${r.id}">${e(r.artist)} — ${e(r.track)}</option>`).join('')}</select></div>
    <div class="request-field" data-request-for="artist" hidden><label for="request-artist">An artist already on indiek <span>(optional)</span></label><select id="request-artist"><option value="">None, I’ll name them below</option>${people.map(r=>`<option value="${artistId(r)}">${e(r.artist)}${r.korean&&r.korean!==r.artist?` (${e(r.korean)})`:''}</option>`).join('')}</select></div>
    <div class="request-field"><label for="request-text">Your note</label><p class="request-hint" id="request-hint" data-request-hint></p><textarea id="request-text" rows="3" aria-describedby="request-hint request-rules request-count" autocomplete="off"></textarea><p class="request-count mono" id="request-count" data-request-count>0 / ${requestTextLimit}</p></div>
    <p class="request-rules" id="request-rules">There’s no contact field, so we can’t reply. Links, email addresses and phone numbers aren’t accepted; please leave out personal details.</p>
    <button type="submit" class="room-button">Send request <span aria-hidden="true">↗</span></button>
    <p class="request-message" data-request-message role="status"></p>
  </form>
  <div class="request-done" data-request-done hidden><h2 data-request-done-title tabindex="-1">Thank you. Your request has reached indiek.</h2><p>We can’t reply, but a page written in response may mention that readers asked for it, without naming anyone.</p><button class="underlink" data-request-again>Send another request</button></div>
  <section id="how-requests-work"><h2>How requests work.</h2><p>A request holds the song or artist you chose and your note, with the time it arrived. Requests are reviewed by indiek and never published as written. Declined requests are deleted within 30 days of review. <a href="/privacy-and-terms/#participation">More on how requests are stored</a>.</p><p>For corrections, or anything that needs an answer, email <a href="mailto:${site.email}">${site.email}</a>.</p></section>
  <p class="prose-back"><a class="underlink" href="/artists/">Browse the artists <span aria-hidden="true">↗</span></a></p></main>`;
}
function pollMain(poll) {
  const choices = poll.choiceIds.map(id=>all.find(r=>r.id===id)).sort(byArtistAndTrack);
  const max = poll.maxChoices, songs = n => `${n===1?'song':'songs'}`;
  const covers = new Set();
  const rows = choices.map(r=>{
    const cover = covers.has(r.image) ? '<span class="poll-cover-empty" aria-hidden="true"></span>' : (covers.add(r.image), coverHTML(media,r,{sizes:'72px'}));
    return `<li class="poll-choice" data-poll-choice="${r.id}" data-poll-title="${e(r.track)}" data-poll-artist="${e(r.artist)}"><input type="checkbox" id="choice-${r.id}" name="choice" value="${r.id}" form="poll-ballot" aria-labelledby="choice-title-${r.id}" data-poll-input disabled hidden><label for="choice-${r.id}">${cover}<span class="poll-choice-text" id="choice-title-${r.id}"><strong>${e(r.track)}</strong> <span>${e(r.artist)} <span lang="ko">${e(r.korean)}</span></span></span></label><div class="poll-choice-controls"><button class="underlink" data-load-player="${r.id}" data-js-only hidden>Agree &amp; play</button>${r!==pick?saveButton(r,true):''}<a class="underlink" href="${readingPath(r)}" data-poll-link>About the song <span aria-hidden="true">↗</span></a></div></li>`;
  }).join('');
  const everySong = choices.length === all.length;
  const when = iso => `<time datetime="${iso}">${kstLabel(iso)}</time><span class="poll-local-time" data-local-time="${iso}"></span>`;
  return `<main id="main" class="wrap poll-page" data-poll="${poll.id}" data-poll-opens="${poll.opensAt}" data-poll-closes="${poll.closesAt}" data-poll-max="${max}" data-poll-status="${poll.status}">
  <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">indiek</a><span aria-hidden="true">/</span><span>Listener poll</span></nav>
  <header class="guide-heading poll-heading"><p class="eyebrow">LISTENER POLL / ${e(poll.opensAt.slice(0,4))}</p><h1>${e(poll.title)}</h1><p class="guide-lead">${e(poll.intro)}</p>
    <dl class="poll-facts"><div><dt>Voting opens</dt><dd>${when(poll.opensAt)}</dd></div><div><dt>Voting closes</dt><dd>${when(poll.closesAt)}</dd></div><div><dt>Your picks</dt><dd>Up to ${countWord(max)} ${songs(max)}, from ${choices.length} ${everySong?'in the journal':songs(choices.length)}</dd></div><div><dt>Results</dt><dd>${poll.resultsVisibility==='live'?'Shown here while voting is open':'Published here after voting closes'}</dd></div></dl>
    ${shareControl()}</header>
  ${poll.status==='draft'?'<p class="poll-preview mono">LOCAL PREVIEW / DRAFT POLL, NOT PUBLISHED. The API keeps draft polls hidden, so voting is unavailable here until the poll is published.</p>':''}
  <div class="poll-status" data-js-only hidden><p data-poll-status-text role="status" tabindex="-1">Checking whether voting is open…</p><button class="underlink" data-poll-retry hidden>Try again</button></div>
  <section class="poll-results" data-poll-results aria-labelledby="poll-results-title" hidden><p class="eyebrow">RESULTS</p><h2 id="poll-results-title">The listeners’ picks.</h2><p class="poll-ballots mono" data-poll-ballots></p><ol class="poll-result-list" data-poll-result-rows></ol><p class="poll-empty" data-poll-empty hidden>No votes were cast in this poll.</p></section>
  <section class="poll-ballot" data-poll-ballot aria-labelledby="poll-songs-title">
    <div class="poll-list-heading"><p class="eyebrow">THE SONGS / ${choices.length}</p><h2 id="poll-songs-title">${everySong?'Every song in the journal.':'The songs.'}</h2><p>Play a song in the shared player, or read about it first. Only songs introduced on indiek can be chosen; to suggest another, <a href="/request/">send a request</a>.</p></div>
    ${youtubeConsentHTML()}
    <fieldset><legend class="sr-only">Choose up to ${countWord(max)} ${songs(max)}</legend><ol class="poll-choices">${rows}</ol></fieldset>
    <form class="poll-actions" id="poll-ballot" aria-label="Your picks" data-poll-form data-poll-actions novalidate hidden><p class="poll-count mono" data-poll-count role="status" hidden></p><button type="submit" class="room-button" data-poll-submit disabled>Send my picks <span aria-hidden="true">↗</span></button><p class="poll-message" data-poll-message role="status"></p></form>
    <p class="poll-privacy">Voting keeps a random code in this browser so it can’t vote twice. No account, email address or cookie is used. <a href="/privacy-and-terms/#participation">How votes are stored</a></p>
  </section>
  <a class="underlink back-to-shelf" href="/artists/">All artists <span aria-hidden="true">↗</span></a></main>`;
}
const home = renderHome(homeConfig,{catalogue,media,entries,updates,preview,photoCredit,guideCards,storyHome:storyView.home,template:name=>read(`site/templates/${name}`)});
// WebSite data gives search engines the site name and the same description as the home metadata.
page('/',homeConfig.title,homeConfig.description,home,'home-page',null,{structured:[{'@type':'WebSite','@id':`${site.url}/#website`,name:site.name,url:`${site.url}/`,description:homeConfig.description,inLanguage:'en'}]});
page('/stories/','Stories | indiek','Stories about Korean music: the choices behind a song, the people around it, and where to listen next.',storyView.index);
for(const s of pageStories){
  const author=authors.find(a=>a.id===s.authorId);
  page(storyPath(s),`${s.title} | indiek`,s.description,storyView.article(s),'story-detail',{author:author.name,authorType:author.type,authorURL:author.url,published:s.published,updated:s.updated},{noindex:s.unlisted,shareLabel:s.category==='Listener Stories'?s.category:undefined});
  if(!s.unlisted) promotionItems.push(storyPromotion(s));
}

page('/artists/','Korean artists A–Z | indiek','Browse Korean bands and solo artists, find a song and get to know the people behind it. Artist stories and official recordings, with more to come.',`<main id="main" class="wrap artist-directory" data-artist-directory>
  <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">indiek</a><span aria-hidden="true">/</span><span>Artists</span></nav>
  <header class="guide-heading"><p class="eyebrow">${artists.length} ARTISTS AND COUNTING</p><h1>Meet the artists.</h1><p class="guide-lead">Bands, songwriters and voices from Korea. A song from each, a little of their story, and more to come.</p></header>
  <div class="directory-controls" data-js-only hidden><label for="artist-query">Find an artist or song</label><input id="artist-query" type="search" enterkeyhint="search" placeholder="Name or song, in English or Korean" autocomplete="off" aria-controls="artist-grid" spellcheck="false"><div class="filter-bar"><div class="filters" role="group" aria-label="Filter by artist type"><button data-directory-filter="all" aria-pressed="true" aria-controls="artist-grid">All artists</button><button data-directory-filter="bands" aria-pressed="false" aria-controls="artist-grid">Bands</button><button data-directory-filter="solo" aria-pressed="false" aria-controls="artist-grid">Solo artists</button></div><button class="directory-reset" data-directory-reset hidden>Reset filters</button></div></div>
  <div class="directory-summary"><p class="mono" id="artist-result-count" tabindex="-1" role="status" aria-live="polite" aria-atomic="true">${artists.length} artists · A–Z</p><a class="underlink" href="/notes/first-listens/">Try a listening guide <span aria-hidden="true">↗</span></a></div>
  <p id="artist-empty" class="directory-empty" hidden>No artists found. Try another name or reset the filters.</p>
  <div class="artist-grid" id="artist-grid">${getArtistDirectory(catalogue).map(artistCard).join('')}</div>
  <div class="directory-consent">${youtubeConsentHTML()}</div>
</main>`);

for(const r of artists) {
  const artistTracks = [r, ...all.filter(track=>artistId(track)===artistId(r) && track.id!==r.id)];
  const feature=features.find(f=>f.id===artistId(r) && f.kind==='portrait');
  const sourceList=[{url:r.source,label:r.sourceName,language:r.sourceLanguage},{url:r.artistSource,label:r.artistSourceName,language:r.artistSourceLanguage},...(r.extraSources||[]),...artistTracks.slice(1).flatMap(track=>[{url:track.source,label:track.sourceName,language:track.sourceLanguage},...(track.extraSources||[])])];
  const sources=sourceList.filter((source,i)=>sourceList.findIndex(other=>other.url===source.url)===i);
  const main=`<main id="main" class="wrap artist-page"><nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">indiek</a><span aria-hidden="true">/</span><a href="/artists/">Artists</a></nav>
  <header class="artist-heading"><p class="eyebrow">MEET THE ARTIST / <span lang="ko">${e(r.korean)}</span></p><h1>${e(r.artist)}</h1><p class="artist-lead">${e(r.artistIntro)}</p>${byline(r.editorial)}${shareControl()}${r.lyricNotes?`<nav class="artist-sections" aria-label="On this artist page"><a href="#listen">Listen ↓</a><a href="#lyrics">${r.lyricNotes.translation?'English adaptation':notesWords(r).section} ↓</a>${(r.performances||[]).map(video=>`<a href="#${video.id}">Full live session ↓</a>`).join('')}</nav>`:''}${artistTracks.some(songPath)?`<nav class="artist-song-pages" aria-label="Song pages for ${e(r.artist)}"><span class="mono">SONG PAGES</span>${artistTracks.filter(songPath).map(track=>`<a href="${songPath(track)}">${e(track.track)} <span aria-hidden="true">↗</span></a>`).join('')}</nav>`:''}</header>
  ${feature?`<figure class="artist-portrait">${imageHTML(media,feature.image,feature.alt,{priority:true,sizes:'(max-width: 760px) 92vw, 960px',style:`object-position:${feature.position}`})}<figcaption>${e(rights.images.find(image=>image.file===feature.image)?.caption || 'Artist photograph.')} ${photoCredit(feature.image) || '<a href="/about/#image-credits">Image credits</a>'}</figcaption></figure>`:''}
  ${r.biography?`<div class="artist-extra"><p>${e(r.biography)}</p>${albumLinks(r,'profile')}</div>`:''}
  ${artistTracks.map((track,i)=>trackSection(track,artistTracks.findIndex(other=>other.image===track.image)===i)).join('\n  ')}
  ${performances(r)}
  ${collaborations(r)}
  ${r.moreTracks?`<div class="more-listening">${moreTracks(r)}</div>`:''}
  ${related(r)}
  ${requestPrompt(`Would you like to read more about ${e(r.artist)}, or about music that isn’t on indiek yet?`,`artist=${artistId(r)}`)}
  <section class="page-sources" aria-labelledby="sources-title"><h2 id="sources-title">Sources & further reading</h2><ul>${sources.map(s=>`<li>${sourceLink(s.url,s.label,s.language)}</li>`).join('')}</ul><p>These are independent listening notes, not an interview or an official artist statement. For a correction, email <a href="mailto:${site.email}">${site.email}</a>.</p><p><a href="/about/#image-credits">Image credits</a></p></section><a class="underlink back-to-shelf" href="/artists/">All artists <span aria-hidden="true">↗</span></a></main>`;
  const search = artistSearchMeta(r, artistTracks);
  page(artistPath(r),search.title,search.description,main,'detail-page',r.editorial,{shareTitle:`${r.artist} — ${r.track}`,structured:artistStructuredData(r, artistTracks)});
  promotionItems.push({id:artistId(r),kind:'artist',title:`${r.artist} — ${r.track}`,path:artistPath(r),description:r.description,artistIds:[artistId(r)],image:shareImagePath(artistPath(r)),altText:`indiek listening notes: ${r.artist} — ${r.track}. Typographic card.`});
}
for (const r of all.filter(songPath)) {
  const meta = songMeta(r);
  page(songPath(r),meta.title,meta.description,songMain(r),'detail-page song-detail',null,{shareTitle:`${r.artist} — ${r.track}`,shareLabel:'Song notes',structured:songStructuredData(r,site.url),noindex:!songPageStatus(r).ready});
}
const prose=(eyebrow,title,body)=>`<main id="main" class="wrap prose-page"><p class="eyebrow">${eyebrow}</p><h1>${title}</h1>${body}<p class="prose-back"><a class="underlink" href="/#records">Back to the music <span aria-hidden="true">↗</span></a></p></main>`;
page('/notes/first-listens/','Listening guides | indiek','Korean music grouped around live performances, guitars and voices, with an introductory guide for new listeners.',`<main id="main" class="wrap guide-hub">
  <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">indiek</a><span aria-hidden="true">/</span><span>Listening guides</span></nav>
  <header class="guide-heading"><p class="eyebrow">${artists.length} ARTISTS / ${guides.length} GUIDES</p><h1>Find your way in.</h1><p class="guide-lead">A few ways to browse the music here: live performances, guitar songs or a voice that catches your ear. There’s an introductory guide too, if you’re new to Korean music.</p></header>
  ${shareControl()}${guideCards('h2')}<a class="underlink back-to-shelf" href="/#notes">Back to the journal <span aria-hidden="true">↗</span></a></main>`);

for (const guide of guides) {
  const members = guideMembers(guide);
  const portraits = members.map(r=>features.find(f=>f.id===artistId(r) && f.kind==='portrait')).filter(Boolean);
  const portrait = portraits.find(f=>f.id===guide.cardImageArtistId) || portraits[0];
  page(guidePath(guide),guide.seoTitle || `${guide.title} — Listening guide | indiek`,guide.seoDescription || guide.description,`<main id="main" class="wrap guide-page" data-guide-page="${guide.id}">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">indiek</a><span aria-hidden="true">/</span><a href="/notes/first-listens/">Listening guides</a></nav>
    <header class="guide-heading${portrait?' guide-heading-with-cover':''}"><div><p class="eyebrow">LISTENING GUIDE / ${members.length} ${members.length===1?'TRACK':'TRACKS'}</p><h1>${e(guide.title)}</h1><p class="guide-lead">${e(guide.intro)}</p>${byline(guide.editorial)}${shareControl()}</div>${portrait?`<figure>${imageHTML(media,portrait.image,portrait.alt,{priority:true,sizes:'(max-width: 760px) 100px, 240px',className:'guide-portrait',style:`object-position:${portrait.position}`})}<figcaption><span>In this guide</span><br><a href="${artistPath(portrait)}">${e(findArtist(portrait.id).artist)}</a>${photoCredit(portrait.image)}</figcaption></figure>`:''}</header>
    <div class="guide-essay">${(guide.paragraphs||[]).map(text=>`<p>${e(text)}</p>`).join('')}</div>
    ${guide.selection==='curated'?guideContents(guide):''}
    ${youtubeConsentHTML()}
    <ol class="guide-tracks" id="guide-tracks" aria-label="Tracks in this guide">${guide.records.map((r,i)=>guideTrack(r,i,guide)).join('')}</ol>
    ${guideCatalogue(guide)}
    ${guide.sources?`<section class="guide-sources" id="guide-sources"><h2>Sources & song context</h2><ul>${guide.sources.map(source=>`<li><a href="${e(source.url)}">${e(source.label)}</a></li>`).join('')}</ul><p>The artist pages link to the interviews, release notes and other sources behind these stories.</p></section>`:''}
    <nav class="guide-next" id="guide-next" aria-label="Other listening guides"><h2>Keep exploring.</h2><div>${guides.filter(other=>other.id!==guide.id).map(other=>`<a class="underlink" href="${guidePath(other)}">${e(other.title)} <span aria-hidden="true">↗</span></a>`).join('')}</div></nav>
    <a class="underlink back-to-shelf" href="/notes/first-listens/">All listening guides <span aria-hidden="true">↗</span></a></main>`,'',guide.editorial,{shareTitle:guide.title});
  if(guide.status!=='draft')promotionItems.push({id:guide.id,kind:'guide',title:guide.title,path:guidePath(guide),description:guide.description,artistIds:[...new Set(members.map(artistId))],image:shareImagePath(guidePath(guide)),altText:`indiek listening guide: ${guide.title}. Typographic card.`});
}

for (const poll of pagePolls) {
  page(pollPath(poll),`${poll.title} | indiek`,poll.description,pollMain(poll),'poll-detail',null,{shareTitle:poll.title,shareLabel:'Listener poll',noindex:poll.status==='draft'});
}
page('/request/','Request a song or artist | indiek','Ask indiek to explain a song or introduce an artist, whether they’re on indiek already or not yet. No account or email address needed.',requestMain(),'request-detail',null,{shareTitle:'What should we write about next?',shareLabel:'Reader requests'});

page('/about/','About & contact | indiek','Korean artists and songs I wish more people knew. A personal music selection, with room for new discoveries. Get in touch at hello@indiek.com.',prose('A NOTE FROM INDIEK','Good music travels.',`<p class="prose-lead">Korean artists and songs I wish more people knew.</p><section><h2>Why I made indiek.</h2><p>I wanted a place to share music I like with people who might not have heard it. There are bands and solo artists here, from indie and folk to pop, hip-hop and R&amp;B.</p><p>I add to the selection as I find more music. A song doesn’t have to be new to belong here. Alongside the recordings and live clips, there’s a little about the artists and the stories behind their songs.</p><p>indiek is not affiliated with the featured artists, their labels, YouTube or Apple Music.</p></section><section id="editorial"><h2>How the stories are made.</h2><p>For features credited to indiek, we use AI to research sources, draft articles and run factual and editorial checks. We also use it for some illustrations. Each feature links to its sources, and we welcome corrections.</p><p>We distinguish reported information from interpretation. We do not invent interviews, personal listening memories or visits to a show. An existing interview stays credited to its original publication. A date changes when a story is actually updated, not to make an older article look new.</p><p>Guest contributions carry the contributor’s own name and a description of their involvement. Sources and image credits are part of the editing process; a public photograph is not automatically licensed for reuse.</p></section><section id="contribute"><h2>Have a story in mind?</h2><p>We welcome ideas about music from Korea: a song with an unexpected history, a small scene worth understanding, or a question you have spent time exploring. Send a short pitch, the angle and any relevant writing samples to <a href="mailto:${site.email}?subject=Story%20pitch">${site.email}</a>.</p><p>Please tell us what you have researched or experienced yourself and disclose any involvement with the artists. We will discuss editing, credits, rights and any terms before accepting a contribution. Sending a pitch does not transfer your rights or guarantee publication.</p></section><section id="contact"><h2>Get in touch.</h2><p>For questions, factual corrections, credit updates, or requests concerning an image or other content, email <a href="mailto:${site.email}">${site.email}</a>.</p><p>To suggest a song or artist for indiek to write about, you can also use the <a href="/request/">request form</a>. It needs no email address, so it can’t be answered.</p><p>Include the page address and the material you are referring to. For an image request, please describe your connection to the work. Please avoid sending sensitive personal documents in an initial message.</p></section><section id="image-credits"><h2>Image credits.</h2><p>Artist photographs and release artwork belong to their respective rights holders. The links below identify the sources of images used in the journal. Source credit does not itself grant permission to reuse an image.</p><ul class="credit-list">${rights.images.map(image=>`<li id="${creditId(image.file)}"><strong>${e(image.label)}</strong><br>${sourceLink(image.source,image.credit,image.language)}${image.license?` · ${image.licenseUrl?out(image.licenseUrl,image.license):e(image.license)}<br>${e(image.changes)}`:""}</li>`).join('')}</ul><p>The indiek sharing graphics are original typography. Barlow Condensed, DM Sans and IBM Plex Mono are used under the SIL Open Font License.</p></section>`));

page('/privacy-and-terms/','Privacy & terms | indiek','How indiek uses browser storage, optional visit statistics, embedded YouTube players, listener polls and reader requests.',prose('HOW THIS SITE WORKS','Privacy & terms.',`<p class="policy-date mono">LAST UPDATED / 10 NOVEMBER 2026</p><p class="prose-lead">indiek is an independent music journal. Questions about these practices can be sent to <a href="mailto:${site.email}">${site.email}</a>.</p>
<section><h2>Your saved tracks.</h2><p>When you save a track, its identifier is kept in this browser’s local storage. The list stays on this device and browser; indiek does not send it to an account or a server. It remains until you remove tracks or clear this site’s browser data.</p><p>To delete an entry, open Saved and choose Remove beside the track. Remove all entries to empty the list, or use your browser’s site-data controls to clear it entirely. If browser storage is unavailable, saving works only for the current page visit.</p><p>Search runs against the journal’s music catalogue in your browser. Search terms are not sent to a search service. The site does not include advertising trackers, account registration or a comment form.</p></section>
<section id="analytics"><h2>Optional analytics cookies.</h2><p>Choosing “Allow cookies” enables analytics cookies and visit statistics together. With your permission, indiek uses our Matomo installation at matomo.lumejs.com to understand visits, return visits and how people find and listen to music here. No Matomo script or tracking request is sent before you allow it. Declining does not affect the rest of the site.</p><p>Matomo receives the page address and title, visit time, referring domain, and basic browser and request information. IP addresses are masked before being stored in analytics records and used for approximate location. Page query strings, URL fragments and referring-page paths are excluded. A link marked from=threads or from=instagram records only that platform name and the landing page. We also record when an embedded song actually starts, a song is added to Saved, or a page is successfully shared or copied. These events contain the song identifier or page path, not your full saved list. We do not collect search terms or account identifiers, and we do not use session recordings. After consent, first-party Matomo cookies distinguish returning browsers for up to 35 days; a session cookie lasts 30 minutes. Different devices and browsers can be counted separately.</p><p>Your analytics choice is stored in this browser for up to 180 days. Use Cookie settings in the footer to change it or withdraw consent. Withdrawal stops further tracking and removes indiek’s analytics cookies; it does not erase already collected records. Earlier permission for cookieless statistics does not enable this version: we ask again, while respecting an earlier refusal. We respect Do Not Track and Global Privacy Control when those browser preferences are enabled. Analytics data is kept on our server for site statistics and is not shared with advertising services. For questions or deletion requests, contact <a href="mailto:${site.email}">${site.email}</a>.</p><button class="underlink" data-analytics-settings hidden>Change cookie settings</button></section>
<section><h2>YouTube players.</h2><p>This site uses YouTube API Services through embedded video players. The player and YouTube’s IFrame API script are not loaded until you choose “Agree &amp; play” or “Agree &amp; play all”. That action accepts this privacy notice and these terms for the player, including the <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">YouTube Terms of Service</a>.</p><p>Loading a player connects your browser to YouTube. YouTube receives basic information such as your IP address and browser or device information to deliver and secure its player. Playing the video can involve additional information collection, cookies or similar technologies, and advertisements. Details are set out in <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google’s Privacy Policy</a>.</p><p>Players use YouTube’s privacy-enhanced domain. This reduces certain personalization uses; it does not make the connection anonymous or prevent all data collection. Either “Agree &amp; play” button connects and requests playback in one action. This choice is remembered while you browse in the same page session, so subsequent buttons say “Play”; reloading or leaving the site resets it. Nothing loads again after closing the player until you choose a track. You can play directly from Saved, from an artist page, or with Previous and Next. With Auto-next on, a saved track continues to the next playable track in the displayed order when it ends; playback stops at the end of the list. Play all restarts the first saved track from the beginning and turns Auto-next on. You can turn Auto-next off at any time. If your browser blocks automatic playback, press play in the video to continue.</p><p>On mobile, playback starts in a bottom dock and the page scrolls above it. In a short landscape view, the video sits beside the page. Saved and search have their own scrolling lists, separate from the video. Saved keeps your place in the list, with Play all, Previous, Next and Auto-next always within reach. Choosing a song closes the list. For a larger view, use the video’s own fullscreen control. On desktop, the listening window shows your saved tracks alongside the video; Minimize and Expand keep the same video and playback position. The player stays connected while you follow internal links, including browser Back and Forward, in the same tab. Loading another song replaces the current video. Choose Disconnect YouTube or the player’s close button to stop playback and remove the connection, or reload or leave the site. This does not erase information already received by YouTube or clear that service’s cookies. You can also follow the direct YouTube link instead of loading an embedded player.</p><p>indiek does not request your Google account details or access private YouTube account data. Video availability can change and may differ by location.</p></section>
<section id="participation"><h2>Listener polls and requests.</h2><p>When you vote in an indiek listener poll, your browser creates a random voting code and keeps it in this site’s local storage, with a note that this browser has voted. The code is sent with your ballot so the same browser cannot vote twice in that poll. We store only a one-way hash of the code, separately for each poll, and delete it 30 days after the poll’s scheduled closing time. Your choices are added to totals for each song or artist; we do not keep a record of what an individual ballot chose. Polls do not use cookies or accounts. Clearing this site’s browser data removes the code. If browser storage is unavailable, the code is kept only until you reload or leave the site.</p><p>A song or artist request contains the kind of request, the song or artist you chose and, if you add one, a note of up to ${requestTextLimit} characters, with the time it was received and its review status. Nothing about a request is stored in your browser. The form has no contact field, so we cannot reply, and notes containing links, email addresses or phone numbers are not accepted. Please leave out personal information. Requests are reviewed by indiek and are never published as submitted; a page written in response may mention that readers asked for it without identifying anyone. Requests are kept until they are reviewed. Declined requests are deleted within 30 days of review, and requests we take up are kept with our editorial records.</p><p>To limit abuse, the web server and the participation service use your IP address in memory to count recent submissions. The participation service first combines it with a random value that is replaced every day, and resets its counts daily (Korea time); the web server keeps its counts only briefly. Neither writes your IP address to the poll and request database or to the participation service’s logs. Requests to these features are logged without IP addresses or browser details (time, method, path, response status, size and processing time) and kept for up to 30 days; error logs are handled as described below. Votes and requests are not sent to Matomo. Poll and request data, including backups kept for up to 14 days, stay on our server and are not shared with advertising services. If these features are unavailable, the rest of the site keeps working.</p></section>
<section><h2>External links and service requests.</h2><p>Following a link to YouTube, Apple Music or a source publication takes you to a separate service governed by its own terms and privacy policy. indiek does not receive your listening history from those services.</p><p>The web server keeps access logs for security, troubleshooting and approximate traffic counts. These record the connection IP address, request time, method, host and path, response status and size, processing time and browser information. Query strings, referring addresses, cookies and authorization headers are excluded from this access log. Access logs do not set cookies and are recorded independently of your optional Matomo choice. They are restricted to server administrators, rotated daily and retained on this server for up to 30 days, including compressed archives. Error logs may also contain request information needed for troubleshooting and are rotated separately. The journal does not combine these logs with your saved tracks or search terms.</p></section>
<section><h2>Messages and corrections.</h2><p>If you email <a href="mailto:${site.email}">${site.email}</a>, your address and message are used to respond and handle your request. Messages may be retained as needed to resolve the request and keep a record of the correction or correspondence. You can ask about or request deletion of that correspondence using the same address; any limits on deletion will be explained in the reply.</p></section>
<section><h2>Using this journal.</h2><p>These are independent listening notes, not official artist statements. Music, videos, artist photographs and release artwork remain the property of their respective rights holders. Links and credits do not grant a licence to copy or redistribute that material.</p><p>indiek does not host downloadable music or provide a licence to download it. Use the official players and services according to their terms. For corrections, credit changes or content removal requests, contact <a href="mailto:${site.email}">${site.email}</a>.</p><p>This notice will be updated if the site’s features or data practices change.</p></section>`));

writeFileSync(path.join(root,'dist/catalogue.js'),`export default ${JSON.stringify({...catalogue,listeningGuides:catalogue.listeningGuides.filter(g=>g.status!=='draft'),stories:storyIndex(stories),storyRecordings,media,polls:pagePolls.map(poll=>({id:poll.id,path:pollPath(poll)}))})};\n`);
copyFileSync(path.join(root,'site/stories.mjs'),path.join(root,'dist/stories.mjs'));
copyFileSync(path.join(root,'site/shared.mjs'),path.join(root,'dist/shared.mjs'));
copyFileSync(path.join(root,'site/app.js'),path.join(root,'dist/app.js'));
copyFileSync(path.join(root,'site/analytics.mjs'),path.join(root,'dist/analytics.mjs'));
copyFileSync(path.join(root,'site/mobile.mjs'),path.join(root,'dist/mobile.mjs'));
copyFileSync(path.join(root,'site/navigation.mjs'),path.join(root,'dist/navigation.mjs'));
copyFileSync(path.join(root,'site/directory.mjs'),path.join(root,'dist/directory.mjs'));
copyFileSync(path.join(root,'site/player.mjs'),path.join(root,'dist/player.mjs'));
copyFileSync(path.join(root,'site/participation.mjs'),path.join(root,'dist/participation.mjs'));
// The persistent player permits navigation into a feature without reloading the head.
const featureCSS=pageStories.some(story=>story.edition?.type==='album') ? '\n'+read('site/album-feature.css') : '';
writeFileSync(path.join(root,'dist/styles.css'),read('site/styles.css')+featureCSS);
writeFileSync(path.join(root,'dist/robots.txt'),`User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`);
// IndexNow ownership: the root file <key>.txt holds exactly the key (scripts/search-console/run.mjs submits with it).
if(site.indexNowKey!==undefined){
  if(!validIndexNowKey(site.indexNowKey))throw new Error('site.indexNowKey must be 8–128 letters, digits or dashes');
  writeFileSync(path.join(root,'dist',`${site.indexNowKey}.txt`),site.indexNowKey);
}
writeFileSync(path.join(root,'dist/sitemap.xml'),sitemapXML(pages.filter(entry=>entry.index)));
writeFileSync(path.join(root,'dist/promotion-catalogue.json'),JSON.stringify({version:1,origin:site.url,items:promotionItems},null,2)+'\n');
const images = spawnSync('python3',[path.join(root,'scripts/social-images.py')],{input:JSON.stringify(socialImages),encoding:'utf8'});
if(images.status!==0)throw new Error(images.stderr || 'Sharing image generation failed');
console.log(images.stdout.trim());
console.log(`Built ${pages.length} static pages for ${site.url}.${preview?' Local preview includes ready home updates without publication dates.':''} No deployment performed.`);
