// "From Our Feed": renders /feed/posts.json, written every 30 minutes by postcache
// on the server (~/Projects/postcache). Replaces the Juicer.io embed.
// Every string from the feed goes in with textContent or as an attribute; nothing
// from the API is ever parsed as HTML.

const FEED_URL = '/feed/posts.json';
const PAGE_URL = 'https://www.facebook.com/EbzMethodistChurch';
const URL_RE = /\bhttps?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]/g;

const section = document.getElementById('social');
const list = document.getElementById('feed-list');

function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') node.className = v;
        else node.setAttribute(k, v === true ? '' : String(v));
    }
    for (const c of children) {
        if (c !== null && c !== undefined) node.append(c);
    }
    return node;
}

function safeUrl(u) {
    try {
        const url = new URL(u, location.href);
        return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
    } catch {
        return null;
    }
}

function external(href, ...children) {
    return el('a', { href, target: '_blank', rel: 'noopener nofollow ugc' }, ...children);
}

// Post text with URLs turned into links and everything else left as plain text.
function linkify(text) {
    const frag = document.createDocumentFragment();
    let last = 0;
    for (const m of text.matchAll(URL_RE)) {
        frag.append(text.slice(last, m.index));
        const href = safeUrl(m[0]);
        frag.append(href ? external(href, m[0]) : m[0]);
        last = m.index + m[0].length;
    }
    frag.append(text.slice(last));
    return frag;
}

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
function when(iso) {
    const d = new Date(iso);
    const mins = Math.round((Date.now() - d) / 60000);
    let label;
    if (mins < 60) label = rtf.format(-Math.max(mins, 1), 'minute');
    else if (mins < 60 * 24) label = rtf.format(-Math.round(mins / 60), 'hour');
    else if (mins < 60 * 24 * 7) label = rtf.format(-Math.round(mins / 1440), 'day');
    else label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric',
        year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
    return el('time', { datetime: iso, title: d.toLocaleString('en-US',
        { dateStyle: 'long', timeStyle: 'short' }) }, label);
}

function fbIcon() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'feed-fb');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z');
    svg.append(path);
    return svg;
}

function card(post) {
    const permalink = safeUrl(post.permalink) || PAGE_URL;
    const li = el('li', { class: `feed-card feed-type-${post.type}` });

    const img = post.images && post.images[0];
    // Only our own cached files (or https, should a future source need it).
    const imgOk = img && typeof img.src === 'string'
        && (/^\/feed\/img\/[0-9a-f]{24}\.webp$/.test(img.src) || img.src.startsWith('https://'));
    if (imgOk) {
        const media = el('a', { class: 'feed-media', href: permalink, target: '_blank',
            rel: 'noopener', 'aria-label': post.type === 'video'
                ? 'Watch the video on Facebook' : 'Open this post on Facebook' },
        el('img', { src: img.src, width: img.w, height: img.h, alt: img.alt || '',
            loading: 'lazy', decoding: 'async' }));
        if (post.type === 'video') media.append(el('span', { class: 'feed-play', 'aria-hidden': 'true' }));
        if (post.image_count > 1) {
            media.append(el('span', { class: 'feed-count' }, `+${post.image_count - 1} more`));
        }
        li.append(media);
    }

    const body = el('div', { class: 'feed-body' });
    if (post.text) {
        body.append(el('p', { class: 'feed-text' }, linkify(post.text)));
    }
    const link = post.link && safeUrl(post.link.url);
    if (link) {
        const host = new URL(link).hostname.replace(/^www\./, '');
        const preview = external(link,
            el('span', { class: 'feed-link-host' }, host),
            post.link.title ? el('span', { class: 'feed-link-title' }, post.link.title) : null);
        preview.classList.add('feed-link');
        body.append(preview);
    }
    body.append(el('div', { class: 'feed-meta' }, when(post.date),
        el('a', { href: permalink, target: '_blank', rel: 'noopener', class: 'feed-more' },
            fbIcon(), 'Read more on Facebook')));
    li.append(body);
    return li;
}

// Masonry by grid rows: DOM and reading order stay newest-first, row by row,
// while each card takes only the height it needs (flyers keep their full height).
// Cards are align-self: start, so a card's height is its content's height whatever
// its span, and observing the cards cannot loop.
function layout() {
    const style = getComputedStyle(list);
    if (style.display !== 'grid') return;
    const row = parseFloat(style.gridAutoRows) || 8;
    const gap = parseFloat(style.rowGap) || 0;
    for (const li of list.children) {
        const h = li.getBoundingClientRect().height + parseFloat(getComputedStyle(li).marginBottom);
        li.style.gridRowEnd = `span ${Math.ceil((h + gap) / (row + gap))}`;
    }
}

function fallback() {
    list.replaceChildren();
    list.hidden = true;
    const msg = el('div', { class: 'feed-fallback' },
        el('p', {}, 'See our latest news and photos on Facebook.'),
        external(PAGE_URL, 'Follow us on Facebook'));
    msg.querySelector('a').className = 'btn btn-primary';
    section.querySelector('.container').append(msg);
}

const FEED_TIMEOUT_MS = 10000;

async function load() {
    // A stalled server must not leave the skeleton pulsing forever. The timer shows the
    // fallback after 10 s on any browser, whether the wait is for headers or the body;
    // AbortController (where present) also cancels the request. Whichever comes first,
    // the cards or the fallback, wins; the other is ignored.
    let settled = false;
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const giveUp = (why) => {
        if (settled) return;
        settled = true;
        console.warn('feed unavailable:', why);
        fallback();
    };
    const timer = setTimeout(() => {
        giveUp(new Error(`timed out after ${FEED_TIMEOUT_MS} ms`));
        if (ctrl) ctrl.abort();
    }, FEED_TIMEOUT_MS);
    try {
        const opts = { headers: { Accept: 'application/json' } };
        if (ctrl) opts.signal = ctrl.signal;
        const res = await fetch(FEED_URL, opts);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const feed = await res.json();
        if (settled) return;
        const posts = (feed.posts || []).slice(0, feed.show || 9);
        if (!posts.length) throw new Error('empty feed');
        const cards = posts.map(card); // may throw on malformed data: then the fallback
        list.replaceChildren(...cards);
        settled = true; // only once the cards are in (the timer cannot fire mid-render)
        list.removeAttribute('aria-busy');
        list.classList.add('is-loaded');
        layout();
        const ro = new ResizeObserver(() => requestAnimationFrame(layout));
        for (const li of list.children) ro.observe(li);
        section.querySelector('.feed-footer').hidden = false;
    } catch (err) {
        giveUp(err);
    } finally {
        clearTimeout(timer);
    }
}

if (section && list) {
    if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
            if (entries.some((e) => e.isIntersecting)) {
                io.disconnect();
                load();
            }
        }, { rootMargin: '800px 0px' });
        io.observe(section);
    } else {
        load();
    }
}
