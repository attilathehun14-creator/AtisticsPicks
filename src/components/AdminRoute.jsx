import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import PageLoader from '@/components/PageLoader';

// Role comes from AuthContext.profile.role (populated once at bootstrap from
// profiles_private). This component no longer fetches it again — that was the
// duplicate request causing tab-back stuck spinners.
const AdminRoute = ({ children, allowedRoles = ['admin'] }) => {
  const { user, profile, isLoading } = useAuth();

  if (isLoading) return <PageLoader />;
  if (!user) return <Navigate to="/admin" replace />;

  const role = profile?.role;
  if (!role || !allowedRoles.includes(role)) {
    return <Navigate to="/admin" replace />;
  }

  return children;
};

export default AdminRoute;
