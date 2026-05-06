'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth/auth-context'
import { useTranslations } from '@/lib/i18n/use-translations'
import { createClient } from '@/lib/supabase/client'
import { DashboardHeader } from '@/components/dashboard/header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Branch, Batch, Role } from '@/lib/types/database'
import { formatDate } from '@/lib/utils/date'
import { Megaphone, Plus, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

interface AnnouncementWithDetails {
  id: string
  title: string
  content: string
  target_roles: Role[]
  created_at: string
  branches: { name: string } | null
  batches: { name: string } | null
  creator: { full_name: string }
}

const ROLES: Role[] = ['admin', 'teacher', 'student', 'parent']

export default function AnnouncementsPage() {
  const { profile, user } = useAuth()
  const { t } = useTranslations(profile?.preferred_language || 'en')
  const supabase = createClient()

  const [announcements, setAnnouncements] = useState<AnnouncementWithDetails[]>([])
  const [branches, setBranches] = useState<Branch[]>([])
  const [batches, setBatches] = useState<Batch[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  // Form state
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [branchId, setBranchId] = useState<string>('')
  const [batchId, setBatchId] = useState<string>('')
  const [targetRoles, setTargetRoles] = useState<Role[]>(['student', 'parent'])

  const fetchData = async () => {
    const [announcementsRes, branchesRes, batchesRes] = await Promise.all([
      supabase
        .from('announcements')
        .select(`
          id, title, content, target_roles, created_at,
          branches(name),
          batches(name),
          creator:profiles!announcements_created_by_fkey(full_name)
        `)
        .order('created_at', { ascending: false }),
      supabase.from('branches').select('*').order('name'),
      supabase.from('batches').select('*').order('name'),
    ])

    if (announcementsRes.error) {
      console.error('[v0] Error fetching announcements:', announcementsRes.error)
    } else {
      setAnnouncements(announcementsRes.data as unknown as AnnouncementWithDetails[] || [])
    }

    if (!branchesRes.error) setBranches(branchesRes.data || [])
    if (!batchesRes.error) setBatches(batchesRes.data || [])

    setLoading(false)
  }

  useEffect(() => {
    fetchData()
  }, [])

  const handleRoleToggle = (role: Role) => {
    setTargetRoles(prev =>
      prev.includes(role)
        ? prev.filter(r => r !== role)
        : [...prev, role]
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || targetRoles.length === 0) return

    setSaving(true)

    const { error } = await supabase
      .from('announcements')
      .insert({
        title,
        content,
        branch_id: branchId || null,
        batch_id: batchId || null,
        target_roles: targetRoles,
        created_by: user.id,
      })

    if (error) {
      toast.error('Failed to create announcement')
      console.error('[v0] Error creating announcement:', error)
    } else {
      toast.success('Announcement created successfully')
      setTitle('')
      setContent('')
      setBranchId('')
      setBatchId('')
      setTargetRoles(['student', 'parent'])
      setDialogOpen(false)
      fetchData()
    }

    setSaving(false)
  }

  return (
    <>
      <DashboardHeader title={t('nav.announcements')} />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Megaphone className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-semibold">{t('announcements.title')}</h2>
                <p className="text-sm text-muted-foreground">
                  Create and manage announcements
                </p>
              </div>
            </div>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  {t('announcements.createAnnouncement')}
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>{t('announcements.createAnnouncement')}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="title">Title *</Label>
                    <Input
                      id="title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Announcement title"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="content">Content *</Label>
                    <Textarea
                      id="content"
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      placeholder="Write your announcement..."
                      rows={4}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Branch (Optional)</Label>
                      <Select value={branchId} onValueChange={setBranchId}>
                        <SelectTrigger>
                          <SelectValue placeholder={t('announcements.allBranches')} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="">{t('announcements.allBranches')}</SelectItem>
                          {branches.map((branch) => (
                            <SelectItem key={branch.id} value={branch.id}>
                              {branch.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Batch (Optional)</Label>
                      <Select value={batchId} onValueChange={setBatchId}>
                        <SelectTrigger>
                          <SelectValue placeholder="All Batches" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="">All Batches</SelectItem>
                          {batches.map((batch) => (
                            <SelectItem key={batch.id} value={batch.id}>
                              {batch.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>{t('announcements.targetAudience')} *</Label>
                    <div className="flex flex-wrap gap-4">
                      {ROLES.map((role) => (
                        <div key={role} className="flex items-center gap-2">
                          <Checkbox
                            id={role}
                            checked={targetRoles.includes(role)}
                            onCheckedChange={() => handleRoleToggle(role)}
                          />
                          <label htmlFor={role} className="text-sm capitalize cursor-pointer">
                            {t(`roles.${role}` as never)}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setDialogOpen(false)}
                    >
                      {t('common.cancel')}
                    </Button>
                    <Button type="submit" disabled={saving || targetRoles.length === 0}>
                      {saving ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Creating...
                        </>
                      ) : (
                        'Create'
                      )}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          {/* Announcements List */}
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : announcements.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                {t('announcements.noAnnouncements')}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {announcements.map((announcement) => (
                <Card key={announcement.id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-lg">{announcement.title}</CardTitle>
                        <p className="text-sm text-muted-foreground mt-1">
                          by {announcement.creator?.full_name} • {formatDate(announcement.created_at)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {announcement.target_roles.map((role) => (
                          <Badge key={role} variant="secondary" className="text-xs capitalize">
                            {role}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm whitespace-pre-wrap">{announcement.content}</p>
                    {(announcement.branches || announcement.batches) && (
                      <div className="flex gap-2 mt-3">
                        {announcement.branches && (
                          <Badge variant="outline">{announcement.branches.name}</Badge>
                        )}
                        {announcement.batches && (
                          <Badge variant="outline">{announcement.batches.name}</Badge>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  )
}
