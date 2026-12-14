// Each invitation has its own static preview. Only the URL fragment contains the code.
export function readLink(hash, search = '', path = '') {
  const [code, legacy] = hash.replace(/^#/, '').split('/');
  const query = new URLSearchParams(search).get('inicio');
  const page = path.match(/\/p([1-9])\.html$/)?.[1];
  return { code, profile: legacy || query || page };
}

export function profileIndex(people, profile) {
  if (/^[1-9]$/.test(profile) && Number(profile) <= people.length) return Number(profile) - 1;
  return Math.max(
    0,
    people.findIndex(({ id }) => id === profile),
  );
}

export function shareLink(page, code, number) {
  if (!Number.isInteger(number) || number < 1 || number > 9)
    throw new RangeError('Invalid profile');
  const url = new URL('p' + number + '.html', page);
  url.searchParams.set('inicio', String(number));
  url.hash = code;
  return url.href;
}
