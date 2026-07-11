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
import { RoleProtected } from "./components/RoleProtected";
import { PWAInstallPrompt } from "./components/PWAInstallPrompt";
import { OfflineBanner } from "./components/OfflineBanner";
import { FloatingRoleSwitcher } from "./components/FloatingRoleSwitcher";
import { EnvBadge } from "./components/EnvBadge";
import { UpdateAvailableBanner } from "./components/UpdateAvailableBanner";

// Lazy-loaded routes — keep first paint fast on mobile.
const NewRequest = lazy(() => import("./pages/NewRequest"));
const RequestAbogadoWizard = lazy(() => import("./pages/RequestAbogadoWizard"));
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
const Security = lazy(() => import("./pages/Security"));
const ServiceCosts = lazy(() => import("./pages/ServiceCosts"));
const NotFound = lazy(() => import("./pages/NotFound"));
const ServiceDetail = lazy(() => import("./pages/ServiceDetail"));
const Emergency = lazy(() => import("./pages/Emergency"));
const EmergencyWizard = lazy(() => import("./pages/EmergencyWizard"));
const SupportChat = lazy(() => import("./pages/SupportChat"));
const HelpCenter = lazy(() => import("./pages/HelpCenter"));
const SupportAgentDesk = lazy(() => import("./pages/SupportAgentDesk"));
const SupportLogin = lazy(() => import("./pages/SupportLogin"));
const AdminAgents = lazy(() => import("./pages/AdminAgents"));
const AdminDashboardLegacy = lazy(() => import("./pages/AdminDashboard"));
const AdminEvidence = lazy(() => import("./pages/AdminEvidence"));
const AdminPayments = lazy(() => import("./pages/AdminPayments"));
const AdminWebhooks = lazy(() => import("./pages/AdminWebhooks"));
// New Super Admin shell (foundation only)
const AdminLayout = lazy(() => import("./components/admin/AdminLayout"));
const AdminHome = lazy(() => import("./pages/admin/AdminHome"));
const AdminDispatch = lazy(() => import("./pages/admin/AdminDispatch"));
const AdminServices = lazy(() => import("./pages/admin/AdminServices"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));
const AdminCustomers = lazy(() => import("./pages/admin/AdminCustomers"));
const AdminProviders = lazy(() => import("./pages/admin/AdminProviders"));
const AdminAnalytics = lazy(() => import("./pages/admin/AdminAnalytics"));
const AdminSupport = lazy(() => import("./pages/admin/AdminSupport"));
const AdminMemberships = lazy(() => import("./pages/admin/AdminMemberships"));
const AdminSettings = lazy(() => import("./pages/admin/AdminSettings"));
const ProviderEvidence = lazy(() => import("./pages/ProviderEvidence"));
const CheckoutReturn = lazy(() => import("./pages/CheckoutReturn"));
const PaymentSuccess = lazy(() => import("./pages/PaymentSuccess"));
const RateService = lazy(() => import("./pages/RateService"));
const FeedbackThanks = lazy(() => import("./pages/FeedbackThanks"));
const RequestGruaWizard = lazy(() => import("./pages/RequestGruaWizard"));
const RequestAmbulanciaWizard = lazy(() => import("./pages/RequestAmbulanciaWizard"));
const RequestFuneraria = lazy(() => import("./pages/RequestFuneraria"));

const ServiceTracking = lazy(() => import("./pages/ServiceTracking"));
const ProviderGate = lazy(() => import("./components/provider/ProviderGate"));
const ProviderRegistration = lazy(() => import("./pages/provider/ProviderRegistration"));
const ProviderServices = lazy(() => import("./pages/provider/ProviderServices"));
const ProviderEarnings = lazy(() => import("./pages/provider/ProviderEarnings"));
const ProviderProfileTab = lazy(() => import("./pages/provider/ProviderProfileTab"));
const ProviderDashboard = lazy(() => import("./pages/provider/ProviderDashboard"));
const PricingPage = lazy(() => import("./pages/PricingPage"));
const MembershipReturn = lazy(() => import("./pages/MembershipReturn"));
const CotizarPlan = lazy(() => import("./pages/CotizarPlan"));
const MiPoliza = lazy(() => import("./pages/MiPoliza"));
const PaymentMethods = lazy(() => import("./pages/PaymentMethods"));
const Notifications = lazy(() => import("./pages/Notifications"));
const LegalHome = lazy(() => import("./pages/legal/LegalHome"));
const LegalCatalog = lazy(() => import("./pages/legal/LegalCatalog"));
const LegalQuote = lazy(() => import("./pages/legal/LegalQuote"));
const LegalQuoteDetail = lazy(() => import("./pages/legal/LegalQuoteDetail"));
const LegalPayment = lazy(() => import("./pages/legal/LegalPayment"));
const LegalSuccess = lazy(() => import("./pages/legal/LegalSuccess"));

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
            <UpdateAvailableBanner />
            <EnvBadge />
            <Suspense fallback={<PageSkeleton />}>
              <FloatingRoleSwitcher />
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/servicio/:type" element={<ServiceDetail />} />
                <Route path="/emergencia" element={<Emergency />} />
                <Route path="/emergencia/wizard" element={<EmergencyWizard />} />
                <Route path="/ayuda" element={<HelpCenter />} />
                <Route path="/ayuda/chat" element={<SupportChat />} />
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<AdminHome />} />
                  <Route path="dispatch" element={<AdminDispatch />} />
                  <Route path="servicios" element={<AdminServices />} />
                  <Route path="usuarios" element={<AdminUsers />} />
                  <Route path="clientes" element={<AdminCustomers />} />
                  <Route path="clientes/:id" element={<AdminCustomers />} />
                  <Route path="proveedores" element={<AdminProviders />} />
                  <Route path="pagos" element={<AdminPayments />} />
                  <Route path="webhooks" element={<AdminWebhooks />} />
                  <Route path="analiticas" element={<AdminAnalytics />} />
                  <Route path="soporte" element={<AdminSupport />} />
                  <Route path="membresias" element={<AdminMemberships />} />
                  <Route path="ajustes" element={<AdminSettings />} />
                  {/* Legacy admin pages (preserved) */}
                  <Route path="legacy" element={<AdminDashboardLegacy />} />
                  <Route path="agentes" element={<AdminAgents />} />
                  <Route path="evidencia" element={<AdminEvidence />} />
                </Route>
                
                <Route path="/soporte" element={<SupportAgentDesk />} />
                <Route path="/soporte/login" element={<SupportLogin />} />
                <Route path="/request/new" element={<NewRequest />} />
                <Route path="/request/abogado" element={<RequestAbogadoWizard />} />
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
                <Route path="/perfil/seguridad" element={<Security />} />
                <Route path="/costos" element={<ServiceCosts />} />
                <Route path="/privacidad" element={<Privacy />} />
                <Route path="/terminos" element={<Terms />} />
                <Route path="/checkout/return" element={<CheckoutReturn />} />
                <Route path="/membresias" element={<PricingPage audience="cliente" />} />
                <Route path="/proveedor/membresias" element={<PricingPage audience="proveedor" />} />
                <Route path="/membership/return" element={<MembershipReturn />} />
                <Route path="/cotizar" element={<CotizarPlan />} />
                <Route path="/mi-poliza" element={<MiPoliza />} />
                <Route path="/mi-poliza/:id" element={<MiPoliza />} />
                <Route path="/pagos/metodos" element={<PaymentMethods />} />
                <Route path="/notificaciones" element={<Notifications />} />
                <Route path="/legal" element={<LegalHome />} />
                <Route path="/legal/servicios" element={<LegalCatalog />} />
                <Route path="/legal/cotizar" element={<LegalQuote />} />
                <Route path="/legal/cotizar/:serviceId" element={<LegalQuote />} />
                <Route path="/legal/cotizar/:serviceId/detalle" element={<LegalQuoteDetail />} />
                <Route path="/legal/pago" element={<LegalPayment />} />
                <Route path="/legal/pago/exito" element={<LegalSuccess />} />
                <Route path="/legal/pagos" element={<LegalCatalog />} />
                <Route path="/pago/exitoso/:requestId" element={<PaymentSuccess />} />
                <Route path="/calificar/:requestId" element={<RateService />} />
                <Route path="/feedback/gracias" element={<FeedbackThanks />} />
                <Route path="/request/grua" element={<RequestGruaWizard />} />
                <Route path="/request/ambulancia" element={<RequestAmbulanciaWizard />} />
                <Route path="/request/funeraria" element={<RequestFuneraria />} />

                <Route path="/seguimiento/:requestId" element={<ServiceTracking />} />
                <Route path="/proveedor" element={<RoleProtected allow={["proveedor"]}><ProviderGate /></RoleProtected>} />
                <Route path="/proveedor/registro" element={<RoleProtected allow={["proveedor"]}><ProviderRegistration /></RoleProtected>} />
                <Route path="/proveedor/servicios" element={<RoleProtected allow={["proveedor"]}><ProviderServices /></RoleProtected>} />
                <Route path="/proveedor/ganancias" element={<RoleProtected allow={["proveedor"]}><ProviderEarnings /></RoleProtected>} />
                <Route path="/proveedor/perfil" element={<RoleProtected allow={["proveedor"]}><ProviderProfileTab /></RoleProtected>} />
                <Route path="/proveedor/inicio" element={<RoleProtected allow={["proveedor"]}><ProviderDashboard /></RoleProtected>} />
                <Route path="/proveedor/evidencia" element={<RoleProtected allow={["proveedor"]}><ProviderEvidence /></RoleProtected>} />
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
