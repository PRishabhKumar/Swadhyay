import { useAuth } from "@clerk/clerk-react";
import { Navigate } from "react-router-dom";

function ProtectedRoute({children}) {
    const {isSignedIn, isLoaded} = useAuth()
    if(!isLoaded){
        return(
            <div className="loadingDiv">Loading.....</div>
        )
    }
    if(!isSignedIn){
        return(
            <Navigate to="/sign-in"/>
        )
    }
    return children; // if everything in fine, then we return the component that we want
}

export default ProtectedRoute;