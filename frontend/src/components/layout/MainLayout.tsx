import type { ReactNode } from 'react';
import { MainLandmarkContext } from '../../context/MainLandmarkContext';
import { Navbar } from './Navbar';
import { Footer } from './Footer';

interface MainLayoutProps {
  children: ReactNode;
}

/**
 * Standard Morrow Market storefront page chrome wrapping Navbar, main landmark, and Footer.
 */
export function MainLayout({ children }: MainLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col bg-linen text-forest">
      <Navbar />
      <main className="flex-1">
        <MainLandmarkContext.Provider value={true}>{children}</MainLandmarkContext.Provider>
      </main>
      <Footer />
    </div>
  );
}
