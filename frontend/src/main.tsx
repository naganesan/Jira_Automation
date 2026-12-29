import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter, Route, Routes } from "react-router-dom"
import { AppShell } from "./components/app-shell"
import { AgentPage } from "./pages/agent-page"
import { DashboardPage } from "./pages/dashboard-page"
import { IssuesPage } from "./pages/issues-page"
import { SprintsPage } from "./pages/sprints-page"
import "./index.css"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="issues" element={<IssuesPage />} />
          <Route path="sprints" element={<SprintsPage />} />
          <Route path="agent" element={<AgentPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>
)
