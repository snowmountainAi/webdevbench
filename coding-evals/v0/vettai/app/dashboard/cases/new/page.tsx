'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, Building2, User, Users, Calendar, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'

const entityTypes = [
  { value: 'company', label: 'Company', icon: Building2, description: 'Private or public limited company' },
  { value: 'individual', label: 'Individual', icon: User, description: 'Natural person or sole proprietor' },
  { value: 'partnership_firm', label: 'Partnership Firm', icon: Users, description: 'LLP or partnership' },
]

const investigationTypes = [
  { value: 'pre_investment', label: 'Pre-Investment', description: 'Due diligence before making an investment' },
  { value: 'vendor_onboarding', label: 'Vendor Onboarding', description: 'Assessment of a new vendor or supplier' },
  { value: 'partner_due_diligence', label: 'Partner Due Diligence', description: 'Evaluation of a business partner' },
  { value: 'regulatory_compliance', label: 'Regulatory Compliance', description: 'Compliance and regulatory review' },
]

export default function NewCasePage() {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    targetEntityName: '',
    entityType: '',
    investigationType: '',
    priority: 'standard',
    deadline: '',
    notes: '',
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 1000))
    
    router.push('/dashboard/cases')
  }

  const updateField = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const isValid =
    formData.name &&
    formData.targetEntityName &&
    formData.entityType &&
    formData.investigationType &&
    formData.deadline

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/dashboard/cases">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Create New Case</h1>
          <p className="text-muted-foreground">
            Start a new due diligence investigation
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Information */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle>Case Information</CardTitle>
            <CardDescription>
              Enter the basic details for this investigation
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Case Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Series B Investment - TechCorp India"
                value={formData.name}
                onChange={(e) => updateField('name', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="targetEntityName">Target Entity Name *</Label>
              <Input
                id="targetEntityName"
                placeholder="e.g., TechCorp India Pvt Ltd"
                value={formData.targetEntityName}
                onChange={(e) => updateField('targetEntityName', e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Entity Type */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle>Entity Type</CardTitle>
            <CardDescription>
              Select the type of entity being investigated
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {entityTypes.map((type) => {
                const Icon = type.icon
                const isSelected = formData.entityType === type.value
                return (
                  <button
                    key={type.value}
                    type="button"
                    onClick={() => updateField('entityType', type.value)}
                    className={cn(
                      'flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all text-left',
                      isSelected
                        ? 'border-primary bg-primary/5'
                        : 'border-border hover:border-primary/50'
                    )}
                  >
                    <div
                      className={cn(
                        'rounded-lg p-2',
                        isSelected ? 'bg-primary/20 text-primary' : 'bg-secondary text-muted-foreground'
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="text-center">
                      <p className={cn('font-medium', isSelected && 'text-primary')}>
                        {type.label}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {type.description}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Investigation Type */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle>Investigation Type</CardTitle>
            <CardDescription>
              Choose the purpose of this due diligence
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {investigationTypes.map((type) => {
                const isSelected = formData.investigationType === type.value
                return (
                  <button
                    key={type.value}
                    type="button"
                    onClick={() => updateField('investigationType', type.value)}
                    className={cn(
                      'flex flex-col p-4 rounded-lg border-2 transition-all text-left',
                      isSelected
                        ? 'border-primary bg-primary/5'
                        : 'border-border hover:border-primary/50'
                    )}
                  >
                    <p className={cn('font-medium', isSelected && 'text-primary')}>
                      {type.label}
                    </p>
                    <p className="text-sm text-muted-foreground mt-1">
                      {type.description}
                    </p>
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Priority & Deadline */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle>Priority & Timeline</CardTitle>
            <CardDescription>
              Set the urgency and deadline for this case
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Priority *</Label>
                <Select
                  value={formData.priority}
                  onValueChange={(value) => updateField('priority', value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="standard">Standard</SelectItem>
                    <SelectItem value="critical">
                      <span className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-destructive" />
                        Critical
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="deadline">Deadline *</Label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="deadline"
                    type="date"
                    className="pl-9"
                    value={formData.deadline}
                    onChange={(e) => updateField('deadline', e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Notes */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle>Additional Notes</CardTitle>
            <CardDescription>
              Add any relevant context or instructions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="Enter any additional notes about this investigation..."
              value={formData.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              rows={4}
            />
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3">
          <Link href="/dashboard/cases">
            <Button variant="outline" type="button">
              Cancel
            </Button>
          </Link>
          <Button type="submit" disabled={!isValid || isSubmitting}>
            {isSubmitting ? 'Creating...' : 'Create Case'}
          </Button>
        </div>
      </form>
    </div>
  )
}
