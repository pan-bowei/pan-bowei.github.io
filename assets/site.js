/* Website: reads the files in /data and draws the pages. */
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const url = s => /^https?:\/\//i.test(s || '') ? s : '';


const NAMES = { news: 'News', research: 'Research', publications: 'Publications', grants: 'Grants', talks: 'Talks', teaching: 'Teaching', students: 'Students', services: 'Services' };
const PAGES = Object.keys(NAMES).filter(k => k !== 'news');
const INTRO = { research: 'The questions I work on.', publications: 'Papers, with links and BibTeX.', grants: 'Funded projects.', talks: 'Conference talks and seminars.', teaching: 'Courses I teach.', students: 'People I supervise, and the papers we wrote.', services: 'Work for the research community.', contact: 'The best ways to reach me.' };
const LINKS = { link: 'View', pdf: 'PDF', code: 'Code', slides: 'Slides', video: 'Video' };

let data;

const byDate = a => a.map((x, i) => [x, i]).sort((p, q) => String(q[0].when || '').localeCompare(String(p[0].when || '')) || p[1] - q[1]).map(p => p[0]);
const live = k => { const a = data[k].filter(x => x.show !== false); return k === 'research' || k === 'teaching' ? a : byDate(a); };
const nice = w => /^\d{4}-\d\d-\d\d$/.test(w || '') ? new Date(w + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : w || '';
function people(s) {
  return esc(s).split(esc(data.profile.name)).join(`<b>${esc(data.profile.name)}</b>`);
}
/* Formulas: $...$ inside a sentence, $$...$$ on its own line, \$ for a normal dollar sign */
const FORMULA = /\\\$|\$\$([\s\S]+?)\$\$|\$(?!\s)((?:[^$\\]|\\[\s\S])+?)\$(?!\d)/g;
function tex(s) {
  let out = '', last = 0;
  s = String(s ?? '');
  for (const m of s.matchAll(FORMULA)) {
    const code = m[1] ?? m[2];
    out += esc(s.slice(last, m.index));
    out += code === undefined ? '$' : window.katex && !/\s$/.test(m[2] || '') ? katex.renderToString(code.trim(), { displayMode: m[1] !== undefined, throwOnError: false }) : esc(m[0]);
    last = m.index + m[0].length;
  }
  return out + esc(s.slice(last));
}
/* Research stories: a topic with a story gets its own page, #read-title-of-the-topic */
const slug = x => 'read-' + String(x.title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const hasStory = x => (x.story || []).length > 0;
const file = s => /^(https?:\/\/|\/?images\/)/i.test(s || '') ? s : '';
const paras = s => String(s || '').replace(/\$\$[\s\S]+?\$\$/g, m => m.replace(/\n/g, ' ')).split(/\n+/).filter(t => t.trim()).map(t => `<p>${tex(t)}</p>`).join('');
const caption = b => b.caption ? `<figcaption>${tex(b.caption)}</figcaption>` : '';
const PARTS = {
  heading: b => `<h2>${tex(b.text)}</h2>`,
  text: b => paras(b.text),
  figure: b => file(b.image) ? `<figure><img src="${esc(b.image)}" alt="${esc(b.alt || b.caption)}" loading="lazy">${caption(b)}</figure>` : '',
  video: b => {
    const yt = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/.exec(b.video || '');
    if (yt) return `<figure><iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}" title="${esc(b.caption || 'Video')}" loading="lazy" allow="fullscreen; picture-in-picture; encrypted-media" allowfullscreen></iframe>${caption(b)}</figure>`;
    return file(b.video) ? `<figure><video src="${esc(b.video)}"${file(b.poster) ? ` poster="${esc(b.poster)}"` : ''} controls loop muted playsinline preload="metadata"></video>${caption(b)}</figure>` : '';
  },
  button: b => url(b.link) ? `<p class="go"><a class="btn" href="${esc(b.link)}">${esc(b.label || 'Open')}</a></p>` : ''
};
function story(x) {
  return `<article class="story"><p class="lead">${tex(x.text)}</p>${x.story.map(b => (PARTS[b._block] || (() => ''))(b)).join('')}<p class="back"><a href="#research">← All research</a></p></article>`;
}
function row(k, x) {
  const links = Object.keys(LINKS).filter(f => url(x[f])).map(f => `<a class="btn" href="${esc(x[f])}">${LINKS[f]}</a>`);
  const read = k === 'research' && hasStory(x) ? '#' + slug(x) : '';
  if (read) links.unshift(`<a class="btn" href="${read}">Read the story</a>`);
  if (k === 'publications') links.push(`<button type="button" class="btn" data-bib="${data.publications.indexOf(x)}">Copy BibTeX</button>`);
  const info = k === 'publications' ? [people(x.authors || ''), [x.venue, x.kind].filter(Boolean).map(esc).join(' · ')] : [k === 'research' ? tex(x.text) : esc(x.text), [x.role, x.org].filter(Boolean).map(esc).join(', ')];
  const papers = k === 'students' ? (x.papers || []).filter(p => p.title || url(p.link)) : [];
  const out = papers.length ? `<p><b>${papers.length > 1 ? 'Papers' : 'Paper'}</b></p><ul class="papers">${papers.map(p => `<li>${url(p.link) ? `<a href="${esc(p.link)}">${esc(p.title || p.link)}</a>` : esc(p.title)}</li>`).join('')}</ul>` : '';
  const left = esc(nice(x.when));
  return `<article class="row${left ? '' : ' nodate'}">${left ? `<div class="when">${left}</div>` : ''}<div><h3>${read ? `<a href="${read}">${esc(x.title)}</a>` : esc(x.title)}</h3>${info.filter(Boolean).map(t => `<p>${t}</p>`).join('')}${out}${links.length ? `<div class="acts">${links.join('')}</div>` : ''}</div></article>`;
}
const block = (title, k, list, more = '') => list.length ? `<section class="${k}">${title ? `<h2>${title}</h2>` : ''}${list.map(x => row(k, x)).join('')}${more}</section>` : '';
const photo = () => { const p = data.profile; return p.photo ? `<img src="${esc(p.photo)}" alt="${esc(p.name)}">` : ''; };
const mails = () => [data.profile.email, data.profile.email2].filter(Boolean).map(e => `<a href="mailto:${esc(e)}">${esc(e)}</a>`);
/* Publications: the dropdown that separates journals and conferences */
let kind = 'All';
const KINDS = { All: 'All publications', Journal: 'Journal papers', Conference: 'Conference papers', Preprint: 'Preprints' };
function publications() {
  const all = live('publications'), of = k => k === 'All' ? all : all.filter(x => x.kind === k);
  const list = of(kind), options = Object.keys(KINDS).filter(k => k !== 'Preprint' || of(k).length);
  return `<section class="publications"><label class="pick">Show <select id="kind">${options.map(k => `<option value="${k}"${k === kind ? ' selected' : ''}>${KINDS[k]} (${of(k).length})</option>`).join('')}</select></label>${list.map(x => row('publications', x)).join('') || `<p>No ${KINDS[kind].toLowerCase()} yet.</p>`}</section>`;
}
function contact() {
  const p = data.profile, out = [];
  if (mails().length) out.push(['Email', mails().join('<br>')]);
  for (const [k, n] of [['scholar', 'Google Scholar'], ['orcid', 'ORCID'], ['linkedin', 'LinkedIn'], ['github', 'GitHub']])
    if (url(p[k])) out.push([n, `<a href="${esc(p[k])}">${esc(p[k].replace(/^https?:\/\/(www\.)?/, ''))}</a>`]);
  return `<section><div class="about"><div>${out.map(([a, b]) => `<div class="row"><div class="when">${a}</div><div>${b}</div></div>`).join('')}</div>${photo()}</div></section>`;
}
function drawSite() {
  const p = data.profile, pages = PAGES.filter(k => live(k).length);
  let at = location.hash.slice(1);
  const topic = live('research').find(x => hasStory(x) && slug(x) === at);
  if (topic) at = 'research';
  if (at !== 'contact' && !pages.includes(at)) at = 'home';
  $('brand').textContent = p.name;
  $('copy').textContent = `© ${new Date().getFullYear()} ${p.name}`;
  $('footmail').innerHTML = mails().join('');
  $('nav').innerHTML = [['home', 'About'], ...pages.map(k => [k, NAMES[k]]), ['contact', 'Contact']]
    .map(([k, n]) => `<a href="#${k}"${k === at ? ' aria-current="page"' : ''} data-t="${n}">${n}</a>`).join('');
  const inner = at !== 'home';
  $('banner').classList.toggle('small', inner);
  $('hero').innerHTML = `<div class="intro">${photo()}<div><h1>${esc(p.name)}</h1>${p.zh ? `<p class="zh" lang="zh-Hant">${esc(p.zh)}</p>` : ''}<p class="role">${esc(p.role)}</p><p class="tag">${esc(p.tag)}</p>${pages.includes('publications') ? '<a class="btn main" href="#publications">Publications</a>' : ''}<a class="btn" href="#contact">Contact</a></div></div>`;
  if (inner) $('hero').innerHTML = `<h1>${NAMES[at] || 'Contact'}</h1><p class="tag">${INTRO[at]}</p>`;
  if (topic) $('hero').innerHTML = `<h1 class="long">${esc(topic.title)}</h1><p class="tag">${esc(topic.when ? 'Research, ' + topic.when : 'Research')}</p>`;
  document.title = topic ? `${topic.title} | ${p.name}` : inner ? `${NAMES[at] || 'Contact'} | ${p.name}` : p.name;
  window.setBg?.(p.bg);
  if (at === 'home') {
    const stars = live('publications').filter(x => x.star);
    $('page').innerHTML = `<section class="bio"><h2>Biography</h2>${String(p.bio || '').split(/\n+/).filter(t => t.trim()).map(t => `<p>${esc(t)}</p>`).join('')}</section>`
      + block('Latest news', 'news', live('news').slice(0, 5))
      + block('Highlighted publications', 'publications', stars, '<p class="more"><a href="#publications">All publications</a></p>');
  } else $('page').innerHTML = topic ? `<section>${story(topic)}</section>` : at === 'contact' ? contact() : at === 'publications' ? publications() : block('', at, live(at));
}
$('page').addEventListener('change', e => { if (e.target.id === 'kind') { kind = e.target.value; drawSite(); $('kind').focus(); } });
$('page').addEventListener('click', e => {
  const b = e.target.closest('[data-bib]'); if (!b) return;
  const x = data.publications[b.dataset.bib], j = x.kind === 'Journal';
  const id = (String(x.authors || '').split(',')[0].trim().split(' ').pop() + x.when).toLowerCase().replace(/[^a-z0-9]/g, '');
  copy(`@${j ? 'article' : x.kind === 'Preprint' ? 'misc' : 'inproceedings'}{${id},\n  title = {${x.title}},\n  author = {${String(x.authors || '').split(',').map(s => s.trim()).filter(Boolean).join(' and ')}},\n  ${j ? 'journal' : x.kind === 'Preprint' ? 'howpublished' : 'booktitle'} = {${x.venue}},\n  year = {${x.when}}\n}`, 'BibTeX copied.');
});
$('menu').onclick = () => $('menu').setAttribute('aria-expanded', $('nav').classList.toggle('open'));
addEventListener('hashchange', () => { $('nav').classList.remove('open'); $('menu').setAttribute('aria-expanded', false); if (data) drawSite(); scrollTo(0, 0); });


let timer;
function toast(text) { const t = $('toast'); t.textContent = text; t.hidden = false; clearTimeout(timer); timer = setTimeout(() => t.hidden = true, 3000); }
function copy(text, ok) { navigator.clipboard.writeText(text).then(() => toast(ok), () => toast('Your browser did not allow copying.')); }

function loadKatex() {
  const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'assets/katex/katex.min.css' });
  const js = Object.assign(document.createElement('script'), { src: 'assets/katex/katex.min.js' });
  document.head.append(css, js);
  return new Promise(done => { js.onload = js.onerror = done; });
}
const load = (k, empty) => fetch(`data/${k}.json`, { cache: 'no-cache' }).then(r => r.ok ? r.json() : empty).catch(() => empty).then(v => v || empty);
(async () => {
  const keys = Object.keys(NAMES), [profile, ...lists] = await Promise.all([load('profile', { name: 'Wahyu Adi Prabowo' }), ...keys.map(k => load(k, []))]);
  data = { profile };
  keys.forEach((k, i) => data[k] = lists[i]);
  if (JSON.stringify(data.research).includes('$')) await loadKatex();   // only when there is a formula
  drawSite();
})();
}
