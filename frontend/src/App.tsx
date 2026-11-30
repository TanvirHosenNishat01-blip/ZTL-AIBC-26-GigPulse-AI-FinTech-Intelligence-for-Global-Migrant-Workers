import type { ReactNode } from "react";
import { Navigate, Route, Routes, useParams } from "react-router-dom";
import { Admin, Alerts, Aml, Audit, Career, Cases, Cashflow, Copilot, Dashboard, DemoGate, Doc, Earnings, Expenses, Landing, Memory, Mileage, Models, Pitch, Presentation, Remittance, Research, RiskHome, Rules, Savings, SecurityPage, Shifts, Tax, Transactions, Watch } from "./pages";
import { Shell, StaffOnly } from "./ui";

function Frame({ children }: { children: ReactNode }) {
  return <Shell>{children}</Shell>;
}

function DocsRoute() {
  const params = useParams();
  return <Frame><Doc slug={params.slug || "implementation"} title="Documentation" /></Frame>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/app" element={<Frame><Dashboard /></Frame>} />
      <Route path="/demo-user" element={<Frame><DemoGate persona="worker"><Dashboard /></DemoGate></Frame>} />
      <Route path="/demo-analyst" element={<Frame><DemoGate persona="analyst"><RiskHome /></DemoGate></Frame>} />
      <Route path="/demo-admin" element={<Frame><DemoGate persona="admin"><Admin /></DemoGate></Frame>} />
      <Route path="/earnings" element={<Frame><Earnings /></Frame>} />
      <Route path="/shift-optimizer" element={<Frame><Shifts /></Frame>} />
      <Route path="/expenses" element={<Frame><Expenses /></Frame>} />
      <Route path="/mileage" element={<Frame><Mileage /></Frame>} />
      <Route path="/savings" element={<Frame><Savings /></Frame>} />
      <Route path="/cashflow" element={<Frame><Cashflow /></Frame>} />
      <Route path="/tax" element={<Frame><Tax /></Frame>} />
      <Route path="/remittance" element={<Frame><Remittance /></Frame>} />
      <Route path="/career" element={<Frame><Career /></Frame>} />
      <Route path="/copilot" element={<Frame><Copilot /></Frame>} />
      <Route path="/memory" element={<Frame><Memory /></Frame>} />
      <Route path="/risk-center" element={<Frame><RiskHome /></Frame>} />
      <Route path="/transactions" element={<Frame><Transactions /></Frame>} />
      <Route path="/risk-analysis" element={<Frame><StaffOnly><Research /></StaffOnly></Frame>} />
      <Route path="/fraud-alerts" element={<Frame><Alerts /></Frame>} />
      <Route path="/aml-monitoring" element={<Frame><Aml /></Frame>} />
      <Route path="/cases" element={<Frame><StaffOnly><Cases /></StaffOnly></Frame>} />
      <Route path="/rule-engine" element={<Frame><StaffOnly><Rules /></StaffOnly></Frame>} />
      <Route path="/model-monitoring" element={<Frame><StaffOnly><Models /></StaffOnly></Frame>} />
      <Route path="/research" element={<Frame><StaffOnly><Research /></StaffOnly></Frame>} />
      <Route path="/admin" element={<Frame><StaffOnly><Admin /></StaffOnly></Frame>} />
      <Route path="/audit" element={<Frame><StaffOnly><Audit /></StaffOnly></Frame>} />
      <Route path="/security" element={<Frame><SecurityPage /></Frame>} />
      <Route path="/watchlist" element={<Frame><StaffOnly><Watch /></StaffOnly></Frame>} />
      <Route path="/architecture" element={<Frame><Doc slug="architecture" title="Architecture" /></Frame>} />
      <Route path="/data" element={<Frame><Doc slug="dataset" title="Data" /></Frame>} />
      <Route path="/docs" element={<DocsRoute />} />
      <Route path="/docs/:slug" element={<DocsRoute />} />
      <Route path="/documentation" element={<Frame><Doc slug="api" title="API documentation" /></Frame>} />
      <Route path="/prompt" element={<Frame><Doc slug="prompt" title="Project brief" /></Frame>} />
      <Route path="/presentation" element={<Frame><Presentation /></Frame>} />
      <Route path="/pitchdeck" element={<Frame><Pitch /></Frame>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
