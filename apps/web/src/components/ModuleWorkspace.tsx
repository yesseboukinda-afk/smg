import { useEffect, useState } from 'react';
import { request } from '../lib/api';
import type { ModuleField, ModuleItem, ModuleRecord } from '../modules/types';

export default function ModuleWorkspace({ module, onBack }: { module: ModuleItem; onBack: () => void }) {
  const [records, setRecords] = useState<ModuleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formRecord, setFormRecord] = useState<ModuleRecord | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    setLoading(true);
    request<{ data: ModuleRecord[] }>(`/api/modules/${encodeURIComponent(module.slug)}/records`)
      .then(({ data }) => {
        if (active) setRecords(data);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Impossible de charger les enregistrements.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [module.slug]);

  async function saveRecord(data: Record<string, unknown>) {
    setError('');
    setSaving(true);
    const editingRecord = formRecord;
    const path = `/api/modules/${encodeURIComponent(module.slug)}/records${editingRecord ? `/${encodeURIComponent(editingRecord.id)}` : ''}`;

    try {
      const record = await request<ModuleRecord>(path, {
        method: editingRecord ? 'PATCH' : 'POST',
        body: JSON.stringify({ data })
      });
      setRecords((currentRecords) => editingRecord
        ? currentRecords.map((currentRecord) => currentRecord.id === record.id ? record : currentRecord)
        : [record, ...currentRecords]);
      setFormRecord(undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible d’enregistrer cet élément.');
    } finally {
      setSaving(false);
    }
  }

  async function changeRecordStatus(record: ModuleRecord, status: string) {
    setError('');
    try {
      const updatedRecord = await request<ModuleRecord>(
        `/api/modules/${encodeURIComponent(module.slug)}/records/${encodeURIComponent(record.id)}`,
        { method: 'PATCH', body: JSON.stringify({ status }) }
      );
      setRecords((currentRecords) => currentRecords.map((currentRecord) =>
        currentRecord.id === updatedRecord.id ? updatedRecord : currentRecord
      ));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de changer l’étape.');
    }
  }

  async function deleteRecord(record: ModuleRecord) {
    if (!window.confirm('Supprimer cet enregistrement ?')) return;
    setError('');

    try {
      await request(`/api/modules/${encodeURIComponent(module.slug)}/records/${encodeURIComponent(record.id)}`, {
        method: 'DELETE'
      });
      setRecords((currentRecords) => currentRecords.filter((currentRecord) => currentRecord.id !== record.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de supprimer cet élément.');
    }
  }

  const readOnly = !module.canCreate && !module.canUpdate && !module.canDelete && !module.canChangeStatus;

  return (
    <div className="mt-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <button type="button" className="text-sm font-semibold text-brand hover:underline" onClick={onBack}>
          ← Retour aux modules
        </button>
        {module.canCreate && (
          <button
            type="button"
            className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
            onClick={() => {
              setError('');
              setFormRecord(null);
            }}
            disabled={module.fields.length === 0}
          >
            Ajouter un élément
          </button>
        )}
      </div>

      {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {readOnly && (
        <p className="mb-5 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          Vous avez un accès en lecture seule à ce module.
        </p>
      )}

      {formRecord !== undefined && (
        <ModuleRecordForm
          key={formRecord?.id ?? 'new'}
          fields={module.fields}
          record={formRecord}
          saving={saving}
          onCancel={() => setFormRecord(undefined)}
          onSave={(data) => void saveRecord(data)}
        />
      )}

      {module.fields.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
          <p className="font-semibold text-ink">Ce module n’a pas encore de formulaire configuré.</p>
        </div>
      ) : loading ? (
        <p className="py-12 text-center text-slate-500">Chargement des enregistrements…</p>
      ) : records.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center shadow-sm">
          <p className="font-semibold text-ink">Aucun élément enregistré</p>
          {module.canCreate && <p className="mt-2 text-sm text-slate-500">Ajoutez le premier élément pour commencer à utiliser ce module.</p>}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {records.map((record) => {
            const visibleFields = module.fields.filter((field) => {
              const value = record.data[field.key];
              return value !== undefined && value !== null && value !== '';
            }).slice(0, 5);
            const currentStatus = module.statuses.find((status) => status.key === record.status);
            const allowedTransitions = module.transitions.filter((transition) => transition.from === record.status);

            return (
              <article key={record.id} className="rounded-2xl bg-white p-5 shadow-sm">
                <dl className="space-y-3">
                  {visibleFields.map((field) => (
                    <div key={field.key}>
                      <dt className="text-xs font-medium text-slate-500">{field.label}</dt>
                      <dd className="mt-0.5 break-words text-sm font-semibold text-ink">
                        {typeof record.data[field.key] === 'boolean'
                          ? (record.data[field.key] ? 'Oui' : 'Non')
                          : String(record.data[field.key])}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-400">
                    Créé le {new Date(record.createdAt).toLocaleDateString('fr-FR')}
                  </p>
                  <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-strong">
                    {currentStatus?.label ?? record.status}
                  </span>
                </div>
                {module.canChangeStatus && allowedTransitions.length > 0 && (
                  <label className="mt-3 block text-xs font-semibold text-slate-600">
                    Changer d’étape
                    <select
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                      value=""
                      onChange={(event) => {
                        if (event.target.value) void changeRecordStatus(record, event.target.value);
                      }}
                    >
                      <option value="">Choisir une étape</option>
                      {allowedTransitions.map((transition) => {
                        const status = module.statuses.find((item) => item.key === transition.to);
                        return status ? <option key={status.key} value={status.key}>{status.label}</option> : null;
                      })}
                    </select>
                  </label>
                )}
                {(module.canUpdate || module.canDelete) && (
                  <div className="mt-4 flex gap-2">
                    {module.canUpdate && (
                      <button
                        type="button"
                        className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                        onClick={() => {
                          setError('');
                          setFormRecord(record);
                        }}
                      >
                        Modifier
                      </button>
                    )}
                    {module.canDelete && (
                      <button
                        type="button"
                        className="rounded-lg px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
                        onClick={() => void deleteRecord(record)}
                      >
                        Supprimer
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ModuleRecordForm({
  fields,
  record,
  saving,
  onCancel,
  onSave
}: {
  fields: ModuleField[];
  record: ModuleRecord | null;
  saving: boolean;
  onCancel: () => void;
  onSave: (data: Record<string, unknown>) => void;
}) {
  const [values, setValues] = useState<Record<string, unknown>>(() => Object.fromEntries(
    fields.map((field) => [field.key, record?.data[field.key] ?? (field.type === 'boolean' ? false : '')])
  ));

  function updateValue(field: ModuleField, value: string | boolean) {
    setValues((currentValues) => ({
      ...currentValues,
      [field.key]: field.type === 'number' && typeof value === 'string' && value !== ''
        ? Number(value)
        : value
    }));
  }

  return (
    <form
      className="form-enter mb-6 rounded-2xl bg-white p-6 shadow-sm"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(values);
      }}
    >
      <h2 className="text-lg font-bold text-ink">
        {record ? 'Modifier l’élément' : 'Ajouter un élément'}
      </h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {fields.map((field) => {
          const value = values[field.key];
          const inputClass = 'mt-2 w-full rounded-xl border border-slate-200 px-4 py-3';
          const id = `module-field-${field.key}`;

          if (field.type === 'boolean') {
            return (
              <label key={field.key} className="flex items-center gap-3 text-sm font-semibold" htmlFor={id}>
                <input
                  id={id}
                  type="checkbox"
                  checked={Boolean(value)}
                  onChange={(event) => updateValue(field, event.target.checked)}
                  className="h-4 w-4 accent-brand"
                />
                {field.label}
              </label>
            );
          }

          return (
            <label key={field.key} className={`block text-sm font-semibold ${field.type === 'textarea' ? 'sm:col-span-2' : ''}`} htmlFor={id}>
              {field.label}
              {field.type === 'textarea' ? (
                <textarea
                  id={id}
                  className={inputClass}
                  value={String(value ?? '')}
                  onChange={(event) => updateValue(field, event.target.value)}
                  required={field.required}
                  rows={3}
                />
              ) : field.type === 'select' ? (
                <select
                  id={id}
                  className={inputClass}
                  value={String(value ?? '')}
                  onChange={(event) => updateValue(field, event.target.value)}
                  required={field.required}
                >
                  <option value="">Choisir…</option>
                  {(field.options ?? []).map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              ) : (
                <input
                  id={id}
                  className={inputClass}
                  type={field.type === 'phone' ? 'tel' : field.type}
                  value={String(value ?? '')}
                  onChange={(event) => updateValue(field, event.target.value)}
                  required={field.required}
                />
              )}
            </label>
          );
        })}
      </div>
      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          onClick={onCancel}
          disabled={saving}
        >
          Annuler
        </button>
        <button
          type="submit"
          className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
          disabled={saving}
        >
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </div>
    </form>
  );
}
