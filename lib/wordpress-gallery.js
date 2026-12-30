const UPLOAD_IMAGE_PATH = /^\/wp-content\/uploads\/\d{4}\/\d{2}\/[^/]+\.(?:jpe?g|png|webp|gif|avif)$/i;

/**
 * @param {string} html
 * @param {URL} base
 * @param {{ attributes: (raw: string) => Record<string, string>, bestSrcset: (value: string) => string, formatFromUrl: (url: string) => string }} helpers
 */
export function extractWordPressGalleryImages(html, base, { attributes, bestSrcset, formatFromUrl }) {
  if (/^(?:www\.)?yaoidj\.com$/.test(base.hostname)) {
    return extractHeraldGalleryImages(html, base, { attributes, bestSrcset, formatFromUrl });
  }
  const themeSite = /^(?:www\.)?(mundohentaioficial|hentaibl)\.com$/.exec(base.hostname);
  if (!themeSite) return null;

  const homepage = base.pathname === "/";
  const localCovers = themeSite[1] === "hentaibl";
  const idPrefix = localCovers ? "wp-gallery" : "mundo-hentai";
  const imageClass = homepage ? "attachment-post-thumbnail" : "galeriaConteudoImg";
  const sections = homepage ? [localCovers ? localLinkContents(html, base, attributes) : html] : Array.from(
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
      if (url.origin !== base.origin || url.username || url.password || !UPLOAD_IMAGE_PATH.test(url.pathname)) continue;

      const section = sectionIndex + 1;
      pageNumber += 1;
      const pageLabel = sections.length === 1 ? `Página ${pageNumber}` : `Capítulo ${section}, página ${pageNumber}`;
      images.push({
        id: homepage ? `${idPrefix}-capa-${pageNumber}` : `${idPrefix}-capitulo-${section}-${pageNumber}`,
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

function localLinkContents(html, base, attributes) {
  const contents = [];
  for (const link of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)) {
    const { href } = attributes(link[1]);
    if (!href) continue;
    try {
      if (new URL(href, base).origin === base.origin) contents.push(link[2]);
    } catch { /* Ignore malformed links. */ }
  }
  return contents.join("\n");
}

function heraldEntryContent(html) {
  const entry = /<div\b[^>]*\bclass\s*=\s*(["'])[^"']*\bherald-entry-content\b[^"']*\1[^>]*>/i.exec(html);
  if (!entry) return null;

  const content = html.slice(entry.index + entry[0].length);
  let depth = 1;
  for (const tag of content.matchAll(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|(<\/?div)\b[^>]*>/gi)) {
    if (!tag[2]) continue;
    depth += tag[2].startsWith("</") ? -1 : 1;
    if (depth === 0) return content.slice(0, tag.index);
  }
  return "";
}

function heraldImageUrl(value, base) {
  try {
    const url = new URL(value, base);
    if (url.protocol === "https:" && !url.port && !url.username && !url.password &&
        /^(?:www\.)?(?:yaoidj|yaoimangaonline)\.com$/.test(url.hostname) && UPLOAD_IMAGE_PATH.test(url.pathname)) {
      url.hash = "";
      return url.href;
    }
  } catch { /* Ignore malformed image URLs. */ }
  return null;
}

function extractHeraldGalleryImages(html, base, { attributes, bestSrcset, formatFromUrl }) {
  const entry = heraldEntryContent(html);
  const listing = entry === null;
  const markup = entry ?? html;
  const images = new Map();

  for (const tag of markup.matchAll(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<img\b([^>]*)>/gi)) {
    if (!tag[2]) continue;
    const image = attributes(tag[2]);
    const classes = (image.class || "").split(/\s+/);
    const matches = listing ? classes.includes("attachment-herald-lay-i") : classes.some((name) => /^wp-image-\d+$/.test(name));
    if (!matches) continue;

    const url = [image["data-original"], bestSrcset(image["data-srcset"] || image.srcset || ""), image["data-src"], image.src]
      .filter(Boolean).map((value) => heraldImageUrl(value, base)).find(Boolean);
    if (!url || images.has(url)) continue;

    const number = images.size + 1;
    images.set(url, {
      id: `wp-${listing ? "capa" : "pagina"}-${number}`,
      url,
      previewUrl: url,
      alt: listing ? (image.alt || `Capa ${number}`).slice(0, 220) : `Página ${number}`,
      source: listing ? "capa da obra" : "imagem da galeria",
      format: formatFromUrl(url),
      inline: false,
    });
    if (images.size === 600) break;
  }

  return [...images.values()];
}
