// =============================================================================
// APLICACIÓN PRINCIPAL — NAVIDAD FAMILIAR
// =============================================================================

import React from 'react';
import { AuthPinProvider, useAuthPin } from './contexts/AuthPinContext';
import { ToastProvider } from './contexts/ToastContext';
import { FestiveDecorations } from './components/common/FestiveDecorations';
import { ChristmasMusicFloatingButton } from './components/common/ChristmasMusicFloatingButton';
import { WelcomeAccessPage } from './pages/WelcomeAccessPage';
import { AuthenticatedShell } from './layouts/AuthenticatedShell';

const AppContent: React.FC = () => {
  const { session, activeEvent } = useAuthPin();
  return (
    <div className="min-h-screen flex flex-col relative">
      <FestiveDecorations showAnimations activeEvent={activeEvent} />
      <ChristmasMusicFloatingButton />
      {session ? <AuthenticatedShell /> : <WelcomeAccessPage />}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ToastProvider>
      <AuthPinProvider>
        <AppContent />
      </AuthPinProvider>
    </ToastProvider>
  );
};

export default App;
