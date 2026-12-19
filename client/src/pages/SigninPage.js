import React from "react";
import { Navigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import Login from "../components/auth/Login";

function SigninPage() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) return <Navigate to="/" replace />;

  return (
    <div className="auth-page">
      <Login />
    </div>
  );
}

export default SigninPage;
