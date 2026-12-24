import React, { lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import "./stylesheet/dashboard.css";

import AppLayout from "./components/layout/AppLayout";
import SigninPage from "./pages/SigninPage";

// Her sayfa kendi paketinde yüklenir; grafik kütüphanesi sadece Anasayfa'ya iner.
const Home = lazy(() => import("./components/home/HomeCom"));
const Products = lazy(() => import("./components/products/ProductsCom"));
const ProductForm = lazy(() => import("./components/products/ProductForm"));
const Categories = lazy(() => import("./components/categories/CategoriesCom"));
const Brands = lazy(() => import("./components/brands/BrandsCom"));
const Series = lazy(() => import("./components/series/SeriesCom"));
const Cars = lazy(() => import("./components/cars/CarsCom"));
const Marketplace = lazy(() => import("./components/marketplace/MarketplaceCom"));
const MarketplaceOrders = lazy(() => import("./components/marketplace/MarketplaceOrders"));
const Admins = lazy(() => import("./components/admins/AdminsCom"));

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/signin" element={<SigninPage />} />
        <Route element={<AppLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/urunler" element={<Products />} />
          <Route path="/urunler/yeni" element={<ProductForm />} />
          <Route path="/urunler/:slug" element={<ProductForm />} />
          <Route path="/kategoriler" element={<Categories />} />
          <Route path="/markalar" element={<Brands />} />
          <Route path="/seriler" element={<Series />} />
          <Route path="/arabalar" element={<Cars />} />
          <Route path="/pazaryerleri" element={<Marketplace />} />
          <Route path="/pazaryeri-satislari" element={<MarketplaceOrders />} />
          <Route path="/adminler" element={<Admins />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
