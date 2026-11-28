import React, { createContext, useState } from 'react'

export const UserContext = createContext()
export const UserProvider = ({children})=>{
    const [user,setUser]=useState(() => {
        try {
            localStorage.removeItem("user");
            const storedUser = sessionStorage.getItem("user");
            return storedUser ? JSON.parse(storedUser) : null;
        } catch {
            sessionStorage.removeItem("user");
            return null;
        }
    })
    return(
        <UserContext.Provider value={{user,setUser}}>
            {children}
        </UserContext.Provider>
    )
}