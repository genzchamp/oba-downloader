const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { Readable } = require("node:stream");
const { once } = require("node:events");

process.env.COBALT_API_URL = "https://cobalt.example";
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

test("Cobalt proxy follows bounded same-origin redirects and rejects unsafe destinations", async () => {
  const originalGet = axios.get;
  const calls = [];

  try {
    axios.get = async (url, options) => {
      calls.push({ url, options });
      if (url.endsWith("/start.mp4")) {
        return { status: 302, headers: { location: "/final.mp4" }, data: Readable.from([]) };
      }
      return {
        status: 200,
        headers: { "content-type": "video/mp4" },
        data: Readable.from(["video-bytes"])
      };
    };

    const safe = await fetch(`${baseUrl}/cobalt-file?url=${encodeURIComponent("https://cobalt.example/start.mp4")}`);
    assert.equal(safe.status, 200);
    assert.equal(await safe.text(), "video-bytes");
    assert.equal(calls.length, 2);
    assert.equal(calls[0].options.maxRedirects, 0);
    assert.equal(calls[1].url, "https://cobalt.example/final.mp4");

    calls.length = 0;
    axios.get = async (url) => {
      calls.push(url);
      return {
        status: 302,
        headers: { location: "https://attacker.example/collect" },
        data: Readable.from([])
      };
    };
    const unsafe = await fetch(`${baseUrl}/cobalt-file?url=${encodeURIComponent("https://cobalt.example/start.mp4")}`);
    assert.equal(unsafe.status, 502);
    assert.equal(calls.length, 1, "the proxy must not request an external redirect target");

    calls.length = 0;
    axios.get = async (url) => {
      calls.push(url);
      return {
        status: 302,
        headers: { location: "/loop.mp4" },
        data: Readable.from([])
      };
    };
    const loop = await fetch(`${baseUrl}/cobalt-file?url=${encodeURIComponent("https://cobalt.example/start.mp4")}`);
    assert.equal(loop.status, 502);
    assert.equal(calls.length, 5, "the proxy must stop after four redirect hops");
  } finally {
    axios.get = originalGet;
  }
});
