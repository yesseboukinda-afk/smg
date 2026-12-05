import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { ModuleCreateInput, ModuleField, ModuleNotifications, ModuleRole, WorkflowPermissions, WorkflowStatus, WorkflowTransition } from '../modules/types';

const moduleRoles: { value: ModuleRole; label: string }[] = [
  { value: 'OWNER', label: 'Propriétaire' },
  { value: 'MANAGER', label: 'Gestionnaire' },
  { value: 'EMPLOYEE', label: 'Employé' },
  { value: 'CLIENT_FINAL', label: 'Client' }
];

const initialModuleStatuses: WorkflowStatus[] = [
  { key: 'NOUVEAU', label: 'Nouveau' },
  { key: 'EN_COURS', label: 'En cours' },
  { key: 'TERMINE', label: 'Terminé' }
];

function defaultModuleTransitions(statuses: WorkflowStatus[]): WorkflowTransition[] {
  const defaultRoles: ModuleRole[] = ['OWNER', 'MANAGER', 'EMPLOYEE'];
  return statuses.flatMap((from) => statuses
    .filter((to) => to.key !== from.key)
    .map((to) => ({ from: from.key, to: to.key, roles: defaultRoles })));
}

export default function ModuleBuilder({
  saving,
  error,
  onCancel,
  onCreate
}: {
  saving: boolean;
  error: string;
  onCancel: () => void;
  onCreate: (input: ModuleCreateInput) => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#E0033A');
  const [fields, setFields] = useState<ModuleField[]>([
    { key: 'nom', label: 'Nom', type: 'text', required: true }
  ]);
  const [statuses, setStatuses] = useState<WorkflowStatus[]>(initialModuleStatuses);
  const [transitions, setTransitions] = useState<WorkflowTransition[]>(() => defaultModuleTransitions(initialModuleStatuses));
  const [recordPermissions, setRecordPermissions] = useState<WorkflowPermissions>({
    create: ['OWNER', 'MANAGER', 'EMPLOYEE'],
    update: ['OWNER', 'MANAGER', 'EMPLOYEE'],
    delete: ['OWNER', 'MANAGER']
  });
  const [notifications, setNotifications] = useState<ModuleNotifications>({
    onCreate: true,
    onStatusChange: true
  });

  function updateStatuses(nextStatuses: WorkflowStatus[]) {
    setStatuses(nextStatuses);
    setTransitions((currentTransitions) => {
      const current = new Map(currentTransitions.map((transition) => [
        `${transition.from}:${transition.to}`,
        transition.roles
      ]));
      return nextStatuses.flatMap((from) => nextStatuses
        .filter((to) => to.key !== from.key)
        .map((to) => ({
          from: from.key,
          to: to.key,
          roles: current.get(`${from.key}:${to.key}`) ?? ['OWNER', 'MANAGER', 'EMPLOYEE']
        })));
    });
  }

  function toggleRoles(roles: ModuleRole[], role: ModuleRole) {
    return roles.includes(role) ? roles.filter((value) => value !== role) : [...roles, role];
  }

  return (
    <form
      className="mt-8 space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        onCreate({
          name,
          description,
          color,
          fields,
          workflow: { statuses, transitions, recordPermissions, notifications }
        });
      }}
    >
      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-ink">Informations du module</h2>
        <label className="mt-4 block text-sm font-semibold" htmlFor="custom-module-name">
          Nom
          <input
            id="custom-module-name"
            className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            maxLength={60}
            required
          />
        </label>
        <label className="mt-4 block text-sm font-semibold" htmlFor="custom-module-description">
          Description
          <textarea
            id="custom-module-description"
            className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={240}
            rows={3}
          />
        </label>
        <label className="mt-4 flex items-center gap-3 text-sm font-semibold" htmlFor="custom-module-color">
          Couleur du module
          <input
            id="custom-module-color"
            className="h-10 w-14 rounded border border-slate-200 p-1"
            type="color"
            value={color}
            onChange={(event) => setColor(event.target.value)}
          />
        </label>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-ink">Formulaire du module</h2>
            <p className="mt-1 text-sm text-slate-500">Définissez les informations enregistrées pour chaque élément.</p>
          </div>
          <button
            type="button"
            className="rounded-xl border border-brand px-4 py-2 text-sm font-semibold text-brand hover:bg-brand-soft"
            onClick={() => {
              let index = fields.length + 1;
              while (fields.some((field) => field.key === `champ_${index}`)) index += 1;
              setFields((current) => [...current, {
                key: `champ_${index}`,
                label: `Champ ${index}`,
                type: 'text',
                required: false
              }]);
            }}
            disabled={fields.length >= 40}
          >
            <span className="inline-flex items-center gap-1"><Plus size={16} aria-hidden="true" /> Ajouter un champ</span>
          </button>
        </div>
        <div className="mt-5 space-y-3">
          {fields.map((field, index) => (
            <div key={field.key} className="grid gap-3 rounded-xl border border-slate-100 p-4 sm:grid-cols-[minmax(0,1fr)_180px_auto_auto] sm:items-end">
              <label className="block text-sm font-semibold">
                Libellé
                <input
                  className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2"
                  value={field.label}
                  onChange={(event) => setFields((current) => current.map((item, itemIndex) =>
                    itemIndex === index ? { ...item, label: event.target.value } : item
                  ))}
                  maxLength={60}
                  required
                />
              </label>
              <label className="block text-sm font-semibold">
                Type
                <select
                  className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2"
                  value={field.type}
                  onChange={(event) => setFields((current) => current.map((item, itemIndex) =>
                    itemIndex === index
                      ? { ...item, type: event.target.value as ModuleField['type'], options: event.target.value === 'select' ? ['Option 1', 'Option 2'] : undefined }
                      : item
                  ))}
                >
                  {[
                    ['text', 'Texte'],
                    ['textarea', 'Texte long'],
                    ['number', 'Nombre'],
                    ['date', 'Date'],
                    ['boolean', 'Oui / Non'],
                    ['select', 'Liste de choix'],
                    ['phone', 'Téléphone'],
                    ['email', 'E-mail']
                  ].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-2 pb-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-brand"
                  checked={field.required}
                  onChange={(event) => setFields((current) => current.map((item, itemIndex) =>
                    itemIndex === index ? { ...item, required: event.target.checked } : item
                  ))}
                />
                Obligatoire
              </label>
              <button
                type="button"
                className="pb-2 text-sm font-semibold text-red-700 disabled:text-slate-300"
                onClick={() => setFields((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                disabled={fields.length <= 1}
                aria-label={`Supprimer le champ ${field.label}`}
              >
                Supprimer
              </button>
              {field.type === 'select' && (
                <label className="block text-sm font-semibold sm:col-span-2">
                  Options séparées par des virgules
                  <input
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2"
                    value={field.options?.join(', ') ?? ''}
                    onChange={(event) => setFields((current) => current.map((item, itemIndex) =>
                      itemIndex === index
                        ? { ...item, options: event.target.value.split(',').map((option) => option.trim()).filter(Boolean) }
                        : item
                    ))}
                    required
                  />
                </label>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-ink">Étapes et autorisations</h2>
            <p className="mt-1 text-sm text-slate-500">Les transitions entre étapes peuvent être limitées aux rôles choisis.</p>
          </div>
          <button
            type="button"
            className="rounded-xl border border-brand px-4 py-2 text-sm font-semibold text-brand hover:bg-brand-soft disabled:opacity-50"
            onClick={() => {
              let index = statuses.length + 1;
              while (statuses.some((status) => status.key === `ETAPE_${index}`)) index += 1;
              updateStatuses([...statuses, { key: `ETAPE_${index}`, label: `Étape ${index}` }]);
            }}
            disabled={statuses.length >= 8}
          >
            Ajouter une étape
          </button>
        </div>
        <div className="mt-5 space-y-3">
          {statuses.map((status, index) => (
            <div key={status.key} className="flex items-end gap-3">
              <label className="flex-1 text-sm font-semibold">
                Étape {index + 1}
                <input
                  className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2"
                  value={status.label}
                  onChange={(event) => updateStatuses(statuses.map((item, itemIndex) =>
                    itemIndex === index ? { ...item, label: event.target.value } : item
                  ))}
                  maxLength={60}
                  required
                />
              </label>
              <button
                type="button"
                className="pb-2 text-sm font-semibold text-red-700 disabled:text-slate-300"
                onClick={() => updateStatuses(statuses.filter((_, itemIndex) => itemIndex !== index))}
                disabled={statuses.length <= 1}
              >
                Supprimer
              </button>
            </div>
          ))}
        </div>
        <div className="mt-6 space-y-4">
          {statuses.map((from) => (
            <fieldset key={from.key} className="rounded-xl border border-slate-100 p-4">
              <legend className="px-2 text-sm font-bold text-ink">Depuis « {from.label} »</legend>
              {statuses.filter((to) => to.key !== from.key).map((to) => {
                const transition = transitions.find((item) => item.from === from.key && item.to === to.key);
                return (
                  <div key={`${from.key}:${to.key}`} className="border-t border-slate-100 py-3 first:border-0">
                    <p className="text-sm font-semibold">Vers « {to.label} »</p>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
                      {moduleRoles.map((role) => (
                        <label key={role.value} className="flex items-center gap-2 text-xs text-slate-600">
                          <input
                            type="checkbox"
                            className="h-3.5 w-3.5 accent-brand"
                            checked={transition?.roles.includes(role.value) ?? false}
                            onChange={() => setTransitions((current) => current.map((item) =>
                              item.from === from.key && item.to === to.key
                                ? { ...item, roles: toggleRoles(item.roles, role.value) }
                                : item
                            ))}
                          />
                          {role.label}
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </fieldset>
          ))}
        </div>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-ink">Droits par rôle</h2>
        {([
          ['create', 'Ajouter des éléments'],
          ['update', 'Modifier des éléments'],
          ['delete', 'Supprimer des éléments']
        ] as const).map(([operation, label]) => (
          <fieldset key={operation} className="mt-4 border-t border-slate-100 pt-4">
            <legend className="text-sm font-semibold">{label}</legend>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
              {moduleRoles.map((role) => (
                <label key={role.value} className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-brand"
                    checked={recordPermissions[operation].includes(role.value)}
                    onChange={() => setRecordPermissions((current) => ({
                      ...current,
                      [operation]: toggleRoles(current[operation], role.value)
                    }))}
                  />
                  {role.label}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-ink">Notifications</h2>
        <div className="mt-4 space-y-3">
          <label className="flex items-center gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              className="h-4 w-4 accent-brand"
              checked={notifications.onCreate}
              onChange={(event) => setNotifications((current) => ({ ...current, onCreate: event.target.checked }))}
            />
            Avertir les abonnés lorsqu’un élément est ajouté
          </label>
          <label className="flex items-center gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              className="h-4 w-4 accent-brand"
              checked={notifications.onStatusChange}
              onChange={(event) => setNotifications((current) => ({ ...current, onStatusChange: event.target.checked }))}
            />
            Avertir les abonnés lorsqu’une étape change
          </label>
        </div>
      </section>

      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" className="rounded-xl px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-100" onClick={onCancel} disabled={saving}>
          Annuler
        </button>
        <button type="submit" className="rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60" disabled={saving}>
          {saving ? 'Création…' : 'Créer mon module'}
        </button>
      </div>
    </form>
  );
}
