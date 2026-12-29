const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}\n    ${err.message}`);
    failed++;
  }
}

function walk(dir) {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['.git', '_site', 'docs', 'tests', 'assets', '.github', 'vendor', '.bundle'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walk(p));
    else if (/\.(html|md)$/.test(e.name)) {
      const rel = path.relative(ROOT, p);
      if (['README.md', 'CLAUDE.md', 'AGENTS.md', 'STATUS.md', 'DECISIONS.md', 'CONTENT-LICENSE.md', 'CONTRIBUTING.md', 'SECURITY.md', 'TRADEMARKS.md'].includes(rel)) continue;
      out.push(rel);
    }
  }
  return out.sort();
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function parseFrontMatter(raw) {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) return { fm: '', body: raw };
  return { fm: m[1], body: m[2] };
}

function extractProse(body) {
  return body
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/\{%[\s\S]*?%\}/g, ' ')
    .replace(/\{\{[\s\S]*?\}\}/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const allFiles = walk(ROOT);
const publicPages = allFiles.filter(f => !f.startsWith('_includes/') && !f.startsWith('_layouts/'));

test('ads.txt contains publisher entry', () => {
  const txt = read('ads.txt');
  assert.ok(txt.includes('google.com, pub-3204531557601883, DIRECT, f08c47fec0942fa0'), 'ads.txt missing publisher line');
});

test('robots.txt allows crawling and references sitemap.xml', () => {
  const txt = read('robots.txt');
  assert.ok(/Allow:\s*\//.test(txt), 'robots.txt must Allow: /');
  assert.ok(txt.includes('https://ryutility.com/sitemap.xml'), 'robots.txt must reference sitemap.xml');
});

test('head-meta guards ad script off 404/no_ads pages and sets article og:type on guides', () => {
  const head = read('_includes/head-meta.html');
  assert.ok(head.includes('meta name="google-adsense-account" content="ca-pub-3204531557601883"'));
  assert.ok(head.includes('pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3204531557601883'));
  assert.ok(head.includes("{% unless page.no_ads or page.url == '/404.html' %}"), 'ad script must be guarded from 404/no_ads pages');
  assert.ok(head.includes("page.layout == 'guide'"), 'og:type should switch to article on guide layout');
});

test('404.html sets no_ads: true and sitemap: false', () => {
  const { fm } = parseFrontMatter(read('404.html'));
  assert.ok(/no_ads:\s*true/.test(fm), '404.html must set no_ads: true');
  assert.ok(/sitemap:\s*false/.test(fm), '404.html must set sitemap: false');
});

test('no public page contains TODOs, placeholder copy, or stale calculator counts', () => {
  const forbidden = [
    { re: /\bTODO\b/i, label: 'TODO' },
    { re: /once approved/i, label: 'once approved' },
    { re: /once this site displays ads/i, label: 'once this site displays ads' },
    { re: /불필요한 광고 없이/, label: '불필요한 광고 없이' },
    { re: /six calculators/i, label: 'six calculators' },
    { re: /총 7가지 계산기/, label: '총 7가지 계산기' },
  ];
  const violations = [];
  for (const f of publicPages) {
    const raw = read(f);
    for (const rule of forbidden) {
      if (rule.re.test(raw)) violations.push(`${f} matched "${rule.label}"`);
    }
  }
  assert.deepStrictEqual(violations, [], `Found forbidden strings:\n${violations.join('\n')}`);
});

test('all indexable EN and KO pages meet minimum content depth thresholds', () => {
  const thin = [];
  for (const f of publicPages) {
    if (f === '404.html' || f === 'running-pace-calculator.html') continue;
    const { fm, body } = parseFrontMatter(read(f));
    const isKo = /lang:\s*ko/.test(fm);
    const prose = extractProse(body);
    const words = prose ? prose.split(/\s+/).length : 0;
    const chars = prose.length;

    const isGuide = f.startsWith('_guides/') || (f.startsWith('ko/guides/') && !f.endsWith('index.html'));
    const isHub = f === 'index.html' || f === 'ko/index.html' || f === 'guides/index.html' || f === 'ko/guides/index.html';
    const isLegal = /(privacy|terms|contact)\/index\.html$/.test(f);

    if (isGuide) {
      const minChars = isKo ? 1800 : 3000;
      if (chars < minChars) thin.push(`${f}: ${chars} chars (min ${minChars})`);
    } else if (isHub) {
      const minChars = 1200;
      if (chars < minChars) thin.push(`${f}: ${chars} chars (min ${minChars})`);
    } else if (isLegal) {
      const minChars = isKo ? 1000 : 1200;
      if (chars < minChars) thin.push(`${f}: ${chars} chars (min ${minChars})`);
    } else {
      const minChars = isKo ? 1700 : 3500;
      if (chars < minChars) thin.push(`${f}: ${chars} chars / ${words} words (min ${minChars} chars)`);
    }
  }
  assert.deepStrictEqual(thin, [], `Under-threshold pages found:\n${thin.join('\n')}`);
});

test('all Korean guides use shared guide layout with related_tools', () => {
  const koGuides = publicPages.filter(f => f.startsWith('ko/guides/') && !f.endsWith('index.html'));
  assert.ok(koGuides.length >= 8, `Expected at least 8 Korean guides, found ${koGuides.length}`);
  for (const f of koGuides) {
    const { fm } = parseFrontMatter(read(f));
    assert.ok(/^layout:\s*guide$/m.test(fm), `${f} must use layout: guide`);
    assert.ok(/^lang:\s*ko$/m.test(fm), `${f} must set lang: ko`);
    assert.ok(/^related_tools:/m.test(fm), `${f} must declare related_tools`);
  }
});

test('bidirectional hreflang and header language switch cover all /ko/ pages', () => {
  const head = read('_includes/head-meta.html');
  const header = read('_includes/header.html');
  const koPermalinks = [];
  for (const f of publicPages) {
    const { fm } = parseFrontMatter(read(f));
    if (!/^lang:\s*ko$/m.test(fm)) continue;
    const pm = fm.match(/^permalink:\s*(.+)$/m);
    assert.ok(pm, `${f} missing permalink`);
    koPermalinks.push(pm[1].trim());
  }
  for (const koUrl of koPermalinks) {
    const enUrl = koUrl.replace(/^\/ko/, '') || '/';
    assert.ok(head.includes(`page.url == '${enUrl}'`), `head-meta missing return hreflang for ${enUrl} (paired with ${koUrl})`);
    assert.ok(header.includes(`page.url == '${enUrl}'`), `header lang-switch missing ${enUrl} (paired with ${koUrl})`);
  }
});

test('zero broken internal links across all pages and includes', () => {
  const urls = new Set(['/']);
  for (const f of publicPages) {
    const { fm } = parseFrontMatter(read(f));
    const pm = fm.match(/^permalink:\s*(.+)$/m);
    if (pm) urls.add(pm[1].trim());
    else if (f.startsWith('_guides/')) {
      urls.add(`/guides/${path.basename(f, '.md')}/`);
    }
  }
  const broken = [];
  for (const f of allFiles) {
    const raw = read(f);
    const re = /href="\{\{\s*'([^']+)'\s*\|\s*relative_url\s*\}\}"|href="(\/[^"#?]*)"|\]\((\/[^)#?]*)\)/g;
    let m;
    while ((m = re.exec(raw)) !== null) {
      const u = m[1] || m[2] || m[3];
      if (!u || u.startsWith('/assets/')) continue;
      if (!urls.has(u)) broken.push(`${f} -> ${u}`);
    }
  }
  assert.deepStrictEqual(broken, [], `Broken internal links:\n${broken.join('\n')}`);
});

test('all static JSON-LD blocks parse as valid JSON', () => {
  const errors = [];
  for (const f of publicPages) {
    const raw = read(f);
    const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
    let m;
    while ((m = re.exec(raw)) !== null) {
      const block = m[1].trim();
      if (block.includes('{%') || block.includes('{{')) continue;
      try {
        JSON.parse(block);
      } catch (e) {
        errors.push(`${f}: ${e.message}`);
      }
    }
  }
  assert.deepStrictEqual(errors, [], `Invalid JSON-LD:\n${errors.join('\n')}`);
});

test('no raw markdown backticks leaked into HTML prose', () => {
  const leaks = [];
  for (const f of publicPages) {
    if (!f.endsWith('.html')) continue;
    const { body } = parseFrontMatter(read(f));
    const noScript = body.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
    if (/`[^`]+`/.test(noScript)) {
      leaks.push(f);
    }
  }
  assert.deepStrictEqual(leaks, [], `Markdown backticks found in HTML prose: ${leaks.join(', ')}`);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
