const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { Readable } = require("node:stream");
const { once } = require("node:events");
const axios = require("axios");
const app = require("../index");

let server;
let baseUrl;

test.before(async () => {
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) {
    server.close();
    await once(server, "close");
  }
});

test("media proxy rejects unsafe hosts and validates each redirect before following it", async () => {
  const originalGet = axios.get;
  const calls = [];

  try {
    axios.get = async (url, options) => {
      calls.push({ url, options });

      if (url.includes("malicious-redirect")) {
        return {
          status: 302,
          headers: { location: "https://attacker.example/collect" },
          data: Readable.from([])
        };
      }

      if (url.includes("safe-redirect")) {
        return {
          status: 302,
          headers: { location: "https://cdn.byteoversea.com/final.mp4" },
          data: Readable.from([])
        };
      }

      return {
        status: 200,
        headers: { "content-type": "video/mp4" },
        data: Readable.from(["video-bytes"])
      };
    };

    const invalid = await fetch(
      `${baseUrl}/file?url=${encodeURIComponent("https://attacker.example/video.mp4")}`
    );
    assert.equal(invalid.status, 400);
    assert.equal(calls.length, 0, "unsafe initial hosts must not be requested");

    const maliciousRedirect = await fetch(
      `${baseUrl}/file?url=${encodeURIComponent("https://v16.tiktokcdn.com/malicious-redirect.mp4")}`
    );
    assert.equal(maliciousRedirect.status, 502);
    assert.equal(calls.length, 1, "the proxy must stop before requesting an unapproved redirect target");
    assert.equal(calls[0].options.maxRedirects, 0, "Axios automatic redirects must be disabled");

    calls.length = 0;
    const safeRedirect = await fetch(
      `${baseUrl}/file?url=${encodeURIComponent("https://v16.tiktokcdn.com/safe-redirect.mp4")}`
    );
    assert.equal(safeRedirect.status, 200);
    assert.equal(await safeRedirect.text(), "video-bytes");
    assert.equal(calls.length, 2, "an approved redirect may be followed after validation");
    assert.equal(calls[1].url, "https://cdn.byteoversea.com/final.mp4");
  } finally {
    axios.get = originalGet;
  }
});
