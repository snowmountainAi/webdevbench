"use client"

import { useState, useEffect, use } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { ArrowLeft, Clock, CheckCircle, Star, MessageSquare, Send } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"

type TicketDetail = {
  id: string
  ticket_number: string
  title: string
  description: string | null
  status: string
  priority: string
  location_address: string | null
  scheduled_start: string | null
  scheduled_end: string | null
  actual_start: string | null
  actual_end: string | null
  created_at: string
}

type Comment = {
  id: string
  content: string
  is_internal: boolean
  created_at: string
  author: { full_name: string | null; email: string }
}

type Rating = {
  id: string
  rating: number
  feedback: string | null
}

export default function PortalTicketDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params)
  const router = useRouter()
  const [ticket, setTicket] = useState<TicketDetail | null>(null)
  const [comments, setComments] = useState<Comment[]>([])
  const [rating, setRating] = useState<Rating | null>(null)
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<{ id: string } | null>(null)
  const [newComment, setNewComment] = useState("")
  const [submittingComment, setSubmittingComment] = useState(false)
  const [newRating, setNewRating] = useState(0)
  const [newFeedback, setNewFeedback] = useState("")
  const [submittingRating, setSubmittingRating] = useState(false)
  const [hoverRating, setHoverRating] = useState(0)
  const supabase = createClient()

  useEffect(() => {
    checkAuthAndFetch()
  }, [resolvedParams.id])

  async function checkAuthAndFetch() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.push("/portal")
      return
    }
    setUser(user)

    // Verify client portal access
    const { data: access } = await supabase
      .from("client_portal_access")
      .select("client_id")
      .eq("user_id", user.id)
      .single()

    if (!access) {
      router.push("/portal")
      return
    }

    // Fetch ticket
    const { data: ticketData } = await supabase
      .from("tickets")
      .select("*")
      .eq("id", resolvedParams.id)
      .eq("client_id", access.client_id)
      .single()

    if (!ticketData) {
      router.push("/portal")
      return
    }

    setTicket(ticketData)

    // Fetch comments (non-internal only)
    const { data: commentsData } = await supabase
      .from("ticket_comments")
      .select(`
        id, content, is_internal, created_at,
        author:profiles(full_name, email)
      `)
      .eq("ticket_id", resolvedParams.id)
      .eq("is_internal", false)
      .order("created_at", { ascending: true })

    if (commentsData) setComments(commentsData as Comment[])

    // Fetch existing rating
    const { data: ratingData } = await supabase
      .from("ticket_ratings")
      .select("*")
      .eq("ticket_id", resolvedParams.id)
      .single()

    if (ratingData) setRating(ratingData)

    setLoading(false)
  }

  async function submitComment(e: React.FormEvent) {
    e.preventDefault()
    if (!newComment.trim() || !user) return
    setSubmittingComment(true)

    await supabase.from("ticket_comments").insert({
      ticket_id: resolvedParams.id,
      author_id: user.id,
      content: newComment,
      is_internal: false,
    })

    setNewComment("")
    checkAuthAndFetch()
    setSubmittingComment(false)
  }

  async function submitRating(e: React.FormEvent) {
    e.preventDefault()
    if (!newRating || !user) return
    setSubmittingRating(true)

    await supabase.from("ticket_ratings").insert({
      ticket_id: resolvedParams.id,
      rating: newRating,
      feedback: newFeedback || null,
      rated_by: user.id,
    })

    checkAuthAndFetch()
    setSubmittingRating(false)
  }

  const getStatusBadge = (status: string) => {
    const styles: Record<string, { className: string; icon: React.ReactNode }> = {
      open: { className: "bg-primary/10 text-primary", icon: <Clock className="h-3 w-3" /> },
      in_progress: { className: "bg-warning/10 text-warning-foreground", icon: <Clock className="h-3 w-3" /> },
      on_hold: { className: "bg-muted text-muted-foreground", icon: <Clock className="h-3 w-3" /> },
      resolved: { className: "bg-success/10 text-success", icon: <CheckCircle className="h-3 w-3" /> },
      closed: { className: "bg-muted text-muted-foreground", icon: <CheckCircle className="h-3 w-3" /> },
    }
    const { className, icon } = styles[status] || styles.open
    return (
      <Badge className={`${className} flex items-center gap-1`}>
        {icon}
        {status.replace("_", " ")}
      </Badge>
    )
  }

  const canRate = ticket && ["resolved", "closed"].includes(ticket.status) && !rating

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    )
  }

  if (!ticket) return null

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Button variant="ghost" asChild>
        <Link href="/portal">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Tickets
        </Link>
      </Button>

      {/* Ticket Header */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="text-2xl">{ticket.title}</CardTitle>
              <CardDescription>{ticket.ticket_number}</CardDescription>
            </div>
            {getStatusBadge(ticket.status)}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {ticket.description && (
            <div>
              <Label className="text-muted-foreground">Description</Label>
              <p className="mt-1">{ticket.description}</p>
            </div>
          )}
          
          {ticket.location_address && (
            <div>
              <Label className="text-muted-foreground">Location</Label>
              <p className="mt-1">{ticket.location_address}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-muted-foreground">Scheduled</Label>
              <p className="mt-1">
                {ticket.scheduled_start
                  ? new Date(ticket.scheduled_start).toLocaleString()
                  : "To be scheduled"}
              </p>
            </div>
            <div>
              <Label className="text-muted-foreground">Created</Label>
              <p className="mt-1">{new Date(ticket.created_at).toLocaleString()}</p>
            </div>
          </div>

          {ticket.actual_end && (
            <div>
              <Label className="text-muted-foreground">Completed</Label>
              <p className="mt-1">{new Date(ticket.actual_end).toLocaleString()}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Rating Section */}
      {canRate && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Star className="h-5 w-5" />
              Rate This Service
            </CardTitle>
            <CardDescription>
              Help us improve by sharing your feedback
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitRating} className="space-y-4">
              <div className="space-y-2">
                <Label>Your Rating</Label>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setNewRating(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      className="p-1 transition-transform hover:scale-110"
                    >
                      <Star
                        className={`h-8 w-8 ${
                          star <= (hoverRating || newRating)
                            ? "fill-yellow-400 text-yellow-400"
                            : "text-muted-foreground"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="feedback">Feedback (optional)</Label>
                <Textarea
                  id="feedback"
                  value={newFeedback}
                  onChange={(e) => setNewFeedback(e.target.value)}
                  placeholder="Tell us about your experience..."
                  rows={3}
                />
              </div>
              <Button type="submit" disabled={!newRating || submittingRating}>
                {submittingRating ? "Submitting..." : "Submit Rating"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Existing Rating */}
      {rating && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Star className="h-5 w-5" />
              Your Rating
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-1 mb-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`h-6 w-6 ${
                    star <= rating.rating
                      ? "fill-yellow-400 text-yellow-400"
                      : "text-muted-foreground"
                  }`}
                />
              ))}
            </div>
            {rating.feedback && (
              <p className="text-muted-foreground">{rating.feedback}</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Comments Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            Communication
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {comments.length === 0 ? (
            <p className="text-muted-foreground text-center py-4">No messages yet</p>
          ) : (
            <div className="space-y-4">
              {comments.map((comment) => (
                <div key={comment.id} className="border-l-2 border-muted pl-4">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {comment.author?.full_name || comment.author?.email || "Support"}
                    </span>
                    <span>-</span>
                    <span>{new Date(comment.created_at).toLocaleString()}</span>
                  </div>
                  <p className="mt-1">{comment.content}</p>
                </div>
              ))}
            </div>
          )}

          <Separator />

          <form onSubmit={submitComment} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="comment">Add a Message</Label>
              <Textarea
                id="comment"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Type your message..."
                rows={3}
              />
            </div>
            <Button type="submit" disabled={!newComment.trim() || submittingComment}>
              <Send className="mr-2 h-4 w-4" />
              {submittingComment ? "Sending..." : "Send Message"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
