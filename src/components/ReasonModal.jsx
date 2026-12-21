import { useEffect, useState } from 'react';
import { Modal } from './ui';

// Діалог із причиною для дій модерації (відхилити заклад, приховати акцію).
// presets — швидкі варіанти, які підставляються в поле одним кліком.
function ReasonModal({ open, title, text, presets = [], required = false, confirmLabel, confirmIcon: Icon, busy, onConfirm, onClose }) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) setReason('');
  }, [open]);

  const trimmed = reason.trim();
  const invalid = required && trimmed.length < 3;

  const submit = (e) => {
    e.preventDefault();
    if (!invalid && !busy) onConfirm(trimmed);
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
          <button type="submit" form="reason-form" className="btn btn-danger" disabled={invalid || busy}>
            {Icon && <Icon size={16} />} {busy ? 'Зберігаємо…' : confirmLabel}
          </button>
        </>
      }
    >
      <form id="reason-form" onSubmit={submit} className="reason-form">
        {text && <p className="muted">{text}</p>}
        {presets.length > 0 && (
          <div className="filter-chips reason-presets">
            {presets.map((p) => (
              <button key={p} type="button" className={`filter-chip ${trimmed === p ? 'active' : ''}`} onClick={() => setReason(p)}>
                {p}
              </button>
            ))}
          </div>
        )}
        <label className="field">
          <span className="field-label">Причина{required ? '' : ' (необов’язково)'}</span>
          <textarea
            className="input"
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Її побачить власник закладу в кабінеті"
            autoFocus
          />
          <span className="field-hint">{reason.length}/500</span>
        </label>
      </form>
    </Modal>
  );
}

export default ReasonModal;
