import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence, MotionConfig } from "motion/react";
import LandingPage from "./pages/Landing Page/LandingPage";
import Home from "./pages/Home/Home";
import SignInPage from "./pages/Authentication/SignInPage.jsx";
import SignUpPage from "./pages/Authentication/SignUpPage.jsx";
import BrowseShlokas from "./pages/BrowseShlokas/BrowseShlokas.jsx";
import Learn from "./pages/Learn/Learn.jsx";
import AddShloka from "./pages/AddShloka/AddShloka.jsx";
import RAGChat from "./pages/RAGChat/RAGChat.jsx";
import Navbar from "./components/Navbar/Navbar.jsx";
import NotFound from "./pages/Not Found/NotFound.jsx";
import {
  PageTransition,
  RouteProgressBar,
} from "./components/PageTransition/PageTransition.jsx";
import {
  getRouteKey,
  useRouteDirection,
} from "./components/PageTransition/routeUtils.js";
import "./components/PageTransition/PageTransition.css";
import "./App.css";

function AnimatedRoutes() {
  const location = useLocation();
  const routeKey = getRouteKey(location.pathname);
  const direction = useRouteDirection(location.pathname);

  return (
    <main className="route-stage-shell">
      <RouteProgressBar routeKey={routeKey} />
      <AnimatePresence mode="popLayout" custom={direction} initial={false}>
        <PageTransition key={routeKey} direction={direction}>
          <Routes location={location}>
            <Route path="/sign-in/*" element={<SignInPage />} />
            <Route path="/sign-up/*" element={<SignUpPage />} />
            <Route path="/" element={<LandingPage />} />
            <Route path="/home" element={<Home />} />
            <Route path="/library" element={<BrowseShlokas />} />
            <Route path="/learn/:id" element={<Learn />} />
            <Route path="/add-shloka" element={<AddShloka />} />
            <Route path="/ask" element={<RAGChat />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </PageTransition>
      </AnimatePresence>
    </main>
  );
}

function App() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="app-container">
        <BrowserRouter>
          <Navbar />
          <AnimatedRoutes />
        </BrowserRouter>
      </div>
    </MotionConfig>
  );
}

export default App;
