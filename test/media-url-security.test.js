const test = require("node:test");
const assert = require("node:assert/strict");
const { isAllowedTikTokMediaUrl } = require("../lib/media-url-security");

test("accepts HTTPS URLs on approved TikTok media hosts", () => {
  assert.equal(isAllowedTikTokMediaUrl("https://v16.tiktokcdn.com/video.mp4"), true);
  assert.equal(isAllowedTikTokMediaUrl("https://cdn.byteoversea.com/video.mp4"), true);
  assert.equal(isAllowedTikTokMediaUrl("https://tikwm.com/video.mp4"), true);
});

test("accepts approved host subdomains but not deceptive suffixes", () => {
  assert.equal(isAllowedTikTokMediaUrl("https://edge.tiktokv.com/video.mp4"), true);
  assert.equal(isAllowedTikTokMediaUrl("https://tiktokcdn.com.attacker.example/video.mp4"), false);
});

test("rejects non-HTTPS, credentialed, unrelated, and malformed URLs", () => {
  assert.equal(isAllowedTikTokMediaUrl("http://v16.tiktokcdn.com/video.mp4"), false);
  assert.equal(isAllowedTikTokMediaUrl("https://user:pass@v16.tiktokcdn.com/video.mp4"), false);
  assert.equal(isAllowedTikTokMediaUrl("https://example.com/video.mp4"), false);
  assert.equal(isAllowedTikTokMediaUrl("not a URL"), false);
});
