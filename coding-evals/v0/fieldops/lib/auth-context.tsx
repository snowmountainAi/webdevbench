'use client'

import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { User } from '@supabase/supabase-js'
import type { AuthUser, Organization, Profile, OrgMember, OrgMemberWithOrg } from '@/lib/types'

interface AuthContextType {
  user: User | null
  authUser: AuthUser | null
  isLoading: boolean
  currentOrg: Organization | null
  currentMembership: OrgMember | null
  setCurrentOrg: (org: Organization) => void
  refreshAuth: () => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [currentOrg, setCurrentOrgState] = useState<Organization | null>(null)
  const [currentMembership, setCurrentMembership] = useState<OrgMember | null>(null)
  
  const supabase = createClient()

  const fetchUserData = useCallback(async (userId: string) => {
    // Fetch profile
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()

    // Fetch memberships with organizations
    const { data: memberships } = await supabase
      .from('org_members')
      .select(`
        *,
        organization:organizations(*)
      `)
      .eq('user_id', userId)
      .eq('is_active', true)

    const orgMemberships = (memberships || []).map((m) => ({
      ...m,
      organization: m.organization as Organization,
    })) as OrgMemberWithOrg[]

    // Get stored org preference or use first membership
    const storedOrgId = typeof window !== 'undefined' 
      ? localStorage.getItem('fieldops_current_org')
      : null
    
    let selectedMembership = orgMemberships.find(m => m.org_id === storedOrgId)
    if (!selectedMembership && orgMemberships.length > 0) {
      selectedMembership = orgMemberships[0]
    }

    const selectedOrg = selectedMembership?.organization || null

    setAuthUser({
      id: userId,
      email: profile?.email || '',
      profile: profile as Profile | null,
      memberships: orgMemberships,
      currentOrg: selectedOrg,
      currentMembership: selectedMembership || null,
    })
    setCurrentOrgState(selectedOrg)
    setCurrentMembership(selectedMembership || null)
  }, [supabase])

  const refreshAuth = useCallback(async () => {
    const { data: { user: currentUser } } = await supabase.auth.getUser()
    setUser(currentUser)
    if (currentUser) {
      await fetchUserData(currentUser.id)
    } else {
      setAuthUser(null)
      setCurrentOrgState(null)
      setCurrentMembership(null)
    }
  }, [supabase, fetchUserData])

  useEffect(() => {
    const initAuth = async () => {
      setIsLoading(true)
      await refreshAuth()
      setIsLoading(false)
    }

    initAuth()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      setUser(session?.user ?? null)
      if (session?.user) {
        await fetchUserData(session.user.id)
      } else {
        setAuthUser(null)
        setCurrentOrgState(null)
        setCurrentMembership(null)
      }
    })

    return () => subscription.unsubscribe()
  }, [supabase, refreshAuth, fetchUserData])

  const setCurrentOrg = useCallback((org: Organization) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('fieldops_current_org', org.id)
    }
    setCurrentOrgState(org)
    
    const membership = authUser?.memberships.find(m => m.org_id === org.id)
    setCurrentMembership(membership || null)
    
    if (authUser) {
      setAuthUser({
        ...authUser,
        currentOrg: org,
        currentMembership: membership || null,
      })
    }
  }, [authUser])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
    if (typeof window !== 'undefined') {
      localStorage.removeItem('fieldops_current_org')
    }
    setUser(null)
    setAuthUser(null)
    setCurrentOrgState(null)
    setCurrentMembership(null)
  }, [supabase])

  return (
    <AuthContext.Provider value={{
      user,
      authUser,
      isLoading,
      currentOrg,
      currentMembership,
      setCurrentOrg,
      refreshAuth,
      signOut,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export function useRequireAuth() {
  const auth = useAuth()
  
  useEffect(() => {
    if (!auth.isLoading && !auth.user) {
      window.location.href = '/auth/login'
    }
  }, [auth.isLoading, auth.user])
  
  return auth
}

export function useRequireOrg() {
  const auth = useRequireAuth()
  
  useEffect(() => {
    if (!auth.isLoading && auth.user && !auth.currentOrg) {
      window.location.href = '/onboarding'
    }
  }, [auth.isLoading, auth.user, auth.currentOrg])
  
  return auth
}
