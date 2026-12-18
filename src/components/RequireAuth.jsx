import { Navigate, useLocation } from "react-router-dom";
import { getUser } from "../lib/storage";

function RequireAuth({ children }) {
  const location = useLocation();
  if (!getUser()) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

export default RequireAuth;
