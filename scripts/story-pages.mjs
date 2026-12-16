import {escapeHTML as e,artistPath,trackPath,imageHTML,youtubeConsentHTML,saveButton,externalLink,videoLabel} from '../site/shared.mjs';
import {storyPath,storyMinutes} from '../site/stories.mjs';
import {lyricsPath} from './song-pages.mjs';
import {shareImagePath} from '../site/editorial.mjs';
import {storyDigest,storyListeningRecords} from './editorial/content.mjs';
import {albumArticle} from './album-feature.mjs';

export function storyViews({stories,authors,media,tracks,pick,images=[]}) {
  const picture=(p,priority=false,className='story-cover',refs='')=>`<figure class="${className}">${imageHTML(media,p.file,p.alt,{priority,sizes:'(max-width: 760px) 90vw, 560px'})}<figcaption>${e(p.caption)} <a href="/about/#image-${p.file.replace(/\.[^.]+$/,'')}">Image credit</a>${refs? ` <span class="story-source-refs">${refs}</span>`: ''}</figcaption></figure>`;
  function cover(story, priority=false) {
    if (!story.cover) return '';
    const artwork = images.find(image => image.file === story.cover.file && image.status === 'original');
    return picture(artwork ? {...story.cover, caption:artwork.credit} : story.cover, priority);
  }
  const meta=s=>`<span class="mono">${e(s.category.toUpperCase())} / ${storyMinutes(s)} MIN READ</span>`;
  const card=s=>`<article class="story-card">${meta(s)}<h2><a href="${storyPath(s)}">${e(s.title)}</a></h2><p>${e(s.description)}</p><time class="mono" datetime="${s.published}">${s.published}</time></article>`;
  function home(lead=stories[0], {copy={eyebrow:'FROM THE MAGAZINE',link:'Read the story',allLink:'All stories'},showCover=true}={}) {
    if(!lead)return '';
    return `<section class="magazine-cover wrap${showCover?'':' home-text-only'}" aria-labelledby="cover-title"><div class="cover-copy"><p class="eyebrow">${e(copy.eyebrow)}</p>${meta(lead)}<h2 id="cover-title"><a href="${storyPath(lead)}">${e(lead.title)}</a></h2><p class="cover-deck">${e(lead.description)}</p><a class="underlink" href="${storyPath(lead)}">${e(copy.link)} <span aria-hidden="true">↗</span></a></div>${showCover?cover(lead,true):''}</section><div class="wrap magazine-index-link"><a class="underlink" href="/stories/">${e(copy.allLink)} ↗</a></div>`;
  }
  const index=`<main id="main" class="wrap story-index"><nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">indiek</a><span aria-hidden="true">/</span><span>Stories</span></nav><header class="guide-heading"><p class="eyebrow">THE MAGAZINE</p><h1>A little closer<br>to the music.</h1><p class="guide-lead">The choices behind a song, the people around it, and places it might take you next.</p></header>${stories[0]?`<section class="story-index-feature">${card(stories[0])}${cover(stories[0],true)}</section>`:''}${stories.length>1?`<div class="story-grid">${stories.slice(1).map(card).join('')}</div>`:''}<aside class="story-index-footer"><a class="underlink" href="/notes/first-listens/">Explore the listening guides ↗</a><a class="underlink" href="/about/#contribute">Have a story in mind? ↗</a></aside></main>`;
  function article(s) {
    const author=authors.find(a=>a.id===s.authorId);
    const listener = s.category === 'Listener Stories';
    // Who the contributor is, and which parts of the page are theirs.
    const bio = listener && (author.bio || s.contributorNote) ? `<p class="story-process">${[author.bio,s.contributorNote].filter(Boolean).map(e).join(' ')}</p>` : '';
    const invitation = listener ? '<p>Is there a song you have a story about? <a class="underlink" href="/about/#contribute">Tell us ↗</a></p>' : '';
    // A contributor's own site opens in a new tab so the shared player keeps playing.
    const byline = `<a href="${e(author.url)}"${/^https:\/\//.test(author.url)?' target="_blank" rel="noopener noreferrer"':''}>${e(author.name)}</a>`;
    const sourceRefs=b=>(b.sources||[]).map(ref=>{const source=s.sources.find(x=>x.id===ref);return `<a class="story-source-ref" href="#source-${ref}" aria-label="Source: ${e(source.label)}">[${s.sources.indexOf(source)+1}]</a>`;}).join(' ');
    const listening=storyListeningRecords(s,tracks);
    if(s.edition?.type==='album')return albumArticle(s,{media,byline,sourceRefs,listening,images});
    const recordingRow = r => `<li><div><strong>${e(r.track)}</strong><small>${videoLabel(r)}</small></div>
      <div class="story-recording-actions"><button class="video-load" data-load-player="${r.id}" data-js-only hidden>Agree &amp; play</button>
      ${!r.storyPath&&r!==pick?saveButton(r,true):''}${externalLink(`https://www.youtube.com/watch?v=${r.videoId}`,'YouTube','underlink')}</div></li>`;
    const playlist=listening.length?`<section class="story-listening" id="story-listening" aria-labelledby="story-listening-title">
      <h2 id="story-listening-title">Listen to ${e(listening[0].artist)}</h2>
      <ul>${listening.map(recordingRow).join('')}</ul>${youtubeConsentHTML()}</section>`:'';
    const body=s.blocks.map(b=>{
      if(b.type==='heading')return `<h2>${e(b.text)}</h2>`;
      if(b.type==='image')return picture(b,false,'story-cover story-artwork',sourceRefs(b));
      if(b.type==='links')return `<section class="story-links" aria-label="${e(b.heading)}"><h2>${e(b.heading)}</h2><ul>${b.items.map(item=>`<li><a href="${e(item.url)}"${item.url.startsWith('/')?'>'+e(item.label):' target="_blank" rel="noopener noreferrer">'+e(item.label)+' <span aria-hidden="true">↗</span>'}</a>${item.note?`<span>${e(item.note)}</span>`:''}</li>`).join('')}</ul></section>`;
      if(b.type==='listen'){
        const r=tracks.find(t=>t.id===b.trackId);
        const lyrics = listener && r.lyricNotes ? `<a class="underlink" href="${lyricsPath(r)}">Inside the lyrics ↗</a>` : '';
        return `<aside class="story-listen" aria-label="Listen to ${e(r.track)}"><p class="eyebrow">LISTEN ALONG</p><h2>${e(r.track)}</h2><p>${e(r.artist)} · ${e(r.performance||r.videoType)}</p><div class="story-listen-actions"><button class="underlink" data-load-player="${r.id}" data-js-only hidden>Agree &amp; play</button>${r!==pick?saveButton(r,true):''}<a class="underlink" href="${r.id===r.primaryTrackId?artistPath(r):trackPath(r)}">Meet the artist ↗</a>${lyrics}</div>${youtubeConsentHTML()}</aside>`;
      }
      return `<p>${e(b.text)}${b.sources.length?` <span class="story-source-refs">${sourceRefs(b)}</span>`:''}</p>`;
    }).join('\n');
    const related=stories.filter(x=>x.id!==s.id).sort((a,b)=>Number(b.artistIds.some(id=>s.artistIds.includes(id)))-Number(a.artistIds.some(id=>s.artistIds.includes(id)))).slice(0,2);
    return `<main id="main" class="wrap story-page" data-story-id="${s.id}" data-story-revision="${storyDigest(s)}"><nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">indiek</a><span aria-hidden="true">/</span><a href="/stories/">Stories</a></nav><article><header class="story-heading">${meta(s)}<h1>${e(s.title)}</h1><p class="story-deck">${e(s.description)}</p><p class="editorial-byline mono">BY ${byline} / <time datetime="${s.published}">${s.published}</time>${s.updated!==s.published?` / UPDATED ${s.updated}`:''}</p>${bio}<div class="share-tools" data-js-only hidden><button class="underlink" data-share-page data-js-only hidden>Share this story ↗</button></div>${listening.length?'<a class="underlink story-listening-link" href="#story-listening">Hear the recordings ↓</a>':''}</header>${cover(s,true)}<div class="story-body">${playlist}${body}${invitation}<section class="story-sources" aria-labelledby="story-sources-title"><h2 id="story-sources-title">Sources &amp; further reading</h2><ol>${s.sources.map(source=>`<li id="source-${source.id}"><a href="${e(source.url)}" target="_blank" rel="noopener noreferrer">${e(source.label)}</a><span>${e(source.publisher)}${source.language?` · ${e(source.language)}`:''}</span></li>`).join('')}</ol><p class="story-process"><a href="/about/#editorial">How we research and edit</a>. For a correction, email <a href="mailto:hello@indiek.com">hello@indiek.com</a>.</p></section></div></article>${related.length?`<section class="recent-stories"><h2>Keep reading.</h2><div class="story-grid">${related.map(card).join('')}</div></section>`:''}<nav class="story-index-footer"><a class="underlink" href="/stories/">All stories ↗</a><a class="underlink" href="/notes/first-listens/">Find another song ↗</a></nav></main>`;
  }
  return {home,index,article};
}
export const storyPromotion=s=>({id:s.id,kind:'story',title:s.title,path:storyPath(s),description:s.description,artistIds:s.artistIds,image:shareImagePath(storyPath(s)),altText:`${s.title} — indiek. Original typographic article card.`,revision:storyDigest(s),published:s.published});
