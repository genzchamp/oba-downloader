const ALLOWED_TIKTOK_MEDIA_HOSTS = [
  "tiktokcdn.com",
  "tiktokv.com",
  "byteoversea.com",
  "ibytedtos.com",
  "akamaized.net",
  "tikwm.com",
  "tiktokcdn-us.com",
  "bytecdn.cn"
];

function isAllowedTikTokMediaUrl(value) {
  let parsed;
  try {
    parsed = value instanceof URL ? value : new URL(value);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  return ALLOWED_TIKTOK_MEDIA_HOSTS.some(
    domain => host === domain || host.endsWith("." + domain)
  );
}

module.exports = { isAllowedTikTokMediaUrl };
