import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Camera, CheckCircle2, FileUp, Loader2, ShieldAlert, Wrench } from 'lucide-react';
import { api, resolveAssetUrl } from '../api/client';
import type {
  AccessibilityReport,
  DurabilitySummary,
  VerificationOutcome,
} from '../types';

import {
  captureNativePhoto,
  isNativeAndroid,
  prepareImageFile,
} from '../utils/imageCompress';

export function RepairVerifyPage() {
  const [searchParams] = useSearchParams();
  const [reports, setReports] = useState<AccessibilityReport[]>([]);
  const [durability, setDurability] = useState<DurabilitySummary | null>(null);

  const [selectedReportId, setSelectedReportId] = useState<number>(0);
  const [actionTaken, setActionTaken] = useState('');
  const [interventionType, setInterventionType] = useState('structural_redesign');
  const [performedBy, setPerformedBy] = useState(
    'Hackathon Demo Reviewer (riteshdadashinde472@gmail.com)'
  );
  const [costInr, setCostInr] = useState('');

  const [selectedRepairId, setSelectedRepairId] = useState<number>(0);
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [afterPreview, setAfterPreview] = useState('');
  const [comparison, setComparison] = useState<Awaited<
    ReturnType<typeof api.compareRepairEvidence>
  > | null>(null);
  const [outcome, setOutcome] = useState<VerificationOutcome>('repair_verified');
  const [inspectorNotes, setInspectorNotes] = useState('');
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
      setActionTaken('');
      setMessage(`Logged ${res.intervention_code}. Now upload an after-repair photo to verify.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log repair');
    } finally {
      setBusy(false);
    }
  };

  const handleCompare = async () => {
    if (!selectedRepairId || !afterFile) {
      setError('Select an intervention and upload an after-repair photo first.');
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
        verifier_name: performedBy,
        inspector_notes: inspectorNotes || 'Field check completed.',
        after_image_id: comparison?.after_image_id ?? null,
        ai_comparison_mode: comparison?.ai_mode ?? 'demo_mode',
        ai_comparison_summary: comparison
          ? (comparison as unknown as Record<string, unknown>)
          : null,
      });
      setMessage(`Verification recorded: ${outcome.replace(/_/g, ' ')}.`);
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
    <div className="space-y-5">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Verify Repairs</h2>
        <p className="text-xs sm:text-sm text-slate-600 mt-1">
          Log a repair action, upload an after-repair photo to compare with before evidence, and
          confirm whether the fix actually holds.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
          {error}
        </div>
      )}
      {message && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-medium">
          {message}
        </div>
      )}

      {reports.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-6 sm:p-8 text-center space-y-3">
          <Wrench className="w-8 h-8 text-emerald-600 mx-auto" />
          <h3 className="font-bold text-base text-slate-900">No reports to repair yet</h3>
          <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
            Upload a street issue in Scan & Report first, then return here to track repair actions
            and verify before-and-after photos.
          </p>
          <Link
            to="/report"
            className="inline-block px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-semibold"
          >
            Scan & Report Issue
          </Link>
        </div>
      ) : (
        <>
          {durability && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">Total Repairs</div>
                <div className="text-2xl font-bold">{durability.total_interventions}</div>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">Verified Lasting</div>
                <div className="text-2xl font-bold text-emerald-700">
                  {durability.verified_effective}
                </div>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">Failed / Returned</div>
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
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <form
              onSubmit={handleLogRepair}
              className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4"
            >
              <h3 className="font-bold text-slate-900 text-sm sm:text-base flex items-center gap-2">
                <Wrench className="w-4 h-4 text-indigo-600" />
                1. Record Repair Action
              </h3>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Defect Report
                </label>
                <select
                  value={selectedReportId}
                  onChange={(e) => setSelectedReportId(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                >
                  {reports.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.report_code} ({r.current_status}) — {r.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  What Was Done?
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Installed protective bollards & cleared curb ramp"
                  value={actionTaken}
                  onChange={(e) => setActionTaken(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Fix Type</label>
                  <select
                    value={interventionType}
                    onChange={(e) => setInterventionType(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs"
                  >
                    <option value="temporary_clearance">Temporary Clearance</option>
                    <option value="physical_repair">Physical Repair</option>
                    <option value="signage">Signage / Markings</option>
                    <option value="structural_redesign">Structural Redesign</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Est. Cost (INR)
                  </label>
                  <input
                    type="number"
                    placeholder="Optional"
                    value={costInr}
                    onChange={(e) => setCostInr(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reviewer / Contact
                </label>
                <input
                  type="text"
                  value={performedBy}
                  onChange={(e) => setPerformedBy(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
              >
                Save Repair Action
              </button>
            </form>

            <form
              onSubmit={handleVerify}
              className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4"
            >
              <h3 className="font-bold text-slate-900 text-sm sm:text-base flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                2. Before & After Verification
              </h3>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Repair to Verify
                </label>
                <select
                  value={selectedRepairId}
                  onChange={(e) => setSelectedRepairId(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                >
                  {durability?.interventions.length ? (
                    durability.interventions.map((i) => (
                      <option key={i.repair_id} value={i.repair_id}>
                        {i.intervention_code} [{i.status}] — {i.report_code}
                      </option>
                    ))
                  ) : (
                    <option value={0}>Record a repair action on the left first</option>
                  )}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="border border-slate-200 rounded-2xl p-2 bg-slate-50">
                  <div className="text-[11px] font-semibold text-slate-500 mb-1">BEFORE</div>
                  {beforeImage ? (
                    <img
                      src={resolveAssetUrl(beforeImage.file_path)}
                      alt="Before repair"
                      className="w-full h-28 object-cover rounded-xl"
                    />
                  ) : (
                    <div className="h-28 flex items-center justify-center text-[11px] text-slate-400 text-center px-2">
                      No before photo attached
                    </div>
                  )}
                </div>
                <div className="border border-slate-200 rounded-2xl p-2 bg-slate-50">
                  <div className="text-[11px] font-semibold text-slate-500 mb-1">AFTER</div>
                  {afterPreview ? (
                    <img
                      src={afterPreview}
                      alt="After repair"
                      className="w-full h-28 object-cover rounded-xl"
                    />
                  ) : (
                    <div className="h-28 flex items-center justify-center text-[11px] text-slate-400 text-center px-2">
                      Upload after-repair photo
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {isNativeAndroid() ? (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const p = await captureNativePhoto('camera');
                          setAfterFile(p.file);
                          setAfterPreview(p.previewUrl);
                        } catch {}
                      }}
                      className="px-3 py-2 rounded-xl border border-teal-300 bg-teal-50 text-teal-950 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Take After Photo
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const p = await captureNativePhoto('gallery');
                          setAfterFile(p.file);
                          setAfterPreview(p.previewUrl);
                        } catch {}
                      }}
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <FileUp className="w-3.5 h-3.5" />
                      Gallery
                    </button>
                  </>
                ) : (
                  <>
                    <label className="px-3 py-2 rounded-xl border border-teal-300 bg-teal-50 text-teal-950 text-xs font-semibold cursor-pointer flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5" />
                      Take After Photo
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) {
                            const p = await prepareImageFile(f);
                            setAfterFile(p.file);
                            setAfterPreview(p.previewUrl);
                          }
                        }}
                      />
                    </label>
                    <label className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold cursor-pointer flex items-center gap-1.5">
                      <FileUp className="w-3.5 h-3.5" />
                      Choose Photo
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) {
                            const p = await prepareImageFile(f);
                            setAfterFile(p.file);
                            setAfterPreview(p.previewUrl);
                          }
                        }}
                      />
                    </label>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleCompare}
                  disabled={busy || !afterFile || !selectedRepairId}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1"
                >
                  {busy && <Loader2 className="w-3 h-3 animate-spin" />}
                  Compare with AI
                </button>
              </div>

              {comparison && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-1">
                  <div className="font-semibold text-amber-950 flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    {comparison.demo_mode_notice || `Gemini (${comparison.model_used})`}
                  </div>
                  <p className="text-slate-700">{comparison.visual_change_summary}</p>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Verification Result (Human Confirmation)
                </label>
                <select
                  value={outcome}
                  onChange={(e) => setOutcome(e.target.value as VerificationOutcome)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                >
                  <option value="repair_verified">Repair Verified</option>
                  <option value="repair_incomplete">Repair Incomplete</option>
                  <option value="problem_still_exists">Problem Still Exists</option>
                  <option value="problem_returned">Problem Returned</option>
                  <option value="human_inspection_required">Human Inspection Required</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  required
                  placeholder="Confirm field observations..."
                  value={inspectorNotes}
                  onChange={(e) => setInspectorNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={busy || !selectedRepairId}
                className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold"
              >
                Confirm Verification
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
