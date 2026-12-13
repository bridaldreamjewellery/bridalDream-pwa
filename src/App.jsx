import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import NewSale from "./pages/NewSale";
import OrderDetail from "./pages/OrderDetail";
import Orders from "./pages/Orders";
import ProductForm from "./pages/ProductForm";
import Products from "./pages/Products";
import SalesHistory from "./pages/SalesHistory";
import Settings from "./pages/Settings";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Full screen, no navigation bar */}
        <Route path="/login" element={<Login />} />

        {/* Everything else shares the Layout (sync bar and bottom navigation).
            Later, wrap this route in a login check so logged-out visitors go to /login. */}
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />

          <Route path="products" element={<Products />} />
          <Route path="products/new" element={<ProductForm />} />
          <Route path="products/:id" element={<ProductForm />} />

          <Route path="sales" element={<SalesHistory />} />
          <Route path="sales/new" element={<NewSale />} />

          <Route path="orders" element={<Orders />} />
          <Route path="orders/:id" element={<OrderDetail />} />

          <Route path="settings" element={<Settings />} />
        </Route>

        {/* Any unknown address goes home */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;