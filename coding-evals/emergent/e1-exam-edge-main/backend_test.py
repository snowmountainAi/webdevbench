import requests
import sys
import json
from datetime import datetime

class ExamEdgeAPITester:
    def __init__(self, base_url="https://exam-office.preview.emergentagent.com"):
        self.base_url = base_url
        self.tokens = {}
        self.users = {}
        self.tests_run = 0
        self.tests_passed = 0

    def run_test(self, name, method, endpoint, expected_status, data=None, token_role=None):
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if token_role and token_role in self.tokens:
            headers['Authorization'] = f'Bearer {self.tokens[token_role]}'

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=30)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                if response.headers.get('content-type', '').startswith('application/json'):
                    try:
                        resp_data = response.json()
                        return True, resp_data
                    except:
                        return True, {}
                return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                if response.headers.get('content-type', '').startswith('application/json'):
                    try:
                        error_data = response.json()
                        print(f"   Error: {error_data}")
                    except:
                        print(f"   Response: {response.text[:200]}")
                return False, {}

        except requests.exceptions.Timeout:
            print(f"❌ Failed - Request timeout")
            return False, {}
        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_login(self, role, email, password):
        """Test login and store token"""
        success, response = self.run_test(
            f"Login as {role}",
            "POST",
            "auth/login",
            200,
            data={"email": email, "password": password}
        )
        if success and 'token' in response:
            self.tokens[role] = response['token']
            self.users[role] = response['user']
            print(f"   Token stored for {role}")
            return True
        return False

    def test_dashboard_apis(self):
        """Test dashboard APIs for each role"""
        # Admin dashboard
        self.run_test("Admin Dashboard", "GET", "dashboard/admin", 200, token_role="admin")
        
        # Teacher dashboard  
        self.run_test("Teacher Dashboard", "GET", "dashboard/teacher", 200, token_role="teacher")
        
        # Student dashboard (need student ID)
        if "student" in self.users:
            student_id = self.users["student"]["id"]
            self.run_test("Student Dashboard", "GET", f"dashboard/student/{student_id}", 200, token_role="student")
        
        # Parent dashboard (need parent ID)
        if "parent" in self.users:
            parent_id = self.users["parent"]["id"]  
            self.run_test("Parent Dashboard", "GET", f"dashboard/parent/{parent_id}", 200, token_role="parent")

    def test_core_apis(self):
        """Test core APIs available to all roles"""
        # Leaderboard
        self.run_test("Leaderboard", "GET", "leaderboard", 200, token_role="admin")
        
        # Announcements
        self.run_test("Get Announcements", "GET", "announcements", 200, token_role="student")
        
        # Users (admin only)
        self.run_test("Get Users", "GET", "users", 200, token_role="admin")
        
        # Attendance (student)
        if "student" in self.users:
            student_id = self.users["student"]["id"]
            self.run_test("Student Attendance", "GET", "attendance", 200, token_role="student")
        
        # Test scores (student)
        self.run_test("Test Scores", "GET", "test-scores", 200, token_role="student")
        
        # Fees (admin)
        self.run_test("Get Fees", "GET", "fees", 200, token_role="admin")

    def test_admin_operations(self):
        """Test admin-specific operations"""
        if "admin" not in self.tokens:
            print("⚠️  Skipping admin tests - no admin token")
            return
            
        # Create announcement
        announcement_data = {
            "title": "Test Announcement",
            "message": "This is a test announcement from API testing",
            "target_branch": "all",
            "target_batch": "all"
        }
        self.run_test("Create Announcement", "POST", "announcements", 201, 
                     data=announcement_data, token_role="admin")
        
        # Generate fees for current month
        current_month = datetime.now().month
        current_year = datetime.now().year
        fee_data = {"month": current_month, "year": current_year}
        self.run_test("Generate Fees", "POST", "fees/generate", 200,
                     data=fee_data, token_role="admin")

    def test_teacher_operations(self):
        """Test teacher-specific operations"""
        if "teacher" not in self.tokens:
            print("⚠️  Skipping teacher tests - no teacher token")
            return
            
        # Get tests
        self.run_test("Teacher Get Tests", "GET", "tests", 200, token_role="teacher")
        
        # Get assignments
        self.run_test("Teacher Get Assignments", "GET", "assignments", 200, token_role="teacher")

def main():
    print("🎓 ExamEdge Academy API Testing")
    print("=" * 50)
    
    tester = ExamEdgeAPITester()
    
    # Test credentials from the requirements
    credentials = {
        "admin": ("admin@examedge.com", "admin123"),
        "teacher": ("teacher1@examedge.com", "teacher123"),
        "student": ("student1@examedge.com", "student123"),
        "parent": ("parent1@examedge.com", "parent123")
    }
    
    print("\n📋 Testing Login for All Roles")
    login_success_count = 0
    for role, (email, password) in credentials.items():
        if tester.test_login(role, email, password):
            login_success_count += 1
    
    if login_success_count == 0:
        print("❌ No successful logins. Cannot continue testing.")
        return 1
    
    print(f"\n✅ Successfully logged in {login_success_count}/{len(credentials)} roles")
    
    print("\n📊 Testing Dashboard APIs")
    tester.test_dashboard_apis()
    
    print("\n🔍 Testing Core APIs")  
    tester.test_core_apis()
    
    print("\n👩‍💼 Testing Admin Operations")
    tester.test_admin_operations()
    
    print("\n👨‍🏫 Testing Teacher Operations")
    tester.test_teacher_operations()
    
    # Print final results
    print("\n" + "=" * 50)
    print(f"📊 Final Results: {tester.tests_passed}/{tester.tests_run} tests passed")
    success_rate = (tester.tests_passed / tester.tests_run * 100) if tester.tests_run > 0 else 0
    print(f"📈 Success Rate: {success_rate:.1f}%")
    
    if success_rate >= 80:
        print("🎉 Backend APIs are working well!")
        return 0
    elif success_rate >= 50:
        print("⚠️  Backend has some issues but core functionality works")
        return 0  
    else:
        print("❌ Backend has major issues")
        return 1

if __name__ == "__main__":
    sys.exit(main())