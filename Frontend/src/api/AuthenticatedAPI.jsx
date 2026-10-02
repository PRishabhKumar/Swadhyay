import { useAuth } from "@clerk/clerk-react";
import baseUrl from "../../env";

export function useAuthenticatedFetch() {
    const { getToken } = useAuth();

    const authenticatedFetch = async (endpoint, options = {}) => {
        const token = await getToken();
        const headers = {
            "Content-Type": "application/json",
            ...options.headers,
        };

        if (token) {
            headers["Authorization"] = `Bearer ${token}`;
        }

        return fetch(`${baseUrl}${endpoint}`, {
            ...options,
            headers,
        });
    };

    return { authenticatedFetch };
}

export default useAuthenticatedFetch;