import { useRef, useState } from 'react';
import { ImagePlus, Link2, X } from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { isImageUrl, resolveImageUrl } from '../utils/format';

// Вибір зображення: завантаження файлу, посилання або емодзі-заглушка
function ImageInput({ value, onChange, fallback = '🎁', label = 'Зображення', fit = 'cover', onError }) {
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [showUrl, setShowUrl] = useState(false);

  const upload = async (file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      onError?.('Файл завеликий (максимум 5 МБ)');
      return;
    }
    const formData = new FormData();
    formData.append('image', file);
    setUploading(true);
    try {
      const res = await api.post('/upload', formData);
      onChange(res.data.url);
    } catch (err) {
      onError?.(errorMessage(err, 'Не вдалося завантажити зображення'));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const hasImage = isImageUrl(value);

  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="image-input">
        <div className={`image-input-preview fit-${fit}`}>
          {hasImage ? <img src={resolveImageUrl(value)} alt="" /> : <span>{value || fallback}</span>}
          {uploading && <div className="image-input-loading"><span className="spinner" /></div>}
        </div>

        <div className="image-input-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
            <ImagePlus size={15} /> {hasImage ? 'Замінити фото' : 'Завантажити фото'}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowUrl((v) => !v)}>
            <Link2 size={15} /> Посилання або емодзі
          </button>
          {value && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange('')}>
              <X size={15} /> Прибрати
            </button>
          )}
          <span className="field-hint">JPG, PNG, WEBP або GIF до 5 МБ</span>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            hidden
            onChange={(e) => upload(e.target.files?.[0])}
          />
        </div>
      </div>

      {showUrl && (
        <div className="field-control" style={{ marginTop: 8 }}>
          <input
            className="input"
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder={`https://… або емодзі, напр. ${fallback}`}
          />
        </div>
      )}
    </div>
  );
}

export default ImageInput;
