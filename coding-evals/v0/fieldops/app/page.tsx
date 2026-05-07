import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { 
  Wrench, 
  CheckCircle, 
  Clock, 
  Users, 
  BarChart3, 
  Shield,
  ArrowRight,
  Building2
} from 'lucide-react'

const features = [
  {
    icon: Clock,
    title: 'Real-time Scheduling',
    description: 'Dispatch technicians efficiently with drag-and-drop scheduling and route optimization.',
  },
  {
    icon: CheckCircle,
    title: 'SLA Tracking',
    description: 'Never miss a deadline with automated SLA monitoring and escalation alerts.',
  },
  {
    icon: Users,
    title: 'Team Management',
    description: 'Manage technicians, track skills and certifications, and balance workloads.',
  },
  {
    icon: BarChart3,
    title: 'Powerful Reports',
    description: 'Gain insights with comprehensive analytics on performance and customer satisfaction.',
  },
  {
    icon: Shield,
    title: 'Multi-tenant Security',
    description: 'Enterprise-grade security with complete data isolation between organizations.',
  },
  {
    icon: Building2,
    title: 'Client Portal',
    description: 'Give customers visibility into their tickets and service history.',
  },
]

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-primary rounded-lg">
                <Wrench className="h-5 w-5 text-primary-foreground" />
              </div>
              <span className="text-xl font-bold">FieldOps Pro</span>
            </div>
            <div className="flex items-center gap-4">
              <Button asChild variant="ghost">
                <Link href="/auth/login">Sign in</Link>
              </Button>
              <Button asChild>
                <Link href="/auth/sign-up">Get Started</Link>
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-foreground text-balance">
            Field Service Management Made Simple
          </h1>
          <p className="mt-6 text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto text-pretty">
            Streamline your field operations with powerful ticket management, smart scheduling, 
            SLA tracking, and real-time insights. Built for HVAC, plumbing, electrical, and 
            service businesses.
          </p>
          <div className="mt-10 flex flex-col sm:flex-row gap-4 justify-center">
            <Button asChild size="lg" className="text-base">
              <Link href="/auth/sign-up">
                Start Free Trial
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="text-base">
              <Link href="/auth/login">Sign in to Dashboard</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-muted/30">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-foreground">
              Everything you need to run your field service business
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Powerful features designed for modern service companies
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="bg-card p-6 rounded-xl border shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="p-2 bg-primary/10 rounded-lg w-fit mb-4">
                  <feature.icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="text-lg font-semibold text-foreground mb-2">
                  {feature.title}
                </h3>
                <p className="text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-foreground mb-4">
            Ready to streamline your operations?
          </h2>
          <p className="text-lg text-muted-foreground mb-8">
            Join hundreds of service companies already using FieldOps Pro to improve 
            efficiency and customer satisfaction.
          </p>
          <Button asChild size="lg">
            <Link href="/auth/sign-up">
              Get Started for Free
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-primary rounded-md">
              <Wrench className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-semibold">FieldOps Pro</span>
          </div>
          <p className="text-sm text-muted-foreground">
            Built with Next.js and Supabase. Multi-tenant field service management.
          </p>
        </div>
      </footer>
    </div>
  )
}
