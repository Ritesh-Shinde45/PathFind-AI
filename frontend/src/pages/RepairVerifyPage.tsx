import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, FileUp, Loader2, ShieldAlert, Wrench } from 'lucide-react';
import { api, resolveAssetUrl } from '../api/client';
import type {
  AccessibilityReport,
  DurabilitySummary,
  VerificationOutcome,
} from '../types';
import { DemoDataTag } from '../components/StatusBadge';

export function RepairVerifyPage() {
  const [searchParams] = useSearchParams();
  const [reports, setReports] = useState<AccessibilityReport[]>([]);
  const [durability, setDurability] = useState<DurabilitySummary | null>(null);

  // Intervention form
  const [selectedReportId, setSelectedReportId] = useState<number>(0);
  const [actionTaken, setActionTaken] = useState(
    'Installed protective bollards and cleared two-wheeler encroachment (DEMO)'
  );
  const [interventionType, setInterventionType] = useState('structural_redesign');
  const [performedBy, setPerformedBy] = useState(
    'Hackathon Demo Reviewer (riteshdadashinde472@gmail.com)'
  );
  const [costInr, setCostInr] = useState('8500');

  // Verification & comparison form
  const [selectedRepairId, setSelectedRepairId] = useState<number>(0);
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [afterPreview, setAfterPreview] = useState('');
  const [comparison, setComparison] = useState<Awaited<
    ReturnType<typeof api.compareRepairEvidence>
  > | null>(null);
  const [outcome, setOutcome] = useState<VerificationOutcome>('repair_verified');
  const [inspectorNotes, setInspectorNotes] = useState(
    'Verified on site: ramp landing unobstructed and bollards preserve >= 1.2m clear passage.'
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      const [reps, dur] = await Promise.all([api.listReports(), api.getRepairDurability()]);
      setReports(reps);
      setDurability(dur);

      const paramRepId = Number(searchParams.get('reportId') || 0);
      const openRep =
        reps.find((r) => r.id === paramRepId) ||
        reps.find((r) => r.current_status === 'open' || r.current_status === 'reopened') ||
        reps[0];
      if (openRep && !selectedReportId) setSelectedReportId(openRep.id);

      const pendingRepair =
        dur.interventions.find((i) => i.status === 'completed_pending_verification') ||
        dur.interventions[0];
      if (pendingRepair && !selectedRepairId) setSelectedRepairId(pendingRepair.repair_id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load repair verification data');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleLogRepair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReportId) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await api.createRepairIntervention({
        report_id: selectedReportId,
        action_taken: actionTaken,
        intervention_type: interventionType,
        performed_by: performedBy,
        cost_estimate_inr: Number(costInr) || undefined,
      });
      setSelectedRepairId(res.id);
      setMessage(`Recorded ${res.intervention_code}. Status set to pending human verification.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log repair');
    } finally {
      setBusy(false);
    }
  };

  const loadClearedSample = async () => {
    const res = await fetch('/demo-samples/cleared_wheelchair_ramp.png');
    const blob = await res.blob();
    setAfterFile(new File([blob], 'cleared_wheelchair_ramp.png', { type: 'image/png' }));
    setAfterPreview(URL.createObjectURL(blob));
  };

  const handleCompare = async () => {
    if (!selectedRepairId || !afterFile) {
      setError('Select a repair intervention and upload/load an after-repair photo first.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api.compareRepairEvidence(
        selectedRepairId,
        afterFile,
        null,
        inspectorNotes
      );
      setComparison(res);
      setOutcome(res.suggested_outcome);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Comparison failed');
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRepairId) return;
    setBusy(true);
    setError(null);
    try {
      await api.verifyRepair({
        repair_id: selectedRepairId,
        outcome,
        verifier_name: 'Meera Deshmukh (Demo Inspector)',
        inspector_notes: inspectorNotes,
        after_image_id: comparison?.after_image_id ?? null,
        ai_comparison_mode: comparison?.ai_mode ?? 'demo_mode',
        ai_comparison_summary: comparison
          ? (comparison as unknown as Record<string, unknown>)
          : null,
      });
      setMessage(`Human verification recorded with outcome: ${outcome.replace(/_/g, ' ')}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setBusy(false);
    }
  };

  const activeRepairObj = durability?.interventions.find((i) => i.repair_id === selectedRepairId);
  const linkedReport = reports.find((r) => r.id === activeRepairObj?.report_id);
  const beforeImage = linkedReport?.images.find((im) => im.image_role !== 'after');

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-2xl font-bold text-slate-900">
            Before-and-After Repair Verification & Durability
          </h2>
          <DemoDataTag />
        </div>
        <p className="text-sm text-slate-600 mt-1">
          Log repair interventions, compare before-and-after evidence (never auto-marking repaired),
          and track repair durability and time-to-recurrence.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}
      {message && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-sm font-medium">
          {message}
        </div>
      )}

      {/* Durability Summary Metrics */}
      {durability && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-500">Total Interventions</div>
            <div className="text-2xl font-bold">{durability.total_interventions}</div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-500">Verified Effective</div>
            <div className="text-2xl font-bold text-emerald-700">
              {durability.verified_effective}
            </div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-500">Failed / Recurred</div>
            <div className="text-2xl font-bold text-rose-700">
              {durability.failed_or_recurred}
            </div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-500">Durability Rate</div>
            <div className="text-2xl font-bold text-indigo-700">
              {durability.durability_rate_percent}%
            </div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-500">Mean Days to Recur</div>
            <div className="text-2xl font-bold text-amber-700">
              {durability.mean_days_to_recurrence !== null
                ? `${durability.mean_days_to_recurrence}d`
                : 'N/A'}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Panel 1: Record Repair Intervention */}
        <form
          onSubmit={handleLogRepair}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4"
        >
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <Wrench className="w-4 h-4 text-indigo-600" />
            Step 1: Record Repair Intervention
          </h3>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Target Defect Report
            </label>
            <select
              value={selectedReportId}
              onChange={(e) => setSelectedReportId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {reports.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.report_code} ({r.current_status}) — {r.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Action Taken</label>
            <input
              type="text"
              required
              value={actionTaken}
              onChange={(e) => setActionTaken(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Intervention Type
              </label>
              <select
                value={interventionType}
                onChange={(e) => setInterventionType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              >
                <option value="temporary_clearance">Temporary Clearance</option>
                <option value="physical_repair">Physical Repair</option>
                <option value="signage">Signage / Markings</option>
                <option value="structural_redesign">Structural Redesign (Bollards/Ramp)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Est. Cost (INR)
              </label>
              <input
                type="number"
                value={costInr}
                onChange={(e) => setCostInr(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Performed By</label>
            <input
              type="text"
              value={performedBy}
              onChange={(e) => setPerformedBy(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
          >
            Record Intervention (Pending Verification)
          </button>
        </form>

        {/* Panel 2: Before/After Comparison & Verification */}
        <form
          onSubmit={handleVerify}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4"
        >
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Step 2: Before/After Evidence & Inspector Verification
          </h3>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Repair Intervention
            </label>
            <select
              value={selectedRepairId}
              onChange={(e) => setSelectedRepairId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {durability?.interventions.map((i) => (
                <option key={i.repair_id} value={i.repair_id}>
                  {i.intervention_code} [{i.status}] — {i.report_code}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="border border-slate-200 rounded-xl p-2 bg-slate-50">
              <div className="text-[11px] font-semibold text-slate-500 mb-1">BEFORE Evidence</div>
              {beforeImage ? (
                <img
                  src={resolveAssetUrl(beforeImage.file_path)}
                  alt="Before repair"
                  className="w-full h-28 object-cover rounded-lg"
                />
              ) : (
                <img
                  src="/demo-samples/blocked_wheelchair_ramp.png"
                  alt="Demo before sample"
                  className="w-full h-28 object-cover rounded-lg opacity-80"
                />
              )}
            </div>
            <div className="border border-slate-200 rounded-xl p-2 bg-slate-50">
              <div className="text-[11px] font-semibold text-slate-500 mb-1">AFTER Photo</div>
              {afterPreview ? (
                <img
                  src={afterPreview}
                  alt="After repair"
                  className="w-full h-28 object-cover rounded-lg"
                />
              ) : (
                <div className="h-28 flex items-center justify-center text-[11px] text-slate-400 text-center px-2">
                  Upload or load cleared sample photo
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <label className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold cursor-pointer flex items-center gap-1">
              <FileUp className="w-3.5 h-3.5" />
              Upload After Photo
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setAfterFile(f);
                    setAfterPreview(URL.createObjectURL(f));
                  }
                }}
              />
            </label>
            <button
              type="button"
              onClick={loadClearedSample}
              className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold"
            >
              Load Cleared Ramp Sample
            </button>
            <button
              type="button"
              onClick={handleCompare}
              disabled={busy}
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1"
            >
              {busy && <Loader2 className="w-3 h-3 animate-spin" />}
              Compare Evidence
            </button>
          </div>

          {comparison && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-1.5">
              <div className="font-semibold text-amber-950 flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5" />
                {comparison.demo_mode_notice || `AI Comparison (${comparison.model_used})`}
              </div>
              <p className="text-slate-700">{comparison.visual_change_summary}</p>
              <div className="text-amber-900 font-medium">
                Suggested Outcome: {comparison.suggested_outcome.replace(/_/g, ' ')} (Human
                confirmation mandatory)
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Inspector Verification Outcome
            </label>
            <select
              value={outcome}
              onChange={(e) => setOutcome(e.target.value as VerificationOutcome)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="repair_verified">Repair Verified</option>
              <option value="repair_incomplete">Repair Incomplete</option>
              <option value="problem_still_exists">Problem Still Exists</option>
              <option value="problem_returned">Problem Returned</option>
              <option value="human_inspection_required">Human Inspection Required</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Inspector Notes
            </label>
            <textarea
              rows={2}
              required
              value={inspectorNotes}
              onChange={(e) => setInspectorNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
          >
            Confirm & Preserve Verification Record
          </button>
        </form>
      </div>

      {/* Durability History Table */}
      {durability && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 font-bold text-slate-900">
            Complete Repair & Verification History (Preserved Evidence)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3">Intervention</th>
                  <th className="px-4 py-3">Report</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Latest Verification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {durability.interventions.map((row) => (
                  <tr key={row.repair_id}>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{row.intervention_code}</div>
                      <div className="text-slate-600">{row.action_taken}</div>
                    </td>
                    <td className="px-4 py-3">{row.report_code}</td>
                    <td className="px-4 py-3">{row.intervention_type.replace(/_/g, ' ')}</td>
                    <td className="px-4 py-3 font-semibold">{row.status.replace(/_/g, ' ')}</td>
                    <td className="px-4 py-3">
                      {row.latest_verification_outcome
                        ? `${row.latest_verification_outcome.replace(/_/g, ' ')} (${
                            row.days_since_repair ?? '-'
                          }d)`
                        : 'Awaiting verification'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
