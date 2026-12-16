"use client"

import { createContext, useCallback, useContext, useRef } from "react"

type GuardFn = (action: () => void) => void

type NavigationGuardContextValue = {
  registerGuard: (guard: GuardFn | null) => void
  guardedNavigate: (action: () => void) => void
}

const NavigationGuardContext =
  createContext<NavigationGuardContextValue | null>(null)

export function NavigationGuardProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const guardRef = useRef<GuardFn | null>(null)

  const registerGuard = useCallback((guard: GuardFn | null) => {
    guardRef.current = guard
  }, [])

  const guardedNavigate = useCallback((action: () => void) => {
    if (guardRef.current) {
      guardRef.current(action)
    } else {
      action()
    }
  }, [])

  return (
    <NavigationGuardContext.Provider value={{ registerGuard, guardedNavigate }}>
      {children}
    </NavigationGuardContext.Provider>
  )
}

export function useNavigationGuardContext() {
  return useContext(NavigationGuardContext)
}
