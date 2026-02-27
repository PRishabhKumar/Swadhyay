import { useAuth } from "@clerk/clerk-react";
function AuthenticatedAPI() {
    const {getToken} = useAuth()
    const authenticatedFetch = async(endpoint, options={})=>{
        const token = await getToken()
        const base_url = "http://localhost:8000"
    }
    return fetch(`${base_url}${endpoint}`, {
        ...options,
        headers: {
            ...options.headers,
            Authorization: `Bearer ${token}`,
            "Content-Type":"application/json"
        }
    })
    return {authenticatedFetch}
}

export default AuthenticatedAPI;