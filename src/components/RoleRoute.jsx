import { Navigate } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";

export default function RoleRoute({ roles, children }) {
  const { user } = useAuth();
  if (!roles.includes(user?.role || "admin")) {
    return <Navigate to="/" replace />;
  }
  return children;
}
