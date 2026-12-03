import '@/styles/globals.css';
import { AppProvider } from '@/context/AppContext';
import Toasts from '@/components/Toasts';

export default function App({ Component, pageProps }) {
  return (
    <AppProvider>
      <Component {...pageProps} />
      <Toasts />
    </AppProvider>
  );
}
