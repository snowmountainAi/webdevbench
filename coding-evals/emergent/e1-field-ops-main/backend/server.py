from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, Query, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import FileResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr, validator
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt
import re
from enum import Enum
import aiofiles
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image
from reportlab.lib.units import inch, cm
import io
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from apscheduler.triggers.interval import IntervalTrigger

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Config
JWT_SECRET = os.environ.get('JWT_SECRET', 'fieldops-pro-secret-key-2026')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

# File upload config
UPLOAD_DIR = ROOT_DIR / 'uploads'
UPLOAD_DIR.mkdir(exist_ok=True)
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB

# Create the main app
app = FastAPI(title="FieldOps Pro API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ===================== ENUMS =====================
class IndustryType(str, Enum):
    HVAC = "HVAC"
    PLUMBING = "Plumbing"
    ELECTRICAL = "Electrical"
    GENERAL_MAINTENANCE = "General Maintenance"
    IT_SERVICES = "IT Services"
    CUSTOM = "Custom"

class UserRole(str, Enum):
    SUPER_ADMIN = "super_admin"
    ORG_ADMIN = "org_admin"
    DISPATCHER = "dispatcher"
    TECHNICIAN = "technician"

class TicketStatus(str, Enum):
    DRAFT = "Draft"
    SUBMITTED = "Submitted"
    DISPATCHED = "Dispatched"
    EN_ROUTE = "En Route"
    ON_SITE = "On Site"
    WORK_IN_PROGRESS = "Work in Progress"
    PENDING_PARTS = "Pending Parts"
    COMPLETED = "Completed"
    INVOICED = "Invoiced"
    CLOSED = "Closed"

class Priority(str, Enum):
    P1_CRITICAL = "P1"
    P2_HIGH = "P2"
    P3_NORMAL = "P3"
    P4_LOW = "P4"

class ActivityType(str, Enum):
    TRAVEL = "Travel"
    DIAGNOSIS = "Diagnosis"
    REPAIR = "Repair"
    TESTING = "Testing"
    DOCUMENTATION = "Documentation"

# Valid ticket state transitions
VALID_TRANSITIONS = {
    TicketStatus.DRAFT: [TicketStatus.SUBMITTED],
    TicketStatus.SUBMITTED: [TicketStatus.DISPATCHED],
    TicketStatus.DISPATCHED: [TicketStatus.EN_ROUTE],
    TicketStatus.EN_ROUTE: [TicketStatus.ON_SITE],
    TicketStatus.ON_SITE: [TicketStatus.WORK_IN_PROGRESS],
    TicketStatus.WORK_IN_PROGRESS: [TicketStatus.PENDING_PARTS, TicketStatus.COMPLETED],
    TicketStatus.PENDING_PARTS: [TicketStatus.WORK_IN_PROGRESS],
    TicketStatus.COMPLETED: [TicketStatus.INVOICED],
    TicketStatus.INVOICED: [TicketStatus.CLOSED],
    TicketStatus.CLOSED: []
}

# ===================== UTILITY FUNCTIONS =====================
def validate_gstin(gstin: str) -> bool:
    """Validate Indian GSTIN format: 15-char ##AAAAA####A#Z#"""
    pattern = r'^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$'
    return bool(re.match(pattern, gstin))

def validate_org_code(code: str) -> bool:
    """Validate org code: 3-8 uppercase alphanumeric"""
    pattern = r'^[A-Z0-9]{3,8}$'
    return bool(re.match(pattern, code))

def format_indian_currency(amount: float) -> str:
    """Format amount in Indian lakhs system: ₹xx,xx,xxx"""
    amount = round(amount, 2)
    is_negative = amount < 0
    amount = abs(amount)
    
    s = f"{amount:.2f}"
    integer_part, decimal_part = s.split('.')
    
    if len(integer_part) <= 3:
        formatted = integer_part
    else:
        last_three = integer_part[-3:]
        remaining = integer_part[:-3]
        formatted_remaining = ','.join([remaining[max(0, i-2):i] for i in range(len(remaining), 0, -2)][::-1])
        formatted = f"{formatted_remaining},{last_three}"
    
    result = f"₹{formatted}.{decimal_part}"
    return f"-{result}" if is_negative else result

def format_date_indian(dt: datetime) -> str:
    """Format date as DD/MM/YYYY"""
    return dt.strftime("%d/%m/%Y")

def generate_ticket_id(org_code: str, seq: int) -> str:
    """Generate ticket ID: {ORG_CODE}-{YYYY}{MM}-{SEQ4}"""
    now = datetime.now(timezone.utc)
    return f"{org_code}-{now.year}{now.month:02d}-{seq:04d}"

def generate_invoice_id(org_code: str, year: int, seq: int) -> str:
    """Generate invoice ID: {ORG_CODE}-INV-{YYYY}-{SEQ}"""
    return f"{org_code}-INV-{year}-{seq:04d}"

async def get_next_sequence(collection: str, org_id: str, prefix: str = "") -> int:
    """Get next sequence number for a collection"""
    key = f"{prefix}_{org_id}" if prefix else org_id
    result = await db.sequences.find_one_and_update(
        {"_id": f"{collection}_{key}"},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=True
    )
    return result["seq"]

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_jwt_token(user_id: str, email: str, roles: List[str], org_id: Optional[str], user_type: str = "internal") -> str:
    payload = {
        "user_id": user_id,
        "email": email,
        "roles": roles,
        "org_id": org_id,
        "user_type": user_type,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def decode_jwt_token(token: str) -> dict:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ===================== AUTH DEPENDENCIES =====================
async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    token = credentials.credentials
    payload = decode_jwt_token(token)
    user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return {**user, **payload}

async def get_current_client(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    token = credentials.credentials
    payload = decode_jwt_token(token)
    if payload.get("user_type") != "client":
        raise HTTPException(status_code=403, detail="Client access required")
    client_user = await db.clients.find_one({"id": payload["user_id"]}, {"_id": 0})
    if not client_user:
        raise HTTPException(status_code=401, detail="Client not found")
    return {**client_user, **payload}

def require_roles(*allowed_roles):
    async def role_checker(current_user: dict = Depends(get_current_user)):
        user_roles = current_user.get("roles", [])
        if "super_admin" in user_roles:
            return current_user
        if not any(role in user_roles for role in allowed_roles):
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return current_user
    return role_checker

def require_tenant(current_user: dict = Depends(get_current_user)):
    """Ensure user has org_id for tenant-scoped operations"""
    if "super_admin" not in current_user.get("roles", []) and not current_user.get("org_id"):
        raise HTTPException(status_code=403, detail="Organization context required")
    return current_user

# ===================== AUDIT LOGGING =====================
async def create_audit_log(request: Request, action: str, entity_type: str, entity_id: str, 
                           changes: dict, user_id: str, org_id: Optional[str] = None):
    """Create an audit log entry"""
    client_ip = request.client.host if request.client else "unknown"
    log_entry = {
        "id": str(uuid.uuid4()),
        "action": action,
        "entity_type": entity_type,
        "entity_id": entity_id,
        "changes": changes,
        "user_id": user_id,
        "org_id": org_id,
        "ip_address": client_ip,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "is_deleted": False
    }
    await db.audit_logs.insert_one(log_entry)
    return log_entry

# ===================== PYDANTIC MODELS =====================
# Organization Models
class OrganizationCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    org_code: str = Field(..., min_length=3, max_length=8)
    gstin: str = Field(..., min_length=15, max_length=15)
    industry_type: IndustryType
    address: str = Field(..., min_length=10, max_length=500)
    billing_email: EmailStr
    timezone: str = Field(default="Asia/Kolkata")
    hourly_rate: float = Field(default=500.0)
    
    @validator('org_code')
    def validate_org_code(cls, v):
        if not validate_org_code(v.upper()):
            raise ValueError('Invalid org code format (3-8 uppercase alphanumeric)')
        return v.upper()
    
    @validator('gstin')
    def validate_gstin(cls, v):
        if not validate_gstin(v.upper()):
            raise ValueError('Invalid GSTIN format')
        return v.upper()

class OrganizationUpdate(BaseModel):
    name: Optional[str] = None
    address: Optional[str] = None
    billing_email: Optional[EmailStr] = None
    timezone: Optional[str] = None
    hourly_rate: Optional[float] = None
    logo_url: Optional[str] = None

class OrganizationResponse(BaseModel):
    id: str
    name: str
    org_code: str
    gstin: str
    industry_type: str
    address: str
    billing_email: str
    timezone: str
    hourly_rate: float
    logo_url: Optional[str] = None
    created_at: str
    is_deleted: bool = False

# User Models
class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6)
    name: str = Field(..., min_length=2)
    roles: List[UserRole]
    phone: Optional[str] = None

class UserUpdate(BaseModel):
    name: Optional[str] = None
    roles: Optional[List[UserRole]] = None
    phone: Optional[str] = None
    is_active: Optional[bool] = None

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    roles: List[str]
    org_id: Optional[str] = None
    phone: Optional[str] = None
    is_active: bool = True
    created_at: str

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class LoginResponse(BaseModel):
    token: str
    user: UserResponse

# Client Models (External Portal)
class ClientCreate(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6)
    name: str = Field(..., min_length=2)
    company_name: str
    gstin: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None

class ClientResponse(BaseModel):
    id: str
    email: str
    name: str
    company_name: str
    gstin: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    org_id: str
    created_at: str

# Ticket Models
class TicketCreate(BaseModel):
    client_id: str
    service_type: str
    priority: Priority
    description: str = Field(..., min_length=10)
    scheduled_date: str  # ISO format
    estimated_duration: float = Field(..., gt=0)  # hours
    assigned_technician_id: Optional[str] = None

class TicketUpdate(BaseModel):
    service_type: Optional[str] = None
    priority: Optional[Priority] = None
    description: Optional[str] = None
    scheduled_date: Optional[str] = None
    estimated_duration: Optional[float] = None
    assigned_technician_id: Optional[str] = None

class TicketStatusUpdate(BaseModel):
    status: TicketStatus
    signature_url: Optional[str] = None  # Required for completion

class TicketResponse(BaseModel):
    id: str
    ticket_number: str
    org_id: str
    client_id: str
    client_name: Optional[str] = None
    service_type: str
    priority: str
    description: str
    status: str
    scheduled_date: str
    estimated_duration: float
    assigned_technician_id: Optional[str] = None
    assigned_technician_name: Optional[str] = None
    signature_url: Optional[str] = None
    total_travel_time: float = 0
    total_onsite_time: float = 0
    billable_hours: float = 0
    parts_cost: float = 0
    labor_cost: float = 0
    total_cost: float = 0
    sla_response_due: Optional[str] = None
    sla_resolution_due: Optional[str] = None
    sla_breached: bool = False
    self_assigned: bool = False
    requires_admin_approval: bool = False
    created_at: str
    updated_at: str
    is_deleted: bool = False

# Time Entry Models
class TimeEntryCreate(BaseModel):
    ticket_id: str
    start_time: str  # ISO format
    end_time: str  # ISO format
    activity_type: ActivityType
    notes: Optional[str] = None

class TimeEntryResponse(BaseModel):
    id: str
    ticket_id: str
    technician_id: str
    start_time: str
    end_time: str
    duration_hours: float
    activity_type: str
    notes: Optional[str] = None
    created_at: str

# Field Note Models
class FieldNoteCreate(BaseModel):
    ticket_id: str
    note_text: str = Field(..., min_length=1)
    photo_urls: List[str] = Field(default_factory=list, max_items=5)

class FieldNoteResponse(BaseModel):
    id: str
    ticket_id: str
    technician_id: str
    note_text: str
    photo_urls: List[str]
    created_at: str

# Parts Models
class PartCreate(BaseModel):
    name: str = Field(..., min_length=2)
    sku: str = Field(..., min_length=3)
    unit_cost: float = Field(..., ge=0)
    quantity: int = Field(..., ge=0)
    reorder_threshold: int = Field(default=10)

class PartUpdate(BaseModel):
    name: Optional[str] = None
    unit_cost: Optional[float] = None
    quantity: Optional[int] = None
    reorder_threshold: Optional[int] = None

class PartResponse(BaseModel):
    id: str
    org_id: str
    name: str
    sku: str
    unit_cost: float
    quantity: int
    reorder_threshold: int
    created_at: str
    is_deleted: bool = False

class PartsRequestCreate(BaseModel):
    ticket_id: str
    part_id: str
    quantity: int = Field(..., gt=0)

class PartsRequestResponse(BaseModel):
    id: str
    ticket_id: str
    part_id: str
    part_name: str
    quantity: int
    status: str  # pending, approved, consumed
    requested_by: str
    created_at: str

# SLA Config Models
class SLAConfigCreate(BaseModel):
    priority: Priority
    response_hours: int
    resolution_hours: int

class SLAConfigResponse(BaseModel):
    id: str
    org_id: str
    priority: str
    response_hours: int
    resolution_hours: int

# Invoice Models
class InvoiceCreate(BaseModel):
    ticket_id: str

class InvoiceResponse(BaseModel):
    id: str
    invoice_number: str
    org_id: str
    ticket_id: str
    client_id: str
    client_name: str
    line_items: List[dict]
    subtotal: float
    cgst: float
    sgst: float
    total: float
    status: str  # draft, sent, paid
    created_at: str
    is_deleted: bool = False

# Rating Models
class RatingCreate(BaseModel):
    ticket_id: str
    rating: int = Field(..., ge=1, le=5)
    comment: Optional[str] = None

class RatingResponse(BaseModel):
    id: str
    ticket_id: str
    client_id: str
    rating: int
    comment: Optional[str] = None
    created_at: str

# Service Request (Client Portal)
class ServiceRequestCreate(BaseModel):
    service_type: str
    description: str = Field(..., min_length=10)
    preferred_date: str  # ISO format
    urgency: str = Field(default="normal")  # low, normal, high, critical
    photo_urls: List[str] = Field(default_factory=list)

# ===================== API ROUTES =====================

# Health Check
@api_router.get("/")
async def root():
    return {"message": "FieldOps Pro API", "version": "1.0.0"}

@api_router.get("/health")
async def health():
    return {"status": "healthy", "timestamp": datetime.now(timezone.utc).isoformat()}

# ===================== AUTH ROUTES =====================
@api_router.post("/auth/register-super-admin", response_model=LoginResponse)
async def register_super_admin(user: UserCreate):
    """Register super admin (first-time setup only)"""
    existing = await db.users.find_one({"roles": "super_admin"}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Super admin already exists")
    
    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id,
        "email": user.email.lower(),
        "password_hash": hash_password(user.password),
        "name": user.name,
        "roles": ["super_admin"],
        "org_id": None,
        "phone": user.phone,
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "is_deleted": False
    }
    await db.users.insert_one(user_doc)
    
    token = create_jwt_token(user_id, user.email, ["super_admin"], None)
    user_response = UserResponse(
        id=user_id, email=user.email, name=user.name, 
        roles=["super_admin"], org_id=None, phone=user.phone, 
        is_active=True, created_at=user_doc["created_at"]
    )
    return LoginResponse(token=token, user=user_response)

@api_router.post("/auth/login", response_model=LoginResponse)
async def login(request: LoginRequest):
    """Internal user login"""
    user = await db.users.find_one({"email": request.email.lower(), "is_deleted": False}, {"_id": 0})
    if not user or not verify_password(request.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Account disabled")
    
    token = create_jwt_token(user["id"], user["email"], user["roles"], user.get("org_id"))
    user_response = UserResponse(
        id=user["id"], email=user["email"], name=user["name"],
        roles=user["roles"], org_id=user.get("org_id"), phone=user.get("phone"),
        is_active=user.get("is_active", True), created_at=user["created_at"]
    )
    return LoginResponse(token=token, user=user_response)

@api_router.post("/auth/client-login", response_model=dict)
async def client_login(request: LoginRequest):
    """Client portal login"""
    client_user = await db.clients.find_one({"email": request.email.lower(), "is_deleted": False}, {"_id": 0})
    if not client_user or not verify_password(request.password, client_user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_jwt_token(client_user["id"], client_user["email"], ["client"], client_user["org_id"], user_type="client")
    return {
        "token": token,
        "client": ClientResponse(
            id=client_user["id"], email=client_user["email"], name=client_user["name"],
            company_name=client_user["company_name"], gstin=client_user.get("gstin"),
            phone=client_user.get("phone"), address=client_user.get("address"),
            org_id=client_user["org_id"], created_at=client_user["created_at"]
        )
    }

@api_router.get("/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    """Get current user info"""
    return UserResponse(
        id=current_user["id"], email=current_user["email"], name=current_user["name"],
        roles=current_user["roles"], org_id=current_user.get("org_id"), 
        phone=current_user.get("phone"), is_active=current_user.get("is_active", True),
        created_at=current_user["created_at"]
    )

# ===================== ORGANIZATION ROUTES =====================
@api_router.post("/organizations", response_model=OrganizationResponse)
async def create_organization(org: OrganizationCreate, request: Request, 
                              current_user: dict = Depends(require_roles("super_admin"))):
    """Create a new organization (Super Admin only)"""
    # Check for duplicate org_code
    existing = await db.organizations.find_one({"org_code": org.org_code, "is_deleted": False})
    if existing:
        raise HTTPException(status_code=400, detail="Organization code already exists")
    
    org_id = str(uuid.uuid4())
    org_doc = {
        "id": org_id,
        "name": org.name,
        "org_code": org.org_code,
        "gstin": org.gstin,
        "industry_type": org.industry_type.value,
        "address": org.address,
        "billing_email": org.billing_email,
        "timezone": org.timezone,
        "hourly_rate": org.hourly_rate,
        "logo_url": None,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "is_deleted": False
    }
    await db.organizations.insert_one(org_doc)
    
    # Create default SLA configs
    default_slas = [
        {"priority": "P1", "response_hours": 2, "resolution_hours": 4},
        {"priority": "P2", "response_hours": 4, "resolution_hours": 8},
        {"priority": "P3", "response_hours": 24, "resolution_hours": 48},
        {"priority": "P4", "response_hours": 48, "resolution_hours": 168},
    ]
    for sla in default_slas:
        await db.sla_configs.insert_one({
            "id": str(uuid.uuid4()),
            "org_id": org_id,
            **sla
        })
    
    await create_audit_log(request, "CREATE", "organization", org_id, org_doc, current_user["id"])
    return OrganizationResponse(**org_doc)

@api_router.get("/organizations", response_model=List[OrganizationResponse])
async def list_organizations(
    page: int = Query(1, ge=1),
    limit: int = Query(25, ge=1, le=100),
    current_user: dict = Depends(require_roles("super_admin"))
):
    """List all organizations (Super Admin only)"""
    skip = (page - 1) * limit
    orgs = await db.organizations.find({"is_deleted": False}, {"_id": 0}).skip(skip).limit(limit).to_list(limit)
    return [OrganizationResponse(**org) for org in orgs]

@api_router.get("/organizations/{org_id}", response_model=OrganizationResponse)
async def get_organization(org_id: str, current_user: dict = Depends(get_current_user)):
    """Get organization details"""
    # Check access
    if "super_admin" not in current_user.get("roles", []) and current_user.get("org_id") != org_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    org = await db.organizations.find_one({"id": org_id, "is_deleted": False}, {"_id": 0})
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    return OrganizationResponse(**org)

@api_router.patch("/organizations/{org_id}", response_model=OrganizationResponse)
async def update_organization(org_id: str, org_update: OrganizationUpdate, request: Request,
                              current_user: dict = Depends(require_roles("super_admin", "org_admin"))):
    """Update organization"""
    if "super_admin" not in current_user.get("roles", []) and current_user.get("org_id") != org_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    update_data = {k: v for k, v in org_update.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.organizations.find_one_and_update(
        {"id": org_id, "is_deleted": False},
        {"$set": update_data},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Organization not found")
    
    await create_audit_log(request, "UPDATE", "organization", org_id, update_data, current_user["id"], org_id)
    result.pop("_id", None)
    return OrganizationResponse(**result)

# ===================== USER ROUTES =====================
@api_router.post("/users", response_model=UserResponse)
async def create_user(user: UserCreate, request: Request,
                      current_user: dict = Depends(require_roles("super_admin", "org_admin"))):
    """Create a new user in the organization"""
    org_id = current_user.get("org_id")
    if "super_admin" not in current_user.get("roles", []) and not org_id:
        raise HTTPException(status_code=400, detail="Organization context required")
    
    # Check for duplicate email
    existing = await db.users.find_one({"email": user.email.lower(), "is_deleted": False})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id,
        "email": user.email.lower(),
        "password_hash": hash_password(user.password),
        "name": user.name,
        "roles": [r.value for r in user.roles],
        "org_id": org_id,
        "phone": user.phone,
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "is_deleted": False
    }
    await db.users.insert_one(user_doc)
    
    await create_audit_log(request, "CREATE", "user", user_id, {"email": user.email, "roles": user_doc["roles"]}, current_user["id"], org_id)
    return UserResponse(
        id=user_id, email=user.email, name=user.name, roles=user_doc["roles"],
        org_id=org_id, phone=user.phone, is_active=True, created_at=user_doc["created_at"]
    )

@api_router.get("/users", response_model=List[UserResponse])
async def list_users(
    page: int = Query(1, ge=1),
    limit: int = Query(25, ge=1, le=100),
    role: Optional[str] = None,
    current_user: dict = Depends(require_roles("super_admin", "org_admin", "dispatcher"))
):
    """List users in the organization"""
    org_id = current_user.get("org_id")
    query = {"is_deleted": False}
    
    if "super_admin" not in current_user.get("roles", []):
        query["org_id"] = org_id
    if role:
        query["roles"] = role
    
    skip = (page - 1) * limit
    users = await db.users.find(query, {"_id": 0, "password_hash": 0}).skip(skip).limit(limit).to_list(limit)
    return [UserResponse(**u) for u in users]

@api_router.get("/users/{user_id}", response_model=UserResponse)
async def get_user(user_id: str, current_user: dict = Depends(get_current_user)):
    """Get user details"""
    user = await db.users.find_one({"id": user_id, "is_deleted": False}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Check access
    if "super_admin" not in current_user.get("roles", []) and user.get("org_id") != current_user.get("org_id"):
        raise HTTPException(status_code=403, detail="Access denied")
    
    return UserResponse(**user)

@api_router.patch("/users/{user_id}", response_model=UserResponse)
async def update_user(user_id: str, user_update: UserUpdate, request: Request,
                      current_user: dict = Depends(require_roles("super_admin", "org_admin"))):
    """Update user"""
    user = await db.users.find_one({"id": user_id, "is_deleted": False}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Check access
    if "super_admin" not in current_user.get("roles", []) and user.get("org_id") != current_user.get("org_id"):
        raise HTTPException(status_code=403, detail="Access denied")
    
    update_data = {k: v for k, v in user_update.model_dump().items() if v is not None}
    if "roles" in update_data:
        update_data["roles"] = [r.value if isinstance(r, UserRole) else r for r in update_data["roles"]]
    
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.users.find_one_and_update(
        {"id": user_id, "is_deleted": False},
        {"$set": update_data},
        return_document=True
    )
    result.pop("_id", None)
    result.pop("password_hash", None)
    
    await create_audit_log(request, "UPDATE", "user", user_id, update_data, current_user["id"], current_user.get("org_id"))
    return UserResponse(**result)

@api_router.delete("/users/{user_id}")
async def delete_user(user_id: str, request: Request,
                      current_user: dict = Depends(require_roles("super_admin", "org_admin"))):
    """Soft delete user"""
    user = await db.users.find_one({"id": user_id, "is_deleted": False}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Check access
    if "super_admin" not in current_user.get("roles", []) and user.get("org_id") != current_user.get("org_id"):
        raise HTTPException(status_code=403, detail="Access denied")
    
    await db.users.update_one({"id": user_id}, {"$set": {"is_deleted": True}})
    await create_audit_log(request, "DELETE", "user", user_id, {}, current_user["id"], current_user.get("org_id"))
    return {"message": "User deleted"}

# ===================== CLIENT ROUTES =====================
@api_router.post("/clients", response_model=ClientResponse)
async def create_client(client: ClientCreate, request: Request,
                        current_user: dict = Depends(require_roles("super_admin", "org_admin", "dispatcher"))):
    """Create a new client for the organization"""
    org_id = current_user.get("org_id")
    if not org_id and "super_admin" not in current_user.get("roles", []):
        raise HTTPException(status_code=400, detail="Organization context required")
    
    # Validate GSTIN if provided
    if client.gstin and not validate_gstin(client.gstin.upper()):
        raise HTTPException(status_code=400, detail="Invalid GSTIN format")
    
    # Check for duplicate email
    existing = await db.clients.find_one({"email": client.email.lower(), "org_id": org_id, "is_deleted": False})
    if existing:
        raise HTTPException(status_code=400, detail="Client email already registered")
    
    client_id = str(uuid.uuid4())
    client_doc = {
        "id": client_id,
        "email": client.email.lower(),
        "password_hash": hash_password(client.password),
        "name": client.name,
        "company_name": client.company_name,
        "gstin": client.gstin.upper() if client.gstin else None,
        "phone": client.phone,
        "address": client.address,
        "org_id": org_id,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "is_deleted": False
    }
    await db.clients.insert_one(client_doc)
    
    await create_audit_log(request, "CREATE", "client", client_id, {"email": client.email, "company": client.company_name}, current_user["id"], org_id)
    return ClientResponse(**{k: v for k, v in client_doc.items() if k != "password_hash"})

@api_router.get("/clients", response_model=List[ClientResponse])
async def list_clients(
    page: int = Query(1, ge=1),
    limit: int = Query(25, ge=1, le=100),
    search: Optional[str] = None,
    current_user: dict = Depends(require_roles("super_admin", "org_admin", "dispatcher"))
):
    """List clients in the organization"""
    org_id = current_user.get("org_id")
    query = {"is_deleted": False}
    
    if "super_admin" not in current_user.get("roles", []):
        query["org_id"] = org_id
    
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"company_name": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}}
        ]
    
    skip = (page - 1) * limit
    clients = await db.clients.find(query, {"_id": 0, "password_hash": 0}).skip(skip).limit(limit).to_list(limit)
    return [ClientResponse(**c) for c in clients]

@api_router.get("/clients/{client_id}", response_model=ClientResponse)
async def get_client(client_id: str, current_user: dict = Depends(get_current_user)):
    """Get client details"""
    client_data = await db.clients.find_one({"id": client_id, "is_deleted": False}, {"_id": 0, "password_hash": 0})
    if not client_data:
        raise HTTPException(status_code=404, detail="Client not found")
    
    # Check access
    if "super_admin" not in current_user.get("roles", []) and client_data.get("org_id") != current_user.get("org_id"):
        raise HTTPException(status_code=403, detail="Access denied")
    
    return ClientResponse(**client_data)

# ===================== TICKET ROUTES =====================
@api_router.post("/tickets", response_model=TicketResponse)
async def create_ticket(ticket: TicketCreate, request: Request,
                        current_user: dict = Depends(require_roles("super_admin", "org_admin", "dispatcher"))):
    """Create a new service ticket"""
    org_id = current_user.get("org_id")
    if not org_id:
        raise HTTPException(status_code=400, detail="Organization context required")
    
    # Verify client exists
    client_data = await db.clients.find_one({"id": ticket.client_id, "org_id": org_id, "is_deleted": False}, {"_id": 0})
    if not client_data:
        raise HTTPException(status_code=404, detail="Client not found")
    
    # Get org for ticket ID generation
    org = await db.organizations.find_one({"id": org_id}, {"_id": 0})
    seq = await get_next_sequence("tickets", org_id)
    ticket_number = generate_ticket_id(org["org_code"], seq)
    
    # Calculate SLA times
    sla_config = await db.sla_configs.find_one({"org_id": org_id, "priority": ticket.priority.value}, {"_id": 0})
    now = datetime.now(timezone.utc)
    sla_response_due = (now + timedelta(hours=sla_config["response_hours"])).isoformat() if sla_config else None
    sla_resolution_due = (now + timedelta(hours=sla_config["resolution_hours"])).isoformat() if sla_config else None
    
    # Check if self-assigned (dispatcher assigning to themselves)
    self_assigned = False
    if ticket.assigned_technician_id and ticket.assigned_technician_id == current_user["id"]:
        if "dispatcher" in current_user.get("roles", []) and "technician" in current_user.get("roles", []):
            self_assigned = True
    
    ticket_id = str(uuid.uuid4())
    ticket_doc = {
        "id": ticket_id,
        "ticket_number": ticket_number,
        "org_id": org_id,
        "client_id": ticket.client_id,
        "service_type": ticket.service_type,
        "priority": ticket.priority.value,
        "description": ticket.description,
        "status": TicketStatus.DRAFT.value,
        "scheduled_date": ticket.scheduled_date,
        "estimated_duration": ticket.estimated_duration,
        "assigned_technician_id": ticket.assigned_technician_id,
        "signature_url": None,
        "total_travel_time": 0,
        "total_onsite_time": 0,
        "billable_hours": 0,
        "parts_cost": 0,
        "labor_cost": 0,
        "total_cost": 0,
        "sla_response_due": sla_response_due,
        "sla_resolution_due": sla_resolution_due,
        "sla_breached": False,
        "sla_paused": False,
        "sla_pause_time": None,
        "self_assigned": self_assigned,
        "requires_admin_approval": False,
        "created_at": now.isoformat(),
        "updated_at": now.isoformat(),
        "created_by": current_user["id"],
        "is_deleted": False
    }
    await db.tickets.insert_one(ticket_doc)
    
    await create_audit_log(request, "CREATE", "ticket", ticket_id, {"ticket_number": ticket_number, "priority": ticket.priority.value}, current_user["id"], org_id)
    
    # Enrich response
    ticket_doc["client_name"] = client_data.get("name")
    if ticket.assigned_technician_id:
        tech = await db.users.find_one({"id": ticket.assigned_technician_id}, {"_id": 0})
        ticket_doc["assigned_technician_name"] = tech.get("name") if tech else None
    
    return TicketResponse(**ticket_doc)

@api_router.get("/tickets", response_model=List[TicketResponse])
async def list_tickets(
    page: int = Query(1, ge=1),
    limit: int = Query(25, ge=1, le=100),
    status: Optional[str] = None,
    priority: Optional[str] = None,
    assigned_to: Optional[str] = None,
    client_id: Optional[str] = None,
    sla_breached: Optional[bool] = None,
    current_user: dict = Depends(get_current_user)
):
    """List tickets with filters"""
    org_id = current_user.get("org_id")
    query = {"is_deleted": False}
    
    if "super_admin" not in current_user.get("roles", []):
        query["org_id"] = org_id
    
    # Technicians can only see their own tickets
    if "technician" in current_user.get("roles", []) and "dispatcher" not in current_user.get("roles", []) and "org_admin" not in current_user.get("roles", []):
        query["assigned_technician_id"] = current_user["id"]
    
    if status:
        query["status"] = status
    if priority:
        query["priority"] = priority
    if assigned_to:
        query["assigned_technician_id"] = assigned_to
    if client_id:
        query["client_id"] = client_id
    if sla_breached is not None:
        query["sla_breached"] = sla_breached
    
    skip = (page - 1) * limit
    tickets = await db.tickets.find(query, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    
    # Enrich with names
    for t in tickets:
        client_data = await db.clients.find_one({"id": t["client_id"]}, {"_id": 0, "name": 1})
        t["client_name"] = client_data.get("name") if client_data else None
        if t.get("assigned_technician_id"):
            tech = await db.users.find_one({"id": t["assigned_technician_id"]}, {"_id": 0, "name": 1})
            t["assigned_technician_name"] = tech.get("name") if tech else None
    
    return [TicketResponse(**t) for t in tickets]

@api_router.get("/tickets/{ticket_id}", response_model=TicketResponse)
async def get_ticket(ticket_id: str, current_user: dict = Depends(get_current_user)):
    """Get ticket details"""
    ticket = await db.tickets.find_one({"id": ticket_id, "is_deleted": False}, {"_id": 0})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    
    # Check access
    org_id = current_user.get("org_id")
    if "super_admin" not in current_user.get("roles", []) and ticket.get("org_id") != org_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Technicians can only see their own tickets
    if "technician" in current_user.get("roles", []) and "dispatcher" not in current_user.get("roles", []) and "org_admin" not in current_user.get("roles", []):
        if ticket.get("assigned_technician_id") != current_user["id"]:
            raise HTTPException(status_code=403, detail="Access denied")
    
    # Enrich with names
    client_data = await db.clients.find_one({"id": ticket["client_id"]}, {"_id": 0, "name": 1})
    ticket["client_name"] = client_data.get("name") if client_data else None
    if ticket.get("assigned_technician_id"):
        tech = await db.users.find_one({"id": ticket["assigned_technician_id"]}, {"_id": 0, "name": 1})
        ticket["assigned_technician_name"] = tech.get("name") if tech else None
    
    return TicketResponse(**ticket)

@api_router.patch("/tickets/{ticket_id}", response_model=TicketResponse)
async def update_ticket(ticket_id: str, ticket_update: TicketUpdate, request: Request,
                        current_user: dict = Depends(require_roles("super_admin", "org_admin", "dispatcher"))):
    """Update ticket details"""
    ticket = await db.tickets.find_one({"id": ticket_id, "is_deleted": False}, {"_id": 0})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    
    org_id = current_user.get("org_id")
    if "super_admin" not in current_user.get("roles", []) and ticket.get("org_id") != org_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    update_data = {k: v for k, v in ticket_update.model_dump().items() if v is not None}
    if "priority" in update_data:
        update_data["priority"] = update_data["priority"].value if isinstance(update_data["priority"], Priority) else update_data["priority"]
    
    # Check for self-assignment
    if "assigned_technician_id" in update_data and update_data["assigned_technician_id"] == current_user["id"]:
        if "dispatcher" in current_user.get("roles", []) and "technician" in current_user.get("roles", []):
            update_data["self_assigned"] = True
    
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    result = await db.tickets.find_one_and_update(
        {"id": ticket_id, "is_deleted": False},
        {"$set": update_data},
        return_document=True
    )
    result.pop("_id", None)
    
    await create_audit_log(request, "UPDATE", "ticket", ticket_id, update_data, current_user["id"], org_id)
    
    # Enrich with names
    client_data = await db.clients.find_one({"id": result["client_id"]}, {"_id": 0, "name": 1})
    result["client_name"] = client_data.get("name") if client_data else None
    if result.get("assigned_technician_id"):
        tech = await db.users.find_one({"id": result["assigned_technician_id"]}, {"_id": 0, "name": 1})
        result["assigned_technician_name"] = tech.get("name") if tech else None
    
    return TicketResponse(**result)

@api_router.post("/tickets/{ticket_id}/status", response_model=TicketResponse)
async def update_ticket_status(ticket_id: str, status_update: TicketStatusUpdate, request: Request,
                               current_user: dict = Depends(get_current_user)):
    """Update ticket status with validation"""
    ticket = await db.tickets.find_one({"id": ticket_id, "is_deleted": False}, {"_id": 0})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    
    org_id = current_user.get("org_id")
    if "super_admin" not in current_user.get("roles", []) and ticket.get("org_id") != org_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    current_status = TicketStatus(ticket["status"])
    new_status = status_update.status
    
    # Validate state transition
    valid_next = VALID_TRANSITIONS.get(current_status, [])
    if new_status not in valid_next:
        raise HTTPException(status_code=400, detail=f"Invalid transition from {current_status.value} to {new_status.value}")
    
    # Check signature requirement for completion
    if new_status == TicketStatus.COMPLETED:
        if not status_update.signature_url and not ticket.get("signature_url"):
            raise HTTPException(status_code=400, detail="Customer signature required to complete ticket")
        
        # Check self-assigned closure - requires admin approval
        if ticket.get("self_assigned"):
            if "org_admin" not in current_user.get("roles", []):
                await db.tickets.update_one(
                    {"id": ticket_id},
                    {"$set": {"requires_admin_approval": True, "updated_at": datetime.now(timezone.utc).isoformat()}}
                )
                await create_audit_log(request, "APPROVAL_REQUIRED", "ticket", ticket_id, 
                                       {"reason": "Self-assigned ticket closure requires admin approval"}, 
                                       current_user["id"], org_id)
                raise HTTPException(status_code=403, detail="Self-assigned ticket closure requires Org Admin approval")
    
    update_data = {
        "status": new_status.value,
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    if status_update.signature_url:
        update_data["signature_url"] = status_update.signature_url
    
    # Handle SLA pause/resume for Pending Parts
    if new_status == TicketStatus.PENDING_PARTS:
        update_data["sla_paused"] = True
        update_data["sla_pause_time"] = datetime.now(timezone.utc).isoformat()
    elif current_status == TicketStatus.PENDING_PARTS and new_status == TicketStatus.WORK_IN_PROGRESS:
        # Resume SLA clock
        if ticket.get("sla_pause_time"):
            pause_duration = datetime.now(timezone.utc) - datetime.fromisoformat(ticket["sla_pause_time"].replace("Z", "+00:00"))
            if ticket.get("sla_resolution_due"):
                old_due = datetime.fromisoformat(ticket["sla_resolution_due"].replace("Z", "+00:00"))
                update_data["sla_resolution_due"] = (old_due + pause_duration).isoformat()
        update_data["sla_paused"] = False
        update_data["sla_pause_time"] = None
    
    result = await db.tickets.find_one_and_update(
        {"id": ticket_id},
        {"$set": update_data},
        return_document=True
    )
    result.pop("_id", None)
    
    await create_audit_log(request, "STATUS_CHANGE", "ticket", ticket_id, 
                          {"from": current_status.value, "to": new_status.value}, 
                          current_user["id"], org_id)
    
    # Enrich with names
    client_data = await db.clients.find_one({"id": result["client_id"]}, {"_id": 0, "name": 1})
    result["client_name"] = client_data.get("name") if client_data else None
    if result.get("assigned_technician_id"):
        tech = await db.users.find_one({"id": result["assigned_technician_id"]}, {"_id": 0, "name": 1})
        result["assigned_technician_name"] = tech.get("name") if tech else None
    
    return TicketResponse(**result)

@api_router.post("/tickets/{ticket_id}/approve-closure", response_model=TicketResponse)
async def approve_ticket_closure(ticket_id: str, request: Request,
                                 current_user: dict = Depends(require_roles("org_admin"))):
    """Approve self-assigned ticket closure (Org Admin only)"""
    ticket = await db.tickets.find_one({"id": ticket_id, "is_deleted": False}, {"_id": 0})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    
    org_id = current_user.get("org_id")
    if ticket.get("org_id") != org_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    if not ticket.get("requires_admin_approval"):
        raise HTTPException(status_code=400, detail="Ticket does not require approval")
    
    update_data = {
        "status": TicketStatus.COMPLETED.value,
        "requires_admin_approval": False,
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    result = await db.tickets.find_one_and_update(
        {"id": ticket_id},
        {"$set": update_data},
        return_document=True
    )
    result.pop("_id", None)
    
    await create_audit_log(request, "APPROVAL_GRANTED", "ticket", ticket_id, 
                          {"approved_by": current_user["id"]}, 
                          current_user["id"], org_id)
    
    # Enrich with names
    client_data = await db.clients.find_one({"id": result["client_id"]}, {"_id": 0, "name": 1})
    result["client_name"] = client_data.get("name") if client_data else None
    if result.get("assigned_technician_id"):
        tech = await db.users.find_one({"id": result["assigned_technician_id"]}, {"_id": 0, "name": 1})
        result["assigned_technician_name"] = tech.get("name") if tech else None
    
    return TicketResponse(**result)

@api_router.post("/tickets/{ticket_id}/assign", response_model=TicketResponse)
async def assign_ticket(ticket_id: str, technician_id: str, request: Request,
                        current_user: dict = Depends(require_roles("super_admin", "org_admin", "dispatcher"))):
    """Assign ticket to technician with conflict detection"""
    ticket = await db.tickets.find_one({"id": ticket_id, "is_deleted": False}, {"_id": 0})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    
    org_id = current_user.get("org_id")
    if "super_admin" not in current_user.get("roles", []) and ticket.get("org_id") != org_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Verify technician exists and has technician role
    technician = await db.users.find_one({"id": technician_id, "org_id": org_id, "is_deleted": False}, {"_id": 0})
    if not technician or "technician" not in technician.get("roles", []):
        raise HTTPException(status_code=404, detail="Technician not found")
    
    # Check for scheduling conflicts
    scheduled_date = ticket.get("scheduled_date")
    if scheduled_date:
        conflicting = await db.tickets.find_one({
            "assigned_technician_id": technician_id,
            "scheduled_date": scheduled_date,
            "id": {"$ne": ticket_id},
            "status": {"$nin": [TicketStatus.COMPLETED.value, TicketStatus.INVOICED.value, TicketStatus.CLOSED.value]},
            "is_deleted": False
        }, {"_id": 0})
        
        if conflicting:
            # Block if both are P1
            if ticket.get("priority") == "P1" and conflicting.get("priority") == "P1":
                raise HTTPException(status_code=409, detail="Cannot assign: Technician has a conflicting P1 ticket at the same time")
    
    # Check for self-assignment
    self_assigned = technician_id == current_user["id"] and "dispatcher" in current_user.get("roles", []) and "technician" in current_user.get("roles", [])
    
    update_data = {
        "assigned_technician_id": technician_id,
        "self_assigned": self_assigned,
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    # Auto-transition to DISPATCHED if currently SUBMITTED
    if ticket["status"] == TicketStatus.SUBMITTED.value:
        update_data["status"] = TicketStatus.DISPATCHED.value
    
    result = await db.tickets.find_one_and_update(
        {"id": ticket_id},
        {"$set": update_data},
        return_document=True
    )
    result.pop("_id", None)
    
    audit_changes = {"assigned_to": technician_id}
    if self_assigned:
        audit_changes["self_assigned"] = True
    
    await create_audit_log(request, "ASSIGN", "ticket", ticket_id, audit_changes, current_user["id"], org_id)
    
    # Enrich with names
    client_data = await db.clients.find_one({"id": result["client_id"]}, {"_id": 0, "name": 1})
    result["client_name"] = client_data.get("name") if client_data else None
    result["assigned_technician_name"] = technician.get("name")
    
    return TicketResponse(**result)

# ===================== TIME ENTRY ROUTES =====================
@api_router.post("/time-entries", response_model=TimeEntryResponse)
async def create_time_entry(entry: TimeEntryCreate, request: Request,
                            current_user: dict = Depends(require_roles("technician"))):
    """Log time entry for a ticket"""
    ticket = await db.tickets.find_one({"id": entry.ticket_id, "is_deleted": False}, {"_id": 0})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    
    # Technicians can only log time for their own tickets
    if ticket.get("assigned_technician_id") != current_user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Calculate duration
    start = datetime.fromisoformat(entry.start_time.replace("Z", "+00:00"))
    end = datetime.fromisoformat(entry.end_time.replace("Z", "+00:00"))
    duration_hours = (end - start).total_seconds() / 3600
    
    if duration_hours <= 0:
        raise HTTPException(status_code=400, detail="End time must be after start time")
    
    entry_id = str(uuid.uuid4())
    entry_doc = {
        "id": entry_id,
        "ticket_id": entry.ticket_id,
        "technician_id": current_user["id"],
        "start_time": entry.start_time,
        "end_time": entry.end_time,
        "duration_hours": round(duration_hours, 2),
        "activity_type": entry.activity_type.value,
        "notes": entry.notes,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.time_entries.insert_one(entry_doc)
    
    # Update ticket totals
    update_fields = {}
    if entry.activity_type == ActivityType.TRAVEL:
        update_fields["total_travel_time"] = ticket.get("total_travel_time", 0) + duration_hours
    else:
        update_fields["total_onsite_time"] = ticket.get("total_onsite_time", 0) + duration_hours
        update_fields["billable_hours"] = ticket.get("billable_hours", 0) + duration_hours
    
    # Recalculate labor cost
    org = await db.organizations.find_one({"id": ticket["org_id"]}, {"_id": 0})
    hourly_rate = org.get("hourly_rate", 500)
    new_billable = update_fields.get("billable_hours", ticket.get("billable_hours", 0))
    update_fields["labor_cost"] = new_billable * hourly_rate
    update_fields["total_cost"] = update_fields["labor_cost"] + ticket.get("parts_cost", 0)
    
    await db.tickets.update_one({"id": entry.ticket_id}, {"$set": update_fields})
    
    await create_audit_log(request, "CREATE", "time_entry", entry_id, 
                          {"ticket_id": entry.ticket_id, "duration": duration_hours}, 
                          current_user["id"], ticket["org_id"])
    
    return TimeEntryResponse(**entry_doc)

@api_router.get("/time-entries", response_model=List[TimeEntryResponse])
async def list_time_entries(
    ticket_id: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(25, ge=1, le=100),
    current_user: dict = Depends(get_current_user)
):
    """List time entries"""
    query = {}
    
    # Technicians can only see their own entries
    if "technician" in current_user.get("roles", []) and "org_admin" not in current_user.get("roles", []):
        query["technician_id"] = current_user["id"]
    
    if ticket_id:
        query["ticket_id"] = ticket_id
    
    skip = (page - 1) * limit
    entries = await db.time_entries.find(query, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return [TimeEntryResponse(**e) for e in entries]

# ===================== FIELD NOTES ROUTES =====================
@api_router.post("/field-notes", response_model=FieldNoteResponse)
async def create_field_note(note: FieldNoteCreate, request: Request,
                            current_user: dict = Depends(require_roles("technician"))):
    """Create field note for a ticket"""
    ticket = await db.tickets.find_one({"id": note.ticket_id, "is_deleted": False}, {"_id": 0})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    
    # Technicians can only add notes to their own tickets
    if ticket.get("assigned_technician_id") != current_user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    if len(note.photo_urls) > 5:
        raise HTTPException(status_code=400, detail="Maximum 5 photos per note")
    
    note_id = str(uuid.uuid4())
    note_doc = {
        "id": note_id,
        "ticket_id": note.ticket_id,
        "technician_id": current_user["id"],
        "note_text": note.note_text,
        "photo_urls": note.photo_urls,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.field_notes.insert_one(note_doc)
    
    await create_audit_log(request, "CREATE", "field_note", note_id, 
                          {"ticket_id": note.ticket_id}, 
                          current_user["id"], ticket["org_id"])
    
    return FieldNoteResponse(**note_doc)

@api_router.get("/field-notes", response_model=List[FieldNoteResponse])
async def list_field_notes(
    ticket_id: str,
    page: int = Query(1, ge=1),
    limit: int = Query(25, ge=1, le=100),
    current_user: dict = Depends(get_current_user)
):
    """List field notes for a ticket"""
    ticket = await db.tickets.find_one({"id": ticket_id, "is_deleted": False}, {"_id": 0})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    
    org_id = current_user.get("org_id")
    if "super_admin" not in current_user.get("roles", []) and ticket.get("org_id") != org_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    skip = (page - 1) * limit
    notes = await db.field_notes.find({"ticket_id": ticket_id}, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return [FieldNoteResponse(**n) for n in notes]

# ===================== PARTS INVENTORY ROUTES =====================
@api_router.post("/parts", response_model=PartResponse)
async def create_part(part: PartCreate, request: Request,
                      current_user: dict = Depends(require_roles("super_admin", "org_admin"))):
    """Create a new part in inventory"""
    org_id = current_user.get("org_id")
    if not org_id and "super_admin" not in current_user.get("roles", []):
        raise HTTPException(status_code=400, detail="Organization context required")
    
    # Check for duplicate SKU
    existing = await db.parts.find_one({"sku": part.sku.upper(), "org_id": org_id, "is_deleted": False})
    if existing:
        raise HTTPException(status_code=400, detail="SKU already exists")
    
    part_id = str(uuid.uuid4())
    part_doc = {
        "id": part_id,
        "org_id": org_id,
        "name": part.name,
        "sku": part.sku.upper(),
        "unit_cost": part.unit_cost,
        "quantity": part.quantity,
        "reorder_threshold": part.reorder_threshold,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "is_deleted": False
    }
    await db.parts.insert_one(part_doc)
    
    await create_audit_log(request, "CREATE", "part", part_id, {"sku": part.sku, "name": part.name}, current_user["id"], org_id)
    return PartResponse(**part_doc)

@api_router.get("/parts", response_model=List[PartResponse])
async def list_parts(
    page: int = Query(1, ge=1),
    limit: int = Query(25, ge=1, le=100),
    search: Optional[str] = None,
    low_stock: Optional[bool] = None,
    current_user: dict = Depends(get_current_user)
):
    """List parts in inventory"""
    org_id = current_user.get("org_id")
    query = {"is_deleted": False}
    
    if "super_admin" not in current_user.get("roles", []):
        query["org_id"] = org_id
    
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"sku": {"$regex": search, "$options": "i"}}
        ]
    
    if low_stock:
        query["$expr"] = {"$lte": ["$quantity", "$reorder_threshold"]}
    
    skip = (page - 1) * limit
    parts = await db.parts.find(query, {"_id": 0}).skip(skip).limit(limit).to_list(limit)
    return [PartResponse(**p) for p in parts]

@api_router.patch("/parts/{part_id}", response_model=PartResponse)
async def update_part(part_id: str, part_update: PartUpdate, request: Request,
                      current_user: dict = Depends(require_roles("super_admin", "org_admin"))):
    """Update part details"""
    part = await db.parts.find_one({"id": part_id, "is_deleted": False}, {"_id": 0})
    if not part:
        raise HTTPException(status_code=404, detail="Part not found")
    
    org_id = current_user.get("org_id")
    if "super_admin" not in current_user.get("roles", []) and part.get("org_id") != org_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    update_data = {k: v for k, v in part_update.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.parts.find_one_and_update(
        {"id": part_id},
        {"$set": update_data},
        return_document=True
    )
    result.pop("_id", None)
    
    await create_audit_log(request, "UPDATE", "part", part_id, update_data, current_user["id"], org_id)
    return PartResponse(**result)

@api_router.post("/parts-requests", response_model=PartsRequestResponse)
async def create_parts_request(req: PartsRequestCreate, request: Request,
                               current_user: dict = Depends(require_roles("technician"))):
    """Request parts for a ticket"""
    ticket = await db.tickets.find_one({"id": req.ticket_id, "is_deleted": False}, {"_id": 0})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    
    if ticket.get("assigned_technician_id") != current_user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    part = await db.parts.find_one({"id": req.part_id, "org_id": ticket["org_id"], "is_deleted": False}, {"_id": 0})
    if not part:
        raise HTTPException(status_code=404, detail="Part not found")
    
    request_id = str(uuid.uuid4())
    request_doc = {
        "id": request_id,
        "ticket_id": req.ticket_id,
        "part_id": req.part_id,
        "quantity": req.quantity,
        "status": "pending",
        "requested_by": current_user["id"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.parts_requests.insert_one(request_doc)
    
    await create_audit_log(request, "CREATE", "parts_request", request_id, 
                          {"ticket_id": req.ticket_id, "part_id": req.part_id, "quantity": req.quantity}, 
                          current_user["id"], ticket["org_id"])
    
    return PartsRequestResponse(
        id=request_id,
        ticket_id=req.ticket_id,
        part_id=req.part_id,
        part_name=part["name"],
        quantity=req.quantity,
        status="pending",
        requested_by=current_user["id"],
        created_at=request_doc["created_at"]
    )

@api_router.get("/parts-requests", response_model=List[PartsRequestResponse])
async def list_parts_requests(
    ticket_id: Optional[str] = None,
    status: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(25, ge=1, le=100),
    current_user: dict = Depends(get_current_user)
):
    """List parts requests"""
    query = {}
    if ticket_id:
        query["ticket_id"] = ticket_id
    if status:
        query["status"] = status
    
    skip = (page - 1) * limit
    requests = await db.parts_requests.find(query, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    
    result = []
    for r in requests:
        part = await db.parts.find_one({"id": r["part_id"]}, {"_id": 0, "name": 1})
        result.append(PartsRequestResponse(
            id=r["id"],
            ticket_id=r["ticket_id"],
            part_id=r["part_id"],
            part_name=part.get("name", "Unknown") if part else "Unknown",
            quantity=r["quantity"],
            status=r["status"],
            requested_by=r["requested_by"],
            created_at=r["created_at"]
        ))
    
    return result

@api_router.post("/parts-requests/{request_id}/approve")
async def approve_parts_request(request_id: str, request: Request,
                                current_user: dict = Depends(require_roles("super_admin", "org_admin", "dispatcher"))):
    """Approve and consume parts from inventory"""
    parts_req = await db.parts_requests.find_one({"id": request_id}, {"_id": 0})
    if not parts_req:
        raise HTTPException(status_code=404, detail="Parts request not found")
    
    if parts_req["status"] != "pending":
        raise HTTPException(status_code=400, detail="Request already processed")
    
    part = await db.parts.find_one({"id": parts_req["part_id"], "is_deleted": False}, {"_id": 0})
    if not part:
        raise HTTPException(status_code=404, detail="Part not found")
    
    org_id = current_user.get("org_id")
    if "super_admin" not in current_user.get("roles", []) and part.get("org_id") != org_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    if part["quantity"] < parts_req["quantity"]:
        raise HTTPException(status_code=400, detail=f"Insufficient stock. Available: {part['quantity']}")
    
    # Deduct from inventory
    new_quantity = part["quantity"] - parts_req["quantity"]
    await db.parts.update_one({"id": parts_req["part_id"]}, {"$set": {"quantity": new_quantity}})
    
    # Update request status
    await db.parts_requests.update_one({"id": request_id}, {"$set": {"status": "consumed"}})
    
    # Update ticket parts cost
    ticket = await db.tickets.find_one({"id": parts_req["ticket_id"]}, {"_id": 0})
    parts_cost = ticket.get("parts_cost", 0) + (part["unit_cost"] * parts_req["quantity"])
    total_cost = ticket.get("labor_cost", 0) + parts_cost
    await db.tickets.update_one(
        {"id": parts_req["ticket_id"]},
        {"$set": {"parts_cost": parts_cost, "total_cost": total_cost}}
    )
    
    # Check reorder threshold
    if new_quantity <= part["reorder_threshold"]:
        logger.info(f"[EMAIL] Low stock alert for {part['name']} (SKU: {part['sku']}). Current: {new_quantity}, Threshold: {part['reorder_threshold']}")
    
    await create_audit_log(request, "APPROVE", "parts_request", request_id, 
                          {"consumed_quantity": parts_req["quantity"], "remaining_stock": new_quantity}, 
                          current_user["id"], org_id)
    
    return {"message": "Parts request approved and consumed", "remaining_stock": new_quantity}

# ===================== SLA CONFIGURATION ROUTES =====================
@api_router.get("/sla-configs", response_model=List[SLAConfigResponse])
async def list_sla_configs(current_user: dict = Depends(require_roles("super_admin", "org_admin"))):
    """List SLA configurations"""
    org_id = current_user.get("org_id")
    query = {}
    if "super_admin" not in current_user.get("roles", []):
        query["org_id"] = org_id
    
    configs = await db.sla_configs.find(query, {"_id": 0}).to_list(100)
    return [SLAConfigResponse(**c) for c in configs]

@api_router.patch("/sla-configs/{priority}", response_model=SLAConfigResponse)
async def update_sla_config(priority: str, config: SLAConfigCreate, request: Request,
                            current_user: dict = Depends(require_roles("org_admin"))):
    """Update SLA configuration"""
    org_id = current_user.get("org_id")
    
    result = await db.sla_configs.find_one_and_update(
        {"org_id": org_id, "priority": priority},
        {"$set": {"response_hours": config.response_hours, "resolution_hours": config.resolution_hours}},
        return_document=True
    )
    
    if not result:
        raise HTTPException(status_code=404, detail="SLA config not found")
    
    result.pop("_id", None)
    await create_audit_log(request, "UPDATE", "sla_config", result["id"], 
                          {"priority": priority, "response_hours": config.response_hours, "resolution_hours": config.resolution_hours}, 
                          current_user["id"], org_id)
    
    return SLAConfigResponse(**result)

# ===================== INVOICE ROUTES =====================
@api_router.post("/invoices", response_model=InvoiceResponse)
async def create_invoice(invoice: InvoiceCreate, request: Request,
                         current_user: dict = Depends(require_roles("super_admin", "org_admin", "dispatcher"))):
    """Generate invoice from completed ticket"""
    ticket = await db.tickets.find_one({"id": invoice.ticket_id, "is_deleted": False}, {"_id": 0})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    
    if ticket["status"] != TicketStatus.COMPLETED.value:
        raise HTTPException(status_code=400, detail="Ticket must be completed before invoicing")
    
    org_id = current_user.get("org_id")
    if "super_admin" not in current_user.get("roles", []) and ticket.get("org_id") != org_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Check if invoice already exists
    existing = await db.invoices.find_one({"ticket_id": invoice.ticket_id, "is_deleted": False})
    if existing:
        raise HTTPException(status_code=400, detail="Invoice already exists for this ticket")
    
    org = await db.organizations.find_one({"id": ticket["org_id"]}, {"_id": 0})
    client_data = await db.clients.find_one({"id": ticket["client_id"]}, {"_id": 0})
    
    # Generate invoice number
    year = datetime.now(timezone.utc).year
    seq = await get_next_sequence("invoices", org["id"], str(year))
    invoice_number = generate_invoice_id(org["org_code"], year, seq)
    
    # Build line items
    line_items = []
    
    # Labor
    if ticket.get("billable_hours", 0) > 0:
        line_items.append({
            "description": f"Labor - {ticket['service_type']}",
            "hsn_code": "998719",  # Default HSN for repair services
            "quantity": ticket["billable_hours"],
            "unit": "Hours",
            "rate": org.get("hourly_rate", 500),
            "amount": ticket.get("labor_cost", 0)
        })
    
    # Parts consumed
    parts_requests = await db.parts_requests.find({"ticket_id": invoice.ticket_id, "status": "consumed"}, {"_id": 0}).to_list(100)
    for pr in parts_requests:
        part = await db.parts.find_one({"id": pr["part_id"]}, {"_id": 0})
        if part:
            line_items.append({
                "description": part["name"],
                "hsn_code": "8415",  # Default HSN for parts
                "quantity": pr["quantity"],
                "unit": "Nos",
                "rate": part["unit_cost"],
                "amount": part["unit_cost"] * pr["quantity"]
            })
    
    subtotal = sum(item["amount"] for item in line_items)
    cgst = round(subtotal * 0.09, 2)
    sgst = round(subtotal * 0.09, 2)
    total = round(subtotal + cgst + sgst, 2)
    
    invoice_id = str(uuid.uuid4())
    invoice_doc = {
        "id": invoice_id,
        "invoice_number": invoice_number,
        "org_id": ticket["org_id"],
        "ticket_id": invoice.ticket_id,
        "client_id": ticket["client_id"],
        "client_name": client_data.get("name", "Unknown"),
        "client_gstin": client_data.get("gstin"),
        "client_address": client_data.get("address"),
        "org_name": org["name"],
        "org_gstin": org["gstin"],
        "org_address": org["address"],
        "line_items": line_items,
        "subtotal": subtotal,
        "cgst": cgst,
        "sgst": sgst,
        "total": total,
        "status": "draft",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "is_deleted": False
    }
    await db.invoices.insert_one(invoice_doc)
    
    # Update ticket status to invoiced
    await db.tickets.update_one(
        {"id": invoice.ticket_id},
        {"$set": {"status": TicketStatus.INVOICED.value, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    await create_audit_log(request, "CREATE", "invoice", invoice_id, 
                          {"invoice_number": invoice_number, "total": total}, 
                          current_user["id"], org_id)
    
    return InvoiceResponse(**invoice_doc)

@api_router.get("/invoices", response_model=List[InvoiceResponse])
async def list_invoices(
    page: int = Query(1, ge=1),
    limit: int = Query(25, ge=1, le=100),
    status: Optional[str] = None,
    current_user: dict = Depends(require_roles("super_admin", "org_admin", "dispatcher"))
):
    """List invoices"""
    org_id = current_user.get("org_id")
    query = {"is_deleted": False}
    
    if "super_admin" not in current_user.get("roles", []):
        query["org_id"] = org_id
    if status:
        query["status"] = status
    
    skip = (page - 1) * limit
    invoices = await db.invoices.find(query, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return [InvoiceResponse(**inv) for inv in invoices]

@api_router.get("/invoices/{invoice_id}", response_model=InvoiceResponse)
async def get_invoice(invoice_id: str, current_user: dict = Depends(get_current_user)):
    """Get invoice details"""
    inv = await db.invoices.find_one({"id": invoice_id, "is_deleted": False}, {"_id": 0})
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    org_id = current_user.get("org_id")
    if "super_admin" not in current_user.get("roles", []) and inv.get("org_id") != org_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    return InvoiceResponse(**inv)

@api_router.get("/invoices/{invoice_id}/pdf")
async def get_invoice_pdf(invoice_id: str, current_user: dict = Depends(get_current_user)):
    """Generate and download invoice PDF"""
    inv = await db.invoices.find_one({"id": invoice_id, "is_deleted": False}, {"_id": 0})
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    org_id = current_user.get("org_id")
    if "super_admin" not in current_user.get("roles", []) and inv.get("org_id") != org_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Generate PDF
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=1*cm, leftMargin=1*cm, topMargin=1*cm, bottomMargin=1*cm)
    styles = getSampleStyleSheet()
    elements = []
    
    # Title
    title_style = ParagraphStyle('Title', parent=styles['Heading1'], fontSize=18, alignment=1)
    elements.append(Paragraph("TAX INVOICE", title_style))
    elements.append(Spacer(1, 0.5*cm))
    
    # Invoice details
    details_data = [
        ["Invoice No:", inv["invoice_number"], "Date:", format_date_indian(datetime.fromisoformat(inv["created_at"].replace("Z", "+00:00")))],
        ["From:", inv.get("org_name", ""), "To:", inv.get("client_name", "")],
        ["GSTIN:", inv.get("org_gstin", ""), "GSTIN:", inv.get("client_gstin", "N/A")],
    ]
    details_table = Table(details_data, colWidths=[2*cm, 6*cm, 2*cm, 6*cm])
    details_table.setStyle(TableStyle([
        ('FONTNAME', (0, 0), (-1, -1), 'Helvetica'),
        ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
        ('FONTNAME', (2, 0), (2, -1), 'Helvetica-Bold'),
    ]))
    elements.append(details_table)
    elements.append(Spacer(1, 0.5*cm))
    
    # Line items table
    table_data = [["Description", "HSN", "Qty", "Unit", "Rate (₹)", "Amount (₹)"]]
    for item in inv.get("line_items", []):
        table_data.append([
            item["description"],
            item.get("hsn_code", ""),
            str(item["quantity"]),
            item.get("unit", ""),
            format_indian_currency(item["rate"]).replace("₹", ""),
            format_indian_currency(item["amount"]).replace("₹", "")
        ])
    
    items_table = Table(table_data, colWidths=[6*cm, 2*cm, 1.5*cm, 1.5*cm, 2.5*cm, 2.5*cm])
    items_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#0F172A")),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
        ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('ALIGN', (2, 0), (-1, -1), 'RIGHT'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
    ]))
    elements.append(items_table)
    elements.append(Spacer(1, 0.5*cm))
    
    # Totals
    totals_data = [
        ["", "", "", "", "Subtotal:", format_indian_currency(inv["subtotal"])],
        ["", "", "", "", "CGST (9%):", format_indian_currency(inv["cgst"])],
        ["", "", "", "", "SGST (9%):", format_indian_currency(inv["sgst"])],
        ["", "", "", "", "Total:", format_indian_currency(inv["total"])],
    ]
    totals_table = Table(totals_data, colWidths=[6*cm, 2*cm, 1.5*cm, 1.5*cm, 2.5*cm, 2.5*cm])
    totals_table.setStyle(TableStyle([
        ('FONTNAME', (0, 0), (-1, -1), 'Helvetica'),
        ('FONTNAME', (4, 0), (4, -1), 'Helvetica-Bold'),
        ('FONTNAME', (4, 3), (5, 3), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('ALIGN', (4, 0), (-1, -1), 'RIGHT'),
        ('LINEABOVE', (4, 3), (-1, 3), 1, colors.black),
    ]))
    elements.append(totals_table)
    
    doc.build(elements)
    buffer.seek(0)
    
    # Save to file
    pdf_path = UPLOAD_DIR / f"{inv['invoice_number']}.pdf"
    async with aiofiles.open(pdf_path, 'wb') as f:
        await f.write(buffer.getvalue())
    
    return FileResponse(pdf_path, media_type='application/pdf', filename=f"{inv['invoice_number']}.pdf")

# ===================== CLIENT PORTAL ROUTES =====================
@api_router.post("/client-portal/register", response_model=dict)
async def client_register(client: ClientCreate, org_code: str):
    """Client self-registration for portal"""
    # Find org by code
    org = await db.organizations.find_one({"org_code": org_code.upper(), "is_deleted": False}, {"_id": 0})
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    
    # Validate GSTIN if provided
    if client.gstin and not validate_gstin(client.gstin.upper()):
        raise HTTPException(status_code=400, detail="Invalid GSTIN format")
    
    # Check for duplicate email
    existing = await db.clients.find_one({"email": client.email.lower(), "org_id": org["id"], "is_deleted": False})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    client_id = str(uuid.uuid4())
    client_doc = {
        "id": client_id,
        "email": client.email.lower(),
        "password_hash": hash_password(client.password),
        "name": client.name,
        "company_name": client.company_name,
        "gstin": client.gstin.upper() if client.gstin else None,
        "phone": client.phone,
        "address": client.address,
        "org_id": org["id"],
        "created_at": datetime.now(timezone.utc).isoformat(),
        "is_deleted": False
    }
    await db.clients.insert_one(client_doc)
    
    token = create_jwt_token(client_id, client.email, ["client"], org["id"], user_type="client")
    return {
        "token": token,
        "client": ClientResponse(**{k: v for k, v in client_doc.items() if k != "password_hash"})
    }

@api_router.post("/client-portal/service-requests", response_model=TicketResponse)
async def create_service_request(req: ServiceRequestCreate, request: Request,
                                 current_client: dict = Depends(get_current_client)):
    """Submit service request from client portal"""
    org = await db.organizations.find_one({"id": current_client["org_id"]}, {"_id": 0})
    seq = await get_next_sequence("tickets", current_client["org_id"])
    ticket_number = generate_ticket_id(org["org_code"], seq)
    
    # Map urgency to priority
    urgency_map = {"low": "P4", "normal": "P3", "high": "P2", "critical": "P1"}
    priority = urgency_map.get(req.urgency, "P3")
    
    # Get SLA config
    sla_config = await db.sla_configs.find_one({"org_id": current_client["org_id"], "priority": priority}, {"_id": 0})
    now = datetime.now(timezone.utc)
    sla_response_due = (now + timedelta(hours=sla_config["response_hours"])).isoformat() if sla_config else None
    sla_resolution_due = (now + timedelta(hours=sla_config["resolution_hours"])).isoformat() if sla_config else None
    
    ticket_id = str(uuid.uuid4())
    ticket_doc = {
        "id": ticket_id,
        "ticket_number": ticket_number,
        "org_id": current_client["org_id"],
        "client_id": current_client["id"],
        "service_type": req.service_type,
        "priority": priority,
        "description": req.description,
        "status": TicketStatus.SUBMITTED.value,
        "scheduled_date": req.preferred_date,
        "estimated_duration": 2.0,  # Default estimate
        "assigned_technician_id": None,
        "signature_url": None,
        "total_travel_time": 0,
        "total_onsite_time": 0,
        "billable_hours": 0,
        "parts_cost": 0,
        "labor_cost": 0,
        "total_cost": 0,
        "sla_response_due": sla_response_due,
        "sla_resolution_due": sla_resolution_due,
        "sla_breached": False,
        "sla_paused": False,
        "sla_pause_time": None,
        "self_assigned": False,
        "requires_admin_approval": False,
        "created_at": now.isoformat(),
        "updated_at": now.isoformat(),
        "created_by": current_client["id"],
        "is_deleted": False,
        "client_photos": req.photo_urls
    }
    await db.tickets.insert_one(ticket_doc)
    
    ticket_doc["client_name"] = current_client.get("name")
    return TicketResponse(**ticket_doc)

@api_router.get("/client-portal/my-requests", response_model=List[TicketResponse])
async def get_my_service_requests(
    page: int = Query(1, ge=1),
    limit: int = Query(25, ge=1, le=100),
    current_client: dict = Depends(get_current_client)
):
    """Get client's own service requests"""
    skip = (page - 1) * limit
    tickets = await db.tickets.find(
        {"client_id": current_client["id"], "is_deleted": False}, 
        {"_id": 0}
    ).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    
    for t in tickets:
        t["client_name"] = current_client.get("name")
        if t.get("assigned_technician_id"):
            tech = await db.users.find_one({"id": t["assigned_technician_id"]}, {"_id": 0, "name": 1})
            t["assigned_technician_name"] = tech.get("name") if tech else None
    
    return [TicketResponse(**t) for t in tickets]

@api_router.get("/client-portal/requests/{ticket_id}/timeline")
async def get_request_timeline(ticket_id: str, current_client: dict = Depends(get_current_client)):
    """Get timeline of status changes for a request"""
    ticket = await db.tickets.find_one(
        {"id": ticket_id, "client_id": current_client["id"], "is_deleted": False}, 
        {"_id": 0}
    )
    if not ticket:
        raise HTTPException(status_code=404, detail="Request not found")
    
    # Get audit logs for this ticket
    logs = await db.audit_logs.find(
        {"entity_type": "ticket", "entity_id": ticket_id, "action": {"$in": ["CREATE", "STATUS_CHANGE", "ASSIGN"]}},
        {"_id": 0}
    ).sort("timestamp", 1).to_list(100)
    
    timeline = []
    for log in logs:
        event = {
            "timestamp": log["timestamp"],
            "action": log["action"]
        }
        if log["action"] == "STATUS_CHANGE":
            event["from_status"] = log.get("changes", {}).get("from")
            event["to_status"] = log.get("changes", {}).get("to")
        elif log["action"] == "CREATE":
            event["description"] = "Service request submitted"
        elif log["action"] == "ASSIGN":
            event["description"] = "Technician assigned"
        timeline.append(event)
    
    return {"ticket_number": ticket["ticket_number"], "current_status": ticket["status"], "timeline": timeline}

@api_router.post("/client-portal/ratings", response_model=RatingResponse)
async def submit_rating(rating: RatingCreate, request: Request,
                        current_client: dict = Depends(get_current_client)):
    """Submit rating for completed service"""
    ticket = await db.tickets.find_one(
        {"id": rating.ticket_id, "client_id": current_client["id"], "is_deleted": False},
        {"_id": 0}
    )
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    
    if ticket["status"] not in [TicketStatus.COMPLETED.value, TicketStatus.INVOICED.value, TicketStatus.CLOSED.value]:
        raise HTTPException(status_code=400, detail="Can only rate completed services")
    
    # Check if already rated
    existing = await db.ratings.find_one({"ticket_id": rating.ticket_id})
    if existing:
        raise HTTPException(status_code=400, detail="Already rated this service")
    
    rating_id = str(uuid.uuid4())
    rating_doc = {
        "id": rating_id,
        "ticket_id": rating.ticket_id,
        "client_id": current_client["id"],
        "rating": rating.rating,
        "comment": rating.comment,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.ratings.insert_one(rating_doc)
    
    return RatingResponse(**rating_doc)

@api_router.get("/client-portal/me")
async def get_client_me(current_client: dict = Depends(get_current_client)):
    """Get current client info"""
    return ClientResponse(
        id=current_client["id"],
        email=current_client["email"],
        name=current_client["name"],
        company_name=current_client["company_name"],
        gstin=current_client.get("gstin"),
        phone=current_client.get("phone"),
        address=current_client.get("address"),
        org_id=current_client["org_id"],
        created_at=current_client["created_at"]
    )

# ===================== RATINGS ROUTES (Internal) =====================
@api_router.get("/ratings", response_model=List[RatingResponse])
async def list_ratings(
    ticket_id: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(25, ge=1, le=100),
    current_user: dict = Depends(require_roles("super_admin", "org_admin", "dispatcher"))
):
    """List ratings (hidden from technicians)"""
    query = {}
    if ticket_id:
        query["ticket_id"] = ticket_id
    
    # Filter by org if not super admin
    org_id = current_user.get("org_id")
    if "super_admin" not in current_user.get("roles", []):
        # Get tickets for this org
        org_tickets = await db.tickets.find({"org_id": org_id}, {"_id": 0, "id": 1}).to_list(10000)
        ticket_ids = [t["id"] for t in org_tickets]
        query["ticket_id"] = {"$in": ticket_ids}
    
    skip = (page - 1) * limit
    ratings = await db.ratings.find(query, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return [RatingResponse(**r) for r in ratings]

# ===================== SCHEDULE/CALENDAR ROUTES =====================
@api_router.get("/schedule/weekly")
async def get_weekly_schedule(
    week_start: str,  # ISO date string
    technician_id: Optional[str] = None,
    current_user: dict = Depends(require_roles("super_admin", "org_admin", "dispatcher"))
):
    """Get weekly schedule for all or specific technician"""
    org_id = current_user.get("org_id")
    
    # Parse week start
    start_date = datetime.fromisoformat(week_start.replace("Z", "+00:00"))
    end_date = start_date + timedelta(days=7)
    
    query = {
        "org_id": org_id,
        "scheduled_date": {"$gte": start_date.isoformat(), "$lt": end_date.isoformat()},
        "is_deleted": False,
        "status": {"$nin": [TicketStatus.CLOSED.value]}
    }
    
    if technician_id:
        query["assigned_technician_id"] = technician_id
    
    tickets = await db.tickets.find(query, {"_id": 0}).to_list(1000)
    
    # Group by technician
    schedule = {}
    for t in tickets:
        tech_id = t.get("assigned_technician_id") or "unassigned"
        if tech_id not in schedule:
            if tech_id != "unassigned":
                tech = await db.users.find_one({"id": tech_id}, {"_id": 0, "name": 1})
                schedule[tech_id] = {"technician_name": tech.get("name") if tech else "Unknown", "tickets": []}
            else:
                schedule[tech_id] = {"technician_name": "Unassigned", "tickets": []}
        
        schedule[tech_id]["tickets"].append({
            "id": t["id"],
            "ticket_number": t["ticket_number"],
            "priority": t["priority"],
            "status": t["status"],
            "scheduled_date": t["scheduled_date"],
            "estimated_duration": t["estimated_duration"],
            "client_id": t["client_id"],
            "service_type": t["service_type"]
        })
    
    return {"week_start": week_start, "schedule": schedule}

@api_router.get("/schedule/my-daily")
async def get_my_daily_schedule(
    date: str,  # ISO date string
    current_user: dict = Depends(require_roles("technician"))
):
    """Get technician's own daily schedule"""
    # Parse date
    target_date = datetime.fromisoformat(date.replace("Z", "+00:00")).date()
    
    tickets = await db.tickets.find({
        "assigned_technician_id": current_user["id"],
        "is_deleted": False,
        "status": {"$nin": [TicketStatus.CLOSED.value]}
    }, {"_id": 0}).to_list(100)
    
    # Filter by date
    day_tickets = []
    for t in tickets:
        if t.get("scheduled_date"):
            ticket_date = datetime.fromisoformat(t["scheduled_date"].replace("Z", "+00:00")).date()
            if ticket_date == target_date:
                # Enrich with client info
                client_data = await db.clients.find_one({"id": t["client_id"]}, {"_id": 0, "name": 1, "address": 1})
                t["client_name"] = client_data.get("name") if client_data else None
                t["client_address"] = client_data.get("address") if client_data else None
                day_tickets.append(t)
    
    # Sort by scheduled time
    day_tickets.sort(key=lambda x: x.get("scheduled_date", ""))
    
    return {"date": date, "tickets": day_tickets}

# ===================== REPORTS ROUTES =====================
@api_router.get("/reports/dashboard-stats")
async def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    """Get dashboard statistics"""
    org_id = current_user.get("org_id")
    query = {"is_deleted": False}
    
    if "super_admin" not in current_user.get("roles", []):
        query["org_id"] = org_id
    
    # Ticket stats
    total_tickets = await db.tickets.count_documents(query)
    
    open_statuses = [TicketStatus.DRAFT.value, TicketStatus.SUBMITTED.value, TicketStatus.DISPATCHED.value, 
                    TicketStatus.EN_ROUTE.value, TicketStatus.ON_SITE.value, TicketStatus.WORK_IN_PROGRESS.value, 
                    TicketStatus.PENDING_PARTS.value]
    open_tickets = await db.tickets.count_documents({**query, "status": {"$in": open_statuses}})
    
    breached_tickets = await db.tickets.count_documents({**query, "sla_breached": True, "status": {"$in": open_statuses}})
    
    completed_today_query = {
        **query,
        "status": TicketStatus.COMPLETED.value,
        "updated_at": {"$gte": datetime.now(timezone.utc).replace(hour=0, minute=0, second=0).isoformat()}
    }
    completed_today = await db.tickets.count_documents(completed_today_query)
    
    # Invoice stats
    inv_query = {"is_deleted": False}
    if org_id:
        inv_query["org_id"] = org_id
    
    total_revenue = 0
    invoices = await db.invoices.find(inv_query, {"_id": 0, "total": 1}).to_list(10000)
    total_revenue = sum(inv.get("total", 0) for inv in invoices)
    
    # Low stock parts count
    low_stock_count = 0
    if org_id:
        parts = await db.parts.find({"org_id": org_id, "is_deleted": False}, {"_id": 0, "quantity": 1, "reorder_threshold": 1}).to_list(1000)
        low_stock_count = sum(1 for p in parts if p["quantity"] <= p["reorder_threshold"])
    
    # Technician count
    tech_query = {"is_deleted": False, "roles": "technician"}
    if org_id:
        tech_query["org_id"] = org_id
    technician_count = await db.users.count_documents(tech_query)
    
    # Average rating
    avg_rating = 0
    if org_id:
        org_tickets = await db.tickets.find({"org_id": org_id}, {"_id": 0, "id": 1}).to_list(10000)
        ticket_ids = [t["id"] for t in org_tickets]
        ratings = await db.ratings.find({"ticket_id": {"$in": ticket_ids}}, {"_id": 0, "rating": 1}).to_list(10000)
        if ratings:
            avg_rating = round(sum(r["rating"] for r in ratings) / len(ratings), 1)
    
    return {
        "total_tickets": total_tickets,
        "open_tickets": open_tickets,
        "breached_tickets": breached_tickets,
        "completed_today": completed_today,
        "total_revenue": total_revenue,
        "total_revenue_formatted": format_indian_currency(total_revenue),
        "low_stock_parts": low_stock_count,
        "technician_count": technician_count,
        "average_rating": avg_rating
    }

@api_router.get("/reports/ticket-status-breakdown")
async def get_ticket_status_breakdown(current_user: dict = Depends(require_roles("super_admin", "org_admin", "dispatcher"))):
    """Get ticket count by status"""
    org_id = current_user.get("org_id")
    match_query = {"is_deleted": False}
    if org_id:
        match_query["org_id"] = org_id
    
    pipeline = [
        {"$match": match_query},
        {"$group": {"_id": "$status", "count": {"$sum": 1}}},
        {"$sort": {"_id": 1}}
    ]
    
    result = await db.tickets.aggregate(pipeline).to_list(20)
    return [{"status": r["_id"], "count": r["count"]} for r in result]

# ===================== AUDIT LOGS ROUTES =====================
@api_router.get("/audit-logs")
async def list_audit_logs(
    entity_type: Optional[str] = None,
    entity_id: Optional[str] = None,
    action: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(25, ge=1, le=100),
    current_user: dict = Depends(require_roles("super_admin", "org_admin"))
):
    """List audit logs"""
    org_id = current_user.get("org_id")
    query = {}
    
    if "super_admin" not in current_user.get("roles", []):
        query["org_id"] = org_id
    if entity_type:
        query["entity_type"] = entity_type
    if entity_id:
        query["entity_id"] = entity_id
    if action:
        query["action"] = action
    
    skip = (page - 1) * limit
    logs = await db.audit_logs.find(query, {"_id": 0}).sort("timestamp", -1).skip(skip).limit(limit).to_list(limit)
    
    # Enrich with user names
    for log in logs:
        user = await db.users.find_one({"id": log["user_id"]}, {"_id": 0, "name": 1, "email": 1})
        log["user_name"] = user.get("name") if user else "Unknown"
        log["user_email"] = user.get("email") if user else "Unknown"
    
    return logs

# ===================== FILE UPLOAD ROUTES =====================
@api_router.post("/upload")
async def upload_file(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    """Upload a file (photo, signature, logo)"""
    # Validate file size
    contents = await file.read()
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File too large (max 10MB)")
    
    # Generate unique filename
    ext = Path(file.filename).suffix if file.filename else ".jpg"
    filename = f"{uuid.uuid4()}{ext}"
    filepath = UPLOAD_DIR / filename
    
    async with aiofiles.open(filepath, 'wb') as f:
        await f.write(contents)
    
    # Return URL
    file_url = f"/api/files/{filename}"
    return {"url": file_url, "filename": filename}

@api_router.get("/files/{filename}")
async def get_file(filename: str):
    """Serve uploaded file"""
    filepath = UPLOAD_DIR / filename
    if not filepath.exists():
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(filepath)

# ===================== SCHEDULED JOBS =====================
scheduler = AsyncIOScheduler()

async def check_sla_breaches():
    """Check all active tickets for SLA breaches"""
    logger.info("[SCHEDULER] Running SLA breach check...")
    now = datetime.now(timezone.utc)
    
    open_statuses = [TicketStatus.DRAFT.value, TicketStatus.SUBMITTED.value, TicketStatus.DISPATCHED.value,
                    TicketStatus.EN_ROUTE.value, TicketStatus.ON_SITE.value, TicketStatus.WORK_IN_PROGRESS.value]
    
    tickets = await db.tickets.find({
        "status": {"$in": open_statuses},
        "sla_breached": False,
        "sla_paused": False,
        "is_deleted": False
    }, {"_id": 0}).to_list(10000)
    
    for ticket in tickets:
        breached = False
        
        # Check response SLA
        if ticket.get("sla_response_due"):
            response_due = datetime.fromisoformat(ticket["sla_response_due"].replace("Z", "+00:00"))
            if now > response_due and ticket["status"] in [TicketStatus.DRAFT.value, TicketStatus.SUBMITTED.value]:
                breached = True
        
        # Check resolution SLA
        if ticket.get("sla_resolution_due"):
            resolution_due = datetime.fromisoformat(ticket["sla_resolution_due"].replace("Z", "+00:00"))
            if now > resolution_due:
                breached = True
        
        if breached:
            await db.tickets.update_one({"id": ticket["id"]}, {"$set": {"sla_breached": True}})
            logger.info(f"[EMAIL] SLA breach alert for ticket {ticket['ticket_number']}!")

async def check_p1_escalation():
    """Check for unassigned P1 tickets > 2 hours old"""
    logger.info("[SCHEDULER] Running P1 escalation check...")
    two_hours_ago = (datetime.now(timezone.utc) - timedelta(hours=2)).isoformat()
    
    p1_tickets = await db.tickets.find({
        "priority": "P1",
        "status": TicketStatus.SUBMITTED.value,
        "assigned_technician_id": None,
        "created_at": {"$lt": two_hours_ago},
        "is_deleted": False
    }, {"_id": 0}).to_list(100)
    
    for ticket in p1_tickets:
        logger.info(f"[EMAIL] P1 ESCALATION: Ticket {ticket['ticket_number']} unassigned for > 2 hours!")

async def check_inventory_alerts():
    """Check for low stock parts"""
    logger.info("[SCHEDULER] Running inventory alert check...")
    
    parts = await db.parts.find({"is_deleted": False}, {"_id": 0}).to_list(10000)
    for part in parts:
        if part["quantity"] <= part["reorder_threshold"]:
            logger.info(f"[EMAIL] Low stock alert: {part['name']} (SKU: {part['sku']}) - Current: {part['quantity']}, Threshold: {part['reorder_threshold']}")

# Schedule jobs
scheduler.add_job(check_sla_breaches, IntervalTrigger(minutes=15), id="sla_check")
scheduler.add_job(check_p1_escalation, IntervalTrigger(minutes=30), id="p1_escalation")
scheduler.add_job(check_inventory_alerts, CronTrigger(hour=8, minute=0, timezone="Asia/Kolkata"), id="inventory_alerts")

# ===================== APP SETUP =====================
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    # Create indexes
    await db.users.create_index("email", unique=True)
    await db.organizations.create_index("org_code", unique=True)
    await db.tickets.create_index([("org_id", 1), ("status", 1)])
    await db.tickets.create_index([("assigned_technician_id", 1), ("scheduled_date", 1)])
    await db.clients.create_index([("email", 1), ("org_id", 1)])
    await db.parts.create_index([("sku", 1), ("org_id", 1)])
    await db.audit_logs.create_index([("entity_type", 1), ("entity_id", 1)])
    
    # Start scheduler
    scheduler.start()
    logger.info("FieldOps Pro API started successfully!")

@app.on_event("shutdown")
async def shutdown_db_client():
    scheduler.shutdown()
    client.close()
