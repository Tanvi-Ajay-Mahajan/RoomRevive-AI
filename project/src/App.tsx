import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { AppLayout } from '@/components/AppLayout';
import { Landing } from '@/pages/Landing';
import { Login, Register } from '@/pages/Auth';
import { Dashboard } from '@/pages/Dashboard';
import { NewProject } from '@/pages/NewProject';
import { ProjectDetail } from '@/pages/ProjectDetail';
import { MyProjects, Settings } from '@/pages/FeaturePages';
import { ExpensesPage } from '@/pages/ExpensesPage';
import { AnalysisPage } from '@/pages/AnalysisPage';
import { DesignGalleryPage } from '@/pages/DesignGalleryPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { TasksPage } from '@/pages/TasksPage';
import { ProgressPage } from '@/pages/ProgressPage';
import { MaterialCalculatorPage } from '@/pages/MaterialCalculatorPage';
import { BudgetPlannerPage } from '@/pages/BudgetPlannerPage';

function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-4 text-center">
      <p className="font-display text-5xl font-semibold text-charcoal-900">404</p>
      <p className="mt-2 text-sm text-neutral-500">
        The page you are looking for does not exist.
      </p>
      <a
        href="/"
        className="mt-6 rounded-xl bg-primary-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-primary-800"
      >
        Go home
      </a>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/projects" element={<MyProjects />} />
            <Route path="/projects/new" element={<NewProject />} />
            <Route path="/projects/:id" element={<ProjectDetail />} />
            <Route path="/analysis" element={<AnalysisPage />} />
            <Route path="/designs" element={<DesignGalleryPage />} />
            <Route path="/budget" element={<BudgetPlannerPage />} />
            <Route path="/materials" element={<MaterialCalculatorPage />} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="/expenses" element={<ExpensesPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
          <Route path="/not-found" element={<NotFound />} />
          <Route path="*" element={<Navigate to="/not-found" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
