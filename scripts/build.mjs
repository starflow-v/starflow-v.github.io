#!/usr/bin/env node
// Regenerate the old site's Pages entry points. Keep media paths usable by embeds.
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const site = 'https://scalable-normalizing-flows.github.io';
const projects = readdirSync(join(root, 'projects'), { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .map(entry => `projects/${entry.name}/index.html`);
const pages = ['index.html', 'starflow-v/index.html', 'nfwm/index.html', ...projects, 'scripts/admin.html', '404.html'];

for (const page of pages) {
  const fallback = page === '404.html' ? site + '/' : site + '/' + page.replace(/(^|\/)index\.html$/, '$1');
  const canonical = page === '404.html'
    ? '<meta name="robots" content="noindex">'
    : `<link rel="canonical" href="${fallback}">`;
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Scalable Normalizing Flows has moved</title>
  ${canonical}
  <script>location.replace("${site}" + location.pathname + location.search + location.hash);</script>
  <noscript><meta http-equiv="refresh" content="0; url=${fallback}"></noscript>
</head>
<body><p>This page has moved to <a href="${fallback}">Scalable Normalizing Flows</a>.</p></body>
</html>
`;
  writeFileSync(join(root, page), html);
}
