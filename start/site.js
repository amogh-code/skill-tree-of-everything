// @ts-check
// What every page shares: the branch of pages, Start, and films that only run while they are seen.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Someone who has pulled a leaf before does not need the hand that shows how.
let been = false; try { been = !!localStorage.getItem('skill-tree-been'); } catch { }
const play = been ? 'play.html' : 'play.html?first'; if (been) for (const a of document.querySelectorAll('a[href="play.html?first"]')) a.setAttribute('href', play);
addEventListener('keydown', e => { if (e.key === 'Enter' && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.altKey && !(e.target instanceof Element && e.target.closest('a,button,input,summary'))) location.href = play; });

// On a phone the pages hang from one twig above Start.
const nav = document.querySelector('.branch'), twig = nav.querySelector('.twig'), open = on => { nav.classList.toggle('open', on); twig.setAttribute('aria-expanded', String(on)); };
twig.addEventListener('click', () => open(!nav.classList.contains('open')));
addEventListener('pointerdown', e => { if (!nav.contains(/** @type {Node} */(e.target))) open(false); }); addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { open(false); twig.focus(); } }); addEventListener('pageshow', () => open(false));

// Reading down, the leaves lift out of the way and Start stays. Going back up brings them down again.
let was = 0; addEventListener('scroll', () => { const y = scrollY; if (Math.abs(y - was) < 6) return; nav.classList.toggle('away', y > was && y > 80 && !nav.classList.contains('open')); was = y; }, { passive: true });

// The big Start and the small one are never on the screen together.
const big = [...document.querySelectorAll('.hero .go, .end .go')]; if (big.length && 'IntersectionObserver' in window) { const seen = new Set(), io = new IntersectionObserver(es => { for (const e of es) e.isIntersecting && e.target.getClientRects().length ? seen.add(e.target) : seen.delete(e.target); nav.classList.toggle('bare', seen.size > 0); }); big.forEach(b => io.observe(b)); }

for (const v of /** @type {NodeListOf<HTMLVideoElement>} */(document.querySelectorAll('video[data-film]'))) { if (calm) { v.preload = 'none'; continue; } new IntersectionObserver(es => { if (es[es.length - 1].isIntersecting) v.play().catch(() => { }); else v.pause(); }, { threshold: .1 }).observe(v); }

// The first picture of the tool is on its way while you read.
const warm = () => { for (const f of ['data/tree.bin', 'data/ripe.json']) { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = f; document.head.append(l); } }; addEventListener('load', () => setTimeout(warm, 2500));
