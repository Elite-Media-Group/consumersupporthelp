'use strict';

const profile = require('./local-profile.json');
const records = require('./local-area-records.json');
const fmt = new Intl.NumberFormat('en-US');
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link = (url, label) => '<a href="' + esc(url) + '">' + esc(label) + '</a>';
const list = items => '<ul>' + items.map(item => '<li>' + item + '</li>').join('') + '</ul>';
const source = (url, label) => '<p class="service-guide-note">Source · ' + link(url, label) + '</p>';
const censusUrl = (table, geo) => 'https://data.census.gov/table/ACSDT5Y2024.' + table + '?g=' + geo;
const numbered = (value, label) => '<strong>' + fmt.format(value) + '</strong> ' + label;
const wrap = (question, answer, action, sources) => ({
  question, html: '<h2>' + esc(question) + '</h2>' + answer + '<h3>What to do next</h3>' + action + sources
});
const p = text => '<p>' + text + '</p>';
const ns = {
  faa: 'https://www.nhtsa.gov/file-downloads?p=nhtsa%2Fdownloads%2FFARS%2F2024%2FNational%2F',
  va: 'https://www.va.gov/burials-memorials/eligibility/',
  ftc: 'https://consumer.ftc.gov/articles/ftc-funeral-rule',
  ssa: 'https://www.ssa.gov/policy/docs/statcomps/oasdi_sc/index.html',
  nri: 'https://services.arcgis.com/XG15cJAlne2vxtgt/arcgis/rest/services/National_Risk_Index_Counties/FeatureServer/0'
};
const fuels = ['utility gas', 'bottled or tank gas', 'electricity', 'fuel oil or kerosene', 'coal', 'wood', 'solar energy', 'other fuel', 'no heating fuel'];
const hazardLabels = ['hail', 'strong wind', 'inland flooding', 'coastal flooding', 'hurricanes', 'wildfire', 'winter weather'];
const hazards = {roofing:[0,1,4], gutters:[2,6], siding:[0,1,4,5], 'water-damage':[2,3,4], 'home-insurance':[0,1,2,3,4,5]};
const hazardActions = {
  roofing: 'Compare bids for the same roof sections. Have each contractor identify wind fastening, edge flashing and any decking work separately. If hail damage is visible, request marked photos and the proposed product’s impact rating.',
  gutters: 'Have the contractor mark each outlet and explain how runoff will leave the property. If your lot collects water near the foundation, ask for the discharge correction as a separate line item.',
  siding: 'Ask for the proposed fastening and flashing details at windows, corners and roof intersections. For a spot repair, have the contractor identify matching material and how they will inspect the wall behind it.',
  'water-damage': 'Tell the restoration company where water first appeared and when you saw it. Ask for the drying plan, how moisture readings will be recorded, and which demolition or reconstruction items cost extra.',
  'home-insurance': 'Ask what deductible applies to wind or hail, how the roof is valued, and whether the quote excludes flooding or water backup. Have the insurer identify the terms in the actual policy documents.'
};

function render(vertical, key, area) {
  const [stateKey, city] = key.split('/');
  const [id, rent, multi, older, veryOld, veterans, vehicles, uninsured, fuel] = profile[key];
  const state = profile[stateKey];
  const record = records[key];
  const counties = city ? record[1] : [];
  const scope = id.startsWith('050') ? 'East Baton Rouge Parish' : area;
  const inArea = 'in ' + esc(scope);
  const census = (table, label) => source(censusUrl(table,id), '2020–2024 ACS · ' + label);
  const context = (value, index, label) => p('The U.S. Census Bureau estimates that ' + '<strong>' + fmt.format(value) + '%</strong> of ' + label +
    ' ' + inArea + '. ' + (city ? 'The statewide estimate was ' + state[index] + '%.' : 'Use the figure as context for comparing the options below.'));
  const byTenure = context(rent, 1, 'occupied homes were renter-occupied');
  const byStructure = context(multi, 2, 'housing units were in buildings with two or more units');
  const byAge = context(older, 3, 'homes were built before 1970');
  const steps = (...steps) => list(steps.map(esc));

  if (hazards[vertical]) {
    if (!counties.length || counties.some(row => !row[3])) return null;
    const items = counties.map(([name, , , values]) => '<strong>' + esc(name) + '</strong> · ' +
      hazards[vertical].map(i => hazardLabels[i] + ' (' + esc(values[i] || 'unrated') + ')').join(', '));
    const flood = ['water-damage','home-insurance','gutters'].includes(vertical) ?
      p('For the flood zone at an individual address, check the ' + link('https://msc.fema.gov/portal/home', 'FEMA Flood Map Service Center') + '.') : '';
    return wrap('Which local hazards should I bring up when comparing options?',
      p('FEMA reports the following ratings for the county or counties serving this area. An area rating does not determine the risk at your property.') + list(items),
      p(hazardActions[vertical]) + flood, source(ns.nri, 'FEMA National Risk Index · December 2025'));
  }

  switch (vertical) {
    case 'appliance-repair':
      return wrap('Who should schedule appliance repair at my address?', byTenure + byStructure,
        steps(rent >= state[1] && rent >= 30 ?
          'If the appliance came with your rental, open a maintenance request with the owner or property manager before hiring a technician. Confirm who approves and pays for the visit.' :
          'If you own the appliance, photograph its model and serial label and check warranty or recall coverage before booking a service call.',
        multi >= 25 ? 'If the unit is in a shared building, confirm entry instructions and whether the building must arrange any shutoff.' :
          'For a freestanding appliance, identify the power, water or fuel connection and confirm whether disconnect and reinstall are part of the quote.',
        'Get the diagnostic fee, parts and labor warranty, and price if the technician makes a second trip in writing.'),
        census('B25003','housing tenure') + census('B25024','units in structure') + source('https://www.cpsc.gov/Recalls','CPSC recall lookup'));
    case 'kitchen-remodeling':
      return wrap('What should a kitchen remodel estimate account for?', byAge + byStructure,
        steps(older >= 30 ? 'Ask how the contractor will document and price wiring or plumbing issues uncovered during demolition.' :
          'Specify which appliances and fixtures stay in place before asking for prices.',
        multi >= 25 ? 'Confirm building approvals, work hours and shared utility shutoffs before work starts.' :
          'Ask how the contractor will protect adjacent rooms and handle debris removal.',
        'Compare cabinet and countertop allowances, ventilation, permit responsibility and appliance connections.'),
        census('B25034','year structure built') + census('B25024','units in structure'));
    case 'bathroom-remodeling':
      return wrap('What should a bathroom remodel estimate account for?', byAge + byStructure,
        steps(older >= 30 ? 'For an older bathroom, have the bidder separate the base scope from hidden water damage, deteriorated plumbing and subfloor repairs. Ask who documents conditions after demolition.' :
          'Confirm which fixtures stay in their current locations. Ask bidders to show the price of relocating each drain or vent separately.',
        multi >= 25 ? 'For work in a multifamily building, confirm who approves shared-wall access, shutoffs and the work schedule.' :
          'In a detached home, ask the bidder to identify the fan exhaust route and where workers will access plumbing under the bathroom.',
        'Have each bidder specify shower waterproofing, ventilation, permit responsibility and which surfaces are finished.'),
        census('B25034','year structure built') + census('B25024','units in structure'));
    case 'flooring':
      return wrap('Which flooring prep costs should I ask about?', byAge + byStructure,
        steps(older >= 35 ? 'Have the installer price a subfloor inspection and explain how unevenness, damaged boards or old flooring will be handled before installation.' :
          'Ask how the installer will verify flatness and moisture before choosing an underlayment or adhesive.',
        multi >= 25 ? 'If the property shares floors or ceilings, get any association or lease requirements for sound-rated underlayment in writing before accepting a bid.' :
          'For slab or below-grade rooms, have the installer document moisture testing and whether the product warranty covers that location.',
        'Request separate prices for removal, preparation, transitions, trim, moving furniture and disposal.'),
        census('B25034','year structure built') + census('B25024','units in structure'));
    case 'plumbing':
      return wrap('How do I prepare for a plumber’s visit?', byAge + byStructure,
        steps(older >= 30 ? 'For an older home, ask the plumber to identify the actual pipe material and visible repairs before quoting replacement. Construction year alone cannot identify the piping.' :
          'Describe whether symptoms affect one fixture, several rooms or the whole home. Have the plumber explain how they will isolate the problem before replacing any pipe.',
        multi >= 25 ? 'In a shared building, identify whether your unit or the building controls the shutoff and notify the property manager before scheduling work that might affect other units.' :
          'Show the plumber where the main water shutoff is and flag any crawl-space or slab access restrictions.',
        'Compare the inspection fee, repair limits, permit responsibility and restoration of opened walls or floors.'),
        census('B25034','year structure built') + census('B25024','units in structure') + source('https://www.epa.gov/watersense','EPA WaterSense'));
    case 'pest-control':
      return wrap('Should a pest inspection include adjoining units?', byStructure + byTenure,
        steps(multi >= 25 ? 'If the property shares walls or utility chases, ask who will coordinate inspection of adjoining units and how repeat activity will be tracked.' :
          'Request an inspection of exterior entry points, attached garages and utility penetrations as applicable. Ask which repairs can reduce repeat service.',
        'Ask the contractor to identify the pest and explain why the proposed treatment fits the location. Get preparation and follow-up instructions in writing.',
        'Check the applicable credentials with your state’s pesticide regulatory agency.'),
        census('B25024','units in structure') + census('B25003','housing tenure') + source('https://www.epa.gov/pesticide-worker-safety/how-get-certified-pesticide-applicator','EPA state certifying agency directory'));
    case 'home-security':
      return wrap('Which installation and monitoring terms matter for my home?', byTenure + byStructure,
        steps(rent >= 30 ? 'Before ordering equipment, check your lease for camera placement and permanent mounting restrictions. For a portable system, confirm whether it can move and what happens to monitoring charges.' :
          'Ask for a device-by-device scope and confirm who owns installed equipment. Compare the cost of equipment and the monitoring term separately.',
        multi >= 25 ? 'For a unit in a shared building, review how notifications and access are handled by building management and avoid assuming that equipment can cover common areas.' :
          'For a detached home, have the installer show how the proposed equipment covers entries and what still works if your internet goes down.',
        'Ask your local government whether an alarm registration or permit applies at your service address.'),
        census('B25003','housing tenure') + census('B25024','units in structure'));
    case 'auto-insurance': {
      if (city && !counties.length) return null;
      const counts = city ? list(counties.map(([name,n]) => esc(name) + ' · ' + numbered(n,'fatal crashes recorded'))) :
        p('NHTSA recorded ' + numbered(record[0], 'fatal crashes') + ' ' + inArea + ' in 2024.');
      return wrap('What should I compare on auto insurance quotes?', p('These are 2024 fatal crash records for the ' + (city ? 'counties associated with this area' : 'state') +
        '. They do not show all crashes or predict your premium.') + counts +
        context(vehicles, 6, 'households had two or more vehicles available'),
        steps(vehicles >= 50 ? 'If you insure multiple cars, ask for the per-vehicle price and deductible on the same policy, including how drivers and mileage are assigned.' :
          'Ask carriers to use the same household drivers, garaging address, mileage and vehicle use. Include delivery or rideshare use if it applies.',
        'Compare liability, uninsured motorist, comprehensive and collision terms on the same basis. Ask the carrier to show which coverage the state requires.'),
        source(ns.faa,'NHTSA Fatality Analysis Reporting System · 2024 national file') + census('B08201','household vehicle availability'));
    }
    case 'final-expense': {
      const facilities = records[stateKey][1];
      const va = facilities.length ?
        p('VA national cemetery directory entries in this state include:') + list(facilities.map(([name,url]) => link(url,name))) :
        p('Use the ' + link('https://www.cem.va.gov/find-cemetery/', 'VA cemetery finder') + ' to check national and grant-funded options in your area.');
      return wrap('How can I estimate the funeral expenses my household would pay?',
        p('Start with itemized prices for the arrangement you actually want. Keep funeral home, cemetery, transportation and memorial costs separate. ' +
        'If you are comparing insurance, subtract only benefits or savings you have verified.') +
        p('The Census Bureau estimates that ' + numbered(veterans,'civilian veterans live') + ' ' + inArea +
        '. If the person served, check VA burial eligibility before pricing expenses out of pocket.') + va,
        steps('Request the same selections from each provider, such as direct cremation, immediate burial or a service with visitation. Ask which cemetery or third-party charges are outside the funeral home quote.',
        'For an insurance quote, compare the face amount, premium, effective date, exclusions and any period when the full benefit is unavailable.'),
        source(ns.ftc,'FTC Funeral Rule') + source(ns.va,'VA burial eligibility') + census('B21001','veteran status'));
    }
    case 'ssdi': {
      const usable = counties.filter(row => Number.isInteger(row[2]));
      if (!usable.length) return null;
      return wrap('Where can I get help filing for SSDI?', p('Use the ' +
        link('https://www.ssa.gov/locator/','SSA office locator') + ' with your home ZIP code. SSA’s December 2025 data records the following disabled workers in current-payment status in the surrounding area.') +
        list(usable.map(([name,,n]) => esc(name) + ' · ' + numbered(n,'disabled-worker beneficiaries'))),
        steps('Start with SSA’s federal disability application. Gather a recent work history, provider contact information and treatment dates before contacting the office.',
        'If you have an open case, bring the latest notice so SSA can identify the request, due date or next action for your claim.'),
        source(ns.ssa,'SSA OASDI Beneficiaries by State and County · December 2025'));
    }
    case 'medicare': {
      const hospitals = record[2];
      if (!hospitals.length) return null;
      const names = counties.map(row => row[0]).join(', ');
      const facilityArea = record[0] ? 'the nearby city of ' + esc(record[0]) :
        'the county or counties associated with this area (' + esc(names) + ')';
      return wrap('Which hospitals should I check when comparing Medicare coverage?',
        p('The CMS directory includes the following hospital records in ' + facilityArea + '.') +
        list(hospitals.map(([name,town,address,zip,ccn]) =>
          link('https://www.medicare.gov/care-compare/details/hospital/' + ccn,name) + ' · ' + esc(address + ', ' + town + ' ' + zip))),
        steps('Look up each exact location, then ask your plan whether the hospital and your treating clinicians are in network.',
        'Ask what you would pay for scheduled care and whether any referral or prior authorization applies. Compare plans using the ZIP code where you live.'),
        source('https://data.cms.gov/provider-data/dataset/xubh-q36u','CMS Hospital General Information'));
    }
    case 'aca':
      return wrap('How do I find official Marketplace options for my address?',
        context(uninsured, 7, 'the civilian noninstitutionalized population had no health coverage') +
        p('Use ' + link(stateKey === 'oregon' ? 'https://explorehealthor.gov/' : 'https://www.healthcare.gov/marketplace-in-your-state/',
          stateKey === 'oregon' ? 'ExploreHealthOR.gov for 2027 coverage' : 'the official Marketplace directory') +
        ' and enter your home ZIP code. The Census estimate provides area context. Your current address, household and application determine which options appear.'),
        steps('Compare the same doctors, hospitals and prescriptions across plans. Include the deductible and expected total spending, not just the monthly premium.',
        'Use the Marketplace application to check enrollment eligibility and assistance for the coverage year you need.'),
        census('B27010','health insurance coverage by age') + source('https://www.healthcare.gov/marketplace-in-your-state/','HealthCare.gov state Marketplace directory'));
    case 'hvac':
      return wrap('What should I ask about when replacing my heating system?',
        p('The largest Census heating-fuel response among occupied homes ' + inArea + ' was ' + fuels[fuel] + '.') + byAge,
        steps('Use the fuel and equipment actually installed in your home. Ask for an estimate that includes the load calculation, duct changes, controls and any backup heat involved.',
        'If the proposal changes the fuel or system type, ask for a separate price for disconnecting old equipment and any panel, venting or supply changes.'),
        census('B25040','house heating fuel') + census('B25034','year structure built'));
    case 'windows':
      return wrap('What should a replacement window estimate include?', byAge + byStructure,
        steps('Compare insert and full-frame prices for the same openings. Have each installer explain whether the sill and original frame can remain, and how the opening will be flashed and air sealed.',
        'Check the exact window model’s ENERGY STAR climate-zone listing and ask how trim, disposal and hidden frame repairs are priced.',
        'If the work will disturb paint in pre-1978 housing, review the EPA lead-safe renovation guidance before work begins.'),
        census('B25034','year structure built') + census('B25024','units in structure') + source('https://www.epa.gov/lead/lead-renovation-repair-and-painting-program','EPA lead-safe renovation guidance'));
    case 'electrical':
      return wrap('What should an electrician check before adding a circuit?',
        context(veryOld, 4, 'housing units were built before 1950') + byStructure,
        steps('Ask the electrician to inspect the actual panel and wiring and explain existing loads. Age is a reason to check the system, not proof that older wiring is still present.',
        'Compare the requested circuit, any panel or service work, and the permit and inspection line items separately. If you share service equipment, confirm who controls access.'),
        census('B25034','year structure built') + census('B25024','units in structure'));
    default:
      throw new Error('Unrecognized guide ' + vertical);
  }
}

module.exports = { render, profile, esc };
