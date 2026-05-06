"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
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
import { Label } from "@/components/ui/label"
import { Plus, Search, Users, Shield, Wrench, Headphones } from "lucide-react"
import type { OrgMember, Profile } from "@/lib/types"

type MemberWithProfile = OrgMember & {
  profile: Profile
}

export default function TeamPage() {
  const { currentOrg, membership } = useAuth()
  const [members, setMembers] = useState<MemberWithProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [roleFilter, setRoleFilter] = useState<string>("all")
  const [isInviteOpen, setIsInviteOpen] = useState(false)
  const [inviting, setInviting] = useState(false)
  const supabase = createClient()

  const isAdmin = membership?.role === "org_admin"

  useEffect(() => {
    if (currentOrg?.id) {
      fetchMembers()
    }
  }, [currentOrg?.id])

  async function fetchMembers() {
    const { data } = await supabase
      .from("org_members")
      .select(`
        *,
        profile:profiles(id, email, full_name, avatar_url, phone)
      `)
      .eq("org_id", currentOrg!.id)
      .order("created_at", { ascending: true })
    
    if (data) setMembers(data as MemberWithProfile[])
    setLoading(false)
  }

  async function updateMemberRole(memberId: string, role: string) {
    if (!isAdmin) return

    await supabase
      .from("org_members")
      .update({ role })
      .eq("id", memberId)

    fetchMembers()
  }

  async function toggleMemberStatus(memberId: string, isActive: boolean) {
    if (!isAdmin) return

    await supabase
      .from("org_members")
      .update({ is_active: isActive })
      .eq("id", memberId)

    fetchMembers()
  }

  const filteredMembers = members.filter(member => {
    const matchesSearch = 
      member.profile?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      member.profile?.email?.toLowerCase().includes(searchQuery.toLowerCase())
    
    const matchesRole = roleFilter === "all" || member.role === roleFilter
    
    return matchesSearch && matchesRole
  })

  const stats = {
    total: members.length,
    admins: members.filter(m => m.role === "org_admin").length,
    dispatchers: members.filter(m => m.role === "dispatcher").length,
    technicians: members.filter(m => m.role === "technician").length,
    active: members.filter(m => m.is_active).length,
  }

  const getRoleBadge = (role: string) => {
    const config: Record<string, { icon: React.ReactNode; className: string; label: string }> = {
      org_admin: {
        icon: <Shield className="h-3 w-3" />,
        className: "bg-primary/10 text-primary",
        label: "Admin",
      },
      dispatcher: {
        icon: <Headphones className="h-3 w-3" />,
        className: "bg-accent/10 text-accent-foreground",
        label: "Dispatcher",
      },
      technician: {
        icon: <Wrench className="h-3 w-3" />,
        className: "bg-muted text-muted-foreground",
        label: "Technician",
      },
    }
    const { icon, className, label } = config[role] || config.technician
    return (
      <Badge className={`${className} flex items-center gap-1`}>
        {icon}
        {label}
      </Badge>
    )
  }

  const getInitials = (name?: string, email?: string) => {
    if (name) {
      return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
    }
    return email?.slice(0, 2).toUpperCase() || "?"
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Team</h1>
          <p className="text-muted-foreground">Manage your organization members</p>
        </div>
        {isAdmin && (
          <Dialog open={isInviteOpen} onOpenChange={setIsInviteOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Invite Member
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Invite Team Member</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <p className="text-sm text-muted-foreground">
                  To invite a new team member, share this organization code with them. 
                  They can use it during signup or in their account settings to join your organization.
                </p>
                <div className="space-y-2">
                  <Label>Organization Code</Label>
                  <div className="flex gap-2">
                    <Input
                      value={currentOrg?.slug || ""}
                      readOnly
                      className="font-mono"
                    />
                    <Button
                      variant="outline"
                      onClick={() => navigator.clipboard.writeText(currentOrg?.slug || "")}
                    >
                      Copy
                    </Button>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  New members will need to create an account and enter this code to join.
                  You can then assign them a role from this page.
                </p>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Members</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
            <p className="text-xs text-muted-foreground">{stats.active} active</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Admins</CardTitle>
            <Shield className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.admins}</div>
            <p className="text-xs text-muted-foreground">Full access</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Dispatchers</CardTitle>
            <Headphones className="h-4 w-4 text-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.dispatchers}</div>
            <p className="text-xs text-muted-foreground">Scheduling access</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Technicians</CardTitle>
            <Wrench className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.technicians}</div>
            <p className="text-xs text-muted-foreground">Field workers</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search members..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="All roles" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            <SelectItem value="org_admin">Admin</SelectItem>
            <SelectItem value="dispatcher">Dispatcher</SelectItem>
            <SelectItem value="technician">Technician</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Members Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Skills</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Joined</TableHead>
                {isAdmin && <TableHead className="text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredMembers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={isAdmin ? 6 : 5} className="text-center py-8 text-muted-foreground">
                    No team members found
                  </TableCell>
                </TableRow>
              ) : (
                filteredMembers.map((member) => (
                  <TableRow key={member.id} className={!member.is_active ? "opacity-50" : ""}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar>
                          <AvatarImage src={member.profile?.avatar_url || undefined} />
                          <AvatarFallback>
                            {getInitials(member.profile?.full_name, member.profile?.email)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium">{member.profile?.full_name || "Unnamed"}</p>
                          <p className="text-sm text-muted-foreground">{member.profile?.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{getRoleBadge(member.role)}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {member.skills?.slice(0, 3).map((skill, i) => (
                          <Badge key={i} variant="outline" className="text-xs">
                            {skill}
                          </Badge>
                        ))}
                        {(member.skills?.length || 0) > 3 && (
                          <Badge variant="outline" className="text-xs">
                            +{member.skills!.length - 3}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={member.is_active ? "default" : "secondary"}>
                        {member.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {new Date(member.created_at).toLocaleDateString()}
                    </TableCell>
                    {isAdmin && (
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Select
                            value={member.role}
                            onValueChange={(role) => updateMemberRole(member.id, role)}
                          >
                            <SelectTrigger className="w-32">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="org_admin">Admin</SelectItem>
                              <SelectItem value="dispatcher">Dispatcher</SelectItem>
                              <SelectItem value="technician">Technician</SelectItem>
                            </SelectContent>
                          </Select>
                          <Button
                            size="sm"
                            variant={member.is_active ? "outline" : "default"}
                            onClick={() => toggleMemberStatus(member.id, !member.is_active)}
                          >
                            {member.is_active ? "Deactivate" : "Activate"}
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
