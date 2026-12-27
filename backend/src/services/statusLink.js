// Turns what a person pasted into a status page code (the "slug"), or null when it is not one.
// It is a small pure function (no database, no network), so it is easy to test on its own.
//
// Accepted: the bare code ("k7Xa2mQ9pLwz") or a link that ends in /status/<code>, with or
// without "https://", with a trailing slash, a "?query" or a "#part", and any capital letters
// in the website name. Everything else (another path, spaces inside, junk) gives null.

// The codes we create are 12 characters of letters, digits, - and _. The public route accepts 8 to 64.
const SLUG_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const MAX_INPUT_LENGTH = 500;

function extractSlug(input) {
  if (typeof input !== "string") return null;

  const text = input.trim();
  if (!text || text.length > MAX_INPUT_LENGTH) return null;
  if (/\s/.test(text)) return null; // a space or line break inside = not a link we understand

  // 1) just the code
  if (SLUG_PATTERN.test(text)) return text;

  // 2) a link. People often paste it without "https://", so add it when it is missing.
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`;
  let url;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;

  // The path must be exactly /status/<code> (a trailing slash is fine). Query and "#part" are ignored.
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length !== 2 || parts[0] !== "status") return null;
  return SLUG_PATTERN.test(parts[1]) ? parts[1] : null;
}

module.exports = { SLUG_PATTERN, extractSlug };
