'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { auditForms } = require('./forms.cjs');

const measurementId = 'G-M3FTEYNNQ0';
const loader = '<script async src="https://www.googletagmanager.com/gtag/js?id=' + measurementId + '"></script>';
const bootstrap = '<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}' +
  "gtag('js',new Date());gtag('config','" + measurementId + "');</script>";
const excludedDirectories = new Set(['.git', '.netlify', '.github', 'node_modules', 'netlify', 'tools', 'docs']);
const excludedFiles = new Set(['header.html', 'footer.html', '404.html', '500.html']);

const scripts = /<!--[\s\S]*?-->|<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
const plainConfig = /\bgtag\s*\(\s*(['"])config\1\s*,\s*(['"])G-M3FTEYNNQ0\2\s*\)\s*;?/g;
const anyConfig = /\bgtag\s*\(\s*(['"])config\1\s*,\s*(['"])G-M3FTEYNNQ0\2(?=\s*[,)]);?/g;

function measure(html) {
  let loads = 0;
  let configs = 0;
  for (const [, attrs, body] of html.matchAll(scripts)) {
    if (attrs === undefined) continue;
    if (isLoader(attrs)) loads++;
    configs += [...body.matchAll(anyConfig)].length;
  }
  return { loads, configs };
}

function isLoader(attrs) {
  const src = attrs.match(/\bsrc\s*=\s*(['"])(.*?)\1/i)?.[2];
  if (!src) return false;
  try {
    const url = new URL(src, 'https://consumersupporthelp.com');
    return url.hostname === 'www.googletagmanager.com' && url.pathname === '/gtag/js' &&
      url.searchParams.get('id') === measurementId;
  } catch {
    return false;
  }
}

function ensureAnalytics(html) {
  const before = measure(html);
  if (before.loads === 1 && before.configs === 1) return html;
  let hasLoader = false;
  let hasConfig = false;
  html = html.replace(scripts, (script, attrs, body) => {
    if (attrs === undefined) return script;
    if (isLoader(attrs)) {
      if (hasLoader) return '';
      hasLoader = true;
    }
    if (before.configs <= 1) return script;
    const normalized = body.replace(plainConfig, (call) => {
      if (hasConfig) return '';
      hasConfig = true;
      return call;
    });
    return normalized === body ? script : script.replace(body, () => normalized);
  });
  const after = measure(html);
  const missing = [!after.loads && loader, !after.configs && bootstrap].filter(Boolean).join('\n');
  return missing ? html.replace(/<\/head\s*>/i, (end) => missing + '\n' + end) : html;
}

async function auditAnalytics(root) {
  const metrics = { pages: 0, alreadyCovered: 0, missing: 0, duplicate: 0, repaired: 0, excluded: 0, failures: [], forms: {newsletter:0,pest:0,security:0,hvac:0,other:0}, formFailures: [] };
  async function walk(relative) {
    for (const entry of await fs.readdir(path.join(root, relative), { withFileTypes: true })) {
      const name = path.join(relative, entry.name);
      if (entry.isDirectory()) {
        if (!excludedDirectories.has(entry.name) && !entry.name.startsWith('.')) await walk(name);
        continue;
      }
      if (!entry.isFile() || !/\.html?$/i.test(entry.name)) continue;
      const file = path.join(root, name);
      const beforeHtml = await fs.readFile(file, 'utf8');
      if (excludedFiles.has(entry.name) || !/<html\b/i.test(beforeHtml) || !/<\/head\s*>/i.test(beforeHtml) ||
          /<meta\b[^>]*\bhttp-equiv\s*=\s*['"]?refresh\b/i.test(beforeHtml)) {
        metrics.excluded++;
        continue;
      }
      metrics.pages++;
      const forms = auditForms(beforeHtml, name);
      for (const [type, count] of Object.entries(forms.counts)) metrics.forms[type] += count;
      metrics.formFailures.push(...forms.failures);
      const before = measure(beforeHtml);
      if (!before.loads || !before.configs) metrics.missing++;
      if (before.loads > 1 || before.configs > 1) metrics.duplicate++;
      const afterHtml = ensureAnalytics(beforeHtml);
      const after = measure(afterHtml);
      if (after.loads !== 1 || after.configs !== 1) {
        metrics.failures.push(name);
      } else if (afterHtml === beforeHtml) {
        metrics.alreadyCovered++;
      } else {
        await fs.writeFile(file, afterHtml);
        metrics.repaired++;
      }
    }
  }
  await walk('');
  return metrics;
}

module.exports = { auditAnalytics, ensureAnalytics, measure };
