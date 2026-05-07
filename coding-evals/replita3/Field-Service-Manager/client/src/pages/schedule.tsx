import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Clock,
  User,
} from "lucide-react";
import {
  TICKET_STATUS_LABELS,
  PRIORITY_LABELS,
  type Ticket as TicketType,
  type User as UserType,
} from "@shared/schema";

const priorityAccents: Record<string, string> = {
  P1: "border-l-destructive bg-destructive/5",
  P2: "border-l-chart-2 bg-chart-2/5",
  P3: "border-l-chart-3 bg-chart-3/5",
  P4: "border-l-muted bg-muted/30",
};

export default function SchedulePage() {
  const { user } = useAuth();
  const [weekOffset, setWeekOffset] = useState(0);

  const { data: tickets, isLoading: ticketsLoading } = useQuery<TicketType[]>({
    queryKey: ["/api/tickets"],
  });

  const { data: technicians } = useQuery<Omit<UserType, "password">[]>({
    queryKey: ["/api/technicians"],
    enabled: user?.role !== "technician",
  });

  const startOfWeek = useMemo(() => {
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(now.setDate(diff));
    monday.setDate(monday.getDate() + weekOffset * 7);
    monday.setHours(0, 0, 0, 0);
    return monday;
  }, [weekOffset]);

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(startOfWeek);
      d.setDate(d.getDate() + i);
      return d;
    });
  }, [startOfWeek]);

  const isTechnician = user?.role === "technician";

  const scheduledTickets = tickets?.filter((t) => {
    if (!t.scheduledDate) return false;
    const sd = new Date(t.scheduledDate);
    return sd >= weekDays[0] && sd <= weekDays[6];
  }) || [];

  const techList = isTechnician
    ? [{ id: user!.id, fullName: user!.fullName }]
    : technicians || [];

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" data-testid="text-schedule-title">
            {isTechnician ? "My Schedule" : "Team Schedule"}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Weekly view of {isTechnician ? "your" : "technician"} assignments
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="icon"
            onClick={() => setWeekOffset(weekOffset - 1)}
            data-testid="button-prev-week"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setWeekOffset(0)}
            data-testid="button-this-week"
          >
            This Week
          </Button>
          <Button
            variant="secondary"
            size="icon"
            onClick={() => setWeekOffset(weekOffset + 1)}
            data-testid="button-next-week"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div className="text-sm font-medium text-muted-foreground" data-testid="text-week-range">
        {weekDays[0].toLocaleDateString("en-IN", { day: "2-digit", month: "short" })} -{" "}
        {weekDays[6].toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
      </div>

      {ticketsLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 w-full rounded-md" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {techList.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Calendar className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-40" />
                <h3 className="font-medium">No technicians found</h3>
              </CardContent>
            </Card>
          ) : (
            techList.map((tech) => {
              const techTickets = scheduledTickets.filter(
                (t) => t.assignedTechId === tech.id
              );
              return (
                <Card key={tech.id} data-testid={`schedule-tech-${tech.id}`}>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <User className="w-4 h-4" />
                      {tech.fullName}
                      {techTickets.length > 0 && (
                        <span className="text-xs font-normal text-muted-foreground">
                          ({techTickets.length} ticket{techTickets.length !== 1 ? "s" : ""})
                        </span>
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-7 gap-1">
                      {weekDays.map((day, di) => {
                        const dayTickets = techTickets.filter((t) => {
                          const sd = new Date(t.scheduledDate!);
                          return sd.toDateString() === day.toDateString();
                        });
                        const isToday = day.toDateString() === new Date().toDateString();
                        return (
                          <div key={di} className={`min-h-[80px] rounded-md p-1.5 ${isToday ? "bg-primary/5 ring-1 ring-primary/20" : "bg-muted/30"}`}>
                            <div className={`text-[10px] font-medium mb-1 ${isToday ? "text-primary" : "text-muted-foreground"}`}>
                              {day.toLocaleDateString("en-IN", { weekday: "short", day: "numeric" })}
                            </div>
                            <div className="space-y-1">
                              {dayTickets.map((ticket) => (
                                <Link key={ticket.id} href={`/tickets/${ticket.id}`}>
                                  <div
                                    className={`text-[10px] p-1 rounded-sm border-l-2 cursor-pointer ${priorityAccents[ticket.priority] || ""}`}
                                    data-testid={`schedule-ticket-${ticket.id}`}
                                  >
                                    <div className="font-medium truncate">{ticket.ticketNumber.split("-").slice(-1)}</div>
                                    {ticket.estimatedDuration && (
                                      <div className="flex items-center gap-0.5 text-muted-foreground mt-0.5">
                                        <Clock className="w-2.5 h-2.5" />
                                        {ticket.estimatedDuration}h
                                      </div>
                                    )}
                                  </div>
                                </Link>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
