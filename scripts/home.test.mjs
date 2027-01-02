import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,cpSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadCatalogue} from './catalogue.mjs';
import {resolveHome,renderHome} from './home.mjs';
import {storyViews} from './story-pages.mjs';
import {publicStories,storyPath} from '../site/stories.mjs';
import {getArtistRecords,getFeaturedArtists,getListeningGuides,readSaved} from '../site/shared.mjs';

const root = fileURLToPath(new URL('../',import.meta.url));
const read = name => JSON.parse(readFileSync(path.join(root,'content',name),'utf8'));
// Unit fixtures use their own story list, independent of the production editorial pin.
// The production special feature references a real story; unit fixtures add their own when needed.
const source = () => {
  const data=read('home.json');
  data.excludedStoryIds=[];
  data.updatesOnlyStoryIds=[];
  data.sections=data.sections.filter(s=>s.type!=='special');
  data.sections.find(s=>s.type==='story').storyId=null;
  return data;
};
const catalogue = loadCatalogue(root);
const context = {catalogue,media:read('media.json'),rights:read('image-rights.json'),stories:[
  {id:'older',slug:'older',status:'published',published:'2025-01-01'},
  {id:'latest',slug:'latest',status:'published',published:'2025-02-01'},
  {id:'draft',slug:'draft',status:'draft',published:'2025-03-01'},
  {id:'future',slug:'future',status:'published',published:'2999-01-01'},
]};
const section = (home,type) => home.sections.find(s=>s.type===type);

test('an artist without a custom headline gets the artist name and an escaped song note',()=>{
  const editorPick = {...catalogue.editorPick,track:'A & B',note:'A <test>.'};
  const [feature] = getFeaturedArtists({records:[],editorPick});
  assert.equal(feature.title,editorPick.artist);
  assert.equal(feature.deck,'<em>A &amp; B</em> · A &lt;test&gt;.');
});

test('home preferences reorder complete collections without changing the catalogue or Saved',()=>{
  const data=source(), snapshot=JSON.stringify(context);
  const discoverConfig = section(data,'discover');
  discoverConfig.features = [{id:'gongwon',title:'Home only'}, ...discoverConfig.features.filter(f=>f.id!=='gongwon')];
  section(data,'discover').trackOrder=['yoon-mirae','gongwon'];
  section(data,'guides').guideOrder=[getListeningGuides(catalogue).at(-1).id];
  section(data,'pick').trackId='black-skirts';
  const home=resolveHome(data,context);
  const discover=section(home,'discover');
  assert.equal(discover.features[0].id,'gongwon');
  assert.equal(discover.features[0].title,'Home only');
  assert.deepEqual(discover.features.map(f=>f.id).sort(),getArtistRecords(catalogue).map(r=>r.artistId).sort());
  assert.deepEqual(discover.tracks.slice(0,2).map(t=>t.id),['yoon-mirae','gongwon']);
  assert.equal(discover.tracks.length,catalogue.records.length+1);
  assert.equal(section(home,'guides').guides[0].id,section(data,'guides').guideOrder[0]);
  assert.equal(section(home,'guides').guides.length,getListeningGuides(catalogue).length);
  assert.equal(section(home,'pick').track.id,'black-skirts');
  assert.deepEqual([...readSaved('["black-skirts","yoon-mirae"]',catalogue.records)],['black-skirts']);
  assert.equal(JSON.stringify(context),snapshot);
});

test('lead story defaults to latest public content, supports a pin and may be hidden',()=>{
  const data=source();
  assert.equal(section(resolveHome(data,context),'story').story.id,'latest');
  section(data,'story').storyId='older';
  assert.equal(section(resolveHome(data,context),'story').story.id,'older');
  section(data,'story').enabled=false;
  assert.equal(section(resolveHome(data,context),'story'),undefined);
  section(data,'story').storyId=null;
  section(data,'story').enabled=true;
  assert.equal(section(resolveHome(data,{...context,stories:[]}),'story').story,undefined);
});

test('a home-only exclusion applies to the magazine, announcements, and spotlights without unlisting',()=>{
  const data=source();
  data.excludedStoryIds=['latest'];
  section(data,'discover').spotlightArtistIds=['gongwon'];
  const stories=context.stories.map(s=>({...s,artistIds:s.id==='latest'?['gongwon']:[]}));
  const visible=publicStories(stories);
  const home=resolveHome(data,{...context,stories});
  assert.deepEqual(section(home,'story').issues.map(s=>s.story.id),['older']);
  assert.equal(section(home,'story').story.id,'older');
  assert.ok(!section(home,'discover').spotlights[0].links.some(l=>l.href===storyPath(visible[0])));
  const entries=visible.map(s=>({...s,path:storyPath(s),type:'Story'}));
  const updates=[{id:'notice',kind:'story',title:'Special notice',description:'More music',status:'published',
    path:'/stories/latest/#music',published:'2025-02-02',includeWithFeature:true}];
  const html=renderHome({...home,sections:home.sections.filter(s=>s.type==='updates')},
    {catalogue,entries,updates,template:()=>'{{SECTIONS}}'});
  assert.doesNotMatch(html,/\/stories\/latest\//);
  assert.ok(html.includes('href="/stories/older/"'));
  assert.deepEqual(publicStories(stories).map(s=>s.id),['latest','older']);
  assert.throws(()=>resolveHome(data,{...context,stories,coverProofs:[visible[0]]}),/conflicts with excluded/);
  section(data,'story').storyId='latest';
  assert.throws(()=>resolveHome(data,{...context,stories}),/unknown or unpublished story/);
});

test('updates-only stories keep their original news slot without a magazine or spotlight link',()=>{
  const data=source();
  data.updatesOnlyStoryIds=['latest'];
  section(data,'discover').spotlightArtistIds=['gongwon'];
  const stories=context.stories.map(s=>({...s,title:s.id,category:'Listening paths',description:'A story.',blocks:[],
    artistIds:s.id==='latest'?['gongwon']:[]}));
  const home=resolveHome(data,{...context,stories});
  assert.equal(section(home,'story').story.id,'older');
  assert.deepEqual(section(home,'story').issues.map(item=>item.story.id),['older']);
  assert.ok(!section(home,'discover').spotlights[0].links.some(l=>l.href==='/stories/latest/'));
  home.sections=home.sections.filter(s=>['story','updates'].includes(s.type));
  const entries=publicStories(stories).map(s=>({...s,path:storyPath(s),type:'Story'}));
  const storyHome=storyViews({stories:publicStories(stories),authors:[],tracks:[],media:{}}).home;
  const render=updates=>renderHome(home,{catalogue,entries,updates,storyHome,template:()=>'{{SECTIONS}}'});
  const html=render([]);
  assert.match(html,/href="\/stories\/latest\/" data-home-update="latest".*?datetime="2025-02-01"/);
  assert.equal(html.split('/stories/latest/').length-1,1);
  assert.doesNotMatch(html,/data-home-story="latest"/);
  const update={id:'live',kind:'live',path:'/stories/latest/#live',status:'published',
    title:'Live performance',description:'A performance.',published:'2025-02-02'};
  assert.match(render([update]),/href="\/stories\/latest\/#live" data-home-update="live"/);
  // After four newer entries, a dated notice must not bring the story back into the magazine.
  for (let i=0;i<4;i++) entries.push({id:'a'+i,path:'/artists/a'+i+'/',title:'Artist',description:'Music',type:'Artist',published:'2025-03-01'});
  assert.doesNotMatch(render([update]),/\/stories\/latest\//);
});

test('a local cover proof uses the existing slot without repinning the public front page',()=>{
  const data=source(), lead=section(data,'story');
  lead.storyId='older';
  const draft=context.stories.find(s=>s.status==='draft');
  const pinned=section(resolveHome(data,{...context,coverProofs:[draft]}),'story');
  assert.equal(pinned.story.id,'older');
  assert.equal(pinned.proofs[0].story.id,draft.id);
  const automatic=section(resolveHome(source(),{...context,coverProofs:[draft]}),'story');
  assert.equal(automatic.story.id,'latest');
  assert.equal(automatic.proofs[0].story.id,draft.id);
  assert.equal(lead.storyId,'older');
  assert.equal(section(resolveHome(data,context),'story').story.id,'older');
  lead.storyId=draft.id;
  assert.throws(()=>resolveHome(data,context),/unknown or unpublished story/);
});

test('a pair of local drafts shares one slot in the requested order without repeating artwork',()=>{
  const data=source();
  section(data,'story').storyId='older';
  const first={id:'one',slug:'one',status:'draft',cover:{file:'one.jpg'}};
  const second={id:'two',slug:'two',status:'draft',cover:{file:'two.jpg'}};
  const preview=(...coverProofs)=>section(resolveHome(data,{...context,coverProofs}),'story');
  const pair=preview(first,second);
  assert.equal(pair.story.id,'older');
  assert.deepEqual(pair.proofs.map(p=>p.story.id),['one','two']);
  assert.ok(pair.proofs.every(p=>p.showCover));
  assert.equal(preview(second,first).proofs[0].story.id,'two');
  assert.equal(preview(first,{...second,cover:first.cover}).proofs[1].showCover,false);
  const stories=context.stories.map(s=>s.id==='older'?{...s,cover:first.cover}:s);
  const reused=section(resolveHome(data,{...context,stories,coverProofs:[first,second]}),'story');
  assert.ok(reused.showImage);
  assert.deepEqual(reused.proofs.map(p=>p.showCover),[false,true]);
  assert.equal(section(resolveHome(data,context),'story').story.id,'older');
  section(data,'story').storyId=null;
  const automatic=preview(first,second);
  assert.equal(automatic.story.id,'latest');
  assert.equal(automatic.proofs.length,2);
});

test('a listener story can be pinned but leaves the automatic magazine cover in place',()=>{
  const data=source();
  const guest={id:'guest',slug:'guest',status:'published',published:'2025-03-15',category:'Listener Stories'};
  const withGuest={...context,stories:[...context.stories,guest]};
  assert.equal(section(resolveHome(data,withGuest),'story').story.id,'latest');
  section(data,'story').storyId=guest.id;
  assert.equal(section(resolveHome(data,withGuest),'story').story.id,guest.id);
});

test('new editions, a different lead and the four-news limit never remove older homepage links',()=>{
  const data=source();
  data.sections=data.sections.filter(s=>['story','updates'].includes(s.type));
  const issue=(id,published,extra={})=>({
    id,slug:id,title:id,description:'Story about music.',category:'Listening paths',blocks:[],
    status:'published',published,...extra,
  });
  const first=issue('first','2025-01-01',{updated:'2025-11-27'});
  const reader=issue('reader','2025-01-02',{category:'Listener Stories'});
  const older=[first,reader,issue('review','2025-01-15',{unlisted:true}),
    issue('hold','2025-02-15',{status:'draft'}),issue('future','2999-01-01')];
  const additions=Array.from({length:8},(_,i)=>issue('more-'+i,'2025-03-0'+(i+1)));
  const output=(all,pin)=>{
    section(data,'story').storyId=pin;
    const stories=publicStories(all);
    const entries=stories.map(s=>({...s,path:storyPath(s),type:'Story'}));
    entries.push({id:'past',type:'Poll',path:'/polls/past/'},{id:'music',type:'Artist',path:'/artists/music/'});
    const notice=(id,kind,path)=>({id,kind,path,title:id,description:'A note.',published:'2025-01-25',status:'published'});
    const updates=[notice('poll','poll','/polls/past/'),notice('notes','lyrics','/artists/music/#lyrics'),notice('live','live','/artists/music/#live')];
    const home=resolveHome(data,{...context,stories:all});
    const storyHome=storyViews({stories,authors:[],tracks:[],media:{}}).home;
    return renderHome(home,{catalogue,entries,updates,storyHome,template:()=>'{{SECTIONS}}'});
  };
  const ids=html=>[...html.matchAll(/data-home-story="([^"]+)"/g)].map(match=>match[1]);
  const updated=older.concat(additions);
  const expected=[...additions].reverse().map(s=>s.id).concat('reader','first');
  assert.deepEqual(ids(output(older,'first')),['reader','first']);
  for (const pin of ['first','more-2',null]) {
    const html=output(updated,pin);
    assert.deepEqual(ids(html),expected);
    assert.equal((html.match(/data-home-update=/g)||[]).length,4);
    assert.deepEqual([...html.matchAll(/id="issue-(\d{4}-\d{2})"/g)].map(m=>m[1]),['2025-03','2025-01']);
    assert.doesNotMatch(html,/\/stories\/(review|hold|future)\/|<details/);
    for (const url of ['/polls/past/','/artists/music/#lyrics','/artists/music/#live'])
      assert.ok(html.includes('href="'+url+'"'));
  }
});

test('adding a third or fourth artist keeps the previous spotlight links and room controls',()=>{
  const data=source();
  data.sections=data.sections.filter(s=>s.type==='discover');
  const ids=['moneto','mrch','gongwon','yerin-baek'];
  section(data,'discover').spotlightArtistIds=ids;
  const home=resolveHome(data,context);
  const html=renderHome(home,{...context,entries:[],updates:[],photoCredit:()=>'',template:name=>readFileSync(path.join(root,'site/templates',name),'utf8')});
  assert.deepEqual([...html.matchAll(/data-spotlight-artist="([^"]+)"/g)].map(m=>m[1]),ids);
  assert.ok(html.includes('href="/artists/gongwon/#gongwon-live-0"'));
  assert.ok(html.includes('href="/artists/yerin-baek/#more-listens-title"'));
  assert.equal((html.match(/id="listening-room"/g)||[]).length,1);
});

test('image ownership is stable when sections move; a hidden hero frees a pick cover',()=>{
  const data=source();
  section(data,'pick').trackId='black-skirts';
  const home=resolveHome(data,context);
  assert.equal(section(home,'pick').showImage,false);
  data.sections.reverse();
  assert.equal(section(resolveHome(data,context),'pick').showImage,false);
  section(data,'discover').enabled=false;
  assert.equal(section(resolveHome(data,context),'pick').showImage,true);
  const image=catalogue.editorPick.image;
  const stories=[{...context.stories[1],cover:{file:image}}];
  section(data,'pick').trackId=catalogue.editorPick.id;
  const shared=resolveHome(data,{...context,stories});
  assert.equal(section(shared,'story').showImage,true);
  assert.equal(section(shared,'pick').showImage,false);
});

test('On stage keeps an image when its preferred cover is the lead story, without borrowing from another guide',()=>{
  const data=source();
  section(data,'guides').layout='cards';
  const stories=[{...context.stories[1],cover:{file:'sunwoojunga.jpg'}}];
  const home=resolveHome(data,{...context,stories});
  const cards=section(home,'guides');
  const onStage=cards.guides.find(g=>g.id==='on-stage');
  assert.equal(onStage.cardArtwork.artistId,'car-the-garden');
  assert.equal(onStage.cardArtwork.image,'car-the-garden.jpg');
  assert.ok(cards.imageGuideIds.includes('on-stage'));
  for (const guide of cards.guides) {
    assert.ok([...guide.records,...(guide.moreRecords||[])].some(t=>t.id===guide.cardArtwork.id));
  }
  assert.equal(new Set(cards.guides.map(g=>g.cardArtwork.image)).size,cards.guides.length);
  assert.equal(cards.guides.find(g=>g.id==='distinct-voices').cardArtwork.artistId,'hanroro');
  assert.equal(cards.guides.find(g=>g.id==='korean-indie-where-to-start').cardArtwork.artistId,'ydbb');
  assert.equal(catalogue.listeningGuides.find(g=>g.id==='on-stage').cardImageArtistId,'sunwoojunga');
  data.sections.reverse();
  assert.equal(section(resolveHome(data,{...context,stories}),'guides').guides.find(g=>g.id==='on-stage').cardArtwork.id,onStage.cardArtwork.id);
});

test('artist spotlights use existing content and only published related stories, with a song fallback',()=>{
  const data=source();
  section(data,'discover').spotlightArtistIds=['gongwon','yerin-baek'];
  const stories=[
    {id:'unrelated',slug:'unrelated',status:'published',published:'2025-04-01',artistIds:['motte']},
    {id:'future',slug:'future',status:'published',published:'2999-01-01',artistIds:['yerin-baek']},
    {id:'draft',slug:'draft',status:'draft',published:'2025-03-01',artistIds:['yerin-baek']},
    {id:'yerin',slug:'yerin',status:'published',published:'2025-02-01',artistIds:['yerin-baek']},
  ];
  const spots=section(resolveHome(data,{...context,stories}),'discover').spotlights;
  assert.deepEqual(spots.map(s=>s.record.artistId),['gongwon','yerin-baek']);
  // Both songs have complete song pages, so their lyric links read there instead of the artist-page pointer.
  assert.deepEqual(spots[0].links.map(l=>l.href),['/artists/gongwon/flower/#lyrics','/artists/gongwon/#gongwon-live-0']);
  assert.deepEqual(spots[1].links.map(l=>l.href),['/artists/yerin-baek/0310/#lyrics','/stories/yerin/','/artists/yerin-baek/#more-listens-title']);
  const multi=structuredClone(catalogue),gongwon=multi.records.find(t=>t.id==='gongwon');
  gongwon.primaryTrackId='new-song';
  multi.records.push({...gongwon,id:'new-song',lyricNotes:undefined});
  assert.equal(section(resolveHome(data,{...context,catalogue:multi}),'discover').spotlights[0].links[0].href,'/artists/gongwon/flower/#lyrics');
  section(data,'discover').spotlightArtistIds=['motte'];
  const withoutNotes=structuredClone(catalogue);
  delete withoutNotes.records.find(t=>t.id==='motte').lyricNotes;
  assert.deepEqual(section(resolveHome(data,{...context,catalogue:withoutNotes}),'discover').spotlights[0].links,[{href:'/artists/motte/#listen',label:'Listen & read'}]);
});

const specialFixture = () => {
  const data=source(), heroImages=new Set(section(resolveHome(data,context),'discover').features.map(f=>f.image));
  const track=catalogue.records.find(t=>t.artistId==='gongwon');
  const image=Object.keys(context.media).find(file=>!heroImages.has(file)&&context.rights.images.some(i=>i.file===file));
  data.sections.splice(2,0,{id:'special',type:'special',enabled:true,artistId:'gongwon',storyId:'special-story',trackIds:[track.id],image,alt:'Special photo',position:'50% 30%',copy:{eyebrow:'SPECIAL FEATURE',title:'A title',deck:'A deck.',link:'Read the feature',artistLink:'Meet the artist'}});
  const stories=[...context.stories,{id:'special-story',slug:'special-story',status:'published',published:'2025-03-01',artistIds:['gongwon']}];
  return {data,stories,track,image};
};
test('a special feature leads with its own story, so the magazine lead moves to the next story',()=>{
  const {data,stories,track,image}=specialFixture();
  const home=resolveHome(data,{...context,stories});
  assert.equal(section(home,'special').story.id,'special-story');
  assert.deepEqual(section(home,'special').tracks.map(t=>t.id),[track.id]);
  assert.equal(section(home,'story').story.id,'latest');
  section(data,'story').storyId='special-story';
  assert.equal(section(resolveHome(data,{...context,stories}),'story').story.id,'special-story');
  section(data,'special').enabled=false;section(data,'story').storyId=null;
  assert.equal(section(resolveHome(data,{...context,stories}),'story').story.id,'special-story');
  section(data,'special').enabled=true;
  assert.ok(!section(resolveHome(data,{...context,stories}),'discover').features.some(f=>f.image===image));
});
test('an unlisted, paused feature also holds its artist from automatic home placements',()=>{
  const {data,stories}=specialFixture();
  const feature=section(data,'special');
  feature.enabled=false;
  const story=stories.find(s=>s.id===feature.storyId);
  story.unlisted=true;
  section(data,'discover').spotlightArtistIds=[feature.artistId];
  const held=resolveHome(data,{...context,stories});
  const discover=section(held,'discover');
  assert.equal(held.heldArtistPath,'/artists/gongwon/');
  assert.ok(!discover.features.some(f=>f.id===feature.artistId));
  assert.ok(!discover.tracks.some(t=>t.artistId===feature.artistId));
  assert.deepEqual(discover.spotlights,[]);
  story.unlisted=false;
  const restored=resolveHome(data,{...context,stories});
  assert.ok(section(restored,'discover').features.some(f=>f.id===feature.artistId));
  assert.equal(restored.heldArtistPath,undefined);
});
test('a hidden special can keep its draft without featuring it elsewhere on the home page',()=>{
  const {data,stories}=specialFixture();
  stories.find(story=>story.id==='special-story').status='draft';
  section(data,'special').enabled=false;
  const home=resolveHome(data,{...context,stories});
  assert.equal(section(home,'special'),undefined);
  assert.equal(section(home,'story').story.id,'latest');
  section(data,'special').enabled=true;
  assert.throws(()=>resolveHome(data,{...context,stories}),/unpublished special story/);
});
for (const [name,edit,pattern] of [
  ['an unknown special artist',d=>section(d,'special').artistId='missing',/unknown special artist/],
  ['an invalid special layout',d=>section(d,'special').layout='missing',/unknown special layout/],
  ['an unpublished special story',d=>section(d,'special').storyId='draft',/unknown or unpublished special story/],
  ['a special story about someone else',d=>section(d,'special').storyId='latest',/does not feature/],
  ['another artist’s song',d=>section(d,'special').trackIds=['black-skirts'],/is not a song by/],
  ['an empty song list',d=>section(d,'special').trackIds=[],/one to six/],
  ['an uncredited special photo',d=>section(d,'special').image='missing.jpg',/uncredited or missing special image/],
  ['a special photo reused in the hero',d=>section(d,'special').image=getFeaturedArtists(catalogue)[0].image,/duplicate hero image/],
]) test(`home validation rejects ${name}`,()=>{
  const {data,stories}=specialFixture(); edit(data);
  assert.throws(()=>resolveHome(data,{...context,stories:stories.map(s=>s.id==='latest'?{...s,artistIds:['motte']}:s)}),pattern);
});

for (const [name,edit,pattern] of [
  ['unknown section',d=>d.sections[0].type='unknown',/unknown section type/],
  ['duplicate home exclusions',d=>d.excludedStoryIds=['latest','latest'],/distinct story IDs/],
  ['an unknown home exclusion',d=>d.excludedStoryIds=['missing'],/unknown excluded story/],
  ['conflicting story visibility',d=>{d.excludedStoryIds=['latest'];d.updatesOnlyStoryIds=['latest'];},/conflicting home visibility/],
  ['an unknown updates-only story',d=>d.updatesOnlyStoryIds=['missing'],/unknown excluded story/],
  ['misspelled field',d=>d.sections[0].enable=true,/unknown section field/],
  ['duplicate section IDs',d=>d.sections[1].id=d.sections[0].id,/duplicate section ID/],
  ['duplicate singleton designs',d=>d.sections.push({...d.sections[0],id:'second'}),/duplicate singleton/],
  ['nonboolean visibility',d=>d.sections[0].enabled='false',/boolean enabled/],
  ['missing copy',d=>delete d.sections[0].copy.title,/nonempty text/],
  ['broken track reference',d=>section(d,'pick').trackId='missing',/unknown pick track/],
  ['duplicate track order',d=>section(d,'discover').trackOrder=['gongwon','gongwon'],/unique IDs/],
  ['missing spotlight artist',d=>section(d,'discover').spotlightArtistIds=['missing'],/unknown spotlight artist/],
  ['duplicate spotlight artists',d=>section(d,'discover').spotlightArtistIds=['gongwon','gongwon'],/distinct artists/],
  ['unknown guide layout',d=>section(d,'guides').layout='missing',/unknown guides layout/],
  ['missing artist',d=>section(d,'discover').features=[{id:'missing'}],/unknown or unpublished featured artist/],
  ['draft guide',d=>section(d,'guides').guideOrder=[catalogue.listeningGuides.find(g=>g.status==='draft').id],/unknown or unpublished guideOrder/],
  ['draft story',d=>section(d,'story').storyId='draft',/unknown or unpublished story/],
  ['future story',d=>section(d,'story').storyId='future',/unknown or unpublished story/],
  ['stale hidden reference',d=>{section(d,'pick').enabled=false;section(d,'pick').trackId='missing';},/unknown pick track/],
  ['arbitrary HTML in a deck',d=>section(d,'discover').features[0].deck='<img src=x>',/only <em>/],
  ['unbalanced deck emphasis',d=>section(d,'discover').features[0].deck='<em>hello',/unbalanced/],
  ['uncredited photo',d=>Object.assign(section(d,'discover').features[0],{image:'missing.jpg',alt:'Missing',kind:'portrait'}),/uncredited or missing/],
  ['photo without alt',d=>{section(d,'discover').features[0].image='ydbb.jpg';delete section(d,'discover').features[0].alt;},/needs alt and kind/],
  ['duplicate hero photo',d=>Object.assign(section(d,'discover').features[0],{image:getFeaturedArtists(catalogue)[1].image,alt:'Duplicate',kind:'portrait'}),/duplicate hero image/],
]) test(`home validation rejects ${name}`,()=>{
  const data=source(); edit(data);
  assert.throws(()=>resolveHome(data,context),pattern);
});

test('isolated builds support rearrangement, different picks and hidden sections while preserving other pages',()=>{
  const dir=mkdtempSync(path.join(tmpdir(),'indiek-home-build-'));
  try {
    for (const folder of ['scripts','site','content','.openai']) cpSync(path.join(root,folder),path.join(dir,folder),{recursive:true});
    mkdirSync(path.join(dir,'dist'));
    cpSync(path.join(root,'dist/assets'),path.join(dir,'dist/assets'),{recursive:true});
    cpSync(path.join(root,'dist/favicon.svg'),path.join(dir,'dist/favicon.svg'));
    const data=source();
    data.sections.reverse();
    const discoverConfig = section(data,'discover');
    discoverConfig.features = [{id:'gongwon'}, ...discoverConfig.features.filter(f=>f.id!=='gongwon')];
    section(data,'discover').trackOrder=['yoon-mirae','gongwon'];
    section(data,'guides').guideOrder=getListeningGuides(catalogue).map(g=>g.id).reverse();
    section(data,'pick').trackId='black-skirts';
    section(data,'pick').copy.description='Home-only copy <script>escaped</script>.';
    function build() {
      writeFileSync(path.join(dir,'content/home.json'),JSON.stringify(data));
      execFileSync(process.execPath,['scripts/build.mjs'],{cwd:dir,stdio:'pipe'});
      execFileSync('python3',['scripts/check.py'],{cwd:dir,stdio:'pipe'});
      return readFileSync(path.join(dir,'dist/index.html'),'utf8');
    }
    let html=build();
    assert.ok(html.indexOf('data-home-section="about"')<html.indexOf('data-home-section="masthead"'));
    assert.ok(html.indexOf('data-hero-artist="gongwon"')<html.indexOf('data-hero-artist="ydbb"'));
    assert.match(html,/Home-only copy &lt;script&gt;escaped&lt;\/script&gt;/);
    assert.match(html,/data-save="black-skirts"/);
    assert.ok(!html.includes('data-save="yoon-mirae"'));
    assert.match(html,/editor-pick pick-preview wrap home-text-only/);
    for (const file of ['artists/black-skirts/index.html','notes/first-listens/index.html','stories/index.html','catalogue.js','promotion-catalogue.json']) {
      assert.equal(readFileSync(path.join(dir,'dist',file),'utf8'),readFileSync(path.join(root,'dist',file),'utf8'),`Home edits changed ${file}`);
    }
    for (const s of data.sections) if (!['updates','closing'].includes(s.type)) s.enabled=false;
    html=build();
    assert.ok(!html.includes('id="artist-carousel"'));
    assert.ok(!html.includes('data-room-track='));
    assert.ok(!html.includes('data-guide='));
    assert.match(html,/<h1 class="sr-only">indiek<\/h1>/);
    for (const id of ['discover','records','editors-pick','notes','about']) assert.match(html,new RegExp(`id="${id}"`));
    assert.equal((html.match(/id="persistent-player"/g)||[]).length,1);
    assert.ok(!html.includes('<iframe'));

    // A synthetic home-only image must survive image preparation even while hidden.
    const original=getFeaturedArtists(catalogue).find(f=>f.kind==='portrait').image;
    const fixture='home-photo-fixture'+path.extname(original);
    cpSync(path.join(dir,'dist/assets',original),path.join(dir,'dist/assets',fixture));
    Object.assign(section(data,'discover').features[0],{image:fixture,alt:'Image pipeline fixture',kind:'portrait'});
    writeFileSync(path.join(dir,'content/home.json'),JSON.stringify(data));
    execFileSync('python3',['scripts/prepare-images.py'],{cwd:dir,stdio:'pipe'});
    const prepared=JSON.parse(readFileSync(path.join(dir,'content/media.json'),'utf8'));
    assert.ok(prepared[fixture].variants.length>0);
    assert.equal(prepared[fixture].width,context.media[original].width);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
