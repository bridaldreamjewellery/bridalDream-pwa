import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes, useNavigate, useParams } from "react-router";
import Layout from "./components/Layout";
import PwaPrompts from "./components/PwaPrompts";
import CampaignForm from "./pages/CampaignForm";
import Campaigns from "./pages/Campaigns";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import NewSale from "./pages/NewSale";
import OrderDetail from "./pages/OrderDetail";
import Orders from "./pages/Orders";
import ProductForm from "./pages/ProductForm";
import Products from "./pages/Products";
import SalesHistory from "./pages/SalesHistory";
import Settings from "./pages/Settings";
import { checkSession } from "./lib/auth";
import { startSync } from "./lib/sync";

function AuthGate() {
  const [user, setUser] = useState(undefined);

  useEffect(() => {
    let active = true;
    checkSession()
      .then((value) => {
        if (active) setUser(value);
      })
      .catch(() => {
        if (active) setUser(null);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    return startSync();
  }, [user]);

  if (user === undefined) {
    return <main className="grid min-h-dvh place-items-center text-muted">Opening the admin app…</main>;
  }

  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}

function ProductFormRoute() {
  const { id } = useParams();
  const navigate = useNavigate();
  const done = () => navigate("/products");
  return <ProductForm productId={id} onDone={done} onCancel={done} />;
}

function App() {
  return (
    <>
      <BrowserRouter>
        <Routes>
        {/* Full screen, no navigation bar */}
        <Route path="/login" element={<Login />} />

        {/* Everything else shares the Layout and requires a staff session. */}
        <Route element={<AuthGate />}>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />

            <Route path="products" element={<Products />} />
            <Route path="products/new" element={<ProductFormRoute />} />
            <Route path="products/:id" element={<ProductFormRoute />} />

            <Route path="sales" element={<SalesHistory />} />
            <Route path="sales/new" element={<NewSale />} />

            <Route path="campaigns" element={<Campaigns />} />
            <Route path="campaigns/new" element={<CampaignForm />} />

            <Route path="orders" element={<Orders />} />
            <Route path="orders/:id" element={<OrderDetail />} />

            <Route path="settings" element={<Settings />} />
          </Route>
        </Route>

        {/* Any unknown address goes home */}
        <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <PwaPrompts />
    </>
  );
}

export default App;