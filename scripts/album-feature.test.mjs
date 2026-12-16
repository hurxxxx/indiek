import assert from 'node:assert/strict';
import test from 'node:test';
import {albumSections,lyricStanzas} from './album-feature.mjs';
import {storyListeningRecords,validateStory} from './editorial/content.mjs';
import {storyViews} from './story-pages.mjs';
import {publicStories} from '../site/stories.mjs';

const authors=[{id:'indiek',name:'indiek',url:'/about/'}];
const watch=id=>'https://www.youtube.com/watch?v='+id;
const apple='https://music.apple.com/us/album/example/1';
const playlist='https://www.youtube.com/playlist?list=OLAK5uy_test';
const picture={file:'cover.jpg',alt:'Album cover',caption:'Sleeve art'};
const media={'cover.jpg':{width:640,height:640,variants:[{width:640,src:'/assets/cover.webp'}]}};
const render=s=>storyViews({stories:[],authors,tracks:[],media,
  images:[{file:picture.file,source:'https://example.com/cover'}]}).article(s);
const section=(html,id)=>html.split(`id="${id}"`)[1].split('</section>')[0];

function feature() {
  const note=text=>({type:'paragraph',text,sources:[]});
  const source=(id,url)=>({id,url,label:id,checked:'2025-01-01',language:'English',publisher:'Test'});
  const recording=(id,track,videoId,anchor,videoType='audio')=>({
    id,track,videoId,anchor,videoType,artist:'Artist A',channel:'Test channel',
  });
  const cdTrack=(number,anchor,artist,title,videoId,recordingId)=>[
    {type:'heading',role:'track',number,anchor,artist,text:title,year:'2024',sources:[]},
    note('Track notes'),
    {type:'links',role:'recording',recordingId,heading:title,sources:[],items:[
      {url:watch(videoId),label:'YouTube'},
      {url:'https://music.apple.com/us/song/example/'+number,label:'Apple Music'},
    ]},
  ];
  return {
    id:'sample',slug:'sample',status:'draft',category:'Listening paths',authorId:'indiek',
    title:'Series: Record',description:'Sample album',published:'2025-01-01',updated:'2025-01-01',
    artistIds:[],keywords:[],cover:picture,
    edition:{type:'album',label:'A & B',format:'CD',market:'Japan',number:'AB-10',release:'2024-01-01',count:2},
    listening:[
      recording('first','One','AAAAAAAAAAA'),
      recording('film','One (Visual)','CCCCCCCCCCC','one-lyrics','music-video'),
      recording('second','Two','DDDDDDDDDDD','ep'),
      recording('original','Three','EEEEEEEEEEE','versions'),
      recording('alternate','Three (Remix)','FFFFFFFFFFF','versions'),
      recording('single','Four','GGGGGGGGGGG','more','lyric-video'),
    ],
    sources:[source('release',apple),source('cover','https://example.com/cover'),source('film',watch('CCCCCCCCCCC'))],
    blocks:[
      note('Album notes'),
      {type:'heading',role:'movement',text:'Side A',range:'01–02',sources:[]},
      ...cdTrack(1,'one','Artist A','One','AAAAAAAAAAA','first'),
      ...cdTrack(2,'other','Artist B','Other','BBBBBBBBBBB'),
      {type:'heading',role:'profile',text:'Artist A',native:'가수',subtitle:'The recordings',sources:[]},
      note('Artist notes'),
      {type:'links',role:'visualizer',heading:'One',sources:['film'],
        items:[{label:'Video',url:watch('CCCCCCCCCCC'),recordingId:'film'}],
        lyrics:{track:'one',label:'Lyrics',credit:'Artist A',stanzas:[[{ko:'한 줄',en:'A line'},{ko:'두 줄'}],[{en:'Repeat'},{en:'Repeat'}]]}},
      {type:'links',role:'ep',heading:'The EP',anchor:'ep',releaseSource:'release',playlist,sources:[],items:[
        {label:'One',url:'https://music.apple.com/us/song/one/1',recordingId:'first'},
        {label:'Two',url:'https://music.apple.com/us/song/two/2',recordingId:'second'},
      ]},
      {type:'links',role:'versions',heading:'Versions',anchor:'versions',releaseSource:'release',playlist,sources:[],items:[
        {label:'Three',url:watch('EEEEEEEEEEE'),note:'Original',recordingId:'original'},
        {label:'Three (Remix)',url:watch('FFFFFFFFFFF'),note:'Remix',recordingId:'alternate'},
      ]},
      {type:'links',role:'further',heading:'More',anchor:'more',sources:[],items:[
        {label:'Four',url:apple,note:'Single',recordingId:'single'},
        {label:'Album',url:apple,note:'Album',playlist},
        {label:'CD',url:'https://example.com/shop'},
      ]},
    ],
  };
}

test('CD order includes external-only tracks and precedes the artist profile',()=>{
  const s=feature();
  validateStory(s,{authors,tracks:[]});
  const {songs,profile}=albumSections(s);
  assert.deepEqual(songs.map(song=>song.heading.text),['One','Other']);
  assert.equal(profile[0].text,'Artist A');
  const html=render(s);
  assert.ok(html.indexOf('id="other"')<html.indexOf('id="artist-profile"'));
  assert.match(html,/CD order follows A &amp; B/);
  assert.match(section(html,'other'),/watch\?v=BBBBBBBBBBB/);
  assert.doesNotMatch(section(html,'other'),/data-load-player/);
  assert.doesNotMatch(html,/<iframe|data-save=/);
});

test('a shared recording has a single player ID with controls in both lists',()=>{
  const s=feature(),html=render(s);
  const records=storyListeningRecords(s,[]);
  assert.equal(records.filter(r=>r.id==='first').length,1);
  assert.equal((html.match(/data-load-player="first"/g)||[]).length,2);
  assert.deepEqual(new Set([...html.matchAll(/data-load-player="([^"]+)"/g)].map(m=>m[1])),new Set(records.map(r=>r.id)));
  for (const r of records) {
    const anchor=r.storyPath.split('#')[1];
    assert.equal(r.storyPath,'/stories/sample/#'+anchor);
    const block=section(html,anchor==='story-listening'?'one':anchor);
    assert.ok(block.includes(`data-load-player="${r.id}" data-js-only hidden`));
    assert.ok(block.includes(watch(r.videoId)));
  }
  for(const anchor of ['ep','versions','more']) {
    const block=section(html,anchor);
    assert.match(block,/data-youtube-consent/);
    assert.ok(block.includes(playlist)&&block.includes(apple));
  }
  assert.ok(section(html,'versions').indexOf('Original')<section(html,'versions').indexOf('Remix'));
  assert.match(section(html,'more'),/example\.com\/shop/);
});

test('an unlisted review uses source credits and stays out of the public list',()=>{
  const s={...feature(),status:'published',unlisted:true};
  assert.deepEqual(publicStories([s]),[]);
  const html=render(s);
  assert.match(html,/Review copy/);
  assert.match(html,/<figcaption><a href="#source-cover">/);
  assert.doesNotMatch(html,/\/about\/#image-cover/);
});

test('the supplied text retains paired and single lines, repeats and escaping',()=>{
  const s=feature(),html=render(s);
  assert.match(section(html,'one'),/href="#one-lyrics"/);
  assert.match(section(html,'one-lyrics'),/href="#one"/);
  assert.ok(html.includes(lyricStanzas(albumSections(s).songs[0].lyrics)));
  const lines=[...html.matchAll(/<span lang="(ko|en)">([^<]*)<\/span>/g)].map(m=>m[2]);
  assert.deepEqual(lines,['한 줄','A line','두 줄','Repeat','Repeat']);
  assert.match(lyricStanzas({stanzas:[[{ko:'<a>',en:'A & B'}]]}),/&lt;a&gt;.*A &amp; B/);
});

test('an invalid sequence, source, version pair or recording association fails the build',()=>{
  for (const mutate of [
    (s)=>s.edition.count++,
    (s,get)=>get('track').number=2,
    (s,get)=>get('movement').range='02–03',
    (s,get)=>get('recording').items.pop(),
    (s,get)=>get('recording').recordingId='second',
    (s,get)=>get('visualizer').lyrics.track='absent',
    (s,get)=>get('visualizer').sources=[],
    (s,get)=>get('visualizer').lyrics.stanzas[0][0].ko=' ',
    (s,get)=>get('visualizer').lyrics.stanzas[0][0].en='two\nlines',
    (s,get)=>get('ep').items[1].recordingId='first',
    (s,get)=>get('ep').playlist='https://example.com/',
    (s,get)=>get('ep').releaseSource='cover',
    (s,get)=>get('versions').items.pop(),
    (s,get)=>get('versions').items.reverse(),
    (s,get)=>get('versions').items[0].url=watch('FFFFFFFFFFF'),
    (s,get)=>get('further').items.shift(),
    s=>s.listening.at(-1).anchor='versions',
    s=>s.listening.at(-1).videoId=s.listening[0].videoId,
  ]) {
    const s=feature();
    mutate(s,role=>s.blocks.find(b=>b.role===role));
    assert.throws(()=>albumSections(s),/album/i);
  }
  const s=feature();
  s.listening.at(-1).anchor='../';
  assert.throws(()=>storyListeningRecords(s,[]),/recording anchor/);
});
