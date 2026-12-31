import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import toast from 'react-hot-toast';
import { ShieldCheck, Users, Banknote, LineChart } from 'lucide-react';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuthStore();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    const result = await login(email, password);
    if (result.success) {
      toast.success('Connexion réussie');
      navigate('/dashboard');
    } else {
      toast.error(result.error || 'Échec de la connexion');
    }

    setIsLoading(false);
  };

  const inputCls =
    'w-full h-12 rounded-xl border border-ink-200 bg-white px-4 text-[15px] text-ink-950 placeholder:text-ink-400 transition-all focus:outline-none focus:border-ink-950 focus:ring-4 focus:ring-brand-200/60';

  return (
    <div className="min-h-screen flex bg-white">
      {/* ── Brand panel ─────────────────────────────────────────────── */}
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

        <div className="relative flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center">
            <span className="font-display font-black text-brand-400 text-xl leading-none">T</span>
          </div>
          <span className="font-display text-xl font-extrabold tracking-tight">
            Taxi<span className="text-brand-400">Libre</span>
          </span>
        </div>

        <div className="relative">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-400 mb-5">Console admin</p>
          <h1 className="font-display text-4xl xl:text-5xl font-black leading-[1.05] tracking-tight">
            Pilotez.
            <br />
            <span className="text-ink-400">Toute la plateforme.</span>
          </h1>
          <p className="mt-5 text-ink-300 text-lg leading-relaxed max-w-sm">
            Gérez les courses, les chauffeurs, les revenus et le support depuis une seule console.
          </p>
          <div className="mt-8 space-y-3">
            {[
              { icon: Users, text: 'Utilisateurs & chauffeurs' },
              { icon: Banknote, text: 'Revenus & commissions' },
              { icon: LineChart, text: 'Statistiques en temps réel' },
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

        <div className="relative flex items-center gap-2 text-xs text-ink-500">
          <ShieldCheck className="w-4 h-4 text-brand-400" />
          Accès réservé aux administrateurs autorisés
        </div>
      </div>

      {/* ── Form panel ───────────────────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center justify-center gap-2.5 mb-10">
            <div className="w-10 h-10 rounded-xl bg-ink-950 flex items-center justify-center">
              <span className="font-display font-black text-brand-400 text-xl leading-none">T</span>
            </div>
            <span className="font-display text-xl font-extrabold tracking-tight text-ink-950">
              Taxi<span className="text-brand-500">Libre</span>
            </span>
          </div>

          <div className="mb-8">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600 mb-3">Connexion</p>
            <h2 className="font-display text-3xl font-black text-ink-950 tracking-tight">
              Console admin
            </h2>
            <p className="mt-2 text-ink-500">Connectez-vous pour administrer la plateforme</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-ink-700 mb-1.5">Email</label>
              <input
                type="email"
                required
                className={inputCls}
                placeholder="admin@taxilibre.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-ink-700 mb-1.5">Mot de passe</label>
              <input
                type="password"
                required
                className={inputCls}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-12 rounded-full bg-ink-950 text-white text-sm font-semibold hover:bg-ink-800 focus:outline-none focus:ring-4 focus:ring-brand-200/60 focus:ring-offset-2 disabled:opacity-50 transition-all active:scale-[0.98]"
            >
              {isLoading ? 'Connexion…' : 'Se connecter'}
            </button>
          </form>

          <p className="mt-8 text-center text-xs text-ink-400">
            © 2024 TaxiLibre — Console d'administration
          </p>
        </div>
      </div>
    </div>
  );
}
