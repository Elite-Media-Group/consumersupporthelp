'use strict';
// Update only URLs whose significant changes are tied to verified source revisions.
// Dates are never derived from the build clock; newer recorded changes are preserved.
function updateLastmod(xml, changes) {
  const seen = new Set();
  let updated = 0;
  const result = xml.replace(/<url\b[^>]*>[\s\S]*?<\/url>/g, block => {
    const url = block.match(/<loc>([^<]+)<\/loc>/)?.[1]?.trim();
    if (!changes.has(url)) return block;
    if (seen.has(url)) throw new Error('Duplicate sitemap URL: ' + url);
    seen.add(url);
    const date = changes.get(url);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date).toISOString().slice(0,10) !== date) throw new Error('Invalid revision date: ' + date);
    const dates = [...block.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)];
    if (dates.length > 1) throw new Error('Duplicate sitemap lastmod: ' + url);
    if (dates.length && dates[0][1].trim().slice(0,10) >= date) return block;
    updated++;
    return dates.length ? block.replace(dates[0][0], '<lastmod>' + date + '</lastmod>') :
      block.replace('</loc>', '</loc><lastmod>' + date + '</lastmod>');
  });
  if (seen.size !== changes.size) throw new Error('Revision map contains a URL absent from the sitemap');
  return { xml: result, updated };
}
module.exports = { updateLastmod };
