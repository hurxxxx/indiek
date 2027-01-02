import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import path from 'node:path';
import {storyPath} from '../../site/stories.mjs';

export const digest = value => createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(value)).digest('hex');
export function storyDigest(story) {
  const {review,status,unlisted,...content} = story;
  return digest(content);
}
export function skillRevision(root) {
  return digest(['SKILL.md','references/editing.md','references/benchmarks.json'].map(file => readFileSync(path.join(root,'skills/indiek-editorial',file),'utf8')).join('\n'));
}
export function loadStories(root) {
  const dir=path.join(root,'content/stories');
  return existsSync(dir) ? readdirSync(dir).filter(f=>f.endsWith('.json')).sort().map(f=>JSON.parse(readFileSync(path.join(dir,f),'utf8'))) : [];
}
const id = value => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const date = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(value).toISOString().slice(0,10) === value;
export function storyListeningRecords(story,tracks) {
  if (story.listening === undefined) return [];
  if (!Array.isArray(story.listening) || !story.listening.length) throw new Error('Invalid story listening list');
  const recordings = story.listening.map(item => {
    if (!item || typeof item !== 'object') throw new Error('Invalid story recording');
    if (item.trackId) {
      const track = tracks.find(track => track.id === item.trackId && !track.externalOnly);
      if (!track || !story.artistIds.includes(track.artistId)) throw new Error('Unverified story listening track');
      return track;
    }
    const {id: recordingId, artistId, track, videoId, channel, videoType, label} = item;
    const artist = artistId === undefined ? item.artist
      : story.artistIds.includes(artistId) && tracks.find(record => record.artistId === artistId)?.artist;
    if (!id(recordingId) || typeof artist !== 'string' || !artist.trim() || typeof track !== 'string' || !track.trim()
      || typeof channel !== 'string' || !channel.trim() || typeof videoId !== 'string' || !/^[\w-]{11}$/.test(videoId)
      || !['audio','live','music-video','lyric-video'].includes(videoType) || (label !== undefined && (typeof label !== 'string' || !label.trim()))) throw new Error('Invalid story recording');
    if (item.anchor !== undefined && (!['album','singles','live-feature'].includes(story.edition?.type) || !id(item.anchor))) throw new Error('Invalid story recording anchor');
    return {id:recordingId, artistId, artist, track, videoId, channel, videoType, ...(label ? {videoLabel:label} : {}),
      storyPath:`${storyPath(story)}#${item.anchor ?? 'story-listening'}`};
  });
  if (new Set(recordings.map(record => record.id)).size !== recordings.length) throw new Error('Duplicate story listening track');
  return recordings;
}

export function validateStory(s,{authors,tracks,approved=false}={}) {
  if(!s||!id(s.id)||s.slug!==s.id||!['draft','published'].includes(s.status))throw new Error('Invalid story identity or state');
  if(s.unlisted!==undefined && typeof s.unlisted!=='boolean')throw new Error('Invalid story visibility');
  if(!['Song stories','Listening paths','Scenes & people','Listener Stories'].includes(s.category))throw new Error('Unknown story category');
  if(!date(s.published)||!date(s.updated)||s.updated<s.published)throw new Error('Invalid story dates');
  for(const k of ['title','description','authorId'])if(typeof s[k]!=='string'||!s[k].trim())throw new Error(`Missing story ${k}`);
  if(!authors.some(a=>a.id===s.authorId))throw new Error('Unknown author');
  if(s.contributorNote!==undefined&&(s.category!=='Listener Stories'||typeof s.contributorNote!=='string'||!s.contributorNote.trim()))throw new Error('Invalid contributor note');
  for(const k of ['artistIds','keywords'])if(!Array.isArray(s[k])||s[k].some(v=>typeof v!=='string'))throw new Error(`Invalid ${k}`);
  if(!Array.isArray(s.sources)||!s.sources.length||new Set(s.sources.map(x=>x.id)).size!==s.sources.length)throw new Error('Story needs distinct sources');
  for(const source of s.sources) {
    if(!id(source.id)||!source.label?.trim()||!source.publisher?.trim()||!date(source.checked))throw new Error('Incomplete source attribution');
    const u=new URL(source.url);if(u.protocol!=='https:'||u.username||u.password)throw new Error('Invalid source URL');
  }
  storyListeningRecords(s,tracks);
  if(!Array.isArray(s.blocks)||!s.blocks.length)throw new Error('Empty article');
  let hasSleeve=false;
  for(const b of s.blocks) {
    if(!['paragraph','heading','listen','image','links','quote'].includes(b.type))throw new Error('Unsupported article block');
    if(b.listeningTitle!==undefined) {
      if(hasSleeve || b.type!=='image' || typeof b.listeningTitle!=='string' || !b.listeningTitle.trim() ||
          !s.listening?.length || ['album','singles','live-feature'].includes(s.edition?.type))throw new Error('Invalid placement of story recordings');
      hasSleeve=true;
    }
    if(b.type==='quote' && (typeof b.by!=='string'||!b.by.trim()||typeof b.original!=='string'||!b.original.trim()))
      throw new Error('Missing Korean original or speaker');
    if(b.type==='listen') {
      if(!tracks.some(t=>t.id===b.trackId&&!t.externalOnly))throw new Error('Unverified story track');
    }else if(b.type==='links'){
      // Outbound listening/official links (streaming services, the artist's own channels and books).
      if(typeof b.heading!=='string'||!b.heading.trim()||!Array.isArray(b.items)||!b.items.length)throw new Error('Incomplete story links');
      for(const item of b.items) {
        if(!item||typeof item.label!=='string'||!item.label.trim()||(item.note!==undefined&&(typeof item.note!=='string'||!item.note.trim())))throw new Error('Incomplete story link');
        if(typeof item.url==='string'&&/^\/(?!\/)[^\s]*$/.test(item.url))continue; // an indiek page
        let u;try{u=new URL(item.url);}catch{throw new Error('Invalid story link URL');}
        if(u.protocol!=='https:'||u.username||u.password)throw new Error('Invalid story link URL');
      }
    }else if(b.type==='image'){
      if (!/^[a-z0-9][a-z0-9.-]*\.(jpg|png|webp)$/.test(b.file) || !b.alt?.trim() || !b.caption?.trim()) throw new Error('Incomplete story image');
    }else if(typeof b.text!=='string'||!b.text.trim())throw new Error('Empty text block');
    if(!Array.isArray(b.sources)||b.sources.some(ref=>!s.sources.some(x=>x.id===ref)))throw new Error('Unknown block source');
  }
  if(approved) {
    const r=s.review;
    if(!r||r.contentHash!==storyDigest(s)||!r.skillRevision||!Number.isFinite(Date.parse(r.checkedAt))||r.facts?.approved!==true||r.editorial?.approved!==true||!Array.isArray(r.facts.issues)||!Array.isArray(r.editorial.issues)||r.facts.issues.length||r.editorial.issues.length)throw new Error('Story is unreviewed or changed after review');
    if(!r.editorial.contribution?.trim()||!r.editorial.referenceIds?.length)throw new Error('Editorial judgment missing');
    const urls=new Set(r.facts.checkedURLs);
    if(s.sources.some(source=>!urls.has(source.url)))throw new Error('Review did not check all published sources');
    if(!r.facts.supportedClaims?.length)throw new Error('Review lacks claim-level evidence');
  }
  return s;
}
