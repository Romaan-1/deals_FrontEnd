import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Modal } from './ui';

// Підтвердження небезпечної дії (видалення).
// requireText — якщо задано, кнопка активується лише після того, як користувач введе цей текст
// (захист від випадкового видалення закладу з усіма акціями).
function ConfirmModal({ open, title, text, details = [], confirmLabel = 'Видалити', requireText, busy, onConfirm, onClose }) {
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (open) setTyped('');
  }, [open]);

  const blocked = Boolean(requireText) && typed.trim().toLowerCase() !== requireText.trim().toLowerCase();

  const submit = (e) => {
    e.preventDefault();
    if (!blocked && !busy) onConfirm();
  };

  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Скасувати</button>
          <button type="submit" form="confirm-form" className="btn btn-danger" disabled={blocked || busy}>
            <Trash2 size={16} /> {busy ? 'Видаляємо…' : confirmLabel}
          </button>
        </>
      }
    >
      <form id="confirm-form" onSubmit={submit} className="reason-form">
        {text && <p className="muted">{text}</p>}
        {details.length > 0 && (
          <ul className="confirm-details">
            {details.map((d) => <li key={d}>{d}</li>)}
          </ul>
        )}
        {requireText && (
          <label className="field">
            <span className="field-label">
              Щоб підтвердити, введіть назву: <strong>{requireText}</strong>
            </span>
            <input
              className="input"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={requireText}
              autoComplete="off"
              autoFocus
            />
          </label>
        )}
      </form>
    </Modal>
  );
}

export default ConfirmModal;
