// Спільні дрібні компоненти інтерфейсу. Стилі — у src/styles/ui.css
import { useEffect, useId, useState } from 'react';
import { X, Eye, EyeOff, CircleAlert, CircleCheck, Info } from 'lucide-react';

// Поле форми: підпис + (іконка) + інпут/селект/textarea + підказка або помилка
export function Field({ label, icon: Icon, hint, error, children, className = '' }) {
  return (
    <label className={`field ${error ? 'has-error' : ''} ${className}`}>
      {label && <span className="field-label">{label}</span>}
      <span className={`field-control ${Icon ? 'with-icon' : ''}`}>
        {Icon && <Icon size={17} className="field-icon" aria-hidden="true" />}
        {children}
      </span>
      {(error || hint) && <span className={error ? 'field-error' : 'field-hint'}>{error || hint}</span>}
    </label>
  );
}

// Поле пароля з кнопкою «показати»
export function PasswordInput({ value, onChange, placeholder = 'Пароль', autoComplete = 'current-password', ...rest }) {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <input
        className="input"
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        {...rest}
      />
      <button
        type="button"
        className="field-action"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Сховати пароль' : 'Показати пароль'}
        tabIndex={-1}
      >
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </>
  );
}

// Повідомлення: error | success | info
export function Alert({ type = 'info', children, action }) {
  const Icon = type === 'error' ? CircleAlert : type === 'success' ? CircleCheck : Info;
  return (
    <div className={`alert alert-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <Icon size={18} className="alert-icon" />
      <div className="alert-body">{children}</div>
      {action}
    </div>
  );
}

// Кольоровий бейдж статусу
export function Badge({ tone = 'muted', children, icon: Icon }) {
  return (
    <span className={`badge badge-${tone}`}>
      {Icon && <Icon size={12} />}
      {children}
    </span>
  );
}

// Порожній стан списку
export function EmptyState({ icon: Icon, title, text, children }) {
  return (
    <div className="empty-state">
      {Icon && (
        <div className="empty-icon">
          <Icon size={30} />
        </div>
      )}
      <h4 className="empty-title">{title}</h4>
      {text && <p className="empty-text">{text}</p>}
      {children && <div className="empty-actions">{children}</div>}
    </div>
  );
}

// Заголовок сторінки з підзаголовком і кнопками праворуч
export function PageHeader({ title, subtitle, eyebrow, actions }) {
  return (
    <div className="page-header">
      <div className="page-header-text">
        {eyebrow && <div className="page-eyebrow">{eyebrow}</div>}
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </div>
  );
}

// Модальне вікно. На телефоні відкривається як «шторка» знизу.
export function Modal({ open, title, onClose, children, footer, size = 'md' }) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="ui-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`ui-modal ui-modal-${size}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="ui-modal-head">
          <h3 id={titleId}>{title}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрити">
            <X size={18} />
          </button>
        </div>
        <div className="ui-modal-body">{children}</div>
        {footer && <div className="ui-modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

// Сегментовані вкладки (на телефоні гортаються)
export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => {
        const Icon = t.icon;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={active === t.key}
            className={`tab ${active === t.key ? 'active' : ''}`}
            onClick={() => onChange(t.key)}
          >
            {Icon && <Icon size={16} />}
            <span>{t.label}</span>
            {t.count !== undefined && <span className="tab-count">{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

// Кругла «крутилка» завантаження
export function Spinner({ label = 'Завантаження…' }) {
  return (
    <div className="spinner-wrap" role="status">
      <span className="spinner" />
      <span>{label}</span>
    </div>
  );
}
