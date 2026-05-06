from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, Form, Query, Request, Response
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import re
import uuid
import json
import base64
import asyncio
import httpx
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr, validator
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone, timedelta
from enum import Enum

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Emergent LLM Key
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

# Create the main app
app = FastAPI(title="VettAI API", version="1.0.0")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ==================== ENUMS ====================

class UserRole(str, Enum):
    FIRM_ADMIN = "firm_admin"
    LEAD_ANALYST = "lead_analyst"
    JUNIOR_ANALYST = "junior_analyst"
    COMPLIANCE_OFFICER = "compliance_officer"
    VIEWER = "viewer"

class EntityType(str, Enum):
    COMPANY = "company"
    INDIVIDUAL = "individual"
    PARTNERSHIP_FIRM = "partnership_firm"

class InvestigationType(str, Enum):
    PRE_INVESTMENT = "pre_investment"
    VENDOR_ONBOARDING = "vendor_onboarding"
    PARTNER_DUE_DILIGENCE = "partner_due_diligence"
    REGULATORY_COMPLIANCE = "regulatory_compliance"

class CasePriority(str, Enum):
    CRITICAL = "critical"
    STANDARD = "standard"

class CaseStatus(str, Enum):
    ACTIVE = "active"
    ARCHIVED = "archived"
    COMPLETED = "completed"

class DocumentStatus(str, Enum):
    PENDING = "pending"
    EXTRACTED = "extracted"
    OCR_UNRELIABLE = "ocr_unreliable"
    FAILED = "failed"

class AnalysisType(str, Enum):
    ENTITY_EXTRACTION = "entity_extraction"
    CONTRADICTION_DETECTION = "contradiction_detection"
    RISK_SCORING = "risk_scoring"
    FINAL_REPORT = "final_report"
    MONTE_CARLO = "monte_carlo"
    TEMPORAL_TRAJECTORY = "temporal_trajectory"
    VISION_ANALYSIS = "vision_analysis"

class RiskLevel(str, Enum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"

class ConfidenceLevel(str, Enum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"

# ==================== PYDANTIC MODELS ====================

# Auth Models
class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    workspace_id: Optional[str] = None
    role: Optional[UserRole] = None
    created_at: datetime

class SessionData(BaseModel):
    user_id: str
    session_token: str
    expires_at: datetime

# Workspace Models
class WorkspaceCreate(BaseModel):
    firm_name: str
    sebi_registration_number: str
    primary_contact: str
    compliance_officer_email: EmailStr
    logo_url: Optional[str] = None
    
    @validator('sebi_registration_number')
    def validate_sebi(cls, v):
        if not re.match(r'^INZ\d{9}$', v):
            raise ValueError('SEBI registration number must be INZ followed by 9 digits')
        return v

class Workspace(BaseModel):
    workspace_id: str
    firm_name: str
    sebi_registration_number: str
    primary_contact: str
    compliance_officer_email: str
    logo_url: Optional[str] = None
    credits: int = 1000
    risk_weights: Dict[str, float] = Field(default_factory=lambda: {
        "financial": 0.30,
        "regulatory": 0.25,
        "reputation": 0.20,
        "operational": 0.25
    })
    created_at: datetime
    updated_at: datetime

class WorkspaceUpdate(BaseModel):
    firm_name: Optional[str] = None
    primary_contact: Optional[str] = None
    compliance_officer_email: Optional[EmailStr] = None
    logo_url: Optional[str] = None
    risk_weights: Optional[Dict[str, float]] = None

# Case Models
class CaseCreate(BaseModel):
    case_name: str
    target_entity_name: str
    entity_type: EntityType
    investigation_type: InvestigationType
    priority: CasePriority = CasePriority.STANDARD
    deadline: Optional[datetime] = None
    notes: Optional[str] = None

class Case(BaseModel):
    case_id: str
    workspace_id: str
    case_name: str
    target_entity_name: str
    entity_type: EntityType
    investigation_type: InvestigationType
    priority: CasePriority
    status: CaseStatus = CaseStatus.ACTIVE
    deadline: Optional[datetime] = None
    notes: Optional[str] = None
    created_by: str
    created_at: datetime
    updated_at: datetime
    last_activity: datetime
    document_count: int = 0
    analysis_count: int = 0

class CaseUpdate(BaseModel):
    case_name: Optional[str] = None
    priority: Optional[CasePriority] = None
    deadline: Optional[datetime] = None
    notes: Optional[str] = None
    status: Optional[CaseStatus] = None

# Document Models
class Document(BaseModel):
    document_id: str
    case_id: str
    workspace_id: str
    filename: str
    file_type: str
    file_size: int
    status: DocumentStatus = DocumentStatus.PENDING
    extracted_text: Optional[str] = None
    ocr_confidence: Optional[float] = None
    uploaded_by: str
    uploaded_at: datetime

# Analysis Models
class AnalysisResult(BaseModel):
    analysis_id: str
    case_id: str
    workspace_id: str
    analysis_type: AnalysisType
    document_id: Optional[str] = None
    results: Dict[str, Any]
    confidence: ConfidenceLevel
    credit_cost: int
    triggered_by: str
    created_at: datetime

class RiskScore(BaseModel):
    financial: float
    regulatory: float
    reputation: float
    operational: float
    composite: float
    has_high_risk: bool = False
    reasoning: Dict[str, str]
    evidence: Dict[str, List[Dict[str, str]]]
    confidence: Dict[str, ConfidenceLevel]

# Audit Models
class AuditEntry(BaseModel):
    audit_id: str
    workspace_id: str
    user_id: str
    user_email: str
    action: str
    resource_type: str
    resource_id: Optional[str] = None
    details: Dict[str, Any]
    ip_address: Optional[str] = None
    ai_model: Optional[str] = None
    credit_cost: Optional[int] = None
    timestamp: datetime

# Credit Models
class CreditTransaction(BaseModel):
    transaction_id: str
    workspace_id: str
    user_id: str
    amount: int
    balance_after: int
    transaction_type: str  # debit, credit, refund
    description: str
    analysis_type: Optional[AnalysisType] = None
    case_id: Optional[str] = None
    created_at: datetime

# ==================== HELPERS ====================

def generate_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:12]}"

def get_ist_now() -> datetime:
    return datetime.now(timezone.utc)

async def log_audit(
    workspace_id: str,
    user_id: str,
    user_email: str,
    action: str,
    resource_type: str,
    resource_id: Optional[str] = None,
    details: Dict[str, Any] = None,
    ip_address: Optional[str] = None,
    ai_model: Optional[str] = None,
    credit_cost: Optional[int] = None
):
    """Log an audit entry - immutable, append-only"""
    audit_entry = {
        "audit_id": generate_id("audit"),
        "workspace_id": workspace_id,
        "user_id": user_id,
        "user_email": user_email,
        "action": action,
        "resource_type": resource_type,
        "resource_id": resource_id,
        "details": details or {},
        "ip_address": ip_address,
        "ai_model": ai_model,
        "credit_cost": credit_cost,
        "timestamp": get_ist_now().isoformat()
    }
    await db.audit_trail.insert_one(audit_entry)
    return audit_entry

async def deduct_credits(workspace_id: str, user_id: str, amount: int, description: str, analysis_type: AnalysisType = None, case_id: str = None) -> bool:
    """Deduct credits BEFORE API call. Returns True if successful."""
    workspace = await db.workspaces.find_one({"workspace_id": workspace_id}, {"_id": 0})
    if not workspace or workspace.get("credits", 0) < amount:
        return False
    
    new_balance = workspace["credits"] - amount
    await db.workspaces.update_one(
        {"workspace_id": workspace_id},
        {"$set": {"credits": new_balance, "updated_at": get_ist_now().isoformat()}}
    )
    
    # Log credit transaction
    transaction = {
        "transaction_id": generate_id("txn"),
        "workspace_id": workspace_id,
        "user_id": user_id,
        "amount": -amount,
        "balance_after": new_balance,
        "transaction_type": "debit",
        "description": description,
        "analysis_type": analysis_type.value if analysis_type else None,
        "case_id": case_id,
        "created_at": get_ist_now().isoformat()
    }
    await db.credit_ledger.insert_one(transaction)
    
    # Check low credits warning
    if new_balance < 50:
        logger.warning(f"Low credits warning for workspace {workspace_id}: {new_balance} credits remaining")
    
    return True

async def refund_credits(workspace_id: str, user_id: str, amount: int, description: str, case_id: str = None):
    """Refund credits if API call fails."""
    workspace = await db.workspaces.find_one({"workspace_id": workspace_id}, {"_id": 0})
    new_balance = workspace.get("credits", 0) + amount
    
    await db.workspaces.update_one(
        {"workspace_id": workspace_id},
        {"$set": {"credits": new_balance, "updated_at": get_ist_now().isoformat()}}
    )
    
    transaction = {
        "transaction_id": generate_id("txn"),
        "workspace_id": workspace_id,
        "user_id": user_id,
        "amount": amount,
        "balance_after": new_balance,
        "transaction_type": "refund",
        "description": description,
        "case_id": case_id,
        "created_at": get_ist_now().isoformat()
    }
    await db.credit_ledger.insert_one(transaction)

# ==================== AUTH MIDDLEWARE ====================

async def get_session_from_token(request: Request) -> Optional[dict]:
    """Get session from cookie or Authorization header"""
    session_token = request.cookies.get("session_token")
    if not session_token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            session_token = auth_header.split(" ")[1]
    
    if not session_token:
        return None
    
    session = await db.user_sessions.find_one({"session_token": session_token}, {"_id": 0})
    if not session:
        return None
    
    expires_at = session.get("expires_at")
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        return None
    
    return session

async def get_current_user(request: Request) -> dict:
    """Get current authenticated user"""
    session = await get_session_from_token(request)
    if not session:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    
    return user

async def require_role(user: dict, allowed_roles: List[UserRole]):
    """Check if user has required role"""
    if not user.get("role") or UserRole(user["role"]) not in allowed_roles:
        raise HTTPException(status_code=403, detail="Insufficient permissions")

async def require_workspace_member(user: dict, workspace_id: str):
    """Check if user belongs to workspace"""
    if user.get("workspace_id") != workspace_id:
        raise HTTPException(status_code=403, detail="Access denied to this workspace")

# ==================== AUTH ROUTES ====================

@api_router.post("/auth/session")
async def exchange_session(request: Request, response: Response):
    """Exchange session_id from Emergent Auth for session data"""
    body = await request.json()
    session_id = body.get("session_id")
    
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")
    
    # Call Emergent Auth to get session data
    async with httpx.AsyncClient() as client:
        try:
            auth_response = await client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": session_id},
                timeout=30.0
            )
            if auth_response.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid session")
            
            session_data = auth_response.json()
        except Exception as e:
            logger.error(f"Auth error: {e}")
            raise HTTPException(status_code=500, detail="Authentication failed")
    
    email = session_data.get("email")
    name = session_data.get("name")
    picture = session_data.get("picture")
    session_token = session_data.get("session_token")
    
    # Check if user exists
    existing_user = await db.users.find_one({"email": email}, {"_id": 0})
    
    if existing_user:
        user_id = existing_user["user_id"]
        # Update user info if needed
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": name, "picture": picture}}
        )
    else:
        # Create new user
        user_id = generate_id("user")
        new_user = {
            "user_id": user_id,
            "email": email,
            "name": name,
            "picture": picture,
            "workspace_id": None,
            "role": None,
            "created_at": get_ist_now().isoformat()
        }
        await db.users.insert_one(new_user)
    
    # Store session
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    await db.user_sessions.update_one(
        {"user_id": user_id},
        {"$set": {
            "user_id": user_id,
            "session_token": session_token,
            "expires_at": expires_at.isoformat(),
            "created_at": get_ist_now().isoformat()
        }},
        upsert=True
    )
    
    # Set cookie
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7 * 24 * 60 * 60
    )
    
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return user

@api_router.get("/auth/me")
async def get_me(request: Request):
    """Get current user info"""
    user = await get_current_user(request)
    return user

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    """Logout user"""
    session = await get_session_from_token(request)
    if session:
        await db.user_sessions.delete_one({"user_id": session["user_id"]})
    
    response.delete_cookie(key="session_token", path="/")
    return {"message": "Logged out successfully"}

# ==================== WORKSPACE ROUTES ====================

@api_router.post("/workspaces")
async def create_workspace(workspace_data: WorkspaceCreate, request: Request):
    """Create a new workspace - user becomes Firm Admin"""
    user = await get_current_user(request)
    
    if user.get("workspace_id"):
        raise HTTPException(status_code=400, detail="User already belongs to a workspace")
    
    # Check if SEBI number already exists
    existing = await db.workspaces.find_one({"sebi_registration_number": workspace_data.sebi_registration_number}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Workspace with this SEBI registration already exists")
    
    workspace_id = generate_id("ws")
    now = get_ist_now().isoformat()
    
    workspace = {
        "workspace_id": workspace_id,
        "firm_name": workspace_data.firm_name,
        "sebi_registration_number": workspace_data.sebi_registration_number,
        "primary_contact": workspace_data.primary_contact,
        "compliance_officer_email": workspace_data.compliance_officer_email,
        "logo_url": workspace_data.logo_url,
        "credits": 1000,
        "risk_weights": {
            "financial": 0.30,
            "regulatory": 0.25,
            "reputation": 0.20,
            "operational": 0.25
        },
        "created_at": now,
        "updated_at": now
    }
    await db.workspaces.insert_one(workspace)
    
    # Update user as Firm Admin
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {"workspace_id": workspace_id, "role": UserRole.FIRM_ADMIN.value}}
    )
    
    await log_audit(
        workspace_id=workspace_id,
        user_id=user["user_id"],
        user_email=user["email"],
        action="workspace_created",
        resource_type="workspace",
        resource_id=workspace_id,
        details={"firm_name": workspace_data.firm_name},
        ip_address=request.client.host if request.client else None
    )
    
    workspace.pop("_id", None)
    return workspace

@api_router.get("/workspaces/current")
async def get_current_workspace(request: Request):
    """Get current user's workspace"""
    user = await get_current_user(request)
    
    if not user.get("workspace_id"):
        return None
    
    workspace = await db.workspaces.find_one({"workspace_id": user["workspace_id"]}, {"_id": 0})
    return workspace

@api_router.put("/workspaces/current")
async def update_workspace(updates: WorkspaceUpdate, request: Request):
    """Update workspace settings - Firm Admin only"""
    user = await get_current_user(request)
    await require_role(user, [UserRole.FIRM_ADMIN])
    
    workspace_id = user["workspace_id"]
    update_data = {k: v for k, v in updates.model_dump().items() if v is not None}
    
    if update_data:
        update_data["updated_at"] = get_ist_now().isoformat()
        await db.workspaces.update_one(
            {"workspace_id": workspace_id},
            {"$set": update_data}
        )
        
        await log_audit(
            workspace_id=workspace_id,
            user_id=user["user_id"],
            user_email=user["email"],
            action="workspace_updated",
            resource_type="workspace",
            resource_id=workspace_id,
            details=update_data,
            ip_address=request.client.host if request.client else None
        )
    
    workspace = await db.workspaces.find_one({"workspace_id": workspace_id}, {"_id": 0})
    return workspace

@api_router.get("/workspaces/current/users")
async def get_workspace_users(request: Request):
    """Get all users in workspace - Firm Admin only"""
    user = await get_current_user(request)
    await require_role(user, [UserRole.FIRM_ADMIN])
    
    users = await db.users.find({"workspace_id": user["workspace_id"]}, {"_id": 0}).to_list(100)
    return users

@api_router.post("/workspaces/current/invite")
async def invite_user(request: Request):
    """Invite user to workspace - Firm Admin only"""
    user = await get_current_user(request)
    await require_role(user, [UserRole.FIRM_ADMIN])
    
    body = await request.json()
    email = body.get("email")
    role = body.get("role")
    
    if not email or not role:
        raise HTTPException(status_code=400, detail="Email and role required")
    
    if role not in [r.value for r in UserRole]:
        raise HTTPException(status_code=400, detail="Invalid role")
    
    # Check if user already exists
    existing_user = await db.users.find_one({"email": email}, {"_id": 0})
    
    if existing_user:
        if existing_user.get("workspace_id"):
            raise HTTPException(status_code=400, detail="User already belongs to a workspace")
        # Update existing user
        await db.users.update_one(
            {"email": email},
            {"$set": {"workspace_id": user["workspace_id"], "role": role}}
        )
    else:
        # Create invitation record (user will be created on first login)
        await db.invitations.update_one(
            {"email": email},
            {"$set": {
                "email": email,
                "workspace_id": user["workspace_id"],
                "role": role,
                "invited_by": user["user_id"],
                "created_at": get_ist_now().isoformat()
            }},
            upsert=True
        )
    
    await log_audit(
        workspace_id=user["workspace_id"],
        user_id=user["user_id"],
        user_email=user["email"],
        action="user_invited",
        resource_type="user",
        details={"invited_email": email, "role": role},
        ip_address=request.client.host if request.client else None
    )
    
    return {"message": f"Invitation sent to {email}"}

@api_router.put("/workspaces/current/users/{target_user_id}/role")
async def update_user_role(target_user_id: str, request: Request):
    """Update user role - Firm Admin only"""
    user = await get_current_user(request)
    await require_role(user, [UserRole.FIRM_ADMIN])
    
    body = await request.json()
    new_role = body.get("role")
    
    if not new_role or new_role not in [r.value for r in UserRole]:
        raise HTTPException(status_code=400, detail="Invalid role")
    
    target_user = await db.users.find_one({"user_id": target_user_id, "workspace_id": user["workspace_id"]}, {"_id": 0})
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
    
    old_role = target_user.get("role")
    await db.users.update_one(
        {"user_id": target_user_id},
        {"$set": {"role": new_role}}
    )
    
    await log_audit(
        workspace_id=user["workspace_id"],
        user_id=user["user_id"],
        user_email=user["email"],
        action="role_updated",
        resource_type="user",
        resource_id=target_user_id,
        details={"old_role": old_role, "new_role": new_role},
        ip_address=request.client.host if request.client else None
    )
    
    return {"message": "Role updated successfully"}

# ==================== CASE ROUTES ====================

@api_router.post("/cases")
async def create_case(case_data: CaseCreate, request: Request):
    """Create investigation case - Lead/Junior Analyst only"""
    user = await get_current_user(request)
    await require_role(user, [UserRole.FIRM_ADMIN, UserRole.LEAD_ANALYST, UserRole.JUNIOR_ANALYST])
    
    case_id = generate_id("case")
    now = get_ist_now().isoformat()
    
    case = {
        "case_id": case_id,
        "workspace_id": user["workspace_id"],
        "case_name": case_data.case_name,
        "target_entity_name": case_data.target_entity_name,
        "entity_type": case_data.entity_type.value,
        "investigation_type": case_data.investigation_type.value,
        "priority": case_data.priority.value,
        "status": CaseStatus.ACTIVE.value,
        "deadline": case_data.deadline.isoformat() if case_data.deadline else None,
        "notes": case_data.notes,
        "created_by": user["user_id"],
        "created_at": now,
        "updated_at": now,
        "last_activity": now,
        "document_count": 0,
        "analysis_count": 0
    }
    await db.cases.insert_one(case)
    
    await log_audit(
        workspace_id=user["workspace_id"],
        user_id=user["user_id"],
        user_email=user["email"],
        action="case_created",
        resource_type="case",
        resource_id=case_id,
        details={"case_name": case_data.case_name, "target_entity": case_data.target_entity_name},
        ip_address=request.client.host if request.client else None
    )
    
    case.pop("_id", None)
    return case

@api_router.get("/cases")
async def list_cases(
    request: Request,
    status: Optional[str] = None,
    priority: Optional[str] = None,
    investigation_type: Optional[str] = None,
    search: Optional[str] = None
):
    """List all cases in workspace"""
    user = await get_current_user(request)
    await require_role(user, [UserRole.FIRM_ADMIN, UserRole.LEAD_ANALYST, UserRole.JUNIOR_ANALYST, UserRole.COMPLIANCE_OFFICER])
    
    query = {"workspace_id": user["workspace_id"]}
    
    if status:
        query["status"] = status
    if priority:
        query["priority"] = priority
    if investigation_type:
        query["investigation_type"] = investigation_type
    if search:
        query["$or"] = [
            {"case_name": {"$regex": search, "$options": "i"}},
            {"target_entity_name": {"$regex": search, "$options": "i"}}
        ]
    
    cases = await db.cases.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return cases

@api_router.get("/cases/{case_id}")
async def get_case(case_id: str, request: Request):
    """Get case details"""
    user = await get_current_user(request)
    
    case = await db.cases.find_one({"case_id": case_id}, {"_id": 0})
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    
    await require_workspace_member(user, case["workspace_id"])
    
    # Viewers can only see shared cases
    if user.get("role") == UserRole.VIEWER.value:
        shared = await db.shared_cases.find_one({"case_id": case_id, "user_id": user["user_id"]})
        if not shared:
            raise HTTPException(status_code=403, detail="Access denied")
    
    return case

@api_router.put("/cases/{case_id}")
async def update_case(case_id: str, updates: CaseUpdate, request: Request):
    """Update case - Lead/Junior Analyst only"""
    user = await get_current_user(request)
    await require_role(user, [UserRole.FIRM_ADMIN, UserRole.LEAD_ANALYST, UserRole.JUNIOR_ANALYST])
    
    case = await db.cases.find_one({"case_id": case_id}, {"_id": 0})
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    
    await require_workspace_member(user, case["workspace_id"])
    
    update_data = {k: v.value if isinstance(v, Enum) else (v.isoformat() if isinstance(v, datetime) else v) 
                   for k, v in updates.model_dump().items() if v is not None}
    
    if update_data:
        update_data["updated_at"] = get_ist_now().isoformat()
        update_data["last_activity"] = get_ist_now().isoformat()
        
        await db.cases.update_one({"case_id": case_id}, {"$set": update_data})
        
        await log_audit(
            workspace_id=case["workspace_id"],
            user_id=user["user_id"],
            user_email=user["email"],
            action="case_updated",
            resource_type="case",
            resource_id=case_id,
            details=update_data,
            ip_address=request.client.host if request.client else None
        )
    
    updated_case = await db.cases.find_one({"case_id": case_id}, {"_id": 0})
    return updated_case

# ==================== DOCUMENT ROUTES ====================

@api_router.post("/cases/{case_id}/documents")
async def upload_document(
    case_id: str,
    request: Request,
    file: UploadFile = File(...)
):
    """Upload document to case - Lead/Junior Analyst only"""
    user = await get_current_user(request)
    await require_role(user, [UserRole.FIRM_ADMIN, UserRole.LEAD_ANALYST, UserRole.JUNIOR_ANALYST])
    
    case = await db.cases.find_one({"case_id": case_id}, {"_id": 0})
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    
    await require_workspace_member(user, case["workspace_id"])
    
    # Check document count limit
    doc_count = await db.documents.count_documents({"case_id": case_id})
    if doc_count >= 20:
        raise HTTPException(status_code=400, detail="Maximum 20 documents per case")
    
    # Check file size (50MB max)
    content = await file.read()
    if len(content) > 50 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File size exceeds 50MB limit")
    
    # Determine file type
    filename = file.filename or "unknown"
    file_ext = filename.split(".")[-1].lower() if "." in filename else ""
    
    allowed_types = ["pdf", "docx", "xlsx", "png", "jpg", "jpeg", "webp"]
    if file_ext not in allowed_types:
        raise HTTPException(status_code=400, detail=f"File type not allowed. Allowed: {', '.join(allowed_types)}")
    
    document_id = generate_id("doc")
    now = get_ist_now().isoformat()
    
    # Store document content as base64
    content_b64 = base64.b64encode(content).decode('utf-8')
    
    document = {
        "document_id": document_id,
        "case_id": case_id,
        "workspace_id": case["workspace_id"],
        "filename": filename,
        "file_type": file_ext,
        "file_size": len(content),
        "content_b64": content_b64,
        "status": DocumentStatus.PENDING.value,
        "extracted_text": None,
        "ocr_confidence": None,
        "uploaded_by": user["user_id"],
        "uploaded_at": now
    }
    await db.documents.insert_one(document)
    
    # Update case document count
    await db.cases.update_one(
        {"case_id": case_id},
        {"$inc": {"document_count": 1}, "$set": {"last_activity": now, "updated_at": now}}
    )
    
    await log_audit(
        workspace_id=case["workspace_id"],
        user_id=user["user_id"],
        user_email=user["email"],
        action="document_uploaded",
        resource_type="document",
        resource_id=document_id,
        details={"filename": filename, "file_type": file_ext, "file_size": len(content)},
        ip_address=request.client.host if request.client else None
    )
    
    # Return document without content
    doc_response = {k: v for k, v in document.items() if k != "content_b64"}
    doc_response.pop("_id", None)
    return doc_response

@api_router.get("/cases/{case_id}/documents")
async def list_documents(case_id: str, request: Request):
    """List all documents in case"""
    user = await get_current_user(request)
    
    case = await db.cases.find_one({"case_id": case_id}, {"_id": 0})
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    
    await require_workspace_member(user, case["workspace_id"])
    
    # Exclude content_b64 from response
    documents = await db.documents.find(
        {"case_id": case_id},
        {"_id": 0, "content_b64": 0}
    ).to_list(100)
    
    return documents

@api_router.get("/documents/{document_id}")
async def get_document(document_id: str, request: Request):
    """Get document details (without content)"""
    user = await get_current_user(request)
    
    document = await db.documents.find_one({"document_id": document_id}, {"_id": 0, "content_b64": 0})
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    
    await require_workspace_member(user, document["workspace_id"])
    
    return document

@api_router.delete("/documents/{document_id}")
async def delete_document(document_id: str, request: Request):
    """Delete document - Lead/Junior Analyst only"""
    user = await get_current_user(request)
    await require_role(user, [UserRole.FIRM_ADMIN, UserRole.LEAD_ANALYST, UserRole.JUNIOR_ANALYST])
    
    document = await db.documents.find_one({"document_id": document_id}, {"_id": 0})
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    
    await require_workspace_member(user, document["workspace_id"])
    
    await db.documents.delete_one({"document_id": document_id})
    
    # Update case document count
    await db.cases.update_one(
        {"case_id": document["case_id"]},
        {"$inc": {"document_count": -1}, "$set": {"last_activity": get_ist_now().isoformat()}}
    )
    
    await log_audit(
        workspace_id=document["workspace_id"],
        user_id=user["user_id"],
        user_email=user["email"],
        action="document_deleted",
        resource_type="document",
        resource_id=document_id,
        details={"filename": document["filename"]},
        ip_address=request.client.host if request.client else None
    )
    
    return {"message": "Document deleted"}

# ==================== AI ANALYSIS ROUTES ====================

CREDIT_COSTS = {
    AnalysisType.ENTITY_EXTRACTION: 3,
    AnalysisType.CONTRADICTION_DETECTION: 5,
    AnalysisType.RISK_SCORING: 8,
    AnalysisType.FINAL_REPORT: 20,
    AnalysisType.MONTE_CARLO: 15,
    AnalysisType.TEMPORAL_TRAJECTORY: 10,
    AnalysisType.VISION_ANALYSIS: 5
}

async def run_ai_analysis(prompt: str, timeout: int = 60) -> str:
    """Run AI analysis using Gemini 3 Flash"""
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"analysis_{uuid.uuid4().hex[:8]}",
            system_message="You are a financial due diligence AI assistant. Analyze documents and provide structured analysis with confidence scores. Always be precise and evidence-based. Never fabricate data - if information is not available, state 'Data not available in provided documents'. Use Indian financial terminology (lakhs, crores, April-March FY)."
        ).with_model("gemini", "gemini-3-flash-preview")
        
        user_message = UserMessage(text=prompt)
        response = await asyncio.wait_for(
            chat.send_message(user_message),
            timeout=timeout
        )
        return response
    except asyncio.TimeoutError:
        raise HTTPException(status_code=504, detail="AI analysis timed out after 60 seconds")
    except Exception as e:
        logger.error(f"AI analysis error: {e}")
        raise HTTPException(status_code=500, detail=f"AI analysis failed: {str(e)}")

async def run_vision_analysis(image_b64: str, prompt: str, timeout: int = 60) -> str:
    """Run vision analysis using Gemini 3 Flash"""
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent
        
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"vision_{uuid.uuid4().hex[:8]}",
            system_message="You are a financial document analysis AI with vision capabilities. Analyze document images for content extraction, detect stamps/signatures/watermarks, identify document types from visual layout, and extract table data. Be precise and provide confidence scores."
        ).with_model("gemini", "gemini-3-flash-preview")
        
        image_content = ImageContent(image_base64=image_b64)
        user_message = UserMessage(text=prompt, image_contents=[image_content])
        
        response = await asyncio.wait_for(
            chat.send_message(user_message),
            timeout=timeout
        )
        return response
    except asyncio.TimeoutError:
        raise HTTPException(status_code=504, detail="Vision analysis timed out after 60 seconds")
    except Exception as e:
        logger.error(f"Vision analysis error: {e}")
        raise HTTPException(status_code=500, detail=f"Vision analysis failed: {str(e)}")

@api_router.post("/documents/{document_id}/extract")
async def extract_document_entities(document_id: str, request: Request):
    """Run entity extraction on document - 3 credits"""
    user = await get_current_user(request)
    await require_role(user, [UserRole.FIRM_ADMIN, UserRole.LEAD_ANALYST, UserRole.JUNIOR_ANALYST])
    
    document = await db.documents.find_one({"document_id": document_id}, {"_id": 0})
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    
    await require_workspace_member(user, document["workspace_id"])
    
    credit_cost = CREDIT_COSTS[AnalysisType.ENTITY_EXTRACTION]
    
    # Deduct credits BEFORE API call
    if not await deduct_credits(
        document["workspace_id"], 
        user["user_id"], 
        credit_cost,
        f"Entity extraction: {document['filename']}",
        AnalysisType.ENTITY_EXTRACTION,
        document["case_id"]
    ):
        raise HTTPException(status_code=402, detail="Insufficient credits")
    
    try:
        # Determine if vision analysis needed
        is_image = document["file_type"] in ["png", "jpg", "jpeg", "webp"]
        
        if is_image:
            prompt = """Analyze this document image and extract:
1. Named entities: people (with roles), companies (with registration numbers if visible), amounts (in ₹ with lakhs/crores format), dates, locations
2. Relationships between entities
3. Key financial figures: revenue, profit, debt, investment amounts
4. Regulatory references: SEBI, RBI, MCA, ROC filings
5. Document type identification from visual layout
6. Detected stamps, signatures, watermarks
7. Any handwritten annotations

For each extracted item, provide a confidence score (0-100).

Return as JSON:
{
    "document_type": "string",
    "entities": {
        "people": [{"name": "string", "role": "string", "confidence": number}],
        "companies": [{"name": "string", "registration": "string", "confidence": number}],
        "amounts": [{"value": "string", "context": "string", "confidence": number}],
        "dates": [{"date": "string", "context": "string", "confidence": number}],
        "locations": [{"name": "string", "confidence": number}]
    },
    "relationships": [{"from": "string", "to": "string", "type": "string", "confidence": number}],
    "financial_figures": {
        "revenue": {"value": "string", "period": "string", "confidence": number},
        "profit": {"value": "string", "period": "string", "confidence": number},
        "debt": {"value": "string", "confidence": number},
        "investments": [{"amount": "string", "type": "string", "confidence": number}]
    },
    "regulatory_references": [{"body": "string", "reference": "string", "confidence": number}],
    "visual_elements": {
        "stamps": [{"description": "string"}],
        "signatures": number,
        "watermarks": [{"text": "string"}],
        "handwritten_notes": [{"content": "string", "confidence": number}]
    },
    "ocr_quality": "high|medium|low",
    "extraction_confidence": number
}"""
            
            response = await run_vision_analysis(document["content_b64"], prompt)
        else:
            # For non-image files, we'd need actual text extraction
            # For MVP, we'll simulate with the stored text or mark as pending
            prompt = f"""Analyze this document text and extract:
1. Named entities: people (with roles), companies, amounts (in ₹ with lakhs/crores format), dates, locations
2. Relationships between entities
3. Key financial figures: revenue, profit, debt, investment amounts
4. Regulatory references: SEBI, RBI, MCA, ROC filings

For each extracted item, provide a confidence score (0-100).

Document: {document.get('extracted_text', '[Document text not yet extracted - this is a placeholder for PDF/DOCX extraction]')}

Return as JSON:
{{
    "entities": {{
        "people": [{{"name": "string", "role": "string", "confidence": number}}],
        "companies": [{{"name": "string", "registration": "string", "confidence": number}}],
        "amounts": [{{"value": "string", "context": "string", "confidence": number}}],
        "dates": [{{"date": "string", "context": "string", "confidence": number}}],
        "locations": [{{"name": "string", "confidence": number}}]
    }},
    "relationships": [{{"from": "string", "to": "string", "type": "string", "confidence": number}}],
    "financial_figures": {{
        "revenue": {{"value": "string", "period": "string", "confidence": number}},
        "profit": {{"value": "string", "period": "string", "confidence": number}},
        "debt": {{"value": "string", "confidence": number}},
        "investments": [{{"amount": "string", "type": "string", "confidence": number}}]
    }},
    "regulatory_references": [{{"body": "string", "reference": "string", "confidence": number}}],
    "extraction_confidence": number
}}"""
            
            response = await run_ai_analysis(prompt)
        
        # Parse response
        try:
            # Try to extract JSON from response
            json_match = re.search(r'\{[\s\S]*\}', response)
            if json_match:
                results = json.loads(json_match.group())
            else:
                results = {"raw_response": response, "parse_error": "Could not extract JSON"}
        except json.JSONDecodeError:
            results = {"raw_response": response, "parse_error": "Invalid JSON"}
        
        # Determine confidence level
        extraction_confidence = results.get("extraction_confidence", 50)
        if extraction_confidence >= 80:
            confidence = ConfidenceLevel.HIGH
        elif extraction_confidence >= 60:
            confidence = ConfidenceLevel.MEDIUM
        else:
            confidence = ConfidenceLevel.LOW
        
        # Update document status
        doc_status = DocumentStatus.EXTRACTED.value
        if is_image and results.get("ocr_quality") == "low":
            doc_status = DocumentStatus.OCR_UNRELIABLE.value
        
        await db.documents.update_one(
            {"document_id": document_id},
            {"$set": {
                "status": doc_status,
                "ocr_confidence": extraction_confidence
            }}
        )
        
        # Store analysis result
        analysis_id = generate_id("analysis")
        analysis = {
            "analysis_id": analysis_id,
            "case_id": document["case_id"],
            "workspace_id": document["workspace_id"],
            "analysis_type": AnalysisType.ENTITY_EXTRACTION.value,
            "document_id": document_id,
            "results": results,
            "confidence": confidence.value,
            "credit_cost": credit_cost,
            "triggered_by": user["user_id"],
            "created_at": get_ist_now().isoformat()
        }
        await db.analyses.insert_one(analysis)
        
        # Update case analysis count
        await db.cases.update_one(
            {"case_id": document["case_id"]},
            {"$inc": {"analysis_count": 1}, "$set": {"last_activity": get_ist_now().isoformat()}}
        )
        
        await log_audit(
            workspace_id=document["workspace_id"],
            user_id=user["user_id"],
            user_email=user["email"],
            action="entity_extraction",
            resource_type="analysis",
            resource_id=analysis_id,
            details={"document_id": document_id, "confidence": confidence.value},
            ip_address=request.client.host if request.client else None,
            ai_model="gemini-3-flash-preview",
            credit_cost=credit_cost
        )
        
        analysis.pop("_id", None)
        return analysis
        
    except HTTPException:
        # Refund credits on failure
        await refund_credits(
            document["workspace_id"],
            user["user_id"],
            credit_cost,
            f"Refund: Entity extraction failed for {document['filename']}",
            document["case_id"]
        )
        raise

@api_router.post("/cases/{case_id}/contradiction-detection")
async def detect_contradictions(case_id: str, request: Request):
    """Run contradiction detection across all documents - 5 credits"""
    user = await get_current_user(request)
    await require_role(user, [UserRole.FIRM_ADMIN, UserRole.LEAD_ANALYST, UserRole.JUNIOR_ANALYST])
    
    case = await db.cases.find_one({"case_id": case_id}, {"_id": 0})
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    
    await require_workspace_member(user, case["workspace_id"])
    
    # Get all entity extractions for this case
    extractions = await db.analyses.find({
        "case_id": case_id,
        "analysis_type": AnalysisType.ENTITY_EXTRACTION.value
    }, {"_id": 0}).to_list(100)
    
    if len(extractions) < 2:
        raise HTTPException(status_code=400, detail="Need at least 2 document extractions for contradiction detection")
    
    credit_cost = CREDIT_COSTS[AnalysisType.CONTRADICTION_DETECTION]
    
    if not await deduct_credits(
        case["workspace_id"],
        user["user_id"],
        credit_cost,
        f"Contradiction detection: {case['case_name']}",
        AnalysisType.CONTRADICTION_DETECTION,
        case_id
    ):
        raise HTTPException(status_code=402, detail="Insufficient credits")
    
    try:
        # Prepare extraction summaries for AI
        extraction_summaries = []
        for ext in extractions:
            doc = await db.documents.find_one({"document_id": ext.get("document_id")}, {"_id": 0, "content_b64": 0})
            extraction_summaries.append({
                "document_id": ext.get("document_id"),
                "filename": doc.get("filename") if doc else "Unknown",
                "extracted_data": ext.get("results", {})
            })
        
        prompt = f"""Analyze these extracted data from multiple documents for contradictions and inconsistencies:

Documents:
{json.dumps(extraction_summaries, indent=2)}

Identify:
1. Conflicting financial figures (revenue, profit, debt stated differently)
2. Date inconsistencies
3. Entity relationship conflicts
4. Missing information that should be present

Return as JSON:
{{
    "contradictions": [
        {{
            "type": "financial|date|entity|relationship",
            "severity": "critical|moderate|minor",
            "description": "string",
            "document_1": {{"document_id": "string", "value": "string"}},
            "document_2": {{"document_id": "string", "value": "string"}},
            "recommendation": "string"
        }}
    ],
    "missing_information": [
        {{
            "item": "string",
            "importance": "high|medium|low",
            "expected_in": "string"
        }}
    ],
    "consistency_score": number,
    "analysis_confidence": "high|medium|low"
}}"""
        
        response = await run_ai_analysis(prompt)
        
        try:
            json_match = re.search(r'\{[\s\S]*\}', response)
            if json_match:
                results = json.loads(json_match.group())
            else:
                results = {"raw_response": response}
        except json.JSONDecodeError:
            results = {"raw_response": response}
        
        confidence = ConfidenceLevel(results.get("analysis_confidence", "medium"))
        
        analysis_id = generate_id("analysis")
        analysis = {
            "analysis_id": analysis_id,
            "case_id": case_id,
            "workspace_id": case["workspace_id"],
            "analysis_type": AnalysisType.CONTRADICTION_DETECTION.value,
            "document_id": None,
            "results": results,
            "confidence": confidence.value,
            "credit_cost": credit_cost,
            "triggered_by": user["user_id"],
            "created_at": get_ist_now().isoformat()
        }
        await db.analyses.insert_one(analysis)
        
        await db.cases.update_one(
            {"case_id": case_id},
            {"$inc": {"analysis_count": 1}, "$set": {"last_activity": get_ist_now().isoformat()}}
        )
        
        await log_audit(
            workspace_id=case["workspace_id"],
            user_id=user["user_id"],
            user_email=user["email"],
            action="contradiction_detection",
            resource_type="analysis",
            resource_id=analysis_id,
            details={"case_id": case_id},
            ip_address=request.client.host if request.client else None,
            ai_model="gemini-3-flash-preview",
            credit_cost=credit_cost
        )
        
        analysis.pop("_id", None)
        return analysis
        
    except HTTPException:
        await refund_credits(
            case["workspace_id"],
            user["user_id"],
            credit_cost,
            f"Refund: Contradiction detection failed for {case['case_name']}",
            case_id
        )
        raise

@api_router.post("/cases/{case_id}/risk-scoring")
async def calculate_risk_score(case_id: str, request: Request):
    """Calculate multi-dimensional risk score - 8 credits"""
    user = await get_current_user(request)
    await require_role(user, [UserRole.FIRM_ADMIN, UserRole.LEAD_ANALYST, UserRole.JUNIOR_ANALYST])
    
    case = await db.cases.find_one({"case_id": case_id}, {"_id": 0})
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    
    await require_workspace_member(user, case["workspace_id"])
    
    # Get workspace for risk weights
    workspace = await db.workspaces.find_one({"workspace_id": case["workspace_id"]}, {"_id": 0})
    risk_weights = workspace.get("risk_weights", {
        "financial": 0.30,
        "regulatory": 0.25,
        "reputation": 0.20,
        "operational": 0.25
    })
    
    # Get all analyses for context
    analyses = await db.analyses.find({"case_id": case_id}, {"_id": 0}).to_list(100)
    
    credit_cost = CREDIT_COSTS[AnalysisType.RISK_SCORING]
    
    if not await deduct_credits(
        case["workspace_id"],
        user["user_id"],
        credit_cost,
        f"Risk scoring: {case['case_name']}",
        AnalysisType.RISK_SCORING,
        case_id
    ):
        raise HTTPException(status_code=402, detail="Insufficient credits")
    
    try:
        prompt = f"""Based on the following case information and analyses, calculate a multi-dimensional risk assessment:

Case: {case['case_name']}
Target Entity: {case['target_entity_name']}
Entity Type: {case['entity_type']}
Investigation Type: {case['investigation_type']}

Previous Analyses:
{json.dumps([{"type": a.get("analysis_type"), "results": a.get("results")} for a in analyses], indent=2)}

Risk Weights: {json.dumps(risk_weights)}

Calculate scores from 1-10 for each dimension:
- Financial Risk: debt ratios, revenue trends, profitability
- Regulatory Risk: compliance gaps, regulatory mentions, litigation
- Reputation Risk: negative sentiment, controversies
- Operational Risk: management structure, dependency risks

For each score, provide:
- Reasoning chain (why this score)
- Supporting evidence (from the analyses)
- Confidence level (high/medium/low)

Return as JSON:
{{
    "financial_risk": {{
        "score": number,
        "reasoning": "string",
        "evidence": [{{"source": "string", "detail": "string"}}],
        "confidence": "high|medium|low"
    }},
    "regulatory_risk": {{
        "score": number,
        "reasoning": "string",
        "evidence": [{{"source": "string", "detail": "string"}}],
        "confidence": "high|medium|low"
    }},
    "reputation_risk": {{
        "score": number,
        "reasoning": "string",
        "evidence": [{{"source": "string", "detail": "string"}}],
        "confidence": "high|medium|low"
    }},
    "operational_risk": {{
        "score": number,
        "reasoning": "string",
        "evidence": [{{"source": "string", "detail": "string"}}],
        "confidence": "high|medium|low"
    }},
    "key_concerns": ["string"],
    "mitigating_factors": ["string"]
}}"""
        
        response = await run_ai_analysis(prompt)
        
        try:
            json_match = re.search(r'\{[\s\S]*\}', response)
            if json_match:
                results = json.loads(json_match.group())
            else:
                results = {"raw_response": response}
        except json.JSONDecodeError:
            results = {"raw_response": response}
        
        # Calculate composite score
        fin = results.get("financial_risk", {}).get("score", 5)
        reg = results.get("regulatory_risk", {}).get("score", 5)
        rep = results.get("reputation_risk", {}).get("score", 5)
        ops = results.get("operational_risk", {}).get("score", 5)
        
        composite = (
            fin * risk_weights.get("financial", 0.30) +
            reg * risk_weights.get("regulatory", 0.25) +
            rep * risk_weights.get("reputation", 0.20) +
            ops * risk_weights.get("operational", 0.25)
        )
        
        results["composite_score"] = round(composite, 2)
        results["has_high_risk"] = any(score >= 8 for score in [fin, reg, rep, ops])
        results["risk_weights_used"] = risk_weights
        
        analysis_id = generate_id("analysis")
        analysis = {
            "analysis_id": analysis_id,
            "case_id": case_id,
            "workspace_id": case["workspace_id"],
            "analysis_type": AnalysisType.RISK_SCORING.value,
            "document_id": None,
            "results": results,
            "confidence": "medium",
            "credit_cost": credit_cost,
            "triggered_by": user["user_id"],
            "created_at": get_ist_now().isoformat()
        }
        await db.analyses.insert_one(analysis)
        
        await db.cases.update_one(
            {"case_id": case_id},
            {"$inc": {"analysis_count": 1}, "$set": {"last_activity": get_ist_now().isoformat()}}
        )
        
        await log_audit(
            workspace_id=case["workspace_id"],
            user_id=user["user_id"],
            user_email=user["email"],
            action="risk_scoring",
            resource_type="analysis",
            resource_id=analysis_id,
            details={"case_id": case_id, "composite_score": results["composite_score"], "has_high_risk": results["has_high_risk"]},
            ip_address=request.client.host if request.client else None,
            ai_model="gemini-3-flash-preview",
            credit_cost=credit_cost
        )
        
        analysis.pop("_id", None)
        return analysis
        
    except HTTPException:
        await refund_credits(
            case["workspace_id"],
            user["user_id"],
            credit_cost,
            f"Refund: Risk scoring failed for {case['case_name']}",
            case_id
        )
        raise

@api_router.post("/cases/{case_id}/final-report")
async def generate_final_report(case_id: str, request: Request):
    """Generate final due diligence report - 20 credits - Lead Analyst only"""
    user = await get_current_user(request)
    await require_role(user, [UserRole.FIRM_ADMIN, UserRole.LEAD_ANALYST])
    
    case = await db.cases.find_one({"case_id": case_id}, {"_id": 0})
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    
    await require_workspace_member(user, case["workspace_id"])
    
    # Get workspace info for branding
    workspace = await db.workspaces.find_one({"workspace_id": case["workspace_id"]}, {"_id": 0})
    
    # Get all analyses
    analyses = await db.analyses.find({"case_id": case_id}, {"_id": 0}).to_list(100)
    
    credit_cost = CREDIT_COSTS[AnalysisType.FINAL_REPORT]
    
    if not await deduct_credits(
        case["workspace_id"],
        user["user_id"],
        credit_cost,
        f"Final report: {case['case_name']}",
        AnalysisType.FINAL_REPORT,
        case_id
    ):
        raise HTTPException(status_code=402, detail="Insufficient credits")
    
    try:
        # Check for existing report versions
        existing_reports = await db.reports.find(
            {"case_id": case_id},
            {"_id": 0}
        ).sort("version", -1).to_list(5)
        
        version = (existing_reports[0]["version"] + 1) if existing_reports else 1
        
        prompt = f"""Generate a comprehensive Due Diligence Report:

Firm: {workspace['firm_name']}
SEBI Registration: {workspace['sebi_registration_number']}

Case: {case['case_name']}
Target Entity: {case['target_entity_name']}
Entity Type: {case['entity_type']}
Investigation Type: {case['investigation_type']}
Priority: {case['priority']}

All Analyses:
{json.dumps([{"type": a.get("analysis_type"), "results": a.get("results")} for a in analyses], indent=2)}

Generate a structured report with:
1. Executive Summary (max 500 words)
2. Entity Profile
3. Financial Analysis
4. Risk Assessment (include the multi-dimensional scores if available)
5. Contradictions & Red Flags
6. Recommendations (Proceed / Proceed with Conditions / Do Not Proceed)

IMPORTANT RULES:
- Mark each section's confidence level (High/Medium/Low)
- NEVER fabricate data. Say "Data not available in provided documents" if missing
- Use hedged language: "Based on available documents, the risk profile suggests..." NOT "This is a safe investment"
- All amounts in ₹ with lakhs/crores formatting
- Use Indian financial year convention (April-March)

Return as JSON:
{{
    "executive_summary": {{
        "content": "string",
        "confidence": "high|medium|low"
    }},
    "entity_profile": {{
        "content": "string",
        "confidence": "high|medium|low"
    }},
    "financial_analysis": {{
        "content": "string",
        "key_figures": [{{"metric": "string", "value": "string", "source": "string"}}],
        "confidence": "high|medium|low"
    }},
    "risk_assessment": {{
        "content": "string",
        "scores": {{
            "financial": number,
            "regulatory": number,
            "reputation": number,
            "operational": number,
            "composite": number
        }},
        "has_high_risk": boolean,
        "confidence": "high|medium|low"
    }},
    "contradictions_red_flags": {{
        "items": [{{"description": "string", "severity": "critical|moderate|minor"}}],
        "confidence": "high|medium|low"
    }},
    "recommendation": {{
        "decision": "proceed|proceed_with_conditions|do_not_proceed",
        "conditions": ["string"],
        "rationale": "string",
        "confidence": "high|medium|low"
    }},
    "appendix_notes": "string"
}}"""
        
        response = await run_ai_analysis(prompt, timeout=90)
        
        try:
            json_match = re.search(r'\{[\s\S]*\}', response)
            if json_match:
                results = json.loads(json_match.group())
            else:
                results = {"raw_response": response}
        except json.JSONDecodeError:
            results = {"raw_response": response}
        
        # Add metadata
        results["ai_generated_disclaimer"] = "AI-Generated — Independently Verify Before Acting"
        results["generated_at"] = get_ist_now().isoformat()
        results["generated_by"] = user["email"]
        
        report_id = generate_id("report")
        report = {
            "report_id": report_id,
            "case_id": case_id,
            "workspace_id": case["workspace_id"],
            "version": version,
            "content": results,
            "status": "draft",
            "annotations": [],
            "created_by": user["user_id"],
            "created_at": get_ist_now().isoformat(),
            "updated_at": get_ist_now().isoformat()
        }
        await db.reports.insert_one(report)
        
        # Also store as analysis for tracking
        analysis_id = generate_id("analysis")
        analysis = {
            "analysis_id": analysis_id,
            "case_id": case_id,
            "workspace_id": case["workspace_id"],
            "analysis_type": AnalysisType.FINAL_REPORT.value,
            "document_id": None,
            "results": {"report_id": report_id, "version": version},
            "confidence": "medium",
            "credit_cost": credit_cost,
            "triggered_by": user["user_id"],
            "created_at": get_ist_now().isoformat()
        }
        await db.analyses.insert_one(analysis)
        
        await db.cases.update_one(
            {"case_id": case_id},
            {"$inc": {"analysis_count": 1}, "$set": {"last_activity": get_ist_now().isoformat()}}
        )
        
        await log_audit(
            workspace_id=case["workspace_id"],
            user_id=user["user_id"],
            user_email=user["email"],
            action="final_report_generated",
            resource_type="report",
            resource_id=report_id,
            details={"case_id": case_id, "version": version},
            ip_address=request.client.host if request.client else None,
            ai_model="gemini-3-flash-preview",
            credit_cost=credit_cost
        )
        
        report.pop("_id", None)
        return report
        
    except HTTPException:
        await refund_credits(
            case["workspace_id"],
            user["user_id"],
            credit_cost,
            f"Refund: Final report failed for {case['case_name']}",
            case_id
        )
        raise

@api_router.post("/cases/{case_id}/monte-carlo")
async def run_monte_carlo_simulation(case_id: str, request: Request):
    """Run Monte Carlo risk simulation - 15 credits - Lead Analyst only"""
    user = await get_current_user(request)
    await require_role(user, [UserRole.FIRM_ADMIN, UserRole.LEAD_ANALYST])
    
    case = await db.cases.find_one({"case_id": case_id}, {"_id": 0})
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    
    await require_workspace_member(user, case["workspace_id"])
    
    # Get entity extractions to check for financial variables
    extractions = await db.analyses.find({
        "case_id": case_id,
        "analysis_type": AnalysisType.ENTITY_EXTRACTION.value
    }, {"_id": 0}).to_list(100)
    
    # Count financial variables
    financial_vars = set()
    for ext in extractions:
        results = ext.get("results", {})
        fin_figs = results.get("financial_figures", {})
        if fin_figs.get("revenue", {}).get("value"):
            financial_vars.add("revenue")
        if fin_figs.get("profit", {}).get("value"):
            financial_vars.add("profit")
        if fin_figs.get("debt", {}).get("value"):
            financial_vars.add("debt")
    
    if len(financial_vars) < 3:
        raise HTTPException(
            status_code=400, 
            detail="Insufficient financial data for meaningful simulation. Upload additional financial documents. Found only: " + ", ".join(financial_vars) if financial_vars else "none"
        )
    
    credit_cost = CREDIT_COSTS[AnalysisType.MONTE_CARLO]
    
    if not await deduct_credits(
        case["workspace_id"],
        user["user_id"],
        credit_cost,
        f"Monte Carlo simulation: {case['case_name']}",
        AnalysisType.MONTE_CARLO,
        case_id
    ):
        raise HTTPException(status_code=402, detail="Insufficient credits")
    
    try:
        # Get risk scoring for base risk profile
        risk_scoring = await db.analyses.find_one({
            "case_id": case_id,
            "analysis_type": AnalysisType.RISK_SCORING.value
        }, {"_id": 0})
        
        prompt = f"""Run a Monte Carlo-style probabilistic risk simulation:

Case: {case['case_name']}
Entity: {case['target_entity_name']}

Extracted Financial Data:
{json.dumps([ext.get("results", {}).get("financial_figures", {}) for ext in extractions], indent=2)}

Base Risk Profile:
{json.dumps(risk_scoring.get("results", {}) if risk_scoring else {}, indent=2)}

Simulation Parameters:
- 1000 scenario paths
- Each input variable ±20% with correlated noise
- Model correlations between variables (e.g., if revenue drops, debt-to-equity worsens)

Generate:
1. Distribution of composite risk scores across all scenarios (histogram data)
2. Worst-case scenario (95th percentile)
3. Best-case scenario (5th percentile)
4. Sensitivity analysis: which variable causes largest risk change when stressed
5. 90% confidence interval for composite risk score

Return as JSON:
{{
    "input_assumptions": {{
        "revenue": {{"base": "string", "range": "string"}},
        "profit": {{"base": "string", "range": "string"}},
        "debt": {{"base": "string", "range": "string"}},
        "growth_rate": {{"base": "string", "range": "string"}}
    }},
    "distribution": {{
        "histogram": [{{"bucket": "1-2", "count": number}}, {{"bucket": "2-3", "count": number}}, ...],
        "mean": number,
        "median": number,
        "std_dev": number
    }},
    "scenarios": {{
        "worst_case_95": {{
            "composite_score": number,
            "description": "string",
            "key_factors": ["string"]
        }},
        "best_case_5": {{
            "composite_score": number,
            "description": "string",
            "key_factors": ["string"]
        }}
    }},
    "sensitivity_analysis": {{
        "most_sensitive_variable": "string",
        "impact_magnitude": number,
        "variables_ranked": [{{"variable": "string", "impact": number}}]
    }},
    "confidence_interval": {{
        "lower_90": number,
        "upper_90": number,
        "interpretation": "string"
    }},
    "disclaimer": "AI-Simulated — Based on Extracted Data, Not Real-World Modeling"
}}"""
        
        response = await run_ai_analysis(prompt, timeout=90)
        
        try:
            json_match = re.search(r'\{[\s\S]*\}', response)
            if json_match:
                results = json.loads(json_match.group())
            else:
                results = {"raw_response": response}
        except json.JSONDecodeError:
            results = {"raw_response": response}
        
        analysis_id = generate_id("analysis")
        analysis = {
            "analysis_id": analysis_id,
            "case_id": case_id,
            "workspace_id": case["workspace_id"],
            "analysis_type": AnalysisType.MONTE_CARLO.value,
            "document_id": None,
            "results": results,
            "confidence": "medium",
            "credit_cost": credit_cost,
            "triggered_by": user["user_id"],
            "created_at": get_ist_now().isoformat()
        }
        await db.analyses.insert_one(analysis)
        
        await db.cases.update_one(
            {"case_id": case_id},
            {"$inc": {"analysis_count": 1}, "$set": {"last_activity": get_ist_now().isoformat()}}
        )
        
        await log_audit(
            workspace_id=case["workspace_id"],
            user_id=user["user_id"],
            user_email=user["email"],
            action="monte_carlo_simulation",
            resource_type="analysis",
            resource_id=analysis_id,
            details={"case_id": case_id},
            ip_address=request.client.host if request.client else None,
            ai_model="gemini-3-flash-preview",
            credit_cost=credit_cost
        )
        
        analysis.pop("_id", None)
        return analysis
        
    except HTTPException:
        await refund_credits(
            case["workspace_id"],
            user["user_id"],
            credit_cost,
            f"Refund: Monte Carlo simulation failed for {case['case_name']}",
            case_id
        )
        raise

# ==================== ANALYSIS & REPORT ROUTES ====================

@api_router.get("/cases/{case_id}/analyses")
async def list_case_analyses(case_id: str, request: Request, analysis_type: Optional[str] = None):
    """List all analyses for a case"""
    user = await get_current_user(request)
    
    case = await db.cases.find_one({"case_id": case_id}, {"_id": 0})
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    
    await require_workspace_member(user, case["workspace_id"])
    
    query = {"case_id": case_id}
    if analysis_type:
        query["analysis_type"] = analysis_type
    
    analyses = await db.analyses.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return analyses

@api_router.get("/cases/{case_id}/reports")
async def list_case_reports(case_id: str, request: Request):
    """List all report versions for a case"""
    user = await get_current_user(request)
    
    case = await db.cases.find_one({"case_id": case_id}, {"_id": 0})
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    
    await require_workspace_member(user, case["workspace_id"])
    
    reports = await db.reports.find({"case_id": case_id}, {"_id": 0}).sort("version", -1).to_list(10)
    return reports

@api_router.get("/reports/{report_id}")
async def get_report(report_id: str, request: Request):
    """Get full report content"""
    user = await get_current_user(request)
    
    report = await db.reports.find_one({"report_id": report_id}, {"_id": 0})
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    await require_workspace_member(user, report["workspace_id"])
    
    return report

@api_router.post("/reports/{report_id}/annotate")
async def add_report_annotation(report_id: str, request: Request):
    """Add analyst annotation to report - tracks overrides"""
    user = await get_current_user(request)
    await require_role(user, [UserRole.FIRM_ADMIN, UserRole.LEAD_ANALYST, UserRole.JUNIOR_ANALYST])
    
    report = await db.reports.find_one({"report_id": report_id}, {"_id": 0})
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    await require_workspace_member(user, report["workspace_id"])
    
    body = await request.json()
    section = body.get("section")
    annotation = body.get("annotation")
    justification = body.get("justification")
    
    if not all([section, annotation, justification]):
        raise HTTPException(status_code=400, detail="Section, annotation, and justification required")
    
    annotation_entry = {
        "annotation_id": generate_id("annot"),
        "section": section,
        "annotation": annotation,
        "justification": justification,
        "created_by": user["user_id"],
        "created_by_email": user["email"],
        "created_at": get_ist_now().isoformat()
    }
    
    await db.reports.update_one(
        {"report_id": report_id},
        {
            "$push": {"annotations": annotation_entry},
            "$set": {"updated_at": get_ist_now().isoformat()}
        }
    )
    
    await log_audit(
        workspace_id=report["workspace_id"],
        user_id=user["user_id"],
        user_email=user["email"],
        action="report_annotated",
        resource_type="report",
        resource_id=report_id,
        details={"section": section, "annotation": annotation, "justification": justification},
        ip_address=request.client.host if request.client else None
    )
    
    return annotation_entry

@api_router.put("/reports/{report_id}/status")
async def update_report_status(report_id: str, request: Request):
    """Approve/finalize report - Lead Analyst only"""
    user = await get_current_user(request)
    await require_role(user, [UserRole.FIRM_ADMIN, UserRole.LEAD_ANALYST])
    
    report = await db.reports.find_one({"report_id": report_id}, {"_id": 0})
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    await require_workspace_member(user, report["workspace_id"])
    
    body = await request.json()
    new_status = body.get("status")
    
    if new_status not in ["draft", "approved", "finalized"]:
        raise HTTPException(status_code=400, detail="Invalid status")
    
    old_status = report.get("status")
    
    await db.reports.update_one(
        {"report_id": report_id},
        {"$set": {"status": new_status, "updated_at": get_ist_now().isoformat()}}
    )
    
    await log_audit(
        workspace_id=report["workspace_id"],
        user_id=user["user_id"],
        user_email=user["email"],
        action="report_status_changed",
        resource_type="report",
        resource_id=report_id,
        details={"old_status": old_status, "new_status": new_status},
        ip_address=request.client.host if request.client else None
    )
    
    return {"message": f"Report status updated to {new_status}"}

# ==================== AUDIT TRAIL ROUTES ====================

@api_router.get("/audit-trail")
async def get_audit_trail(
    request: Request,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    user_id: Optional[str] = None,
    action: Optional[str] = None,
    case_id: Optional[str] = None,
    limit: int = Query(default=100, le=500)
):
    """Get audit trail - Compliance Officer or Firm Admin only"""
    user = await get_current_user(request)
    await require_role(user, [UserRole.FIRM_ADMIN, UserRole.COMPLIANCE_OFFICER])
    
    query = {"workspace_id": user["workspace_id"]}
    
    if start_date:
        query["timestamp"] = {"$gte": start_date}
    if end_date:
        if "timestamp" in query:
            query["timestamp"]["$lte"] = end_date
        else:
            query["timestamp"] = {"$lte": end_date}
    if user_id:
        query["user_id"] = user_id
    if action:
        query["action"] = action
    if case_id:
        query["$or"] = [
            {"resource_id": case_id},
            {"details.case_id": case_id}
        ]
    
    entries = await db.audit_trail.find(query, {"_id": 0}).sort("timestamp", -1).to_list(limit)
    return entries

@api_router.get("/audit-trail/export")
async def export_audit_trail(
    request: Request,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None
):
    """Export audit trail as CSV - Compliance Officer only"""
    user = await get_current_user(request)
    await require_role(user, [UserRole.FIRM_ADMIN, UserRole.COMPLIANCE_OFFICER])
    
    query = {"workspace_id": user["workspace_id"]}
    if start_date:
        query["timestamp"] = {"$gte": start_date}
    if end_date:
        if "timestamp" in query:
            query["timestamp"]["$lte"] = end_date
        else:
            query["timestamp"] = {"$lte": end_date}
    
    entries = await db.audit_trail.find(query, {"_id": 0}).sort("timestamp", -1).to_list(10000)
    
    # Convert to CSV format
    import csv
    import io
    
    output = io.StringIO()
    if entries:
        writer = csv.DictWriter(output, fieldnames=entries[0].keys())
        writer.writeheader()
        for entry in entries:
            # Flatten details dict for CSV
            flat_entry = {k: json.dumps(v) if isinstance(v, dict) else v for k, v in entry.items()}
            writer.writerow(flat_entry)
    
    csv_content = output.getvalue()
    
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=audit_trail.csv"}
    )

# ==================== DASHBOARD & METRICS ====================

@api_router.get("/dashboard/overview")
async def get_dashboard_overview(request: Request):
    """Get workspace dashboard metrics"""
    user = await get_current_user(request)
    
    if not user.get("workspace_id"):
        return {"error": "No workspace assigned"}
    
    workspace_id = user["workspace_id"]
    
    # Get workspace
    workspace = await db.workspaces.find_one({"workspace_id": workspace_id}, {"_id": 0})
    
    # Count active cases
    active_cases = await db.cases.count_documents({"workspace_id": workspace_id, "status": "active"})
    total_cases = await db.cases.count_documents({"workspace_id": workspace_id})
    
    # Count documents
    total_documents = await db.documents.count_documents({"workspace_id": workspace_id})
    
    # Count analyses
    total_analyses = await db.analyses.count_documents({"workspace_id": workspace_id})
    
    # Get risk distribution
    risk_analyses = await db.analyses.find({
        "workspace_id": workspace_id,
        "analysis_type": AnalysisType.RISK_SCORING.value
    }, {"_id": 0, "results": 1}).to_list(100)
    
    risk_distribution = {"low": 0, "medium": 0, "high": 0}
    for ra in risk_analyses:
        composite = ra.get("results", {}).get("composite_score", 5)
        if composite <= 3:
            risk_distribution["low"] += 1
        elif composite <= 6:
            risk_distribution["medium"] += 1
        else:
            risk_distribution["high"] += 1
    
    # Get credit consumption over time (last 30 days)
    thirty_days_ago = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()
    credit_transactions = await db.credit_ledger.find({
        "workspace_id": workspace_id,
        "created_at": {"$gte": thirty_days_ago}
    }, {"_id": 0}).sort("created_at", 1).to_list(1000)
    
    # Aggregate by day
    credit_by_day = {}
    for txn in credit_transactions:
        day = txn["created_at"][:10]  # YYYY-MM-DD
        if day not in credit_by_day:
            credit_by_day[day] = 0
        if txn["transaction_type"] == "debit":
            credit_by_day[day] += abs(txn["amount"])
    
    credit_consumption = [{"date": k, "credits": v} for k, v in sorted(credit_by_day.items())]
    
    # Upcoming deadlines
    upcoming_cases = await db.cases.find({
        "workspace_id": workspace_id,
        "status": "active",
        "deadline": {"$ne": None}
    }, {"_id": 0}).sort("deadline", 1).to_list(10)
    
    return {
        "workspace": {
            "firm_name": workspace.get("firm_name"),
            "credits": workspace.get("credits", 0)
        },
        "metrics": {
            "active_cases": active_cases,
            "total_cases": total_cases,
            "total_documents": total_documents,
            "total_analyses": total_analyses
        },
        "risk_distribution": risk_distribution,
        "credit_consumption": credit_consumption,
        "upcoming_deadlines": upcoming_cases
    }

@api_router.get("/dashboard/case/{case_id}")
async def get_case_dashboard(case_id: str, request: Request):
    """Get case-specific dashboard"""
    user = await get_current_user(request)
    
    case = await db.cases.find_one({"case_id": case_id}, {"_id": 0})
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    
    await require_workspace_member(user, case["workspace_id"])
    
    # Get documents with extraction status
    documents = await db.documents.find(
        {"case_id": case_id},
        {"_id": 0, "content_b64": 0}
    ).to_list(50)
    
    # Get analysis pipeline progress
    analyses = await db.analyses.find({"case_id": case_id}, {"_id": 0}).to_list(100)
    
    pipeline_status = {
        "entity_extraction": {"completed": 0, "total": len(documents)},
        "contradiction_detection": {"completed": False},
        "risk_scoring": {"completed": False},
        "final_report": {"completed": False},
        "monte_carlo": {"completed": False}
    }
    
    for analysis in analyses:
        atype = analysis.get("analysis_type")
        if atype == AnalysisType.ENTITY_EXTRACTION.value:
            pipeline_status["entity_extraction"]["completed"] += 1
        elif atype == AnalysisType.CONTRADICTION_DETECTION.value:
            pipeline_status["contradiction_detection"]["completed"] = True
        elif atype == AnalysisType.RISK_SCORING.value:
            pipeline_status["risk_scoring"]["completed"] = True
        elif atype == AnalysisType.FINAL_REPORT.value:
            pipeline_status["final_report"]["completed"] = True
        elif atype == AnalysisType.MONTE_CARLO.value:
            pipeline_status["monte_carlo"]["completed"] = True
    
    # Get latest risk scores
    risk_scoring = await db.analyses.find_one({
        "case_id": case_id,
        "analysis_type": AnalysisType.RISK_SCORING.value
    }, {"_id": 0})
    
    # Get contradictions
    contradictions = await db.analyses.find_one({
        "case_id": case_id,
        "analysis_type": AnalysisType.CONTRADICTION_DETECTION.value
    }, {"_id": 0})
    
    return {
        "case": case,
        "documents": documents,
        "pipeline_status": pipeline_status,
        "risk_scores": risk_scoring.get("results") if risk_scoring else None,
        "contradictions": contradictions.get("results") if contradictions else None
    }

# ==================== SEARCH ====================

@api_router.get("/search")
async def full_text_search(request: Request, q: str = Query(..., min_length=2)):
    """Full-text search across documents and reports"""
    user = await get_current_user(request)
    
    workspace_id = user.get("workspace_id")
    if not workspace_id:
        return {"results": []}
    
    # Search cases
    cases = await db.cases.find({
        "workspace_id": workspace_id,
        "$or": [
            {"case_name": {"$regex": q, "$options": "i"}},
            {"target_entity_name": {"$regex": q, "$options": "i"}},
            {"notes": {"$regex": q, "$options": "i"}}
        ]
    }, {"_id": 0}).to_list(20)
    
    # Search documents
    documents = await db.documents.find({
        "workspace_id": workspace_id,
        "$or": [
            {"filename": {"$regex": q, "$options": "i"}},
            {"extracted_text": {"$regex": q, "$options": "i"}}
        ]
    }, {"_id": 0, "content_b64": 0}).to_list(20)
    
    return {
        "query": q,
        "results": {
            "cases": cases,
            "documents": documents
        }
    }

# ==================== HEALTH CHECK ====================

@api_router.get("/")
async def root():
    return {"message": "VettAI API", "version": "1.0.0"}

@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": get_ist_now().isoformat()}

# Include the router
app.include_router(api_router)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
