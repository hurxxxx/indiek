import {artistPath, escapeHTML as e, externalLink, formatPosition, imageHTML, songPath, videoLabel, youtubeConsentHTML} from '../site/shared.mjs';
import {storyDigest} from './editorial/content.mjs';
import {storyMinutes} from '../site/stories.mjs';

const watchURL = recording => 'https://www.youtube.com/watch?v='+recording.videoId;
const playlistURL = url => /^https:\/\/www\.youtube\.com\/playlist\?list=[\w-]+$/.test(url);
const release = (story,block) => story.sources.find(src=>src.id===block.releaseSource);
const playButton = r => r?`<button type="button" class="video-load" data-load-player="${e(r.id)}" data-js-only hidden>Agree &amp; play</button>`:'';

// A profile can point to a CD recording once more without creating a second player ID.
function profileRecordings(story,profile,cdIds,recordings) {
  const used = new Set();
  const anchors = new Set();
  for (const b of profile.filter(block=>block.type==='links')) {
    const anchor=b.lyrics?b.lyrics.track+'-lyrics':b.anchor;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(anchor||'') || anchors.has(anchor))
      throw new Error('Invalid album profile anchor');
    anchors.add(anchor);
    if (['ep','versions'].includes(b.role) && (!playlistURL(b.playlist) ||
        !release(story,b)?.url.startsWith('https://music.apple.com/us/album/')))
      throw new Error('Missing album playlist or release');
    if (b.role==='versions' && b.items.length%2) throw new Error('Incomplete album version pair');
    for (const [i,item] of b.items.entries()) {
      if (item.playlist && !playlistURL(item.playlist)) throw new Error('Invalid album playlist');
      if (b.role==='further' && !item.recordingId) continue;
      const r=recordings.get(item.recordingId);
      const direct=item.url.startsWith('https://www.youtube.com/');
      if (!r || used.has(item.recordingId) || (cdIds.has(item.recordingId)?r.track!==item.label:r.anchor!==anchor) ||
          (direct?item.url!==watchURL(r):!item.url.startsWith('https://music.apple.com/us/')) ||
          (b.role==='ep' && (r.track!==item.label || r.artist!==profile[0].text || r.videoType!=='audio')) ||
          (b.role==='versions' && (!direct || item.label!==r.track || !item.note ||
            (i%2 && item.label!==b.items[i-1].label+' ('+item.note+')'))))
        throw new Error('Album profile recording mismatch in '+b.heading);
      used.add(item.recordingId);
    }
  }
  return used;
}

function validateLyrics(story, block, song) {
  const {lyrics,items,sources}=block;
  const line=text=>typeof text==='string' && text.trim() && !/[\r\n]/.test(text);
  const validRow=row=>row && typeof row==='object' && Object.keys(row).length &&
    Object.entries(row).every(([lang,value])=>['ko','en'].includes(lang) && line(value));
  if (!song || block.type!=='links' || block.role!=='visualizer' || !Array.isArray(items) || items.length!==1 ||
      !Array.isArray(sources) || !story.sources.some(src=>sources.includes(src.id) && src.url===items[0]?.url) ||
      !line(lyrics.label) || !line(lyrics.credit) || !Array.isArray(lyrics.stanzas) ||
      !lyrics.stanzas.length || !lyrics.stanzas.every(stanza=>Array.isArray(stanza) && stanza.length && stanza.every(validRow)) ||
      !lyrics.stanzas.some(stanza=>stanza.some(row=>row.ko && row.en)))
    throw new Error('Invalid album lyrics, recording or source');
}

// Each pair stays together when the view narrows. A line sung in English appears only once.
export function lyricStanzas({stanzas}) {
  return stanzas.map(stanza=>`<div class="af-stanza">${stanza.map(({ko,en})=>
    `<div class="af-line">${ko?`<span lang="ko">${e(ko)}</span>`:''}${en?`<span lang="en">${e(en)}</span>`:''}</div>`
  ).join('')}</div>`).join('');
}

// A compilation keeps CD credits and order separate from the digital recordings.
// Derive the jump index and the notes from the same headings, including external-only songs.
export function albumSections(story, listening=[]) {
  const intro = [], movements = [], profile = [], songs = [];
  const cd = story.edition;
  if (cd?.type !== 'album' || !Number.isInteger(cd.count) || cd.count < 1 ||
      ![cd.number,cd.label,cd.format,cd.market].every(x=>x?.trim()) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(cd.release) || !Number.isFinite(Date.parse(cd.release)))
    throw new Error('Incomplete album edition');
  let section = intro;
  for (const block of story.blocks) {
    if (block.lyrics!==undefined) {
      const song=songs.find(x=>x.heading.anchor===block.lyrics?.track);
      if (section!==profile || !song || song.lyrics) throw new Error('Unexpected album lyrics');
      validateLyrics(story, block, song);
      song.lyrics=block.lyrics;
    }
    if (block.role === 'movement') {
      if (profile.length || !intro.length || block.type !== 'heading') throw new Error('Unexpected album section');
      const movement = {heading:block, songs:[], art:null};
      movements.push(movement);
      section = null;
    } else if (block.role === 'track') {
      const song = {heading:block, notes:[]};
      if (profile.length || !movements.length || block.type !== 'heading' || block.number !== songs.length + 1 ||
          !block.anchor || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(block.anchor)
          || !block.artist?.trim() || !/^\d{4}$/.test(block.year) || songs.some(s=>s.heading.anchor===block.anchor))
        throw new Error('Invalid album track or CD sequence');
      movements.at(-1).songs.push(song);
      songs.push(song);
      section = song.notes;
    } else if (block.role === 'profile') {
      if (profile.length || block.type !== 'heading' || songs.length !== cd.count ||
          !block.native?.trim() || !block.subtitle?.trim()) throw new Error('Invalid album profile or CD sequence');
      section = profile;
      section.push(block);
    } else if (block.type === 'image' && !section) {
      if (movements.at(-1).art) throw new Error('Repeated album illustration');
      movements.at(-1).art = block;
    } else if (block.role === 'recording') {
      if (block.type !== 'links' || !songs.length || section !== songs.at(-1).notes || songs.at(-1).links)
        throw new Error('Unexpected album recording');
      songs.at(-1).links = block;
    } else {
      if (!section || (section !== intro && section !== profile && block.type !== 'paragraph'))
        throw new Error('Unexpected album content');
      section.push(block);
    }
  }
  // Keep the feature's recording references stable when a master joins the catalogue.
  // Both the CD and the profile must then play the catalogue track, with one playback ID.
  const recordings = new Map((story.listening||[]).map(ref=>{
    if (!ref.trackId) return [ref.id,ref];
    const track=listening.find(r=>r.id===ref.trackId);
    if (!track || !story.artistIds.includes(track.artistId)) throw new Error('Invalid album catalogue recording');
    return [ref.id||ref.trackId,track];
  }));
  const artist=profile[0];
  if (artist?.artistId && ![...recordings.values()].some(r=>r.artistId===artist.artistId &&
      r.artist===artist.text && r.korean===artist.native)) throw new Error('Album profile artist mismatch');
  const ids = new Set();
  const urls = new Set();
  for (const song of songs) {
    const id = song.links?.recordingId;
    const record = recordings.get(id);
    const [youtube,apple] = song.links?.items || [];
    if (!song.notes.length || song.links?.items?.length !== 2 ||
        !/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(youtube?.url) ||
        !apple?.url.startsWith('https://music.apple.com/us/song/') ||
        urls.has(youtube.url) || urls.has(apple.url) ||
        (id && (ids.has(id) || !record || record.artist !== song.heading.artist || record.track !== song.heading.text ||
          youtube.url !== 'https://www.youtube.com/watch?v='+record.videoId)))
      throw new Error('Album note or listening links do not match track '+song.heading.number);
    if (id) ids.add(id);
    urls.add(youtube.url);
    urls.add(apple.url);
  }
  const profileIds=profileRecordings(story,profile,ids,recordings);
  if (new Set([...ids,...profileIds]).size !== (story.listening?.length || 0) ||
      new Set([...recordings.values()].map(r=>r.videoId)).size !== (story.listening?.length || 0) || songs.length !== cd.count ||
      !story.cover || !profile.some(b=>b.type==='paragraph') || movements.some(m=>!m.songs.length ||
      m.heading.range !== formatPosition(m.songs[0].heading.number)+'–'+formatPosition(m.songs.at(-1).heading.number)))
    throw new Error('Incomplete album feature or incorrect track range');
  return {intro,movements,songs,profile,recordings};
}

export function albumArticle(s,{media,byline,sourceRefs,listening,images=[]}) {
  const {intro,movements,songs,profile,recordings}=albumSections(s,listening);
  const cd=s.edition;
  const date=new Date(cd.release+'T00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
  const [series,name]=s.title.split(': ');
  const credit=picture=>{
    // Review artwork has no entry on the public About page.
    if (s.unlisted) {
      const image=images.find(i=>i.file===picture.file);
      const source=s.sources.find(i=>i.url===image?.source);
      if (source) return '#source-'+source.id;
      if (image?.status==='original') return '/about/#editorial';
    }
    return `/about/#image-${picture.file.replace(/\.[^.]+$/,'')}`;
  };
  const art=picture=>`<figure class="af-art">${imageHTML(media,picture.file,picture.alt,{sizes:'(max-width: 1300px) 100vw, 1260px'})}
    <figcaption>${e(picture.caption)} <a href="${credit(picture)}">Illustration by indiek</a></figcaption></figure>`;
  const paragraph=b=>`<p>${e(b.text)}${b.sources.length?` <span class="af-refs">${sourceRefs(b)}</span>`:''}</p>`;
  const rail=b=>`<section class="af-links af-${e(b.role)}" aria-label="${e(b.heading)}"><h3>${e(b.heading)}${b.sources.length?` <span class="af-refs">${sourceRefs(b)}</span>`:''}</h3><ol>
    ${b.items.map(i=>`<li>${externalLink(i.url,i.label)}${i.note?`<small>${e(i.note)}</small>`:''}</li>`).join('')}</ol></section>`;
  const recording=item=>listening.find(r=>r.id===recordings.get(item.recordingId)?.id);
  const consent=`<div class="af-play-note" data-youtube-consent>Playing a track connects you to YouTube. <a href="/privacy-and-terms/">Privacy &amp; terms</a></div>`;
  function actions(item) {
    const r=recording(item);
    if (!r) return item.playlist?externalLink(item.playlist,'Full album on YouTube'):'';
    return `<div class="af-actions">${playButton(r)}<a href="${e(watchURL(r))}" aria-label="${e(r.track)} by ${e(r.artist)} on YouTube" target="_blank" rel="noopener noreferrer">YouTube <span aria-hidden="true">↗</span></a></div>`;
  }
  function profileList(b) {
    const pairs=b.role==='versions';
    const rows=b.items.map((item,i)=>{
      if (pairs) {
        if (i%2) return '';
        return `<li><h4>${e(item.label)}</h4>${[item,b.items[i+1]].map(cut=>
          `<div class="af-version"><span>${e(cut.note)}</span>${actions(cut)}</div>`).join('')}</li>`;
      }
      const apple=item.url.startsWith('https://music.apple.com/');
      const title=apple || item.recordingId?e(item.label):externalLink(item.url,item.label);
      const info=apple && b.role==='further'?` · ${externalLink(item.url,'Apple Music')}`:'';
      return `<li><div class="af-track-name">${title}${item.note?`<small>${e(item.note)}${info}</small>`:''}</div>${actions(item)}</li>`;
    }).join('');
    const footer=b.playlist?`<div class="af-album-links">${externalLink(b.playlist,pairs?'Full album on YouTube':'Full EP on YouTube')}${externalLink(release(s,b).url,'Apple Music')}</div>`:'';
    return `<section class="af-links af-playlist af-${e(b.role)}" id="${e(b.anchor)}" aria-label="${e(b.heading)}">
      <h3>${e(b.heading)}${b.sources.length?` <span class="af-refs">${sourceRefs(b)}</span>`:''}</h3>
      <ol>${rows}</ol>${footer}${consent}</section>`;
  }
  function lyricSheet(b) {
    const {track,label,credit}=b.lyrics;
    const [source]=b.items;
    return `<section class="af-visualizer af-lyrics" id="${track}-lyrics" aria-labelledby="${track}-lyrics-title">
      <div class="af-lyrics-top"><span>${e(label)}</span><h3 id="${track}-lyrics-title">${e(b.heading)}</h3>
        <div>${e(credit)} <span class="af-refs">${sourceRefs(b)}</span></div>
        <div class="af-actions">${playButton(recording(source))}${externalLink(source.url,source.label)}</div>${consent}
      </div>
      ${lyricStanzas(b.lyrics)}
      <div class="af-lyrics-back"><a href="#${track}">Back to the track ↑</a></div>
    </section>`;
  }
  const prose=b=>b.lyrics?lyricSheet(b):b.type==='paragraph'?paragraph(b):b.type==='links'?profileList(b):b.type==='image'?art(b):`<h3>${e(b.text)}</h3>`;
  const index=songs.map(({heading:h})=>`<li><a href="#${h.anchor}"><span>${formatPosition(h.number)}</span><b>${e(h.artist)}</b><em>${e(h.text)}</em></a></li>`).join('');
  function song({heading:h,notes,links,lyrics}) {
    const r=recording(links);
    const controls=playButton(r);
    return `<section class="af-cut" id="${h.anchor}" aria-labelledby="title-${h.anchor}">
      <div class="af-no">${formatPosition(h.number)}</div><div class="af-song">
      <h4 id="title-${h.anchor}"><span>${e(h.artist)}</span>${e(h.text)}</h4>
      <small>${h.year}${r?' · '+e(videoLabel(r)):''}</small>
      ${lyrics?`<a class="af-lyrics-jump" href="#${h.anchor}-lyrics">Lyrics &amp; translation ↓</a>`:''}</div>
      <div class="af-copy">${notes.map(paragraph).join('')}
        <div class="af-listen">${controls}${links.items.map(i=>externalLink(i.url,i.label)).join('')}${r?.slug?`<a href="${songPath(r)}">Song notes ↗</a>`:''}</div>
      </div></section>`;
  }
  const movement=(m,i)=>`<section class="af-set af-set-${i+1}">
    <header><span>Tracks ${e(m.heading.range)}</span><h3>${e(m.heading.text)}</h3><a href="#story-listening">Index ↑</a></header>
    ${m.art?art(m.art):''}<div>${m.songs.map(song).join('')}</div></section>`;
  return `<main id="main" class="wrap album-feature" data-story-id="${e(s.id)}" data-story-revision="${storyDigest(s)}">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">indiek</a><span aria-hidden="true">/</span><a href="/stories/">Stories</a></nav>
    <article><header class="af-cover">
      <div class="af-strip"><b>Album special</b><span>${e(cd.label)}</span><span>${e(cd.number)} · ${e(cd.format)}</span></div>
      <div class="af-lead"><div class="af-title">
        <h1>${e(series)}${name?`: <strong>${e(name)}</strong>`:''}</h1>
        <p>${e(s.description)}</p>
        <div class="af-byline">By ${byline} · ${storyMinutes(s)} min read · ${s.status==='draft'||s.unlisted?'Review copy':`<time datetime="${s.published}">${s.published}</time>`}</div>
        <nav aria-label="In this feature"><a href="#album">The record ↓</a><a href="#story-listening">${cd.count} tracks ↓</a><a href="#artist-profile">${e(profile[0].text)} ↓</a></nav></div>
      <figure><div class="af-sleeve">${imageHTML(media,s.cover.file,s.cover.alt,{priority:true,sizes:'(max-width: 800px) 79vw, 510px'})}</div>
        <figcaption><a href="${credit(s.cover)}">${e(s.cover.caption)}</a></figcaption></figure></div></header>
      <section id="album" class="af-intro"><aside><h2>The record</h2><dl>
        <dt>Label</dt><dd>${e(cd.label)}</dd><dt>Released</dt><dd>${e(date)} · ${e(cd.market)}</dd><dt>Edition</dt><dd>${e(cd.number)} · ${e(cd.format)}</dd></dl>
        ${intro.filter(b=>b.type==='links').map(rail).join('')}</aside>
        <div class="af-prose">${intro.filter(b=>b.type!=='links').map(prose).join('')}</div></section>
      <section id="story-listening" class="af-index"><h2>The track list</h2>
        <nav aria-label="Jump to a track"><ol>${index}</ol></nav><p>Years refer to the linked releases. CD order follows ${e(cd.label)}.</p>
        ${listening.length?youtubeConsentHTML():''}</section>
      ${movements.map(movement).join('')}
      <section id="artist-profile" class="af-profile"><header><span>Artist profile${profile[0].artistId?` · <a href="${artistPath(profile[0])}">${e(profile[0].text)} on indiek ↗</a>`:''}</span><h2>${e(profile[0].text)} <small lang="ko">${e(profile[0].native)}</small></h2>
        <p>${e(profile[0].subtitle)}</p></header>
        ${profile.filter(b=>b.type==='image').map(art).join('')}
        <div class="af-prose">${profile.slice(1).filter(b=>b.type!=='image').map(prose).join('')}</div></section>
      <section class="af-sources" id="album-sources"><h2>Sources &amp; further reading</h2><ol>
        ${s.sources.map((src,i)=>`<li id="source-${src.id}"><span>${formatPosition(i+1)}</span><div>${externalLink(src.url,src.label)}<small>${e(src.publisher)} · ${e(src.language)}</small></div></li>`).join('')}
      </ol><footer><a href="/about/#editorial">How we research and edit</a><a href="mailto:hello@indiek.com">Send a correction</a><a href="#story-listening">Back to the track list ↑</a></footer></section>
    </article><nav class="story-index-footer"><a class="underlink" href="/stories/">All stories ↗</a><a class="underlink" href="/notes/first-listens/">Find another song ↗</a></nav></main>`;
}
