import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Home, ClipboardList, ClipboardCheck, PlusCircle, Bell, User, Settings, LogOut } from "lucide-react";
import { getUser, fullName, initials, signOut, getUnread } from "../lib/storage";

const residentNavItems = [
  { to: "/dashboard", label: "Home", icon: Home },
  { to: "/my-issues", label: "My Issues", icon: ClipboardList },
  { to: "/newReport", label: "New Issue", icon: PlusCircle, raised: true },
  { to: "/notifications", label: "Alerts", icon: Bell, alerts: true },
  { to: "/profile", label: "Profile", icon: User },
  { to: "/accountSetting", label: "Settings", icon: Settings },
];

const authorityNavItems = [
  { to: "/authority", label: "Officer Queue", icon: ClipboardCheck },
  { to: "/my-issues", label: "My Issues", icon: ClipboardList },
  { to: "/newReport", label: "New Issue", icon: PlusCircle, raised: true },
  { to: "/notifications", label: "Alerts", icon: Bell, alerts: true },
  { to: "/profile", label: "Profile", icon: User },
  { to: "/accountSetting", label: "Settings", icon: Settings },
];

// The count sits on the Alerts item. Past nine it becomes 9+, so a busy week cannot
// stretch the pill out of shape.
function UnreadBadge({ count, className }) {
  if (count < 1) return null;

  return (
    <span aria-label={`${count} unread`} className={`min-w-4.5 h-4.5 px-1 rounded-full bg-violet-600 text-white text-[10px] font-bold flex items-center justify-center ${className}`}>
      {count > 9 ? "9+" : count}
    </span>
  );
}

function Sidebar() {
  const [user, setUser] = useState(getUser);
  const [unread, setUnread] = useState(getUnread);
  const navigate = useNavigate();
  const navItems = user?.role === "authority" ? authorityNavItems : residentNavItems;

  // storage.js fires "ck-change" whenever the session or the unread count moves, so
  // both stay right without this component doing any fetching of its own.
  useEffect(() => {
    const sync = () => {
      setUser(getUser());
      setUnread(getUnread());
    };

    window.addEventListener("ck-change", sync);
    return () => window.removeEventListener("ck-change", sync);
  }, []);

  async function handleLogout() {
    try {
      await signOut();
    } finally {
      navigate("/login", { replace: true });
    }
  }

  return (
    <>
      <div className="hidden md:flex w-64 shrink-0 bg-white border-r border-gray-100 flex-col justify-between p-6">
        <div>
          <NavLink to="/profile" className="w-14 h-14 bg-purple-100 rounded-2xl flex items-center justify-center mb-8 overflow-hidden" title={fullName(user)}>
            {user?.avatar_url ? <img src={user.avatar_url} alt={fullName(user)} className="w-full h-full object-cover" /> : <span className="text-purple-700 font-bold">{initials(fullName(user)) || "CK"}</span>}
          </NavLink>

          <nav className="flex flex-col gap-2">
            {navItems.map(({ to, label, icon: Icon, alerts }) => (
              <NavLink key={to} to={to} className={({ isActive }) => `flex items-center gap-3 px-3 py-2 rounded-xl transition-colors duration-150 ${isActive ? "text-purple-700 font-medium bg-purple-50" : "text-gray-500 hover:bg-gray-50 hover:text-purple-600"}`}>
                <Icon size={20} />
                {label}
                {alerts && <UnreadBadge count={unread} className="ml-auto" />}
              </NavLink>
            ))}
          </nav>
        </div>

        <button onClick={handleLogout} className="flex items-center gap-3 text-gray-500 px-3 py-2 rounded-xl transition-colors duration-150 hover:bg-gray-50 hover:text-red-600">
          <LogOut size={20} />
          Logout
        </button>
      </div>

      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-20 bg-white border-t border-gray-100 flex items-center justify-around py-2">
        {navItems.map(({ to, label, icon: Icon, raised, alerts }) =>
          raised ? (
            <NavLink key={to} to={to} className="flex flex-col items-center -mt-6">
              <div className="w-12 h-12 rounded-full bg-violet-600 text-white flex items-center justify-center">
                <Icon size={20} />
              </div>
              <span className="text-[10px] font-medium text-violet-600 mt-1">{label}</span>
            </NavLink>
          ) : (
            <NavLink key={to} to={to} className={({ isActive }) => `relative flex flex-col items-center gap-1 text-[10px] font-medium ${isActive ? "text-violet-600" : "text-gray-400"}`}>
              <Icon size={18} />
              {alerts && <UnreadBadge count={unread} className="absolute -top-1.5 left-1/2 ml-1" />}
              {label}
            </NavLink>
          ),
        )}
      </nav>
    </>
  );
}

export default Sidebar;
