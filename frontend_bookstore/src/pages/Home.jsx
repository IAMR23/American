import { useEffect, useMemo, useState } from 'react';
import { FiArrowDown, FiArrowUp, FiImage, FiMenu, FiPlus, FiSave, FiTrash2, FiX } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import ClipboardImageButton from '../components/ClipboardImageButton.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api, assetUrl } from '../lib/api.js';
import { convertImageToWebp } from '../lib/images.js';
import { ensureDefaultHomeLink } from '../lib/navigation.js';
import './Home.css';

const STORAGE_KEY = 'book-store-home-page-v1';

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function readSavedPage() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved && Array.isArray(saved.navLinks) && Array.isArray(saved.cards)
      ? { ...saved, karaokeUrl: saved.karaokeUrl || 'https://www.american-karaoke.com/', navLinks: ensureDefaultHomeLink(saved.navLinks) }
      : null;
  } catch {
    return null;
  }
}

function EditableLink({ to, children, className = '' }) {
  if (/^(https?:)?\/\//i.test(to)) return <a className={className} href={to} target="_blank" rel="noreferrer">{children}</a>;
  return <Link className={className} to={to || '/'}>{children}</Link>;
}

function EditableCard({ card, index, setDraft }) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const update = (key, value) => setDraft((current) => ({ ...current, cards: current.cards.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item) }));
  const routeSuffix = (card.to || '').replace(/^\/?generos\//, '').replace(/^\//, '');
  const updateRoute = (value) => update('to', `/generos/${value.replace(/^\/?generos\//, '').replace(/^\/+/, '')}`);
  const remove = () => setDraft((current) => ({ ...current, cards: current.cards.filter((_, itemIndex) => itemIndex !== index) }));

  async function uploadImageFile(file) {
    if (!file) return;
    setUploading(true);
    setUploadError('');
    try {
      const webpFile = await convertImageToWebp(file);
      const body = new FormData();
      body.set('name', `Portada de inicio ${card.label || index + 1}`);
      body.set('image', webpFile, webpFile.name);
      const result = await api('/admin/backgrounds', { method: 'POST', body });
      const uploaded = result?.item || result?.background || result;
      const imageUrl = uploaded?.image?.detail || uploaded?.image?.thumbnail || uploaded?.url;
      if (!imageUrl) throw new Error('La imagen se subió, pero no se recibió su dirección.');
      update('image', imageUrl);
    } catch (error) {
      setUploadError(error.message);
    } finally {
      setUploading(false);
    }
  }

  function uploadImage(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    return uploadImageFile(file);
  }

  return <article className="home-cover-card is-editing">
    <div className="home-cover-preview">{card.image ? <img src={card.image} alt="" /> : <FiImage />}</div>
    <div className="home-cover-fields"><div className="image-source-actions"><label className={`home-cover-upload ${uploading ? 'is-uploading' : ''}`}><span>{uploading ? 'Convirtiendo y subiendo…' : 'Subir imagen'}</span><input type="file" accept="image/png,image/jpeg,image/webp,image/avif" disabled={uploading} onChange={uploadImage} /></label><ClipboardImageButton onImage={uploadImageFile} disabled={uploading} /></div>{uploadError && <small className="home-cover-upload-error" role="alert">{uploadError}</small>}<label><span>Ruta</span><div className="genre-route-field"><strong>/generos/</strong><input value={routeSuffix} onChange={(event) => updateRoute(event.target.value)} placeholder="aventura" /></div></label><button className="remove-cover" type="button" onClick={remove} disabled={uploading}><FiTrash2 /> Eliminar cuadro</button></div>
  </article>;
}

function updateNestedItem(items, path, updater) {
  const [targetIndex, ...rest] = path;
  return items.map((item, index) => {
    if (index !== targetIndex) return item;
    if (!rest.length) return updater(item);
    return { ...item, children: updateNestedItem(item.children || [], rest, updater) };
  });
}

function updateNestedList(items, parentPath, updater) {
  if (!parentPath.length) return updater(items);
  return updateNestedItem(items, parentPath, (item) => ({ ...item, children: updater(item.children || []) }));
}

function cleanNavigation(items = []) {
  return items
    .filter((item) => (item.label || '').trim())
    .map((item) => ({ ...item, label: item.label.trim(), to: (item.to || '').trim() || '/', children: cleanNavigation(item.children || []) }));
}

function NavigationEditorItem({ item, path, position, total, onUpdate, onAddChild, onRemove, onMove }) {
  const children = Array.isArray(item.children) ? item.children : [];
  return <article className="home-navigation-editor-item">
    <div className="home-navigation-editor-fields">
      <label><span>Palabra</span><input value={item.label} disabled={item.fixed} onChange={(event) => onUpdate(path, 'label', event.target.value)} placeholder="Aventura" /></label>
      <label><span>Ruta o enlace</span><input value={item.to || ''} disabled={item.fixed} onChange={(event) => onUpdate(path, 'to', event.target.value)} placeholder="/generos/aventura" /></label>
    </div>
    {item.fixed ? <div className="home-navigation-fixed-label">Elemento predeterminado</div> : <div className="home-navigation-editor-actions">
      <button type="button" onClick={() => onMove(path, -1)} disabled={position === 0 || (path.length === 1 && position === 1)} aria-label={`Subir ${item.label}`}><FiArrowUp /></button>
      <button type="button" onClick={() => onMove(path, 1)} disabled={position === total - 1} aria-label={`Bajar ${item.label}`}><FiArrowDown /></button>
      <button type="button" className="add-child" onClick={() => onAddChild(path)}><FiPlus /> Subapartado</button>
      <button type="button" className="remove-item" onClick={() => onRemove(path)} aria-label={`Eliminar ${item.label}`}><FiTrash2 /></button>
    </div>}
    {!!children.length && <div className="home-navigation-editor-children">{children.map((child, index) => <NavigationEditorItem item={child} path={[...path, index]} position={index} total={children.length} onUpdate={onUpdate} onAddChild={onAddChild} onRemove={onRemove} onMove={onMove} key={`${path.join('-')}-${index}`} />)}</div>}
  </article>;
}

export default function Home() {
  const { user } = useAuth();
  const [page, setPage] = useState(null);
  const [draft, setDraft] = useState(null);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const saved = readSavedPage();
    const freshRequest = { cache: 'no-store' };
    Promise.all([api('/catalog/genres', freshRequest), api('/catalog/home', freshRequest), api('/catalog/home-config', freshRequest)])
      .then(([genreData, homeData, homeConfig]) => {
        const genres = genreData.items || [];
        const shelves = homeData.byGenre || [];
        setPage({
          heroImage: homeData.background?.image?.detail || homeConfig.background?.image?.detail || '',
          contentBackground: homeData.secondaryBackground?.image?.detail || homeConfig.secondaryBackground?.image?.detail || '',
          karaokeUrl: saved?.karaokeUrl || 'https://www.american-karaoke.com/',
          navLinks: ensureDefaultHomeLink(saved?.navLinks || genres.slice(0, 8).map((genre) => ({ label: genre.name, to: `/generos/${genre.slug}` }))),
          cards: saved?.cards || shelves.slice(0, 20).map((shelf) => ({ label: shelf.genre.name, to: `/generos/${shelf.genre.slug}`, image: assetUrl(shelf.books?.[0]?.cover?.detail || shelf.books?.[0]?.cover?.thumbnail || shelf.books?.[0]?.imageUrl || '') }))
        });
      })
      .catch(() => setPage(saved || { heroImage: '', contentBackground: '', karaokeUrl: 'https://www.american-karaoke.com/', navLinks: ensureDefaultHomeLink([{ label: 'Catálogo', to: '/catalogo' }]), cards: [] }));
  }, []);

  const shownPage = editing ? draft : page;
  const contentStyle = useMemo(() => shownPage?.contentBackground ? { backgroundImage: `linear-gradient(rgba(21,74,112,.18),rgba(21,74,112,.18)),url(${shownPage.contentBackground})` } : undefined, [shownPage?.contentBackground]);

  function startEditing() {
    setDraft(clone(page));
    setEditing(true);
    setNotice('');
  }

  useEffect(() => {
    if (user?.role !== 'admin' || !page) return undefined;
    const openEditor = () => startEditing();
    window.addEventListener('bookstore:edit-home-navigation', openEditor);
    return () => window.removeEventListener('bookstore:edit-home-navigation', openEditor);
  }, [user?.role, page]);

  function savePage() {
    const cleanPage = { ...draft, navLinks: ensureDefaultHomeLink(cleanNavigation(draft.navLinks)), cards: draft.cards.filter((item) => item.label.trim()) };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanPage));
    window.dispatchEvent(new CustomEvent('bookstore:home-navigation-updated', { detail: cleanPage }));
    setPage(cleanPage);
    setDraft(null);
    setEditing(false);
    setNotice('Página guardada correctamente.');
  }

  function cancelEditing() {
    setDraft(null);
    setEditing(false);
  }

  function addCard() {
    setDraft((current) => ({ ...current, cards: [...current.cards, { label: 'Nueva sección', image: '', to: '/generos/nueva-seccion' }] }));
  }

  function updateNavLink(path, key, value) {
    setDraft((current) => ({ ...current, navLinks: updateNestedItem(current.navLinks, path, (item) => item.fixed ? item : { ...item, [key]: value }) }));
  }

  function addNavLink(parentPath = []) {
    setDraft((current) => ({ ...current, navLinks: updateNestedList(current.navLinks, parentPath, (items) => [...items, { label: parentPath.length ? 'Nuevo subapartado' : 'Nueva palabra', to: '/', children: [] }]) }));
  }

  function removeNavLink(path) {
    const parentPath = path.slice(0, -1);
    const targetIndex = path[path.length - 1];
    setDraft((current) => ({ ...current, navLinks: updateNestedList(current.navLinks, parentPath, (items) => items[targetIndex]?.fixed ? items : items.filter((_, index) => index !== targetIndex)) }));
  }

  function moveNavLink(path, direction) {
    const parentPath = path.slice(0, -1);
    const targetIndex = path[path.length - 1];
    setDraft((current) => ({ ...current, navLinks: updateNestedList(current.navLinks, parentPath, (items) => {
      const destination = targetIndex + direction;
      if (destination < 0 || destination >= items.length) return items;
      if (items[targetIndex]?.fixed || items[destination]?.fixed) return items;
      const next = [...items];
      [next[targetIndex], next[destination]] = [next[destination], next[targetIndex]];
      return next;
    }) }));
  }

  if (!shownPage) return <main className="bookstore-home"><div className="state">Cargando página…</div></main>;

  return <main className="bookstore-home redesigned-home" style={contentStyle}>
    {notice && <div className="home-save-notice" role="status">{notice}</div>}
    {editing && <><div className="home-editor-scrim" aria-hidden="true" /><aside className="home-page-editor" aria-label="Editor del menú"><div className="home-navigation-editor-heading"><div><FiMenu /><div><strong>Menú de navegación</strong><span>Organiza palabras y subapartados.</span></div></div><button type="button" onClick={cancelEditing} aria-label="Cerrar sin guardar"><FiX /></button></div><div className="home-navigation-editor-section"><div className="home-navigation-editor-section-heading"><strong>Palabras del menú</strong><button type="button" onClick={() => addNavLink()}><FiPlus /> Agregar palabra</button></div><div className="home-navigation-editor-list">{draft.navLinks.map((item, index) => <NavigationEditorItem item={item} path={[index]} position={index} total={draft.navLinks.length} onUpdate={updateNavLink} onAddChild={addNavLink} onRemove={removeNavLink} onMove={moveNavLink} key={`nav-editor-${index}`} />)}</div></div><div className="home-navigation-editor-footer"><button type="button" onClick={cancelEditing}>Cancelar</button><button className="editor-save" type="button" onClick={savePage}><FiSave /> Guardar cambios</button></div></aside></>}
    <section className="home-cover-section">
      <div className="home-cover-grid">
        {shownPage.cards.map((card, index) => editing ? <EditableCard key={`edit-${index}`} card={card} index={index} setDraft={setDraft} /> : <EditableLink key={`${card.label}-${index}`} className="home-cover-card" to={card.to}>{card.image ? <img src={card.image} alt={card.label} loading="lazy" /> : <div className="home-cover-image-empty" aria-label={`Sin portada para ${card.label}`} />}</EditableLink>)}
        {editing && <button type="button" className="add-home-cover" onClick={addCard}><FiPlus /><strong>Agregar cuadro</strong><span>Puedes seguir agregando los que necesites.</span></button>}
      </div>
      {!shownPage.cards.length && !editing && <div className="home-empty-covers">Aún no hay carátulas en la página de inicio.</div>}
    </section>
  </main>;
}
