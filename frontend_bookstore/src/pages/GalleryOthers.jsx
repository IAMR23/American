import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { GALLERY_UPDATED_EVENT, readGalleryItems } from '../lib/gallery.js';

export default function GalleryOthers() {
  const [items, setItems] = useState(() => readGalleryItems());
  const [secondaryBackground, setSecondaryBackground] = useState(null);

  useEffect(() => {
    api('/catalog/home-config', { cache: 'no-store' })
      .then((config) => setSecondaryBackground(config.secondaryBackground || null))
      .catch(() => setSecondaryBackground(null));
  }, []);

  useEffect(() => {
    const refreshItems = (event) => setItems(Array.isArray(event.detail) ? event.detail : readGalleryItems());
    window.addEventListener(GALLERY_UPDATED_EVENT, refreshItems);
    window.addEventListener('storage', refreshItems);
    return () => {
      window.removeEventListener(GALLERY_UPDATED_EVENT, refreshItems);
      window.removeEventListener('storage', refreshItems);
    };
  }, []);

  const style = secondaryBackground?.image?.detail
    ? { backgroundImage: `url(${secondaryBackground.image.detail})` }
    : undefined;

  return <main className="gallery-others-page" style={style}>
    <section className="gallery-others-content">
      <h1>Galería a otros</h1>
      {items.length
        ? <div className="gallery-others-grid">{items.map((item) => item.mediaUrl
          ? <a className={`gallery-others-button is-${item.buttonStyle || 'red'}`} href={item.mediaUrl} target="_blank" rel="noreferrer" key={item._id}>{item.title}</a>
          : <span className={`gallery-others-button is-${item.buttonStyle || 'red'}`} key={item._id}>{item.title}</span>)}</div>
        : <p className="gallery-others-empty">Aún no hay botones en esta galería.</p>}
    </section>
  </main>;
}
