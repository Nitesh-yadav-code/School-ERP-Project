import { useEffect, useState, useCallback, createContext } from "react";

const UserContext = createContext();

const UserProvider = ({ children }) => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearAuthStorage = () => {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    // Clean up any legacy localStorage auth keys
    localStorage.removeItem("authToken");
    localStorage.removeItem("userName");
  };

  const login = useCallback((userData, token) => {
    sessionStorage.setItem("token", token);
    sessionStorage.setItem("user", JSON.stringify(userData));
    localStorage.removeItem("authToken");
    localStorage.removeItem("userName");
    setIsLoggedIn(true);
    setUser(userData);
  }, []);

  const logout = useCallback(() => {
    clearAuthStorage();
    setIsLoggedIn(false);
    setUser(null);
  }, []);

  useEffect(() => {
    try {
      const token = sessionStorage.getItem("token");
      const userData = sessionStorage.getItem("user");

      if (token && userData) {
        const parsed = JSON.parse(userData);
        setIsLoggedIn(true);
        setUser(parsed);
      } else {
        clearAuthStorage();
      }
    } catch {
      clearAuthStorage();
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const handleExpired = () => {
      logout();
    };
    window.addEventListener("auth:expired", handleExpired);
    return () => window.removeEventListener("auth:expired", handleExpired);
  }, [logout]);

  return (
    <UserContext.Provider value={{ isLoggedIn, setIsLoggedIn, user, login, logout, loading }}>
      {children}
    </UserContext.Provider>
  );
};

export { UserContext, UserProvider };