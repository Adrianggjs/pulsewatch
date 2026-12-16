import { BrowserRouter, Route, Routes } from "react-router-dom";
import { HeaderBar } from "./components/HeaderBar";
import { DashboardPage } from "./pages/DashboardPage";
import { IncidentsPage } from "./pages/IncidentsPage";
import { PublicStatusPage } from "./pages/PublicStatusPage";
import { WebhooksPage } from "./pages/WebhooksPage";

export function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col bg-[#0D1117] text-[#EDF2F7]">
        <HeaderBar />
        <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-7">
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/incidents" element={<IncidentsPage />} />
            <Route path="/webhooks" element={<WebhooksPage />} />
            <Route path="/status" element={<PublicStatusPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
