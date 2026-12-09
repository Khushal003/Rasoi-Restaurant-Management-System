import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import Sheet from './Sheet.jsx';
import { useToast } from '../context/ToastContext.jsx';

// Shows a login ID and a one-time password right after creating or resetting an account.
export default function CredentialsSheet({ title, name, credentials, onClose, note }) {
  const toast = useToast();
  const [copied, setCopied] = useState('');

  async function copy(kind, text) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      toast('Copied');
      setTimeout(() => setCopied(''), 1500);
    } catch {
      toast('Copy is not available here. Select the text instead.', 'error');
    }
  }
  const both = `Login ID: ${credentials.username}\nPassword: ${credentials.password}`;
  return (
    <Sheet title={title} onClose={onClose} footer={<button className="btn btn-primary btn-block" onClick={onClose}>Done</button>}>
      {name && <p className="muted">For <b>{name}</b></p>}
      <div className="cred">
        <div><span>Login ID</span><b>{credentials.username}</b></div>
        <div><span>One-time password</span><b className="mono">{credentials.password}</b></div>
      </div>
      <p className="muted sm">{note || 'This password is shown only now. They must set a new password when they sign in.'}</p>
      <div className="cred-actions">
        <button className="btn btn-outline btn-sm" onClick={() => copy('id', credentials.username)}>{copied === 'id' ? <Check size={14} /> : <Copy size={14} />} Copy Login ID</button>
        <button className="btn btn-outline btn-sm" onClick={() => copy('pw', credentials.password)}>{copied === 'pw' ? <Check size={14} /> : <Copy size={14} />} Copy Password</button>
        <button className="btn btn-soft btn-sm" onClick={() => copy('both', both)}>{copied === 'both' ? <Check size={14} /> : <Copy size={14} />} Copy Both</button>
      </div>
    </Sheet>
  );
}
