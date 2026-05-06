'use client'

import { useState, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  Upload,
  FileText,
  FileSpreadsheet,
  Image,
  MoreVertical,
  Download,
  Trash2,
  Eye,
  AlertTriangle,
  CheckCircle,
  Loader2,
  XCircle,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { Document, DocumentStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

interface DocumentsTabProps {
  documents: Document[]
  caseId: string
}

const statusConfig: Record<
  DocumentStatus,
  { icon: React.ElementType; label: string; color: string }
> = {
  uploading: {
    icon: Loader2,
    label: 'Uploading',
    color: 'text-primary',
  },
  processing: {
    icon: Loader2,
    label: 'Processing',
    color: 'text-primary',
  },
  extracted: {
    icon: CheckCircle,
    label: 'Extracted',
    color: 'text-[oklch(0.7_0.17_145)]',
  },
  ocr_unreliable: {
    icon: AlertTriangle,
    label: 'OCR Unreliable',
    color: 'text-[oklch(0.75_0.15_85)]',
  },
  failed: {
    icon: XCircle,
    label: 'Failed',
    color: 'text-destructive',
  },
}

const fileTypeIcons: Record<string, React.ElementType> = {
  'application/pdf': FileText,
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': FileSpreadsheet,
  'application/vnd.ms-excel': FileSpreadsheet,
  'image/jpeg': Image,
  'image/png': Image,
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function DocumentCard({ document }: { document: Document }) {
  const config = statusConfig[document.status]
  const StatusIcon = config.icon
  const FileIcon = fileTypeIcons[document.fileType] || FileText

  return (
    <Card className="bg-card border-border hover:border-primary/30 transition-colors">
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-secondary p-2.5">
            <FileIcon className="h-5 w-5 text-muted-foreground" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium text-card-foreground truncate">
                  {document.fileName}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {formatFileSize(document.fileSize)} • Uploaded{' '}
                  {document.uploadedAt.toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                  })}
                </p>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem>
                    <Eye className="mr-2 h-4 w-4" />
                    View Document
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <Download className="mr-2 h-4 w-4" />
                    Download
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive">
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="flex items-center gap-2 mt-3">
              <Badge
                variant="outline"
                className={cn('text-xs gap-1', config.color)}
              >
                <StatusIcon
                  className={cn(
                    'h-3 w-3',
                    (document.status === 'uploading' || document.status === 'processing') &&
                      'animate-spin'
                  )}
                />
                {config.label}
              </Badge>
              {document.ocrConfidence !== undefined && document.status === 'ocr_unreliable' && (
                <span className="text-xs text-muted-foreground">
                  Confidence: {document.ocrConfidence}%
                </span>
              )}
            </div>

            {document.status === 'ocr_unreliable' && (
              <div className="mt-3 p-2 rounded bg-[oklch(0.75_0.15_85)]/10 border border-[oklch(0.75_0.15_85)]/20">
                <p className="text-xs text-[oklch(0.75_0.15_85)]">
                  Manual Review Required — OCR confidence is below threshold. Please verify extracted content.
                </p>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function DocumentsTab({ documents, caseId }: DocumentsTabProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    // Simulate upload
    setUploadProgress(0)
    const interval = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev === null || prev >= 100) {
          clearInterval(interval)
          setTimeout(() => setUploadProgress(null), 500)
          return 100
        }
        return prev + 10
      })
    }, 200)
  }, [])

  return (
    <div className="space-y-6">
      {/* Upload Area */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'border-2 border-dashed rounded-lg p-8 text-center transition-colors',
          isDragging
            ? 'border-primary bg-primary/5'
            : 'border-border hover:border-primary/50'
        )}
      >
        {uploadProgress !== null ? (
          <div className="space-y-3">
            <Loader2 className="h-10 w-10 text-primary mx-auto animate-spin" />
            <p className="text-sm text-muted-foreground">Uploading document...</p>
            <Progress value={uploadProgress} className="max-w-xs mx-auto" />
          </div>
        ) : (
          <>
            <Upload className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm font-medium text-card-foreground mb-1">
              Drag and drop files here
            </p>
            <p className="text-xs text-muted-foreground mb-4">
              PDF, DOCX, XLSX, or images up to 50MB (max 20 documents per case)
            </p>
            <Button variant="outline" size="sm">
              <Upload className="h-4 w-4 mr-2" />
              Browse Files
            </Button>
          </>
        )}
      </div>

      {/* Document Count */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {documents.length} document{documents.length !== 1 ? 's' : ''} uploaded
        </p>
        <p className="text-xs text-muted-foreground">
          {20 - documents.length} remaining
        </p>
      </div>

      {/* Documents List */}
      {documents.length === 0 ? (
        <Card className="bg-card border-border">
          <CardContent className="py-12 text-center">
            <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium text-card-foreground mb-2">
              No documents yet
            </h3>
            <p className="text-muted-foreground">
              Upload documents to start the analysis process
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {documents.map((doc) => (
            <DocumentCard key={doc.id} document={doc} />
          ))}
        </div>
      )}
    </div>
  )
}
