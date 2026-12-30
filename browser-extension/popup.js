import { xMediaProfile } from "../lib/x-media.js";

const status = document.querySelector("#status");
const collect = document.querySelector("#collect");

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const url = tab?.url ? new URL(tab.url) : null;
const profile = xMediaProfile(url);
const isTiaGallery = url?.protocol === "https:" && /^(?:www\.)?hentaidatia\.com$/.test(url.hostname) &&
  !/^\/entrar\/?$/.test(url.pathname);

if (!profile && !isTiaGallery) {
  status.textContent = "Abra a aba Mídia de um perfil no X ou uma galeria no Hentai da Tia com o login ativo.";
} else {
  status.textContent = profile
    ? `A Captura vai rolar a aba Mídia de @${profile} para encontrar as fotos. Mantenha esta aba aberta.`
    : "O download será preparado nesta aba. Mantenha a galeria aberta.";
  if (profile) collect.textContent = "Baixar fotos em ZIP";
  collect.disabled = false;
  collect.addEventListener("click", async () => {
    collect.disabled = true;
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["collect.js"] });
      window.close();
    } catch {
      status.textContent = "A aba mudou ou o navegador bloqueou o acesso. Reabra a extensão na aba desejada.";
      collect.disabled = false;
    }
  });
}
