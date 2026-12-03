import { useApp } from '@/context/AppContext';
import Icon from './Icon';

export default function Toasts() {
  const { toasts } = useApp();
  return (
    <div id="toast-root" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type === 'error' ? 'error' : ''}`}>
          <Icon name={t.type === 'error' ? 'x' : 'okcircle'} />
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
