import { useEffect, useState } from "react";
import { fetchCurrentUser, logoutUser } from "./api";
import Auth from "./pages/Auth";
import Closet from "./pages/Closet";

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    fetchCurrentUser()
      .then((u) => {
        if (active) setUser(u);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    await logoutUser();
    setUser(null);
  };

  if (checking) {
    return (
      <div className="auth-shell">
        <p style={{ color: "#6f6a63" }}>Checking session...</p>
      </div>
    );
  }

  if (!user) {
    return <Auth onAuthenticated={(u) => setUser(u)} />;
  }

  return <Closet user={user} onLogout={handleLogout} />;
}
