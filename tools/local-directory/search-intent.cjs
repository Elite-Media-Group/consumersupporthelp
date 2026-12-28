'use strict';

const fs = require('node:fs');
const path = require('node:path');
const verticals = require('./verticals.cjs');
const researched = require('./city-research.json');
const root = path.resolve(__dirname, '../..');
const origin = 'https://consumersupporthelp.com';
const brand = 'Consumer Support Help';

// These descriptions name the decisions each guide actually covers.
const intent = {
  ssdi: ['SSDI Application Help', 'Start with the Social Security disability application checklist, then confirm the SSA office for your ZIP code and gather your work and treatment records.', 'SSDI application checklist'],
  aca: ['Health Insurance Marketplace', 'Find the official Marketplace for your state and compare health plans by ZIP code. Check your doctors, prescriptions, deductible and estimated costs before choosing.', 'Compare Marketplace plans'],
  medicare: ['Medicare Plan Comparison', 'Compare Medicare plans by ZIP code and confirm whether the plan covers your hospital, doctors and prescriptions. Check the exact facility and treating clinician separately.', 'Check Medicare networks and costs'],
  'final-expense': ['Burial & Final Expense Insurance', 'Compare itemized funeral costs with any benefits or savings you already have. When comparing burial insurance, check the benefit amount, premium and when full coverage begins.', 'Compare burial insurance and funeral costs'],
  'auto-insurance': ['Auto Insurance Quotes', 'Compare car insurance quotes with the same drivers, vehicles, garaging ZIP code, limits and deductibles. Ask for the total policy cost including payment fees.', 'Compare auto insurance quotes'],
  'home-insurance': ['Homeowners Insurance Quotes', 'Compare home insurance quotes for the same dwelling limit and deductibles. Check how each policy treats roof damage, flooding, water backup and replacement cost.', 'Compare homeowners insurance quotes'],
  'appliance-repair': ['Appliance Repair', 'Check the appliance recall and warranty status, then compare the diagnostic fee, repair warranty and total cost of repair with an installed replacement.', 'Compare appliance repair and replacement'],
  'bathroom-remodeling': ['Bathroom Remodeling', 'Compare bathroom remodel quotes for the same fixtures and layout. Ask who handles waterproofing, ventilation, permits and repairs to hidden damage.', 'Compare bathroom remodel quotes'],
  'kitchen-remodeling': ['Kitchen Remodeling', 'Compare kitchen remodel quotes for the same layout and materials. Ask who handles permits, appliance connections, ventilation and cleanup.', 'Compare kitchen remodel quotes'],
  electrical: ['Electrician Hiring Guide', 'Tell the electrician which circuit, panel or equipment needs attention. Compare written estimates for the same work, permit responsibility and any proposed panel upgrade.', 'Compare electrician estimates'],
  flooring: ['Flooring Installation', 'Compare flooring installation quotes for the same material and square footage. Ask how each estimate prices removal, subfloor prep, moisture testing and transitions.', 'Compare flooring installation estimates'],
  gutters: ['Gutter Installation', 'Compare gutter installation quotes using the same measured length, size and material. Get the downspout layout and discharge points in writing.', 'Compare gutter installation quotes'],
  hvac: ['HVAC Repair & Replacement', 'Ask for the heating or cooling diagnosis in writing. Compare repair and replacement costs, including equipment sizing, labor, controls and duct work.', 'Compare HVAC repair and replacement'],
  'pest-control': ['Pest Control Quotes & Inspections', 'Compare pest control quotes after the contractor identifies the pest and affected areas. Ask which inspection, treatment and follow-up visits are included.', 'Compare pest control quotes'],
  plumbing: ['Plumber Hiring Guide', 'Tell the plumber whether the leak, clog or loss of water affects one fixture or several. Compare diagnostic charges, the repair scope and cleanup before authorizing work.', 'Compare plumber estimates'],
  roofing: ['Roof Repair & Replacement', 'Ask for photos of the roof damage and compare repair versus replacement for the same roof sections. Check the flashing, decking and disposal line items.', 'Compare roof repair and replacement'],
  siding: ['Siding Repair & Replacement', 'Ask which sections of siding can be repaired, then compare the cost of a matching repair with replacement. Check moisture damage, trim and flashing in both bids.', 'Compare siding repair and replacement'],
  'water-damage': ['Water Damage Restoration', 'Document where the water appeared once the area is safe. Ask the restoration company to price drying and monitoring separately from demolition and reconstruction.', 'Compare water damage restoration scopes'],
  windows: ['Replacement Windows', 'Compare window quotes for the same openings, installation method and energy ratings. Ask how each installer prices flashing, trim and hidden frame repairs.', 'Compare replacement window quotes'],
  'home-security': ['Home Security Systems', 'Compare equipment and installation costs separately from monthly monitoring. Ask what happens if service is interrupted or you cancel, and who owns the equipment.', 'Compare home security systems']
};

const escape = value => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const areas = new Map();
for (const line of fs.readFileSync(path.join(__dirname,'places.tsv'),'utf8').trim().split('\n')) {
  const [state, city] = line.split('\t');
  areas.set(slug(state),state);
  areas.set(slug(state) + '/' + slug(city),city + ', ' + state);
}
function metadata(html, title, description) {
  return html.replace(/(<title>)[\s\S]*?(<\/title>)/i, (_,a,b) => a + escape(title) + b)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*"/i, (_,p) => p + escape(description) + '"')
    .replace(/(<meta\s+(?:property|name)="(?:og|twitter):title"\s+content=")[^"]*"/gi, (_,p) => p + escape(title) + '"')
    .replace(/(<meta\s+(?:property|name)="(?:og|twitter):description"\s+content=")[^"]*"/gi, (_,p) => p + escape(description) + '"');
}

function edit(file, transform) {
  const html = fs.readFileSync(file,'utf8');
  const updated = transform(html);
  if (updated === html) throw new Error('Expected search intent update in ' + file);
  fs.writeFileSync(file,updated);
}

const sitemap = fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
const published = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x => x[1].trim()));
const { updateLastmod } = require('./verified-lastmod.cjs');
const revisionDates = new Map();
function mark(route, date) {
  const url = origin + route;
  if (published.has(url) && (!revisionDates.has(url) || revisionDates.get(url) < date)) revisionDates.set(url, date);
}
const badges = new Map();
for (const [id, [term, answer, action]] of Object.entries(intent)) {
  // Search intent revision a2a40c1e (Dec 11); kitchen added in 398aef08 (Dec 16 UTC).
  const revision = id === 'kitchen-remodeling' ? '2026-12-16' : '2026-12-11';
  mark('/' + id, revision);
  mark('/' + id + '/', revision);
  // Directory hub official source links repaired in 33a44bbe (Dec 18).
  mark('/local-services/' + id + '/', '2026-12-18');
  mark('/local-services/' + id, '2026-12-18');
  const national = path.join(root,id + '.html');
  edit(national,html => {
    if (!/<title>[\s\S]+?<\/title>/i.test(html) || !html.includes('id="browse-local-service"')) {
      throw new Error('Missing national page markup for ' + id);
    }
    return metadata(html,term + ' | ' + brand,answer)
      .replace(/(<section\b[^>]*id="browse-local-service"[^>]*>\s*)<h2>[^<]+<\/h2>/,
        (_,p) => p + '<h2>' + escape(action) + ' by state or city</h2>');
  });
  edit(path.join(root,'local-services',id,'index.html'),html => {
    const title = term + ' by State & City | ' + brand;
    return metadata(html,title, 'Find state and city guides for ' + term.toLowerCase() + '. ' + answer)
      .replace(/<p class="service-guide-intro">[^<]*<\/p>/,
        '<p class="service-guide-intro">' + escape(answer) + '</p>');
  });

  let count = 0;
  for (const url of published) {
    if (!url.startsWith(origin + '/' + id + '/')) continue;
    const route = new URL(url).pathname;
    const parts = route.split('/').filter(Boolean);
    if (parts.length < 2 || parts.length > 3) continue;
    const place = areas.get(parts.slice(1).join('/'));
    if (!place || researched[route]) continue;
    const file = path.join(root,route,'index.html');
    if (!fs.existsSync(file)) continue;
    const html = fs.readFileSync(file,'utf8');
    if (!html.includes('class="service-guide-columns"') || !html.includes('class="service-guide-intro"')) continue;
    const title = term + ' in ' + place;
    const summary = term + ' in ' + place + '. ' + answer;
    const lead = /<p class="service-guide-intro">[^<]*<\/p>/;
    if (!lead.test(html)) continue;
    const updated = metadata(html,title + ' | ' + brand,summary)
      .replace(lead, '<p class="service-guide-intro" data-search-intent>' + escape(answer) + '</p>')
      .replace('<h2>What should I ask before I move forward?</h2>', '<h2>' + escape(action) + '</h2>')
      .replace('<h2>Make your comparison easier</h2>', '<h2>Details to check before deciding</h2>');
    fs.writeFileSync(file,updated);
    mark(route, revision);
    count++;
  }
  if (!count) throw new Error('No updated state or city guides for ' + id);
  badges.set(id,count);
}

const localDecisions = {
  '/plumbing/new-jersey/newark/': {
    title: 'Newark Plumber Guide: Water Leaks and Sewer Backups',
    description: 'Figure out who to call for a Newark leak or sewer backup. Compare the city’s guidance for a single fixture, a lowest-level backup or a possible service-line leak.',
    heading: 'When to call Newark Water and Sewer before hiring a plumber',
    paragraphs: [
      'Newark Water and Sewer asks residents to call if the lowest fixture in the building backs up or the backup continues even when nobody is using the plumbing. For a suspected underground service leak, ask the city to investigate where it starts before authorizing a repair.',
      'If the problem is limited to a single fixture, describe what is affected and whether it happens when other fixtures run. Ask the plumber to separate the diagnostic fee, proposed repair and cleanup in the estimate.'
    ],
    link: ['https://water.newarknj.gov/faq', 'Newark Water and Sewer guidance for leaks and backups']
  },
  '/plumbing/new-jersey/jersey-city/': {
    title: 'Jersey City Plumbing Guide: Sewer Emergencies and Repair Quotes',
    description: 'Find Jersey City’s separate sewer emergency and water issue contacts. Prepare the details a plumber needs to quote a drain or building plumbing repair.',
    heading: 'Use the Jersey City contact for the type of problem',
    paragraphs: [
      'The Jersey City Municipal Utilities Authority lists 201-432-1150 for emergency sewer issues and 1-800-575-4433 for water-related issues. Have the street address ready and explain whether you have a backup, a visible leak or a water-service problem.',
      'For a building repair, tell the plumber which floors and fixtures are affected and whether other units have the same problem. Ask who needs access to common areas and what the quote includes if the technician needs a second visit.'
    ],
    link: ['https://jcmua.com/contact-jcmua/', 'Jersey City Municipal Utilities Authority water and sewer contacts']
  },
  '/kitchen-remodeling/new-jersey/newark/': {
    title: 'Newark Kitchen Remodel Quotes and Permit Checklist',
    description: 'Compare Newark kitchen remodel quotes by scope. Check permit responsibility for layout, wiring, plumbing and ventilation with Newark’s Building Division.',
    heading: 'Before getting kitchen remodel quotes in Newark',
    paragraphs: [
      'Write down whether the sink, range or hood is moving. Give every bidder the same plan and ask them to separate cabinetry and finishes from electrical, plumbing and ventilation work.',
      'Newark’s Building Division issues permits and conducts inspections for renovation work. Ask the city about your exact scope before signing, then make the contract identify who applies, who pays the fees and who schedules inspections.'
    ],
    link: ['https://www.newarknj.gov/543/Building-Division---Office-of-Uniform-Co', 'Newark Building Division permit and inspection information']
  },
  '/final-expense/south-carolina/charleston/': {
    title: 'Charleston Final Expense Insurance and Funeral Cost Checklist',
    description: 'Prepare a funeral cost checklist for Charleston. Compare itemized prices, existing benefits and the terms of burial or final expense insurance.',
    heading: 'Ask for the same funeral prices before comparing coverage',
    paragraphs: [
      'Call two Charleston-area funeral providers with the same list of services. Specify whether you are pricing a direct cremation, burial or a service with visitation. Ask for the price of each item and whether cemetery or third-party charges are separate.',
      'Use the written estimates to calculate the gap after confirmed benefits and savings. If comparing insurance, request the exact premium, benefit amount and waiting-period terms in writing.'
    ],
    link: ['https://consumer.ftc.gov/consumer-alerts/2024/11/calling-funeral-home-about-prices-services', 'FTC guide to asking funeral homes for prices by phone']
  }
};

for (const [route, guide] of Object.entries(localDecisions)) {
  mark(route, '2026-12-18');
  if (!published.has(origin + route)) throw new Error('Local decision guide missing from sitemap: ' + route);
  edit(path.join(root, route, 'index.html'), html => {
    const intro = /<p class="service-guide-intro"[^>]*>[\s\S]*?<\/p>/i;
    const content = '<section class="service-guide-panel" id="local-decision"><h2>' +
      escape(guide.heading) + '</h2>' + guide.paragraphs.map(text => '<p>' + escape(text) + '</p>').join('') +
      '<p><a href="' + escape(guide.link[0]) + '">' + escape(guide.link[1]) + '</a></p></section>';
    if (!intro.test(html)) throw new Error('Missing introduction for ' + route);
    return metadata(html, guide.title + ' | ' + brand, guide.description)
      .replace(intro, match => match + content);
  });
}

mark('/pest-control/washington/seattle/', '2026-12-11');
edit(path.join(root,'pest-control/washington/seattle/index.html'), html => {
  const section = '<section class="section" id="seattle-termites"><div class="container"><h2>Are there termites in Seattle?</h2>' +
    '<p>Yes. Washington State University Extension identifies dampwood and subterranean termites in the region. Dampwood termites are associated with wet or decaying wood, so ask the inspector to check for moisture problems and identify the species before recommending treatment.</p>' +
    '<p>When comparing Seattle pest control quotes, ask whether the inspection fee is included, what the quote covers and when a follow-up visit is needed.</p>' +
    '<p><a href="https://pestsense.cahnrs.wsu.edu/fact-sheet/termites/">Washington State University Extension termite identification guide</a></p></div></section>';
  const anchor = '<section class="section"><div class="container"><h2>Seattle Pest Control FAQs</h2>';
  if (!html.includes(anchor)) throw new Error('Missing Seattle pest control FAQ anchor');
  return metadata(html, 'Seattle Pest Control Quotes & Termite Inspections | ' + brand,
    'Find out which termites occur around Seattle and what to ask before comparing pest control quotes, inspections and follow-up visits.')
    .replace(anchor,section + anchor);
});

mark('/', '2026-12-20'); // Newsletter form and consent repair.
edit(path.join(root,'index.html'),html => metadata(html,
  'Insurance, Benefits & Home Service Guides | ' + brand,
  'Find consumer guides by state and city. Compare insurance and coverage options, get help with benefits, and learn what to check before hiring home service contractors.')
  .replace('<h1>Get the Consumer Support Help You Need — Free</h1>', '<h1>Find help with insurance, benefits and home services</h1>'));

// City guides with a sourced local answer can send readers to the state and
// national guides for the general checklist, which is repeated there in full.
const localEvidence = /<(?:section|article)\b[^>]*\bdata-(?:local-evidence|nri-local|acs-local|cms-local|ssa-local|marketplace-local|city-research)(?=[\s=>])/i;
const sharedChecklist = /<article class="service-guide-panel">[\s\S]*?<\/article>/i;
let focusedCityGuides = 0;
for (const url of published) {
  const route = new URL(url).pathname;
  const [service, state, city, extra] = route.split('/').filter(Boolean);
  if (!Object.hasOwn(intent, service) || !city || extra || !areas.has(state + '/' + city)) continue;

  const file = path.join(root, route, 'index.html');
  const html = fs.readFileSync(file, 'utf8');
  const checklist = html.match(sharedChecklist)?.[0];
  // Bespoke pages and guides without sourced local answers keep their copy.
  if (!checklist || !localEvidence.test(html)) continue;
  if (/<form\b|href=["']tel:|data-service-call/i.test(checklist) ||
      !html.includes('href="/' + service + '/' + state + '/"') ||
      !html.includes('href="/' + service + '"')) {
    throw new Error('Cannot remove repeated checklist without preserving actions and guides: ' + route);
  }
  fs.writeFileSync(file, html.replace(sharedChecklist, ''));
  mark(route, '2026-12-18'); // Sourced local answer revision 678c1314.
  focusedCityGuides++;
}
console.log('Removed the repeated service checklist from ' + focusedCityGuides + ' sourced city guides.');

if (Object.keys(intent).length !== Object.keys(verticals).length) throw new Error('Incomplete search intent coverage');
console.log('Updated search intent on ' + [...badges.values()].reduce((a,b) => a+b,0) + ' state and city guides across ' + badges.size + ' verticals, plus national and directory pages.');
console.log(JSON.stringify(Object.fromEntries(badges)));

// The pest intake and consent correction (97ca1f3f, d4802afb) materially changed those pages.
for (const url of published) {
  const route = new URL(url).pathname;
  if (route.startsWith('/kitchen-remodeling/')) mark(route, '2026-12-16');
  if (route === '/pest-control' || route.startsWith('/pest-control/')) {
    const file = route === '/pest-control' ? path.join(root, 'pest-control.html') : path.join(root, route, 'index.html');
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8').includes('id="pc-lead-form"')) mark(route, '2026-12-18');
  }
}
// Controlled AEO pilot: exactly ten existing canonical pages, ten untouched controls.
const aeoPilot = require('./aeo-pilot.cjs');
for (const row of aeoPilot.rows) {
  if (!published.has(origin + row.route) || !published.has(origin + row.control)) throw Error('AEO cohort route not published: ' + row.route);
  edit(path.join(root, row.route, 'index.html'), html => {
    if ((html.match(/<\/main>/gi) || []).length !== 1 || html.includes('id="aeo-local-answer"')) throw Error('AEO pilot anchor invalid: '+row.route);
    return html.replace(/<\/main>/i, '<div class="container">'+aeoPilot.render(row.route, 'section')+'</div></main>');
  });
  mark(row.route, aeoPilot.date);
  const control = fs.readFileSync(path.join(root, row.control, 'index.html'), 'utf8');
  if (control.includes('id="aeo-local-answer"')) throw Error('AEO control modified: '+row.control);
}
console.log('AEO pilot: 10 enhanced pages and 10 unchanged controls verified.');

const revised = updateLastmod(sitemap, revisionDates);
fs.writeFileSync(path.join(root,'sitemap.xml'), revised.xml);
console.log('Updated ' + revised.updated + ' sitemap dates tied to verified content revisions; URL membership unchanged.');
