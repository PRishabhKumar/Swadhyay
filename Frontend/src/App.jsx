import {BrowserRouter, Routes, Route, Router} from "react-router-dom"
import Authentication from "./pages/Authentication/Authentication"
import LandingPage from "./pages/Landing Page/LandingPage"
import Home from "./pages/Home/Home"

import './App.css'

function App() {
  return(
    <BrowserRouter>
    <Routes>
      <Route path="/auth" element={<Authentication/>}/>
      <Route path="/" element={<LandingPage/>}/>
      <Route path="/home" element={<Home/>}/>
    </Routes>
  </BrowserRouter>  
  )
}

export default App
