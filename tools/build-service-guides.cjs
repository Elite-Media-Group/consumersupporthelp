const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const origin = 'https://consumersupporthelp.com';
const guides = {
  'kitchen-remodeling': {
    name: 'Kitchen Remodeling',
    heading: 'Kitchen remodeling: what to include in a contractor estimate',
    question: 'What should a kitchen remodel quote include?',
    answer: 'Start with the same project scope for every contractor. A cosmetic refresh, replacement of cabinets and counters, and a remodel that moves appliances, pipes or walls are different jobs. Ask for an itemized written estimate that specifies the materials, work to be performed, exclusions and expected timing.',
    steps: [
      'List cabinets, hardware, countertops, backsplash, fixtures, flooring and appliances to keep or replace.',
      'Mark proposed changes to the sink, range, island or ventilation; ask who coordinates qualified trades and any required permits and inspections.',
      'Identify demolition, removal, disposal, delivery, preparation and cleanup separately.',
    ],
    sections: [
      ['How to compare two written estimates', [
        'Check whether the bids cover the same layout and finishes. Ask which products are specified, which prices are allowances, what is excluded and how unavailable items or delayed deliveries affect the schedule.',
        'Confirm who buys the materials, how progress payments work and what happens if unexpected damage is found. Require written approval of extra work before it begins. A low total can be misleading when preparation or necessary trade work is excluded.',
      ]],
      ['Questions to ask before signing', [
        'Ask who manages subcontractors, permits and inspections; verify credentials required in your area and request evidence of insurance. Confirm the written warranty, start and completion estimates and the point of contact for changes. The FTC recommends comparing multiple written estimates and avoiding payment of the entire project price before work begins.',
        'Have appropriately qualified professionals assess structural, electrical, gas or plumbing changes. Check the requirements of your local permitting authority before approving work. Do not assume a contractor, quoted price or appointment is available at a particular address.',
      ]],
    ],
    source: ['FTC consumer guidance on hiring a contractor', 'https://consumer.ftc.gov/articles/how-avoid-home-improvement-scam'],
    related: [
      ['/plumbing', 'Compare plumbing repair estimates'],
      ['/electrical', 'What to ask an electrical contractor'],
      ['/flooring', 'Compare flooring installation quotes'],
    ],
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
    heading: 'Plumbing repair: when to call a plumber and how to compare estimates',
    question: 'What should I ask before hiring a plumber?',
    answer: 'Explain which fixture or room is affected, when the problem started and whether using other fixtures changes it. Ask how the diagnosis is billed and request an estimate for the same repair scope from each plumber. If flooding, sewage or water near electricity creates an immediate hazard, prioritize safety and seek appropriate emergency or qualified assistance.',
    steps: [
      'Note whether one fixture or several rooms are affected, whether damage is visible and whether the problem has happened before.',
      'Ask about diagnostic and after-hours charges, materials, access work, any required permits and cleanup.',
      'Confirm who restores opened walls or finishes and which work and parts the written warranty covers.',
    ],
    sections: [
      ['What information helps a plumber diagnose the problem?', [
        'When the area is safe, document the location and timing of the problem. For a suspected leak, EPA WaterSense suggests comparing water-meter readings during a period when no water is being used. An unexplained change may indicate leakage; it does not identify the source. Avoid opening walls or working around electricity yourself.',
      ]],
      ['What should a written plumbing estimate include?', [
        'Ask for the expected repair method, labor, parts, service-call charge and any necessary access work. Confirm whether the price covers a return visit, disposal, cleanup and restoration of finishes. Compare the same scope, not just the initial price.',
        'Ask which options address the cause of the problem and which are temporary measures. If the diagnosis is uncertain, understand which charges are authorized and require an updated written estimate before agreeing to additional work.',
      ]],
      ['Before authorizing a repair', [
        'Check applicable local contractor or trade credentials, insurance, anticipated scheduling and warranty terms. Keep the estimate, documentation and final invoice. If you rent, confirm with your property manager who has authority and responsibility to approve repairs.',
      ]],
    ],
    source: ['EPA WaterSense: finding household leaks', 'https://www.epa.gov/watersense/fix-leak-week'],
    references: [['FTC consumer guidance on hiring a contractor', 'https://consumer.ftc.gov/articles/how-avoid-home-improvement-scam']],
    related: [['/water-damage', 'Understand water damage restoration estimates']],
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
<h1>${escape(guide.heading || guide.name)}</h1>
<section><h2>${escape(guide.question)}</h2><p>${escape(guide.answer)}</p></section>
<section><h2>Before you request an estimate</h2><ul>${guide.steps.map(step => '<li>' + escape(step) + '</li>').join('')}</ul></section>
${(guide.sections || []).map(([heading, paragraphs]) => '<section><h2>' + escape(heading) + '</h2>' + paragraphs.map(text => '<p>' + escape(text) + '</p>').join('') + '</section>\n').join('')}<p><a href="${escape(guide.source[1])}">${escape(guide.source[0])}</a></p>${(guide.references || []).map(([label, href]) => '\n<p><a href="' + escape(href) + '">' + escape(label) + '</a></p>').join('')}${guide.related ? '\n<section><h2>Related home service guides</h2><ul>' + guide.related.map(([href, label]) => '<li><a href="' + escape(href) + '">' + escape(label) + '</a></li>').join('') + '</ul></section>\n<p>Prepared by Consumer Support Help. We provide information and referrals, not contractor services. Service availability varies by address and provider.</p>' : ''}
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
