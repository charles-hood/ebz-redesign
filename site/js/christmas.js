// Christmas greeting card with snowfall (homepage only).
//
// The markup is <dialog id="christmasCard"> in index.html. It opens by itself
// from data-from up to (not including) data-until, by the visitor's local
// date, once per visit (sessionStorage: a new tab or window counts as a new
// visit, moving between pages or reloading does not). No takedown deploy needed.
// Preview any date with ?asof=YYYY-MM-DD: a preview always opens inside the
// window and never marks the card as seen.
(() => {
    const card = document.getElementById('christmasCard');
    if (!card || typeof card.showModal !== 'function') return;

    const params = new URLSearchParams(window.location.search);
    const asof = params.get('asof');
    const preview = /^\d{4}-\d{2}-\d{2}$/.test(asof || '');
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const today = preview ? asof
        : `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    if (today < card.dataset.from || today >= card.dataset.until) return;

    // Storage throws in some private modes; the card then simply shows again.
    const seenKey = `christmasCard-${card.dataset.from}`;
    const seen = () => { try { return sessionStorage.getItem(seenKey); } catch { return null; } };
    const markSeen = () => { try { sessionStorage.setItem(seenKey, '1'); } catch { /* ignore */ } };
    if (!preview && seen()) return;

    // The "tonight" line shows only on its own date, until its last service starts.
    const tonight = card.querySelector('[data-only]');
    if (tonight) {
        const over = !preview && now.getHours() >= Number(tonight.dataset.untilHour);
        tonight.hidden = today !== tonight.dataset.only || over;
    }

    const canvas = card.querySelector('.xmas-snow');
    let stopSnow = () => {};

    const startSnow = () => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const ctx = canvas.getContext('2d');
        let w, h, flakes, frame, last = 0;

        const flake = (anywhere) => {
            const depth = Math.random();              // 0 far, 1 near
            return {
                x: Math.random() * w,
                y: anywhere ? Math.random() * h : -10,
                r: 0.8 + depth * 2.2,
                fall: 18 + depth * 34,                // px per second
                sway: 6 + Math.random() * 14,
                phase: Math.random() * Math.PI * 2,
                alpha: 0.25 + depth * 0.5
            };
        };

        const resize = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            w = window.innerWidth;
            h = window.innerHeight;
            canvas.width = w * dpr;
            canvas.height = h * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.fillStyle = '#fff';
            const count = Math.max(55, Math.min(130, Math.round(w * h / 9000)));
            flakes = Array.from({ length: count }, () => flake(true));
        };

        const draw = (t) => {
            const dt = Math.min((t - last) / 1000, 0.05);   // no jump after a hidden tab
            last = t;
            ctx.clearRect(0, 0, w, h);
            flakes.forEach((f, i) => {
                f.y += f.fall * dt;
                if (f.y > h + 10) f = flakes[i] = flake(false);
                ctx.globalAlpha = f.alpha;
                ctx.beginPath();
                ctx.arc(f.x + Math.sin(t / 1800 + f.phase) * f.sway, f.y, f.r, 0, Math.PI * 2);
                ctx.fill();
            });
            frame = requestAnimationFrame(draw);
        };

        // Phones fire resize when the address bar slides; only a width change resets.
        const onResize = () => {
            if (window.innerWidth !== w || window.innerHeight > h) resize();
        };

        resize();
        window.addEventListener('resize', onResize);
        frame = requestAnimationFrame(t => { last = t; draw(t); });
        stopSnow = () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('resize', onResize);
        };
    };

    // Escape closes a <dialog> natively; every way out lands on the close event.
    card.addEventListener('close', () => {
        stopSnow();
        document.body.style.overflow = '';
    });
    card.addEventListener('click', (e) => {
        if (e.target.closest('[data-close]') || !e.target.closest('.xmas-card')) card.close();
    });

    const open = () => {
        if (document.querySelector('.modal.active')) return;   // never cover an open modal
        card.showModal();
        if (!preview) markSeen();   // now, not on close: a fast reload can beat the close event
        card.focus();   // not the button, which would open wearing a focus ring
        document.body.style.overflow = 'hidden';
        startSnow();
    };

    // Fetch the art only for visitors who will see it, and open once it is ready.
    const art = card.querySelector('.xmas-art');
    art.addEventListener('load', () => setTimeout(open, 600), { once: true });
    art.src = art.dataset.src;
})();
