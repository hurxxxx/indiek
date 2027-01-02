import {escapeHTML as e, imageHTML} from '../site/shared.mjs';
import {storyMinutes, storyPath} from '../site/stories.mjs';

const monthLabel=new Intl.DateTimeFormat('en-GB',{month:'short',year:'numeric',timeZone:'UTC'});
const dateLabel=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});

export function homeDate(day) {
  return day ? `<time datetime="${e(day)}">${dateLabel.format(new Date(day))}</time>` : '';
}

function summary({story,notice,showCover},{media,images,authors}) {
  if (notice) return `<article class="issue-story issue-notice" data-home-notice="${e(notice.id)}">
    <div class="issue-copy"><p class="issue-meta mono">${homeDate(notice.date)}<span>${e(notice.label)}</span></p>
    <h3><a href="${e(notice.path)}">${e(notice.title)} <span aria-hidden="true">↗</span></a></h3>
    <p class="issue-deck">${e(notice.description)}</p></div></article>`;
  const href=storyPath(story);
  const contributor=story.category==='Listener Stories' && authors.find(a=>a.id===story.authorId);
  const info=contributor ? contributor.name : storyMinutes(story)+' min read';
  let figure='';
  if (showCover) {
    const {file,alt}=story.cover;
    const original=images.find(image=>image.file===file && image.status==='original');
    const credit=original?.credit || 'Image credit';
    const art=imageHTML(media,file,alt,{sizes:'(max-width: 550px) 30vw, (max-width: 1090px) 140px, 180px'});
    figure=`<figure><a href="${href}">${art}</a><figcaption><a href="/about/#image-${e(file.replace(/\.[^.]+$/,''))}">${e(credit)}</a></figcaption></figure>`;
  }
  return `<article class="issue-story${figure?' illustrated':''}" data-home-story="${e(story.id)}">
    ${figure}<div class="issue-copy">
      <p class="issue-meta mono">${homeDate(story.published)}<span>${e(story.category)}</span><span>${e(info)}</span></p>
      <h3><a href="${href}">${e(story.title)} <span aria-hidden="true">↗</span></a></h3>
      <p class="issue-deck">${e(story.description)}</p>
    </div></article>`;
}

// Group only adjacent items. A cover, a special and a summary may share a
// month, but none can jump ahead of a newer article to fill an empty column.
function monthPages(items,tools) {
  const parts=[];
  for(let i=0;i<items.length;) {
    const current=items[i++];
    if(current.special) {
      parts.push(current.special);
    } else if(current.large || current.feature) {
      if(!current.large && items[i]?.feature && !items[i].large) {
        parts.push(`<div class="paired-stories wrap">${tools.feature(current,true)}${tools.feature(items[i++],true)}</div>`);
      } else {
        parts.push(tools.feature(current,false));
      }
    } else {
      const group=[summary(current,tools)];
      while(i<items.length && !items[i].large && !items[i].feature && !items[i].special) group.push(summary(items[i++],tools));
      parts.push(`<div class="issue-grid wrap">${group.join('')}</div>`);
    }
  }
  return parts.join('\n');
}

export function homeMagazine({lineup,sectionId,copy,withRoom,...tools}) {
  const groups=new Map();
  for(const item of lineup) {
    const date=item.story?.status==='draft' ? '' : item.story?.published || item.notice?.date;
    const key=date?.slice(0,7) || '';
    if(!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(item);
  }
  const months=[], rows=[];
  for(const [key,items] of groups) {
    if(!key) {
      rows.push(monthPages(items,tools));
      continue;
    }
    const label=monthLabel.format(new Date(key+'-01'));
    const anchor='issue-'+key;
    months.push(`<a href="#${anchor}">${label}</a>`);
    rows.push(`<div class="issue-month" id="${anchor}">${monthPages(items,tools)}</div>`);
  }
  const room=withRoom && copy.musicLink ? `<a href="#listening-room">${e(copy.musicLink)} ↓</a>` : '';
  return `<section id="magazine" class="home-magazine" data-home-section="${e(sectionId)}" aria-labelledby="magazine-title">
    <header class="magazine-heading wrap"><h2 class="eyebrow" id="magazine-title">${e(copy.eyebrow)}</h2>
      <nav aria-label="Magazine months">${months.join('')}</nav>${room}</header>
    ${rows.join('\n')}
    <div class="wrap magazine-index-link"><a class="underlink" href="/stories/">${e(copy.allLink)} ↗</a>
      <a class="underlink" href="#magazine">Latest stories ↑</a></div></section>`;
}
