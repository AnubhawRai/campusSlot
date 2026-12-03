import { useEffect, useState } from 'react';
import { Plus, PowerOff, Edit3 } from 'lucide-react';
import { resourcesApi } from '../services/endpoints';
import { useToast } from '../context/ToastContext';
import {
  EQUIPMENT_OPTIONS,
  RESOURCE_TYPE_LABELS,
  getApiErrorMessage,
} from '../utils/formatters';

const EMPTY_FORM = {
  name: '',
  type: 'CLASSROOM',
  building: '',
  floor: 1,
  capacity: 40,
  equipment: [],
  description: '',
  requiresApproval: true,
};

export default function AdminResourcesPage() {
  const toast = useToast();
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await resourcesApi.list({ includeInactive: 'true' });
      setResources(data.resources || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleEquip = (tag) => {
    setForm((prev) => ({
      ...prev,
      equipment: prev.equipment.includes(tag)
        ? prev.equipment.filter((e) => e !== tag)
        : [...prev.equipment, tag],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        floor: Number(form.floor),
        capacity: Number(form.capacity),
      };
      if (editingId) {
        await resourcesApi.update(editingId, payload);
        toast.success('Resource updated');
      } else {
        await resourcesApi.create(payload);
        toast.success('Resource created');
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      load();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (r) => {
    setEditingId(r.id);
    setForm({
      name: r.name,
      type: r.type,
      building: r.building,
      floor: r.floor,
      capacity: r.capacity,
      equipment: r.equipment || [],
      description: r.description || '',
      requiresApproval: r.requiresApproval,
    });
  };

  const handleDeactivate = async (r) => {
    try {
      if (r.isActive) {
        await resourcesApi.deactivate(r.id);
        toast.success(`Deactivated ${r.name}`);
      } else {
        await resourcesApi.update(r.id, { isActive: true });
        toast.success(`Reactivated ${r.name}`);
      }
      load();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Resource Management</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Add, update, or deactivate campus rooms, labs, and seminar halls.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {editingId ? 'Edit Resource' : 'Add New Resource'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
              }}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-2">
            <label htmlFor="adm-res-name" className="block text-xs font-semibold text-slate-600">
              Resource Name
            </label>
            <input
              id="adm-res-name"
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g., CS Lab 305"
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label htmlFor="adm-res-type" className="block text-xs font-semibold text-slate-600">
              Type
            </label>
            <select
              id="adm-res-type"
              value={form.type}
              onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              {Object.entries(RESOURCE_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="adm-res-building" className="block text-xs font-semibold text-slate-600">
              Building
            </label>
            <input
              id="adm-res-building"
              required
              value={form.building}
              onChange={(e) => setForm((p) => ({ ...p, building: e.target.value }))}
              placeholder="Turing Block"
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="adm-res-floor" className="block text-xs font-semibold text-slate-600">
                Floor
              </label>
              <input
                id="adm-res-floor"
                type="number"
                required
                value={form.floor}
                onChange={(e) => setForm((p) => ({ ...p, floor: e.target.value }))}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label htmlFor="adm-res-cap" className="block text-xs font-semibold text-slate-600">
                Capacity
              </label>
              <input
                id="adm-res-cap"
                type="number"
                min="1"
                required
                value={form.capacity}
                onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value }))}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="adm-res-desc" className="block text-xs font-semibold text-slate-600">
            Description
          </label>
          <input
            id="adm-res-desc"
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Short summary of facilities"
            className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {EQUIPMENT_OPTIONS.map((eq) => {
            const active = form.equipment.includes(eq.id);
            return (
              <button
                key={eq.id}
                type="button"
                onClick={() => toggleEquip(eq.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                  active
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                {eq.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.requiresApproval}
              onChange={(e) => setForm((p) => ({ ...p, requiresApproval: e.target.checked }))}
              className="rounded border-slate-300 text-brand-600"
            />
            Requires Administrator Approval
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'Saving...' : editingId ? 'Update Resource' : 'Create Resource'}
          </button>
        </div>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Building</th>
              <th className="px-4 py-3">Capacity</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                  Loading resources...
                </td>
              </tr>
            ) : (
              resources.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-slate-900">{r.name}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {RESOURCE_TYPE_LABELS[r.type] || r.type}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {r.building} (F{r.floor})
                  </td>
                  <td className="px-4 py-3 text-slate-600">{r.capacity}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        r.isActive
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {r.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => startEdit(r)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeactivate(r)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <PowerOff className="w-3.5 h-3.5" />
                      {r.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
