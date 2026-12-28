const status = document.querySelector("#status");
const collect = document.querySelector("#collect");

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const url = tab?.url ? new URL(tab.url) : null;
const isGalleryTab = url?.protocol === "https:" && /^(?:www\.)?hentaidatia\.com$/.test(url.hostname);

if (!isGalleryTab || /^\/entrar\/?$/.test(url.pathname)) {
  status.textContent = "Abra a galeria no Hentai da Tia enquanto estiver logado.";
} else {
  status.textContent = "O download será preparado nesta aba. Mantenha a galeria aberta.";
  collect.disabled = false;
  collect.addEventListener("click", async () => {
    collect.disabled = true;
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["collect.js"] });
      window.close();
    } catch {
      status.textContent = "A aba mudou ou o navegador bloqueou o acesso. Reabra a extensão na galeria.";
      collect.disabled = false;
    }
  });
}
