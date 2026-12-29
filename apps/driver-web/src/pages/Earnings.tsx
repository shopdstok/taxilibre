import React from 'react';
import { TrendingUp, DollarSign, Clock, MapPin, ChevronRight, CreditCard } from 'lucide-react';

const Earnings: React.FC = () => {
  const stats = [
    { label: 'Revenus du jour', value: '142.50 €', icon: DollarSign, color: 'text-green-600', bg: 'bg-green-50' },
    { label: 'Courses effectuées', value: '12', icon: MapPin, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Temps en ligne', value: '6h 45m', icon: Clock, color: 'text-purple-600', bg: 'bg-purple-50' },
    { label: 'Bonus actif', value: '+15.00 €', icon: TrendingUp, color: 'text-orange-600', bg: 'bg-orange-50' },
  ];

  const recentTransactions = [
    { id: 'TX-901', date: 'Aujourd\'hui, 14:20', amount: '+18.40 €', status: 'completed', type: 'Course' },
    { id: 'TX-900', date: 'Aujourd\'hui, 12:45', amount: '+22.00 €', status: 'completed', type: 'Course' },
    { id: 'TX-899', date: 'Hier, 19:10', amount: '+12.50 €', status: 'completed', type: 'Course' },
    { id: 'TX-898', date: 'Hier, 18:30', amount: '-50.00 €', status: 'processed', type: 'Retrait' },
  ];

  return (
    <div className="max-w-6xl mx-auto p-6">
      <header className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Mes Revenus</h1>
          <p className="text-gray-500">Suivez vos performances financières en temps réel.</p>
        </div>
        <button className="bg-brand-600 text-white px-6 py-3 rounded-xl font-semibold hover:bg-brand-700 transition shadow-lg shadow-brand-200">
          Demander un retrait
        </button>
      </header>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
        {stats.map((stat, i) => (
          <div key={i} className="bg-white p-6 rounded-2xl shadow-soft border border-gray-100">
            <div className={`w-12 h-12 ${stat.bg} ${stat.color} rounded-xl flex items-center justify-center mb-4`}>
              <stat.icon size={24} />
            </div>
            <p className="text-sm font-medium text-gray-500">{stat.label}</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Historique des transactions */}
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-soft border border-gray-100 overflow-hidden">
          <div className="p-6 border-b border-gray-50 flex justify-between items-center">
            <h2 className="text-xl font-bold text-gray-900">Transactions récentes</h2>
            <button className="text-brand-600 text-sm font-semibold hover:underline">Voir tout</button>
          </div>
          <div className="divide-y divide-gray-50">
            {recentTransactions.map((tx) => (
              <div key={tx.id} className="p-6 flex items-center justify-between hover:bg-gray-50 transition">
                <div className="flex items-center space-x-4">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${tx.type === 'Course' ? 'bg-green-50 text-green-600' : 'bg-gray-100 text-gray-600'}`}>
                    {tx.type === 'Course' ? <MapPin size={18} /> : <CreditCard size={18} />}
                  </div>
                  <div>
                    <p className="font-bold text-gray-900">{tx.type} #{tx.id}</p>
                    <p className="text-xs text-gray-500">{tx.date}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={`font-bold ${tx.amount.startsWith('+') ? 'text-green-600' : 'text-gray-900'}`}>
                    {tx.amount}
                  </p>
                  <p className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">{tx.status}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Détails du solde */}
        <div className="bg-brand-900 rounded-2xl p-8 text-white flex flex-col justify-between shadow-xl">
          <div>
            <h3 className="text-brand-300 font-medium mb-1">Solde disponible</h3>
            <p className="text-4xl font-bold">850.75 €</p>
            <div className="mt-6 space-y-4">
              <div className="flex justify-between text-sm">
                <span className="text-brand-400">Période en cours</span>
                <span className="font-semibold">Lundi - Dimanche</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-brand-400">Prochain virement</span>
                <span className="font-semibold text-success-400">18 Août 2026</span>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-brand-800">
            <div className="flex items-center justify-between group cursor-pointer">
              <div>
                <p className="text-xs text-brand-400">Compte bancaire (par défaut)</p>
                <p className="font-medium">VISA •••• 4242</p>
              </div>
              <ChevronRight className="text-brand-500 group-hover:text-white transition" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Earnings;
