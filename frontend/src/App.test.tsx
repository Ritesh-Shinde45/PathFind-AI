import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { EvidenceBadge, DemoDataTag } from './components/StatusBadge';
import { GenealogyGraph } from './components/GenealogyGraph';
import { LoginPage } from './pages/LoginPage';
import { AuthProvider } from './context/AuthContext';

// Mock fetch globally for component tests
globalThis.fetch = vi.fn(() =>
  Promise.resolve({
    ok: true,
    json: () => Promise.resolve({}),
  } as Response)
);

describe('PathFind AI UI Components', () => {
  it('distinguishes unknown provenance as Not Accessible', () => {
    render(<EvidenceBadge source="unknown" />);
    expect(screen.getByText(/Unknown \(Not Accessible\)/i)).toBeInTheDocument();
  });

  it('renders Field Verified and Citizen Reported badges accurately', () => {
    render(
      <div>
        <EvidenceBadge source="field_verified" />
        <EvidenceBadge source="citizen_reported" />
        <DemoDataTag />
      </div>
    );
    expect(screen.getByText('Field Verified')).toBeInTheDocument();
    expect(screen.getByText('Citizen Reported')).toBeInTheDocument();
    expect(screen.getByText('DEMO DATA')).toBeInTheDocument();
  });

  it('renders NetworkX Failure Genealogy SVG nodes and edges', () => {
    render(
      <MemoryRouter>
        <GenealogyGraph
          data={{
            clusters: ['CLUSTER-TEST'],
            active_cluster: 'CLUSTER-TEST',
            nodes: [
              {
                id: 'report-1',
                kind: 'report',
                label: 'RPT-CC-0001',
                title: 'Blocked Ramp',
                status: 'closed_recurred',
                timestamp: '2026-11-01T00:00:00Z',
              },
              {
                id: 'repair-1',
                kind: 'repair',
                label: 'REP-INT-0001',
                title: 'Cleared',
                status: 'failed_recurred',
                timestamp: '2026-11-03T00:00:00Z',
              },
            ],
            edges: [
              {
                source: 'report-1',
                target: 'repair-1',
                label: 'intervention',
                relationship_type: 'temporary_clearance',
              },
            ],
            timeline: [],
            hypotheses: [],
            summary: {
              total_reports: 1,
              total_interventions: 1,
              recurrence_count: 0,
              mean_days_between_repair_and_recurrence: null,
              chronic_pattern_detected: false,
            },
          }}
        />
      </MemoryRouter>
    );
    expect(screen.getByText('RPT-CC-0001')).toBeInTheDocument();
    expect(screen.getByText('REP-INT-0001')).toBeInTheDocument();
  });

  it('renders Email + OTP login and signup page', () => {
    render(
      <AuthProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(screen.getByText(/Sign In or Create Account/i)).toBeInTheDocument();
    expect(screen.getByText(/Send 6-Digit OTP/i)).toBeInTheDocument();
  });
});
