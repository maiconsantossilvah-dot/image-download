/**
 * @param {string} html
 * @param {URL} base
 * @param {{ attributes: (raw: string) => Record<string, string>, bestSrcset: (value: string) => string, formatFromUrl: (url: string) => string }} helpers
 */
export function extractWordPressGalleryImages(html, base, { attributes, bestSrcset, formatFromUrl }) {
  if (!/^(?:www\.)?mundohentaioficial\.com$/.test(base.hostname)) return null;

  const homepage = base.pathname === "/";
  const imageClass = homepage ? "attachment-post-thumbnail" : "galeriaConteudoImg";
  const sections = homepage ? [html] : Array.from(
    html.matchAll(/<div\b[^>]*\bclass\s*=\s*(["'])[^"']*\bgaleriaConteudo\b[^"']*\1[^>]*>([\s\S]*?)<\/div\s*>/gi),
    (match) => match[2],
  );

  const images = [];
  for (const [sectionIndex, markup] of sections.entries()) {
    let pageNumber = 0;
    for (const tag of markup.matchAll(/<img\b([^>]*)>/gi)) {
      const image = attributes(tag[1]);
      if (!image.class?.split(/\s+/).includes(imageClass)) continue;

      const rawUrl = bestSrcset(image["data-srcset"] || image.srcset || "") || image["data-src"] || image.src;
      if (!rawUrl) continue;
      let url;
      try { url = new URL(rawUrl, base); }
      catch { continue; }
      if (url.origin !== base.origin || url.username || url.password ||
          !/^\/wp-content\/uploads\/\d{4}\/\d{2}\/[^/]+\.(?:jpe?g|png|webp|gif|avif)$/i.test(url.pathname)) continue;

      const section = sectionIndex + 1;
      pageNumber += 1;
      const pageLabel = sections.length === 1 ? `Página ${pageNumber}` : `Capítulo ${section}, página ${pageNumber}`;
      images.push({
        id: homepage ? `mundo-hentai-capa-${pageNumber}` : `mundo-hentai-capitulo-${section}-${pageNumber}`,
        url: url.href,
        previewUrl: url.href,
        alt: homepage ? (image.alt || `Capa ${pageNumber}`).slice(0, 220) : pageLabel,
        source: homepage ? "capa da obra" : "imagem da galeria",
        format: formatFromUrl(url.href),
        inline: false,
      });
      if (images.length === 600) return images;
    }
  }

  return images.length ? images : null;
}
