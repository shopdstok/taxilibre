/**
 * Safe utility to get environment variables across different environments (Vite, Node.js, etc.)
 */
export const getEnv = (key, defaultValue = '') => {
  // Try import.meta.env (Vite)
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[key]) {
    return import.meta.env[key];
  }

  // Try process.env (Node.js)
  if (typeof process !== 'undefined' && process.env && process.env[key]) {
    return process.env[key];
  }

  return defaultValue;
};
