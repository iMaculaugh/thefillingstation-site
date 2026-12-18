import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const publicDir = path.join(root, 'public');
const html = readFileSync(path.join(publicDir, 'index.html'), 'utf8');
const ORIGIN = 'https://thefillingstationchurch.org';

const CREW_ARTICLE = '<article class="crew"><span class="chip">Ride Crew</span><h3>Canton Road Crew</h3><dl><dt>Where</dt><dd>Canton, PA</dd><dt>When</dt><dd>Third Saturday of every month, 10:00 AM</dd><dt>Address</dt><dd>Contact for info</dd></dl><span class="open">Open to new riders · Contact leader</span></article>';

// Names from the unconfirmed competitor list. They must not be published.
const COMPETITOR_TERMS = [
  'Black Sheep',
  'blacksheepmmfc.org',
  'Freedom Biker Church',
  'fbcyorkpa.org',
  'New Life Church',
  'newlifecanton.org',
  'Impact Church',
];

function textOf(fragment) {
  return fragment
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function sliceBetween(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  assert.ok(start !== -1, `missing ${startMarker}`);
  const end = source.indexOf(endMarker, start + startMarker.length);
  assert.ok(end > start, `missing ${endMarker} after ${startMarker}`);
  return source.slice(start, end);
}

function pngSize(buf) {
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

describe('visible Road Crew HTML', () => {
  const home = sliceBetween(html, '<div class="view" id="v-home">', '<!-- ============ FIND A CREW');
  const where = sliceBetween(html, '<section class="band" id="where-we-meet">', '</section>');
  const homeText = textOf(home);
  const whereText = textOf(where);

  test('homepage view is in the initial document and is not hidden', () => {
    assert.match(html, /<div class="view" id="v-home">/);
    assert.doesNotMatch(home, /\shidden\b/);
    assert.match(html, /<div class="view" id="v-crews" hidden>/);
  });

  test('Canton Road Crew facts are in the visible homepage, outside script', () => {
    for (const fact of [
      'Canton Road Crew',
      'Ride Crew',
      'Canton, PA',
      'third Saturday of every month at 10:00 AM',
      'Third Saturday of every month, 10:00 AM',
      'Contact for info',
      'Contact leader',
    ]) {
      assert.ok(homeText.toLowerCase().includes(fact.toLowerCase()), `homepage text missing: ${fact}`);
    }
    assert.equal((homeText.match(/\bCanton\b/g) || []).length > 0, true);
    assert.equal((homeText.match(/\bPA\b/g) || []).length > 0, true);
  });

  test('the visible section points at the forms that already exist', () => {
    assert.match(where, /href="\/lead-a-road-crew\/"/);
    assert.match(where, /href="\/church-partners\/sunday-99\/"/);
    assert.match(where, /href="\/give\/"/);
    assert.match(whereText, /Apply to lead a Road Crew/);
    assert.match(whereText, /church partnership/);
    assert.match(whereText, /Road Crew Leader Field Guide/);
    assert.doesNotMatch(where, /mailto:/i);
    assert.doesNotMatch(whereText, /@/);
    assert.doesNotMatch(whereText, /\(\d{3}\)\s*\d{3}/);
  });

  test('static crew card matches the JavaScript renderer and is the finder fallback', () => {
    assert.equal((html.split(CREW_ARTICLE).length - 1), 2);
    const list = sliceBetween(html, '<div class="crews" id="crew-list">', '</div>');
    assert.ok(list.includes(CREW_ARTICLE));
    assert.match(html, /<p class="count" id="crew-count">1 crew found<\/p>/);
    assert.match(html, /\{n:"Canton Road Crew",t:"Ride Crew",c:"Canton",s:"PA",w:"Third Saturday of every month, 10:00 AM",m:"Contact for info",o:true\}/);
    assert.match(html, /function renderCrews\(\)/);
    assert.match(html, /CREWS\.filter\(function\(c\)\{return \(!s\|\|c\.s===s\)&&\(!t\|\|c\.t===t\)\}\)/);
    assert.match(where, new RegExp(CREW_ARTICLE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  });
});

describe('homepage metadata', () => {
  test('canonical, Open Graph, Twitter, and icons', () => {
    assert.equal(
      (html.match(/<link rel="canonical" href="https:\/\/thefillingstationchurch\.org\/">/g) || []).length,
      1,
    );
    for (const tag of [
      '<meta property="og:title" content="The Filling Station — National Motorcycle Home Church Network, based out of Canton, PA">',
      '<meta property="og:description" content="The Filling Station is a national motorcycle home church network based out of Canton, PA. Riders and Road Crews can join and start crews across the United States.">',
      '<meta property="og:type" content="website">',
      '<meta property="og:url" content="https://thefillingstationchurch.org/">',
      '<meta property="og:image" content="https://thefillingstationchurch.org/og-image.png">',
      '<meta name="twitter:card" content="summary_large_image">',
      '<meta name="twitter:title" content="The Filling Station — National Motorcycle Home Church Network, based out of Canton, PA">',
      '<meta name="twitter:description" content="The Filling Station is a national motorcycle home church network based out of Canton, PA. Riders and Road Crews can join and start crews across the United States.">',
      '<meta name="twitter:image" content="https://thefillingstationchurch.org/og-image.png">',
      '<link rel="icon" href="/favicon.ico" sizes="any">',
      '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
      '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
    ]) {
      assert.ok(html.includes(tag), `missing ${tag}`);
    }
  });

  test('JSON-LD is Church and Organization in Canton, PA, without invented contact facts', () => {
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.equal(blocks.length, 1);
    const data = JSON.parse(blocks[0][1]);
    assert.equal(data['@context'], 'https://schema.org');
    assert.deepEqual(data['@type'], ['Church', 'Organization']);
    assert.equal(data.name, 'The Filling Station — National Motorcycle Home Church Network, based out of Canton, PA');
    assert.equal(data.url, `${ORIGIN}/`);
    assert.match(data.description, /national motorcycle home church network based out of Canton, PA/);
    assert.match(data.description, /across the United States/);
    assert.match(data.description, /Road Crews/);
    assert.equal(data.address['@type'], 'PostalAddress');
    assert.equal(data.address.addressLocality, 'Canton');
    assert.equal(data.address.addressRegion, 'PA');
    assert.equal(data.address.addressCountry, 'US');
    assert.equal(data.areaServed['@type'], 'Country');
    assert.equal(data.areaServed.name, 'United States');
    const banned = ['streetAddress', 'postalCode', 'telephone', 'email', 'faxNumber', 'taxID', 'nonprofitStatus', 'vatID'];
    for (const key of banned) assert.equal(Object.hasOwn(data, key), false, key);
    assert.equal(Object.hasOwn(data.address, 'streetAddress'), false);
    assert.doesNotMatch(JSON.stringify(data), /501\(c\)\(3\)|501\(c\)\(3\)|tax-deductible/i);
  });
});

describe('legal and giving copy stays untouched', () => {
  test('placeholders and Stripe wiring are still there', () => {
    assert.ok(html.includes('Nonprofit status and tax-deductibility details to be added.'));
    assert.ok(html.includes('Mailing address coming soon.'));
    assert.ok(html.includes('Example amounts. Final figures to be confirmed by leadership.'));
    assert.equal((html.match(/501\s*\(c\)\s*\(3\)/gi) || []).length, 0);
    const giveJs = readFileSync(path.join(publicDir, 'give.js'), 'utf8');
    assert.match(giveJs, /GIVE_ENDPOINT="\/\.netlify\/functions\/create-checkout-session"/);
    assert.ok(html.includes('<script src="/give.js"></script>'));
    assert.equal((html.match(/data-netlify="true"/g) || []).length, 2);
    assert.ok(html.includes('name="road-crew-leader"'));
    assert.ok(html.includes('name="church-partner"'));
  });
});

describe('crawl files', () => {
  const published = [
    html,
    readFileSync(path.join(publicDir, 'llms.txt'), 'utf8'),
    readFileSync(path.join(publicDir, 'robots.txt'), 'utf8'),
    readFileSync(path.join(publicDir, 'sitemap.xml'), 'utf8'),
  ].join('\n');

  test('robots.txt allows crawlers and names the sitemap', () => {
    const robots = readFileSync(path.join(publicDir, 'robots.txt'), 'utf8');
    assert.match(robots, /^User-agent: \*\r?\nAllow: \/\r?\n\r?\nSitemap: https:\/\/thefillingstationchurch\.org\/sitemap\.xml\r?\n?$/);
    assert.doesNotMatch(robots, /Disallow:/);
  });

  test('sitemap lists the homepage, standalone routes, and the field guide', () => {
    const xml = readFileSync(path.join(publicDir, 'sitemap.xml'), 'utf8');
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.deepEqual(locs, [
      `${ORIGIN}/`,
      `${ORIGIN}/about/`,
      `${ORIGIN}/crews/canton-pa/`,
      `${ORIGIN}/faq/`,
      `${ORIGIN}/lead-a-road-crew/`,
      `${ORIGIN}/church-partners/sunday-99/`,
      `${ORIGIN}/compare/home-church-vs-motorcycle-club/`,
      `${ORIGIN}/give/`,
      `${ORIGIN}/road-crew-field-guide.pdf`,
    ]);
    for (const loc of locs) {
      const pathname = new URL(loc).pathname;
      const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\//, '').replace(/\/$/, '/index.html');
      assert.equal(existsSync(path.join(publicDir, rel)), true, loc);
    }
    const topHtml = readdirSync(publicDir).filter((name) => name.endsWith('.html') && name !== 'google473508e44abe11eb.html');
    assert.deepEqual(topHtml, ['index.html']);
  });

  test('llms.txt follows the summary format and stays on confirmed facts', () => {
    const llms = readFileSync(path.join(publicDir, 'llms.txt'), 'utf8');
    assert.match(llms, /^# The Filling Station\n/);
    assert.match(llms, /\n> The Filling Station is a national motorcycle home church network based out of Canton, PA/);
    assert.match(llms, /^## /m);
    assert.match(llms, /- \[The Filling Station\]\(https:\/\/thefillingstationchurch\.org\/\):/);
    assert.match(llms, /- \[Road Crew Leader Field Guide\]\(https:\/\/thefillingstationchurch\.org\/road-crew-field-guide\.pdf\):/);
    for (const fact of [
      'Canton, PA',
      'Canton Road Crew',
      'Ride Crew',
      'third Saturday of every month at 10:00 AM',
      'thefillingstation.org',
      'Texas',
      'Contact for info',
      'leader form',
      'church partner form',
      'Stripe',
      'mailing address is coming soon',
      'nonprofit status and tax-deductibility details are still to be added',
    ]) {
      assert.ok(llms.toLowerCase().includes(fact.toLowerCase()), `llms.txt missing: ${fact}`);
    }
    assert.doesNotMatch(llms, /501\s*\(c\)\s*\(3\)/i);
    assert.doesNotMatch(llms, /mailto:/i);
  });

  test('published copy does not name unconfirmed competitors', () => {
    for (const term of COMPETITOR_TERMS) {
      assert.equal(published.toLowerCase().includes(term.toLowerCase()), false, term);
    }
  });

  test('favicon and social image are real brand files', () => {
    const ico = readFileSync(path.join(publicDir, 'favicon.ico'));
    assert.equal(ico.readUInt16LE(0), 0);
    assert.equal(ico.readUInt16LE(2), 1);
    assert.ok(ico.readUInt16LE(4) >= 1);
    const svg = readFileSync(path.join(publicDir, 'favicon.svg'), 'utf8');
    assert.match(svg, /<svg\b/);
    assert.match(svg, /#1d2a31/i);
    assert.match(svg, /#b8322a/i);
    assert.match(svg, /#e9b72f/i);
    const og = pngSize(readFileSync(path.join(publicDir, 'og-image.png')));
    assert.deepEqual(og, { width: 1200, height: 630 });
    const apple = pngSize(readFileSync(path.join(publicDir, 'apple-touch-icon.png')));
    assert.deepEqual(apple, { width: 180, height: 180 });
  });
});

const BRAND = 'The Filling Station — National Motorcycle Home Church Network, based out of Canton, PA';
const ROUTES = [
  ['about/index.html', `${ORIGIN}/about/`, 'About'],
  ['crews/canton-pa/index.html', `${ORIGIN}/crews/canton-pa/`, 'Find a Crew'],
  ['faq/index.html', `${ORIGIN}/faq/`, 'FAQ'],
  ['lead-a-road-crew/index.html', `${ORIGIN}/lead-a-road-crew/`, 'Lead a Crew'],
  ['church-partners/sunday-99/index.html', `${ORIGIN}/church-partners/sunday-99/`, 'Church Partners'],
  ['compare/home-church-vs-motorcycle-club/index.html', `${ORIGIN}/compare/home-church-vs-motorcycle-club/`, 'Compare'],
  ['give/index.html', `${ORIGIN}/give/`, 'Give'],
];

function jsonLdNodes(source) {
  const blocks = [...source.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  const nodes = [];
  for (const block of blocks) {
    const data = JSON.parse(block[1]);
    if (Array.isArray(data['@graph'])) nodes.push(...data['@graph']);
    else nodes.push(data);
  }
  return nodes;
}

function churchNode(source) {
  const node = jsonLdNodes(source).find((item) => {
    const types = [].concat(item['@type'] || []);
    return types.includes('Church') && types.includes('Organization');
  });
  assert.ok(node, 'missing Church/Organization node');
  return node;
}

describe('standalone routes', () => {
  const pages = ['index.html', ...ROUTES.map(([file]) => file)].map((file) => ({
    file,
    html: readFileSync(path.join(publicDir, file), 'utf8'),
  }));

  test('every page shares the brand title, canonical, social tags, nav, and footer', () => {
    const expected = [
      ['index.html', `${ORIGIN}/`],
      ...ROUTES.map(([file, canonical]) => [file, canonical]),
    ];
    for (const [file, canonical] of expected) {
      const page = pages.find((item) => item.file === file).html;
      const visible = textOf(page);
      assert.match(page, new RegExp(`<title>[^<]*${BRAND.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
      assert.ok(page.includes(`<link rel="canonical" href="${canonical}">`), file);
      assert.ok(page.includes(`<meta property="og:url" content="${canonical}">`), file);
      assert.ok(page.includes('<meta property="og:title"'), file);
      assert.ok(page.includes('<meta property="og:description"'), file);
      assert.ok(page.includes('<meta property="og:type" content="website">'), file);
      assert.ok(page.includes('<meta property="og:image" content="https://thefillingstationchurch.org/og-image.png">'), file);
      assert.ok(page.includes('<meta name="twitter:card" content="summary_large_image">'), file);
      assert.equal(churchNode(page).name, BRAND, file);
      for (const href of ['/about/', '/crews/canton-pa/', '/lead-a-road-crew/', '/church-partners/sunday-99/', '/faq/', '/compare/home-church-vs-motorcycle-club/', '/give/', '/road-crew-field-guide.pdf']) {
        assert.ok(page.includes(`href="${href}"`), `${file} missing ${href}`);
      }
      assert.ok(visible.includes('Nonprofit status and tax-deductibility details to be added.'), file);
      assert.match(visible, /not affiliated with The Filling Station UK network/i);
      assert.doesNotMatch(page, /\bdues\b|\bpatches\b|501\s*\(c\)/i);
    }
  });

  test('Canton page is static Church and LocalBusiness copy', () => {
    const page = readFileSync(path.join(publicDir, 'crews/canton-pa/index.html'), 'utf8');
    const visible = textOf(page);
    for (const fact of ['Canton Road Crew', 'Ride Crew', 'Canton, PA', 'third Saturday of every month at 10:00 AM', 'Contact for info', 'Contact leader']) {
      assert.ok(visible.toLowerCase().includes(fact.toLowerCase()), fact);
    }
    const crew = jsonLdNodes(page).find((item) => [].concat(item['@type']).includes('LocalBusiness'));
    assert.equal(crew.name, 'Canton Road Crew');
    assert.equal(crew.address.addressLocality, 'Canton');
    assert.equal(crew.address.addressRegion, 'PA');
    assert.equal(crew.areaServed.name, 'Canton');
    assert.equal(Object.hasOwn(crew.address, 'streetAddress'), false);
    assert.match(visible, /home-base crew/);
    assert.match(visible, /across the United States/);
    assert.match(page, /href="\/lead-a-road-crew\/"/);
  });

  test('about and the homepage say the network is national and based out of Canton', () => {
    for (const file of ['index.html', 'about/index.html']) {
      const visible = textOf(readFileSync(path.join(publicDir, file), 'utf8'));
      assert.match(visible, /based out of Canton, PA/i, file);
      assert.match(visible, /national motorcycle home church network/i, file);
      assert.match(visible, /across the United States/, file);
      assert.match(visible, /not only a single local church in Canton/, file);
    if (file === 'index.html') {
      assert.match(visible, /One home base\. Churches in garages, kitchens and driveways\./);
      assert.match(visible, /Road Crews meet in homes, garages, diners and ride destinations across the country\. Every crew includes brotherhood, an activity, prayer and Scripture\. Pick a state, choose the kind of crew you'd like, and reach out\. Come as you are\./);
      assert.doesNotMatch(visible, /Where a crew meets/);
    }
    }
    const org = churchNode(readFileSync(path.join(publicDir, 'about/index.html'), 'utf8'));
    assert.equal(org.address.addressLocality, 'Canton');
    assert.equal(org.areaServed.name, 'United States');
  });

  test('about page leaves leadership and beliefs for Brent', () => {
    const visible = textOf(readFileSync(path.join(publicDir, 'about/index.html'), 'utf8'));
    assert.match(visible, /Leadership names are not published yet/);
    assert.match(visible, /A statement of beliefs is not published yet/);
    assert.match(visible, /bridge to the local church, not a replacement/i);
    assert.match(visible, /thefillingstation\.org/);
    assert.match(visible, /Texas/);
  });

  test('FAQ schema matches the visible answers', () => {
    const page = readFileSync(path.join(publicDir, 'faq/index.html'), 'utf8');
    const faq = jsonLdNodes(page).find((item) => item['@type'] === 'FAQPage');
    assert.ok(faq.mainEntity.length >= 8);
    const visible = textOf(page);
    for (const question of faq.mainEntity) {
      assert.ok(visible.includes(question.name), question.name);
      assert.ok(visible.includes(question.acceptedAnswer.text), question.name);
    }
    assert.match(visible, /does not publish a price/i);
    assert.match(visible, /motorcycle club politics/i);
    assert.doesNotMatch(page, /\bdues\b|\bpatches\b/i);
  });

  test('leader page summarizes the Field Guide and keeps the form', () => {
    const page = readFileSync(path.join(publicDir, 'lead-a-road-crew/index.html'), 'utf8');
    const visible = textOf(page);
    for (const type of ['Ride Crew', 'Garage Crew', 'Bible Crew', 'Outreach Crew', 'Freedom Crew', 'Family Ride Crew']) {
      assert.ok(visible.includes(type), type);
    }
    for (const step of ['Pray', 'Choose a format', 'Set a time and place', 'Get approval', 'Invite people', 'Communicate', 'Lead simply']) {
      assert.ok(visible.includes(step), step);
    }
    assert.ok(page.includes('href="/road-crew-field-guide.pdf"'));
    assert.ok(page.includes('name="hear_about"'));
    assert.ok(page.includes('ChatGPT / AI assistant'));
    assert.ok(page.includes('Google Search'));
    assert.ok(page.includes('<script src="/forms.js"></script>'));
  });

  test('Sunday 99 page keeps the published partnership options and form', () => {
    const visible = textOf(readFileSync(path.join(publicDir, 'church-partners/sunday-99/index.html'), 'utf8'));
    assert.match(visible, /leaves the ninety-nine/);
    assert.match(visible, /One-time gift|one-time gift/i);
    assert.match(visible, /monthly or yearly/);
    assert.match(visible, /Hosting a Road Crew|hosting a Road Crew/);
    assert.match(visible, /ChatGPT \/ AI assistant/);
    assert.match(visible, /Google Search/);
  });

  test('comparison names CMA and Bikers for Christ without a smear or an unstated rule', () => {
    const page = readFileSync(path.join(publicDir, 'compare/home-church-vs-motorcycle-club/index.html'), 'utf8');
    const visible = textOf(page);
    assert.match(visible, /Christian Motorcyclists Association/);
    assert.match(visible, /Bikers for Christ/);
    assert.match(visible, /does not speak for them/i);
    assert.match(visible, /motorcycle club politics/);
    assert.doesNotMatch(page, /\bdues\b|\bpatches\b|joke|scam|cult/i);
  });

  test('give page has the allocation in static HTML and the same Stripe hookup', () => {
    const page = readFileSync(path.join(publicDir, 'give/index.html'), 'utf8');
    const visible = textOf(page);
    for (const pct of ['35%', '25%', '20%', '15%', '5%']) assert.ok(visible.includes(pct), pct);
    assert.match(visible, /Mailing address coming soon/);
    assert.match(visible, /Example amounts\. Final figures to be confirmed by leadership/);
    assert.match(visible, /Nonprofit status and tax-deductibility details to be added/);
    assert.ok(page.includes('<script src="/give.js"></script>'));
    assert.ok(page.includes('id="g-go"'));
    assert.doesNotMatch(page, /501\s*\(c\)/i);
  });

  test('homepage forms ask how someone heard about the ministry', () => {
    assert.equal((html.match(/name="hear_about"/g) || []).length, 2);
    assert.ok(html.includes('ChatGPT / AI assistant'));
    assert.ok(html.includes('Google Search'));
    assert.ok(html.includes('<script src="/forms.js"></script>'));
  });
});
