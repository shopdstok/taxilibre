import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import { Spinner } from '../components/Spinner';
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../services/firebase';

interface LoginFormData {
  email: string;
  password: string;
}

interface FormErrors {
  email?: string;
  password?: string;
}

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, loading, error, clearError } = useAuth();

  const [formData, setFormData] = useState<LoginFormData>({
    email: '',
    password: ''
  });
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [formErrors, setFormErrors] = useState<FormErrors>({});

  const from: string = location.state?.from?.pathname || '/dashboard';

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));

    const field = name as keyof FormErrors;
    if (formErrors[field]) {
      setFormErrors(prev => ({ ...prev, [field]: '' }));
    }
    if (error) {
      clearError();
    }
  };

  const validateForm = (): boolean => {
    const errors: FormErrors = {};

    if (!formData.email) {
      errors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      errors.email = 'Email is invalid';
    }

    if (!formData.password) {
      errors.password = 'Password is required';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;
    setLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, formData.email, formData.password);
      const idToken = await userCredential.user.getIdToken();
      const result = await api.post('/api/v1/auth/firebase/login', { idToken });
      if (!result.data?.success) {
        setError(result.data?.error || "Erreur de connexion");
        setLoading(false);
        return;
      }
      const { tokens } = result.data.data;
      localStorage.setItem('accessToken', tokens.accessToken);
      localStorage.setItem('refreshToken', tokens.refreshToken);
      api.defaults.headers.common['Authorization'] = `Bearer ${tokens.accessToken}`;
      navigate(from, { replace: true });
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Erreur de connexion');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-white">
      {/* ── Brand panel ──────────────────────────────────────────────────── */}
      <div className="hidden lg:flex lg:w-[45%] relative overflow-hidden bg-ink-950 flex-col justify-between p-12 text-white">
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px)',
            backgroundSize: '48px 48px'
          }}
          aria-hidden="true"
        />
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-brand-400/20 blur-3xl" aria-hidden="true" />
        <div className="absolute bottom-0 right-0 w-80 h-80 rounded-full bg-brand-500/10 blur-3xl" aria-hidden="true" />

        <Link to="/" className="relative flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center">
            <span className="font-display font-black text-brand-400 text-xl leading-none">T</span>
          </div>
          <span className="font-display text-xl font-extrabold tracking-tight">
            Taxi<span className="text-brand-400">Libre</span>
          </span>
        </Link>

        <div className="relative">
          <p className="eyebrow !text-brand-400 mb-5">Espace passager</p>
          <h1 className="font-display text-4xl xl:text-5xl font-black leading-[1.05] tracking-tight">
            Bon retour
            <br />
            <span className="text-ink-400">sur la route.</span>
          </h1>
          <p className="mt-5 text-ink-300 text-lg leading-relaxed max-w-sm">
            Connectez-vous pour reprendre vos courses, suivre vos trajets en direct et gérer vos paiements.
          </p>
          <div className="mt-8 flex items-center gap-2 text-sm text-ink-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            10 000+ chauffeurs disponibles maintenant
          </div>
        </div>

        <p className="relative text-xs text-ink-500">
          © 2024 TaxiLibre — Tous droits réservés
        </p>
      </div>

      {/* ── Form panel ───────────────────────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <Link to="/" className="lg:hidden flex items-center justify-center gap-2.5 mb-10">
            <div className="w-10 h-10 rounded-xl bg-ink-950 flex items-center justify-center">
              <span className="font-display font-black text-brand-400 text-xl leading-none">T</span>
            </div>
            <span className="font-display text-xl font-extrabold tracking-tight text-ink-950">
              Taxi<span className="text-brand-500">Libre</span>
            </span>
          </Link>

          <div className="mb-8">
            <p className="eyebrow mb-3">Connexion</p>
            <h2 className="font-display text-3xl font-black text-ink-950 tracking-tight">
              Se connecter
            </h2>
            <p className="mt-2 text-ink-500">
              Pas encore de compte ?{' '}
              <Link to="/register" className="font-semibold text-ink-950 underline decoration-brand-400 decoration-2 underline-offset-4 hover:text-brand-600 transition-colors">
                Créer un compte
              </Link>
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className="block text-sm font-semibold text-ink-700 mb-1.5">
                Adresse email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                value={formData.email}
                onChange={handleChange}
                className={`input ${formErrors.email ? 'input-error' : ''}`}
                placeholder="vous@exemple.com"
              />
              {formErrors.email && (
                <p className="mt-1.5 text-sm text-red-600 font-medium">{formErrors.email}</p>
              )}
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-semibold text-ink-700 mb-1.5">
                Mot de passe
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={formData.password}
                  onChange={handleChange}
                  className={`input pr-12 ${formErrors.password ? 'input-error' : ''}`}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-ink-400 hover:text-ink-600 transition-colors"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                >
                  {showPassword ? (
                    <EyeSlashIcon className="h-5 w-5" />
                  ) : (
                    <EyeIcon className="h-5 w-5" />
                  )}
                </button>
              </div>
              {formErrors.password && (
                <p className="mt-1.5 text-sm text-red-600 font-medium">{formErrors.password}</p>
              )}
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  id="remember-me"
                  name="remember-me"
                  type="checkbox"
                  className="h-4 w-4 rounded border-ink-300 accent-ink-950"
                />
                <span className="text-sm text-ink-600">Se souvenir de moi</span>
              </label>
              <Link
                to="/forgot-password"
                className="text-sm font-semibold text-ink-950 hover:text-brand-600 transition-colors"
              >
                Mot de passe oublié ?
              </Link>
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary w-full py-3.5 text-base"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <Spinner size="sm" />
                  Connexion en cours…
                </span>
              ) : (
                'Se connecter'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Login;
