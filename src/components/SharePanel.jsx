import { useEffect, useRef, useState } from 'react';
import { Check, Copy, MessageCircle, Phone, Send } from 'lucide-react';
import '../styles/share.css';
import { copyText, promoUrl, shareText, warmPreview } from '../utils/share';

// Кнопки месенджерів і поле з посиланням на акцію
function SharePanel({ promo }) {
  const url = promoUrl(promo.id);
  const text = shareText(promo);
  const [status, setStatus] = useState('');
  const inputRef = useRef(null);

  useEffect(() => warmPreview(promo.id), [promo.id]);

  const copy = async () => {
    const ok = await copyText(url);
    // Якщо браузер не дав доступ до буфера, виділяємо посилання, щоб його скопіювали вручну
    if (!ok) inputRef.current?.select();
    setStatus(ok ? 'copied' : 'manual');
  };

  const targets = [
    {
      key: 'telegram',
      label: 'Telegram',
      icon: Send,
      href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`
    },
    { key: 'viber', label: 'Viber', icon: Phone, href: `viber://forward?text=${encodeURIComponent(`${text}\n${url}`)}` },
    { key: 'whatsapp', label: 'WhatsApp', icon: MessageCircle, href: `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}` }
  ];

  return (
    <div className="share-panel" role="group" aria-label="Поділитися акцією">
      <div className="share-targets">
        {targets.map(({ key, label, icon: Icon, href }) => (
          <a
            key={key}
            className="share-target"
            href={href}
            {...(href.startsWith('https') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          >
            <span className={`share-icon share-${key}`}>
              <Icon size={18} />
            </span>
            {label}
          </a>
        ))}
      </div>

      <div className="share-link">
        <input
          ref={inputRef}
          className="input"
          value={url}
          readOnly
          aria-label="Посилання на акцію"
          onFocus={(e) => e.target.select()}
        />
        <button type="button" className="btn btn-secondary" onClick={copy}>
          {status === 'copied' ? <Check size={16} /> : <Copy size={16} />}
          {status === 'copied' ? 'Скопійовано' : 'Копіювати'}
        </button>
      </div>
      <p className="share-hint" role="status">
        {status === 'manual' ? 'Посилання виділено, скопіюйте його вручну.' : ''}
      </p>
    </div>
  );
}

export default SharePanel;
