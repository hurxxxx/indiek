import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import {albumSections as resolveAlbum,lyricStanzas} from './album-feature.mjs';
import {createCatalogue} from './catalogue.mjs';
import {storyListeningRecords,validateStory} from './editorial/content.mjs';
import {storyViews} from './story-pages.mjs';

const json=file=>JSON.parse(readFileSync(new URL('../content/'+file,import.meta.url)));
const feature=()=>json('stories/asian-voices-anemoia.json');
const authors=json('authors.json');
const {records,editorPick}=createCatalogue(json('catalogue.json'));
const tracks=[...records,editorPick];
const albumSections=story=>resolveAlbum(story,tracks);

test('the CD sequence and the following artist profile share one set of listening notes',()=>{
  const story=feature();
  validateStory(story,{authors,tracks,approved:true});
  const {intro,movements,songs,profile}=albumSections(story);
  assert.ok(intro.some(b=>b.role==='edition'));
  assert.equal(songs.length,14);
  assert.equal(movements.length,7);
  assert.equal(songs[4].heading.text,'Love, Fig');
  assert.equal(songs.at(-1).heading.text,'Lalu');
  assert.equal(profile[0].text,'Yel');
  const pictures=[story.cover,...story.blocks.filter(b=>b.type==='image')];
  assert.equal(new Set(pictures.map(b=>b.file)).size,9);
  const media=Object.fromEntries(pictures.map(b=>[b.file,{width:640,height:320,variants:[{width:640,src:'/assets/'+b.file}]}]));
  const html=storyViews({stories:[],authors,tracks,media}).article(story);
  assert.ok(html.indexOf('id="album"')<html.indexOf('id="story-listening"'));
  assert.ok(html.indexOf('id="lalu"')<html.indexOf('id="artist-profile"'));
  assert.equal(html.match(/href="#love-fig-lyrics"/g)?.length,1);
  assert.equal(html.match(/id="love-fig-lyrics"/g)?.length,1);
  assert.ok(html.indexOf('id="artist-profile"')<html.indexOf('id="love-fig-lyrics"'));
  assert.ok(html.includes(lyricStanzas(songs[4].lyrics)));
  assert.doesNotMatch(html,/<iframe|data-save=/);
  const [cd,artist]=html.split('id="artist-profile"');
  assert.equal((cd.match(/data-load-player=/g)||[]).length,10);
  assert.equal((cd.match(/data-youtube-consent/g)||[]).length,1);
  assert.equal((artist.match(/data-load-player=/g)||[]).length,17);
  assert.equal((artist.match(/data-youtube-consent/g)||[]).length,4);
  const controls=[...html.matchAll(/data-load-player="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(new Set(controls),new Set(story.listening.map(r=>r.trackId||r.id)));
  assert.equal(controls.length,story.listening.length+1);
  assert.equal(controls.filter(id=>id==='yel-love-fig').length,2);
  assert.ok(artist.includes('href="/artists/yel/"'));
  assert.ok(cd.includes('href="/artists/yel/love-fig/"'));
  for (const {heading,links} of songs) {
    assert.ok(html.includes('href="#'+heading.anchor+'"'));
    const cut=html.split('id="'+heading.anchor+'"')[1].split('</section>')[0];
    for (const link of links.items) assert.ok(cut.includes('href="'+link.url+'"'));
    assert.equal(cut.includes('data-load-player='),Boolean(links.recordingId));
  }
  for(const src of story.sources) assert.ok(html.includes('id="source-'+src.id+'"'));
});

test('Yel’s EP uses the album masters and the comparison keeps each alternate next to its original',()=>{
  const s=feature();
  const {profile,recordings:byId}=albumSections(s);
  const playable=storyListeningRecords(s,tracks);
  const group=role=>profile.find(b=>b.role===role);
  const videos=role=>group(role).items.filter(i=>i.recordingId).map(i=>byId.get(i.recordingId).videoId);
  assert.deepEqual(videos('ep'),['Maq-LMnCKH0','ONeFvRY0Nx4','NU6rN0wHHF8','CJGjjqlWroU','F5hQEzUiNyc']);
  assert.deepEqual(videos('versions'),['X6Mpdn2d6Ow','u35m-G8Gcc8','nYuUf5eDnSk','SXbWPgfMCeQ','wLqJsENG2Zo','Q6alCLdVcuA']);
  assert.deepEqual(videos('further'),['tdzUmuXRivs','vJdpX4p3LZU','JNjioes5sqU','6I2mdzilz0Y','s3CaObcv3fk']);
  assert.deepEqual(videos('visualizer'),['ygCZ5l3BvK8']);
  const media=Object.fromEntries([s.cover,...s.blocks.filter(b=>b.type==='image')].map(b=>[b.file,{width:640,height:320,variants:[{width:640,src:'/assets/'+b.file}]}]));
  const html=storyViews({stories:[],authors,tracks,media}).article(s);
  for (const b of profile.filter(b=>b.type==='links')) {
    const anchor=b.anchor||'love-fig-lyrics';
    const section=html.split('id="'+anchor+'"')[1].split('</section>')[0];
    if (b.playlist) {
      assert.ok(section.includes('href="'+b.playlist+'"'));
      assert.ok(section.includes('href="'+s.sources.find(src=>src.id===b.releaseSource).url+'"'));
    }
    for (const item of b.items) {
      if (b.role==='ep') assert.match(item.url,/^https:\/\/music\.apple\.com\/us\/song\//);
      else assert.ok(section.includes('href="'+item.url+'"'));
      if (item.playlist) assert.ok(section.includes('href="'+item.playlist+'"'));
      if (!item.recordingId) continue;
      const r=byId.get(item.recordingId);
      assert.ok(section.includes('data-load-player="'+r.id+'" data-js-only hidden'));
      assert.ok(section.includes('href="https://www.youtube.com/watch?v='+r.videoId+'"'));
      const played=playable.find(record=>record.id===r.id);
      if (item.recordingId==='anemoia-love-fig') {
        assert.equal(played.id,'yel-love-fig');
        assert.equal(played.storyPath,undefined);
      } else assert.equal(played.storyPath,'/stories/'+s.slug+'/#'+anchor);
    }
  }
});

test('a linked album master and profile must match the catalogue artist and recording',()=>{
  const s=feature();
  assert.throws(()=>resolveAlbum(s,[]),/album catalogue recording/i);
  for (const change of [
    story=>story.artistIds=[],
    story=>story.blocks.find(b=>b.role==='profile').artistId='another-artist',
    story=>story.blocks.find(b=>b.role==='profile').native='다른 가수',
    story=>story.listening.find(r=>r.trackId).id=story.listening[0].id,
    story=>story.listening.find(r=>r.trackId).trackId='other-recording',
  ]) {
    const copy=structuredClone(s);
    change(copy);
    assert.throws(()=>albumSections(copy),/album/i);
  }
});

test('profile controls cannot silently drop, swap or duplicate recordings',()=>{
  for (const change of [
    (ep)=>ep.items[0].recordingId=ep.items[1].recordingId,
    (ep)=>ep.playlist='https://example.com/',
    (ep)=>ep.releaseSource='soka1',
    (ep,pairs)=>pairs.items.pop(),
    (ep,pairs)=>pairs.items.reverse(),
    (ep,pairs)=>pairs.items[0].url=pairs.items[1].url,
    (ep,pairs,s)=>s.listening.at(-1).anchor='tokyo-express',
    (ep,pairs,s)=>s.listening.at(-1).videoId=s.listening[1].videoId,
    (ep,pairs,s)=>s.blocks.find(b=>b.role==='further').items.splice(0,1),
  ]) {
    const s=feature();
    change(s.blocks.find(b=>b.role==='ep'),s.blocks.find(b=>b.role==='versions'),s);
    assert.throws(()=>albumSections(s),/album/i);
  }
});

test('unlisted artwork credits work without adding the album to the public About page',()=>{
  const story={...feature(),status:'published',unlisted:true};
  const images=json('image-rights.json').images.filter(image=>image.file.startsWith('anemoia-'));
  const media=Object.fromEntries(images.map(({file})=>[file,{width:640,height:320,variants:[{width:640,src:'/assets/'+file}]}]));
  const html=storyViews({stories:[],authors,tracks,media,images}).article(story);
  assert.match(html,/Review copy/);
  assert.doesNotMatch(html,/\/about\/#image-anemoia-/);
  assert.match(html,/<figcaption><a href="#source-press">Cover painting by/);
  assert.match(html,/id="source-press"/);
  assert.equal(html.match(/href="\/about\/#editorial">Illustration by indiek/g)?.length,8);
});

test('Love, Fig keeps the supplied pairs, single lines and repeated refrain in order',()=>{
  const {lyrics}=albumSections(feature()).songs[4];
  const {lyrics:reference}=JSON.parse(readFileSync(new URL('../editorial/research/asian-voices-anemoia.json',import.meta.url)));
  const groups=lyrics.stanzas.map(group=>group.flatMap(({ko,en})=>[ko,en].filter(Boolean)));
  assert.deepEqual(groups.map(group=>group.length),reference.sourceLineCounts);
  const text=groups.map(group=>group.join('\n')).join('\n\n');
  assert.equal(createHash('sha256').update(text).digest('hex'),reference.displayedTextSHA256);
  const lines=lyrics.stanzas.flat();
  assert.equal(lines.filter(row=>row.ko && row.en).length,reference.pairedLines);
  assert.equal(lines.filter(row=>!row.en).length,reference.koreanOnly);
  assert.equal(lines.filter(row=>!row.ko).length,reference.englishOnly);
  const html=lyricStanzas(lyrics);
  assert.equal(html.match(/lang="ko"/g)?.length,18);
  assert.equal(html.match(/lang="en"/g)?.length,24);
  const escaped=lyricStanzas({stanzas:[[{ko:'<script>',en:'A & B'}]]});
  assert.match(escaped,/&lt;script&gt;.*A &amp; B/);
});

test('the album lyric sheet needs a matching track, source and valid bilingual lines',()=>{
  for(const mutate of [
    b=>b.lyrics.track='missing',
    b=>delete b.sources,
    b=>b.sources=[],
    b=>b.lyrics.stanzas[0][0]={},
    b=>b.lyrics.stanzas[0][0].ko=' ',
    b=>b.lyrics.stanzas[0][0].en='two\nlines',
    b=>b.lyrics.stanzas=[[{ko:'한글'}]],
  ]) {
    const story=feature();
    mutate(story.blocks.find(b=>b.lyrics));
    assert.throws(()=>albumSections(story),/album lyrics/i);
  }
});

test('a missing track, duplicate link, swapped recording or early profile cannot silently change the listening order',()=>{
  for(const mutate of [
    s=>s.edition.count--,
    s=>s.blocks.find(b=>b.role==='track').number=2,
    s=>s.blocks.find(b=>b.role==='movement').range='01–03',
    s=>s.blocks.find(b=>b.role==='recording').items.pop(),
    s=>s.blocks.find(b=>b.role==='recording').recordingId=s.listening[1].id,
    s=>s.blocks.filter(b=>b.role==='recording')[1].items[1]=s.blocks.find(b=>b.role==='recording').items[1],
    s=>s.blocks.unshift(s.blocks.find(b=>b.role==='profile')),
    s=>s.blocks=s.blocks.filter(b=>b.role!=='profile'),
  ]) {
    const s=feature();
    mutate(s);
    assert.throws(()=>albumSections(s),/album/i);
  }
});
