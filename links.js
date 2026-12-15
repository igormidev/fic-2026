// Old invitations may have a fragment ending in /profile. Discard everything before it.
export function readLink(hash, search = '', path = '') {
  const legacy = hash.split('/')[1];
  const query = new URLSearchParams(search).get('inicio');
  const page = path.match(/\/p([1-9])\.html$/)?.[1];
  return legacy || query || page || '1';
}

export function profileIndex(people, profile) {
  if (/^[1-9]$/.test(profile) && Number(profile) <= people.length) return Number(profile) - 1;
  return Math.max(
    0,
    people.findIndex(({ id }) => id === profile),
  );
}

export function shareLink(page, number) {
  if (!Number.isInteger(number) || number < 1 || number > 9)
    throw new RangeError('Invalid profile');
  const url = new URL('p' + number + '.html', page);
  url.searchParams.set('inicio', String(number));
  return url.href;
}
