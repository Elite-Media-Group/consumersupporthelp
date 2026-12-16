'use strict';

const fs = require('node:fs');
const path = require('node:path');
const verticals = require('./verticals.cjs');
const { excluded } = require('../home-security/coverage.json');
const root = path.resolve(__dirname, '../..');
const sitemap = path.join(root, 'sitemap.xml');
const origin = 'https://consumersupporthelp.com';
const hideFromSearch = new Set();
const cityResearch = require('./city-research.json');
const keptLocal = new Set(['/windows/maine/', ...Object.keys(cityResearch)]);
const tracked = '<script defer src="/assets/service-search-measurement.js"></script>';
const editorial = '<p class="service-guide-note">Prepared by Consumer Support Help using the public sources linked on this page. <a href="/editorial-standards/">How we research guides</a></p>';
const callTop = /<div\b[^>]*data-service-call="top"[^>]*>[\s\S]*?<\/div>/i;
const callBottom = /<section\b[^>]*data-service-call="bottom"[^>]*>[\s\S]*?<\/section>/i;
const robots = /<meta\b(?=[^>]*\bname=["']robots["'])[^>]*>/gi;
const canonical = /<link\b(?=[^>]*\brel=["']canonical["'])[^>]*>/i;

let ssdiPages = 0;
function update(file, route, vertical) {
  let html = fs.readFileSync(file, 'utf8');
  const segments = route.split('/').filter(Boolean);
  const isGeo = segments.length >= 2 && segments[0] === vertical;
  const generated = isGeo && html.includes('class="service-guide-columns"');
  if (cityResearch[route] && !html.includes('data-city-research')) throw new Error('Missing researched content: ' + route);
  const listing = segments[0] === 'local-services' && segments.length > 1;
  const excludedMarket = vertical === 'home-security' && isGeo && excluded.some(state =>
    state.toLowerCase().replaceAll(' ', '-') === segments[1]);
  if ((generated && !keptLocal.has(route)) || listing) {
    hideFromSearch.add(origin + route);
    html = html.replace(robots, '').replace('</head>', '<meta name="robots" content="noindex,follow"></head>');
  }
  // Kitchen Remodeling and SSDI have dedicated numbers for both national and local guides.
  if ((generated || listing || excludedMarket) && vertical !== 'kitchen-remodeling' && vertical !== 'ssdi') {
    html = html.replace(callTop, '').replace(callBottom, '');
  }
  if (vertical === 'ssdi') {
    const target = 'href="tel:' + require('./dids.json').ssdi + '"';
    if (html.split(target).length < 3) throw new Error('Missing SSDI call actions: ' + route);
    ssdiPages++;
  }
  if (excludedMarket) {
    html = html.replace('</h1>', '$&<p>The callback program does not cover this state. Use the resources below to research options for your address.</p>');
  }
  if (vertical === 'home-insurance' && isGeo && canonical.test(html)) {
    html = html.replace(canonical, '<link rel="canonical" href="' + origin + route + '">');
  }
  if (generated || (isGeo && canonical.test(html))) {
    html = html.replace('</main>', editorial + '</main>');
  }
  if (!html.includes(tracked) && /href="tel:\d+"/.test(html)) html = html.replace('</body>', tracked + '</body>');
  fs.writeFileSync(file, html);
}

function walk(directory, route, vertical) {
  if (!fs.existsSync(directory)) return;
  for (const entry of fs.readdirSync(directory, { withFileTypes:true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(file, route + entry.name + '/', vertical);
    else if (entry.name === 'index.html') update(file, route, vertical);
  }
}
for (const vertical of Object.keys(verticals)) {
  const national = path.join(root, vertical + '.html');
  if (fs.existsSync(national)) update(national, '/' + vertical, vertical);
  walk(path.join(root, vertical), '/' + vertical + '/', vertical);
  walk(path.join(root, 'local-services', vertical), '/local-services/' + vertical + '/', vertical);
}
const header = path.join(root, 'header.html');
fs.writeFileSync(header, fs.readFileSync(header, 'utf8').replaceAll('href="/home-insurance/"', 'href="/home-insurance"'));
hideFromSearch.add(origin + '/home-insurance/');
const xml = fs.readFileSync(sitemap, 'utf8')
  .replace(/\s*<url>\s*<loc>([^<]+)<\/loc>[\s\S]*?<\/url>/g, (entry, url) => hideFromSearch.has(url) ? '' : entry)
  .replace('</urlset>', '  <url><loc>' + origin + '/editorial-standards/</loc></url>\n</urlset>');
fs.writeFileSync(sitemap, xml);
console.log('Search eligibility checked. ' + (hideFromSearch.size - 1) + ' directory URLs remain browseable with noindex.');

console.log('Verified SSDI buttons on ' + ssdiPages + ' pages.');
