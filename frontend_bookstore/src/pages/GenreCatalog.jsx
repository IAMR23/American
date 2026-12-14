import { useEffect, useState } from 'react';
import { FiArrowLeft, FiEdit3, FiImage, FiSave } from 'react-icons/fi';
import { Link, useParams } from 'react-router-dom';
import ClipboardImageButton from '../components/ClipboardImageButton.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api, assetUrl } from '../lib/api.js';
import { convertImageToWebp } from '../lib/images.js';
import './GenreCatalog.css';

const GENRE_TITLE_IMAGES_KEY = 'book-store-genre-title-images-v1';
const GENRE_TITLE_SIZES_KEY = 'book-store-genre-title-sizes-v1';

function readGenreTitleImages() {
  try {
    const saved = JSON.parse(localStorage.getItem(GENRE_TITLE_IMAGES_KEY) || '{}');
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

function readGenreTitleSizes() {
  try {
    const saved = JSON.parse(localStorage.getItem(GENRE_TITLE_SIZES_KEY) || '{}');
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

function EditableGenreBook({ book, genreName, selected = false, onSelect, onSaved, onCancel }) {
  const [coverFile, setCoverFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const currentCover = book?.cover?.thumbnail || book?.cover?.detail || book?.imageUrl || book?.images?.[0]?.url || '';

  useEffect(() => {
    if (!coverFile) { setPreview(''); return undefined; }
    const objectUrl = URL.createObjectURL(coverFile);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [coverFile]);

  async function saveBook(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setSaving(true);
    setSaveError('');
    try {
      let imageUrl = currentCover;
      if (coverFile) {
        const webpFile = await convertImageToWebp(coverFile);
        const uploadBody = new FormData();
        uploadBody.set('name', `Portada ${genreName} - ${fields.get('title')}`);
        uploadBody.set('image', webpFile, webpFile.name);
        const uploadResult = await api('/admin/backgrounds', { method: 'POST', body: uploadBody });
        const uploaded = uploadResult?.item || uploadResult?.background || uploadResult;
        imageUrl = uploaded?.image?.detail || uploaded?.image?.thumbnail || uploaded?.url;
      }
      if (!imageUrl) throw new Error('Sube una imagen para la portada.');

      await api(book?._id ? `/admin/books/${book._id}` : '/admin/books', {
        method: book?._id ? 'PATCH' : 'POST',
        body: {
          title: fields.get('title'),
          author: fields.get('author'),
          category: genreName,
          classification: fields.get('classification'),
          pdfRef: fields.get('pdfRef'),
          imageUrl,
          images: JSON.stringify([{ url: imageUrl, fit: 'contain', positionX: 50, positionY: 50 }]),
        },
      });
      await onSaved(book?._id ? 'Libro actualizado correctamente.' : 'Libro agregado correctamente a este género.');
    } catch (saveFailure) {
      setSaveError(saveFailure.message);
    } finally {
      setSaving(false);
    }
  }

  if (!selected) return <article className="genre-edit-card genre-book-editor is-collapsed">
    <div className="genre-edit-preview">{currentCover ? <img src={assetUrl(currentCover)} alt={`Portada de ${book?.title || 'libro'}`} /> : <div><FiImage aria-hidden="true" /><span>Sin portada</span></div>}</div>
    <button className="genre-select-book" type="button" onClick={onSelect}><FiEdit3 aria-hidden="true" /> Editar información</button>
  </article>;

  return <form className={`genre-edit-card genre-book-editor is-selected ${saving ? 'is-uploading' : ''}`} onSubmit={saveBook}>
    <div className="genre-edit-preview">{preview || currentCover ? <img src={preview || assetUrl(currentCover)} alt={`Portada de ${book?.title || 'nuevo libro'}`} /> : <div><FiImage aria-hidden="true" /><span>Sin portada</span></div>}</div>
    <div className="image-source-actions"><label className="genre-cover-upload"><span>{coverFile ? 'Imagen seleccionada' : currentCover ? 'Cambiar imagen' : 'Subir imagen'}</span><input type="file" accept="image/png,image/jpeg,image/webp,image/avif" required={!currentCover && !coverFile} disabled={saving} onChange={(event) => setCoverFile(event.target.files?.[0] || null)} /></label><ClipboardImageButton onImage={setCoverFile} disabled={saving} /></div>
    <div className="genre-edit-fields">
      <label>Título<input name="title" required maxLength="250" defaultValue={book?.title || ''} disabled={saving} /></label>
      <label>Autor<input name="author" required maxLength="200" defaultValue={book?.author || book?.authors?.map((author) => author.name).join(', ') || ''} disabled={saving} /></label>
      <label>Género<input value={genreName} readOnly aria-readonly="true" /></label>
      <label>Clasificación<select name="classification" required defaultValue={book?.classification || ''} disabled={saving}><option value="" disabled>Selecciona</option><option value="letras">Letras</option><option value="imagenes">Imágenes</option><option value="revistas">Revistas</option><option value="audio-sonido">Audio y Sonido</option></select></label>
      <label>Enlace del libro<input name="pdfRef" type="url" required defaultValue={book?.pdfRef || ''} placeholder="https://..." disabled={saving} /></label>
    </div>
    {saveError && <small className="genre-upload-error" role="alert">{saveError}</small>}
    <div className="genre-edit-actions"><button type="submit" disabled={saving}><FiSave aria-hidden="true" /> {saving ? 'Guardando…' : book?._id ? 'Guardar cambios' : 'Crear libro'}</button><button type="button" className="secondary" onClick={onCancel} disabled={saving}>{book?._id ? 'Ocultar información' : 'Cancelar'}</button></div>
  </form>;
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
  const [titleImageScale, setTitleImageScale] = useState({ horizontal: 100, vertical: 100 });
  const [titleImageUploading, setTitleImageUploading] = useState(false);
  const [titleImageError, setTitleImageError] = useState('');
  const [addingBook, setAddingBook] = useState(false);
  const [selectedBookId, setSelectedBookId] = useState(null);

  async function fetchGenreBooks() {
    const firstPage = await api(`/catalog/books?genre=${encodeURIComponent(slug)}&limit=100&page=1&sort=title_asc`);
    const totalPages = Math.max(1, firstPage.pagination?.totalPages || 1);
    const pageLimit = firstPage.pagination?.limit || 100;
    const remainingPages = Array.from({ length: totalPages - 1 }, (_, index) => index + 2);
    const remaining = await Promise.all(remainingPages.map((page) => api(`/catalog/books?genre=${encodeURIComponent(slug)}&limit=${pageLimit}&page=${page}&sort=title_asc`)));
    return [...(firstPage.items || []), ...remaining.flatMap((page) => page.items || [])];
  }

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setError('');
      setTitleImage(readGenreTitleImages()[slug] || '');
      const savedTitleScale = readGenreTitleSizes()[slug];
      setTitleImageScale(typeof savedTitleScale === 'number'
        ? { horizontal: savedTitleScale, vertical: 100 }
        : { horizontal: Number(savedTitleScale?.horizontal) || 100, vertical: Number(savedTitleScale?.vertical) || 100 });
      setEditing(false); setNotice(''); setTitleImageError('');
      try {
        const [genreData, config, loadedBooks] = await Promise.all([api('/catalog/genres'), api('/catalog/home-config'), fetchGenreBooks()]);
        const selected = (genreData.items || []).find((genre) => String(genre.slug).toLocaleLowerCase('es') === String(slug).toLocaleLowerCase('es'));
        if (!active) return;
        setGenreName(selected?.name || slug.replaceAll('-', ' '));
        setSecondaryBackground(config.secondaryBackground);
        setBooks(loadedBooks);
      } catch (loadError) { if (active) setError(loadError.message); }
      finally { if (active) setLoading(false); }
    }
    load();
    return () => { active = false; };
  }, [slug]);

  const secondaryStyle = secondaryBackground?.image?.detail ? { backgroundImage: `url(${secondaryBackground.image.detail})` } : undefined;
  async function refreshBooks(message) {
    setBooks(await fetchGenreBooks());
    setAddingBook(false);
    setSelectedBookId(null);
    setNotice(message);
  }

  async function uploadTitleImageFile(file) {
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

  function uploadTitleImage(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    return uploadTitleImageFile(file);
  }

  function updateTitleImageScale(axis, value) {
    const nextValue = Math.min(160, Math.max(40, Number(value) || 100));
    setTitleImageScale((current) => {
      const nextScale = { ...current, [axis]: nextValue };
      const savedSizes = readGenreTitleSizes();
      savedSizes[slug] = nextScale;
      localStorage.setItem(GENRE_TITLE_SIZES_KEY, JSON.stringify(savedSizes));
      return nextScale;
    });
  }

  return <main className="bookstore-home genre-books-page">
    <div className="secondary-background" style={secondaryStyle}><section className="genre-books-content container">
      <Link className="back-home" to="/"><FiArrowLeft aria-hidden="true" /> Regresar a inicio</Link>
      {user?.role === 'admin' && <div className="genre-admin-toolbar"><button type="button" className={editing ? 'active' : ''} onClick={() => { setEditing((current) => !current); setAddingBook(false); setSelectedBookId(null); setNotice(''); }}>{editing ? <><FiSave aria-hidden="true" /> Terminar edición</> : <><FiEdit3 aria-hidden="true" /> Editar libros</>}</button></div>}
      <div className={`genre-title ${titleImage ? 'has-image' : ''}`}>
        {titleImage ? <><img src={assetUrl(titleImage)} alt={`Libros ${genreName}`} style={{ transform: `scaleX(${titleImageScale.horizontal / 100}) scaleY(${titleImageScale.vertical / 100})`, marginBlock: `${Math.max(0, titleImageScale.vertical - 100) * .75}px` }} /><h2 className="visually-hidden">Libros {genreName}</h2></> : <h2>Libros {genreName}</h2>}
        {editing && titleImage && <div className="genre-title-size"><label><span>Escala horizontal <strong>{titleImageScale.horizontal}%</strong></span><input type="range" min="40" max="160" step="5" value={titleImageScale.horizontal} onChange={(event) => updateTitleImageScale('horizontal', event.target.value)} /></label><label><span>Escala vertical <strong>{titleImageScale.vertical}%</strong></span><input type="range" min="40" max="160" step="5" value={titleImageScale.vertical} onChange={(event) => updateTitleImageScale('vertical', event.target.value)} /></label></div>}
        {editing && <div className="image-source-actions"><label className={`genre-title-upload ${titleImageUploading ? 'is-uploading' : ''}`}><FiImage aria-hidden="true" /><span>{titleImageUploading ? 'Convirtiendo a WebP y subiendo…' : titleImage ? 'Cambiar imagen del título' : 'Subir imagen para el título'}</span><input type="file" accept="image/png,image/jpeg,image/webp,image/avif" disabled={titleImageUploading} onChange={uploadTitleImage} /></label><ClipboardImageButton onImage={uploadTitleImageFile} disabled={titleImageUploading} /></div>}
        {titleImageError && <small className="genre-upload-error" role="alert">{titleImageError}</small>}
      </div>
      {notice && <p className="genre-edit-notice" role="status">{notice}</p>}
      {error ? <div className="state error">{error}</div> : loading ? <div className="state genre-loading">Cargando libros…</div> : editing ? <div className="genre-six-grid is-editing">{books.map((book) => <EditableGenreBook book={book} genreName={genreName} selected={selectedBookId === book._id} onSelect={() => { setSelectedBookId(book._id); setAddingBook(false); setNotice(''); }} onSaved={refreshBooks} onCancel={() => setSelectedBookId(null)} key={book._id} />)}{addingBook ? <EditableGenreBook genreName={genreName} selected onSaved={refreshBooks} onCancel={() => { setAddingBook(false); setSelectedBookId(null); }} key="new-book" /> : <button type="button" className="add-genre-book" onClick={() => { setAddingBook(true); setSelectedBookId('new'); setNotice(''); }}><FiImage aria-hidden="true" /><strong>Agregar libro</strong><span>Sube la portada y completa toda la información.</span></button>}</div> : books.length ? <div className="genre-six-grid">{books.map((book) => <Link className="genre-cover" to={`/leer/${book._id}`} key={book._id} aria-label={`Leer ${book.title}`} title={book.title}><img src={assetUrl(book.cover?.thumbnail || book.imageUrl)} width="220" height="330" loading="lazy" alt={`Portada de ${book.title}`} /><span className="genre-cover-info"><strong>{book.title}</strong><small>{book.author || book.authors?.map((author) => author.name).join(', ') || 'Autor desconocido'}</small></span></Link>)}</div> : <div className="empty">No hay libros disponibles en este género.</div>}
    </section></div>
  </main>;
}
