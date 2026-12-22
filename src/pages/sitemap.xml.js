// Plan du site pour les moteurs de recherche.
const pages = [
  { path: '/', priority: '1.0' },
  { path: '/infos-pratiques', priority: '0.9' },
  { path: '/comment-se-rendre', priority: '0.9' },
  { path: '/covoiturage', priority: '0.7' },
  { path: '/inviter', priority: '0.8' },
  { path: '/jy-serai', priority: '0.8' },
  { path: '/temoignages', priority: '0.7' },
  { path: '/faire-un-don', priority: '0.6' },
  { path: '/photos', priority: '0.5' },
  { path: '/mon-verset', priority: '0.5' },
  { path: '/confidentialite', priority: '0.2' },
];

export function GET({ site }) {
  const lastmod = new Date().toISOString().slice(0, 10);
  const urls = pages
    .map((p) => `  <url><loc>${new URL(p.path, site).href}</loc><lastmod>${lastmod}</lastmod><priority>${p.priority}</priority></url>`)
    .join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
}
