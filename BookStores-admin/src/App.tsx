import { lazy, Suspense } from 'react'
import { LoaderCircle } from 'lucide-react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { useAdminAuth } from './features/auth/auth-context'

const LoginPage = lazy(() => import('./features/auth/login-page').then((module) => ({ default: module.LoginPage })))
const AdminLayout = lazy(() => import('./components/layout/admin-layout').then((module) => ({ default: module.AdminLayout })))
const OverviewPage = lazy(() => import('./pages/overview-page').then((module) => ({ default: module.OverviewPage })))
const BooksPage = lazy(() => import('./pages/books-page').then((module) => ({ default: module.BooksPage })))
const BookFormPage = lazy(() => import('./pages/book-form-page').then((module) => ({ default: module.BookFormPage })))
const OrdersPage = lazy(() => import('./pages/orders-page').then((module) => ({ default: module.OrdersPage })))
const OrderDetailPage = lazy(() => import('./pages/order-detail-page').then((module) => ({ default: module.OrderDetailPage })))
const CustomersPage = lazy(() => import('./pages/customers-page').then((module) => ({ default: module.CustomersPage })))
const CategoriesPage = lazy(() => import('./pages/categories-page').then((module) => ({ default: module.CategoriesPage })))
const EditorialPage = lazy(() => import('./pages/editorial-page').then((module) => ({ default: module.EditorialPage })))
const SettingsPage = lazy(() => import('./pages/settings-page').then((module) => ({ default: module.SettingsPage })))

function AdminGuard() {
  const { user, isLoading } = useAdminAuth()
  const location = useLocation()
  if (isLoading) return <div className="grid min-h-screen place-items-center text-amber" role="status"><LoaderCircle className="animate-spin" size={28}/><span className="sr-only">Đang kiểm tra phiên đăng nhập</span></div>
  if (!user || user.role !== 'ADMIN') return <Navigate to="/login" replace state={{ from: location.pathname }}/>
  return <Outlet/>
}

function LoadingPage() {
  return <div className="grid min-h-screen place-items-center text-amber" role="status"><LoaderCircle className="animate-spin" size={28}/><span className="sr-only">Đang tải trang quản trị</span></div>
}

export default function App() {
  return <Suspense fallback={<LoadingPage/>}><Routes>
    <Route path="/login" element={<LoginPage/>}/>
    <Route element={<AdminGuard/>}>
      <Route element={<AdminLayout/>}>
        <Route index element={<OverviewPage/>}/>
        <Route path="books" element={<BooksPage/>}/>
        <Route path="books/new" element={<BookFormPage/>}/>
        <Route path="books/:id/edit" element={<BookFormPage/>}/>
        <Route path="orders" element={<OrdersPage/>}/>
        <Route path="orders/:id" element={<OrderDetailPage/>}/>
        <Route path="categories" element={<CategoriesPage/>}/>
        <Route path="customers" element={<CustomersPage/>}/>
        <Route path="editorial" element={<EditorialPage/>}/>
        <Route path="settings" element={<SettingsPage/>}/>
        <Route path="*" element={<Navigate to="/" replace/>}/>
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes></Suspense>
}
