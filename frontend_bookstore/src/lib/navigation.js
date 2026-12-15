const DEFAULT_HOME_LINK = { label: 'Inicio', to: '/', children: [], fixed: true };

function isHomeLink(item) {
  return item?.fixed === true || ((item?.label || '').trim().toLocaleLowerCase('es') === 'inicio' && (item?.to || '/') === '/');
}

export function ensureDefaultHomeLink(items = []) {
  const navigationItems = Array.isArray(items) ? items : [];
  const existingHome = navigationItems.find(isHomeLink);
  const homeLink = existingHome
    ? { ...existingHome, ...DEFAULT_HOME_LINK, children: Array.isArray(existingHome.children) ? existingHome.children : [] }
    : { ...DEFAULT_HOME_LINK };
  return [homeLink, ...navigationItems.filter((item) => !isHomeLink(item))];
}
