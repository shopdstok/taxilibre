import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import toast from 'react-hot-toast';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '@/services/firebase';
import { TruckIcon, Banknote, MapPinIcon } from 'lucide-react';

const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const idToken = await userCredential.user.getIdToken();
      const res = await fetch('http://127.0.0.1:3003/api/v1/auth/firebase/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data?.error || 'Erreur de connexion');
        return;
      }
      const { tokens } = data.data;
      localStorage.setItem('token', tokens.accessToken);
      localStorage.setItem('refreshToken', tokens.refreshToken);
      toast.success('Bienvenue !');
      navigate('/dashboard');
    } catch (error: any) {
      toast.error(error?.response?.data?.error || error.message || 'Erreur de connexion');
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
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-brand-400/20 blur-3xl" aria-hidden="true" />

        <Link to="/" className="relative flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center">
            <span className="font-display font-black text-brand-400 text-xl leading-none">T</span>
          </div>
          <span className="font-display text-xl font-extrabold tracking-tight">
            Taxi<span className="text-brand-400">Libre</span>
          </span>
        </Link>

        <div className="relative">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-400 mb-5">Espace chauffeur</p>
          <h1 className="font-display text-4xl xl:text-5xl font-black leading-[1.05] tracking-tight">
            Roulez.
            <br />
            <span className="text-ink-400">Encaissez.</span>
          </h1>
          <p className="mt-5 text-ink-300 text-lg leading-relaxed max-w-sm">
            Rejoignez des milliers de chauffeurs et monétisez votre véhicule à votre rythme.
          </p>
          <div className="mt-8 space-y-3">
            {[
              { icon: MapPinIcon, text: 'Courses à proximité en temps réel' },
              { icon: Banknote, text: 'Gains versés chaque semaine' },
              { icon: TruckIcon, text: 'Horaires 100% flexibles' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 text-sm text-ink-300">
                <span className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                  <Icon className="w-4 h-4 text-brand-400" />
                </span>
                {text}
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-ink-500">© 2024 TaxiLibre — Tous droits réservés</p>
      </div>

      {/* ── Form panel ───────────────────────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <Link to="/" className="lg:hidden flex items-center justify-center gap-2.5 mb-10">
            <div className="w-10 h-10 rounded-xl bg-ink-950 flex items-center justify-center">
              <span className="font-display font-black text-brand-400 text-xl leading-none">T</span>
            </div>
            <span className="font-display text-xl font-extrabold tracking-tight text-ink-950">
              Taxi<span className="text-brand-500">Libre</span>
            </span>
          </Link>

          <div className="mb-8">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600 mb-3">Connexion</p>
            <h2 className="font-display text-3xl font-black text-ink-950 tracking-tight">
              Espace chauffeur
            </h2>
            <p className="mt-2 text-ink-500">
              Connectez-vous pour commencer à conduire
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <Input
              label="Email"
              type="email"
              placeholder="chauffeur@taxilibre.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              label="Mot de passe"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <div className="flex items-center justify-end">
              <Link to="/forgot-password" className="text-sm font-semibold text-ink-950 hover:text-brand-600 transition-colors">
                Mot de passe oublié ?
              </Link>
            </div>

            <Button type="submit" className="w-full" isLoading={loading}>
              Se connecter
            </Button>
          </form>

          <div className="mt-8 text-center text-sm text-ink-500">
            Pas encore de compte ?{' '}
            <Link to="/register" className="font-bold text-ink-950 underline decoration-brand-400 decoration-2 underline-offset-4 hover:text-brand-600 transition-colors">
              Devenir chauffeur
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
