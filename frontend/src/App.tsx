import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from './auth/AuthContext'
import AuthGuard from './auth/AuthGuard'
import AppLayout from './layout/AppLayout'
import LoginPage from './auth/LoginPage'
import DashboardPage from './pages/dashboard/DashboardPage'
import ProjectListPage from './pages/projects/ProjectListPage'
import ProjectDetailPage from './pages/projects/ProjectDetailPage'
import ProjectFormPage from './pages/projects/ProjectFormPage'
import EpicDetailPage from './pages/epics/EpicDetailPage'
import StoryListPage from './pages/stories/StoryListPage'
import StoryDetailPage from './pages/stories/StoryDetailPage'
import StoryFormPage from './pages/stories/StoryFormPage'
import TaskDetailPage from './pages/tasks/TaskDetailPage'
import BugListPage from './pages/bugs/BugListPage'
import BugDetailPage from './pages/bugs/BugDetailPage'
import BugFormPage from './pages/bugs/BugFormPage'
import IntakeBoardPage from './pages/board/IntakeBoardPage'
import ExecutionBoardPage from './pages/board/ExecutionBoardPage'
import BugBoardPage from './pages/board/BugBoardPage'
import ReviewConsolePage from './pages/reviewConsole/ReviewConsolePage'
import AgentConsolePage from './pages/agentConsole/AgentConsolePage'
import BulkUploadPage from './pages/bulkUpload/BulkUploadPage'
import IntakePage from './pages/intake/IntakePage'
import UserManagementPage from './pages/users/UserManagementPage'
import AuditPage from './pages/audit/AuditPage'
import PipelinePage from './pages/pipeline/PipelinePage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              element={
                <AuthGuard>
                  <AppLayout />
                </AuthGuard>
              }
            >
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />

              <Route path="/projects" element={<ProjectListPage />} />
              <Route path="/projects/new" element={<ProjectFormPage />} />
              <Route path="/projects/:projectId" element={<ProjectDetailPage />} />
              <Route path="/projects/:projectId/edit" element={<ProjectFormPage />} />

              <Route path="/epics/:epicId" element={<EpicDetailPage />} />

              <Route path="/stories" element={<StoryListPage />} />
              <Route path="/stories/new" element={<StoryFormPage />} />
              <Route path="/stories/:storyId" element={<StoryDetailPage />} />
              <Route path="/stories/:storyId/edit" element={<StoryFormPage />} />

              <Route path="/tasks/:taskId" element={<TaskDetailPage />} />

              <Route path="/bugs" element={<BugListPage />} />
              <Route path="/bugs/new" element={<BugFormPage />} />
              <Route path="/bugs/:bugId" element={<BugDetailPage />} />
              <Route path="/bugs/:bugId/edit" element={<BugFormPage />} />

              <Route path="/board/intake" element={<IntakeBoardPage />} />
              <Route path="/board/execution" element={<ExecutionBoardPage />} />
              <Route path="/board/bugs" element={<BugBoardPage />} />

              <Route path="/review" element={<ReviewConsolePage />} />
              <Route path="/agent" element={<AgentConsolePage />} />
              <Route path="/bulk-upload" element={<BulkUploadPage />} />
              <Route path="/intake" element={<IntakePage />} />
              <Route path="/admin/users" element={<UserManagementPage />} />
              <Route path="/audit" element={<AuditPage />} />
              <Route path="/pipeline" element={<PipelinePage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
