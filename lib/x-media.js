export const X_MEDIA_EXTENSION_MESSAGE = "Abra a aba Mídia do perfil no X e use a extensão Captura na aba para baixar as fotos em ZIP.";

/** @param {URL | null} page */
export function xMediaProfile(page) {
  if (!page || page.protocol !== "https:" || page.port || page.username || page.password ||
      !/^(?:(?:www|mobile)\.)?(?:x\.com|twitter\.com)$/.test(page.hostname)) return null;
  return page.pathname.match(/^\/([a-z0-9_]{1,15})\/media\/?$/i)?.[1] || null;
}
