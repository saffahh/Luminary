import { Suspense, lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";

import Loader from "./components/Loader";
import AppLayout from "./layouts/AppLayout";
import DashboardLayout from "./layouts/DashboardLayout";
import MainWrapper from "./layouts/MainWrapper";
import ProtectedRoute from "./layouts/ProtectedRoute";

// Public pages are loaded up-front; the author area is split into its own chunks
// so visitors (often on mobile data) don't download it.
import Category from "./views/core/Category";
import Detail from "./views/core/Detail";
import Index from "./views/core/Index";
import Search from "./views/core/Search";
import About from "./views/pages/About";
import Contact from "./views/pages/Contact";
import NotFound from "./views/pages/NotFound";
import CreatePassword from "./views/auth/CreatePassword";
import ForgotPassword from "./views/auth/ForgotPassword";
import Login from "./views/auth/Login";
import Logout from "./views/auth/Logout";
import Register from "./views/auth/Register";

const Dashboard = lazy(() => import("./views/dashboard/Dashboard"));
const Posts = lazy(() => import("./views/dashboard/Posts"));
const AddPost = lazy(() => import("./views/dashboard/AddPost"));
const EditPost = lazy(() => import("./views/dashboard/EditPost"));
const Comments = lazy(() => import("./views/dashboard/Comments"));
const Notifications = lazy(() => import("./views/dashboard/Notifications"));
const Profile = lazy(() => import("./views/dashboard/Profile"));
const ChatBotPage = lazy(() => import("./views/dashboard/ChatBotPage"));

function App() {
  return (
    <BrowserRouter>
      <MainWrapper>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Index />} />
            <Route path="/category/:slug/" element={<Category />} />
            <Route path="/category/" element={<Category />} />
            <Route path="/search/" element={<Search />} />
            <Route path="/post/:slug/" element={<Detail />} />
            <Route path="/about/" element={<About />} />
            <Route path="/contact/" element={<Contact />} />

            {/* Authentication */}
            <Route path="/register/" element={<Register />} />
            <Route path="/login/" element={<Login />} />
            <Route path="/logout/" element={<Logout />} />
            <Route path="/forgot-password/" element={<ForgotPassword />} />
            <Route path="/create-password/" element={<CreatePassword />} />

            {/* Author area: login required */}
            <Route element={<ProtectedRoute />}>
              <Route
                element={
                  <Suspense fallback={<Loader />}>
                    <DashboardLayout />
                  </Suspense>
                }
              >
                <Route path="/dashboard/" element={<Suspense fallback={<Loader />}><Dashboard /></Suspense>} />
                <Route path="/posts/" element={<Suspense fallback={<Loader />}><Posts /></Suspense>} />
                <Route path="/add-post/" element={<Suspense fallback={<Loader />}><AddPost /></Suspense>} />
                <Route path="/edit-post/:id/" element={<Suspense fallback={<Loader />}><EditPost /></Suspense>} />
                <Route path="/comments/" element={<Suspense fallback={<Loader />}><Comments /></Suspense>} />
                <Route path="/notifications/" element={<Suspense fallback={<Loader />}><Notifications /></Suspense>} />
                <Route path="/profile/" element={<Suspense fallback={<Loader />}><Profile /></Suspense>} />
                <Route path="/chat-bot/" element={<Suspense fallback={<Loader />}><ChatBotPage /></Suspense>} />
              </Route>
            </Route>

            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </MainWrapper>
    </BrowserRouter>
  );
}

export default App;
