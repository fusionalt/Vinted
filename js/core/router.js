/* Navigation par l'adresse : #/stock, #/argent/stats… Le bouton retour fonctionne. */
export const parse = (hash = location.hash) => {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?');
  const [page = '', ...rest] = path.split('/').filter(Boolean);
  return { page: page || 'accueil', sub: rest.join('/'), query: new URLSearchParams(query) };
};
export function go(path) { const next = '#/' + path; if (location.hash === next) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = next; }
