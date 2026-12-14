import React from 'react';
import { Footer } from './components/layout/Footer';
import { Navbar } from './components/layout/Navbar';
import { Toast } from './components/layout/Toast';
import { IntakeScreen } from './components/screens/IntakeScreen';
import { LandingAuthScreen } from './components/screens/LandingAuthScreen';
import { LiveNavScreen } from './components/screens/LiveNavScreen';
import { MasterDossierScreen } from './components/screens/MasterDossierScreen';
import { StudioScreen } from './components/screens/StudioScreen';
import { TripProvider, useTrip } from './context/TripContext';

const AppShell: React.FC = () => {
  const { currentScreen } = useTrip();

  return (
    <div className="min-h-screen flex flex-col bg-[#08080A] text-[#F5F5F7]">
      <Navbar />
      <main className="flex-1 pt-20 pb-16">
        {currentScreen === 'landing' && <LandingAuthScreen />}
        {currentScreen === 'intake' && <IntakeScreen />}
        {currentScreen === 'studio' && <StudioScreen />}
        {currentScreen === 'live' && <LiveNavScreen />}
        {currentScreen === 'dossier' && <MasterDossierScreen />}
      </main>
      <Footer />
      <Toast />
    </div>
  );
};

export function App() {
  return (
    <TripProvider>
      <AppShell />
    </TripProvider>
  );
}

export default App;
