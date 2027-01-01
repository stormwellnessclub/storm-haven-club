import { Suspense } from "react";
import { lazyPage, PageLoadingFallback } from "@/lib/lazyPage";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { CookieBanner } from "@/components/consent/CookieBanner";
import { StationNotificationProvider } from "@/components/admin/StationNotificationProvider";
import { HelmetProvider } from "react-helmet-async";
import { SpaBookingSourceObserver } from "@/components/booking/SpaBookingSourceObserver";
import { BackToDashboard } from "@/components/founder/BackToDashboard";
import { ScrollToTop } from "@/components/ScrollToTop";
import { SavedAppSettings } from "@/components/SavedAppSettings";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AuthProvider } from "@/contexts/AuthContext";
import { SessionMonitor } from "@/components/SessionMonitor";
import { AuthScopeGuard } from "@/components/auth/AuthScopeGuard";
import { ProtectedAdminRoute } from "@/components/admin/ProtectedAdminRoute";
import { ProtectedMemberRoute } from "@/components/member/ProtectedMemberRoute";
import { HashRedirect } from "@/components/HashRedirect";
import { ProtectedEventsPortalRoute } from "./components/eventsportal/ProtectedEventsPortalRoute";
import { AdminEventRedirect } from "./components/eventsportal/AdminEventRedirect";
import { ProtectedScheduleRoute } from "./components/schedule/ProtectedScheduleRoute";
import { ProtectedFrontDeskRoute } from "./components/frontdesk/ProtectedFrontDeskRoute";
import { ProtectedInstructorRoute } from "./components/instructor/ProtectedInstructorRoute";
import {
  InstructorSchedule,
  InstructorRosters,
  InstructorAvailability,
  InstructorTimeOff,
  InstructorSubs,
  InstructorNotes,
  InstructorMessages,
  InstructorDocuments,
} from "./pages/instructor/Stubs";
import { SitemapRedirect, RobotsRedirect } from "@/components/StaticFileRedirect";
import { ProtectedPortalRoute } from "@/components/portal/ProtectedPortalRoute";

const SpaPreview = lazyPage(() => import("@/pages/SpaPreview"));
const SpaPreviewFacial = lazyPage(() => import("@/pages/SpaPreviewFacial"));
const AellaSculptPreview = lazyPage(() => import("@/pages/AellaSculptPreview"));
const AellaSculptPreparation = lazyPage(() => import("@/pages/AellaSculptPreparation"));
const MemberDashboard = lazyPage(() => import("@/pages/member/Dashboard"));
const MemberBook = lazyPage(() => import("@/pages/member/Book"));
const MemberBookClass = lazyPage(() => import("@/pages/member/BookClass"));
const MemberProfile = lazyPage(() => import("@/pages/member/Profile"));
const MemberCredits = lazyPage(() => import("@/pages/member/Credits"));
const MemberMembership = lazyPage(() => import("@/pages/member/Membership"));
const MemberBookings = lazyPage(() => import("@/pages/member/Bookings"));
const MemberWaivers = lazyPage(() => import("@/pages/member/Waivers"));
const KidsCareServiceForm = lazyPage(() => import("@/pages/member/KidsCareServiceForm"));
const MemberKidsCare = lazyPage(() => import("@/pages/member/KidsCare"));
const KidsCareBookings = lazyPage(() => import("@/pages/member/KidsCareBookings"));
const MemberSupport = lazyPage(() => import("@/pages/member/Support"));
const MemberFreezeRequest = lazyPage(() => import("@/pages/member/FreezeRequest"));
const MemberPaymentMethods = lazyPage(() => import("@/pages/member/PaymentMethods"));
const PaymentHistory = lazyPage(() => import("@/pages/member/PaymentHistory"));
const MemberEntry = lazyPage(() => import("@/pages/member/Entry"));
const HealthScore = lazyPage(() => import("@/pages/member/HealthScore"));
const Achievements = lazyPage(() => import("@/pages/member/Achievements"));
const Workouts = lazyPage(() => import("@/pages/member/Workouts"));
const Habits = lazyPage(() => import("@/pages/member/Habits"));
const Goals = lazyPage(() => import("@/pages/member/Goals"));
const FitnessProfile = lazyPage(() => import("@/pages/member/FitnessProfile"));
const MemberWellness = lazyPage(() => import("@/pages/member/Wellness"));
const CheckInHistory = lazyPage(() => import("@/pages/member/CheckInHistory"));

const MemberReferrals = lazyPage(() => import("@/pages/member/Referrals"));
const Index = lazyPage(() => import("./pages/Index"));
const Classes = lazyPage(() => import("./pages/Classes"));
const Schedule = lazyPage(() => import("./pages/Schedule"));
const PublicClassTypeDetail = lazyPage(() => import("./pages/ClassTypeDetail"));
const Spa = lazyPage(() => import("./pages/Spa"));
const SpaClassic = lazyPage(() => import("./pages/SpaClassic"));
const SpaRedLightTherapy = lazyPage(() => import("./pages/spa/RedLightTherapy"));
const SpaCryotherapy = lazyPage(() => import("./pages/spa/Cryotherapy"));
const SpaInfraredSauna = lazyPage(() => import("./pages/spa/InfraredSauna"));
const SpaColdPlunge = lazyPage(() => import("./pages/spa/ColdPlunge"));
const SpaSaunaSteam = lazyPage(() => import("./pages/spa/SaunaSteam"));
const SpaSaltRoom = lazyPage(() => import("./pages/spa/SaltRoom"));
const SpaZerobody = lazyPage(() => import("./pages/spa/Zerobody"));
const SpaCategoryHub = lazyPage(() => import("./pages/spa/SpaCategoryHub"));
const SpaServicePage = lazyPage(() => import("./pages/spa/SpaServicePage"));
const GutReset = lazyPage(() => import("./pages/GutReset"));
const BodyRollerPresale = lazyPage(() => import("./pages/BodyRollerPresale"));
const LymphaticBodyRoller = lazyPage(() => import("./pages/journal/LymphaticBodyRoller"));
const GutResetSuccess = lazyPage(() => import("./pages/GutResetSuccess"));
const GutResetAdmin = lazyPage(() => import("./pages/admin/GutResetAdmin"));
const MothersDay = lazyPage(() => import("./pages/MothersDay"));
const BlackFriday = lazyPage(() => import("./pages/BlackFriday"));
const SeasonalEditRedirect = lazyPage(() => import("./pages/SeasonalEditRedirect"));
const SeasonalEditChoose = lazyPage(() => import("./pages/SeasonalEditChoose"));
const SeasonalGiftReveal = lazyPage(() => import("./pages/SeasonalGiftReveal"));
const MothersDayRedeem = lazyPage(() => import("./pages/MothersDayRedeem"));
const MothersDayPackRedeem = lazyPage(() => import("./pages/MothersDayPackRedeem"));
const Cafe = lazyPage(() => import("./pages/Cafe"));
const MemberCafe = lazyPage(() => import("./pages/member/Cafe"));
const PortalCafe = lazyPage(() => import("./pages/portal/Cafe"));
const Amenities = lazyPage(() => import("./pages/Amenities"));
const KidsCare = lazyPage(() => import("./pages/KidsCare"));
const Reviews = lazyPage(() => import("./pages/Reviews"));
const Memberships = lazyPage(() => import("./pages/Memberships"));
const Apply = lazyPage(() => import("./pages/Apply"));
const JoinRedirect = lazyPage(() => import("./pages/JoinRedirect"));
const Auth = lazyPage(() => import("./pages/Auth"));
const ResetPassword = lazyPage(() => import("./pages/ResetPassword"));
const UpdatePassword = lazyPage(() => import("./pages/UpdatePassword"));

const MyBookings = lazyPage(() => import("./pages/MyBookings"));
const Terms = lazyPage(() => import("./pages/Terms"));
const Privacy = lazyPage(() => import("./pages/Privacy"));
const SmsOptInProof = lazyPage(() => import("./pages/SmsOptInProof"));
const CardAdded = lazyPage(() => import("./pages/CardAdded"));
const AddCard = lazyPage(() => import("./pages/AddCard"));

const FAQ = lazyPage(() => import("./pages/FAQ"));
const About = lazyPage(() => import("./pages/About"));
const GuestPass = lazyPage(() => import("./pages/GuestPass"));
const NotFound = lazyPage(() => import("./pages/NotFound"));
const OAuthConsent = lazyPage(() => import("./pages/OAuthConsent"));
const RecoveryGuide = lazyPage(() => import("./pages/RecoveryGuide"));
const MilestoneMockup = lazyPage(() => import("./pages/mockup/MilestoneMockup"));
const Dashboard = lazyPage(() => import("./pages/admin/Dashboard"));
const Members = lazyPage(() => import("./pages/admin/Members"));
const CancelledMembers = lazyPage(() => import("./pages/admin/CancelledMembers"));
const MemberGrowthReport = lazyPage(() => import("./pages/admin/MemberGrowthReport"));
const MemberDetail = lazyPage(() => import("./pages/admin/MemberDetail"));
const MemberCreditsAdmin = lazyPage(() => import("./pages/admin/MemberCredits"));
const CheckIn = lazyPage(() => import("./pages/admin/CheckIn"));
const AdminCheckInHistory = lazyPage(() => import("./pages/admin/CheckInHistory"));
const Scanner = lazyPage(() => import("./pages/admin/Scanner"));
const Applications = lazyPage(() => import("./pages/admin/Applications"));
const MemberWelcomePreview = lazyPage(() => import("./pages/admin/MemberWelcomePreview"));
const Appointments = lazyPage(() => import("./pages/admin/Appointments"));
const Payments = lazyPage(() => import("./pages/admin/Payments"));
const PaymentReports = lazyPage(() => import("./pages/admin/PaymentReports"));
const PaymentTracking = lazyPage(() => import("./pages/admin/PaymentTracking"));
const FailedPaymentsHistory = lazyPage(() => import("./pages/admin/FailedPaymentsHistory"));
const BillingEmailLog = lazyPage(() => import("./pages/admin/BillingEmailLog"));
const BillingArrears = lazyPage(() => import("./pages/admin/BillingArrears"));
const MembershipHealth = lazyPage(() => import("./pages/admin/MembershipHealth"));
const Retention = lazyPage(() => import("./pages/admin/Retention"));
const RevenueAnalytics = lazyPage(() => import("./pages/admin/RevenueAnalytics"));
const Settings = lazyPage(() => import("./pages/admin/Settings"));
const GuestPasses = lazyPage(() => import("./pages/admin/GuestPasses"));
const GuestManagement = lazyPage(() => import("./pages/admin/GuestManagement"));
const CafePOS = lazyPage(() => import("./pages/admin/CafePOS"));
const CafeMenuManager = lazyPage(() => import("./pages/admin/CafeMenuManager"));
const CafeImageReview = lazyPage(() => import("./pages/admin/CafeImageReview"));

const Childcare = lazyPage(() => import("./pages/admin/Childcare"));
const AdminClasses = lazyPage(() => import("./pages/admin/Classes"));
const ClassStudio = lazyPage(() => import("./pages/admin/ClassStudio"));
const StaffRoles = lazyPage(() => import("./pages/admin/StaffRoles"));
const StaffDetail = lazyPage(() => import("./pages/admin/StaffDetail"));
const StaffPins = lazyPage(() => import("./pages/admin/StaffPins"));
const ClassTypes = lazyPage(() => import("./pages/admin/ClassTypes"));
const ClassTypeDetail = lazyPage(() => import("./pages/admin/ClassTypeDetail"));
const Instructors = lazyPage(() => import("./pages/admin/Instructors"));
const ClassSchedules = lazyPage(() => import("./pages/admin/ClassSchedules"));
const ClassPassPricing = lazyPage(() => import("./pages/admin/ClassPassPricing"));
const EmailManagement = lazyPage(() => import("./pages/admin/EmailManagement"));
const MembershipInvitationRequests = lazyPage(() => import("./pages/admin/MembershipInvitationRequests"));
const FreezeRequests = lazyPage(() => import("./pages/admin/FreezeRequests"));
const Equipment = lazyPage(() => import("./pages/admin/Equipment"));
const Agreements = lazyPage(() => import("./pages/admin/Agreements"));
const SignatureCertificates = lazyPage(() => import("./pages/admin/SignatureCertificates"));
const Reports = lazyPage(() => import("./pages/admin/Reports"));
const FrontDeskPOS = lazyPage(() => import("./pages/admin/FrontDeskPOS"));
const ClassRoster = lazyPage(() => import("./pages/admin/ClassRoster"));
const Marketing = lazyPage(() => import("./pages/admin/Marketing"));
const CampaignStudio = lazyPage(() => import("./pages/admin/CampaignStudio"));
const EventVoteTracking = lazyPage(() => import("./pages/admin/EventVoteTracking"));
const EventsPortalDashboard = lazyPage(() => import("./pages/eventsportal/EventsPortalDashboard"));
const EventsPortalCalendar = lazyPage(() => import("./pages/eventsportal/EventsPortalCalendar"));
const EventsPortalList = lazyPage(() => import("./pages/eventsportal/EventsPortalList"));
const EventsPortalEventDetail = lazyPage(() => import("./pages/eventsportal/EventsPortalEventDetail"));
const EventsPortalCollections = lazyPage(() => import("./pages/eventsportal/EventsPortalCollections"));
const EventsPortalRequests = lazyPage(() => import("./pages/eventsportal/EventsPortalRequests"));
const EventsPortalAttendance = lazyPage(() => import("./pages/eventsportal/EventsPortalAttendance"));
const EventsPortalFinance = lazyPage(() => import("./pages/eventsportal/EventsPortalFinance"));
const EventsPortalFinancialWorkspace = lazyPage(() => import("./pages/eventsportal/EventsPortalFinancialWorkspace"));
const PrivateEventsPage = lazyPage(() => import("./pages/PrivateEvents"));
const PrivateEventInvoicePay = lazyPage(() => import("./pages/PrivateEventInvoicePay"));
const EventClientPortal = lazyPage(() => import("./pages/EventClientPortal"));
const AdminPrivateEvents = lazyPage(() => import("./pages/admin/PrivateEvents"));

const EventPage = lazyPage(() => import("./pages/EventPage"));
const EmailUnsubscribe = lazyPage(() => import("./pages/EmailUnsubscribe"));
const EventPrintRequests = lazyPage(() => import("./pages/EventPrintRequests"));
const TextLink = lazyPage(() => import("./pages/TextLink"));
const EventsIndex = lazyPage(() => import("./pages/EventsIndex"));
const MemberRituals = lazyPage(() => import("./pages/MemberRituals"));
const HigherSelfSociety = lazyPage(() => import("./pages/HigherSelfSociety"));
const EventsPortalSociety = lazyPage(() => import("./pages/eventsportal/EventsPortalSociety"));
const RitualsCalendar = lazyPage(() => import("./pages/RitualsCalendar"));
const MyRituals = lazyPage(() => import("@/pages/portal/MyRituals"));
const EventSuccess = lazyPage(() => import("./pages/EventSuccess"));
const NonMemberAccounts = lazyPage(() => import("./pages/admin/NonMemberAccounts"));
const NonMemberDetail = lazyPage(() => import("./pages/admin/NonMemberDetail"));
const People = lazyPage(() => import("./pages/admin/People"));
const BlockedPersons = lazyPage(() => import("./pages/admin/BlockedPersons"));
const PaymentFailedEmailPreview = lazyPage(() => import("./pages/admin/PaymentFailedEmailPreview"));
const CardDeclinedEmailPreview = lazyPage(() => import("./pages/admin/CardDeclinedEmailPreview"));
const EmailTemplatesIndex = lazyPage(() => import("./pages/admin/EmailTemplatesIndex"));
const StaffHub = lazyPage(() => import("./pages/admin/StaffHub"));
const StaffSchedule = lazyPage(() => import("./pages/admin/StaffSchedule"));
const ScheduleToday = lazyPage(() => import("./pages/schedule/ScheduleToday"));
const ScheduleBuilder = lazyPage(() => import("./pages/schedule/ScheduleBuilder"));
const ScheduleTeam = lazyPage(() => import("./pages/schedule/ScheduleTeam"));
const ScheduleCoverage = lazyPage(() => import("./pages/schedule/ScheduleCoverage"));
const ScheduleTimeOff = lazyPage(() => import("./pages/schedule/ScheduleTimeOff"));
const ScheduleHours = lazyPage(() => import("./pages/schedule/ScheduleHours"));
const ScheduleStaffingPlan = lazyPage(() => import("./pages/schedule/StaffingPlan"));
const ScheduleStaffingGap = lazyPage(() => import("./pages/schedule/StaffingGap"));
const ScheduleLaunchCost = lazyPage(() => import("./pages/schedule/LaunchCost"));
const MerchManager = lazyPage(() => import("./pages/admin/MerchManager"));
const SpaManagement = lazyPage(() => import("./pages/admin/SpaManagement"));
const MothersDayAdmin = lazyPage(() => import("./pages/admin/MothersDayAdmin"));
const MothersDayClassPacks = lazyPage(() => import("./pages/admin/MothersDayClassPacks"));
const AbandonedClassPassCheckouts = lazyPage(() => import("./pages/admin/AbandonedClassPassCheckouts"));
const Merch = lazyPage(() => import("./pages/Merch"));
const StormShop = lazyPage(() => import("./pages/StormShop"));
const DesignSystem = lazyPage(() => import("./pages/DesignSystem"));
const SiteAudit = lazyPage(() => import("./pages/SiteAudit"));
const GuestFeedback = lazyPage(() => import("./pages/GuestFeedback"));
const SpaReview = lazyPage(() => import("./pages/SpaReview"));
const FrontDeskKiosk = lazyPage(() => import("./pages/FrontDesk"));
const FounderDashboard = lazyPage(() => import("./pages/admin/FounderDashboard"));
const AssistantInvite = lazyPage(() => import("./pages/AssistantInvite"));
const ExecutiveAssistant = lazyPage(() => import("./pages/ExecutiveAssistant"));
const FrontDeskOperations = lazyPage(() => import("./pages/frontdesk/Operations"));
const AdminOperations = lazyPage(() => import("./pages/admin/Operations"));
const FrontDeskPhoneMessages = lazyPage(() => import("./pages/frontdesk/PhoneMessages"));
const AdminPhoneMessages = lazyPage(() => import("./pages/admin/PhoneMessages"));
const FrontDeskReception = lazyPage(() => import("./pages/frontdesk/Reception"));
const FrontDeskPOSPage = lazyPage(() => import("./pages/frontdesk/POS"));
const FrontDeskMenuPage = lazyPage(() => import("./pages/frontdesk/Menu"));
const FrontDeskSchedule = lazyPage(() => import("./pages/frontdesk/Schedule"));
const FrontDeskShiftPage = lazyPage(() => import("./pages/frontdesk/Shift"));
const FrontDeskMembersPage = lazyPage(() => import("./pages/frontdesk/Members"));
const FrontDeskNonMembersPage = lazyPage(() => import("./pages/frontdesk/NonMembers"));
const FrontDeskNonMemberDetailPage = lazyPage(() => import("./pages/frontdesk/NonMemberDetail"));
const FrontDeskGuestPassesPage = lazyPage(() => import("./pages/frontdesk/GuestPassesPage"));
const FrontDeskBodyRollerPage = lazyPage(() => import("./pages/frontdesk/BodyRoller"));
const FrontDeskSpaPage = lazyPage(() => import("./pages/frontdesk/Spa"));
const FrontDeskCafePage = lazyPage(() => import("./pages/frontdesk/Cafe"));
const FrontDeskClassRosterPage = lazyPage(() => import("./pages/frontdesk/ClassRoster"));
const FrontDeskMessagesPage = lazyPage(() => import("./pages/frontdesk/Messages"));
const FrontDeskEventsPage = lazyPage(() => import("./pages/frontdesk/Events"));
const InstructorToday = lazyPage(() => import("./pages/instructor/Today"));
const TeamHome = lazyPage(() => import("./pages/team/TeamHome"));
const TeamClass = lazyPage(() => import("./pages/team/TeamClass"));
const InstructorPay = lazyPage(() => import("./pages/instructor/Pay"));
const AdminInstructorPay = lazyPage(() => import("./pages/admin/InstructorPay"));
const AdminPayroll = lazyPage(() => import("./pages/admin/Payroll"));
const ChimeDiagnostics = lazyPage(() => import("./pages/admin/ChimeDiagnostics"));
const InstructorLogin = lazyPage(() => import("./pages/InstructorLogin"));
const KioskReception = lazyPage(() => import("./pages/kiosk/Reception"));
const KioskCafe = lazyPage(() => import("./pages/kiosk/Cafe"));
const KioskSpa = lazyPage(() => import("./pages/kiosk/Spa"));
const KioskClasses = lazyPage(() => import("./pages/kiosk/Classes"));
const PortalDashboard = lazyPage(() => import("@/pages/portal/Dashboard"));
const PortalBook = lazyPage(() => import("@/pages/portal/Book"));
const PortalBookClass = lazyPage(() => import("@/pages/portal/BookClass"));
const PortalBookings = lazyPage(() => import("@/pages/portal/Bookings"));
const PortalPasses = lazyPage(() => import("@/pages/portal/Passes"));
const PortalPersonalTraining = lazyPage(() => import("@/pages/portal/PersonalTraining"));
const MemberPersonalTraining = lazyPage(() => import("@/pages/member/PersonalTraining"));
const PortalPaymentMethods = lazyPage(() => import("@/pages/portal/PaymentMethods"));
const PortalPaymentHistory = lazyPage(() => import("@/pages/portal/PaymentHistory"));
const PortalProfile = lazyPage(() => import("@/pages/portal/Profile"));
const PortalSupport = lazyPage(() => import("@/pages/portal/Support"));
const PortalRecovery = lazyPage(() => import("@/pages/portal/Recovery"));
const PortalMyEventTickets = lazyPage(() => import("@/pages/portal/MyEventTickets"));
const PortalGiftCards = lazyPage(() => import("@/pages/portal/GiftCards"));
const MemberGiftCards = lazyPage(() => import("@/pages/member/GiftCards"));
const AdminGiftCardHub = lazyPage(() => import("@/pages/admin/GiftCardHub"));

const PTPortalDashboard = lazyPage(() => import("@/pages/admin/pt/PTDashboard"));
const PTPortalSchedule = lazyPage(() => import("@/pages/admin/pt/PTSchedule"));
const PTPortalClients = lazyPage(() => import("@/pages/admin/pt/PTClients"));
const PTPortalClientDetail = lazyPage(() => import("@/pages/admin/pt/PTClientDetail"));
const PTPortalPrograms = lazyPage(() => import("@/pages/admin/pt/PTPrograms"));
const PTPortalLibrary = lazyPage(() => import("@/pages/admin/pt/PTLibrary"));
const PTPortalReassessments = lazyPage(() => import("@/pages/admin/pt/PTReassessments"));
const PTPortalSessionNotes = lazyPage(() => import("@/pages/admin/pt/PTSessionNotes"));
const PTPortalProgress = lazyPage(() => import("@/pages/admin/pt/PTProgress"));
const PTPortalPackages = lazyPage(() => import("@/pages/admin/pt/PTPackages"));
const PTPortalPackageEdit = lazyPage(() => import("@/pages/admin/pt/PTPackageEdit"));
const PTPortalBilling = lazyPage(() => import("@/pages/admin/pt/PTBilling"));
const PTPortalTrainers = lazyPage(() => import("@/pages/admin/pt/PTTrainers"));
const PTPortalTasks = lazyPage(() => import("@/pages/admin/pt/PTTasks"));
const PTPortalMessages = lazyPage(() => import("@/pages/admin/pt/PTMessages"));
const PTPortalReports = lazyPage(() => import("@/pages/admin/pt/PTReports"));
const PTPortalRequests = lazyPage(() => import("@/pages/admin/pt/PTRequests"));
const PTPortalLeads = lazyPage(() => import("@/pages/admin/pt/PTLeads"));
const PTPortalSettings = lazyPage(() => import("@/pages/admin/pt/PTSettings"));
const PTMToday = lazyPage(() => import("@/pages/admin/pt/mobile/PTMToday"));
const PTMRequests = lazyPage(() => import("@/pages/admin/pt/mobile/PTMRequests"));
const PTMClients = lazyPage(() => import("@/pages/admin/pt/mobile/PTMClients"));
const PTMClientProfile = lazyPage(() => import("@/pages/admin/pt/mobile/PTMClientProfile"));
const PTMProgress = lazyPage(() => import("@/pages/admin/pt/mobile/PTMProgress"));
const PTMMore = lazyPage(() => import("@/pages/admin/pt/mobile/PTMMore"));
const PTMNextSession = lazyPage(() => import("@/pages/admin/pt/mobile/PTMNextSession"));
const PTMActionList = lazyPage(() => import("@/pages/admin/pt/mobile/PTMActionList"));
const PTMPreSession = lazyPage(() => import("@/pages/admin/pt/mobile/PTMPreSession"));
const PTMPostSession = lazyPage(() => import("@/pages/admin/pt/mobile/PTMPostSession"));
const PTMLiveSession = lazyPage(() => import("@/pages/admin/pt/mobile/PTMLiveSession"));
const PersonalTrainingOverview = lazyPage(() => import("@/pages/personal-training/Overview"));
const PTOneOnOne = lazyPage(() => import("@/pages/personal-training/OneOnOne"));
const PTPrivatePilates = lazyPage(() => import("@/pages/personal-training/PrivatePilates"));

const PTSemiPrivate = lazyPage(() => import("@/pages/personal-training/SemiPrivate"));
const AdminTrainingRequests = lazyPage(() => import("@/pages/admin/TrainingRequests"));
const AdminPersonalTrainingPacks = lazyPage(() => import("@/pages/admin/PersonalTrainingPacks"));
const AdminPersonalTrainingPasses = lazyPage(() => import("@/pages/admin/PersonalTrainingPasses"));
const AdminPersonalTrainingSchedule = lazyPage(() => import("@/pages/admin/PersonalTrainingSchedule"));
const AdminPersonalTrainingTrainers = lazyPage(() => import("@/pages/admin/PersonalTrainingTrainers"));
const AdminPersonalTrainingUnpaid = lazyPage(() => import("@/pages/admin/PersonalTrainingUnpaid"));


const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Returning to a tab/window must not re-run every active query, which
      // was wiping in-progress screens (e.g. long report generation).
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  },
});

/** Every page of the site. Also used by the build step that writes each
 * public page as its own HTML file (vite-plugins/prerender.ts). */
export const AppRoutes = () => (
    <Routes>
      {/* Static file redirects for crawlers */}
      <Route path="/sitemap.xml" element={<SitemapRedirect />} />
      <Route path="/robots.txt" element={<RobotsRedirect />} />
      
      {/* Public Routes */}
      <Route path="/" element={<Index />} />
      <Route path="/mockup/milestones" element={<MilestoneMockup />} />
      <Route path="/classes" element={<Classes />} />
      <Route path="/classes/:classTypeId" element={<PublicClassTypeDetail />} />
      <Route path="/schedule" element={<Schedule />} />
      <Route path="/private-events" element={<PrivateEventsPage />} />
      <Route path="/private-events/pay/:token" element={<PrivateEventInvoicePay />} />
      <Route path="/event-portal/:token" element={<EventClientPortal />} />
  
      <Route path="/book" element={<Schedule />} />
      <Route path="/spa" element={<Spa />} />
      <Route path="/spa/classic" element={<SpaClassic />} />
      <Route path="/spa/aella-sculpt" element={<AellaSculptPreview />} />
      <Route path="/spa/aella-sculpt/preparation" element={<AellaSculptPreparation />} />
      <Route path="/spa/treatments/facials/:slug" element={<SpaPreviewFacial />} />
      {/* Old private-preview addresses forward to the live pages */}
      <Route path="/spa/preview" element={<SpaPreview to="spa" />} />
      <Route path="/spa/preview/aella-sculpt" element={<SpaPreview to="sculpt" />} />
      <Route path="/spa/preview/aella-sculpt/preparation" element={<SpaPreview to="preparation" />} />
      <Route path="/spa/preview/facials/:slug" element={<SpaPreview to="facial" />} />
      {/* Recovery standalone modality pages */}
      <Route path="/spa/red-light-therapy" element={<SpaRedLightTherapy />} />
      <Route path="/spa/cryotherapy" element={<SpaCryotherapy />} />
      <Route path="/spa/infrared-sauna" element={<SpaInfraredSauna />} />
      <Route path="/spa/cold-plunge" element={<SpaColdPlunge />} />
      <Route path="/spa/sauna-steam" element={<SpaSaunaSteam />} />
      <Route path="/spa/salt-room" element={<SpaSaltRoom />} />
      <Route path="/spa/zerobody" element={<SpaZerobody />} />
      {/* Category hubs */}
      <Route path="/spa/massage" element={<SpaCategoryHub category="massage" />} />
      <Route path="/spa/facials" element={<SpaCategoryHub category="facials" />} />
      <Route path="/spa/body-wraps" element={<SpaCategoryHub category="body-wraps" />} />
      <Route path="/spa/body-rituals" element={<SpaCategoryHub category="body-rituals" />} />
      <Route path="/spa/recovery" element={<SpaCategoryHub category="recovery" />} />
      {/* Individual service pages */}
      <Route path="/spa/massage/:slug" element={<SpaServicePage category="massage" />} />
      <Route path="/spa/facials/:slug" element={<SpaServicePage category="facials" />} />
      <Route path="/spa/body-wraps/:slug" element={<SpaServicePage category="body-wraps" />} />
      <Route path="/spa/body-rituals/:slug" element={<SpaServicePage category="body-rituals" />} />
      <Route path="/spa/recovery/:slug" element={<SpaServicePage category="recovery" />} />
      <Route path="/seasonal-edit" element={<BlackFriday />} />
      <Route path="/seasonal-edit/choose" element={<SeasonalEditChoose />} />
      <Route path="/seasonal-edit/gifts" element={<SeasonalGiftReveal />} />
      <Route path="/gifts/open" element={<SeasonalGiftReveal />} />
      {/* Old address keeps working: sends visitors to /seasonal-edit with their choices intact */}
      <Route path="/black-friday" element={<SeasonalEditRedirect />} />
      <Route path="/mothers-day" element={<MothersDay />} />
      <Route path="/mothers-day/success" element={<MothersDay />} />
      <Route path="/mothers-day/redeem" element={<MothersDayRedeem />} />
      <Route path="/mothers-day-pack-redeem" element={<MothersDayPackRedeem />} />
      <Route path="/gut-reset" element={<GutReset />} />
      <Route path="/body-roller-presale" element={<BodyRollerPresale />} />
      <Route path="/journal/lymphatic-body-roller" element={<LymphaticBodyRoller />} />
      <Route path="/gut-reset/success" element={<GutResetSuccess />} />
      <Route path="/cafe" element={<Cafe />} />
      <Route path="/gift-cards" element={<HashRedirect to="/shop" hash="gift-cards" />} />
      <Route path="/amenities" element={<Amenities />} />
      <Route path="/recovery-guide" element={<RecoveryGuide />} />
      <Route path="/kids-care" element={<KidsCare />} />
      <Route path="/personal-training" element={<PersonalTrainingOverview />} />
      <Route path="/personal-training/one-on-one" element={<PTOneOnOne />} />
      <Route path="/personal-training/private-pilates" element={<PTPrivatePilates />} />
      
      <Route path="/personal-training/semi-private" element={<PTSemiPrivate />} />
      <Route path="/reviews" element={<Reviews />} />
      <Route path="/class-passes" element={<HashRedirect to="/schedule" hash="passes" />} />
      <Route path="/memberships" element={<Memberships />} />
      <Route path="/apply" element={<Apply />} />
      {/* Members shared /join?ref=CODE links; keep them working */}
      <Route path="/join" element={<JoinRedirect />} />
      <Route path="/auth" element={<Auth />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/update-password" element={<UpdatePassword />} />
      
      <Route path="/my-bookings" element={<MyBookings />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/sms-terms" element={<Navigate to="/terms#sms" replace />} />
      <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
      <Route path="/sms-opt-in-proof" element={<SmsOptInProof />} />
      <Route path="/card-added" element={<CardAdded />} />
      <Route path="/add-card" element={<AddCard />} />
      <Route path="/faq" element={<FAQ />} />
      <Route path="/about" element={<About />} />
      <Route path="/about-us" element={<About />} />
      <Route path="/guest-pass" element={<GuestPass />} />
      <Route path="/guest-feedback" element={<GuestFeedback />} />
      <Route path="/review/spa/:token" element={<SpaReview />} />
      <Route path="/design-system" element={<DesignSystem />} />
      <Route path="/site-audit" element={<SiteAudit />} />
      <Route path="/merch" element={<StormShop />} />
      <Route path="/shop" element={<StormShop />} />
  
      <Route path="/front-desk" element={<Navigate to="/frontdesk" replace />} />
      <Route path="/front-desk-login" element={<Navigate to="/auth" replace />} />
      <Route path="/kiosk" element={<KioskReception />} />
      <Route path="/kiosk/reception" element={<KioskReception />} />
      <Route path="/kiosk/cafe" element={<KioskCafe />} />
      <Route path="/kiosk/spa" element={<KioskSpa />} />
      <Route path="/kiosk/classes" element={<KioskClasses />} />
  
      {/* Front Desk staff dashboard — walled off from /admin */}
      <Route path="/frontdesk" element={<ProtectedFrontDeskRoute><FrontDeskReception /></ProtectedFrontDeskRoute>} />
      <Route path="/frontdesk/pos" element={<ProtectedFrontDeskRoute><FrontDeskPOSPage /></ProtectedFrontDeskRoute>} />
      <Route path="/frontdesk/menu" element={<ProtectedFrontDeskRoute><FrontDeskMenuPage /></ProtectedFrontDeskRoute>} />
      <Route path="/frontdesk/schedule" element={<ProtectedFrontDeskRoute><FrontDeskSchedule /></ProtectedFrontDeskRoute>} />
      <Route path="/frontdesk/operations" element={<ProtectedFrontDeskRoute><FrontDeskOperations /></ProtectedFrontDeskRoute>} />
      {/* The database decides who opens this (owner and their chosen assistant), so it has its own gate. */}
      <Route path="/admin/founder" element={<FounderDashboard />} />
      <Route path="/assistant-invite" element={<AssistantInvite />} />
      <Route path="/executive-assistant" element={<ExecutiveAssistant />} />
      <Route path="/admin/operations" element={<ProtectedAdminRoute><AdminOperations /></ProtectedAdminRoute>} />
      <Route path="/frontdesk/phone-messages" element={<ProtectedFrontDeskRoute><FrontDeskPhoneMessages /></ProtectedFrontDeskRoute>} />
      <Route path="/admin/phone-messages" element={<ProtectedAdminRoute><AdminPhoneMessages /></ProtectedAdminRoute>} />
      <Route path="/frontdesk/shift" element={<ProtectedFrontDeskRoute><FrontDeskShiftPage /></ProtectedFrontDeskRoute>} />
      <Route path="/frontdesk/members" element={<ProtectedFrontDeskRoute><FrontDeskMembersPage /></ProtectedFrontDeskRoute>} />
      <Route path="/frontdesk/non-members" element={<ProtectedFrontDeskRoute><FrontDeskNonMembersPage /></ProtectedFrontDeskRoute>} />
      <Route path="/frontdesk/non-members/:userId" element={<ProtectedFrontDeskRoute><FrontDeskNonMemberDetailPage /></ProtectedFrontDeskRoute>} />
      <Route path="/frontdesk/guest-passes" element={<ProtectedFrontDeskRoute><FrontDeskGuestPassesPage /></ProtectedFrontDeskRoute>} />
      <Route path="/frontdesk/body-roller" element={<ProtectedFrontDeskRoute><FrontDeskBodyRollerPage /></ProtectedFrontDeskRoute>} />
      <Route path="/frontdesk/spa" element={<ProtectedFrontDeskRoute><FrontDeskSpaPage /></ProtectedFrontDeskRoute>} />
      <Route path="/frontdesk/cafe" element={<ProtectedFrontDeskRoute><FrontDeskCafePage /></ProtectedFrontDeskRoute>} />
      <Route path="/frontdesk/class-roster/:sessionId" element={<ProtectedFrontDeskRoute><FrontDeskClassRosterPage /></ProtectedFrontDeskRoute>} />
      <Route path="/frontdesk/messages" element={<ProtectedFrontDeskRoute><FrontDeskMessagesPage /></ProtectedFrontDeskRoute>} />
      <Route path="/frontdesk/events" element={<ProtectedFrontDeskRoute><FrontDeskEventsPage /></ProtectedFrontDeskRoute>} />
      <Route path="/frontdesk/chime-diagnostics" element={<ProtectedFrontDeskRoute><ChimeDiagnostics /></ProtectedFrontDeskRoute>} />
  
      {/* Instructor Portal */}
      <Route path="/instructor-login" element={<InstructorLogin />} />
      <Route path="/team" element={<TeamHome />} />
      <Route path="/team/class/:sessionId" element={<TeamClass />} />
      <Route path="/therapist" element={<Navigate to="/team" replace />} />
      <Route path="/instructor" element={<ProtectedInstructorRoute><InstructorToday /></ProtectedInstructorRoute>} />
      <Route path="/instructor/schedule" element={<ProtectedInstructorRoute><InstructorSchedule /></ProtectedInstructorRoute>} />
      <Route path="/instructor/rosters" element={<ProtectedInstructorRoute><InstructorRosters /></ProtectedInstructorRoute>} />
      <Route path="/instructor/availability" element={<ProtectedInstructorRoute><InstructorAvailability /></ProtectedInstructorRoute>} />
      <Route path="/instructor/time-off" element={<ProtectedInstructorRoute><InstructorTimeOff /></ProtectedInstructorRoute>} />
      <Route path="/instructor/subs" element={<ProtectedInstructorRoute><InstructorSubs /></ProtectedInstructorRoute>} />
      <Route path="/instructor/notes" element={<ProtectedInstructorRoute><InstructorNotes /></ProtectedInstructorRoute>} />
      <Route path="/instructor/pay" element={<ProtectedInstructorRoute><InstructorPay /></ProtectedInstructorRoute>} />
      <Route path="/instructor/messages" element={<ProtectedInstructorRoute><InstructorMessages /></ProtectedInstructorRoute>} />
      <Route path="/instructor/documents" element={<ProtectedInstructorRoute><InstructorDocuments /></ProtectedInstructorRoute>} />
  
  
      
      
      {/* Member Portal Routes - Protected */}
      <Route path="/member" element={<ProtectedMemberRoute><MemberDashboard /></ProtectedMemberRoute>} />
      <Route path="/member/gift-cards" element={<ProtectedMemberRoute><MemberGiftCards /></ProtectedMemberRoute>} />
      <Route path="/member/book" element={<ProtectedMemberRoute><MemberBook /></ProtectedMemberRoute>} />
      <Route path="/member/book/class" element={<ProtectedMemberRoute><MemberBookClass /></ProtectedMemberRoute>} />
      <Route path="/member/profile" element={<ProtectedMemberRoute><MemberProfile /></ProtectedMemberRoute>} />
      <Route path="/member/credits" element={<ProtectedMemberRoute><MemberCredits /></ProtectedMemberRoute>} />
      <Route path="/member/membership" element={<ProtectedMemberRoute><MemberMembership /></ProtectedMemberRoute>} />
      <Route path="/member/payment-methods" element={<ProtectedMemberRoute><MemberPaymentMethods /></ProtectedMemberRoute>} />
      <Route path="/member/payment-history" element={<ProtectedMemberRoute><PaymentHistory /></ProtectedMemberRoute>} />
      <Route path="/member/entry" element={<ProtectedMemberRoute><MemberEntry /></ProtectedMemberRoute>} />
      <Route path="/member/personal-training" element={<ProtectedMemberRoute><MemberPersonalTraining /></ProtectedMemberRoute>} />
      <Route path="/member/bookings" element={<ProtectedMemberRoute><MemberBookings /></ProtectedMemberRoute>} />
      <Route path="/member/waivers" element={<ProtectedMemberRoute><MemberWaivers /></ProtectedMemberRoute>} />
      <Route path="/member/kids-care" element={<ProtectedMemberRoute><MemberKidsCare /></ProtectedMemberRoute>} />
      <Route path="/member/kids-care-service-form" element={<ProtectedMemberRoute><KidsCareServiceForm /></ProtectedMemberRoute>} />
      <Route path="/member/kids-care-bookings" element={<ProtectedMemberRoute><KidsCareBookings /></ProtectedMemberRoute>} />
      <Route path="/member/support" element={<ProtectedMemberRoute><MemberSupport /></ProtectedMemberRoute>} />
      <Route path="/member/freeze" element={<ProtectedMemberRoute><MemberFreezeRequest /></ProtectedMemberRoute>} />
      <Route path="/member/health-score" element={<ProtectedMemberRoute><HealthScore /></ProtectedMemberRoute>} />
      <Route path="/member/achievements" element={<ProtectedMemberRoute><Achievements /></ProtectedMemberRoute>} />
      <Route path="/member/workouts" element={<ProtectedMemberRoute><Workouts /></ProtectedMemberRoute>} />
      <Route path="/member/habits" element={<ProtectedMemberRoute><Habits /></ProtectedMemberRoute>} />
      <Route path="/member/goals" element={<ProtectedMemberRoute><Goals /></ProtectedMemberRoute>} />
      <Route path="/member/fitness-profile" element={<ProtectedMemberRoute><FitnessProfile /></ProtectedMemberRoute>} />
      <Route path="/member/wellness" element={<ProtectedMemberRoute><MemberWellness /></ProtectedMemberRoute>} />
      <Route path="/member/check-in-history" element={<ProtectedMemberRoute><CheckInHistory /></ProtectedMemberRoute>} />
      
      <Route path="/member/referrals" element={<ProtectedMemberRoute><MemberReferrals /></ProtectedMemberRoute>} />
      <Route path="/member/cafe" element={<ProtectedMemberRoute><MemberCafe /></ProtectedMemberRoute>} />
      <Route path="/member/tickets" element={<ProtectedMemberRoute><PortalMyEventTickets /></ProtectedMemberRoute>} />
      <Route path="/member/rituals" element={<ProtectedMemberRoute><MyRituals /></ProtectedMemberRoute>} />
      
      {/* Portal Routes - Non-Member Class Portal */}
      <Route path="/portal" element={<ProtectedPortalRoute><PortalDashboard /></ProtectedPortalRoute>} />
      <Route path="/portal/book" element={<ProtectedPortalRoute><PortalBook /></ProtectedPortalRoute>} />
      <Route path="/portal/book/class" element={<ProtectedPortalRoute><PortalBookClass /></ProtectedPortalRoute>} />
      <Route path="/portal/bookings" element={<ProtectedPortalRoute><PortalBookings /></ProtectedPortalRoute>} />
      <Route path="/portal/personal-training" element={<ProtectedPortalRoute><PortalPersonalTraining /></ProtectedPortalRoute>} />
      <Route path="/portal/passes" element={<ProtectedPortalRoute><PortalPasses /></ProtectedPortalRoute>} />
      <Route path="/portal/payment-methods" element={<ProtectedPortalRoute><PortalPaymentMethods /></ProtectedPortalRoute>} />
      <Route path="/portal/payment-history" element={<ProtectedPortalRoute><PortalPaymentHistory /></ProtectedPortalRoute>} />
      <Route path="/portal/profile" element={<ProtectedPortalRoute><PortalProfile /></ProtectedPortalRoute>} />
      <Route path="/portal/support" element={<ProtectedPortalRoute><PortalSupport /></ProtectedPortalRoute>} />
      <Route path="/portal/wellness" element={<ProtectedPortalRoute><PortalRecovery /></ProtectedPortalRoute>} />
      <Route path="/portal/cafe" element={<ProtectedPortalRoute><PortalCafe /></ProtectedPortalRoute>} />
      <Route path="/portal/my-tickets" element={<ProtectedPortalRoute><PortalMyEventTickets /></ProtectedPortalRoute>} />
      <Route path="/portal/rituals" element={<ProtectedPortalRoute><MyRituals /></ProtectedPortalRoute>} />
      <Route path="/portal/gift-cards" element={<ProtectedPortalRoute><PortalGiftCards /></ProtectedPortalRoute>} />
  
      
      {/* Admin Routes - Protected by Role */}
      <Route path="/admin" element={<ProtectedAdminRoute><Dashboard /></ProtectedAdminRoute>} />
      <Route path="/admin/check-in" element={<ProtectedAdminRoute><CheckIn /></ProtectedAdminRoute>} />
      <Route path="/admin/check-in-history" element={<ProtectedAdminRoute><AdminCheckInHistory /></ProtectedAdminRoute>} />
      <Route path="/admin/scanner" element={<ProtectedAdminRoute><Scanner /></ProtectedAdminRoute>} />
      <Route path="/admin/members" element={<ProtectedAdminRoute><Members /></ProtectedAdminRoute>} />
      <Route path="/admin/cancelled-members" element={<ProtectedAdminRoute><CancelledMembers /></ProtectedAdminRoute>} />
      <Route path="/admin/member-growth" element={<ProtectedAdminRoute><MemberGrowthReport /></ProtectedAdminRoute>} />
      <Route path="/admin/members/:id" element={<ProtectedAdminRoute><MemberDetail /></ProtectedAdminRoute>} />
      <Route path="/admin/member-credits" element={<ProtectedAdminRoute><MemberCreditsAdmin /></ProtectedAdminRoute>} />
      <Route path="/admin/applications" element={<ProtectedAdminRoute><Applications /></ProtectedAdminRoute>} />
      <Route path="/admin/member-welcome-preview" element={<ProtectedAdminRoute><MemberWelcomePreview /></ProtectedAdminRoute>} />
      <Route path="/admin/membership-invitations" element={<ProtectedAdminRoute><MembershipInvitationRequests /></ProtectedAdminRoute>} />
      <Route path="/admin/appointments" element={<ProtectedAdminRoute><Appointments /></ProtectedAdminRoute>} />
      <Route path="/admin/payments" element={<ProtectedAdminRoute><Payments /></ProtectedAdminRoute>} />
      <Route path="/admin/payment-reports" element={<ProtectedAdminRoute><PaymentReports /></ProtectedAdminRoute>} />
      <Route path="/admin/payment-tracking" element={<ProtectedAdminRoute><PaymentTracking /></ProtectedAdminRoute>} />
      <Route path="/admin/payments/failed-history" element={<ProtectedAdminRoute><FailedPaymentsHistory /></ProtectedAdminRoute>} />
      <Route path="/admin/billing-emails" element={<ProtectedAdminRoute><BillingEmailLog /></ProtectedAdminRoute>} />
      <Route path="/admin/billing-arrears" element={<ProtectedAdminRoute><BillingArrears /></ProtectedAdminRoute>} />
      <Route path="/admin/membership-health" element={<ProtectedAdminRoute><MembershipHealth /></ProtectedAdminRoute>} />
      <Route path="/admin/retention" element={<ProtectedAdminRoute><Retention /></ProtectedAdminRoute>} />
      <Route path="/admin/revenue-analytics" element={<ProtectedAdminRoute><RevenueAnalytics /></ProtectedAdminRoute>} />
      <Route path="/admin/guest-passes" element={<ProtectedAdminRoute><GuestPasses /></ProtectedAdminRoute>} />
      <Route path="/admin/guests" element={<ProtectedAdminRoute><GuestManagement /></ProtectedAdminRoute>} />
      <Route path="/admin/cafe" element={<ProtectedAdminRoute><CafePOS /></ProtectedAdminRoute>} />
      <Route path="/admin/cafe-menu" element={<ProtectedAdminRoute><CafeMenuManager /></ProtectedAdminRoute>} />
      <Route path="/admin/cafe-image-review" element={<ProtectedAdminRoute><CafeImageReview /></ProtectedAdminRoute>} />
      
      <Route path="/admin/childcare" element={<ProtectedAdminRoute><Childcare /></ProtectedAdminRoute>} />
      <Route path="/admin/class-studio" element={<ProtectedAdminRoute><ClassStudio /></ProtectedAdminRoute>} />
      <Route path="/admin/classes" element={<ProtectedAdminRoute><AdminClasses /></ProtectedAdminRoute>} />
      <Route path="/admin/class-types" element={<ProtectedAdminRoute><ClassTypes /></ProtectedAdminRoute>} />
      <Route path="/admin/class-types/:id" element={<ProtectedAdminRoute><ClassTypeDetail /></ProtectedAdminRoute>} />
      <Route path="/admin/instructors" element={<ProtectedAdminRoute><Instructors /></ProtectedAdminRoute>} />
      <Route path="/admin/payroll" element={<ProtectedAdminRoute><AdminPayroll /></ProtectedAdminRoute>} />
      <Route path="/admin/instructor-pay" element={<ProtectedAdminRoute><AdminInstructorPay /></ProtectedAdminRoute>} />
      <Route path="/admin/class-schedules" element={<ProtectedAdminRoute><ClassSchedules /></ProtectedAdminRoute>} />
  
      <Route path="/admin/class-pass-pricing" element={<ProtectedAdminRoute><ClassPassPricing /></ProtectedAdminRoute>} />
      <Route path="/admin/staff-roles" element={<ProtectedAdminRoute><StaffRoles /></ProtectedAdminRoute>} />
      <Route path="/admin/staff-roles/:userId" element={<ProtectedAdminRoute><StaffDetail /></ProtectedAdminRoute>} />
      <Route path="/admin/staff-pins" element={<ProtectedAdminRoute><StaffPins /></ProtectedAdminRoute>} />
      <Route path="/admin/staff-schedule" element={<ProtectedAdminRoute><StaffSchedule /></ProtectedAdminRoute>} />
      <Route path="/schedule/today" element={<ProtectedScheduleRoute><ScheduleToday /></ProtectedScheduleRoute>} />
      <Route path="/schedule/builder" element={<ProtectedScheduleRoute><ScheduleBuilder /></ProtectedScheduleRoute>} />
      <Route path="/schedule/team" element={<ProtectedScheduleRoute><ScheduleTeam /></ProtectedScheduleRoute>} />
      <Route path="/schedule/coverage" element={<ProtectedScheduleRoute><ScheduleCoverage /></ProtectedScheduleRoute>} />
      <Route path="/schedule/time-off" element={<ProtectedScheduleRoute><ScheduleTimeOff /></ProtectedScheduleRoute>} />
      <Route path="/schedule/hours" element={<ProtectedScheduleRoute><ScheduleHours /></ProtectedScheduleRoute>} />
      <Route path="/schedule/staffing-plan" element={<ProtectedScheduleRoute><ScheduleStaffingPlan /></ProtectedScheduleRoute>} />
      <Route path="/schedule/staffing-gap" element={<ProtectedScheduleRoute><ScheduleStaffingGap /></ProtectedScheduleRoute>} />
      <Route path="/schedule/launch-cost" element={<ProtectedScheduleRoute ownerOnly><ScheduleLaunchCost /></ProtectedScheduleRoute>} />
      <Route path="/admin/settings" element={<ProtectedAdminRoute><Settings /></ProtectedAdminRoute>} />
      <Route path="/admin/chime-diagnostics" element={<ProtectedAdminRoute><ChimeDiagnostics /></ProtectedAdminRoute>} />
      <Route path="/admin/emails" element={<ProtectedAdminRoute><EmailManagement /></ProtectedAdminRoute>} />
      <Route path="/admin/freeze-requests" element={<ProtectedAdminRoute><FreezeRequests /></ProtectedAdminRoute>} />
      <Route path="/admin/equipment" element={<ProtectedAdminRoute><Equipment /></ProtectedAdminRoute>} />
      <Route path="/admin/agreements" element={<ProtectedAdminRoute><Agreements /></ProtectedAdminRoute>} />
      <Route path="/admin/signature-certificates" element={<ProtectedAdminRoute><SignatureCertificates /></ProtectedAdminRoute>} />
      <Route path="/admin/reports" element={<ProtectedAdminRoute><Reports /></ProtectedAdminRoute>} />
      <Route path="/admin/front-desk" element={<ProtectedAdminRoute><FrontDeskPOS /></ProtectedAdminRoute>} />
      <Route path="/admin/class-roster/:sessionId" element={<ProtectedAdminRoute><ClassRoster /></ProtectedAdminRoute>} />
      <Route path="/admin/marketing" element={<ProtectedAdminRoute><Marketing /></ProtectedAdminRoute>} />
      <Route path="/admin/campaign-studio" element={<ProtectedAdminRoute><CampaignStudio /></ProtectedAdminRoute>} />
      <Route path="/admin/events" element={<Navigate to="/events-portal" replace />} />
      <Route path="/admin/private-events" element={<ProtectedAdminRoute><AdminPrivateEvents /></ProtectedAdminRoute>} />
  
      <Route path="/admin/events/:slug" element={<AdminEventRedirect />} />
  
      <Route path="/events-portal" element={<ProtectedEventsPortalRoute><EventsPortalDashboard /></ProtectedEventsPortalRoute>} />
      <Route path="/events-portal/calendar" element={<ProtectedEventsPortalRoute><EventsPortalCalendar /></ProtectedEventsPortalRoute>} />
      <Route path="/events-portal/events" element={<ProtectedEventsPortalRoute><EventsPortalList /></ProtectedEventsPortalRoute>} />
      <Route path="/events-portal/rituals" element={<ProtectedEventsPortalRoute><EventsPortalList ritualsOnly /></ProtectedEventsPortalRoute>} />
      <Route path="/events-portal/events/:slug" element={<ProtectedEventsPortalRoute><EventsPortalEventDetail /></ProtectedEventsPortalRoute>} />
      <Route path="/events-portal/collections" element={<ProtectedEventsPortalRoute><EventsPortalCollections /></ProtectedEventsPortalRoute>} />
      <Route path="/events-portal/requests" element={<ProtectedEventsPortalRoute><EventsPortalRequests /></ProtectedEventsPortalRoute>} />
      <Route path="/events-portal/society" element={<ProtectedEventsPortalRoute><EventsPortalSociety /></ProtectedEventsPortalRoute>} />
      <Route path="/events-portal/attendance" element={<ProtectedEventsPortalRoute><EventsPortalAttendance /></ProtectedEventsPortalRoute>} />
      <Route path="/events-portal/finance" element={<ProtectedEventsPortalRoute ownerOnly><EventsPortalFinance /></ProtectedEventsPortalRoute>} />
      <Route path="/events-portal/finance/:financialId" element={<ProtectedEventsPortalRoute><EventsPortalFinancialWorkspace /></ProtectedEventsPortalRoute>} />
      <Route path="/admin/event-votes" element={<ProtectedAdminRoute><EventVoteTracking /></ProtectedAdminRoute>} />
      <Route path="/admin/event-votes/:slug" element={<ProtectedAdminRoute><EventVoteTracking /></ProtectedAdminRoute>} />
      <Route path="/events/the-2027-blueprint" element={<EventPage />} />
      <Route path="/go/:code" element={<TextLink />} />
      <Route path="/unsubscribe" element={<EmailUnsubscribe />} />
      <Route path="/events/print-requests/:token" element={<EventPrintRequests />} />
      <Route path="/events/the-2027-blueprint/preparation-preview" element={<EventPrintRequests preview />} />
      <Route path="/events/:slug" element={<EventPage />} />
      <Route path="/events" element={<EventsIndex />} />
      <Route path="/rituals" element={<MemberRituals />} />
      <Route path="/rituals/calendar" element={<RitualsCalendar />} />
      <Route path="/rituals/higher-self-society" element={<HigherSelfSociety />} />
      <Route path="/events/:slug/success" element={<EventSuccess />} />
      <Route path="/admin/non-member-accounts" element={<ProtectedAdminRoute><NonMemberAccounts /></ProtectedAdminRoute>} />
      <Route path="/admin/non-member-accounts/:userId" element={<ProtectedAdminRoute><NonMemberDetail /></ProtectedAdminRoute>} />
      <Route path="/admin/people" element={<ProtectedAdminRoute><People /></ProtectedAdminRoute>} />
      <Route path="/admin/blocked" element={<ProtectedAdminRoute><BlockedPersons /></ProtectedAdminRoute>} />
      <Route path="/admin/email-templates" element={<ProtectedAdminRoute><EmailTemplatesIndex /></ProtectedAdminRoute>} />
      <Route path="/admin/email-templates/payment-failed" element={<ProtectedAdminRoute><PaymentFailedEmailPreview /></ProtectedAdminRoute>} />
      <Route path="/admin/email-templates/card-declined" element={<ProtectedAdminRoute><CardDeclinedEmailPreview /></ProtectedAdminRoute>} />
      <Route path="/admin/merch" element={<ProtectedAdminRoute><MerchManager /></ProtectedAdminRoute>} />
      <Route path="/admin/staff-hub" element={<ProtectedAdminRoute><StaffHub /></ProtectedAdminRoute>} />
      <Route path="/admin/spa-management" element={<ProtectedAdminRoute><SpaManagement /></ProtectedAdminRoute>} />
      <Route path="/admin/gut-reset" element={<ProtectedAdminRoute><GutResetAdmin /></ProtectedAdminRoute>} />
      <Route path="/admin/mothers-day" element={<ProtectedAdminRoute><MothersDayAdmin /></ProtectedAdminRoute>} />
      <Route path="/admin/gift-cards" element={<ProtectedAdminRoute><AdminGiftCardHub /></ProtectedAdminRoute>} />
      <Route path="/admin/mothers-day-class-packs" element={<ProtectedAdminRoute><MothersDayClassPacks /></ProtectedAdminRoute>} />
      <Route path="/admin/abandoned-class-pass-checkouts" element={<ProtectedAdminRoute><AbandonedClassPassCheckouts /></ProtectedAdminRoute>} />
      <Route path="/admin/training-requests" element={<ProtectedAdminRoute><AdminTrainingRequests /></ProtectedAdminRoute>} />
      <Route path="/admin/personal-training/packs" element={<ProtectedAdminRoute><AdminPersonalTrainingPacks /></ProtectedAdminRoute>} />
      <Route path="/admin/personal-training/passes" element={<ProtectedAdminRoute><AdminPersonalTrainingPasses /></ProtectedAdminRoute>} />
      <Route path="/admin/personal-training/schedule" element={<ProtectedAdminRoute><AdminPersonalTrainingSchedule /></ProtectedAdminRoute>} />
      <Route path="/admin/personal-training/trainers" element={<ProtectedAdminRoute><AdminPersonalTrainingTrainers /></ProtectedAdminRoute>} />
      <Route path="/admin/personal-training/payments" element={<ProtectedAdminRoute><AdminPersonalTrainingUnpaid /></ProtectedAdminRoute>} />
      <Route path="/admin/pt" element={<ProtectedAdminRoute><PTPortalDashboard /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/m" element={<ProtectedAdminRoute><PTMToday /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/m/today" element={<ProtectedAdminRoute><PTMToday /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/m/list/:listKey" element={<ProtectedAdminRoute><PTMActionList /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/m/requests" element={<ProtectedAdminRoute><PTMRequests /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/m/clients" element={<ProtectedAdminRoute><PTMClients /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/m/clients/:userId" element={<ProtectedAdminRoute><PTMClientProfile /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/m/progress" element={<ProtectedAdminRoute><PTMProgress /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/m/more" element={<ProtectedAdminRoute><PTMMore /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/m/next" element={<ProtectedAdminRoute><PTMNextSession /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/m/session/:appointmentId" element={<ProtectedAdminRoute><PTMNextSession /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/m/session/:appointmentId/live" element={<ProtectedAdminRoute><PTMLiveSession /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/m/session/:appointmentId/post" element={<ProtectedAdminRoute><PTMPostSession /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/m/session/:appointmentId/pre" element={<ProtectedAdminRoute><PTMPreSession /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/schedule" element={<ProtectedAdminRoute><PTPortalSchedule /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/clients" element={<ProtectedAdminRoute><PTPortalClients /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/clients/:userId" element={<ProtectedAdminRoute><PTPortalClientDetail /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/clients/:userId/billing" element={<ProtectedAdminRoute><PTPortalClientDetail /></ProtectedAdminRoute>} />
  
      <Route path="/admin/pt/programs" element={<ProtectedAdminRoute><PTPortalPrograms /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/library" element={<ProtectedAdminRoute><PTPortalLibrary /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/reassessments" element={<ProtectedAdminRoute><PTPortalReassessments /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/session-notes" element={<ProtectedAdminRoute><PTPortalSessionNotes /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/progress" element={<ProtectedAdminRoute><PTPortalProgress /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/packages" element={<ProtectedAdminRoute><PTPortalPackages /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/packages/:packId" element={<ProtectedAdminRoute><PTPortalPackageEdit /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/billing" element={<ProtectedAdminRoute><PTPortalBilling /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/trainers" element={<ProtectedAdminRoute><PTPortalTrainers /></ProtectedAdminRoute>} />
  
      <Route path="/admin/pt/tasks" element={<ProtectedAdminRoute><PTPortalTasks /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/messages" element={<ProtectedAdminRoute><PTPortalMessages /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/leads" element={<ProtectedAdminRoute><PTPortalLeads /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/requests" element={<ProtectedAdminRoute><PTPortalRequests /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/reports" element={<ProtectedAdminRoute><PTPortalReports /></ProtectedAdminRoute>} />
      <Route path="/admin/pt/settings" element={<ProtectedAdminRoute><PTPortalSettings /></ProtectedAdminRoute>} />
      
      
      <Route path="*" element={<NotFound />} />
    </Routes>
);

const App = () => (
  <HelmetProvider>
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <ErrorBoundary>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <SessionMonitor />
            <ScrollToTop />
            <SavedAppSettings />
            <BackToDashboard />
            <SpaBookingSourceObserver />
            <StationNotificationProvider>
            <Suspense fallback={<PageLoadingFallback />}>
            <AuthScopeGuard><AppRoutes /></AuthScopeGuard>
            </Suspense>
            </StationNotificationProvider>
            <CookieBanner />
          </BrowserRouter>
        </ErrorBoundary>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
  </HelmetProvider>
);

export default App;
