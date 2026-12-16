import { readFile, rm, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';

const outputDirectory = resolve('dist');
const outputPath = resolve(outputDirectory, 'index.html');
let html = await readFile(outputPath, 'utf8');
const bundledFiles = new Set();

for (const tag of html.matchAll(/<script\b[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>/g)) {
  const assetPath = resolve(outputDirectory, tag[1].replace(/^\.\//, ''));
  if (!assetPath.startsWith(`${outputDirectory}${sep}`)) {
    throw new Error(`Unexpected script path in web build: ${tag[1]}`);
  }
  const script = (await readFile(assetPath, 'utf8')).replace(/<\/script/gi, '<\\/script');
  html = html.replace(tag[0], () => `<script type="module">${script}</script>`);
  bundledFiles.add(assetPath);
}

for (const tag of html.matchAll(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/g)) {
  const href = tag[0].match(/\bhref=["']([^"']+)["']/)?.[1];
  if (!href) continue;
  const assetPath = resolve(outputDirectory, href.replace(/^\.\//, ''));
  if (!assetPath.startsWith(`${outputDirectory}${sep}`)) {
    throw new Error(`Unexpected stylesheet path in web build: ${href}`);
  }
  const css = await readFile(assetPath, 'utf8');
  html = html.replace(tag[0], () => `<style>${css}</style>`);
  bundledFiles.add(assetPath);
}

html = html.replace(/<link\b[^>]*rel=["']modulepreload["'][^>]*>\s*/g, '');
if (html.includes('<script') && /<script\b[^>]*src=/.test(html)) {
  throw new Error('Web build still references an external script');
}

await writeFile(outputPath, html);
await Promise.all([...bundledFiles].map(file => rm(file)));
