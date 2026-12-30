import { fetchImagesZipPart, fetchImageWithRetry, uniqueZipItemNames } from "../lib/zip-batches.js";
import { xMediaProfile } from "../lib/x-media.js";
import { scanXPhotos, zipXPhotos } from "./x-photos.js";

function galleryImageUrl(image, page) {
  const resolve = (value) => {
    if (!value) return null;
    try {
      const url = new URL(value, page);
      return url.origin === page.origin &&
        /^\/wp-content\/uploads\/\d{4}\/\d{2}\/[^/]+\.(?:jpe?g|png|webp|gif|avif)$/i.test(url.pathname) ? url : null;
    } catch {
      return null;
    }
  };

  const full = resolve(image.getAttribute("data-original")) || resolve(image.getAttribute("data-full"));
  if (full) return full;

  const sizes = [image.getAttribute("srcset"), image.getAttribute("data-srcset")]
    .filter(Boolean).join(",").split(",").map((entry) => {
      const [src, size = "0w"] = entry.trim().split(/\s+/);
      const scale = size.endsWith("x") ? 10_000 : 1;
      return { url: resolve(src), score: (parseFloat(size) || 0) * scale };
    }).filter((entry) => entry.url).sort((a, b) => b.score - a.score);

  return sizes[0]?.url || resolve(image.getAttribute("data-lazy-src")) ||
    resolve(image.getAttribute("data-src")) || resolve(image.getAttribute("src"));
}

function galleryImages(page) {
  for (const gallery of document.querySelectorAll("ul.post-fotos")) {
    const pages = new Map();
    let galleryId;
    for (const link of gallery.querySelectorAll("li a[href]")) {
      const image = link.querySelector("img");
      if (!image) continue;
      try {
        const reader = new URL(link.getAttribute("href"), page);
        if (reader.origin !== page.origin || !/^\/galeria\/?$/.test(reader.pathname)) continue;
        const id = reader.searchParams.get("id") || "";
        const number = reader.searchParams.get("img") || "";
        const index = Number(number);
        if (!/^\d+$/.test(id) || !/^\d+$/.test(number) || !Number.isSafeInteger(index) || index < 1) continue;
        if ((galleryId && galleryId !== id) || pages.has(index)) continue;
        const url = galleryImageUrl(image, page);
        if (!url) continue;
        const name = decodeURIComponent(url.pathname.split("/").at(-1));
        galleryId = id;
        pages.set(index, { url: url.href, name });
      } catch {
        // Ignore malformed links in the gallery.
      }
    }
    if (pages.size) return uniqueZipItemNames([...pages.entries()].sort(([a], [b]) => a - b).map(([, image]) => image));
  }
  return [];
}

function saveZip(zip, name) {
  const anchor = document.createElement("a");
  const zipUrl = URL.createObjectURL(zip);
  anchor.href = zipUrl;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(zipUrl), 60_000);
}

async function downloadGallery() {
  const page = new URL(location.href);
  const profile = xMediaProfile(page);
  const isTiaGallery = page.protocol === "https:" && /^(?:www\.)?hentaidatia\.com$/.test(page.hostname);
  if (!profile && !isTiaGallery) return;
  const panelId = "captura-aba-download";
  const existing = document.getElementById(panelId);
  if (existing?.dataset.busy === "true") return;
  existing?.remove();

  const host = document.createElement("div");
  host.id = panelId;
  host.dataset.busy = "true";
  const shadow = host.attachShadow({ mode: "closed" });
  const panel = document.createElement("div");
  const status = document.createElement("div");
  status.setAttribute("role", "status");
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "Fechar";
  close.hidden = true;
  close.addEventListener("click", () => host.remove());

  Object.assign(panel.style, {
    position: "fixed", right: "16px", bottom: "16px", zIndex: "2147483647",
    maxWidth: "min(380px, calc(100vw - 32px))", boxSizing: "border-box", padding: "14px 16px",
    borderRadius: "10px", border: "1px solid #61834a", backgroundColor: "#0b1412", color: "#f2faf5",
    font: "14px/1.5 system-ui, sans-serif", overflowWrap: "anywhere",
  });
  Object.assign(close.style, { marginTop: "8px", cursor: "pointer" });
  panel.append(status, close);
  shadow.append(panel);
  document.body.append(host);

  try {
    if (profile) {
      const finish = document.createElement("button");
      finish.type = "button";
      finish.textContent = "Parar a busca";
      Object.assign(finish.style, { marginTop: "8px", cursor: "pointer" });
      panel.insertBefore(finish, close);
      const photos = await scanXPhotos(page, profile, status, finish).finally(() => finish.remove());
      const { zip, downloaded } = await zipXPhotos(photos, status);
      saveZip(zip, `${profile}-fotos.zip`);
      const failed = photos.length - downloaded;
      status.textContent = `Captura · Download iniciado. Fotos no ZIP: ${downloaded}.` +
        (failed ? ` Fotos indisponíveis: ${failed}.` : "");
      return;
    }

    const siteDownload = [...document.querySelectorAll('a[href*="hdmd_download="]')].find((link) =>
      link.origin === page.origin && link.pathname === page.pathname &&
      new URLSearchParams(link.search).get("hdmd_download") === "1");
    if (siteDownload) {
      siteDownload.click();
      status.textContent = "Captura · ZIP solicitado ao site. Acompanhe o download pelo navegador.";
      return;
    }

    const items = galleryImages(page);
    if (!items.length) throw new Error("Nenhuma imagem da galeria foi encontrada. Abra a página da obra enquanto estiver logado.");

    status.textContent = `Captura · Preparando ${items.length} imagens…`;
    const zip = await fetchImagesZipPart(items, (item) => fetchImageWithRetry(
      item,
      (url) => url,
      (attempt, total) => { status.textContent = `Captura · Tentativa ${attempt} de ${total} para ${item.name}…`; },
      (url, options) => fetch(url, { ...options, mode: "same-origin", credentials: "same-origin" }),
    ), { parts: [] }, (done, total) => {
      status.textContent = `Captura · ${done} de ${total} imagens baixadas.`;
    });

    const slug = page.pathname.split("/").filter(Boolean).at(-1)?.replace(/[^a-z0-9_-]/gi, "-") || "galeria";
    saveZip(zip, `${slug}.zip`);
    status.textContent = `Captura · Download iniciado. O ZIP contém ${items.length} imagens.`;
  } catch (error) {
    status.textContent = `Captura · ${error instanceof Error ? error.message : "Não foi possível baixar a galeria."}`;
  } finally {
    host.dataset.busy = "false";
    close.hidden = false;
  }
}

void downloadGallery();
