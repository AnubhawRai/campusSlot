import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, CheckCircle2, Clock, AlertTriangle, ArrowRight, Cpu } from 'lucide-react';
import { advisorApi } from '../services/endpoints';
import {
  RESOURCE_TYPE_LABELS,
  formatEquipmentLabel,
  getApiErrorMessage,
} from '../utils/formatters';

const EXAMPLE_PROMPTS = [
  'I need a computer lab for 40 students tomorrow between 10 AM and 1 PM with a projector.',
  'Find a seminar hall for 150 attendees tomorrow afternoon with microphone and video conferencing.',
  'Need a quiet meeting room for 10 people tomorrow morning with a whiteboard.',
];

export default function AIAdvisorPage() {
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRecommend = async (e) => {
    e.preventDefault();
    setError('');
    if (prompt.trim().length < 5) {
      setError('Please describe your space, capacity, or time requirements (at least 5 characters).');
      return;
    }

    setLoading(true);
    try {
      const data = await advisorApi.recommend(prompt.trim());
      setResult(data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const proceedToBooking = (resourceId, startTime, endTime, attendees) => {
    const params = new URLSearchParams({
      resourceId,
      startTime,
      endTime,
      ...(attendees ? { attendees: String(attendees) } : {}),
    });
    navigate(`/bookings/new?${params.toString()}`);
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 text-brand-700 text-xs font-semibold border border-brand-100">
          <Sparkles className="w-3.5 h-3.5" />
          AI Smart Resource Advisor
        </div>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          Find the Right Room Using Natural Language
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Extracts structured requirements, checks live PostgreSQL availability, and ranks verified
          campus rooms. Reservations are never auto-booked without your confirmation.
        </p>
      </div>

      <form
        onSubmit={handleRecommend}
        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
        noValidate
      >
        <div>
          <label htmlFor="advisor-prompt" className="block text-sm font-medium text-slate-700">
            Describe what you need
          </label>
          <textarea
            id="advisor-prompt"
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g., I need a computer lab for 40 students tomorrow between 10 AM and 1 PM with a projector."
            className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {EXAMPLE_PROMPTS.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setPrompt(ex)}
              className="text-left text-xs px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-brand-50 hover:text-brand-700 text-slate-700 transition"
            >
              “{ex}”
            </button>
          ))}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 disabled:opacity-60 transition"
        >
          <Sparkles className="w-4 h-4" />
          {loading ? 'Analyzing & Checking Live Availability...' : 'Find Matching Resources'}
        </button>
      </form>

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-5">
          {/* Structured Extraction Summary */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-bold text-slate-900">Interpreted Requirements</h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium">
                <Cpu className="w-3.5 h-3.5" />
                Engine: {result.providerUsed === 'gemini' ? 'Gemini Structured Extractor' : 'Rule-Based Fallback'}
              </span>
            </div>

            {result.fallbackReason && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3">
                Fallback note: {result.fallbackReason}
              </p>
            )}

            <div className="flex flex-wrap gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 font-medium">
                Date: {result.extracted.date}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 font-medium">
                Time: {result.extracted.startTime} – {result.extracted.endTime} UTC
              </span>
              {result.extracted.resourceType && (
                <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 font-medium">
                  Type: {RESOURCE_TYPE_LABELS[result.extracted.resourceType] || result.extracted.resourceType}
                </span>
              )}
              {result.extracted.minCapacity && (
                <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 font-medium">
                  Min Capacity: {result.extracted.minCapacity}
                </span>
              )}
              {result.extracted.equipment?.map((eq) => (
                <span key={eq} className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-medium">
                  Requires: {formatEquipmentLabel(eq)}
                </span>
              ))}
            </div>

            {result.extracted.ambiguities?.length > 0 && (
              <ul className="mt-3 text-xs text-slate-600 list-disc list-inside space-y-0.5">
                {result.extracted.ambiguities.map((note, i) => (
                  <li key={i}>{note}</li>
                ))}
              </ul>
            )}
          </div>

          {/* Recommendations List */}
          {result.recommendations.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
              <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-2" />
              <p className="text-base font-semibold text-slate-900">No Matching Campus Resources</p>
              <p className="text-sm text-slate-600 mt-1">{result.message}</p>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm font-medium text-slate-700">{result.message}</p>
              {result.recommendations.map((rec, idx) => (
                <div
                  key={rec.resource.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-xs font-bold">
                          #{idx + 1} Match ({rec.score} pts)
                        </span>
                        {rec.isAvailable ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Available in Requested Slot
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-medium">
                            <Clock className="w-3.5 h-3.5" />
                            Requested Slot Booked
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 text-lg font-bold text-slate-900">{rec.resource.name}</h3>
                      <p className="text-xs text-slate-500">
                        {rec.resource.building} · Floor {rec.resource.floor} · Capacity {rec.resource.capacity}
                      </p>
                      <ul className="mt-3 space-y-1 text-sm text-slate-600">
                        {rec.reasons.map((r, i) => (
                          <li key={i} className="flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-brand-600" />
                            {r}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {rec.isAvailable && (
                      <button
                        type="button"
                        onClick={() =>
                          proceedToBooking(
                            rec.resource.id,
                            rec.requestedSlot.startTime,
                            rec.requestedSlot.endTime,
                            result.extracted.minCapacity
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 transition shrink-0"
                      >
                        Proceed to Book
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {!rec.isAvailable && rec.alternativeSlots?.length > 0 && (
                    <div className="pt-3 border-t border-slate-100">
                      <p className="text-xs font-semibold text-slate-700 mb-2">
                        Conflict-Free Alternative Slots for {rec.resource.name}:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {rec.alternativeSlots.map((alt) => (
                          <button
                            key={alt.startTime}
                            type="button"
                            onClick={() =>
                              proceedToBooking(
                                rec.resource.id,
                                alt.startTime,
                                alt.endTime,
                                result.extracted.minCapacity
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-semibold text-emerald-800 transition"
                          >
                            {alt.label}
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
