'use strict';
// Inspect final HTML, including generated/paid/noindex pages not in the sitemap.
// This is a static release check, not a submission to any buyer.
function auditForms(html, filename) {
  const failures = [];
  const counts = { newsletter: 0, pest: 0, security: 0, hvac: 0, other: 0 };
  const clean = html.replace(/<!--[\s\S]*?-->/g, '');
  if (/<script\b[^>]*\bsrc\s*=\s*["'][^"']*(?:hsforms\.com|hs-scripts\.com)[^"']*["']/i.test(clean) || /\bhbspt\.forms\.create\s*\(/i.test(clean)) failures.push('active HubSpot form');
  for (const [, attrs, fields] of clean.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form\s*>/gi)) {
    const attr = name => attrs.match(new RegExp('(?:^|\\s)' + name + '\\s*=\\s*["\']([^"\']*)["\']','i'))?.[1] || '';
    const action = attr('action');
    const id = attr('id');
    const method = attr('method').toLowerCase();
    const personal = /<(?:input|textarea|select)\b[^>]*(?:\btype\s*=\s*["'](?:email|tel)["']|\bname\s*=\s*["'](?:firstname|lastname|name|phone|email|zip|address|first_name|last_name)["'])/i.test(fields);
    if (/hsforms|hubspot/i.test(action)) failures.push('legacy HubSpot submission');
    if (!personal) continue;
    if (method !== 'post') failures.push('personal data form missing POST');
    if (action === '/api/csh-newsletter') {
      counts.newsletter++;
      if (!/name="consent"[^>]*required/i.test(fields) || !/role="status"/i.test(fields)) failures.push('newsletter consent/status missing');
    } else if (id === 'pc-lead-form') {
      counts.pest++;
      if (action !== '/.netlify/functions/pest-control-intake' || !fields.includes('name="loop-consent"') || !clean.includes('/assets/pest-control-intake.js')) failures.push('pest Loop relay/consent missing');
    } else if (id === 'quote' && action === '/.netlify/functions/home-security-quote') {
      counts.security++;
      if (!fields.includes('name="Consent"') || !clean.includes('/home-security-quote/quote.js')) failures.push('security quote consent/handler missing');
    } else if (id === 'ars-lead-form' && action === '/.netlify/functions/hvac-lead') {
      counts.hvac++;
      if (!fields.includes('<noscript>') || !clean.includes("fetch('/.netlify/functions/hvac-lead'")) failures.push('HVAC form fallback/handler missing');
    } else {
      counts.other++;
      failures.push('unreviewed personal data form: ' + (id || '(no id)'));
    }
  }
  return {counts, failures: failures.map(f => filename + ': ' + f)};
}
module.exports = { auditForms };
