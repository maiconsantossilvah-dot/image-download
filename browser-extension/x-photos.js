import { fetchImageWithRetry, imageToZip, mergeZipParts } from "../lib/zip-batches.js";
import { xMediaProfile } from "../lib/x-media.js";

function xPhoto(source) {
  if (!source) return null;
  let display;
  try { display = new URL(source); } catch { return null; }
  if (display.origin !== "https://pbs.twimg.com" || display.username || display.password) return null;
  const match = display.pathname.match(/^\/media\/([\w-]+)(?:\.(jpe?g|png|webp|avif))?(?::[\w-]+)?$/i);
  if (!match) return null;
  const [, id, extension] = match;
  const format = (display.searchParams.get("format") || extension || "jpg").toLowerCase();
  if (!/^(?:jpe?g|png|webp|avif)$/.test(format)) return null;
  const url = `https://pbs.twimg.com/media/${id}?format=${format}&name=orig`;
  return { id, url, preview: display.href, name: `${id}.${format}` };
}

export function collectXPhotos(document, photos) {
  const column = document.querySelector('main [data-testid="primaryColumn"]') || document.querySelector("main");
  for (const image of column?.querySelectorAll("img") || []) {
    if (!image.closest('[role="listitem"], [data-testid="tweetPhoto"], a[href*="/status/"]') ||
        image.closest('a[href*="/video/"], [data-testid="videoPlayer"], [data-testid="previewInterstitial"]')) continue;
    const photo = xPhoto(image.currentSrc) || xPhoto(image.src);
    if (photo && !photos.has(photo.id)) photos.set(photo.id, photo);
  }
}

export async function scanXPhotos(page, profile, status, finish) {
  const photos = new Map();
  let lastProgress = performance.now();
  let previousPosition;
  let previousCount = 0;
  let finished = false;
  finish.addEventListener("click", () => { finished = true; }, { once: true });
  window.scrollTo({ top: 0, behavior: "instant" });
  while (!finished) {
    const currentPage = new URL(location.href);
    if (currentPage.origin !== page.origin || xMediaProfile(currentPage)?.toLowerCase() !== profile.toLowerCase()) {
      throw new Error("A página mudou. Abra a aba Mídia do perfil para tentar de novo.");
    }
    collectXPhotos(document, photos);
    if (photos.size && !previousCount) finish.textContent = "Baixar as fotos encontradas";
    if (photos.size !== previousCount || window.scrollY !== previousPosition) {
      previousCount = photos.size;
      previousPosition = window.scrollY;
      lastProgress = performance.now();
    }
    status.textContent = `Captura · Procurando fotos em @${profile}… Total encontrado: ${photos.size}.`;
    if (performance.now() - lastProgress >= 5_000) break;
    window.scrollBy({ top: window.innerHeight * 0.75, behavior: "instant" });
    await new Promise((resolve) => setTimeout(resolve, 350));
  }
  if (!photos.size) throw new Error("Nenhuma foto encontrada. Confira se o X está exibindo as fotos na aba Mídia e tente de novo.");
  return [...photos.values()];
}

export async function zipXPhotos(photos, status) {
  const parts = [];
  let firstError;
  for (const [index, photo] of photos.entries()) {
    status.textContent = `Captura · Baixando foto ${index + 1} de ${photos.length}…`;
    let image;
    try {
      image = await fetchImageWithRetry(photo, (url) => url, (attempt, total) => {
        status.textContent = `Captura · Foto ${index + 1} de ${photos.length}, tentativa ${attempt} de ${total}…`;
      }, async (url, options) => {
        const request = { ...options, mode: "cors", credentials: "omit", redirect: "error" };
        const response = await fetch(url, request);
        if ((response.status === 404 || response.status === 400) && url !== photo.preview) {
          await response.body?.cancel();
          return fetch(photo.preview, request);
        }
        return response;
      });
    } catch (error) {
      firstError ??= error;
      continue;
    }
    parts.push(await imageToZip(photo.name, image));
  }
  if (!parts.length) throw firstError || new Error("Nenhuma foto foi baixada.");
  return { zip: await mergeZipParts(parts), downloaded: parts.length };
}
