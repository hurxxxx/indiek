import {escapeHTML as e,artistPath,trackPath,imageHTML,youtubeConsentHTML,saveButton,externalLink,videoLabel} from '../site/shared.mjs';
import {storyPath,storyMinutes} from '../site/stories.mjs';
import {lyricsPath} from './song-pages.mjs';
import {shareImagePath} from '../site/editorial.mjs';
import {storyDigest,storyListeningRecords} from './editorial/content.mjs';
import {homeMagazine,homeDate} from './home-magazine.mjs';
import {albumArticle} from './album-feature.mjs';
import {singlesArticle,singlesNav} from './singles-feature.mjs';
import {liveArticle,artistHeadline,liveRelease} from './live-feature.mjs';

export function storyViews({stories,authors,media,tracks,pick,images=[]}) {
  function picture(p,{priority=false,className='story-cover',refs='',illustration,href}={}) {
    const sizes=illustration ? '(max-width: 706px) calc(100vw - 36px), (max-width: 980px) 670px, min(920px, 100vw - 116px)' : '(max-width: 760px) 90vw, 560px';
    const creditText=href?p.caption:illustration?.credit || 'Image credit';
    const credit=`<a href="/about/#image-${p.file.replace(/\.[^.]+$/,'')}">${e(creditText)}</a>`;
    const notes=refs?` <span class="story-source-refs">${refs}</span>`:'';
    const caption=href?credit:illustration?`<span>${e(p.caption)}${notes}</span> ${credit}`:`${e(p.caption)} ${credit}${notes}`;
    const image=imageHTML(media,p.file,p.alt,{priority,sizes});
    return `<figure class="${className}">${href?`<a href="${e(href)}">${image}</a>`:image}<figcaption>${caption}</figcaption></figure>`;
  }
  function cover(story, priority=false, linkCover=false) {
    if (!story.cover) return '';
    const artwork = images.find(image => image.file === story.cover.file && image.status === 'original');
    const linked=linkCover || ['singles','live-feature'].includes(story.edition?.type);
    return picture(artwork ? {...story.cover, caption:artwork.credit} : story.cover, {priority,href:linked ? storyPath(story) : undefined});
  }
  const meta=s=>`<span class="mono">${e(s.category.toUpperCase())} / ${storyMinutes(s)} MIN READ</span>`;
  const card=s=>`<article class="story-card">${meta(s)}<h2><a href="${storyPath(s)}">${e(s.title)}</a></h2><p>${e(s.description)}</p>${s.status==='draft'?'':`<time class="mono" datetime="${s.published}">${s.published}</time>`}</article>`;
  function coverFeature(lead,copy,showCover,{paired=false,secondary=false,inMagazine=false,priority=true}={}) {
    const singles=lead.edition?.type==='singles', live=lead.edition?.type==='live-feature';
    const href=storyPath(lead);
    const read=`<a class="underlink" href="${href}">${e(copy.link)} <span aria-hidden="true">↗</span></a>`;
    const actions=live
      ? `<div class="lf-actions">${read}<a class="underlink" href="${href}#story-listening">Watch ${e(lead.edition.year)} shows <span aria-hidden="true">↗</span></a></div>`
      : read+(singles?singlesNav(lead,href):'');
    const headline=`<a href="${href}">${live || (paired && singles) ? artistHeadline(lead) : e(lead.title)}</a>`;
    const heading=live?liveRelease(lead.edition):meta(lead);
    const deck=`<p class="cover-deck">${e(lead.description)}</p>`;
    const image=showCover?cover(lead,priority,inMagazine):'';
    const date=lead.status==='published' ? homeDate(lead.published) : '';
    const marker=`data-home-story="${e(lead.id)}"`;
    if(paired) return `<article class="paired-story${live?' paired-live':''}" ${marker} aria-labelledby="cover-${e(lead.id)}">
      ${image}<div class="paired-copy">${date}${heading}<h3 id="cover-${e(lead.id)}">${headline}</h3>${deck}</div>
      <div class="paired-actions">${actions}</div></article>`;
    const titleId=secondary?`cover-${e(lead.id)}`:'cover-title';
    const label=inMagazine?(date?`<p class="eyebrow">${date}</p>`:''):`<p class="eyebrow">${e(copy.eyebrow)}</p>`;
    return `<section class="magazine-cover wrap${singles?' singles-cover':live?' live-cover':''}${showCover?'':' home-text-only'}" ${marker} aria-labelledby="${titleId}"><div class="cover-copy">${label}${heading}<h2 id="${titleId}">${headline}</h2>${deck}${actions}</div>${image}</section>`;
  }
  function home(lead=stories[0], {copy={eyebrow:'FROM THE MAGAZINE',link:'Read the story',allLink:'All stories'},showCover=true,lineup,withRoom,sectionId='magazine'}={}) {
    if(lineup) {
      const feature=(item,paired)=>coverFeature(item.story,copy,item.showCover,{
        paired,secondary:item.story!==lead,inMagazine:true,priority:item===lineup[0] || paired && item===lineup[1],
      });
      return homeMagazine({lineup,copy,sectionId,withRoom,feature,media,images,authors});
    }
    if(!lead)return '';
    return coverFeature(lead,copy,showCover)+`<div class="wrap magazine-index-link"><a class="underlink" href="/stories/">${e(copy.allLink)} ↗</a></div>`;
  }
  const index=`<main id="main" class="wrap story-index"><nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">indiek</a><span aria-hidden="true">/</span><span>Stories</span></nav><header class="guide-heading"><p class="eyebrow">THE MAGAZINE</p><h1>A little closer<br>to the music.</h1><p class="guide-lead">How songs get written, who plays on them and how they find their way to listeners.</p></header>${stories[0]?`<section class="story-index-feature">${card(stories[0])}${cover(stories[0],true)}</section>`:''}${stories.length>1?`<div class="story-grid">${stories.slice(1).map(card).join('')}</div>`:''}<aside class="story-index-footer"><a class="underlink" href="/notes/first-listens/">Explore the listening guides ↗</a><a class="underlink" href="/about/#contribute">Have a story in mind? ↗</a></aside></main>`;
  function article(s) {
    const author=authors.find(a=>a.id===s.authorId);
    const listener = s.category === 'Listener Stories';
    // Who the contributor is, and which parts of the page are theirs.
    const bio = listener && (author.bio || s.contributorNote) ? `<p class="story-process">${[author.bio,s.contributorNote].filter(Boolean).map(e).join(' ')}</p>` : '';
    const invitation = listener ? '<p>Have a song story of your own? <a class="underlink" href="/about/#contribute">Tell us ↗</a></p>' : '';
    // A contributor's own site opens in a new tab so the shared player keeps playing.
    const byline = `<a href="${e(author.url)}"${/^https:\/\//.test(author.url)?' target="_blank" rel="noopener noreferrer"':''}>${e(author.name)}</a>`;
    const sourceRefs=b=>(b.sources||[]).map(ref=>{const source=s.sources.find(x=>x.id===ref);return `<a class="story-source-ref" href="#source-${ref}" aria-label="Source: ${e(source.label)}">[${s.sources.indexOf(source)+1}]</a>`;}).join(' ');
    const listening=storyListeningRecords(s,tracks);
    if(s.edition?.type==='album')return albumArticle(s,{media,byline,sourceRefs,listening,images});
    const date = s.unlisted ? ' / Review copy' : s.status==='draft' ? '' : ` / <time datetime="${s.published}">${s.published}</time>${s.updated!==s.published?` / UPDATED ${s.updated}`:''}`;
    const share = s.unlisted || s.status==='draft' ? '' : '<div class="share-tools" data-js-only hidden><button class="underlink" data-share-page data-js-only hidden>Share this story ↗</button></div>';
    const sources=`<section class="story-sources" aria-labelledby="story-sources-title"><h2 id="story-sources-title">Sources &amp; further reading</h2><ol>${s.sources.map(source=>`<li id="source-${source.id}"><a href="${e(source.url)}" target="_blank" rel="noopener noreferrer">${e(source.label)}</a><span>${e(source.publisher)}${source.language?` · ${e(source.language)}`:''}</span></li>`).join('')}</ol><p class="story-process"><a href="/about/#editorial">How we research and edit</a> · Corrections welcome at <a href="mailto:hello@indiek.com">hello@indiek.com</a>.</p></section>`;
    if(s.edition?.type==='singles')return singlesArticle(s,{media,meta:meta(s),byline,date,share,sourceRefs,sources,listening,images});
    if(s.edition?.type==='live-feature')return liveArticle(s,{media,meta:meta(s),byline,date,share,sources,images});
    // An in-body sleeve keeps the track list next to the record and out of the opening paragraphs.
    const sleeve = s.blocks.find(b=>b.type==='image' && b.listeningTitle);
    const commonFormat = sleeve && listening.every(r=>videoLabel(r)===videoLabel(listening[0])) ? videoLabel(listening[0]) : '';
    const recordingRow = r => {
      const url = `https://www.youtube.com/watch?v=${r.videoId}`;
      const title = sleeve ? externalLink(url,r.track,'recording-link') : e(r.track);
      return `<li><div><strong>${title}</strong>${commonFormat?'':`<small>${e(videoLabel(r))}</small>`}</div>
      <div class="story-recording-actions"><button class="video-load" data-load-player="${r.id}" data-js-only hidden>Agree &amp; play</button>
      ${!r.storyPath&&r!==pick?saveButton(r,true):''}${sleeve?'':externalLink(url,'YouTube','underlink')}</div></li>`;
    };
    const playlist=!sleeve && listening.length?`<section class="story-listening" id="story-listening" aria-labelledby="story-listening-title">
      <h2 id="story-listening-title">Listen to ${e(listening[0].artist)}</h2>
      <ul>${listening.map(recordingRow).join('')}</ul>${youtubeConsentHTML()}</section>`:'';
    const body=s.blocks.map(b=>{
      if(b.type==='heading')return `<h2>${e(b.text)}</h2>`;
      if(b.type==='quote')return `<blockquote class="story-quote"><p>“${e(b.text)}”</p><p lang="ko">${e(b.original)}</p><cite>${e(b.by)}</cite>${sourceRefs(b)}</blockquote>`;
      if(b===sleeve)return `<section class="story-record story-listening" id="story-listening" aria-labelledby="story-listening-title">
        ${picture(b,{refs:sourceRefs(b)})}
        <div class="story-tracks"><h2 id="story-listening-title">${e(b.listeningTitle)}</h2><span class="mono">${commonFormat?e(commonFormat)+' · ':''}YouTube</span>
        <ol>${listening.map(recordingRow).join('')}</ol></div>${youtubeConsentHTML()}</section>`;
      if(b.type==='image'){
        const illustration=sleeve && images.find(i=>i.file===b.file && i.status==='original');
        return picture(b,{className:illustration?'story-cover story-illustration':'story-cover story-artwork',refs:sourceRefs(b),illustration});
      }
      if(b.type==='links')return `<section class="story-links" aria-label="${e(b.heading)}"><h2>${e(b.heading)}</h2><ul>${b.items.map(item=>`<li><a href="${e(item.url)}"${item.url.startsWith('/')?'>'+e(item.label):' target="_blank" rel="noopener noreferrer">'+e(item.label)+' <span aria-hidden="true">↗</span>'}</a>${item.note?`<span>${e(item.note)}</span>`:''}</li>`).join('')}</ul></section>`;
      if(b.type==='listen'){
        const r=tracks.find(t=>t.id===b.trackId);
        const lyrics = listener && r.lyricNotes ? `<a class="underlink" href="${lyricsPath(r)}">Inside the lyrics ↗</a>` : '';
        return `<aside class="story-listen" aria-label="Listen to ${e(r.track)}"><p class="eyebrow">LISTEN ALONG</p><h2>${e(r.track)}</h2><p>${e(r.artist)} · ${e(r.performance||videoLabel(r))}</p><div class="story-listen-actions"><button class="underlink" data-load-player="${r.id}" data-js-only hidden>Agree &amp; play</button>${r!==pick?saveButton(r,true):''}<a class="underlink" href="${r.id===r.primaryTrackId?artistPath(r):trackPath(r)}">Meet the artist ↗</a>${lyrics}</div>${youtubeConsentHTML()}</aside>`;
      }
      return `<p>${e(b.text)}${b.sources.length?` <span class="story-source-refs">${sourceRefs(b)}</span>`:''}</p>`;
    }).join('\n');
    const related=stories.filter(x=>x.status!=='draft' && x.id!==s.id).sort((a,b)=>Number(b.artistIds.some(id=>s.artistIds.includes(id)))-Number(a.artistIds.some(id=>s.artistIds.includes(id)))).slice(0,2);
    const jump = listening.length ? `<a class="underlink story-listening-link" href="#story-listening">${sleeve?'Listen to '+e(sleeve.listeningTitle):'Hear the recordings'} ↓</a>` : '';
    const heading = `<header class="story-heading">${meta(s)}<h1>${e(s.title)}</h1><p class="story-deck">${e(s.description)}</p><p class="editorial-byline mono">BY ${byline}${date}</p>${bio}${share}${jump}</header>${cover(s,true)}`;
    return `<main id="main" class="wrap story-page${sleeve?' story-with-record':''}" data-story-id="${s.id}" data-story-revision="${storyDigest(s)}"><nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">indiek</a><span aria-hidden="true">/</span><a href="/stories/">Stories</a></nav><article>${sleeve?`<div class="story-lead">${heading}</div>`:heading}<div class="story-body">${playlist}${body}${invitation}${sources}</div></article>${related.length?`<section class="recent-stories"><h2>Keep reading.</h2><div class="story-grid">${related.map(card).join('')}</div></section>`:''}<nav class="story-index-footer"><a class="underlink" href="/stories/">All stories ↗</a><a class="underlink" href="/notes/first-listens/">Find another song ↗</a></nav></main>`;
  }
  return {home,index,article};
}
export const storyPromotion=s=>({id:s.id,kind:'story',title:s.title,path:storyPath(s),description:s.description,artistIds:s.artistIds,image:shareImagePath(storyPath(s)),altText:`${s.title} — indiek. Original typographic article card.`,revision:storyDigest(s),published:s.published});
