import { X } from 'lucide-react';

// Bottom sheet used for every popup (seat guests, confirmations, forms).
export default function Sheet({ title, onClose, children, footer, tall }) {
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className={`sheet ${tall ? 'sheet-tall' : ''}`} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>
  );
}

// Small panel that opens from the top-right corner (profile, notifications).
export function Popover({ onClose, children, wide }) {
  return (
    <>
      <div className="pop-back" onClick={onClose} />
      <div className={`pop ${wide ? 'pop-wide' : ''}`} role="menu">{children}</div>
    </>
  );
}

export function ConfirmSheet({ title, text, confirmLabel = 'Confirm', cancelLabel = 'Cancel', tone = 'primary', busy, onConfirm, onClose, children }) {
  return (
    <Sheet
      title={title}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-outline" onClick={onClose} disabled={busy}>{cancelLabel}</button>
          <button className={`btn btn-${tone}`} onClick={onConfirm} disabled={busy}>{busy ? 'Please wait…' : confirmLabel}</button>
        </>
      }
    >
      {text && <p className="muted">{text}</p>}
      {children}
    </Sheet>
  );
}
