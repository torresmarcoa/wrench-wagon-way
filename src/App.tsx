import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { PageSkeleton } from "@/components/PageSkeleton";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import { PWAInstallPrompt } from "./components/PWAInstallPrompt";
import { OfflineBanner } from "./components/OfflineBanner";

// Lazy-loaded routes — keep first paint fast on mobile.
const NewRequest = lazy(() => import("./pages/NewRequest"));
const RequestLibradorWizard = lazy(() => import("./pages/RequestLibradorWizard"));
const RequestAssigned = lazy(() => import("./pages/RequestAssigned"));
const RequestDetail = lazy(() => import("./pages/RequestDetail"));
const Profile = lazy(() => import("./pages/Profile"));
const PersonalInfo = lazy(() => import("./pages/PersonalInfo"));
const Vehicles = lazy(() => import("./pages/Vehicles"));
const History = lazy(() => import("./pages/History"));
const EvidenceHistory = lazy(() => import("./pages/EvidenceHistory"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));
const Coverage = lazy(() => import("./pages/Coverage"));
const Loyalty = lazy(() => import("./pages/Loyalty"));
const Settings = lazy(() => import("./pages/Settings"));
const NotFound = lazy(() => import("./pages/NotFound"));
const ServiceDetail = lazy(() => import("./pages/ServiceDetail"));
const Emergency = lazy(() => import("./pages/Emergency"));
const SupportChat = lazy(() => import("./pages/SupportChat"));
const SupportAgentDesk = lazy(() => import("./pages/SupportAgentDesk"));
const SupportLogin = lazy(() => import("./pages/SupportLogin"));
const AdminAgents = lazy(() => import("./pages/AdminAgents"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminEvidence = lazy(() => import("./pages/AdminEvidence"));
const AdminPayments = lazy(() => import("./pages/AdminPayments"));
const AdminWebhooks = lazy(() => import("./pages/AdminWebhooks"));
const ProviderEvidence = lazy(() => import("./pages/ProviderEvidence"));
const CheckoutReturn = lazy(() => import("./pages/CheckoutReturn"));
const AdminDispatch = lazy(() => import("./pages/AdminDispatch"));
const AdminPayouts = lazy(() => import("./pages/AdminPayouts"));
const AdminPlaceholder = lazy(() => import("./pages/AdminPlaceholder"));
const AdminAnalytics = lazy(() => import("./pages/AdminAnalytics"));
const AdminSupport = lazy(() => import("./pages/AdminSupport"));
import { AdminLayout } from "./components/admin/AdminLayout";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <OfflineBanner />
      <PWAInstallPrompt />
      <ErrorBoundary>
        <BrowserRouter>
          <AuthProvider>
            <Suspense fallback={<PageSkeleton />}>
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/servicio/:type" element={<ServiceDetail />} />
                <Route path="/emergencia" element={<Emergency />} />
                <Route path="/ayuda" element={<SupportChat />} />
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<AdminDashboard />} />
                  <Route path="dispatch" element={<AdminDispatch />} />
                  <Route path="payouts" element={<AdminPayouts />} />
                  <Route path="agentes" element={<AdminAgents />} />
                  <Route path="evidencia" element={<AdminEvidence />} />
                  <Route path="pagos" element={<AdminPayments />} />
                  <Route path="webhooks" element={<AdminWebhooks />} />
                  <Route path="servicios" element={<AdminPlaceholder title="Servicios" description="Vista consolidada de todos los servicios — próximamente." />} />
                  <Route path="usuarios" element={<AdminPlaceholder title="Usuarios" description="Perfiles completos, vehículos, membresías e historial — próximamente." />} />
                  <Route path="proveedores" element={<AdminPlaceholder title="Proveedores" description="Gestión avanzada de proveedores con métricas y documentos — próximamente." />} />
                  <Route path="membresias" element={<AdminPlaceholder title="Membresías" description="Activación, planes y métricas — próximamente." />} />
                  <Route path="cobertura-admin" element={<AdminPlaceholder title="Zonas de cobertura" description="Editor de polígonos y prioridades — próximamente." />} />
                  <Route path="analytica" element={<AdminPlaceholder title="Analítica" description="KPIs financieros y operativos avanzados — próximamente." />} />
                  <Route path="soporte" element={<AdminPlaceholder title="Soporte e incidentes" description="Tickets, SOS y escalamientos — próximamente." />} />
                  <Route path="configuracion" element={<AdminPlaceholder title="Configuración" description="Roles, permisos y ajustes globales — próximamente." />} />
                </Route>
                <Route path="/proveedor/evidencia" element={<ProviderEvidence />} />
                <Route path="/soporte" element={<SupportAgentDesk />} />
                <Route path="/soporte/login" element={<SupportLogin />} />
                <Route path="/request/new" element={<NewRequest />} />
                <Route path="/request/librador" element={<RequestLibradorWizard />} />
                <Route path="/request/:id/asignado" element={<RequestAssigned />} />
                <Route path="/request/:id" element={<RequestDetail />} />
                <Route path="/perfil" element={<Profile />} />
                <Route path="/perfil/info" element={<PersonalInfo />} />
                <Route path="/vehiculos" element={<Vehicles />} />
                <Route path="/historial" element={<History />} />
                <Route path="/historial/evidencia" element={<EvidenceHistory />} />
                <Route path="/cobertura" element={<Coverage />} />
                <Route path="/lealtad" element={<Loyalty />} />
                <Route path="/perfil/config" element={<Settings />} />
                <Route path="/privacidad" element={<Privacy />} />
                <Route path="/terminos" element={<Terms />} />
                <Route path="/checkout/return" element={<CheckoutReturn />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </AuthProvider>
        </BrowserRouter>
      </ErrorBoundary>
    </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
