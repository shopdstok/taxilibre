import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminAPI } from '../services/api.js';

const DRIVER_STATUS_META = {
  AVAILABLE: { label: 'En ligne', cls: 'bg-green-100 text-green-700' },
  OFFLINE: { label: 'Hors ligne', cls: 'bg-gray-100 text-gray-600' },
  BUSY: { label: 'Occupé', cls: 'bg-yellow-100 text-yellow-700' },
  ON_RIDE: { label: 'En course', cls: 'bg-brand-100 text-brand-800' },
  SUSPENDED: { label: 'Suspendu', cls: 'bg-red-100 text-red-700' },
  active: { label: 'Actif', cls: 'bg-green-100 text-green-700' },
  inactive: { label: 'Inactif', cls: 'bg-gray-100 text-gray-600' },
  suspended: { label: 'Suspendu', cls: 'bg-red-100 text-red-700' },
};

export default function Drivers() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const { data: driversBody, isLoading, isError, error } = useQuery({
    queryKey: ['drivers'],
    queryFn: adminAPI.getDrivers,
    // Les filtres sont appliqués côté client.
  });

  // L'intercepteur axios renvoie le corps { success, data: [...] }.
  const drivers = Array.isArray(driversBody?.data) ? driversBody.data : [];

  // Mutation pour activer/désactiver un chauffeur
  const updateStatusMutation = useMutation({
    mutationFn: ({ driverId, status }) => adminAPI.updateDriverStatus(driverId, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['drivers'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      alert(`Erreur lors de la mise à jour du statut : ${err.message}`);
    },
  });

  // Mutation pour suspendre un chauffeur
  const suspendMutation = useMutation({
    mutationFn: ({ driverId, reason }) => adminAPI.suspendDriver(driverId, { reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['drivers'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      alert(`Erreur lors de la suspension : ${err.message}`);
    },
  });

  // Mutation pour supprimer un chauffeur (si l'API le permet)
  const deleteMutation = useMutation({
    mutationFn: (driverId) =>
      adminAPI.deleteDriver
        ? adminAPI.deleteDriver(driverId)
        : Promise.reject(new Error("La suppression n'est pas implémentée")),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['drivers'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      alert(`Erreur lors de la suppression : ${err.message}`);
    },
  });

  if (isLoading) {
    return (
      <div className="">
        <div className="flex items-center justify-center h-[60vh]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-ink-950"></div>
            <p className="mt-2 text-gray-600">Chargement des chauffeurs...</p>
          </div>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative" role="alert">
          <strong className="font-bold">Erreur !</strong>
          <span className="block sm:inline">{error.message}</span>
        </div>
      </div>
    );
  }

  // Filtrage côté client
  const filteredDrivers = drivers.filter((driver) => {
    const matchesSearch =
      driver.name?.toLowerCase().includes(search.toLowerCase()) ||
      driver.email?.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || driver.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleUpdateStatus = (driverId, status) => {
    updateStatusMutation.mutate({ driverId, status });
  };

  const handleSuspend = (driverId) => {
    const reason = window.prompt('Veuillez saisir la raison de la suspension :');
    if (reason) {
      suspendMutation.mutate({ driverId, reason });
    }
  };

  const handleDelete = (driverId) => {
    if (window.confirm('Êtes-vous sûr de vouloir supprimer ce chauffeur ? Cette action est irréversible.')) {
      deleteMutation.mutate(driverId);
    }
  };

  return (
    <div className="">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">Gestion des chauffeurs</h1>

        {/* Filtres et recherche */}
        <div className="mb-6 flex flex-wrap items-center gap-4">
          <input
            type="text"
            placeholder="Rechercher par nom ou email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 min-w-[200px] px-4 py-2 rounded-xl border border-ink-200 focus:outline-none focus:ring-2 focus:ring-brand-400"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 rounded-xl border border-ink-200 focus:outline-none focus:ring-2 focus:ring-brand-400"
          >
            <option value="all">Tous les statuts</option>
            <option value="active">Actif</option>
            <option value="inactive">Inactif</option>
            <option value="pending">En attente</option>
            <option value="suspended">Suspendu</option>
            <option value="rejected">Rejeté</option>
          </select>
          <button
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
            }}
            className="px-4 py-2 bg-gray-200 rounded-lg hover:bg-gray-300"
          >
            Réinitialiser
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-ink-950/8 shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-x-auto">
          <table className="w-full min-w-[860px]">
            <thead className="bg-ink-50 border-b border-ink-950/8">
              <tr>
                <th className="px-6 py-3 text-left text-sm font-semibold">Nom</th>
                <th className="px-6 py-3 text-left text-sm font-semibold">Email</th>
                <th className="px-6 py-3 text-left text-sm font-semibold">Statut</th>
                <th className="px-6 py-3 text-left text-sm font-semibold">Note</th>
                <th className="px-6 py-3 text-left text-sm font-semibold">Documents</th>
                <th className="px-6 py-3 text-left text-sm font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredDrivers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-6 py-4 text-center text-gray-500">
                    Aucun chauffeur trouvé
                  </td>
                </tr>
              ) : (
                filteredDrivers.map((driver) => (
                  <tr key={driver.id} className="border-b hover:bg-ink-50">
                    <td className="px-6 py-4">{driver.name || 'N/A'}</td>
                    <td className="px-6 py-4">{driver.email || 'N/A'}</td>
                    <td className="px-6 py-4">
                      {(() => {
                        const meta = DRIVER_STATUS_META[driver.status] || {
                          label: driver.status || 'N/A',
                          cls: 'bg-gray-100 text-gray-700',
                        }
                        return (
                          <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${meta.cls}`}>
                            {meta.label}
                          </span>
                        )
                      })()}
                    </td>
                    <td className="px-6 py-4">⭐ {Number(driver.rating ?? 0).toFixed(1)}</td>
                    <td className="px-6 py-4">
                      {driver.documents?.length > 0 ? (
                        <span className="text-green-600">{driver.documents.length} téléchargé(s)</span>
                      ) : (
                        <span className="text-red-600">En attente</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() =>
                            handleUpdateStatus(
                              driver.id,
                              driver.status === 'AVAILABLE' || driver.status === 'active'
                                ? 'inactive'
                                : 'active'
                            )
                          }
                          className="shrink-0 whitespace-nowrap bg-ink-950 text-white px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-ink-800 transition"
                        >
                          {driver.status === 'AVAILABLE' || driver.status === 'active' ? 'Désactiver' : 'Activer'}
                        </button>
                        <button
                          onClick={() => handleSuspend(driver.id)}
                          className="shrink-0 whitespace-nowrap bg-orange-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-orange-700 transition"
                        >
                          Suspendre
                        </button>
                        <button
                          onClick={() => handleDelete(driver.id)}
                          className="shrink-0 whitespace-nowrap bg-red-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-red-700 transition"
                        >
                          Supprimer
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}