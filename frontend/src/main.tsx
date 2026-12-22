import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router';
import { AuthProvider } from '@/app/auth-provider';
import { CartProvider } from '@/app/cart-provider';
import { ToastProvider } from '@/components/ui/toast';
import { BRAND } from '@/lib/brand';
import { queryClient } from '@/lib/query-client';
import { App } from '@/App';
import '@/index.css';

document.title = BRAND.pageTitle;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <CartProvider>
          <ToastProvider>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </ToastProvider>
        </CartProvider>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
