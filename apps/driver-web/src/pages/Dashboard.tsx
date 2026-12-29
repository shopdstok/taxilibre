import React from 'react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { MapPin, Clock, DollarSign, Star, TrendingUp } from 'lucide-react';

const Dashboard: React.FC = () => {
  const stats = [
    { label: 'Gains du jour', value: '124.50 €', icon: DollarSign, color: 'text-green-600', bg: 'bg-green-50' },
    { label: 'Courses aujourd\'hui', value: '8', icon: MapPin, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Note globale', value: '4.9', icon: Star, color: 'text-yellow-600', bg: 'bg-yellow-50' },
    { label: 'Taux d\'acceptation', value: '98%', icon: TrendingUp, color: 'text-purple-600', bg: 'bg-purple-50' },
  ];

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Tableau de bord</h1>
          <p className="text-gray-500 mt-1">Bon retour, prêt pour une nouvelle course ?</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="success" className="px-4 py-2 text-sm">
            En ligne
          </Badge>
          <button className="bg-gray-900 text-white px-6 py-2 rounded-xl font-medium hover:bg-gray-800 transition">
            Passer hors ligne
          </button>
        </div>
      </header>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <Card key={i} className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">{stat.label}</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{stat.value}</p>
              </div>
              <div className={`w-12 h-12 ${stat.bg} ${stat.color} rounded-xl flex items-center justify-center`}>
                <stat.icon size={24} />
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card className="p-6">
          <h3 className="text-lg font-bold mb-4">Courses à proximité</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-dashed border-gray-200">
              <p className="text-gray-500 text-sm italic text-center w-full">Aucune demande pour le moment.</p>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="text-lg font-bold mb-4">Dernière course</h3>
          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center shrink-0">
                <Clock size={20} />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <p className="font-bold">Aéroport CDG → Paris 15e</p>
                  <span className="text-sm text-gray-500">Il y a 45 min</span>
                </div>
                <p className="text-sm text-gray-600 mt-1">Prix : 54.00 € • 35 min</p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
