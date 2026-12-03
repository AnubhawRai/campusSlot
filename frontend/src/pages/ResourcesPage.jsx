import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Filter, RotateCcw } from 'lucide-react';
import { resourcesApi } from '../services/endpoints';
import ResourceCard from '../components/ResourceCard';
import {
  EQUIPMENT_OPTIONS,
  RESOURCE_TYPE_LABELS,
  getApiErrorMessage,
  toDateInputValue,
} from '../utils/formatters';

export default function ResourcesPage() {
  const [searchParams] = useSearchParams();

  const [filters, setFilters] = useState({
    search: '',
    type: searchParams.get('type') || '',
    building: '',
    minCapacity: '',
    date: toDateInputValue(),
    startClock: '',
    endClock: '',
    onlyAvailable: false,
    equipment: [],
  });

  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const buildQueryParams = (f) => {
    const params = {};
    if (f.search.trim()) params.search = f.search.trim();
    if (f.type) params.type = f.type;
    if (f.building.trim()) params.building = f.building.trim();
    if (f.minCapacity) params.minCapacity = f.minCapacity;
    if (f.equipment.length > 0) params.equipment = f.equipment.join(',');

    if (f.date && f.startClock && f.endClock) {
      const start = new Date(`${f.date}T${f.startClock}:00`);
      const end = new Date(`${f.date}T${f.endClock}:00`);
      if (end > start) {
        params.startTime = start.toISOString();
        params.endTime = end.toISOString();
        if (f.onlyAvailable) params.onlyAvailable = 'true';
      }
    }
    return params;
  };

  const fetchResources = async (activeFilters = filters) => {
    setLoading(true);
    setError('');
    try {
      const params = buildQueryParams(activeFilters);
      const data = await resourcesApi.list(params);
      setResources(data.resources || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResources();
  }, []);

  const toggleEquipment = (tag) => {
    setFilters((prev) => ({
      ...prev,
      equipment: prev.equipment.includes(tag)
        ? prev.equipment.filter((item) => item !== tag)
        : [...prev.equipment, tag],
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if ((filters.startClock && !filters.endClock) || (!filters.startClock && filters.endClock)) {
      setError('Please specify both start time and end time to check slot availability.');
      return;
    }
    if (filters.startClock && filters.endClock && filters.endClock <= filters.startClock) {
      setError('End time must be after start time.');
      return;
    }
    fetchResources(filters);
  };

  const handleReset = () => {
    const clean = {
      search: '',
      type: '',
      building: '',
      minCapacity: '',
      date: toDateInputValue(),
      startClock: '',
      endClock: '',
      onlyAvailable: false,
      equipment: [],
    };
    setFilters(clean);
    fetchResources(clean);
  };

  const activeTimeRange =
    filters.date && filters.startClock && filters.endClock && filters.endClock > filters.startClock
      ? {
          startTime: new Date(`${filters.date}T${filters.startClock}:00`).toISOString(),
          endTime: new Date(`${filters.date}T${filters.endClock}:00`).toISOString(),
        }
      : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Campus Resources &amp; Availability</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Filter classrooms, labs, seminar halls, and meeting rooms by capacity, equipment, and live slot availability.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="res-search" className="block text-xs font-semibold text-slate-600">
              Keyword
            </label>
            <div className="relative mt-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                id="res-search"
                type="text"
                value={filters.search}
                onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
                placeholder="Room name or keyword"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="res-type" className="block text-xs font-semibold text-slate-600">
              Resource Type
            </label>
            <select
              id="res-type"
              value={filters.type}
              onChange={(e) => setFilters((p) => ({ ...p, type: e.target.value }))}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">All Types</option>
              {Object.entries(RESOURCE_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="res-building" className="block text-xs font-semibold text-slate-600">
              Building
            </label>
            <input
              id="res-building"
              type="text"
              value={filters.building}
              onChange={(e) => setFilters((p) => ({ ...p, building: e.target.value }))}
              placeholder="e.g., Turing Block"
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label htmlFor="res-cap" className="block text-xs font-semibold text-slate-600">
              Minimum Capacity
            </label>
            <input
              id="res-cap"
              type="number"
              min="1"
              value={filters.minCapacity}
              onChange={(e) => setFilters((p) => ({ ...p, minCapacity: e.target.value }))}
              placeholder="e.g., 40"
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div>
            <label htmlFor="res-date" className="block text-xs font-semibold text-slate-600">
              Date
            </label>
            <input
              id="res-date"
              type="date"
              value={filters.date}
              onChange={(e) => setFilters((p) => ({ ...p, date: e.target.value }))}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label htmlFor="res-start" className="block text-xs font-semibold text-slate-600">
              Start Time
            </label>
            <input
              id="res-start"
              type="time"
              value={filters.startClock}
              onChange={(e) => setFilters((p) => ({ ...p, startClock: e.target.value }))}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label htmlFor="res-end" className="block text-xs font-semibold text-slate-600">
              End Time
            </label>
            <input
              id="res-end"
              type="time"
              value={filters.endClock}
              onChange={(e) => setFilters((p) => ({ ...p, endClock: e.target.value }))}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={filters.onlyAvailable}
              onChange={(e) => setFilters((p) => ({ ...p, onlyAvailable: e.target.checked }))}
              className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            Hide conflicted rooms
          </label>
        </div>

        <div>
          <span className="block text-xs font-semibold text-slate-600 mb-2">Required Equipment</span>
          <div className="flex flex-wrap gap-2">
            {EQUIPMENT_OPTIONS.map((eq) => {
              const selected = filters.equipment.includes(eq.id);
              return (
                <button
                  key={eq.id}
                  type="button"
                  onClick={() => toggleEquipment(eq.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                    selected
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {eq.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 transition"
          >
            <Filter className="w-4 h-4" />
            Search Resources
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition"
          >
            <RotateCcw className="w-4 h-4" />
            Reset Filters
          </button>
        </div>
      </form>

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 rounded-2xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : resources.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <p className="text-base font-semibold text-slate-800">No matching resources found</p>
          <p className="text-sm text-slate-500 mt-1">
            Try lowering the minimum capacity, removing an equipment filter, or choosing another time window.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {resources.map((resource) => (
            <ResourceCard key={resource.id} resource={resource} queryRange={activeTimeRange} />
          ))}
        </div>
      )}
    </div>
  );
}
