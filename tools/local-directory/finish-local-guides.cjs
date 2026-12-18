'use strict';

const fs = require('node:fs');
const path = require('node:path');
const verticals = require('./verticals.cjs');
const { render, profile, esc } = require('./remaining-guide-content.cjs');
const root = path.resolve(__dirname, '../..');
const origin = 'https://consumersupporthelp.com';
const sitemapFile = path.join(root, 'sitemap.xml');
const sitemap = fs.readFileSync(sitemapFile, 'utf8');
const current = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1].trim()));
const entries = [];
const remaining = [];
const counts = {};
const noindex = /<meta name="robots" content="noindex,follow">/i;
const qualified = new Set();
const marker = /<article class="service-guide-panel">/;
const slug = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const areas = new Map();
for (const line of fs.readFileSync(path.join(__dirname, 'places.tsv'), 'utf8').trim().split('\n')) {
  const [state, place] = line.split('\t');
  areas.set(slug(state), state);
  areas.set(slug(state) + '/' + slug(place), place + ', ' + state);
}
if (areas.size !== 550 || Object.keys(profile).length !== areas.size) throw new Error('Incomplete Census profile mapping');

function publish(file, html, route, content, description) {
  if (!noindex.test(html) || !html.includes('href="' + origin + route + '"') || current.has(origin + route)) {
    throw new Error('Unexpected search directives at ' + route);
  }
  fs.writeFileSync(file, content.replace(noindex, '')
    .replace(/(<meta name="description" content=")[^"]*"/, (_, prefix) => prefix + esc(description) + '"'));
  entries.push('  <url><loc>' + origin + route + '</loc><lastmod>2026-12-11</lastmod></url>');
  qualified.add(route);
}

for (const vertical of Object.keys(verticals)) {
  for (const [key, area] of areas) {
    const route = '/' + vertical + '/' + key + '/';
    if (current.has(origin + route)) continue;
    const file = path.join(root, route, 'index.html');
    const html = fs.readFileSync(file, 'utf8');
    if (!noindex.test(html)) {
      remaining.push({ route, reason: 'Review existing search directives before changing the sitemap' });
      continue;
    }
    if (!marker.test(html)) {
      remaining.push({ route, reason: 'Existing page uses a separate template' });
      continue;
    }
    const guide = render(vertical, key, area);
    if (!guide) {
      remaining.push({ route, reason: 'No verified record for this service and area' });
      continue;
    }
    publish(file, html, route, html.replace(marker, () => '<section class="service-guide-panel" data-local-evidence>' +
      guide.html + '</section><article class="service-guide-panel">'), verticals[vertical][0] + ' in ' + area + '. ' + guide.question);
    counts[vertical] = (counts[vertical] || 0) + 1;
  }

  const route = '/local-services/' + vertical + '/';
  if (current.has(origin + route)) continue;
  const file = path.join(root, route, 'index.html');
  const html = fs.readFileSync(file, 'utf8');
  const sourceUrl = new URL(verticals[vertical][5]);
  if (sourceUrl.protocol !== 'https:') throw new Error('Invalid guide source: ' + vertical);
  const overview = '<section class="service-guide-panel" data-local-evidence><h2>Choose your state to compare local options</h2><p>' +
    esc(verticals[vertical][2]) + '</p><p>Open your state guide to see its checklist and choose a city or community. ' +
    'Use your address when confirming requirements or availability.</p><p><a href="' + esc(sourceUrl.href) + '">' +
    esc(sourceUrl.hostname) + '</a></p></section>';
  const target = '<div class="service-guide-wrap service-guide-content">';
  if (!html.includes(target)) throw new Error('Missing directory content anchor at ' + route);
  publish(file, html, route, html.replace(target, target + overview), 'Find ' + verticals[vertical][0] +
    ' guides by state and city, compare local considerations and find official resources.');
  counts.directory = (counts.directory || 0) + 1;
}
fs.writeFileSync(sitemapFile, sitemap.replace('</urlset>', entries.join('\n') + '\n</urlset>'));
console.log('Validated ' + qualified.size + ' additional sitemap guides.');
console.log(JSON.stringify({ adds: counts, remaining }));
