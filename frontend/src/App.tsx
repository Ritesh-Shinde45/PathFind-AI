import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Layout } from './components/Layout';
import { PublicMapPage } from './pages/PublicMapPage';
import { CitizenReportPage } from './pages/CitizenReportPage';
import { AIAnalysisPage } from './pages/AIAnalysisPage';
import { HotspotDashboardPage } from './pages/HotspotDashboardPage';
import { FailureGenealogyPage } from './pages/FailureGenealogyPage';
import { RepairPriorityPage } from './pages/RepairPriorityPage';
import { RepairVerifyPage } from './pages/RepairVerifyPage';
import { DebtDashboardPage } from './pages/DebtDashboardPage';
import { PreventiveDesignPage } from './pages/PreventiveDesignPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { LoginPage } from './pages/LoginPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<PublicMapPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/report" element={<CitizenReportPage />} />
            <Route path="/ai-analysis" element={<AIAnalysisPage />} />
            <Route path="/hotspots" element={<HotspotDashboardPage />} />
            <Route path="/genealogy" element={<FailureGenealogyPage />} />
            <Route path="/prioritization" element={<RepairPriorityPage />} />
            <Route path="/verification" element={<RepairVerifyPage />} />
            <Route path="/debt" element={<DebtDashboardPage />} />
            <Route path="/prevention" element={<PreventiveDesignPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
