import {escapeHTML as e, externalLink, imageHTML, videoLabel, youtubeConsentHTML} from '../site/shared.mjs';
import {storyDigest} from './editorial/content.mjs';

const pad = n => String(n).padStart(2,'0');
const calendar = new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const watch = r => 'https://www.youtube.com/watch?v='+r.videoId;

// The headings, images, recordings and jump links all refer to the same single.
// Keep the profile separate so a run of singles never acquires album metadata.
export function singlesSections(s) {
  const singles=[], images=new Set([s.cover?.file]);
  if (!s.cover?.file || !s.cover.alt?.trim() || !s.cover.caption?.trim() ||
      !s.edition?.native?.trim() || !s.listening?.length) throw new Error('Incomplete singles feature');
  let current, profile;
  for (const b of s.blocks) {
    if (b.type==='heading') {
      if (profile) throw new Error('The profile must come last');
      current={heading:b,body:[]};
      if (b.role==='profile') { profile=current; continue; }
      const r=s.listening[singles.length];
      if (b.role!=='single' || !r?.anchor || b.anchor!==r.anchor || r.track!==b.text ||
          r.artist!==s.listening[0].artist || !r.artist || ['band','story-listening','main'].includes(b.anchor) ||
          singles.some(item=>item.heading.anchor===b.anchor) ||
          !/^\d{4}-\d{2}-\d{2}$/.test(b.release) || !Number.isFinite(Date.parse(b.release)) ||
          new Date(b.release).toISOString().slice(0,10)!==b.release ||
          !/^https:\/\/music\.apple\.com\/us\/album\/[\w-]+\/\d+$/.test(b.appleMusic))
        throw new Error('Invalid single, release or playback destination');
      singles.push(current);
    } else if (!current) throw new Error('Expected a single heading');
    else if (b.type==='image') {
      if (images.has(b.file)) throw new Error('Repeated singles artwork');
      images.add(b.file);
      if (b.role==='illustration') {
        if (profile || !current.art || current.illustration || b.anchor!==current.heading.anchor)
          throw new Error('Invalid illustration for this single');
        current.illustration=b;
      } else if (!current.art) current.art=b;
      else if (profile) profile.body.push(b);
      else throw new Error('More than one cover for a single');
    } else if (b.type==='links' && b.role==='scenes') {
      const r=s.listening[singles.length-1];
      if (profile || current.scenes || !b.items.every(item=>item.url.startsWith(watch(r)+'&t=') && /^&t=\d+s$/.test(item.url.slice(watch(r).length))))
        throw new Error('Scene must link to its own recording');
      current.scenes=b;
    } else if (b.type==='paragraph' || (profile && b.type==='links')) current.body.push(b);
    else throw new Error('Unexpected singles feature block');
  }
  if (!profile || singles.length!==s.listening.length || [...singles,profile].some(part=>!part.art || !part.body.some(b=>b.type==='paragraph')))
    throw new Error('Missing single, artwork, notes or profile');
  return {singles,profile};
}

export function singlesNav(s, path='') {
  const link=(anchor,label,number)=>`<a href="${path}#${e(anchor)}"><span aria-hidden="true">${number}</span>${e(label)}</a>`;
  const songs=s.listening.map((r,i)=>link(r.anchor,r.track,pad(i+1))).join('');
  return `<nav class="sf-nav" aria-label="${e(s.listening[0].artist)} singles"${path?'':' id="story-listening"'}>${songs}${path?'':link('band','The band','↓')}</nav>`;
}

function sceneIndex(b) {
  if (b.items.length===1) {
    const item=b.items[0];
    return `<p class="sf-scene-link">${externalLink(item.url,item.label)}</p>`;
  }
  const scenes=b.items.map(({label,url})=>{
    const t=parseInt(new URL(url).searchParams.get('t'),10);
    return `<li><a href="${e(url)}" target="_blank" rel="noopener noreferrer"><span class="mono">${Math.floor(t/60)}:${pad(t%60)} <span aria-hidden="true">↗</span></span>${e(label)}</a></li>`;
  }).join('');
  return `<aside class="sf-scenes"><div><h3>${e(b.heading)}</h3><span class="mono">SELECTED SCENES ON YOUTUBE</span></div><ol>${scenes}</ol></aside>`;
}

export function singlesArticle(s,{media,meta,byline,date,share,sourceRefs,sources,listening,images=[]}) {
  const {singles,profile}=singlesSections(s);
  const artist=listening[0].artist;
  const title=s.title.startsWith(artist+' ')?`<span>${e(artist)}</span> ${e(s.title.slice(artist.length+1))}`:e(s.title);
  const picture=(b,priority=false)=>{
    const wide=b.role==='illustration';
    const image=images.find(i=>i.file===b.file);
    const credit=wide?(image?.status==='original' && image.credit):b.caption;
    if (!credit) throw new Error('Missing singles image credit: '+b.file);
    const sizes=wide?'(max-width: 760px) calc(100vw - 36px), (max-width: 1400px) 86vw, 1180px':
      priority?'(max-width: 760px) 94vw, (max-width: 1400px) 50vw, 700px':'(max-width: 760px) 90vw, (max-width: 1300px) 39vw, 500px';
    const caption=wide?`<span>${e(b.caption)}</span>`:'';
    // The public credits page does not yet list the artwork in a review copy.
    let attribution=`<a href="/about/#image-${e(b.file.replace(/\.[^.]+$/,''))}">${e(credit)}</a>`;
    if (s.unlisted) {
      if (image?.status==='original') attribution=`<a href="/about/#editorial">${e(credit)}</a>`;
      else if (image?.source?.startsWith('https://')) attribution=externalLink(image.source,credit);
      else attribution=e(credit);
    }
    return `<figure class="sf-image${wide?' sf-illustration':''}">${imageHTML(media,b.file,b.alt,{priority,sizes})}<figcaption>${caption}${attribution}</figcaption></figure>`;
  };
  const prose=b=>{
    if (b.type==='image')return picture(b);
    if (b.type==='links')return `<nav class="sf-elsewhere" aria-label="${e(b.heading)}">${b.items.map(item=>externalLink(item.url,item.label)).join('')}</nav>`;
    const refs=b.sources.length?`&nbsp;<span class="story-source-refs">${sourceRefs(b)}</span>`:'';
    const text=e(b.text).replace(/[가-힣]+(?: [가-힣]+)*/g,'<span lang="ko">$&</span>');
    return `<p${b.role==='next'?' class="sf-next"':''}>${text}${refs}</p>`;
  };
  const chapters=singles.map(({heading:h,art,body,scenes,illustration},i)=>{
    const r=listening[i],anchor=e(h.anchor);
    return `<section class="sf-single" id="${anchor}" aria-labelledby="sf-${anchor}">
      <div class="sf-pair">
        <header><div class="sf-kicker mono"><span>${pad(i+1)}</span><time datetime="${h.release}">${calendar.format(new Date(h.release))}</time></div>
        <h2 id="sf-${anchor}">${e(h.text)}</h2></header>
        <div class="sf-sleeve">${picture(art)}
          <div class="sf-actions"><button type="button" class="video-load" data-load-player="${e(r.id)}" data-js-only hidden>Agree &amp; play</button>
          ${externalLink(watch(r),videoLabel(r))}${externalLink(h.appleMusic,'Apple Music')}</div>
          ${youtubeConsentHTML()}
        </div>
        <div class="sf-prose">${body.map(prose).join('')}${scenes?.items.length===1?sceneIndex(scenes):''}</div>
      </div>${illustration?picture(illustration):''}${scenes?.items.length>1?sceneIndex(scenes):''}
    </section>`;
  }).join('');
  const split=profile.body.findIndex(b=>b.type==='image');
  const first=split===-1?profile.body:profile.body.slice(0,split);
  const coda=split===-1?'':`<div class="sf-coda">${picture(profile.body[split])}<div class="sf-prose">${profile.body.slice(split+1).map(prose).join('')}</div></div>`;
  return `<main id="main" class="wrap story-page singles-feature" data-story-id="${s.id}" data-story-revision="${storyDigest(s)}">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">indiek</a><span aria-hidden="true">/</span><a href="/stories/">Stories</a></nav>
    <article><header class="sf-lead">
      <div class="sf-intro">${meta}<h1>${title}</h1><p class="sf-deck">${e(s.description)}</p>
      <p class="mono sf-byline">BY ${byline}${date}</p>${share}</div>${picture(s.cover,true)}
    </header>${singlesNav(s)}${chapters}
    <section class="sf-profile" id="band" aria-labelledby="sf-profile-title">
      <div class="sf-pair"><header><p class="sf-kicker mono">${e(artist)} <span lang="ko">${e(s.edition.native)}</span></p><h2 id="sf-profile-title">${e(profile.heading.text)}</h2></header>
      ${picture(profile.art)}<div class="sf-prose">${first.map(prose).join('')}</div></div>${coda}
    </section>${sources}</article>
    <nav class="story-index-footer"><a class="underlink" href="/stories/">All stories ↗</a><a class="underlink" href="#story-listening">Back to the songs ↑</a></nav>
  </main>`;
}
