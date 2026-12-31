import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  MapPinIcon,
  ShieldCheckIcon,
  CreditCardIcon,
  ClockIcon,
  StarIcon,
  ArrowRightIcon,
  SparklesIcon
} from '@heroicons/react/24/outline';

interface Feature {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  title: string;
  description: string;
}

interface Stat {
  label: string;
  value: string;
}

const Home = () => {
  const { isAuthenticated } = useAuth();

  const features: Feature[] = [
    {
      icon: MapPinIcon,
      title: 'Suivi en temps réel',
      description: 'Suivez votre course en temps réel de la prise en charge à la destination'
    },
    {
      icon: ShieldCheckIcon,
      title: 'Sûr & sécurisé',
      description: 'Chauffeurs vérifiés et traitement sécurisé des paiements'
    },
    {
      icon: CreditCardIcon,
      title: 'Paiements faciles',
      description: 'Plusieurs options de paiement incluant cartes et portefeuilles digitaux'
    },
    {
      icon: ClockIcon,
      title: 'Disponible 24/7',
      description: 'Réservez des courses n\'importe quand, n\'importe où'
    }
  ];

  const stats: Stat[] = [
    { label: 'Chauffeurs actifs', value: '10K+' },
    { label: 'Passagers', value: '500K+' },
    { label: 'Villes', value: '50+' },
    { label: 'Note moyenne', value: '4.8' }
  ];

  return (
    <main id="main-content">
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-ink-950 text-white">
        {/* subtle grid texture */}
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px)',
            backgroundSize: '56px 56px'
          }}
          aria-hidden="true"
        />
        <div className="absolute -top-32 -right-32 w-[480px] h-[480px] rounded-full bg-brand-400/15 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-40 -left-24 w-[420px] h-[420px] rounded-full bg-brand-500/10 blur-3xl" aria-hidden="true" />

        <div className="container relative py-20 lg:py-28">
          <div className="grid lg:grid-cols-2 gap-14 items-center">
            {/* Copy */}
            <div>
              <p className="eyebrow !text-brand-400 mb-6">VTC · Paris &amp; grandes villes · 24/7</p>
              <h1 className="font-display text-5xl md:text-6xl xl:text-7xl font-black leading-[0.95] tracking-tight">
                Votre course,
                <br />
                <span className="relative inline-block">
                  en
                  <svg className="absolute -bottom-1 left-0 w-full" height="10" viewBox="0 0 200 10" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M2 8 Q 50 2 100 6 T 198 4" stroke="#facc15" strokeWidth="5" fill="none" strokeLinecap="round" />
                  </svg>
                </span>{' '}
                <span className="text-brand-400">un geste.</span>
              </h1>
              <p className="mt-7 text-lg md:text-xl text-ink-300 max-w-lg leading-relaxed">
                Réservez des trajets sûrs et abordables avec des chauffeurs vérifiés.
                Prix transparent, suivi en direct, paiement sans friction.
              </p>
              <div className="mt-9 flex flex-col sm:flex-row gap-3">
                {isAuthenticated ? (
                  <Link to="/book-ride" className="btn btn-accent px-8 py-4 text-base">
                    Réserver une course
                    <ArrowRightIcon className="w-5 h-5" aria-hidden="true" />
                  </Link>
                ) : (
                  <>
                    <Link to="/register" className="btn btn-accent px-8 py-4 text-base">
                      Commencer gratuitement
                    </Link>
                    <Link to="/login" className="btn px-8 py-4 text-base border border-white/20 text-white hover:bg-white/10">
                      Se connecter
                    </Link>
                  </>
                )}
              </div>
              <div className="mt-10 flex items-center gap-6 text-sm text-ink-400">
                <span className="flex items-center gap-2">
                  <StarIcon className="w-4 h-4 text-brand-400" aria-hidden="true" /> 4.8/5
                </span>
                <span className="flex items-center gap-2">
                  <ShieldCheckIcon className="w-4 h-4 text-brand-400" aria-hidden="true" /> Chauffeurs vérifiés
                </span>
                <span className="hidden sm:flex items-center gap-2">
                  <ClockIcon className="w-4 h-4 text-brand-400" aria-hidden="true" /> 24/7
                </span>
              </div>
            </div>

            {/* Booking card mock — signature element */}
            <div className="relative hidden lg:block" aria-hidden="true">
              <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-brand-400/25 to-transparent blur-2xl" />
              <div className="relative rounded-3xl bg-white text-ink-950 p-7 shadow-2xl rotate-1">
                <div className="flex items-center justify-between mb-6">
                  <p className="font-display font-extrabold text-lg">Votre trajet</p>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> 3 min
                  </span>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <span className="w-2.5 h-2.5 rounded-full bg-brand-500 ring-4 ring-brand-100" />
                    <div className="flex-1">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-ink-400">Départ</p>
                      <p className="text-sm font-semibold">12 Rue de Rivoli, Paris</p>
                    </div>
                  </div>
                  <div className="ml-1 h-6 w-px bg-ink-200 border-l border-dashed" />
                  <div className="flex items-center gap-3">
                    <MapPinIcon className="w-4 h-4 text-ink-400" />
                    <div className="flex-1">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-ink-400">Arrivée</p>
                      <p className="text-sm font-semibold">Aéroport CDG, Terminal 2</p>
                    </div>
                  </div>
                </div>
                <div className="mt-6 pt-5 border-t border-ink-950/8 flex items-end justify-between">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-ink-400">Estimation</p>
                    <p className="font-display text-3xl font-black">32,50 €</p>
                  </div>
                  <div className="flex -space-x-2">
                    {['JD', 'ML', 'SK'].map((n) => (
                      <span key={n} className="w-8 h-8 rounded-full bg-ink-950 text-brand-400 text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                        {n}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="mt-5 rounded-2xl bg-ink-950 py-3.5 text-center text-sm font-bold text-white">
                  Confirmer la course
                </div>
              </div>

              {/* floating badge */}
              <div className="absolute -left-8 -bottom-6 rounded-2xl bg-brand-400 px-5 py-3 shadow-xl rotate-[-3deg]">
                <p className="font-display text-2xl font-black text-ink-950 leading-none">-20%</p>
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-950/70">première course</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Stats ────────────────────────────────────────────────────────── */}
      <section className="bg-white border-b border-ink-950/8">
        <div className="container py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((stat) => (
              <div key={stat.label} className="text-center">
                <div className="font-display text-4xl md:text-5xl font-black text-ink-950">
                  {stat.value}
                </div>
                <div className="mt-1 text-sm font-medium text-ink-500 uppercase tracking-wide">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ─────────────────────────────────────────────────────── */}
      <section className="bg-ink-50 py-24">
        <div className="container">
          <div className="max-w-2xl mb-14">
            <p className="eyebrow mb-4">Pourquoi TaxiLibre</p>
            <h2 className="font-display text-4xl md:text-5xl font-black text-ink-950 tracking-tight">
              Pensé pour le passager.
            </h2>
            <p className="mt-4 text-lg text-ink-600">
              Chaque détail est conçu pour rendre votre trajet plus simple, plus sûr et plus agréable.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {features.map((feature) => (
              <div key={feature.title} className="card card-hover p-7">
                <div className="w-12 h-12 rounded-2xl bg-ink-950 flex items-center justify-center mb-5">
                  <feature.icon className="w-6 h-6 text-brand-400" aria-hidden="true" />
                </div>
                <h3 className="font-display text-lg font-bold text-ink-950 mb-2">{feature.title}</h3>
                <p className="text-[15px] text-ink-600 leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────────────────── */}
      <section className="bg-white py-24">
        <div className="container">
          <div className="text-center mb-14">
            <p className="eyebrow mb-4">Simple comme bonjour</p>
            <h2 className="font-display text-4xl md:text-5xl font-black text-ink-950 tracking-tight">
              Trois étapes. Zéro stress.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {[
              { n: '01', title: 'Indiquez votre destination', desc: 'Saisissez où vous voulez aller — nous trouvons le meilleur itinéraire.' },
              { n: '02', title: 'Un chauffeur arrive', desc: 'Nous vous mettons en relation avec le chauffeur le plus proche.' },
              { n: '03', title: 'Profitez du trajet', desc: 'Suivez en direct, payez en un geste, notez à la fin.' }
            ].map((step) => (
              <div key={step.n} className="text-center">
                <div className="w-16 h-16 rounded-full bg-brand-400 flex items-center justify-center mx-auto mb-5 font-display text-xl font-black text-ink-950">
                  {step.n}
                </div>
                <h3 className="font-display text-lg font-bold text-ink-950 mb-2">{step.title}</h3>
                <p className="text-ink-600 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA — taxi yellow band ───────────────────────────────────────── */}
      <section className="bg-brand-400 py-20 relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-10"
          style={{
            backgroundImage:
              'repeating-linear-gradient(45deg, transparent, transparent 20px, rgba(0,0,0,.35) 20px, rgba(0,0,0,.35) 22px)'
          }}
          aria-hidden="true"
        />
        <div className="container relative text-center">
          <SparklesIcon className="w-10 h-10 text-ink-950 mx-auto mb-5" aria-hidden="true" />
          <h2 className="font-display text-4xl md:text-6xl font-black text-ink-950 tracking-tight">
            Prêt à partir ?
          </h2>
          <p className="mt-4 text-lg md:text-xl text-ink-950/70 max-w-xl mx-auto font-medium">
            Rejoignez des milliers de passagers et découvrez la différence TaxiLibre.
          </p>
          <Link
            to={isAuthenticated ? "/book-ride" : "/register"}
            className="btn mt-9 px-10 py-4 text-lg bg-ink-950 text-white hover:bg-ink-800"
          >
            {isAuthenticated ? 'Réserver maintenant' : 'Créer un compte'}
            <ArrowRightIcon className="w-5 h-5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* ── Testimonials ─────────────────────────────────────────────────── */}
      <section className="bg-ink-50 py-24">
        <div className="container">
          <div className="max-w-2xl mb-14">
            <p className="eyebrow mb-4">Ils sont passagers</p>
            <h2 className="font-display text-4xl md:text-5xl font-black text-ink-950 tracking-tight">
              La route les a convaincus.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              { name: 'Sarah Johnson', role: 'Navetteur quotidien', text: 'Service incroyable ! Les chauffeurs sont professionnels et l\'application est très facile à utiliser.' },
              { name: 'Mike Chen', role: 'Voyageur d\'affaires', text: 'La meilleure application de réservation que j\'ai utilisée. Prix compétitifs et excellent support.' },
              { name: 'Emily Davis', role: 'Étudiante', text: 'Je me sens en sécurité, surtout pour les trajets de nuit. Le suivi me donne l\'esprit tranquille.' }
            ].map((t) => (
              <figure key={t.name} className="card card-hover p-7 flex flex-col">
                <div className="flex mb-4">
                  {[...Array(5)].map((_, i) => (
                    <StarIcon key={i} className="w-4 h-4 text-brand-500" aria-hidden="true" />
                  ))}
                </div>
                <blockquote className="text-ink-700 leading-relaxed flex-1">« {t.text} »</blockquote>
                <figcaption className="mt-6 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-ink-950 text-brand-400 font-display font-black flex items-center justify-center text-xs">
                    {t.name.split(' ').map((w) => w[0]).join('')}
                  </div>
                  <div>
                    <div className="font-semibold text-ink-950 text-sm">{t.name}</div>
                    <div className="text-xs text-ink-500">{t.role}</div>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
};

export default Home;
