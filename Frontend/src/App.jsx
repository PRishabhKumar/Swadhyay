import {BrowserRouter, Routes, Route, Router} from "react-router-dom"
import LandingPage from "./pages/Landing Page/LandingPage"
import Home from "./pages/Home/Home"
import SignInPage from "./pages/Authentication/SignInPage.jsx"
import SignUpPage from "./pages/Authentication/SignUpPage.jsx"
import './App.css'
import NotFound from "./pages/Not Found/NotFound.jsx"

function App() {
  return(
    <>    
    <BrowserRouter>
    <Routes>
      <Route path="/sign-in/*" element={<SignInPage/>}/>
      <Route path="/sign-up/*" element={<SignUpPage/>}/>
      <Route path="/" element={<LandingPage/>}/>
      <Route path="/home" element={<Home/>}/>
      <Route path="*" element={<NotFound/>}/>
    </Routes>
  </BrowserRouter>
    </>
  )
}

export default App
