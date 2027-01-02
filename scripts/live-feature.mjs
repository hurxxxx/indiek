import {escapeHTML as e, externalLink, imageHTML, youtubeConsentHTML} from '../site/shared.mjs';
import {storyDigest} from './editorial/content.mjs';

const day = new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
const pad = n => String(n).padStart(2,'0');
const clock = seconds => Math.floor(seconds/60)+':'+pad(seconds%60);
const watch = item => 'https://www.youtube.com/watch?v='+item.videoId;
const text = value => typeof value==='string' && value.trim().length>0;

export function artistHeadline(s) {
  const artist=s.listening[0].artist;
  return s.title.startsWith(artist+' ')?`<span>${e(artist)}</span> ${e(s.title.slice(artist.length+1))}`:e(s.title);
}

export function liveRelease(ed) {
  return `<p class="lf-kicker mono">${e(ed.format)} · ${day.format(new Date(ed.release))} · ${e(ed.time)}</p>`;
}

// A track note describes the record. Only the separately credited performance
// has a player ID. Each pair of photographs retains its own dates and credits.
export function liveSections(s) {
  const ed=s.edition, [portrait,...blocks]=s.blocks;
  if(!ed || !text(ed.format) || !text(ed.time) || !Number.isInteger(ed.year) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(ed.release) || !Number.isFinite(Date.parse(ed.release)) ||
      new Date(ed.release).toISOString().slice(0,10)!==ed.release || !s.listening?.length ||
      !s.cover?.file || !text(s.cover.alt) || !text(s.cover.caption) ||
      portrait?.type!=='image' || portrait.role!=='portrait')
    throw new Error('Incomplete live feature');
  const files=[s.cover,...s.blocks.filter(b=>b.type==='image')].map(b=>b.file);
  if(files.length!==new Set(files).size)throw new Error('Duplicate live feature image');
  const songs=[], shows=[], people=[], anchors=new Set(['main','record','lineup','more','lf-ep','lf-people','story-sources-title']);
  const parts={songs,shows,people,portrait};
  let current;
  for(const b of blocks) {
    if(b.type==='heading') {
      current={heading:b,notes:[]};
      if(b.role==='song')songs.push(current);
      else if(b.role==='performance'){
        const r=s.listening[shows.length];
        if(!r?.anchor || r.id!==b.recordingId || r.videoType!=='live' || anchors.has(r.anchor) ||
            r.anchor.startsWith('source-') || r.anchor.startsWith('title-') ||
            (!shows.length && r.anchor!=='story-listening') || !text(b.shot) ||
            !Number.isInteger(r.seconds) || !Number.isInteger(b.at) || b.at<0 || b.at>=r.seconds)
          throw new Error('Mismatched performance, anchor or time');
        anchors.add(r.anchor);
        current.recording=r;
        shows.push(current);
      }else if(['record','credits','production','history'].includes(b.role) && !parts[b.role])parts[b.role]=current;
      else throw new Error('Unknown or repeated live section');
    }else if(b.type==='image' && current?.recording && ['poster','archive'].includes(b.role) && !current[b.role]){
      if(b.role==='poster' && !b.sources.some(id=>s.sources.find(x=>x.id===id)?.url===watch(current.recording)))
        throw new Error('Video poster belongs to a different performance');
      if(b.role==='archive' && (!Number.isInteger(b.year)||b.year>=ed.year))throw new Error('Invalid archive year');
      current[b.role]=b;
    }else if(b.type==='paragraph' && b.role==='credit' && current && current===parts.credits){
      if(!text(b.name)||!text(b.hangul))throw new Error('Missing personnel credit');
      people.push(b);
    }else if(b.type==='paragraph' && current && !b.role)current.notes.push(b);
    else if(b.type==='links' && !parts.links)parts.links=b;
    else throw new Error('Misplaced live feature block');
  }
  if(!parts.record?.heading.native || !parts.links || !people.length || !songs.length ||
      songs.filter(part=>part.heading.titleTrack).length!==1 ||
      shows.length!==s.listening.length || shows.some((show,i)=>!show.poster || Boolean(show.archive)!==Boolean(i)) ||
      songs.some(({heading:b})=>b.performance && !shows.some(t=>t.recording.anchor===b.performance)) ||
      [parts.record,parts.credits,parts.production,parts.history,...shows,...songs].some(part=>!part?.notes.length))
    throw new Error('Incomplete record, credits or live photo sequence');
  return parts;
}

export function liveArticle(s,{media,meta,byline,date,share,sources,images=[]}){
  const {portrait,record,songs,credits,people,production,shows,history,links}=liveSections(s);
  const ed=s.edition;
  const credit=(b,label)=>{
    const info=images.find(x=>x.file===b.file);
    if(!info)throw new Error('Missing live feature credit for '+b.file);
    const dest=s.unlisted?info.source:'/about/#image-'+b.file.replace(/\.[^.]+$/,'');
    return `<a href="${e(dest)}"${s.unlisted?' target="_blank" rel="noopener noreferrer"':''}>${e(label||info.credit)}</a>`;
  };
  const wide='(max-width:760px) 95vw, (max-width:1400px) 56vw, 730px';
  const cover='(max-width:760px) 84vw, (max-width:1400px) 40vw, 500px';
  const img=(b,sizes=wide,priority=false)=>imageHTML(media,b.file,b.alt,{sizes,priority});
  const still=(b,sizes,priority=false)=>{
    const full=media[b.file].variants.at(-1).src;
    return `<a class="lf-photo" href="${e(full)}" target="_blank" rel="noopener noreferrer" aria-label="View full size in a new tab: ${e(b.alt)}">${img(b,sizes,priority)}</a>`;
  };
  // Notes link directly to the reporting. Numbers match the list at the end.
  const refs=b=>b.sources.length?` <span class="lf-refs">${b.sources.map(id=>s.sources.findIndex(entry=>entry.id===id)).sort((a,b)=>a-b).map(i=>{
    const ref=s.sources[i];
    return `<a href="${e(ref.url)}" target="_blank" rel="noopener noreferrer" aria-label="${e(ref.label)}" title="${e(ref.label)}">[${i+1}]</a>`;
  }).join(' ')}</span>`:'';
  const prose=part=>part.notes.map(b=>`<p>${e(b.text)}${refs(b)}</p>`).join('');
  const rows=songs.map(({heading:h,notes},n)=>{
    const show=shows.find(t=>t.recording.anchor===h.performance);
    return `<section class="lf-song">
      <h3><span class="lf-number mono">${pad(n+1)}</span>
        <span>${e(h.text)}${h.subtitle?' <span class="lf-subtitle">'+e(h.subtitle)+'</span>':''}${h.titleTrack?' <small class="mono">TITLE TRACK</small>':''}</span></h3>
      <div class="lf-notes">${prose({notes})}${show?`<a class="underlink" href="#${e(h.performance)}">${e(show.poster.caption)} ↓</a>`:''}</div>
    </section>`;
  }).join('');
  const roster=people.map(b=>`<li><strong>${e(b.name)}</strong><span lang="ko">${e(b.hangul)}</span><p>${e(b.text)}</p></li>`).join('');
  const performances=shows.map(({heading,poster,archive,recording:r,notes},i)=>{
    const url=watch(r);
    if(images.find(image=>image.file===poster.file)?.source!==url)throw new Error('Uncredited or mismatched video poster');
    const film=`<figure class="lf-film">
      <div class="lf-still">${img(poster,i?wide:'(max-width: 800px) 95vw, (max-width: 1400px) 65vw, 840px')}
        <button type="button" class="video-load" data-load-player="${e(r.id)}" data-js-only hidden>Agree &amp; play</button>
        <span class="lf-duration mono">${clock(r.seconds)}</span>
      </div>
      <figcaption><span><b>${ed.year}</b> ${externalLink(url,poster.caption,'lf-watch')}</span>${credit(poster,'Video credit')}</figcaption>
    </figure>`;
    const then=archive?`<figure class="lf-then">${still(archive)}<figcaption><span><b>${archive.year}</b> ${e(archive.caption)}</span>${credit(archive,'Photo credit')}</figcaption></figure>`:'';
    const panoramic=archive && media[archive.file].width>2*media[archive.file].height;
    const headingId='title-'+r.anchor;
    const copy=`<div class="lf-scene-text">
      <header><p class="mono lf-kicker">${e(r.track)} <span aria-hidden="true">/</span> ${ed.year}</p>
      <h2 id="${headingId}">${e(heading.text)}</h2></header>
      <div class="lf-notes">${prose({notes})}<p class="lf-cue">${externalLink(url+'&t='+heading.at+'s',clock(heading.at)+' · '+heading.shot+' · YouTube')}</p></div>
    </div>`;
    return `<section${i?' id="'+e(r.anchor)+'"':''} class="lf-show ${i?'lf-pair':'lf-feature'}" aria-labelledby="${headingId}">
      ${i?`${copy}<div class="lf-frames${panoramic?' lf-panoramic':''}">${then}${film}</div>`:film+copy}
    </section>`;
  });
  return `<main id="main" class="wrap story-page live-feature" data-story-id="${e(s.id)}" data-story-revision="${storyDigest(s)}">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">indiek</a><span aria-hidden="true">/</span><a href="/stories/">Stories</a></nav>
    <article>
      <header class="lf-lead">
        <div class="lf-lead-copy">${meta}<h1>${artistHeadline(s)}</h1><p class="lf-deck">${e(s.description)}</p>
          <p class="mono lf-byline">BY ${byline}${date}</p>${share}
          <nav aria-label="In this story"><a href="#record">Inside the EP ↓</a><a class="story-listening-link" href="#story-listening">Watch live ↓</a></nav>
        </div>
        <figure>${still(portrait,wide,true)}<figcaption>${credit(portrait,portrait.caption)}</figcaption></figure>
      </header>
      <section class="lf-record" id="record" aria-labelledby="lf-ep">
        <figure>${still(s.cover,cover)}<figcaption>${credit(s.cover,s.cover.caption)}<a href="${e(media[s.cover.file].variants.at(-1).src)}" target="_blank" rel="noopener noreferrer">Full sleeve ↗</a></figcaption></figure>
        <div class="lf-liner">
          ${liveRelease(ed)}
          <h2 id="lf-ep">${e(record.heading.text)} <span lang="ko">${e(record.heading.native)}</span></h2>
          <div class="lf-notes">${prose(record)}</div>
          <div class="lf-tracks">${rows}</div>
        </div>
      </section>
      <section class="lf-credits" id="lineup" aria-labelledby="lf-people">
        <h2 id="lf-people">${e(credits.heading.text)}</h2>
        <div class="lf-notes">${prose(credits)}</div>
        <ul>${roster}</ul>
        <h3>${e(production.heading.text)}</h3>
        <div class="lf-notes">${prose(production)}</div>
      </section>
      <section class="lf-live" id="story-listening" aria-label="Concert films">
        <nav class="lf-index" aria-label="Performance locations">
          <strong>On stage <span>${ed.year}</span></strong>
          ${shows.map(({recording:r},i)=>`<a href="#${e(r.anchor)}"><span class="mono">${pad(i+1)}</span> ${e(r.track)} ↓</a>`).join('')}
        </nav>
        ${performances[0]}${youtubeConsentHTML()}
      </section>
      <div class="lf-gallery">${performances.slice(1).join('')}</div>
      <footer class="lf-foot" id="more">
        <div class="lf-links"><strong>${e(links.heading)}</strong>${links.items.map(item=>externalLink(item.url,item.label)).join('')}</div>
        <section class="lf-history">
          <h2>${e(history.heading.text)}</h2>
          <div class="lf-notes">${prose(history)}</div>
        </section>
        ${sources}
      </footer>
    </article>
    <nav class="story-index-footer"><a class="underlink" href="/stories/">All stories ↗</a><a class="underlink" href="#record">Back to the EP ↑</a></nav>
  </main>`;
}
