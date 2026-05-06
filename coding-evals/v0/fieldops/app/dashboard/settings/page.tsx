"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Building, User, Shield, Clock, Plus, Save } from "lucide-react"
import type { SlaTier } from "@/lib/types"

export default function SettingsPage() {
  const { currentOrg, membership, profile, refreshAuth } = useAuth()
  const [loading, setLoading] = useState(false)
  const [slaTiers, setSlaTiers] = useState<SlaTier[]>([])
  const [isCreateSlaOpen, setIsCreateSlaOpen] = useState(false)
  
  // Form states
  const [orgName, setOrgName] = useState("")
  const [fullName, setFullName] = useState("")
  const [phone, setPhone] = useState("")
  
  const supabase = createClient()
  const isAdmin = membership?.role === "org_admin"

  useEffect(() => {
    if (currentOrg) {
      setOrgName(currentOrg.name)
      fetchSlaTiers()
    }
    if (profile) {
      setFullName(profile.full_name || "")
      setPhone(profile.phone || "")
    }
  }, [currentOrg, profile])

  async function fetchSlaTiers() {
    if (!currentOrg) return
    const { data } = await supabase
      .from("sla_tiers")
      .select("*")
      .eq("org_id", currentOrg.id)
      .order("priority", { ascending: true })
    
    if (data) setSlaTiers(data)
  }

  async function updateOrg(e: React.FormEvent) {
    e.preventDefault()
    if (!isAdmin || !currentOrg) return
    setLoading(true)

    await supabase
      .from("organizations")
      .update({ name: orgName })
      .eq("id", currentOrg.id)

    refreshAuth()
    setLoading(false)
  }

  async function updateProfile(e: React.FormEvent) {
    e.preventDefault()
    if (!profile) return
    setLoading(true)

    await supabase
      .from("profiles")
      .update({ full_name: fullName, phone })
      .eq("id", profile.id)

    refreshAuth()
    setLoading(false)
  }

  async function createSlaTier(formData: FormData) {
    if (!isAdmin || !currentOrg) return

    const name = formData.get("name") as string
    const responseHours = parseInt(formData.get("response_hours") as string)
    const resolutionHours = parseInt(formData.get("resolution_hours") as string)
    const priority = parseInt(formData.get("priority") as string)

    await supabase.from("sla_tiers").insert({
      org_id: currentOrg.id,
      name,
      response_hours: responseHours,
      resolution_hours: resolutionHours,
      priority,
    })

    setIsCreateSlaOpen(false)
    fetchSlaTiers()
  }

  async function deleteSlaTier(id: string) {
    if (!isAdmin) return
    await supabase.from("sla_tiers").delete().eq("id", id)
    fetchSlaTiers()
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Manage your organization and account settings</p>
      </div>

      <Tabs defaultValue="organization" className="space-y-6">
        <TabsList>
          <TabsTrigger value="organization" className="flex items-center gap-2">
            <Building className="h-4 w-4" />
            Organization
          </TabsTrigger>
          <TabsTrigger value="profile" className="flex items-center gap-2">
            <User className="h-4 w-4" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="sla" className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            SLA Tiers
          </TabsTrigger>
        </TabsList>

        {/* Organization Settings */}
        <TabsContent value="organization">
          <Card>
            <CardHeader>
              <CardTitle>Organization Settings</CardTitle>
              <CardDescription>
                Manage your organization details
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={updateOrg} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="orgName">Organization Name</Label>
                  <Input
                    id="orgName"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    disabled={!isAdmin}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Organization Code</Label>
                  <div className="flex gap-2">
                    <Input
                      value={currentOrg?.slug || ""}
                      readOnly
                      className="font-mono bg-muted"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => navigator.clipboard.writeText(currentOrg?.slug || "")}
                    >
                      Copy
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Share this code with team members to let them join your organization
                  </p>
                </div>
                {isAdmin && (
                  <Button type="submit" disabled={loading}>
                    <Save className="mr-2 h-4 w-4" />
                    {loading ? "Saving..." : "Save Changes"}
                  </Button>
                )}
                {!isAdmin && (
                  <p className="text-sm text-muted-foreground">
                    Only organization admins can modify these settings
                  </p>
                )}
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Profile Settings */}
        <TabsContent value="profile">
          <Card>
            <CardHeader>
              <CardTitle>Profile Settings</CardTitle>
              <CardDescription>
                Update your personal information
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={updateProfile} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    value={profile?.email || ""}
                    readOnly
                    className="bg-muted"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input
                    id="fullName"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone</Label>
                  <Input
                    id="phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (555) 123-4567"
                  />
                </div>
                <Separator />
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">
                    Role: <strong className="capitalize">{membership?.role?.replace("_", " ")}</strong>
                  </span>
                </div>
                <Button type="submit" disabled={loading}>
                  <Save className="mr-2 h-4 w-4" />
                  {loading ? "Saving..." : "Save Changes"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* SLA Tiers */}
        <TabsContent value="sla">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>SLA Tiers</CardTitle>
                <CardDescription>
                  Configure service level agreements for tickets
                </CardDescription>
              </div>
              {isAdmin && (
                <Dialog open={isCreateSlaOpen} onOpenChange={setIsCreateSlaOpen}>
                  <DialogTrigger asChild>
                    <Button>
                      <Plus className="mr-2 h-4 w-4" />
                      Add Tier
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Create SLA Tier</DialogTitle>
                    </DialogHeader>
                    <form action={createSlaTier} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="name">Tier Name</Label>
                        <Input
                          id="name"
                          name="name"
                          placeholder="e.g., Standard, Premium, Emergency"
                          required
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="response_hours">Response Time (hours)</Label>
                          <Input
                            id="response_hours"
                            name="response_hours"
                            type="number"
                            min="1"
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="resolution_hours">Resolution Time (hours)</Label>
                          <Input
                            id="resolution_hours"
                            name="resolution_hours"
                            type="number"
                            min="1"
                            required
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="priority">Priority (lower = higher priority)</Label>
                        <Input
                          id="priority"
                          name="priority"
                          type="number"
                          min="0"
                          defaultValue="0"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setIsCreateSlaOpen(false)}>
                          Cancel
                        </Button>
                        <Button type="submit">Create Tier</Button>
                      </div>
                    </form>
                  </DialogContent>
                </Dialog>
              )}
            </CardHeader>
            <CardContent>
              {slaTiers.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No SLA tiers configured. Create one to start tracking service level agreements.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Response Time</TableHead>
                      <TableHead>Resolution Time</TableHead>
                      <TableHead>Priority</TableHead>
                      {isAdmin && <TableHead className="text-right">Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {slaTiers.map((tier) => (
                      <TableRow key={tier.id}>
                        <TableCell className="font-medium">{tier.name}</TableCell>
                        <TableCell>{tier.response_hours}h</TableCell>
                        <TableCell>{tier.resolution_hours}h</TableCell>
                        <TableCell>{tier.priority}</TableCell>
                        {isAdmin && (
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive"
                              onClick={() => deleteSlaTier(tier.id)}
                            >
                              Delete
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
