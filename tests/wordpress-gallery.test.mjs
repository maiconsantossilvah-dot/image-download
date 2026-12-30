import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../worker/worker.js";

const site = "https://yaoidj.com";
const uploads = "/wp-content/uploads/2026/12/";
const cdn = `https://yaoimangaonline.com${uploads}`;

async function scan(context, path, html, origin = site) {
  const url = origin + path;
  context.mock.method(globalThis, "fetch", async (requested) => {
    assert.equal(String(requested), url);
    return new Response(html, { headers: { "content-type": "text/html" } });
  });
  const response = await worker.fetch(new Request("https://local.test/api/scan", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url }),
  }), {});
  assert.equal(response.status, 200);
  return (await response.json()).images;
}

test("WordPress index returns its work covers", async (context) => {
  const images = await scan(context, "/", `
    <img class="herald-logo" src="${uploads}logo.png">
    <img class="attachment-herald-lay-i wp-post-image" alt="Primeira obra" src="${uploads}cover.jpg">
    <img class="attachment-herald-lay-i wp-post-image" data-srcset="${uploads}small.jpg 240w, ${uploads}large.jpg 800w">
  `);
  assert.deepEqual(images.map(({ alt, source, url }) => [alt, source, url]), [
    ["Primeira obra", "capa da obra", `${site}${uploads}cover.jpg`],
    ["Capa 2", "capa da obra", `${site}${uploads}large.jpg`],
  ]);
});

test("WordPress index excludes covers linking to external promotions", async (context) => {
  const origin = "https://hentaibl.com";
  const images = await scan(context, "/", `
    <a href="https://ads.example/"><img class="attachment-post-thumbnail" src="${uploads}promotion.jpg"></a>
    <a href="/obra/"><img class="attachment-post-thumbnail wp-post-image" src="${uploads}cover.jpg"></a>
    <img src="${uploads}logo.png">
  `, origin);
  assert.deepEqual(images.map(({ source, url }) => [source, url]), [
    ["capa da obra", `${origin}${uploads}cover.jpg`],
  ]);
});

test("WordPress gallery returns the numbered pages for the supported site", async (context) => {
  const origin = "https://hentaibl.com";
  const images = await scan(context, "/obra/", `
    <img class="attachment-full" src="${uploads}cover.jpg">
    <ul class="post-fotos">
      <li><a href="/galeria?id=25&amp;img=2"><img src="${uploads}second.webp"></a></li>
      <li><a href="/galeria?id=25&amp;img=1"><img src="${uploads}first.webp"></a></li>
      <li><a href="/galeria?id=26&amp;img=3"><img src="${uploads}other.webp"></a></li>
    </ul>
    <img class="attachment-post-thumbnail" src="${uploads}recommendation.jpg">
  `, origin);
  assert.deepEqual(images.map(({ alt, url }) => [alt, url]), [
    ["Página 1", `${origin}${uploads}first.webp`],
    ["Página 2", `${origin}${uploads}second.webp`],
  ]);
});

test("WordPress reader returns the entry pages in reading order", async (context) => {
  const images = await scan(context, "/obra/", `
    <img class="attachment-herald-lay-single" src="${uploads}cover.jpg">
    <div class="entry-content herald-entry-content">
      <div class="ad"><script>const html = '</div>';</script></div>
      <p><img class="alignnone wp-image-23" data-src="${cdn}page-1.jpg" src="/placeholder.gif"></p>
      <p><img class="wp-image-25" src="https://unrelated.example${uploads}ad.jpg"></p>
      <figure><img class="wp-image-26" src="${cdn}page-2.jpg"></figure>
      <p><img class="wp-image-27" src="${cdn}page-1.jpg"></p>
    </div>
    <img class="wp-image-40" src="${cdn}outside-entry.jpg">
    <img class="attachment-herald-lay-i" src="${uploads}recommendation.jpg">
  `);
  assert.deepEqual(images.map(({ alt, source, url }) => [alt, source, url]), [
    ["Página 1", "imagem da galeria", `${cdn}page-1.jpg`],
    ["Página 2", "imagem da galeria", `${cdn}page-2.jpg`],
  ]);
});
