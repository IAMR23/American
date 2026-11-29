import { useEffect, useState } from 'react';
import { FiArrowLeft, FiEdit3, FiImage, FiSave } from 'react-icons/fi';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api, assetUrl } from '../lib/api.js';
import { convertImageToWebp } from '../lib/images.js';

const GENRE_TITLE_IMAGES_KEY = 'book-store-genre-title-images-v1';

function readGenreTitleImages() {
  try {
    const saved = JSON.parse(localStorage.getItem(GENRE_TITLE_IMAGES_KEY) || '{}');
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

function EditableGenreBook({ book, genreName, onUpdated }) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const cover = book.cover?.thumbnail || book.cover?.detail || book.imageUrl || book.images?.[0]?.url || '';

  async function uploadCover(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploading(true);
    setUploadError('');
    try {
      const webpFile = await convertImageToWebp(file);
      const uploadBody = new FormData();
      uploadBody.set('name', `Portada ${genreName} - ${book.title}`);
      uploadBody.set('image', webpFile, webpFile.name);
      const uploadResult = await api('/admin/backgrounds', { method: 'POST', body: uploadBody });
      const uploaded = uploadResult?.item || uploadResult?.background || uploadResult;
      const imageUrl = uploaded?.image?.detail || uploaded?.image?.thumbnail || uploaded?.url;
      if (!imageUrl) throw new Error('La imagen se subió, pero no se recibió su dirección.');

      await api(`/admin/books/${book._id}`, {
        method: 'PATCH',
        body: {
          title: book.title,
          pdfRef: book.pdfRef,
          imageUrl,
          images: JSON.stringify([{ url: imageUrl, fit: 'contain', positionX: 50, positionY: 50 }]),
          category: book.category || book.genres?.[0]?.name || genreName,
          author: book.author || book.authors?.map((author) => author.name).join(', ') || 'Autor desconocido',
          classification: book.classification || 'imagenes',
        },
      });
      onUpdated(book._id, imageUrl);
    } catch (uploadFailure) {
      setUploadError(uploadFailure.message);
    } finally {
      setUploading(false);
    }
  }

  return <article className={`genre-edit-card ${uploading ? 'is-uploading' : ''}`}>
    <div className="genre-edit-preview">{cover ? <img src={assetUrl(cover)} alt={`Portada de ${book.title}`} /> : <div><FiImage aria-hidden="true" /><span>Sin portada</span></div>}</div>
    <label className="genre-cover-upload"><span>{uploading ? 'Convirtiendo y subiendo…' : 'Subir imagen'}</span><input type="file" accept="image/png,image/jpeg,image/webp,image/avif" disabled={uploading} onChange={uploadCover} /></label>
    {uploadError && <small className="genre-upload-error" role="alert">{uploadError}</small>}
  </article>;
}

export default function GenreCatalog() {
  const { user } = useAuth();
  const { slug } = useParams();
  const [genreName, setGenreName] = useState('Género');
  const [books, setBooks] = useState([]);
  const [secondaryBackground, setSecondaryBackground] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');
  const [titleImage, setTitleImage] = useState('');
  const [titleImageUploading, setTitleImageUploading] = useState(false);
  const [titleImageError, setTitleImageError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setError('');
      setTitleImage(readGenreTitleImages()[slug] || '');
      setEditing(false); setNotice(''); setTitleImageError('');
      try {
        const [genreData, config, firstPage] = await Promise.all([api('/catalog/genres'), api('/catalog/home-config'), api(`/catalog/books?genre=${encodeURIComponent(slug)}&limit=100&page=1&sort=title_asc`)]);
        const selected = (genreData.items || []).find((genre) => String(genre.slug).toLocaleLowerCase('es') === String(slug).toLocaleLowerCase('es'));
        const remainingPages = Array.from({ length: Math.max(0, firstPage.pagination.totalPages - 1) }, (_, index) => index + 2);
        const remaining = await Promise.all(remainingPages.map((page) => api(`/catalog/books?genre=${encodeURIComponent(slug)}&limit=${firstPage.pagination.limit}&page=${page}&sort=title_asc`)));
        if (!active) return;
        setGenreName(selected?.name || slug.replaceAll('-', ' '));
        setSecondaryBackground(config.secondaryBackground);
        setBooks([...(firstPage.items || []), ...remaining.flatMap((page) => page.items || [])]);
      } catch (loadError) { if (active) setError(loadError.message); }
      finally { if (active) setLoading(false); }
    }
    load();
    return () => { active = false; };
  }, [slug]);

  const secondaryStyle = secondaryBackground?.image?.detail ? { backgroundImage: `url(${secondaryBackground.image.detail})` } : undefined;
  const updateBookCover = (bookId, imageUrl) => {
    setBooks((current) => current.map((book) => book._id === bookId ? { ...book, imageUrl, cover: { ...(book.cover || {}), thumbnail: imageUrl, detail: imageUrl }, images: [{ url: imageUrl }] } : book));
    setNotice('Portada actualizada correctamente.');
  };

  async function uploadTitleImage(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setTitleImageUploading(true);
    setTitleImageError('');
    try {
      const webpFile = await convertImageToWebp(file);
      const body = new FormData();
      body.set('name', `Título del género ${genreName}`);
      body.set('image', webpFile, webpFile.name);
      const result = await api('/admin/backgrounds', { method: 'POST', body });
      const uploaded = result?.item || result?.background || result;
      const imageUrl = uploaded?.image?.detail || uploaded?.image?.thumbnail || uploaded?.url;
      if (!imageUrl) throw new Error('La imagen se subió, pero no se recibió su dirección.');
      const savedImages = readGenreTitleImages();
      savedImages[slug] = imageUrl;
      localStorage.setItem(GENRE_TITLE_IMAGES_KEY, JSON.stringify(savedImages));
      setTitleImage(imageUrl);
      setNotice('Imagen del título actualizada correctamente.');
    } catch (uploadFailure) {
      setTitleImageError(uploadFailure.message);
    } finally {
      setTitleImageUploading(false);
    }
  }

  return <main className="bookstore-home genre-books-page">
    <div className="secondary-background" style={secondaryStyle}><section className="genre-books-content container">
      <Link className="back-home" to="/"><FiArrowLeft aria-hidden="true" /> Regresar a inicio</Link>
      {user?.role === 'admin' && <div className="genre-admin-toolbar"><button type="button" className={editing ? 'active' : ''} onClick={() => { setEditing((current) => !current); setNotice(''); }}>{editing ? <><FiSave aria-hidden="true" /> Terminar edición</> : <><FiEdit3 aria-hidden="true" /> Editar libros</>}</button></div>}
      <div className={`genre-title ${titleImage ? 'has-image' : ''}`}>
        {titleImage ? <><img src={assetUrl(titleImage)} alt={`Libros ${genreName}`} /><h2 className="visually-hidden">Libros {genreName}</h2></> : <h2>Libros {genreName}</h2>}
        {editing && <label className={`genre-title-upload ${titleImageUploading ? 'is-uploading' : ''}`}><FiImage aria-hidden="true" /><span>{titleImageUploading ? 'Convirtiendo a WebP y subiendo…' : titleImage ? 'Cambiar imagen del título' : 'Subir imagen para el título'}</span><input type="file" accept="image/png,image/jpeg,image/webp,image/avif" disabled={titleImageUploading} onChange={uploadTitleImage} /></label>}
        {titleImageError && <small className="genre-upload-error" role="alert">{titleImageError}</small>}
      </div>
      {notice && <p className="genre-edit-notice" role="status">{notice}</p>}
      {error ? <div className="state error">{error}</div> : loading ? <div className="state genre-loading">Cargando libros…</div> : books.length ? <div className={`genre-six-grid ${editing ? 'is-editing' : ''}`}>{books.map((book) => editing ? <EditableGenreBook book={book} genreName={genreName} onUpdated={updateBookCover} key={book._id} /> : <Link className="genre-cover" to={`/leer/${book._id}`} key={book._id} aria-label={`Leer ${book.title}`} title={book.title}><img src={assetUrl(book.cover?.thumbnail || book.imageUrl)} width="220" height="330" loading="lazy" alt={`Portada de ${book.title}`} /></Link>)}</div> : <div className="empty">No hay libros disponibles en este género.</div>}
    </section></div>
  </main>;
}
