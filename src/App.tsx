import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import NewRequest from "./pages/NewRequest";
import RequestDetail from "./pages/RequestDetail";
import Profile from "./pages/Profile";
import PersonalInfo from "./pages/PersonalInfo";
import Vehicles from "./pages/Vehicles";
import History from "./pages/History";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import Coverage from "./pages/Coverage";
import Loyalty from "./pages/Loyalty";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";
import ServiceDetail from "./pages/ServiceDetail";
import { PWAInstallPrompt } from "./components/PWAInstallPrompt";
import { OfflineBanner } from "./components/OfflineBanner";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <OfflineBanner />
      <PWAInstallPrompt />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/servicio/:type" element={<ServiceDetail />} />
            <Route path="/request/new" element={<NewRequest />} />
            <Route path="/request/:id" element={<RequestDetail />} />
            <Route path="/perfil" element={<Profile />} />
            <Route path="/perfil/info" element={<PersonalInfo />} />
            <Route path="/vehiculos" element={<Vehicles />} />
            <Route path="/historial" element={<History />} />
            <Route path="/cobertura" element={<Coverage />} />
            <Route path="/lealtad" element={<Loyalty />} />
            <Route path="/perfil/config" element={<Settings />} />
            <Route path="/privacidad" element={<Privacy />} />
            <Route path="/terminos" element={<Terms />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
