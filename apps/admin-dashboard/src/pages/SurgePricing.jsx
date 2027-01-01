import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

export default function SurgePricing() {
  const queryClient = useQueryClient();
  const [newZone, setNewZone] = useState({ name: '', multiplier: 1.0, active: true });

  const { data: zones, isLoading } = useQuery({
    queryKey: ['surge-zones'],
    queryFn: async () => {
      // Simulation d'API si non encore implémenté côté backend
      // return adminAPI.getSurgeZones();
      return [
        { id: 1, name: 'Centre Ville', multiplier: 1.5, active: true },
        { id: 2, name: 'Aéroport', multiplier: 1.2, active: true },
        { id: 3, name: 'Zone Nord', multiplier: 1.0, active: false },
      ];
    },
  });

  const updateMultiplier = useMutation({
    mutationFn: ({ id, multiplier }) => {
      // return adminAPI.updateSurgeZone(id, { multiplier });
      console.log('Updating multiplier', id, multiplier);
      return Promise.resolve();
    },
    onSuccess: () => {
      toast.success('Multiplicateur mis à jour');
      queryClient.invalidateQueries({ queryKey: ['surge-zones'] });
    },
  });

  if (isLoading) return <div className="p-8">Chargement...</div>;

  return (
    <div className="">
      <div className="max-w-4xl mx-auto">
        <h1 className="font-display text-3xl font-black text-ink-950 tracking-tight mb-6">Tarification Dynamique (Surge Pricing)</h1>

        <div className="bg-white rounded-2xl border border-ink-950/8 shadow-[0_1px_2px_rgba(0,0,0,0.04)] p-6 mb-8">
          <h2 className="font-display text-lg font-extrabold text-ink-950 tracking-tight mb-4 text-ink-950">Ajouter une Zone</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              type="text"
              placeholder="Nom de la zone"
              className="border rounded p-2 focus:ring-brand-400 focus:border-ink-950"
              value={newZone.name}
              onChange={(e) => setNewZone({...newZone, name: e.target.value})}
            />
            <input
              type="number"
              step="0.1"
              placeholder="Multiplicateur (ex: 1.5)"
              className="border rounded p-2"
              value={newZone.multiplier}
              onChange={(e) => setNewZone({...newZone, multiplier: parseFloat(e.target.value)})}
            />
            <button className="bg-ink-950 text-white rounded px-4 py-2 hover:bg-ink-800 transition">
              Ajouter la Zone
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-ink-950/8 shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Zone</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Multiplicateur</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Statut</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {zones?.map((zone) => (
                <tr key={zone.id}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{zone.name}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    <input
                      type="number"
                      step="0.1"
                      defaultValue={zone.multiplier}
                      className="w-20 border rounded p-1"
                      onBlur={(e) => updateMultiplier.mutate({ id: zone.id, multiplier: parseFloat(e.target.value) })}
                    />
                    x
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${zone.active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                      {zone.active ? 'Actif' : 'Inactif'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button className="text-ink-950 hover:text-ink-950">Editer</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
