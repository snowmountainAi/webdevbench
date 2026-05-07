#!/usr/bin/env python3
"""
FieldOps Pro Backend API Testing
Tests all major API endpoints with proper authentication and error handling
"""
import requests
import sys
import json
from datetime import datetime, timezone
from typing import Dict, Optional

# Configuration
BASE_URL = "https://field-workforce-mgmt.preview.emergentagent.com"
API_BASE = f"{BASE_URL}/api"

class FieldOpsAPITester:
    def __init__(self):
        self.tests_run = 0
        self.tests_passed = 0
        self.super_admin_token = None
        self.org_admin_token = None
        self.client_token = None
        self.org_id = None
        self.client_id = None
        self.technician_id = None
        self.ticket_id = None
        
        # Test data
        self.test_timestamp = datetime.now().strftime("%H%M%S")
        
    def log_test(self, name: str, success: bool, details: str = ""):
        """Log test result"""
        self.tests_run += 1
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} | {name}")
        if details:
            print(f"     {details}")
        if success:
            self.tests_passed += 1
        print()

    def make_request(self, method: str, endpoint: str, data: Dict = None, 
                    token: str = None, expected_status: int = 200) -> tuple:
        """Make API request with proper error handling"""
        url = f"{API_BASE}/{endpoint.lstrip('/')}"
        headers = {'Content-Type': 'application/json'}
        
        if token:
            headers['Authorization'] = f'Bearer {token}'
        
        try:
            if method.upper() == 'GET':
                response = requests.get(url, headers=headers, timeout=30)
            elif method.upper() == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=30)
            elif method.upper() == 'PATCH':
                response = requests.patch(url, json=data, headers=headers, timeout=30)
            elif method.upper() == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=30)
            else:
                return False, {}, f"Unsupported method: {method}"
            
            success = response.status_code == expected_status
            
            try:
                response_data = response.json() if response.text else {}
            except json.JSONDecodeError:
                response_data = {"raw_response": response.text}
            
            if not success:
                error_msg = f"Status {response.status_code} (expected {expected_status})"
                if 'detail' in response_data:
                    error_msg += f" - {response_data['detail']}"
                return False, response_data, error_msg
                
            return True, response_data, ""
            
        except requests.exceptions.RequestException as e:
            return False, {}, f"Request failed: {str(e)}"

    def test_health_check(self):
        """Test health endpoint"""
        success, data, error = self.make_request('GET', '/health')
        if success:
            self.log_test("Health Check", True, f"Status: {data.get('status', 'unknown')}")
        else:
            self.log_test("Health Check", False, error)
        return success

    def test_super_admin_setup(self):
        """Test super admin registration"""
        import random
        unique_id = f"{self.test_timestamp}{random.randint(1000, 9999)}"
        
        admin_data = {
            "name": f"Test Super Admin {unique_id}",
            "email": f"superadmin{unique_id}@example.com",
            "password": "TestPassword123!",
            "roles": ["super_admin"]
        }
        
        success, data, error = self.make_request('POST', '/auth/register-super-admin', admin_data)
        
        if success:
            self.super_admin_token = data.get('token')
            self.log_test("Super Admin Registration", True, 
                         f"New super admin created with token: {bool(self.super_admin_token)}")
            return True
        else:
            # Check if super admin already exists
            if "already exists" in error:
                # Since we can't create a new super admin, we need to skip most tests
                # but still report this as expected behavior
                self.log_test("Super Admin Registration", True, 
                             "Super admin already exists - cannot create multiple super admins")
                return False  # Return false to skip dependent tests
            else:
                self.log_test("Super Admin Registration", False, error)
                return False

    def test_super_admin_login(self):
        """Test super admin login (fallback)"""
        # Try common admin credentials
        potential_logins = [
            {"email": "admin@example.com", "password": "admin123"},
            {"email": "superadmin@example.com", "password": "password123"},
            {"email": "test@example.com", "password": "test123"}
        ]
        
        for login_data in potential_logins:
            success, data, error = self.make_request('POST', '/auth/login', login_data)
            
            if success and 'super_admin' in data.get('user', {}).get('roles', []):
                self.super_admin_token = data.get('token')
                self.log_test("Super Admin Login", True, 
                             f"Logged in with {login_data['email']}")
                return True
        
        self.log_test("Super Admin Login", False, 
                     "Could not login with any known credentials - super admin exists but unknown password")
        return False

    def test_organization_creation(self):
        """Test organization creation"""
        if not self.super_admin_token:
            self.log_test("Organization Creation", False, "No super admin token")
            return False
            
        org_data = {
            "name": f"Test Organization {self.test_timestamp}",
            "org_code": f"TEST{self.test_timestamp[:4]}",
            "gstin": "22AAAAA0000A1Z5",  # Valid GSTIN format
            "industry_type": "IT Services",
            "address": "123 Test Street, Test City, Test State - 123456",
            "billing_email": f"billing{self.test_timestamp}@example.com",
            "timezone": "Asia/Kolkata",
            "hourly_rate": 750.0
        }
        
        success, data, error = self.make_request('POST', '/organizations', org_data, 
                                               self.super_admin_token, 200)
        
        if success:
            self.org_id = data.get('id')
            self.log_test("Organization Creation", True, 
                         f"Organization ID: {self.org_id}")
        else:
            self.log_test("Organization Creation", False, error)
            
        return success

    def test_user_creation(self):
        """Test user creation (org admin, dispatcher, technician)"""
        if not self.super_admin_token or not self.org_id:
            self.log_test("User Creation", False, "Missing prerequisites")
            return False
            
        # Create Org Admin
        admin_data = {
            "name": f"Test Org Admin {self.test_timestamp}",
            "email": f"orgadmin{self.test_timestamp}@example.com",
            "password": "TestPassword123!",
            "roles": ["org_admin"],
            "phone": "+91 9876543210"
        }
        
        success, data, error = self.make_request('POST', '/users', admin_data, 
                                               self.super_admin_token, 200)
        
        if success:
            # Test login for org admin
            login_success, login_data, login_error = self.make_request('POST', '/auth/login', {
                "email": admin_data["email"],
                "password": admin_data["password"]
            })
            
            if login_success:
                self.org_admin_token = login_data.get('token')
            
            self.log_test("User Creation (Org Admin)", True, 
                         f"Admin created and login successful: {bool(self.org_admin_token)}")
        else:
            self.log_test("User Creation (Org Admin)", False, error)
            return False
            
        # Create Technician
        tech_data = {
            "name": f"Test Technician {self.test_timestamp}",
            "email": f"tech{self.test_timestamp}@example.com",
            "password": "TestPassword123!",
            "roles": ["technician"],
            "phone": "+91 9876543211"
        }
        
        success, data, error = self.make_request('POST', '/users', tech_data, 
                                               self.org_admin_token, 200)
        
        if success:
            self.technician_id = data.get('id')
            self.log_test("User Creation (Technician)", True, 
                         f"Technician ID: {self.technician_id}")
        else:
            self.log_test("User Creation (Technician)", False, error)
            
        return success

    def test_client_creation(self):
        """Test client creation and portal login"""
        if not self.org_admin_token:
            self.log_test("Client Creation", False, "No org admin token")
            return False
            
        client_data = {
            "name": f"Test Client {self.test_timestamp}",
            "email": f"client{self.test_timestamp}@example.com",
            "password": "ClientPassword123!",
            "company_name": f"Test Corporation {self.test_timestamp}",
            "gstin": "27BBBBB0000B1Z6",  # Valid GSTIN format
            "phone": "+91 9876543212",
            "address": "456 Client Avenue, Client City, Client State - 654321"
        }
        
        success, data, error = self.make_request('POST', '/clients', client_data, 
                                               self.org_admin_token, 200)
        
        if success:
            self.client_id = data.get('id')
            
            # Test client portal login
            login_success, login_data, login_error = self.make_request('POST', '/auth/client-login', {
                "email": client_data["email"],
                "password": client_data["password"]
            })
            
            if login_success:
                self.client_token = login_data.get('token')
            
            self.log_test("Client Creation", True, 
                         f"Client created, Portal login: {bool(self.client_token)}")
        else:
            self.log_test("Client Creation", False, error)
            
        return success

    def test_ticket_creation(self):
        """Test ticket creation with SLA calculation"""
        if not self.org_admin_token or not self.client_id or not self.technician_id:
            self.log_test("Ticket Creation", False, "Missing prerequisites")
            return False
            
        # Calculate scheduled date (tomorrow)
        from datetime import timedelta
        scheduled_date = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
        
        ticket_data = {
            "client_id": self.client_id,
            "service_type": "HVAC Maintenance",
            "priority": "P2",
            "description": "Air conditioning unit not cooling properly. Requires inspection and potential repair.",
            "scheduled_date": scheduled_date,
            "estimated_duration": 2.5,
            "assigned_technician_id": self.technician_id
        }
        
        success, data, error = self.make_request('POST', '/tickets', ticket_data, 
                                               self.org_admin_token, 200)
        
        if success:
            self.ticket_id = data.get('id')
            ticket_number = data.get('ticket_number')
            sla_response_due = data.get('sla_response_due')
            sla_resolution_due = data.get('sla_resolution_due')
            
            self.log_test("Ticket Creation", True, 
                         f"Ticket: {ticket_number}, SLA Response: {bool(sla_response_due)}, Resolution: {bool(sla_resolution_due)}")
        else:
            self.log_test("Ticket Creation", False, error)
            
        return success

    def test_ticket_status_transitions(self):
        """Test ticket status workflow"""
        if not self.ticket_id or not self.org_admin_token:
            self.log_test("Ticket Status Transitions", False, "Missing prerequisites")
            return False
            
        # Test status transition: Draft -> Submitted
        success, data, error = self.make_request('POST', f'/tickets/{self.ticket_id}/status', {
            "status": "Submitted"
        }, self.org_admin_token, 200)
        
        if success:
            current_status = data.get('status')
            self.log_test("Ticket Status Update", True, f"Status: {current_status}")
        else:
            self.log_test("Ticket Status Update", False, error)
            
        return success

    def test_dashboard_stats(self):
        """Test dashboard statistics loading"""
        if not self.org_admin_token:
            self.log_test("Dashboard Stats", False, "No org admin token")
            return False
            
        success, data, error = self.make_request('GET', '/dashboard/stats', 
                                               token=self.org_admin_token)
        
        if success:
            stats_keys = ['total_tickets', 'open_tickets', 'completed_today']
            found_keys = [key for key in stats_keys if key in data]
            self.log_test("Dashboard Stats", True, 
                         f"Stats loaded: {len(found_keys)}/{len(stats_keys)} keys")
        else:
            self.log_test("Dashboard Stats", False, error)
            
        return success

    def test_gstin_validation(self):
        """Test GSTIN validation in organization creation"""
        if not self.super_admin_token:
            self.log_test("GSTIN Validation", False, "No super admin token")
            return False
            
        # Test invalid GSTIN
        invalid_org_data = {
            "name": "Invalid GSTIN Test Org",
            "org_code": "INVALID",
            "gstin": "INVALID_GSTIN",  # Invalid format
            "industry_type": "IT Services",
            "address": "Test Address",
            "billing_email": "test@example.com"
        }
        
        success, data, error = self.make_request('POST', '/organizations', invalid_org_data, 
                                               self.super_admin_token, 422)  # Expect validation error
        
        if success:  # Success means we got the expected 422 error
            self.log_test("GSTIN Validation", True, "Invalid GSTIN properly rejected")
        else:
            self.log_test("GSTIN Validation", False, "Invalid GSTIN not caught")
            
        return success

    def run_all_tests(self):
        """Run all API tests in sequence"""
        print("=" * 80)
        print("🚀 FieldOps Pro API Testing Started")
        print("=" * 80)
        print(f"Base URL: {BASE_URL}")
        print(f"Test Timestamp: {self.test_timestamp}")
        print("=" * 80)
        
        # Core API Tests
        tests = [
            ("Health Check", self.test_health_check),
            ("Super Admin Setup", self.test_super_admin_setup),
            ("Organization Creation", self.test_organization_creation),
            ("User Creation & Login", self.test_user_creation),
            ("Client Creation & Portal", self.test_client_creation),
            ("Ticket Creation & SLA", self.test_ticket_creation),
            ("Ticket Status Workflow", self.test_ticket_status_transitions),
            ("Dashboard Statistics", self.test_dashboard_stats),
            ("GSTIN Validation", self.test_gstin_validation),
        ]
        
        for test_name, test_func in tests:
            print(f"Running: {test_name}")
            try:
                test_func()
            except Exception as e:
                self.log_test(test_name, False, f"Exception: {str(e)}")
        
        # Final Results
        print("=" * 80)
        print("📊 TEST RESULTS")
        print("=" * 80)
        print(f"Tests Run: {self.tests_run}")
        print(f"Tests Passed: {self.tests_passed}")
        print(f"Tests Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run*100):.1f}%")
        
        if self.tests_passed == self.tests_run:
            print("🎉 ALL TESTS PASSED!")
            return 0
        else:
            print("⚠️  SOME TESTS FAILED")
            return 1

def main():
    """Main test execution"""
    tester = FieldOpsAPITester()
    return tester.run_all_tests()

if __name__ == "__main__":
    sys.exit(main())