import React, { useState } from 'react';
import { Upload, CheckCircle, AlertCircle, FileText, Shield, CreditCard } from 'lucide-react';

interface DocumentItem {
  id: string;
  name: string;
  description: string;
  status: 'pending' | 'verified' | 'rejected' | 'missing';
  icon: React.ElementType;
}

const DriverDocuments: React.FC = () => {
  const [documents] = useState<DocumentItem[]>([
    { id: 'license', name: 'Permis de conduire', description: 'Recto/Verso lisible', status: 'verified', icon: FileText },
    { id: 'id_card', name: 'Pièce d\'identité', description: 'CNI ou Passeport en cours de validité', status: 'pending', icon: CreditCard },
    { id: 'insurance', name: 'Assurance Professionnelle', description: 'Certificat d\'assurance VTC/Taxi', status: 'missing', icon: Shield },
    { id: 'registration', name: 'Carte Grise', description: 'Certificat d\'immatriculation du véhicule', status: 'rejected', icon: FileText },
  ]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'verified':
        return <span className="flex items-center text-xs font-medium text-green-700 bg-green-100 px-2 py-1 rounded-full"><CheckCircle size={12} className="mr-1" /> Vérifié</span>;
      case 'pending':
        return <span className="flex items-center text-xs font-medium text-yellow-700 bg-yellow-100 px-2 py-1 rounded-full"><AlertCircle size={12} className="mr-1" /> En attente</span>;
      case 'rejected':
        return <span className="flex items-center text-xs font-medium text-red-700 bg-red-100 px-2 py-1 rounded-full"><AlertCircle size={12} className="mr-1" /> Refusé</span>;
      default:
        return <span className="flex items-center text-xs font-medium text-gray-700 bg-gray-100 px-2 py-1 rounded-full">Manquant</span>;
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Mes Documents</h1>
        <p className="text-gray-600 mt-2">Gérez vos documents officiels pour rester actif sur la plateforme.</p>
      </header>

      <div className="grid gap-6">
        {documents.map((doc) => (
          <div key={doc.id} className="bg-white rounded-xl shadow-soft border border-gray-100 p-6 flex flex-col md:flex-row md:items-center justify-between transition-all hover:shadow-medium">
            <div className="flex items-center space-x-4 mb-4 md:mb-0">
              <div className="p-3 bg-brand-50 text-brand-600 rounded-lg">
                <doc.icon size={24} />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">{doc.name}</h3>
                <p className="text-sm text-gray-500">{doc.description}</p>
                <div className="mt-1">{getStatusBadge(doc.status)}</div>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              {doc.status === 'rejected' && (
                <p className="text-xs text-red-600 font-medium max-w-[200px]">Photo floue, merci de recommencer.</p>
              )}
              <button className="flex items-center justify-center space-x-2 bg-gray-900 text-white px-4 py-2 rounded-lg hover:bg-gray-800 transition text-sm font-medium">
                <Upload size={16} />
                <span>{doc.status === 'missing' || doc.status === 'rejected' ? 'Téléverser' : 'Modifier'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-10 p-4 bg-brand-50 border border-brand-200 rounded-lg flex items-start space-x-3">
        <AlertCircle className="text-ink-950 mt-0.5" size={20} />
        <p className="text-sm text-brand-800">
          La vérification des documents prend généralement entre 24h et 48h. Vous recevrez une notification dès que votre compte sera mis à jour.
        </p>
      </div>
    </div>
  );
};

export default DriverDocuments;
