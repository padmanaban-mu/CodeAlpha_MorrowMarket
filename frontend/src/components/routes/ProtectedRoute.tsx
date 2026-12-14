import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useHasMainLandmark } from '../../context/MainLandmarkContext';
import { LoadingScreen } from '../common/LoadingScreen';
import { EmptyState } from '../common/EmptyState';
import type { UserRole } from '../../types/auth';

interface ProtectedRouteProps {
  children: ReactNode;
  requiredRole?: UserRole;
}

/**
 * Guards customer or admin routes, redirecting unauthenticated visitors to /login with safe return URL.
 */
export function ProtectedRoute({ children, requiredRole }: ProtectedRouteProps) {
  const { isAuthenticated, user, authLoading } = useAuth();
  const hasMainLandmark = useHasMainLandmark();
  const location = useLocation();

  if (authLoading) {
    const loadingContent = (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <LoadingScreen message="Checking your Morrow Market session…" />
      </div>
    );
    return hasMainLandmark ? (
      loadingContent
    ) : (
      <main className="min-h-screen bg-linen text-forest">{loadingContent}</main>
    );
  }

  if (!isAuthenticated || !user) {
    const returnTarget = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?redirect=${encodeURIComponent(returnTarget)}`} replace />;
  }

  if (requiredRole && user.role !== requiredRole) {
    const restrictedContent = (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <EmptyState
          headingLevel="h1"
          title="Access restricted"
          description="Your current account role does not have permission to view this page."
          actionLabel="Return to Morrow Market Home"
          actionTo="/"
        />
      </div>
    );
    return hasMainLandmark ? (
      restrictedContent
    ) : (
      <main className="min-h-screen bg-linen text-forest">{restrictedContent}</main>
    );
  }

  return <>{children}</>;
}
