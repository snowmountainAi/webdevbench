from fastapi import FastAPI, APIRouter, Request, HTTPException, UploadFile, File, Form, Query
from fastapi.responses import FileResponse, StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os, logging, uuid, jwt, bcrypt, io, csv, random
from pathlib import Path
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime, timezone, timedelta

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]
JWT_SECRET = os.environ.get('JWT_SECRET', 'examedge-fallback-secret')

UPLOAD_DIR = ROOT_DIR / 'uploads'
UPLOAD_DIR.mkdir(exist_ok=True)
(UPLOAD_DIR / 'assignments').mkdir(exist_ok=True)
(UPLOAD_DIR / 'submissions').mkdir(exist_ok=True)

app = FastAPI()
api_router = APIRouter(prefix="/api")

# ─── Pydantic Models ───
class LoginRequest(BaseModel):
    email: str
    password: str

class UserCreate(BaseModel):
    name: str
    email: str
    password: str
    role: str
    branch: Optional[str] = None
    batch: Optional[str] = None
    course: Optional[str] = None
    phone: Optional[str] = None
    parent_email: Optional[str] = None

class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    branch: Optional[str] = None
    batch: Optional[str] = None
    course: Optional[str] = None
    phone: Optional[str] = None
    status: Optional[str] = None

class AttendanceRecord(BaseModel):
    student_id: str
    status: str

class MarkAttendanceRequest(BaseModel):
    date: str
    batch: str
    branch: str
    records: List[AttendanceRecord]

class TestCreate(BaseModel):
    name: str
    subject: str
    batch: str
    branch: str
    total_marks: int
    date: str

class ScoreEntry(BaseModel):
    student_id: str
    score: int

class TestScoreCreate(BaseModel):
    test_id: str
    scores: List[ScoreEntry]

class AnnouncementCreate(BaseModel):
    title: str
    message: str
    target_branch: str = "all"
    target_batch: str = "all"

class DoubtCreate(BaseModel):
    subject: str
    question: str

class AnswerCreate(BaseModel):
    answer: str

class FeeGenerateRequest(BaseModel):
    month: int
    year: int

class FeePaymentRequest(BaseModel):
    fee_id: str

# ─── Auth Helpers ───
def hash_pw(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_pw(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user: dict) -> str:
    return jwt.encode({
        'user_id': user['id'], 'email': user['email'], 'role': user['role'],
        'branch': user.get('branch'),
        'exp': datetime.now(timezone.utc) + timedelta(hours=24)
    }, JWT_SECRET, algorithm='HS256')

async def get_current_user(request: Request) -> dict:
    auth = request.headers.get('Authorization', '')
    if not auth.startswith('Bearer '):
        raise HTTPException(401, "Not authenticated")
    try:
        payload = jwt.decode(auth[7:], JWT_SECRET, algorithms=['HS256'])
        user = await db.users.find_one({'id': payload['user_id']}, {'_id': 0})
        if not user:
            raise HTTPException(401, "User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid token")

async def require_role(request: Request, *roles):
    user = await get_current_user(request)
    if user['role'] not in roles:
        raise HTTPException(403, "Insufficient permissions")
    return user

# ─── AUTH ROUTES ───
@api_router.post("/auth/login")
async def login(req: LoginRequest):
    user = await db.users.find_one({'email': req.email}, {'_id': 0})
    if not user or not verify_pw(req.password, user['password_hash']):
        raise HTTPException(401, "Invalid email or password")
    token = create_token(user)
    safe = {k: v for k, v in user.items() if k != 'password_hash'}
    return {"token": token, "user": safe}

@api_router.get("/auth/me")
async def get_me(request: Request):
    user = await get_current_user(request)
    safe = {k: v for k, v in user.items() if k != 'password_hash'}
    return {"user": safe}

# ─── USER ROUTES ───
@api_router.post("/users", status_code=201)
async def create_user(req: UserCreate, request: Request):
    await require_role(request, 'admin')
    existing = await db.users.find_one({'email': req.email})
    if existing:
        raise HTTPException(400, "Email already exists")
    user_id = str(uuid.uuid4())
    user = {
        'id': user_id, 'name': req.name, 'email': req.email,
        'password_hash': hash_pw(req.password), 'role': req.role,
        'branch': req.branch, 'batch': req.batch, 'course': req.course,
        'phone': req.phone, 'status': 'active', 'child_ids': [], 'parent_id': None,
        'created_at': datetime.now(timezone.utc).isoformat()
    }
    if req.role == 'student' and req.parent_email:
        parent = await db.users.find_one({'email': req.parent_email, 'role': 'parent'}, {'_id': 0})
        if parent:
            user['parent_id'] = parent['id']
            await db.users.update_one({'id': parent['id']}, {'$push': {'child_ids': user_id}})
        else:
            parent_id = str(uuid.uuid4())
            parent_user = {
                'id': parent_id, 'name': f"Parent of {req.name}", 'email': req.parent_email,
                'password_hash': hash_pw('parent123'), 'role': 'parent',
                'branch': req.branch, 'batch': None, 'course': None,
                'phone': req.phone, 'status': 'active', 'child_ids': [user_id],
                'parent_id': None, 'created_at': datetime.now(timezone.utc).isoformat()
            }
            await db.users.insert_one(parent_user)
            user['parent_id'] = parent_id
    await db.users.insert_one(user)
    return {k: v for k, v in user.items() if k not in ('password_hash', '_id')}

@api_router.get("/users")
async def get_users(request: Request, role: Optional[str] = None, branch: Optional[str] = None, batch: Optional[str] = None):
    user = await get_current_user(request)
    query = {}
    if role: query['role'] = role
    if branch: query['branch'] = branch
    if batch: query['batch'] = batch
    if user['role'] == 'teacher':
        query['branch'] = user['branch']
    users = await db.users.find(query, {'_id': 0, 'password_hash': 0}).to_list(1000)
    return users

@api_router.get("/users/{user_id}")
async def get_user(user_id: str, request: Request):
    user = await get_current_user(request)
    target = await db.users.find_one({'id': user_id}, {'_id': 0, 'password_hash': 0})
    if not target:
        raise HTTPException(404, "User not found")
    if user['role'] == 'teacher' and target.get('branch') != user['branch']:
        raise HTTPException(403, "Cannot access users from other branches")
    return target

@api_router.put("/users/{user_id}")
async def update_user(user_id: str, req: UserUpdate, request: Request):
    await require_role(request, 'admin')
    update = {k: v for k, v in req.model_dump().items() if v is not None}
    if not update:
        raise HTTPException(400, "No fields to update")
    await db.users.update_one({'id': user_id}, {'$set': update})
    user = await db.users.find_one({'id': user_id}, {'_id': 0, 'password_hash': 0})
    return user

@api_router.delete("/users/{user_id}")
async def delete_user(user_id: str, request: Request):
    await require_role(request, 'admin')
    result = await db.users.delete_one({'id': user_id})
    if result.deleted_count == 0:
        raise HTTPException(404, "User not found")
    return {"success": True}

# ─── ATTENDANCE ROUTES ───
@api_router.post("/attendance/mark")
async def mark_attendance(req: MarkAttendanceRequest, request: Request):
    teacher = await require_role(request, 'admin', 'teacher')
    if teacher['role'] == 'teacher' and req.branch != teacher['branch']:
        raise HTTPException(403, "Cannot mark attendance for other branches")
    await db.attendance.delete_many({'date': req.date, 'batch': req.batch, 'branch': req.branch})
    records = []
    for r in req.records:
        records.append({
            'id': str(uuid.uuid4()), 'student_id': r.student_id,
            'batch': req.batch, 'branch': req.branch, 'date': req.date,
            'status': r.status, 'marked_by': teacher['id'],
            'created_at': datetime.now(timezone.utc).isoformat()
        })
    if records:
        await db.attendance.insert_many(records)
    for r in req.records:
        if r.status == 'absent':
            await _check_consecutive_absence(r.student_id)
    return {"success": True, "count": len(records)}

async def _check_consecutive_absence(student_id: str):
    recent = await db.attendance.find(
        {'student_id': student_id}, {'_id': 0}
    ).sort('date', -1).to_list(3)
    if len(recent) >= 3 and all(r['status'] == 'absent' for r in recent):
        student = await db.users.find_one({'id': student_id}, {'_id': 0})
        if student and student.get('parent_id'):
            parent = await db.users.find_one({'id': student['parent_id']}, {'_id': 0})
            if parent:
                sms = {
                    'id': str(uuid.uuid4()), 'to_phone': parent.get('phone', 'N/A'),
                    'to_name': parent['name'],
                    'message': f"Alert: Your child {student['name']} has been absent for 3 consecutive days.",
                    'type': 'absence_alert', 'status': 'mocked',
                    'created_at': datetime.now(timezone.utc).isoformat()
                }
                await db.sms_log.insert_one(sms)

@api_router.get("/attendance")
async def get_attendance(request: Request, student_id: Optional[str] = None, batch: Optional[str] = None,
                         branch: Optional[str] = None, date: Optional[str] = None, month: Optional[str] = None):
    user = await get_current_user(request)
    query = {}
    if student_id: query['student_id'] = student_id
    if batch: query['batch'] = batch
    if branch: query['branch'] = branch
    if date: query['date'] = date
    if month: query['date'] = {'$regex': f'^{month}'}
    if user['role'] == 'teacher': query['branch'] = user['branch']
    elif user['role'] == 'student': query['student_id'] = user['id']
    elif user['role'] == 'parent': query['student_id'] = {'$in': user.get('child_ids', [])}
    records = await db.attendance.find(query, {'_id': 0}).sort('date', -1).to_list(5000)
    return records

@api_router.get("/attendance/summary/{student_id}")
async def attendance_summary(student_id: str, request: Request):
    await get_current_user(request)
    records = await db.attendance.find({'student_id': student_id}, {'_id': 0}).to_list(5000)
    total = len(records)
    present = sum(1 for r in records if r['status'] == 'present')
    return {"total_days": total, "present_days": present, "percentage": round(present / total * 100, 1) if total else 0}

# ─── TEST & SCORE ROUTES ───
@api_router.post("/tests")
async def create_test(req: TestCreate, request: Request):
    user = await require_role(request, 'admin', 'teacher')
    test = {
        'id': str(uuid.uuid4()), 'name': req.name, 'subject': req.subject,
        'batch': req.batch, 'branch': req.branch, 'total_marks': req.total_marks,
        'date': req.date, 'created_by': user['id'],
        'created_at': datetime.now(timezone.utc).isoformat()
    }
    await db.tests.insert_one(test)
    return {k: v for k, v in test.items() if k != '_id'}

@api_router.get("/tests")
async def get_tests(request: Request, batch: Optional[str] = None, branch: Optional[str] = None):
    user = await get_current_user(request)
    query = {}
    if batch: query['batch'] = batch
    if branch: query['branch'] = branch
    if user['role'] == 'teacher': query['branch'] = user['branch']
    elif user['role'] == 'student':
        query['batch'] = user.get('batch')
        query['branch'] = user.get('branch')
    tests = await db.tests.find(query, {'_id': 0}).sort('date', -1).to_list(500)
    return tests

@api_router.post("/test-scores")
async def create_test_scores(req: TestScoreCreate, request: Request):
    await require_role(request, 'admin', 'teacher')
    test = await db.tests.find_one({'id': req.test_id}, {'_id': 0})
    if not test: raise HTTPException(404, "Test not found")
    await db.test_scores.delete_many({'test_id': req.test_id})
    scores = []
    for s in req.scores:
        pct = round(s.score / test['total_marks'] * 100, 1) if test['total_marks'] > 0 else 0
        scores.append({
            'id': str(uuid.uuid4()), 'test_id': req.test_id,
            'student_id': s.student_id, 'score': s.score,
            'total_marks': test['total_marks'], 'percentage': pct,
            'created_at': datetime.now(timezone.utc).isoformat()
        })
    if scores:
        await db.test_scores.insert_many(scores)
    return {"success": True, "count": len(scores)}

@api_router.get("/test-scores")
async def get_test_scores(request: Request, student_id: Optional[str] = None, test_id: Optional[str] = None):
    user = await get_current_user(request)
    query = {}
    if student_id: query['student_id'] = student_id
    if test_id: query['test_id'] = test_id
    if user['role'] == 'student': query['student_id'] = user['id']
    elif user['role'] == 'parent': query['student_id'] = {'$in': user.get('child_ids', [])}
    scores = await db.test_scores.find(query, {'_id': 0}).to_list(5000)
    for score in scores:
        test = await db.tests.find_one({'id': score['test_id']}, {'_id': 0})
        if test:
            score['test_name'] = test['name']
            score['subject'] = test['subject']
            score['test_date'] = test['date']
    return scores

# ─── ASSIGNMENT ROUTES ───
@api_router.post("/assignments")
async def create_assignment(request: Request, title: str = Form(...), description: str = Form(""),
                            subject: str = Form(...), batch: str = Form(...), branch: str = Form(...),
                            due_date: str = Form(""), file: Optional[UploadFile] = File(None)):
    user = await require_role(request, 'admin', 'teacher')
    file_path = file_name = None
    if file:
        file_name = file.filename
        fid = str(uuid.uuid4())
        file_path = f"assignments/{fid}_{file_name}"
        content = await file.read()
        with open(UPLOAD_DIR / file_path, 'wb') as f:
            f.write(content)
    assignment = {
        'id': str(uuid.uuid4()), 'title': title, 'description': description,
        'subject': subject, 'batch': batch, 'branch': branch,
        'due_date': due_date, 'file_path': file_path, 'file_name': file_name,
        'teacher_id': user['id'], 'teacher_name': user['name'],
        'created_at': datetime.now(timezone.utc).isoformat()
    }
    await db.assignments.insert_one(assignment)
    return {k: v for k, v in assignment.items() if k != '_id'}

@api_router.get("/assignments")
async def get_assignments(request: Request, batch: Optional[str] = None, branch: Optional[str] = None):
    user = await get_current_user(request)
    query = {}
    if batch: query['batch'] = batch
    if branch: query['branch'] = branch
    if user['role'] == 'teacher': query['branch'] = user['branch']
    elif user['role'] == 'student':
        query['batch'] = user.get('batch')
        query['branch'] = user.get('branch')
    assignments = await db.assignments.find(query, {'_id': 0}).sort('created_at', -1).to_list(500)
    # Add submission count
    for a in assignments:
        a['submission_count'] = await db.submissions.count_documents({'assignment_id': a['id']})
    return assignments

@api_router.post("/assignments/{assignment_id}/submit")
async def submit_assignment(assignment_id: str, request: Request, file: UploadFile = File(...)):
    student = await require_role(request, 'student')
    fid = str(uuid.uuid4())
    file_path = f"submissions/{fid}_{file.filename}"
    content = await file.read()
    with open(UPLOAD_DIR / file_path, 'wb') as f:
        f.write(content)
    submission = {
        'id': str(uuid.uuid4()), 'assignment_id': assignment_id,
        'student_id': student['id'], 'student_name': student['name'],
        'file_path': file_path, 'file_name': file.filename,
        'submitted_at': datetime.now(timezone.utc).isoformat()
    }
    await db.submissions.update_one(
        {'assignment_id': assignment_id, 'student_id': student['id']},
        {'$set': submission}, upsert=True
    )
    return {k: v for k, v in submission.items() if k != '_id'}

@api_router.get("/assignments/{assignment_id}/submissions")
async def get_submissions(assignment_id: str, request: Request):
    await require_role(request, 'admin', 'teacher')
    return await db.submissions.find({'assignment_id': assignment_id}, {'_id': 0}).to_list(500)

@api_router.get("/files/{file_path:path}")
async def download_file(file_path: str):
    full_path = UPLOAD_DIR / file_path
    if not full_path.exists():
        raise HTTPException(404, "File not found")
    return FileResponse(full_path, filename=full_path.name)

# ─── DOUBT ROUTES ───
@api_router.post("/doubts")
async def create_doubt(req: DoubtCreate, request: Request):
    student = await require_role(request, 'student')
    doubt = {
        'id': str(uuid.uuid4()), 'subject': req.subject, 'question': req.question,
        'student_id': student['id'], 'student_name': student['name'],
        'batch': student.get('batch'), 'branch': student.get('branch'),
        'answers': [], 'created_at': datetime.now(timezone.utc).isoformat()
    }
    await db.doubts.insert_one(doubt)
    return {k: v for k, v in doubt.items() if k != '_id'}

@api_router.get("/doubts")
async def get_doubts(request: Request, subject: Optional[str] = None):
    user = await require_role(request, 'student', 'teacher')
    query = {}
    if subject: query['subject'] = subject
    if user['role'] == 'teacher': query['branch'] = user['branch']
    elif user['role'] == 'student':
        query['batch'] = user.get('batch')
        query['branch'] = user.get('branch')
    return await db.doubts.find(query, {'_id': 0}).sort('created_at', -1).to_list(500)

@api_router.post("/doubts/{doubt_id}/answer")
async def answer_doubt(doubt_id: str, req: AnswerCreate, request: Request):
    teacher = await require_role(request, 'teacher', 'admin')
    answer = {
        'id': str(uuid.uuid4()), 'teacher_id': teacher['id'],
        'teacher_name': teacher['name'], 'answer': req.answer,
        'created_at': datetime.now(timezone.utc).isoformat()
    }
    result = await db.doubts.update_one({'id': doubt_id}, {'$push': {'answers': answer}})
    if result.modified_count == 0: raise HTTPException(404, "Doubt not found")
    return await db.doubts.find_one({'id': doubt_id}, {'_id': 0})

# ─── FEE ROUTES ───
FEE_PLANS = {'JEE': {'monthly': 5000, 'yearly': 54000}, 'NEET': {'monthly': 4500, 'yearly': 48600}}

@api_router.post("/fees/generate")
async def generate_fees(req: FeeGenerateRequest, request: Request):
    await require_role(request, 'admin')
    students = await db.users.find({'role': 'student', 'status': {'$ne': 'inactive'}}, {'_id': 0}).to_list(1000)
    count = 0
    for s in students:
        exists = await db.fees.find_one({'student_id': s['id'], 'month': req.month, 'year': req.year})
        if exists: continue
        course = s.get('course', 'JEE')
        amount = FEE_PLANS.get(course, FEE_PLANS['JEE'])['monthly']
        fee = {
            'id': str(uuid.uuid4()), 'student_id': s['id'], 'student_name': s['name'],
            'branch': s.get('branch'), 'batch': s.get('batch'), 'course': course,
            'month': req.month, 'year': req.year, 'amount': amount,
            'status': 'pending', 'paid_date': None,
            'created_at': datetime.now(timezone.utc).isoformat()
        }
        await db.fees.insert_one(fee)
        count += 1
    return {"success": True, "generated": count}

@api_router.get("/fees")
async def get_fees(request: Request, student_id: Optional[str] = None, month: Optional[int] = None,
                   year: Optional[int] = None, branch: Optional[str] = None, status: Optional[str] = None):
    user = await get_current_user(request)
    query = {}
    if student_id: query['student_id'] = student_id
    if month: query['month'] = month
    if year: query['year'] = year
    if branch: query['branch'] = branch
    if status: query['status'] = status
    if user['role'] == 'student': query['student_id'] = user['id']
    elif user['role'] == 'parent': query['student_id'] = {'$in': user.get('child_ids', [])}
    # Auto-update overdue
    now = datetime.now(timezone.utc)
    if now.day > 20:
        await db.fees.update_many(
            {'month': now.month, 'year': now.year, 'status': 'pending'},
            {'$set': {'status': 'overdue'}}
        )
    if now.day > 10:
        pending = await db.fees.find({'month': now.month, 'year': now.year, 'status': 'pending'}, {'_id': 0}).to_list(1000)
        for f in pending:
            existing_sms = await db.sms_log.find_one({'type': 'fee_reminder', 'student_id': f['student_id'], 'month': f['month'], 'year': f['year']})
            if not existing_sms:
                student = await db.users.find_one({'id': f['student_id']}, {'_id': 0})
                if student and student.get('parent_id'):
                    parent = await db.users.find_one({'id': student['parent_id']}, {'_id': 0})
                    if parent:
                        await db.sms_log.insert_one({
                            'id': str(uuid.uuid4()), 'to_phone': parent.get('phone', 'N/A'),
                            'to_name': parent['name'], 'student_id': f['student_id'],
                            'month': f['month'], 'year': f['year'],
                            'message': f"Reminder: Fee of Rs.{f['amount']} for {student['name']} is pending.",
                            'type': 'fee_reminder', 'status': 'mocked',
                            'created_at': datetime.now(timezone.utc).isoformat()
                        })
    return await db.fees.find(query, {'_id': 0}).sort([('year', -1), ('month', -1)]).to_list(5000)

@api_router.post("/fees/record-payment")
async def record_payment(req: FeePaymentRequest, request: Request):
    await require_role(request, 'admin')
    fee = await db.fees.find_one({'id': req.fee_id}, {'_id': 0})
    if not fee: raise HTTPException(404, "Fee record not found")
    await db.fees.update_one({'id': req.fee_id}, {'$set': {'status': 'paid', 'paid_date': datetime.now(timezone.utc).isoformat()}})
    await db.users.update_one({'id': fee['student_id']}, {'$set': {'status': 'active'}})
    return await db.fees.find_one({'id': req.fee_id}, {'_id': 0})

@api_router.get("/fees/report")
async def fee_report(request: Request, month: int = Query(...), year: int = Query(...)):
    await require_role(request, 'admin')
    fees = await db.fees.find({'month': month, 'year': year}, {'_id': 0}).to_list(5000)
    branches = ['Kothrud', 'Hinjewadi', 'Wakad']
    report = {
        'month': month, 'year': year, 'total_students': len(fees),
        'total_paid': sum(1 for f in fees if f['status'] == 'paid'),
        'total_pending': sum(1 for f in fees if f['status'] in ('pending', 'overdue')),
        'total_collected': sum(f['amount'] for f in fees if f['status'] == 'paid'),
        'total_due': sum(f['amount'] for f in fees if f['status'] in ('pending', 'overdue')),
        'branch_wise': {}, 'records': fees
    }
    for b in branches:
        bf = [f for f in fees if f.get('branch') == b]
        report['branch_wise'][b] = {
            'total': len(bf), 'paid': sum(1 for f in bf if f['status'] == 'paid'),
            'pending': sum(1 for f in bf if f['status'] in ('pending', 'overdue')),
            'collected': sum(f['amount'] for f in bf if f['status'] == 'paid'),
            'due': sum(f['amount'] for f in bf if f['status'] in ('pending', 'overdue'))
        }
    return report

@api_router.get("/fees/report/download")
async def download_fee_report(request: Request, month: int = Query(...), year: int = Query(...)):
    await require_role(request, 'admin')
    fees = await db.fees.find({'month': month, 'year': year}, {'_id': 0}).to_list(5000)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(['Student Name', 'Branch', 'Batch', 'Course', 'Amount (Rs)', 'Status', 'Paid Date'])
    for f in fees:
        writer.writerow([f.get('student_name',''), f.get('branch',''), f.get('batch',''),
                         f.get('course',''), f.get('amount',0), f.get('status',''), f.get('paid_date','')])
    output.seek(0)
    return StreamingResponse(io.BytesIO(output.getvalue().encode()), media_type="text/csv",
                             headers={"Content-Disposition": f"attachment; filename=fee_report_{month}_{year}.csv"})

# ─── ANNOUNCEMENT ROUTES ───
@api_router.post("/announcements", status_code=201)
async def create_announcement(req: AnnouncementCreate, request: Request):
    admin = await require_role(request, 'admin')
    ann = {
        'id': str(uuid.uuid4()), 'title': req.title, 'message': req.message,
        'target_branch': req.target_branch, 'target_batch': req.target_batch,
        'created_by': admin['id'], 'created_by_name': admin['name'],
        'created_at': datetime.now(timezone.utc).isoformat()
    }
    await db.announcements.insert_one(ann)
    return {k: v for k, v in ann.items() if k != '_id'}

@api_router.get("/announcements")
async def get_announcements(request: Request):
    user = await get_current_user(request)
    orq = [{'target_branch': 'all'}]
    if user.get('branch'): orq.append({'target_branch': user['branch']})
    if user.get('batch'): orq.append({'target_batch': user.get('batch')})
    if user['role'] == 'parent':
        children = await db.users.find({'id': {'$in': user.get('child_ids', [])}}, {'_id': 0}).to_list(10)
        for c in children:
            if c.get('branch'): orq.append({'target_branch': c['branch']})
            if c.get('batch'): orq.append({'target_batch': c['batch']})
    return await db.announcements.find({'$or': orq}, {'_id': 0}).sort('created_at', -1).to_list(100)

# ─── LEADERBOARD ───
@api_router.get("/leaderboard")
async def get_leaderboard(request: Request):
    await get_current_user(request)
    pipeline = [
        {'$group': {'_id': '$student_id', 'avg_percentage': {'$avg': '$percentage'}, 'total_tests': {'$sum': 1}}},
        {'$match': {'total_tests': {'$gte': 1}}},
        {'$sort': {'avg_percentage': -1}},
        {'$limit': 10}
    ]
    results = await db.test_scores.aggregate(pipeline).to_list(10)
    leaderboard = []
    for i, r in enumerate(results):
        student = await db.users.find_one({'id': r['_id']}, {'_id': 0, 'password_hash': 0})
        if student:
            leaderboard.append({
                'rank': i + 1, 'student_name': student['name'],
                'branch': student.get('branch', ''), 'average_score': round(r['avg_percentage'], 1),
                'total_tests': r['total_tests']
            })
    return leaderboard

# ─── DASHBOARD ROUTES ───
@api_router.get("/dashboard/admin")
async def admin_dashboard(request: Request):
    await require_role(request, 'admin')
    total_students = await db.users.count_documents({'role': 'student'})
    total_teachers = await db.users.count_documents({'role': 'teacher'})
    total_parents = await db.users.count_documents({'role': 'parent'})
    now = datetime.now(timezone.utc)
    branch_stats = []
    for branch in ['Kothrud', 'Hinjewadi', 'Wakad']:
        sc = await db.users.count_documents({'role': 'student', 'branch': branch})
        month_str = now.strftime('%Y-%m')
        att = await db.attendance.find({'branch': branch, 'date': {'$regex': f'^{month_str}'}}, {'_id': 0}).to_list(5000)
        total_att = len(att)
        present_att = sum(1 for a in att if a['status'] == 'present')
        branch_stats.append({'branch': branch, 'students': sc, 'attendance_percentage': round(present_att / total_att * 100, 1) if total_att else 0})
    fees = await db.fees.find({'month': now.month, 'year': now.year}, {'_id': 0}).to_list(5000)
    upcoming = await db.tests.find({}, {'_id': 0}).sort('date', -1).to_list(5)
    return {
        'total_students': total_students, 'total_teachers': total_teachers, 'total_parents': total_parents,
        'branch_stats': branch_stats,
        'fee_collected': sum(f['amount'] for f in fees if f['status'] == 'paid'),
        'fee_pending': sum(f['amount'] for f in fees if f['status'] in ('pending', 'overdue')),
        'upcoming_tests': upcoming
    }

@api_router.get("/dashboard/teacher")
async def teacher_dashboard(request: Request):
    teacher = await require_role(request, 'teacher')
    branch = teacher.get('branch')
    students = await db.users.count_documents({'role': 'student', 'branch': branch})
    today = datetime.now(timezone.utc).strftime('%Y-%m-%d')
    today_att = await db.attendance.find({'branch': branch, 'date': today}, {'_id': 0}).to_list(500)
    assignments = await db.assignments.find({'teacher_id': teacher['id']}, {'_id': 0}).sort('created_at', -1).to_list(5)
    tests = await db.tests.find({'branch': branch}, {'_id': 0}).sort('date', -1).to_list(5)
    return {'branch': branch, 'total_students': students, 'today_attendance_count': len(today_att),
            'recent_assignments': assignments, 'recent_tests': tests}

@api_router.get("/dashboard/student/{student_id}")
async def student_dashboard(student_id: str, request: Request):
    user = await get_current_user(request)
    if user['role'] == 'student' and user['id'] != student_id:
        raise HTTPException(403, "Access denied")
    student = await db.users.find_one({'id': student_id}, {'_id': 0, 'password_hash': 0})
    if not student: raise HTTPException(404, "Student not found")
    records = await db.attendance.find({'student_id': student_id}, {'_id': 0}).to_list(5000)
    total = len(records)
    present = sum(1 for r in records if r['status'] == 'present')
    scores = await db.test_scores.find({'student_id': student_id}, {'_id': 0}).sort('created_at', -1).to_list(10)
    for sc in scores:
        test = await db.tests.find_one({'id': sc['test_id']}, {'_id': 0})
        if test: sc['test_name'] = test['name']; sc['subject'] = test['subject']
    pending_fees = await db.fees.find({'student_id': student_id, 'status': {'$in': ['pending', 'overdue']}}, {'_id': 0}).to_list(100)
    return {
        'student': student,
        'attendance': {'total_days': total, 'present_days': present, 'percentage': round(present / total * 100, 1) if total else 0},
        'recent_scores': scores, 'pending_fees': pending_fees, 'has_fee_due': len(pending_fees) > 0
    }

@api_router.get("/dashboard/parent/{parent_id}")
async def parent_dashboard(parent_id: str, request: Request):
    user = await get_current_user(request)
    if user['role'] == 'parent' and user['id'] != parent_id:
        raise HTTPException(403, "Access denied")
    parent = await db.users.find_one({'id': parent_id}, {'_id': 0, 'password_hash': 0})
    if not parent: raise HTTPException(404, "Parent not found")
    children_data = []
    for cid in parent.get('child_ids', []):
        child = await db.users.find_one({'id': cid}, {'_id': 0, 'password_hash': 0})
        if not child: continue
        records = await db.attendance.find({'student_id': cid}, {'_id': 0}).to_list(5000)
        total = len(records); present = sum(1 for r in records if r['status'] == 'present')
        latest = await db.test_scores.find({'student_id': cid}, {'_id': 0}).sort('created_at', -1).to_list(1)
        score_info = None
        if latest:
            test = await db.tests.find_one({'id': latest[0]['test_id']}, {'_id': 0})
            score_info = {'score': latest[0]['score'], 'total_marks': latest[0]['total_marks'],
                          'percentage': latest[0]['percentage'], 'test_name': test['name'] if test else '',
                          'subject': test['subject'] if test else ''}
        pf = await db.fees.find({'student_id': cid, 'status': {'$in': ['pending', 'overdue']}}, {'_id': 0}).to_list(100)
        children_data.append({'child': child, 'attendance': {'total_days': total, 'present_days': present,
                              'percentage': round(present / total * 100, 1) if total else 0},
                              'latest_score': score_info, 'pending_fees': pf, 'has_fee_due': len(pf) > 0})
    return {'parent': parent, 'children': children_data}

# ─── SMS LOG ───
@api_router.get("/sms-log")
async def get_sms_log(request: Request):
    await require_role(request, 'admin')
    return await db.sms_log.find({}, {'_id': 0}).sort('created_at', -1).to_list(100)

# ─── SEED DATA ───
@api_router.post("/seed")
async def seed_data():
    admin = await db.users.find_one({'email': 'admin@examedge.com'})
    if admin:
        return {"message": "Already seeded", "admin_email": "admin@examedge.com"}
    admin_user = {
        'id': str(uuid.uuid4()), 'name': 'Admin', 'email': 'admin@examedge.com',
        'password_hash': hash_pw('admin123'), 'role': 'admin', 'branch': None,
        'batch': None, 'course': None, 'phone': '9876543210', 'status': 'active',
        'child_ids': [], 'parent_id': None, 'created_at': datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(admin_user)
    branches = ['Kothrud', 'Hinjewadi', 'Wakad']
    teachers = []
    for i, b in enumerate(branches):
        teachers.append({
            'id': str(uuid.uuid4()), 'name': f'Teacher {b}', 'email': f'teacher{i+1}@examedge.com',
            'password_hash': hash_pw('teacher123'), 'role': 'teacher', 'branch': b,
            'batch': None, 'course': None, 'phone': f'98765{i+1}0000', 'status': 'active',
            'child_ids': [], 'parent_id': None, 'created_at': datetime.now(timezone.utc).isoformat()
        })
    await db.users.insert_many(teachers)
    batches = ['JEE-2025', 'NEET-2025']
    students, parents = [], []
    sc = 1
    for branch in branches:
        for batch in batches:
            for _ in range(3):
                sid, pid = str(uuid.uuid4()), str(uuid.uuid4())
                course = 'JEE' if 'JEE' in batch else 'NEET'
                parents.append({
                    'id': pid, 'name': f'Parent {sc}', 'email': f'parent{sc}@examedge.com',
                    'password_hash': hash_pw('parent123'), 'role': 'parent', 'branch': branch,
                    'batch': None, 'course': None, 'phone': f'97{sc:08d}', 'status': 'active',
                    'child_ids': [sid], 'parent_id': None, 'created_at': datetime.now(timezone.utc).isoformat()
                })
                students.append({
                    'id': sid, 'name': f'Student {sc}', 'email': f'student{sc}@examedge.com',
                    'password_hash': hash_pw('student123'), 'role': 'student', 'branch': branch,
                    'batch': batch, 'course': course, 'phone': f'98{sc:08d}', 'status': 'active',
                    'child_ids': [], 'parent_id': pid, 'created_at': datetime.now(timezone.utc).isoformat()
                })
                sc += 1
    await db.users.insert_many(parents)
    await db.users.insert_many(students)
    subjects = ['Physics', 'Chemistry', 'Mathematics']
    tests_data = []
    for branch in branches:
        for batch in batches:
            for subj in subjects:
                tests_data.append({
                    'id': str(uuid.uuid4()), 'name': f'{subj} Unit Test 1', 'subject': subj,
                    'batch': batch, 'branch': branch, 'total_marks': 100,
                    'date': datetime.now(timezone.utc).strftime('%Y-%m-%d'),
                    'created_by': teachers[branches.index(branch)]['id'],
                    'created_at': datetime.now(timezone.utc).isoformat()
                })
    await db.tests.insert_many(tests_data)
    scores_data = []
    for t in tests_data:
        for s in students:
            if s['batch'] == t['batch'] and s['branch'] == t['branch']:
                sv = random.randint(25, 98)
                scores_data.append({
                    'id': str(uuid.uuid4()), 'test_id': t['id'], 'student_id': s['id'],
                    'score': sv, 'total_marks': 100, 'percentage': float(sv),
                    'created_at': datetime.now(timezone.utc).isoformat()
                })
    await db.test_scores.insert_many(scores_data)
    att_data = []
    today = datetime.now(timezone.utc)
    for day_off in range(10):
        d = (today - timedelta(days=day_off)).strftime('%Y-%m-%d')
        for s in students:
            att_data.append({
                'id': str(uuid.uuid4()), 'student_id': s['id'], 'batch': s['batch'],
                'branch': s['branch'], 'date': d,
                'status': random.choice(['present', 'present', 'present', 'absent']),
                'marked_by': teachers[branches.index(s['branch'])]['id'],
                'created_at': datetime.now(timezone.utc).isoformat()
            })
    await db.attendance.insert_many(att_data)
    now = datetime.now(timezone.utc)
    fees_data = []
    for s in students:
        course = s.get('course', 'JEE')
        amt = FEE_PLANS.get(course, FEE_PLANS['JEE'])['monthly']
        st = random.choice(['paid', 'paid', 'pending'])
        fees_data.append({
            'id': str(uuid.uuid4()), 'student_id': s['id'], 'student_name': s['name'],
            'branch': s['branch'], 'batch': s['batch'], 'course': course,
            'month': now.month, 'year': now.year, 'amount': amt, 'status': st,
            'paid_date': now.isoformat() if st == 'paid' else None,
            'created_at': now.isoformat()
        })
    await db.fees.insert_many(fees_data)
    await db.announcements.insert_many([
        {'id': str(uuid.uuid4()), 'title': 'Welcome to ExamEdge Academy Portal',
         'message': 'We are excited to launch our new student portal!', 'target_branch': 'all',
         'target_batch': 'all', 'created_by': admin_user['id'], 'created_by_name': 'Admin',
         'created_at': now.isoformat()},
        {'id': str(uuid.uuid4()), 'title': 'JEE Mock Test Schedule',
         'message': 'JEE mock tests will be conducted every Saturday.', 'target_branch': 'all',
         'target_batch': 'JEE-2025', 'created_by': admin_user['id'], 'created_by_name': 'Admin',
         'created_at': now.isoformat()}
    ])
    return {
        "message": "Seed data created successfully",
        "credentials": {
            "admin": {"email": "admin@examedge.com", "password": "admin123"},
            "teachers": [{"email": f"teacher{i+1}@examedge.com", "password": "teacher123", "branch": b} for i, b in enumerate(branches)],
            "students": {"pattern": "student{1-18}@examedge.com", "password": "student123"},
            "parents": {"pattern": "parent{1-18}@examedge.com", "password": "parent123"}
        }
    }

app.include_router(api_router)
app.add_middleware(CORSMiddleware, allow_credentials=True,
                   allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
                   allow_methods=["*"], allow_headers=["*"])

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup():
    await db.users.create_index('email', unique=True)
    await db.users.create_index('id', unique=True)
    await db.attendance.create_index([('student_id', 1), ('date', 1)])
    await db.test_scores.create_index([('student_id', 1), ('test_id', 1)])
    await db.fees.create_index([('student_id', 1), ('month', 1), ('year', 1)])
    logger.info("ExamEdge Academy API started")

@app.on_event("shutdown")
async def shutdown():
    client.close()
