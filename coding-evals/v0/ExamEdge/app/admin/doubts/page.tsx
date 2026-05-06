'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth/auth-context'
import { useTranslations } from '@/lib/i18n/use-translations'
import { createClient } from '@/lib/supabase/client'
import { DashboardHeader } from '@/components/dashboard/header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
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
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { formatDate } from '@/lib/utils/date'
import { HelpCircle, Loader2, MessageSquare, CheckCircle } from 'lucide-react'
import { toast } from 'sonner'

interface DoubtWithDetails {
  id: string
  subject: string
  question: string
  answer: string | null
  status: 'open' | 'answered'
  created_at: string
  answered_at: string | null
  students: {
    profiles: { full_name: string }
    batches: { name: string }
  }
  answerer: { full_name: string } | null
}

export default function DoubtsPage() {
  const { profile, user } = useAuth()
  const { t } = useTranslations(profile?.preferred_language || 'en')
  const supabase = createClient()

  const [doubts, setDoubts] = useState<DoubtWithDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [answerDialogOpen, setAnswerDialogOpen] = useState(false)
  const [selectedDoubt, setSelectedDoubt] = useState<DoubtWithDetails | null>(null)
  const [answer, setAnswer] = useState('')
  const [saving, setSaving] = useState(false)

  const fetchData = async () => {
    const { data, error } = await supabase
      .from('doubts')
      .select(`
        id, subject, question, answer, status, created_at, answered_at,
        students(
          profiles!students_profile_id_fkey(full_name),
          batches(name)
        ),
        answerer:profiles!doubts_answered_by_fkey(full_name)
      `)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('[v0] Error fetching doubts:', error)
    } else {
      setDoubts(data as unknown as DoubtWithDetails[] || [])
    }

    setLoading(false)
  }

  useEffect(() => {
    fetchData()
  }, [])

  const openAnswerDialog = (doubt: DoubtWithDetails) => {
    setSelectedDoubt(doubt)
    setAnswer(doubt.answer || '')
    setAnswerDialogOpen(true)
  }

  const submitAnswer = async () => {
    if (!selectedDoubt || !answer.trim() || !user) return

    setSaving(true)

    const { error } = await supabase
      .from('doubts')
      .update({
        answer: answer.trim(),
        answered_by: user.id,
        answered_at: new Date().toISOString(),
        status: 'answered',
      })
      .eq('id', selectedDoubt.id)

    if (error) {
      toast.error('Failed to submit answer')
      console.error('[v0] Error submitting answer:', error)
    } else {
      toast.success('Answer submitted successfully')
      setAnswerDialogOpen(false)
      fetchData()
    }

    setSaving(false)
  }

  const filteredDoubts = doubts.filter(doubt => {
    return statusFilter === 'all' || doubt.status === statusFilter
  })

  const openCount = doubts.filter(d => d.status === 'open').length

  return (
    <>
      <DashboardHeader title={t('nav.doubts')} />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <HelpCircle className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-semibold">{t('doubts.title')}</h2>
                <p className="text-sm text-muted-foreground">
                  Answer student questions
                </p>
              </div>
            </div>
            {openCount > 0 && (
              <Badge variant="destructive" className="text-sm">
                {openCount} {t('doubts.open')}
              </Badge>
            )}
          </div>

          {/* Filter */}
          <div className="flex gap-4">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Doubts</SelectItem>
                <SelectItem value="open">{t('doubts.open')}</SelectItem>
                <SelectItem value="answered">{t('doubts.answered')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Doubts List */}
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredDoubts.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                {t('doubts.noDoubts')}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {filteredDoubts.map((doubt) => (
                <Card key={doubt.id} className={doubt.status === 'open' ? 'border-warning' : ''}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant="outline">{doubt.subject}</Badge>
                          <Badge
                            variant={doubt.status === 'open' ? 'destructive' : 'default'}
                            className={doubt.status === 'answered' ? 'bg-success text-success-foreground' : ''}
                          >
                            {doubt.status === 'open' ? t('doubts.open') : t('doubts.answered')}
                          </Badge>
                        </div>
                        <CardTitle className="text-base">
                          {doubt.students?.profiles?.full_name}
                          <span className="font-normal text-muted-foreground text-sm ml-2">
                            ({doubt.students?.batches?.name})
                          </span>
                        </CardTitle>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {formatDate(doubt.created_at)}
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Question */}
                    <div className="p-4 bg-muted/50 rounded-lg">
                      <p className="text-sm font-medium mb-1">{t('doubts.question')}:</p>
                      <p className="text-sm">{doubt.question}</p>
                    </div>

                    {/* Answer */}
                    {doubt.answer && (
                      <div className="p-4 bg-success/10 rounded-lg">
                        <div className="flex items-center gap-2 mb-1">
                          <CheckCircle className="h-4 w-4 text-success" />
                          <p className="text-sm font-medium">{t('doubts.answer')}:</p>
                        </div>
                        <p className="text-sm">{doubt.answer}</p>
                        {doubt.answerer && (
                          <p className="text-xs text-muted-foreground mt-2">
                            Answered by {doubt.answerer.full_name} on {formatDate(doubt.answered_at!)}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Answer Button */}
                    {doubt.status === 'open' && (
                      <Button
                        onClick={() => openAnswerDialog(doubt)}
                        className="w-full"
                      >
                        <MessageSquare className="h-4 w-4 mr-2" />
                        {t('doubts.answerDoubt')}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Answer Dialog */}
          <Dialog open={answerDialogOpen} onOpenChange={setAnswerDialogOpen}>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{t('doubts.answerDoubt')}</DialogTitle>
              </DialogHeader>
              {selectedDoubt && (
                <div className="space-y-4">
                  <div className="p-4 bg-muted rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant="outline">{selectedDoubt.subject}</Badge>
                      <span className="text-sm text-muted-foreground">
                        by {selectedDoubt.students?.profiles?.full_name}
                      </span>
                    </div>
                    <p className="text-sm font-medium">{t('doubts.question')}:</p>
                    <p className="text-sm mt-1">{selectedDoubt.question}</p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Your Answer</label>
                    <Textarea
                      value={answer}
                      onChange={(e) => setAnswer(e.target.value)}
                      placeholder="Type your answer here..."
                      rows={5}
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => setAnswerDialogOpen(false)}
                    >
                      {t('common.cancel')}
                    </Button>
                    <Button onClick={submitAnswer} disabled={saving || !answer.trim()}>
                      {saving ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Submitting...
                        </>
                      ) : (
                        t('common.submit')
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </div>
      </main>
    </>
  )
}
