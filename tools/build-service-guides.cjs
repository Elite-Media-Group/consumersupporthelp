const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const origin = 'https://consumersupporthelp.com';
const guides = {
  'kitchen-remodeling': {
    name: 'Kitchen Remodeling',
    question: 'What should a kitchen remodel quote include?',
    answer: 'Compare quotes for the same layout, cabinets, countertops and appliances. Ask each contractor to itemize demolition, electrical and plumbing changes, ventilation, permits and cleanup.',
    steps: ['Mark fixtures and appliances that will move.', 'Compare material allowances and lead times.', 'Ask how unforeseen repairs and changes are priced and approved.'],
    source: ['FTC guidance on hiring a contractor', 'https://consumer.ftc.gov/features/pass-it-on/home-repair-scams'],
  },
  'appliance-repair': {
    name: 'Appliance Repair',
    question: 'Should I repair or replace a broken appliance?',
    answer: 'Check recalls and warranty coverage first. Then compare the total repair estimate with the delivered, installed cost of an equivalent replacement. Include removal, parts availability and any recurring problems.',
    steps: ['Have the make, model, approximate age and error code ready.', 'Ask whether the diagnostic fee applies to the repair and whether parts and labor carry separate warranties.', 'Ask whether the estimate includes a return visit if the part must be ordered.'],
    source: ['U.S. Consumer Product Safety Commission recalls', 'https://www.cpsc.gov/Recalls'],
  },
  electrical: {
    name: 'Electrical Services',
    question: 'What should an electrical contractor quote include?',
    answer: 'Ask for a written scope covering the circuits or equipment involved, materials, permits, inspection and cleanup. Confirm who pulls the permit and how changes to the work are approved.',
    steps: ['Describe which rooms or equipment are affected and when the problem started.', 'Confirm the contractor’s licensing and insurance with the relevant authority.', 'Ask which repairs are included and whether the quote assumes existing wiring can be reused.'],
    source: ['Electrical Safety Foundation International', 'https://www.esfi.org/'],
  },
  flooring: {
    name: 'Flooring Installation',
    question: 'How do I compare flooring installation estimates?',
    answer: 'Compare the same flooring area, material and preparation. Ask for separate prices for removal, subfloor work, moisture testing, transitions, trim and disposal.',
    steps: ['List each room, floor level and the surface already installed.', 'Ask how the installer will assess the subfloor and what extra work would cost.', 'Confirm who handles furniture, doors and trim and what the installation warranty covers.'],
    source: ['EPA guidance for repairs involving lead paint', 'https://www.epa.gov/lead/lead-renovation-repair-and-painting-program'],
  },
  plumbing: {
    name: 'Plumbing Services',
    question: 'What should I ask before hiring a plumber?',
    answer: 'Describe the affected fixture or area and ask how diagnosis is billed. Request an estimate that separates parts, labor, access work and any required permit.',
    steps: ['Tell the plumber whether one fixture or multiple rooms are affected.', 'Ask about after-hours charges, access and who repairs walls or finishes opened to reach a pipe.', 'Confirm which parts and work are covered by the warranty.'],
    source: ['EPA WaterSense', 'https://www.epa.gov/watersense'],
  },
  siding: {
    name: 'Siding Repair and Replacement',
    question: 'Should I repair or replace damaged siding?',
    answer: 'Ask a contractor whether the damage is isolated or whether moisture has reached the wall assembly. Compare the cost of matching and repairing the affected area with the scope of a replacement.',
    steps: ['Ask the contractor to identify the damaged areas and document what is visible underneath.', 'Compare removal, disposal, flashing, trim and any wall repairs across estimates.', 'Check how the written warranty treats materials, installation and water intrusion.'],
    source: ['EPA guidance for repairs involving lead paint', 'https://www.epa.gov/lead/lead-renovation-repair-and-painting-program'],
  },
};
const escape = value => value.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

for (const [slug, guide] of Object.entries(guides)) {
  const url = origin + '/' + slug;
  const title = guide.name + ' | Consumer Support Help';
  const schema = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'WebPage', url, name: title, description: guide.answer,
  }).replaceAll('<', '\\u003c');
  fs.writeFileSync(path.join(root, slug + '.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<script async src="https://www.googletagmanager.com/gtag/js?id=G-M3FTEYNNQ0"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-M3FTEYNNQ0');</script>
<title>${escape(title)}</title><meta name="description" content="${escape(guide.answer)}">
<link rel="canonical" href="${url}"><link rel="stylesheet" href="/assets/style.css">
<script type="application/ld+json">${schema}</script></head><body>
<div id="site-header"></div><main class="container" style="max-width:780px;padding-block:3rem">
<nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/home-services">Home Services</a></nav>
<h1>${escape(guide.name)}</h1>
<section><h2>${escape(guide.question)}</h2><p>${escape(guide.answer)}</p></section>
<section><h2>Before you request an estimate</h2><ul>${guide.steps.map(step => '<li>' + escape(step) + '</li>').join('')}</ul></section>
<p><a href="${guide.source[1]}">${escape(guide.source[0])}</a></p>
<p><a href="/home-services">Browse all home services</a></p>
</main><div id="site-footer"></div><script defer src="/assets/script.js"></script></body></html>
`);
}

const sitemap = path.join(root, 'sitemap.xml');
let xml = fs.readFileSync(sitemap, 'utf8');
const entries = Object.keys(guides).map(slug => origin + '/' + slug)
  .filter(url => !xml.includes('<loc>' + url + '</loc>'))
  .map(url => '  <url><loc>' + url + '</loc><lastmod>2026-12-10</lastmod></url>');
if (entries.length) {
  xml = xml.replace('</urlset>', entries.join('\n') + '\n</urlset>');
  fs.writeFileSync(sitemap, xml);
}
