/**
 * @param {string} html
 * @param {URL} base
 * @param {(raw: string) => Record<string, string>} attributes
 */
export function extractNumberedGalleryImages(html, base, attributes) {
  if (!/^(?:www\.)?hentai\.name$/.test(base.hostname)) return null;
  const gallery = base.pathname.match(/^\/g\/(\d+)\/?$/);
  if (!gallery) return null;
  const galleryId = gallery[1];
  const pages = new Map();

  for (const anchor of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)) {
    const link = attributes(anchor[1]);
    if (!(link.class || "").split(/\s+/).includes("gallerythumb")) continue;
    const image = anchor[2].match(/<img\b([^>]*)>/i);
    if (!image) continue;
    const attrs = attributes(image[1]);

    let reader;
    let thumbnail;
    try {
      reader = new URL(link.href, base);
      thumbnail = new URL(attrs["data-src"] || attrs.src, base);
    } catch { continue; }

    const page = reader.pathname.match(/^\/g\/(\d+)\/(\d+)\/?$/);
    if (reader.origin !== base.origin || page?.[1] !== galleryId) continue;
    const number = Number(page[2]);
    if (!Number.isSafeInteger(number) || number < 1 || pages.has(number)) continue;
    if (thumbnail.origin !== "https://pics.hentai.name" || thumbnail.username || thumbnail.password) continue;
    const asset = thumbnail.pathname.match(/^\/(?:\d{3}\/){2}(\d+)\/(\d+)_thumb\.webp$/i);
    if (asset?.[1] !== galleryId || Number(asset[2]) !== number) continue;

    const previewUrl = thumbnail.href;
    thumbnail.pathname = thumbnail.pathname.replace(/_thumb(?=\.webp$)/i, "");
    pages.set(number, {
      id: `gallery-${galleryId}-${number}`,
      url: thumbnail.href,
      previewUrl,
      alt: `Página ${number}`,
      source: "arquivo original da galeria",
      format: "WEBP",
      inline: false,
    });
  }

  if (!pages.size) throw new Error("A galeria não retornou páginas de imagem válidas.");
  return [...pages.entries()].sort(([a], [b]) => a - b).slice(0, 600).map(([, image]) => image);
}
