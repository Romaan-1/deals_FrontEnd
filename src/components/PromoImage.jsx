import { isImageUrl, resolveImageUrl } from '../utils/format';

// Зображення акції: показується повністю (масштабується, не обрізається),
// а вільне місце навколо заповнює розмита копія того самого фото
function PromoImage({ src, alt = '' }) {
  if (!isImageUrl(src)) {
    return <span className="promo-media-emoji">{src || '🎁'}</span>;
  }
  const url = resolveImageUrl(src);
  return (
    <>
      <img className="promo-media-blur" src={url} alt="" aria-hidden="true" loading="lazy" />
      <img className="promo-media-img" src={url} alt={alt} loading="lazy" />
    </>
  );
}

export default PromoImage;
