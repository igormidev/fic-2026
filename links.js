// Keep the access code and profile in the fragment, outside the HTTP request.
export function readLink(hash) {
  const [code, profile] = hash.replace(/^#/, '').split('/');
  return { code, profile };
}

export function profileIndex(people, profile) {
  return Math.max(
    0,
    people.findIndex(({ id }) => id === profile),
  );
}

export function shareLink(page, code, profile) {
  const url = new URL(page);
  url.search = '';
  url.hash = code + '/' + profile;
  return url.href;
}
