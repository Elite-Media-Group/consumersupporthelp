'use strict';

const fs = require('node:fs');
const path = require('node:path');
const verticals = require('./verticals.cjs');
const dids = require('./dids.json');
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


function migratePestIntake(html, route) {
  const form = /<form\b[^>]*\bid="pc-lead-form"[^>]*>[\s\S]*?<\/form>/i;
  const hasForm = form.test(html);
  html = html.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, (tag, script) => {
    if (hasForm && script.includes('pc-lead-form') && script.includes('lead_form_complete')) return '';
    if (!script.includes('api.hsforms.com/')) return tag;
    if (!script.includes('pest_control_quote')) throw new Error('Unknown legacy intake at ' + route);
    return '';
  });
  if (html.includes('api.hsforms.com/')) throw new Error('Legacy pest lead endpoint remains at ' + route);
  if (hasForm) {
    if (!html.includes('id="form-error"') || !html.includes('id="call-now-panel"')) {
      throw new Error('Missing pest intake elements at ' + route);
    }
    html = html.replace(form, markup => {
      const submit = /<(?:button|input)\b(?=[^>]*\btype="submit")/i;
      if (!submit.test(markup)) throw new Error('Missing pest submit button at ' + route);
      const postForm = markup.replace(/^<form\b/i, '<form method="post" action="/.netlify/functions/pest-control-intake"');
      return postForm.replace(submit, match =>
        '<p><label><input type="checkbox" name="loop-consent" required> I agree that Consumer Support Help may contact me about this request. <a href="/privacy">Privacy policy</a></label></p>' + match);
    });
    html = html.replace('</body>', '<script defer src="/assets/pest-control-intake.js"></script></body>');
  }
  return html.replace(/<p>We never sell, share, or resell your contact information\.[\s\S]*?<\/p>/gi,
    '<p>Elite Media Group LLC operates Consumer Support Help as a referral service. If you submit a request, we use your contact details to respond. See our <a href="/privacy">privacy policy</a> for details about how information is handled.</p>');
}

let ssdiPages = 0;
function update(file, route, vertical) {
  let html = fs.readFileSync(file, 'utf8');
  if (vertical === 'pest-control') {
    html = migratePestIntake(html, route)
      .replace(/<a href="\/contact\/" class="btn-primary">Get Free Quotes<\/a>/g,
        '<a href="tel:' + dids['pest-control'] + '" class="btn-primary">Call about pest control</a>')
      .replace(/<a href="(\/pest-control\/[a-z-]+\/[a-z0-9-]+\/)">([^<]+)<\/a>/g,
        (anchor, target, label) => fs.existsSync(path.join(root, target, 'index.html')) ? anchor : label);
  }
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
  if (listing || excludedMarket) {
    html = html.replace(callTop, '').replace(callBottom, '');
  }
  if (vertical === 'ssdi' && !listing) {
    const target = 'href="tel:' + dids.ssdi + '"';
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
