import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../worker/worker.js";

test("Mundo Hentai scanner returns only ordered gallery pages", async () => {
  const originalFetch = globalThis.fetch;
  const article = "https://mundohentaioficial.com/outra-galeria/";
  const html = `
    <title>Outra Galeria - Mundo Hentai</title>
    <img src="https://mundohentaioficial.com/wp-content/uploads/2022/05/logo.png">
    <ul class="post-fotos">
      <li><a href="https://mundohentaioficial.com/galeria?id=123456&img=2"><img src="https://mundohentaioficial.com/wp-content/uploads/2025/01/02.jpg"></a></li>
      <li><a href="https://mundohentaioficial.com/galeria?id=123456&img=1"><img src="https://mundohentaioficial.com/wp-content/uploads/2025/01/01.jpg"></a></li>
      <li><a href="https://mundohentaioficial.com/galeria?id=999999&img=3"><img src="https://mundohentaioficial.com/wp-content/uploads/2025/01/unrelated.jpg"></a></li>
    </ul>
    <img src="https://mundohentaioficial.com/wp-content/uploads/2025/01/recommendation.jpg">`;
  globalThis.fetch = async (url) => {
    assert.equal(String(url), article);
    return new Response(html, { headers: { "content-type": "text/html" } });
  };
  try {
    const response = await worker.fetch(new Request("https://local.test/api/scan", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: article }),
    }), {});
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(result.images.map(({ id, url }) => [id, url]), [
      ["mundo-hentai-123456-1", "https://mundohentaioficial.com/wp-content/uploads/2025/01/01.jpg"],
      ["mundo-hentai-123456-2", "https://mundohentaioficial.com/wp-content/uploads/2025/01/02.jpg"],
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Mundo Hentai returns the covers from its homepage", async (context) => {
  const site = "https://mundohentaioficial.com/";
  const uploads = "/wp-content/uploads/2026/12/";
  context.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(String(url), site);
    return new Response(`
      <title>Mundo Hentai</title>
      <img src="${uploads}banner.gif">
      <img class="attachment-post-thumbnail wp-post-image" src="${uploads}first.jpg" alt="Primeira obra">
      <img class="attachment-post-thumbnail" src="${uploads}second.jpg" srcset="${uploads}second.jpg 240w, ${uploads}second-large.jpg 800w">
      <img class="attachment-post-thumbnail-ad" src="${uploads}ad.jpg">
    `, { headers: { "content-type": "text/html" } });
  });

  const response = await worker.fetch(new Request("https://local.test/api/scan", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: site }),
  }), {});
  assert.equal(response.status, 200);
  const { images } = await response.json();
  assert.deepEqual(images.map(({ alt, url }) => [alt, url]), [
    ["Primeira obra", new URL(`${uploads}first.jpg`, site).href],
    ["Capa 2", new URL(`${uploads}second-large.jpg`, site).href],
  ]);
});

test("Mundo Hentai returns original images in chapter order", async (context) => {
  const article = "https://mundohentaioficial.com/colecao/";
  const uploads = "/wp-content/uploads/2026/12/";
  context.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(String(url), article);
    return new Response(`
      <title>Coleção - Mundo Hentai</title>
      <img class="attachment-full" src="${uploads}cover.jpg">
      <div class="galeriaConteudo" id="galeria-1" style="display: none;">
        <img class="galeriaConteudoImg" src="/placeholder.gif" data-src="${uploads}01.webp">
        <img class="galeriaConteudoImg" data-src="https://unrelated.example${uploads}ignore.jpg">
        <img class="galeriaConteudoImg" src="${uploads}02.webp">
        <img src="${uploads}banner.gif">
      </div>
      <div class='galeriaConteudo' id='galeria-2'>
        <img class="galeriaConteudoImg" data-src="${uploads}01.webp">
      </div>
      <img class="attachment-post-thumbnail" src="${uploads}recommendation.jpg">
    `, { headers: { "content-type": "text/html" } });
  });

  const response = await worker.fetch(new Request("https://local.test/api/scan", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: article }),
  }), {});
  assert.equal(response.status, 200);
  const { images } = await response.json();
  assert.deepEqual(images.map(({ alt, url }) => [alt, url]), [
    ["Capítulo 1, página 1", new URL(`${uploads}01.webp`, article).href],
    ["Capítulo 1, página 2", new URL(`${uploads}02.webp`, article).href],
    ["Capítulo 2, página 1", new URL(`${uploads}01.webp`, article).href],
  ]);
  assert.equal(new Set(images.map(({ id }) => id)).size, images.length);
});
