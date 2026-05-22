import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useState } from "react";
import NotFound from "@/pages/not-found";
import Layout from "@/components/layout";
import Login from "@/pages/login";
import { LanguageProvider } from "@/lib/i18n";

import Dashboard from "@/pages/dashboard";
import Companies from "@/pages/companies";
import CompanyDetail from "@/pages/companies/detail";
import Employees from "@/pages/employees";
import EmployeeDetail from "@/pages/employees/detail";
import Documents from "@/pages/documents";
import Services from "@/pages/services";
import Invoices from "@/pages/invoices";
import InvoiceDetail from "@/pages/invoices/detail";
import InvoicePrint from "@/pages/invoices/print";

const queryClient = new QueryClient();

function Router({ onLogout }: { onLogout: () => void }) {
  const [location] = useLocation();
  if (/^\/invoices\/\d+\/print/.test(location)) {
    return (
      <Switch>
        <Route path="/invoices/:id/print" component={InvoicePrint} />
      </Switch>
    );
  }
  return (
    <Layout onLogout={onLogout}>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/companies" component={Companies} />
        <Route path="/companies/:id" component={CompanyDetail} />
        <Route path="/employees" component={Employees} />
        <Route path="/employees/:id" component={EmployeeDetail} />
        <Route path="/documents" component={Documents} />
        <Route path="/services" component={Services} />
        <Route path="/invoices" component={Invoices} />
        <Route path="/invoices/:id" component={InvoiceDetail} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  const [authed, setAuthed] = useState(() => localStorage.getItem("hdo_auth") === "1");
  const isPrintPage = /\/invoices\/\d+\/print/.test(window.location.pathname);

  function handleLogout() {
    localStorage.removeItem("hdo_auth");
    setAuthed(false);
  }

  return (
    <LanguageProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          {(authed || isPrintPage) ? (
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <Router onLogout={handleLogout} />
            </WouterRouter>
          ) : (
            <Login onLogin={() => setAuthed(true)} />
          )}
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </LanguageProvider>
  );
}

export default App;
