import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';

const ThemeContext = createContext(null);

export const ThemeProvider = ({ children }) => {
  const { token, user } = useAuth();
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') === 'dark' ? 'dark' : 'light');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!token) return;
    const fetchTheme = async () => {
      try {
        const res = await fetch('/api/users/preferences', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          if (data.theme && data.theme !== 'system') {
            const savedTheme = data.theme === 'dark' ? 'dark' : 'light';
            setTheme(savedTheme);
            localStorage.setItem('theme', savedTheme);
          }
        }
      } catch (e) {
        console.error('Failed to load theme preference', e);
      }
    };
    fetchTheme();
  }, [token]);

  const changeTheme = async (newTheme) => {
    setTheme(newTheme);
    if (token) {
      try {
        await fetch('/api/users/preferences', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ theme: newTheme })
        });
      } catch (e) {
        console.error('Failed to persist theme preference', e);
      }
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, changeTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
