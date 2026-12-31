import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../worker/worker.js";

test("numbered gallery returns full pages in reading order with thumbnail previews", async (context) => {
  const page = "https://www.hentai.name/g/123456/";
  const cdn = "https://pics.hentai.name/000/123/123456";
  context.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(String(url), page);
    return new Response(`
      <img src="${cdn}/poster.webp">
      <a class="gallerythumb" href="/g/123456/2/"><img src="${cdn}/2_thumb.webp"></a>
      <a href="/g/123456/1/" class="gallerythumb"><img data-src="${cdn}/1_thumb.webp" src="/placeholder.gif"></a>
      <a class="gallerythumb" href="/g/123456/2/"><img src="${cdn}/2_thumb.webp"></a>
      <a class="gallerythumb" href="/g/123456/3/"><img src="${cdn}/4_thumb.webp"></a>
      <a class="gallerythumb" href="/g/123456/5/"><img src="https://images.example/000/123/123456/5_thumb.webp"></a>
      <a class="gallerythumb" href="/g/123457/1/"><img src="https://pics.hentai.name/000/123/123457/1_thumb.webp"></a>
    `, { headers: { "content-type": "text/html" } });
  });
  const response = await worker.fetch(new Request("https://local.test/api/scan", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: page }),
  }), {});

  assert.equal(response.status, 200);
  const { images } = await response.json();
  assert.deepEqual(images.map(({ alt, url, previewUrl }) => [alt, url, previewUrl]), [
    ["Página 1", `${cdn}/1.webp`, `${cdn}/1_thumb.webp`],
    ["Página 2", `${cdn}/2.webp`, `${cdn}/2_thumb.webp`],
  ]);
});
