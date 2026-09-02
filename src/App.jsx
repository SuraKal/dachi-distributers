import { Toaster } from "@/components/ui/toaster";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClientInstance } from "@/lib/query-client";
import { BrowserRouter as Router, Route, Routes } from "react-router-dom";
import PageNotFound from "./lib/PageNotFound";
import { AuthProvider, useAuth } from "@/lib/AuthContext";
import UserNotRegisteredError from "@/components/UserNotRegisteredError";
import ScrollToTop from "./components/ScrollToTop";
import ProtectedRoute from "@/components/ProtectedRoute";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import Suppliers from "@/pages/Suppliers";
import Products from "@/pages/Products";
import ProductDetail from "@/pages/ProductDetail";
import Clients from "@/pages/Clients";
import IndividualDistributors from "@/pages/IndividualDistributors";
import GoodsReceipts from "@/pages/GoodsReceipts";
import Sales from "@/pages/Sales";
import StockTransfers from "@/pages/StockTransfers";
import Returns from "@/pages/Returns";
import ClientPayments from "@/pages/ClientPayments";
import Disputes from "@/pages/Disputes";
import Users from "@/pages/Users";
import DailyReports from "@/pages/DailyReports";
import SupplierPayments from "@/pages/SupplierPayments";
import ClientDetail from "@/pages/ClientDetail";
import DistributorDetail from "@/pages/DistributorDetail";
import GroupTransfers from "@/pages/GroupTransfers";
import Dispatch from "@/pages/Dispatch";
import DispatchDetail from "@/pages/DispatchDetail";
import Notifications from "@/pages/Notifications";
import RoleRoute from "@/components/RoleRoute";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import ForgotPassword from "@/pages/ForgetPassword";
import ResetPassword from "@/pages/ResetPassword";
import { Navigate } from "react-router-dom";

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } =
    useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === "user_not_registered") {
      return <UserNotRegisteredError />;
    } else if (authError.type === "auth_required") {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route
        element={
          <ProtectedRoute
            unauthenticatedElement={<Navigate to="/login" replace />}
          />
        }
      >
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route
            path="/suppliers"
            element={
              <RoleRoute roles={["admin", "owner"]}>
                <Suppliers />
              </RoleRoute>
            }
          />
          <Route
            path="/products"
            element={
              <RoleRoute roles={["admin", "owner", "store_manager"]}>
                <Products />
              </RoleRoute>
            }
          />
          <Route
            path="/product/:id"
            element={
              <RoleRoute roles={["admin", "owner", "store_manager"]}>
                <ProductDetail />
              </RoleRoute>
            }
          />
          <Route
            path="/clients"
            element={
              <RoleRoute roles={["admin", "owner", "sales_manager", "sales_agent"]}>
                <Clients />
              </RoleRoute>
            }
          />
          <Route
            path="/individual-distributors"
            element={
              <RoleRoute roles={["admin", "owner"]}>
                <IndividualDistributors />
              </RoleRoute>
            }
          />
          <Route
            path="/goods-receipts"
            element={
              <RoleRoute roles={["admin", "owner", "store_manager"]}>
                <GoodsReceipts />
              </RoleRoute>
            }
          />
          <Route path="/sales" element={<Sales />} />
          <Route
            path="/stock-transfers"
            element={
              <RoleRoute roles={["admin", "owner", "sales_manager", "store_manager"]}>
                <StockTransfers />
              </RoleRoute>
            }
          />
          <Route
            path="/group-transfers"
            element={
              <RoleRoute roles={["admin", "owner", "sales_manager", "store_manager"]}>
                <GroupTransfers />
              </RoleRoute>
            }
          />
          <Route path="/dispatch" element={<Dispatch />} />
          <Route path="/dispatch/:id" element={<DispatchDetail />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/returns" element={<Returns />} />
          <Route
            path="/client-payments"
            element={
              <RoleRoute roles={["admin", "owner", "sales_manager", "sales_agent"]}>
                <ClientPayments />
              </RoleRoute>
            }
          />
          <Route
            path="/disputes"
            element={
              <RoleRoute roles={["admin", "owner"]}>
                <Disputes />
              </RoleRoute>
            }
          />
          <Route path="/daily-reports" element={<DailyReports />} />
          <Route
            path="/supplier-payments"
            element={
              <RoleRoute roles={["admin", "owner"]}>
                <SupplierPayments />
              </RoleRoute>
            }
          />
          <Route
            path="/clients/:id"
            element={
              <RoleRoute roles={["admin", "owner", "sales_manager", "sales_agent"]}>
                <ClientDetail />
              </RoleRoute>
            }
          />
          <Route
            path="/individual-distributors/:id"
            element={
              <RoleRoute roles={["admin", "owner"]}>
                <DistributorDetail />
              </RoleRoute>
            }
          />
          <Route
            path="/users"
            element={
              <RoleRoute roles={["admin"]}>
                <Users />
              </RoleRoute>
            }
          />
        </Route>
      </Route>
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  );
}

export default App;
