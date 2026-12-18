import { Navigate } from "react-router-dom";
import { getUser } from "../lib/storage";

function RequireAuthority({ children }) {
  if (getUser()?.role !== "authority") return <Navigate to="/dashboard" replace />;
  return children;
}

export default RequireAuthority;



