import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { dashboardAPI, documentsAPI, analysisAPI, reportsAPI } from '../lib/api';
import { formatDate, formatDateTime, formatFileSize, getDocumentStatusDisplay, getRiskLevel, getRiskColorClasses, hasPermission, getPriorityDisplay, getCaseStatusDisplay } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Progress } from '../components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { ScrollArea } from '../components/ui/scroll-area';
import { toast } from 'sonner';
import { 
  ArrowLeft, Upload, FileText, Brain, AlertTriangle, 
  CheckCircle2, Clock, Play, AlertOctagon, BarChart3,
  FileSearch, Shuffle, Target, FileOutput, LineChart,
  Loader2, ChevronRight, Eye
} from 'lucide-react';

export default function CaseDetailPage() {
  const { caseId } = useParams();
  const navigate = useNavigate();
  const { user, workspace } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [runningAnalysis, setRunningAnalysis] = useState(null);

  const fetchCaseData = useCallback(async () => {
    try {
      setLoading(true);
      const response = await dashboardAPI.getCaseDashboard(caseId);
      setData(response.data);
    } catch (error) {
      toast.error('Failed to load case data');
      navigate('/cases');
    } finally {
      setLoading(false);
    }
  }, [caseId, navigate]);

  useEffect(() => {
    fetchCaseData();
  }, [fetchCaseData]);

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    setUploading(true);
    let successCount = 0;
    let errorCount = 0;

    for (const file of files) {
      try {
        await documentsAPI.upload(caseId, file);
        successCount++;
      } catch (error) {
        errorCount++;
        toast.error(`Failed to upload ${file.name}: ${error.response?.data?.detail || 'Unknown error'}`);
      }
    }

    if (successCount > 0) {
      toast.success(`Uploaded ${successCount} file(s) successfully`);
      fetchCaseData();
    }
    setUploading(false);
    e.target.value = ''; // Reset input
  };

  const runAnalysis = async (type, documentId = null) => {
    const analysisConfig = {
      entity_extraction: { fn: () => analysisAPI.extractEntities(documentId), name: 'Entity Extraction', credits: 3 },
      contradiction_detection: { fn: () => analysisAPI.detectContradictions(caseId), name: 'Contradiction Detection', credits: 5 },
      risk_scoring: { fn: () => analysisAPI.calculateRiskScore(caseId), name: 'Risk Scoring', credits: 8 },
      final_report: { fn: () => analysisAPI.generateFinalReport(caseId), name: 'Final Report', credits: 20 },
      monte_carlo: { fn: () => analysisAPI.runMonteCarlo(caseId), name: 'Monte Carlo Simulation', credits: 15 }
    };

    const config = analysisConfig[type];
    if (!config) return;

    // Check credits
    if (workspace?.credits < config.credits) {
      toast.error(`Insufficient credits. Need ${config.credits}, have ${workspace?.credits}`);
      return;
    }

    setRunningAnalysis(type + (documentId || ''));
    try {
      await config.fn();
      toast.success(`${config.name} completed successfully!`);
      fetchCaseData();
    } catch (error) {
      toast.error(error.response?.data?.detail || `${config.name} failed`);
    } finally {
      setRunningAnalysis(null);
    }
  };

  const canAnalyze = hasPermission(user?.role, ['firm_admin', 'lead_analyst', 'junior_analyst']);
  const canGenerateReport = hasPermission(user?.role, ['firm_admin', 'lead_analyst']);

  if (loading) {
    return (
      <div className="p-8">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-slate-200 rounded w-1/4"></div>
          <div className="grid grid-cols-3 gap-6">
            {[1, 2, 3].map(i => <div key={i} className="h-40 bg-slate-200 rounded"></div>)}
          </div>
        </div>
      </div>
    );
  }

  const caseInfo = data?.case || {};
  const documents = data?.documents || [];
  const pipeline = data?.pipeline_status || {};
  const riskScores = data?.risk_scores || null;
  const contradictions = data?.contradictions || null;

  const priority = getPriorityDisplay(caseInfo.priority);
  const status = getCaseStatusDisplay(caseInfo.status);

  return (
    <div className="p-4 md:p-8">
      {/* Back & Header */}
      <Button 
        variant="ghost" 
        className="mb-4 -ml-2"
        onClick={() => navigate('/cases')}
        data-testid="back-to-cases-btn"
      >
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back to Cases
      </Button>

      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className={`px-2 py-0.5 rounded text-xs font-medium ${priority.bg} ${priority.color}`}>
              {priority.label}
            </span>
            <span className={`px-2 py-0.5 rounded text-xs font-medium ${status.bg} ${status.color}`}>
              {status.label}
            </span>
          </div>
          <h1 className="heading-lg">{caseInfo.case_name}</h1>
          <p className="text-slate-600 mt-1">{caseInfo.target_entity_name}</p>
        </div>
        
        {canAnalyze && (
          <label className="cursor-pointer">
            <input
              type="file"
              multiple
              accept=".pdf,.docx,.xlsx,.png,.jpg,.jpeg,.webp"
              onChange={handleFileUpload}
              className="hidden"
              disabled={uploading}
            />
            <Button 
              className="btn-primary flex items-center gap-2"
              disabled={uploading}
              asChild
            >
              <span data-testid="upload-docs-btn">
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                {uploading ? 'Uploading...' : 'Upload Documents'}
              </span>
            </Button>
          </label>
        )}
      </div>

      {/* High Risk Warning */}
      {riskScores?.has_high_risk && (
        <div className="high-risk-banner mb-6" data-testid="high-risk-banner">
          <AlertOctagon className="h-6 w-6 text-red-600" />
          <div>
            <p className="font-semibold text-red-800">⚠ HIGH RISK DETECTED</p>
            <p className="text-sm text-red-600">Senior review recommended before proceeding.</p>
          </div>
        </div>
      )}

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="bg-slate-100 p-1">
          <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
          <TabsTrigger value="documents" data-testid="tab-documents">Documents ({documents.length})</TabsTrigger>
          <TabsTrigger value="analysis" data-testid="tab-analysis">Analysis</TabsTrigger>
          <TabsTrigger value="risk" data-testid="tab-risk">Risk Scores</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Case Info Card */}
            <Card className="card-base">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Case Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Entity Type</span>
                  <span className="font-medium capitalize">{caseInfo.entity_type?.replace('_', ' ')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Investigation</span>
                  <span className="font-medium capitalize">{caseInfo.investigation_type?.replace('_', ' ')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Created</span>
                  <span className="font-medium">{formatDate(caseInfo.created_at)}</span>
                </div>
                {caseInfo.deadline && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Deadline</span>
                    <span className="font-medium">{formatDate(caseInfo.deadline)}</span>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Pipeline Status Card */}
            <Card className="card-base md:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Analysis Pipeline</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <PipelineStep
                    icon={FileSearch}
                    title="Entity Extraction"
                    status={pipeline.entity_extraction?.completed === pipeline.entity_extraction?.total && pipeline.entity_extraction?.total > 0 ? 'completed' : pipeline.entity_extraction?.completed > 0 ? 'in-progress' : 'pending'}
                    detail={`${pipeline.entity_extraction?.completed || 0}/${pipeline.entity_extraction?.total || 0} documents`}
                  />
                  <PipelineStep
                    icon={Shuffle}
                    title="Contradiction Detection"
                    status={pipeline.contradiction_detection?.completed ? 'completed' : 'pending'}
                    detail={pipeline.contradiction_detection?.completed ? 'Completed' : 'Requires 2+ extractions'}
                  />
                  <PipelineStep
                    icon={Target}
                    title="Risk Scoring"
                    status={pipeline.risk_scoring?.completed ? 'completed' : 'pending'}
                    detail={pipeline.risk_scoring?.completed ? 'Completed' : 'Ready to run'}
                  />
                  <PipelineStep
                    icon={FileOutput}
                    title="Final Report"
                    status={pipeline.final_report?.completed ? 'completed' : 'pending'}
                    detail={pipeline.final_report?.completed ? 'Generated' : 'Lead Analyst only'}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions */}
          {canAnalyze && (
            <Card className="card-base">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="outline"
                    className="flex items-center gap-2"
                    onClick={() => runAnalysis('contradiction_detection')}
                    disabled={runningAnalysis || pipeline.entity_extraction?.completed < 2}
                    data-testid="run-contradiction-btn"
                  >
                    {runningAnalysis === 'contradiction_detection' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shuffle className="h-4 w-4" />}
                    Detect Contradictions (5 cr)
                  </Button>
                  <Button
                    variant="outline"
                    className="flex items-center gap-2"
                    onClick={() => runAnalysis('risk_scoring')}
                    disabled={runningAnalysis}
                    data-testid="run-risk-btn"
                  >
                    {runningAnalysis === 'risk_scoring' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Target className="h-4 w-4" />}
                    Calculate Risk Score (8 cr)
                  </Button>
                  {canGenerateReport && (
                    <>
                      <Button
                        variant="outline"
                        className="flex items-center gap-2"
                        onClick={() => runAnalysis('final_report')}
                        disabled={runningAnalysis}
                        data-testid="generate-report-btn"
                      >
                        {runningAnalysis === 'final_report' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileOutput className="h-4 w-4" />}
                        Generate Report (20 cr)
                      </Button>
                      <Button
                        variant="outline"
                        className="flex items-center gap-2"
                        onClick={() => runAnalysis('monte_carlo')}
                        disabled={runningAnalysis}
                        data-testid="run-monte-carlo-btn"
                      >
                        {runningAnalysis === 'monte_carlo' ? <Loader2 className="h-4 w-4 animate-spin" /> : <LineChart className="h-4 w-4" />}
                        Monte Carlo (15 cr)
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Documents Tab */}
        <TabsContent value="documents">
          <Card className="card-base">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center justify-between">
                <span>Uploaded Documents</span>
                <span className="text-sm font-normal text-slate-500">{documents.length}/20 documents</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {documents.length === 0 ? (
                <div className="py-12 text-center">
                  <FileText className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-500">No documents uploaded yet</p>
                  {canAnalyze && (
                    <p className="text-sm text-slate-400 mt-1">Upload PDF, DOCX, XLSX, or images to begin analysis</p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {documents.map((doc) => {
                    const statusDisplay = getDocumentStatusDisplay(doc.status);
                    const isAnalyzing = runningAnalysis === `entity_extraction${doc.document_id}`;
                    
                    return (
                      <div 
                        key={doc.document_id}
                        className="flex items-center justify-between p-3 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors"
                        data-testid={`doc-${doc.document_id}`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={statusDisplay.dot}></div>
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate">{doc.filename}</p>
                            <p className="text-xs text-slate-500">
                              {formatFileSize(doc.file_size)} • {doc.file_type.toUpperCase()} • {formatDateTime(doc.uploaded_at)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className={`text-xs font-medium ${statusDisplay.color}`}>
                            {statusDisplay.label}
                          </span>
                          {canAnalyze && doc.status === 'pending' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => runAnalysis('entity_extraction', doc.document_id)}
                              disabled={isAnalyzing}
                              data-testid={`extract-${doc.document_id}`}
                            >
                              {isAnalyzing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
                              <span className="ml-1">Extract (3 cr)</span>
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Analysis Tab */}
        <TabsContent value="analysis" className="space-y-6">
          {contradictions && (
            <Card className="card-base">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Shuffle className="h-5 w-5 text-slate-500" />
                  Contradictions Detected
                </CardTitle>
              </CardHeader>
              <CardContent>
                {contradictions.contradictions?.length > 0 ? (
                  <div className="space-y-3">
                    {contradictions.contradictions.map((item, idx) => (
                      <div 
                        key={idx}
                        className={`contradiction-${item.severity}`}
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium text-slate-900">{item.description}</p>
                            <p className="text-sm text-slate-600 mt-1">{item.recommendation}</p>
                          </div>
                          <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                            item.severity === 'critical' ? 'bg-red-100 text-red-800' :
                            item.severity === 'moderate' ? 'bg-amber-100 text-amber-800' :
                            'bg-blue-100 text-blue-800'
                          }`}>
                            {item.severity}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500 py-4 text-center">No contradictions detected</p>
                )}
              </CardContent>
            </Card>
          )}

          {contradictions?.missing_information?.length > 0 && (
            <Card className="card-base">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Missing Information</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {contradictions.missing_information.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2 bg-slate-50 rounded">
                      <span className="text-slate-700">{item.item}</span>
                      <span className={`text-xs font-medium ${
                        item.importance === 'high' ? 'text-red-600' :
                        item.importance === 'medium' ? 'text-amber-600' :
                        'text-slate-600'
                      }`}>
                        {item.importance} importance
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {!contradictions && (
            <Card className="card-base">
              <CardContent className="py-12 text-center">
                <Brain className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500">No analysis results yet</p>
                <p className="text-sm text-slate-400 mt-1">Run entity extraction on documents, then detect contradictions</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Risk Scores Tab */}
        <TabsContent value="risk">
          {riskScores ? (
            <div className="space-y-6">
              {/* Composite Score */}
              <Card className="card-base">
                <CardContent className="p-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div>
                      <p className="label-text mb-1">Composite Risk Score</p>
                      <p className="text-5xl font-bold" style={{ fontFamily: 'Chivo' }}>
                        {riskScores.composite_score?.toFixed(1) || 'N/A'}
                        <span className="text-2xl text-slate-400">/10</span>
                      </p>
                    </div>
                    <div className="flex gap-8">
                      <RiskDimension title="Financial" score={riskScores.financial_risk?.score} />
                      <RiskDimension title="Regulatory" score={riskScores.regulatory_risk?.score} />
                      <RiskDimension title="Reputation" score={riskScores.reputation_risk?.score} />
                      <RiskDimension title="Operational" score={riskScores.operational_risk?.score} />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Detailed Risk Analysis */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {['financial_risk', 'regulatory_risk', 'reputation_risk', 'operational_risk'].map((key) => {
                  const risk = riskScores[key];
                  if (!risk) return null;
                  const level = getRiskLevel(risk.score);
                  const colors = getRiskColorClasses(level);
                  const title = key.replace('_risk', '').charAt(0).toUpperCase() + key.replace('_risk', '').slice(1);
                  
                  return (
                    <Card key={key} className={`card-base border-l-4 ${colors.border}`}>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-base flex items-center justify-between">
                          <span>{title} Risk</span>
                          <span className={`text-2xl font-bold ${colors.text}`}>{risk.score}/10</span>
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm text-slate-600 mb-3">{risk.reasoning}</p>
                        {risk.evidence?.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-xs font-medium text-slate-500">Evidence:</p>
                            {risk.evidence.slice(0, 2).map((ev, idx) => (
                              <p key={idx} className="text-xs text-slate-500">• {ev.detail || ev.source}</p>
                            ))}
                          </div>
                        )}
                        <div className="mt-3">
                          <span className={`${getRiskColorClasses(risk.confidence || 'medium').badge}`}>
                            Confidence: {risk.confidence || 'Medium'}
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              {/* AI Disclaimer */}
              <div className="ai-disclaimer">
                <AlertTriangle className="h-5 w-5 text-blue-600 flex-shrink-0" />
                <span>AI-Generated — Independently Verify Before Acting</span>
              </div>
            </div>
          ) : (
            <Card className="card-base">
              <CardContent className="py-12 text-center">
                <BarChart3 className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500">Risk scores not calculated yet</p>
                {canAnalyze && (
                  <Button 
                    className="mt-4"
                    onClick={() => runAnalysis('risk_scoring')}
                    disabled={runningAnalysis}
                  >
                    Calculate Risk Score (8 credits)
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function PipelineStep({ icon: Icon, title, status, detail }) {
  return (
    <div className={`pipeline-step ${status}`}>
      {status === 'completed' ? (
        <CheckCircle2 className="h-5 w-5 text-emerald-600" />
      ) : status === 'in-progress' ? (
        <Loader2 className="h-5 w-5 text-blue-600 animate-spin" />
      ) : (
        <Clock className="h-5 w-5 text-slate-400" />
      )}
      <div className="flex-1">
        <p className="font-medium">{title}</p>
        <p className="text-xs opacity-75">{detail}</p>
      </div>
    </div>
  );
}

function RiskDimension({ title, score }) {
  const level = getRiskLevel(score || 0);
  const colors = getRiskColorClasses(level);
  
  return (
    <div className="text-center">
      <p className="text-xs text-slate-500 mb-1">{title}</p>
      <p className={`text-xl font-bold ${colors.text}`}>{score || 'N/A'}</p>
    </div>
  );
}
