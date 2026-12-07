import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { ProtectedRoute, PublicOnlyRoute } from "./components/ProtectedRoute";
import { AppShell } from "./components/app/AppShell";
import { Landing } from "./pages/Landing";
import { Login } from "./pages/Login";
import { Register } from "./pages/Register";
import { InvoicePublic } from "./pages/InvoicePublic";
import { NotFound } from "./pages/NotFound";
import { Overview } from "./pages/app/Overview";
import { Transactions } from "./pages/app/Transactions";
import { Transfer } from "./pages/app/Transfer";
import { TopUp } from "./pages/app/TopUp";
import { Bills } from "./pages/app/Bills";
import { Invoices } from "./pages/app/Invoices";
import { InvoiceNew } from "./pages/app/InvoiceNew";
import { Analytics } from "./pages/app/Analytics";
import { Cards } from "./pages/app/Cards";
import { Settings } from "./pages/app/Settings";
import { Notifications } from "./pages/app/Notifications";
import { Help } from "./pages/app/Help";
import { Faq } from "./pages/legal/Faq";
import { Terms } from "./pages/legal/Terms";
import { RefundPolicy } from "./pages/legal/RefundPolicy";
import { PrivacyPolicy } from "./pages/legal/PrivacyPolicy";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <a className="skip-link" href="#main-content">
        Lewati ke konten
      </a>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route
          path="/masuk"
          element={
            <PublicOnlyRoute>
              <Login />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/daftar"
          element={
            <PublicOnlyRoute>
              <Register />
            </PublicOnlyRoute>
          }
        />
        <Route path="/i/:code" element={<InvoicePublic />} />
        <Route path="/faq" element={<Faq />} />
        <Route path="/syarat-ketentuan" element={<Terms />} />
        <Route path="/kebijakan-refund" element={<RefundPolicy />} />
        <Route path="/kebijakan-privasi" element={<PrivacyPolicy />} />
        <Route
          path="/app"
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<Overview />} />
          <Route path="transaksi" element={<Transactions />} />
          <Route path="transfer" element={<Transfer />} />
          <Route path="topup" element={<TopUp />} />
          <Route path="tagihan" element={<Bills />} />
          <Route path="invoice" element={<Invoices />} />
          <Route path="invoice/baru" element={<InvoiceNew />} />
          <Route path="analitik" element={<Analytics />} />
          <Route path="kartu" element={<Cards />} />
          <Route path="pengaturan" element={<Settings />} />
          <Route path="notifikasi" element={<Notifications />} />
          <Route path="bantuan" element={<Help />} />
        </Route>
        <Route path="/404" element={<NotFound />} />
        <Route path="*" element={<Navigate to="/404" replace />} />
      </Routes>
    </>
  );
}
