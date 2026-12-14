import { useEffect, useMemo, useState } from 'react';
import { FiEdit3, FiImage, FiPlus, FiSave, FiTrash2 } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import ClipboardImageButton from '../components/ClipboardImageButton.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api, assetUrl } from '../lib/api.js';
import { convertImageToWebp } from '../lib/images.js';
import './Home.css';

const STORAGE_KEY = 'book-store-home-page-v1';

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function readSavedPage() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved && Array.isArray(saved.navLinks) && Array.isArray(saved.cards)
      ? { ...saved, karaokeUrl: saved.karaokeUrl || 'https://www.american-karaoke.com/' }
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
          navLinks: saved?.navLinks || genres.slice(0, 8).map((genre) => ({ label: genre.name, to: `/generos/${genre.slug}` })),
          cards: saved?.cards || shelves.slice(0, 20).map((shelf) => ({ label: shelf.genre.name, to: `/generos/${shelf.genre.slug}`, image: assetUrl(shelf.books?.[0]?.cover?.detail || shelf.books?.[0]?.cover?.thumbnail || shelf.books?.[0]?.imageUrl || '') }))
        });
      })
      .catch(() => setPage(saved || { heroImage: '', contentBackground: '', karaokeUrl: 'https://www.american-karaoke.com/', navLinks: [{ label: 'Catálogo', to: '/catalogo' }], cards: [] }));
  }, []);

  const shownPage = editing ? draft : page;
  const contentStyle = useMemo(() => shownPage?.contentBackground ? { backgroundImage: `linear-gradient(rgba(21,74,112,.18),rgba(21,74,112,.18)),url(${shownPage.contentBackground})` } : undefined, [shownPage?.contentBackground]);

  function startEditing() {
    setDraft(clone(page));
    setEditing(true);
    setNotice('');
  }

  function savePage() {
    const cleanPage = { ...draft, navLinks: draft.navLinks.filter((item) => item.label.trim()), cards: draft.cards.filter((item) => item.label.trim()) };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanPage));
    window.dispatchEvent(new CustomEvent('bookstore:home-navigation-updated', { detail: cleanPage }));
    setPage(cleanPage);
    setDraft(null);
    setEditing(false);
    setNotice('Página guardada correctamente.');
  }

  function addCard() {
    setDraft((current) => ({ ...current, cards: [...current.cards, { label: 'Nueva sección', image: '', to: '/generos/nueva-seccion' }] }));
  }

  function updateNavLink(index, key, value) {
    setDraft((current) => ({ ...current, navLinks: current.navLinks.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item) }));
  }

  function addNavLink() {
    setDraft((current) => ({ ...current, navLinks: [...current.navLinks, { label: 'Nueva palabra', to: '/' }] }));
  }

  function removeNavLink(index) {
    setDraft((current) => ({ ...current, navLinks: current.navLinks.filter((_, itemIndex) => itemIndex !== index) }));
  }

  if (!shownPage) return <main className="bookstore-home"><div className="state">Cargando página…</div></main>;

  return <main className="bookstore-home redesigned-home" style={contentStyle}>
    {notice && <div className="home-save-notice" role="status">{notice}</div>}
    {user?.role === 'admin' && <div className="home-admin-toolbar"><button type="button" className={editing ? 'active' : ''} onClick={editing ? savePage : startEditing}>{editing ? <><FiSave /> Guardar cambios</> : <><FiEdit3 /> Editar contenido del inicio</>}</button></div>}
    {editing && <section className="home-page-editor">
      <div className="home-editor-nav-title"><div><strong>Palabras de navegación</strong><span>Edita el texto y la ruta o enlace al que debe dirigir.</span></div><button type="button" onClick={addNavLink}><FiPlus /> Agregar palabra</button></div>
      <div className="home-editor-nav-list">{draft.navLinks.map((item, index) => <div className="home-editor-nav-row" key={`nav-editor-${index}`}><label><span>Palabra</span><input value={item.label} onChange={(event) => updateNavLink(index, 'label', event.target.value)} placeholder="Aventura" /></label><label><span>Ruta o enlace</span><input value={item.to} onChange={(event) => updateNavLink(index, 'to', event.target.value)} placeholder="/generos/aventura" /></label><button type="button" onClick={() => removeNavLink(index)} aria-label={`Quitar ${item.label || 'palabra'}`}><FiTrash2 /></button></div>)}</div>
    </section>}
    <section className="home-cover-section">
      <div className="home-cover-grid">
        {shownPage.cards.map((card, index) => editing ? <EditableCard key={`edit-${index}`} card={card} index={index} setDraft={setDraft} /> : <EditableLink key={`${card.label}-${index}`} className="home-cover-card" to={card.to}>{card.image ? <img src={card.image} alt={card.label} loading="lazy" /> : <div className="home-cover-image-empty" aria-label={`Sin portada para ${card.label}`} />}</EditableLink>)}
        {editing && <button type="button" className="add-home-cover" onClick={addCard}><FiPlus /><strong>Agregar cuadro</strong><span>Puedes seguir agregando los que necesites.</span></button>}
      </div>
      {!shownPage.cards.length && !editing && <div className="home-empty-covers">Aún no hay carátulas en la página de inicio.</div>}
    </section>
  </main>;
}
