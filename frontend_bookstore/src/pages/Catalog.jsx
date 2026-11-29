import { useEffect, useState } from 'react';
import { FiArrowLeft, FiChevronDown } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { GALLERY_UPDATED_EVENT, readGalleryItems } from '../lib/gallery.js';

const columns = [
  { key: 'genres', title: 'Géneros' },
  { key: 'radio', title: 'Radio novelas' },
  { key: 'audio', title: 'Audio libros' },
  { key: 'others', title: 'Otros' },
];

export default function Catalog() {
  const [genres, setGenres] = useState([]);
  const [galleryItems, setGalleryItems] = useState(() => readGalleryItems());
  const [secondaryBackground, setSecondaryBackground] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api('/catalog/genres'), api('/catalog/home-config')])
      .then(([genreData, config]) => { setGenres(genreData.items || []); setSecondaryBackground(config.secondaryBackground); })
      .catch((loadError) => setError(loadError.message));
  }, []);

  useEffect(() => {
    const refreshGallery = (event) => setGalleryItems(Array.isArray(event.detail) ? event.detail : readGalleryItems());
    window.addEventListener(GALLERY_UPDATED_EVENT, refreshGallery);
    window.addEventListener('storage', refreshGallery);
    return () => {
      window.removeEventListener(GALLERY_UPDATED_EVENT, refreshGallery);
      window.removeEventListener('storage', refreshGallery);
    };
  }, []);

  useEffect(() => {
    if (window.location.hash !== '#otros') return;
    requestAnimationFrame(() => document.getElementById('otros')?.scrollIntoView({ block: 'start' }));
  }, []);

  const secondaryStyle = secondaryBackground?.image?.detail ? { backgroundImage: `url(${secondaryBackground.image.detail})` } : undefined;

  return <main className="bookstore-home all-content-page">
    <div className="secondary-background" style={secondaryStyle}><section className="all-content container">
      <Link className="back-home" to="/"><FiArrowLeft aria-hidden="true" /> Regresar a inicio</Link>
      <h2>Todo el contenido</h2>
      {error && <p className="notice error">{error}</p>}
      <div className="content-columns">
        {columns.map((column) => <section className="content-column" id={column.key === 'others' ? 'otros' : undefined} key={column.key}>
          <header><h3>{column.title}</h3><FiChevronDown aria-hidden="true" /></header>
          {column.key === 'genres' && <div className="content-column-list">{genres.map((genre) => <Link to={`/generos/${encodeURIComponent(genre.slug)}`} key={genre._id}><span>{genre.name}</span><strong>{genre.booksCount ?? 0}</strong></Link>)}</div>}
          {column.key === 'others' && <div className="gallery-other-list">{galleryItems.length ? galleryItems.map((item) => item.mediaUrl ? <a className={`gallery-publication is-${item.buttonStyle || 'red'}`} href={item.mediaUrl} target="_blank" rel="noreferrer" key={item._id}>{item.title}</a> : <span className={`gallery-publication is-${item.buttonStyle || 'red'}`} key={item._id}>{item.title}</span>) : <p>Aún no hay publicaciones.</p>}</div>}
        </section>)}
      </div>
    </section></div>
  </main>;
}
