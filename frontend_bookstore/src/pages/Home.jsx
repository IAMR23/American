import { useEffect, useMemo, useState } from 'react';
import { FiEdit3, FiImage, FiPlus, FiSave, FiTrash2 } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api, assetUrl } from '../lib/api.js';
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

function Field({ label, value, onChange, placeholder }) {
  return <label><span>{label}</span><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} /></label>;
}

function EditableCard({ card, index, setDraft }) {
  const update = (key, value) => setDraft((current) => ({ ...current, cards: current.cards.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item) }));
  const routeSuffix = (card.to || '').replace(/^\/?generos\//, '').replace(/^\//, '');
  const updateRoute = (value) => update('to', `/generos/${value.replace(/^\/?generos\//, '').replace(/^\/+/, '')}`);
  const remove = () => setDraft((current) => ({ ...current, cards: current.cards.filter((_, itemIndex) => itemIndex !== index) }));
  return <article className="home-cover-card is-editing">
    <div className="home-cover-preview">{card.image ? <img src={card.image} alt="" /> : <FiImage />}</div>
    <div className="home-cover-fields"><Field label="Nombre" value={card.label} onChange={(value) => update('label', value)} placeholder="Nombre de la sección" /><Field label="Carátula" value={card.image} onChange={(value) => update('image', value)} placeholder="https://..." /><label><span>Ruta</span><div className="genre-route-field"><strong>/generos/</strong><input value={routeSuffix} onChange={(event) => updateRoute(event.target.value)} placeholder="aventura" /></div></label><button className="remove-cover" type="button" onClick={remove}><FiTrash2 /> Eliminar cuadro</button></div>
  </article>;
}

export default function Home() {
  const { user, logout } = useAuth();
  const [page, setPage] = useState(null);
  const [draft, setDraft] = useState(null);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const saved = readSavedPage();
    if (saved) {
      setPage(saved);
      return;
    }
    Promise.all([api('/catalog/genres'), api('/catalog/home'), api('/catalog/home-config')])
      .then(([genreData, homeData, homeConfig]) => {
        const genres = genreData.items || [];
        const shelves = homeData.byGenre || [];
        setPage({
          heroImage: homeData.background?.image?.detail || homeConfig.background?.image?.detail || '',
          contentBackground: homeData.secondaryBackground?.image?.detail || homeConfig.secondaryBackground?.image?.detail || '',
          karaokeUrl: 'https://www.american-karaoke.com/',
          navLinks: genres.slice(0, 8).map((genre) => ({ label: genre.name, to: `/generos/${genre.slug}` })),
          cards: shelves.slice(0, 20).map((shelf) => ({ label: shelf.genre.name, to: `/generos/${shelf.genre.slug}`, image: assetUrl(shelf.books?.[0]?.cover?.detail || shelf.books?.[0]?.cover?.thumbnail || shelf.books?.[0]?.imageUrl || '') }))
        });
      })
      .catch(() => setPage({ heroImage: '', contentBackground: '', karaokeUrl: 'https://www.american-karaoke.com/', navLinks: [{ label: 'Catálogo', to: '/catalogo' }], cards: [] }));
  }, []);

  const shownPage = editing ? draft : page;
  const heroStyle = useMemo(() => shownPage?.heroImage ? { backgroundImage: `linear-gradient(180deg,rgba(8,5,3,.04) 48%,rgba(8,5,3,.72) 100%),url(${shownPage.heroImage})` } : undefined, [shownPage?.heroImage]);
  const contentStyle = useMemo(() => shownPage?.contentBackground ? { backgroundImage: `linear-gradient(rgba(21,74,112,.18),rgba(21,74,112,.18)),url(${shownPage.contentBackground})` } : undefined, [shownPage?.contentBackground]);

  function startEditing() {
    setDraft(clone(page));
    setEditing(true);
    setNotice('');
  }

  function savePage() {
    const cleanPage = { ...draft, navLinks: draft.navLinks.filter((item) => item.label.trim()), cards: draft.cards.filter((item) => item.label.trim()) };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanPage));
    setPage(cleanPage);
    setDraft(null);
    setEditing(false);
    setNotice('Página guardada correctamente.');
  }

  function addCard() {
    setDraft((current) => ({ ...current, cards: [...current.cards, { label: 'Nueva sección', image: '', to: '/generos/nueva-seccion' }] }));
  }

  if (!shownPage) return <main className="bookstore-home"><div className="state">Cargando página…</div></main>;

  return <main className="bookstore-home redesigned-home">
    <section className="home-hero" style={heroStyle}>
      <div className="home-hero-fallback"><span>Book</span><strong>Store</strong><small>Online</small></div>
      <nav className="home-main-nav" aria-label="Navegación principal">
        <div className="home-auth-links">{user ? <><Link to={user.role === 'admin' ? '/admin' : '/biblioteca'}>{user.role === 'admin' ? 'Administración' : 'Mi biblioteca'}</Link><button type="button" onClick={logout}>Salir</button></> : <><Link to="/acceso">Ingresar</Link><Link to="/acceso">Registrarse</Link></>}</div>
        <div className="home-editable-links"><Link className="active" to="/">Inicio</Link>{shownPage.navLinks.map((item, index) => <EditableLink key={`${item.label}-${index}`} to={item.to}>{item.label}</EditableLink>)}</div>
        <div className="home-karaoke-link"><a href={shownPage.karaokeUrl} target="_blank" rel="noreferrer">American Karaoke</a>{user?.role === 'admin' && <button type="button" className={editing ? 'active' : ''} onClick={editing ? savePage : startEditing}>{editing ? <><FiSave /> Guardar</> : <><FiEdit3 /> Modo editar</>}</button>}</div>
      </nav>
    </section>

    {notice && <div className="home-save-notice" role="status">{notice}</div>}
    <section className="home-cover-section" style={contentStyle}>
      <div className="home-cover-grid">
        {shownPage.cards.map((card, index) => editing ? <EditableCard key={`edit-${index}`} card={card} index={index} setDraft={setDraft} /> : <EditableLink key={`${card.label}-${index}`} className="home-cover-card" to={card.to}>{card.image ? <img src={card.image} alt={card.label} loading="lazy" /> : <div className="home-cover-missing"><FiImage /><small>Sin carátula</small></div>}<span>{card.label}</span></EditableLink>)}
        {editing && <button type="button" className="add-home-cover" onClick={addCard}><FiPlus /><strong>Agregar cuadro</strong><span>Puedes seguir agregando los que necesites.</span></button>}
      </div>
      {!shownPage.cards.length && !editing && <div className="home-empty-covers">Aún no hay carátulas en la página de inicio.</div>}
    </section>
  </main>;
}
