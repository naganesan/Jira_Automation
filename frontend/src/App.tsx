import { Route, Routes } from "react-router-dom"
import { AppShell } from "./components/app-shell"
import { ChatPage } from "./pages/chat-page"
import { DashboardPage } from "./pages/dashboard-page"
import { IssuesPage } from "./pages/issues-page"
import { SprintsPage } from "./pages/sprints-page"

export function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<DashboardPage />} />
        <Route path="issues" element={<IssuesPage />} />
        <Route path="sprints" element={<SprintsPage />} />
        <Route path="agent" element={<ChatPage />} />
      </Route>
    </Routes>
  )
}
