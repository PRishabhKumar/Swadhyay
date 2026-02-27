import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import {ClerkProvider} from "@clerk/clerk-react"

const clerk_key = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

// check if the key exists

if(!clerk_key){
  throw new Error("Clerk API key was not found")
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ClerkProvider publishableKey={clerk_key}>
      <App />
    </ClerkProvider>
  </StrictMode>,
)
