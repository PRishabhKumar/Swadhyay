import {BrowserRouter, Routes, Route} from "react-router-dom"
import LandingPage from "./pages/Landing Page/LandingPage"
import Home from "./pages/Home/Home"
import SignInPage from "./pages/Authentication/SignInPage.jsx"
import SignUpPage from "./pages/Authentication/SignUpPage.jsx"
import BrowseShlokas from "./pages/BrowseShlokas/BrowseShlokas.jsx"
import Learn from "./pages/Learn/Learn.jsx"
import AddShloka from "./pages/AddShloka/AddShloka.jsx"
import RAGChat from "./pages/RAGChat/RAGChat.jsx"
import Navbar from "./components/Navbar/Navbar.jsx"
import './App.css'
import NotFound from "./pages/Not Found/NotFound.jsx"

function App() {
  return(
    <div className="app-container">    
    <BrowserRouter>
      <Navbar />
      <Routes>
      <Route path="/sign-in/*" element={<SignInPage/>}/>
      <Route path="/sign-up/*" element={<SignUpPage/>}/>
      <Route path="/" element={<LandingPage/>}/>
      <Route path="/home" element={<Home/>}/>
      <Route path="/library" element={<BrowseShlokas/>}/>
      <Route path="/learn/:id" element={<Learn/>}/>
      <Route path="/add-shloka" element={<AddShloka/>}/>
      <Route path="/ask" element={<RAGChat/>}/>
      <Route path="*" element={<NotFound/>}/>
    </Routes>
  </BrowserRouter>
    </div>
  )
}

export default App
