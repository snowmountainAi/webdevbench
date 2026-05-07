'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Wrench, AlertCircle, Loader2, Building2 } from 'lucide-react'

export default function OnboardingPage() {
  const [orgName, setOrgName] = useState('')
  const [orgSlug, setOrgSlug] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true)
  const [hasOrg, setHasOrg] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/auth/login')
        return
      }

      // Check if user already has an organization
      const { data: memberships } = await supabase
        .from('org_members')
        .select('org_id')
        .eq('user_id', user.id)
        .eq('is_active', true)

      if (memberships && memberships.length > 0) {
        setHasOrg(true)
        router.push('/dashboard')
        return
      }

      setIsCheckingAuth(false)
    }

    checkAuth()
  }, [supabase, router])

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  }

  const handleOrgNameChange = (value: string) => {
    setOrgName(value)
    setOrgSlug(generateSlug(value))
  }

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsLoading(true)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setError('You must be logged in to create an organization')
      setIsLoading(false)
      return
    }

    // Create organization
    const { data: org, error: orgError } = await supabase
      .from('organizations')
      .insert({
        name: orgName,
        slug: orgSlug,
      })
      .select()
      .single()

    if (orgError) {
      if (orgError.code === '23505') {
        setError('An organization with this URL already exists. Please choose a different name.')
      } else {
        setError(orgError.message)
      }
      setIsLoading(false)
      return
    }

    // Add current user as org admin
    const { error: memberError } = await supabase
      .from('org_members')
      .insert({
        org_id: org.id,
        user_id: user.id,
        role: 'org_admin',
        is_active: true,
      })

    if (memberError) {
      setError(memberError.message)
      setIsLoading(false)
      return
    }

    // Create default SLA tiers
    await supabase.from('sla_tiers').insert([
      { org_id: org.id, name: 'Standard', response_hours: 24, resolution_hours: 72, priority: 0, is_default: true },
      { org_id: org.id, name: 'Priority', response_hours: 8, resolution_hours: 24, priority: 1 },
      { org_id: org.id, name: 'Emergency', response_hours: 2, resolution_hours: 8, priority: 2 },
    ])

    // Store org preference
    localStorage.setItem('fieldops_current_org', org.id)
    
    router.push('/dashboard')
    router.refresh()
  }

  if (isCheckingAuth || hasOrg) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-lg">
        <div className="flex flex-col items-center mb-8">
          <div className="flex items-center gap-2 mb-2">
            <div className="p-2 bg-primary rounded-lg">
              <Wrench className="h-6 w-6 text-primary-foreground" />
            </div>
            <span className="text-2xl font-bold text-foreground">FieldOps Pro</span>
          </div>
          <p className="text-muted-foreground text-sm">Set up your organization</p>
        </div>

        <Tabs defaultValue="create" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="create">Create Organization</TabsTrigger>
            <TabsTrigger value="join" disabled>Join Organization</TabsTrigger>
          </TabsList>

          <TabsContent value="create">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-5 w-5" />
                  Create your organization
                </CardTitle>
                <CardDescription>
                  Set up your company to start managing field service operations
                </CardDescription>
              </CardHeader>
              <form onSubmit={handleCreateOrg}>
                <CardContent className="space-y-4">
                  {error && (
                    <Alert variant="destructive">
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>{error}</AlertDescription>
                    </Alert>
                  )}
                  <div className="space-y-2">
                    <Label htmlFor="orgName">Organization Name</Label>
                    <Input
                      id="orgName"
                      type="text"
                      placeholder="Acme HVAC Services"
                      value={orgName}
                      onChange={(e) => handleOrgNameChange(e.target.value)}
                      required
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="orgSlug">Organization URL</Label>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">fieldops.pro/</span>
                      <Input
                        id="orgSlug"
                        type="text"
                        placeholder="acme-hvac"
                        value={orgSlug}
                        onChange={(e) => setOrgSlug(e.target.value)}
                        required
                        disabled={isLoading}
                        pattern="[a-z0-9-]+"
                        className="flex-1"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Only lowercase letters, numbers, and hyphens
                    </p>
                  </div>
                  <Button type="submit" className="w-full" disabled={isLoading}>
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Creating organization...
                      </>
                    ) : (
                      'Create Organization'
                    )}
                  </Button>
                </CardContent>
              </form>
            </Card>
          </TabsContent>

          <TabsContent value="join">
            <Card>
              <CardHeader>
                <CardTitle>Join an organization</CardTitle>
                <CardDescription>
                  Enter an invite code to join an existing organization
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground text-center py-8">
                  Invite system coming soon. Ask your admin to add you directly.
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
