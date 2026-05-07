#!/usr/bin/env python3
"""
VettAI Backend API Testing Suite
Tests all major endpoints for the VettAI MVP including auth, workspaces, cases, and documents.
"""

import requests
import json
import sys
import time
from datetime import datetime
from typing import Dict, Any, Optional

class VettAITester:
    def __init__(self, base_url: str = "https://risk-vetting-hub.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.session_token = None
        self.user_data = None
        self.workspace_id = None
        self.case_id = None
        self.document_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_result(self, test_name: str, success: bool, details: str = ""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
        
        result = {
            "test": test_name,
            "status": "PASS" if success else "FAIL",
            "details": details,
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        
        status_icon = "✅" if success else "❌"
        print(f"{status_icon} {test_name}: {details}")

    def make_request(self, method: str, endpoint: str, data: Dict = None, files: Dict = None, 
                    headers: Dict = None, expected_status: int = 200) -> tuple[bool, Dict]:
        """Make HTTP request with authentication"""
        url = f"{self.base_url}/{endpoint.lstrip('/')}"
        
        request_headers = {"Content-Type": "application/json"}
        if self.session_token:
            request_headers["Authorization"] = f"Bearer {self.session_token}"
        if headers:
            request_headers.update(headers)
            
        if files:
            # For file uploads, remove content-type header
            request_headers.pop("Content-Type", None)
        
        try:
            if method == "GET":
                response = requests.get(url, headers=request_headers, timeout=30)
            elif method == "POST":
                if files:
                    response = requests.post(url, files=files, data=data, headers=request_headers, timeout=30)
                else:
                    response = requests.post(url, json=data, headers=request_headers, timeout=30)
            elif method == "PUT":
                response = requests.put(url, json=data, headers=request_headers, timeout=30)
            elif method == "DELETE":
                response = requests.delete(url, headers=request_headers, timeout=30)
            else:
                return False, {"error": f"Unsupported method: {method}"}
            
            success = response.status_code == expected_status
            try:
                response_data = response.json()
            except:
                response_data = {"raw_response": response.text, "status_code": response.status_code}
            
            return success, response_data
            
        except Exception as e:
            return False, {"error": str(e)}

    def test_health_endpoint(self):
        """Test GET /api/health"""
        success, response = self.make_request("GET", "/health")
        self.log_result("Health Check", success, 
                       f"Status: {response.get('status', 'unknown')}" if success 
                       else f"Error: {response.get('error', 'Failed')}")
        return success

    def test_auth_session_exchange(self):
        """Test POST /api/auth/session - Mock session exchange"""
        # Note: This is testing the endpoint structure, not actual Emergent Auth
        test_session_id = f"test_session_{int(time.time())}"
        data = {"session_id": test_session_id}
        
        success, response = self.make_request("POST", "/auth/session", data, expected_status=401)
        # We expect 401 because it's a mock session_id, but this tests the endpoint exists
        self.log_result("Auth Session Exchange Endpoint", success, 
                       "Endpoint exists and validates session_id" if success 
                       else f"Error: {response.get('error', 'Endpoint issue')}")
        return success

    def test_auth_me_without_token(self):
        """Test GET /api/auth/me without authentication"""
        success, response = self.make_request("GET", "/auth/me", expected_status=401)
        self.log_result("Auth Me (No Token)", success, 
                       "Properly requires authentication" if success 
                       else f"Error: {response.get('error', 'Auth not enforced')}")
        return success

    def create_test_session(self):
        """Create test user and session directly in MongoDB"""
        try:
            import pymongo
            from pymongo import MongoClient
            
            client = MongoClient("mongodb://localhost:27017")
            db = client.test_database
            
            # Generate test data
            timestamp = int(time.time())
            user_id = f"test_user_{timestamp}"
            session_token = f"test_session_{timestamp}"
            
            # Create test user
            user_doc = {
                "user_id": user_id,
                "email": f"test.user.{timestamp}@vettai.com",
                "name": "Test User",
                "picture": "https://via.placeholder.com/150",
                "workspace_id": None,
                "role": None,
                "created_at": datetime.now().isoformat()
            }
            db.users.insert_one(user_doc)
            
            # Create test session
            session_doc = {
                "user_id": user_id,
                "session_token": session_token,
                "expires_at": datetime.fromtimestamp(timestamp + 7*24*3600).isoformat(),
                "created_at": datetime.now().isoformat()
            }
            db.user_sessions.insert_one(session_doc)
            
            self.session_token = session_token
            self.user_data = user_doc
            
            print(f"🔧 Created test user: {user_id}")
            print(f"🔧 Session token: {session_token}")
            
            return True
            
        except Exception as e:
            print(f"❌ Failed to create test session: {e}")
            return False

    def test_auth_me_with_token(self):
        """Test GET /api/auth/me with valid token"""
        if not self.session_token:
            self.log_result("Auth Me (With Token)", False, "No session token available")
            return False
            
        success, response = self.make_request("GET", "/auth/me")
        if success:
            self.user_data = response
            
        self.log_result("Auth Me (With Token)", success, 
                       f"User: {response.get('email', 'unknown')}" if success 
                       else f"Error: {response.get('error', 'Failed')}")
        return success

    def test_workspace_creation(self):
        """Test POST /api/workspaces with SEBI validation"""
        if not self.session_token:
            self.log_result("Workspace Creation", False, "No authentication")
            return False
            
        # Test with valid SEBI number
        workspace_data = {
            "firm_name": "Test Investment Firm",
            "sebi_registration_number": "INZ123456789",  # Valid format: INZ + 9 digits
            "primary_contact": "Test Manager",
            "compliance_officer_email": "compliance@testfirm.com"
        }
        
        success, response = self.make_request("POST", "/workspaces", workspace_data)
        
        if success:
            self.workspace_id = response.get("workspace_id")
            
        self.log_result("Workspace Creation", success, 
                       f"Created workspace: {response.get('workspace_id', 'unknown')}" if success 
                       else f"Error: {response.get('error', 'Failed')}")
        return success

    def test_workspace_creation_invalid_sebi(self):
        """Test workspace creation with invalid SEBI number"""
        if not self.session_token:
            return True  # Skip if no auth
            
        workspace_data = {
            "firm_name": "Test Invalid Firm",
            "sebi_registration_number": "INVALID123",  # Invalid format
            "primary_contact": "Test Manager",
            "compliance_officer_email": "test@invalid.com"
        }
        
        success, response = self.make_request("POST", "/workspaces", workspace_data, expected_status=422)
        self.log_result("SEBI Validation", success, 
                       "Properly validates SEBI format" if success 
                       else f"Validation bypassed: {response}")
        return success

    def test_cases_list_empty(self):
        """Test GET /api/cases (should be empty initially)"""
        if not self.session_token:
            self.log_result("Cases List (Empty)", False, "No authentication")
            return False
            
        success, response = self.make_request("GET", "/cases")
        
        is_empty = isinstance(response, list) and len(response) == 0
        self.log_result("Cases List (Empty)", success and is_empty, 
                       f"Empty cases list: {len(response) if isinstance(response, list) else 'not list'}" if success 
                       else f"Error: {response.get('error', 'Failed')}")
        return success

    def test_case_creation(self):
        """Test POST /api/cases"""
        if not self.session_token:
            self.log_result("Case Creation", False, "No authentication")
            return False
            
        case_data = {
            "case_name": "Test Due Diligence Case",
            "target_entity_name": "ABC Corporation",
            "entity_type": "company",
            "investigation_type": "pre_investment",
            "priority": "standard",
            "notes": "Test case for API validation"
        }
        
        success, response = self.make_request("POST", "/cases", case_data)
        
        if success:
            self.case_id = response.get("case_id")
            
        self.log_result("Case Creation", success, 
                       f"Created case: {response.get('case_id', 'unknown')}" if success 
                       else f"Error: {response.get('error', 'Failed')}")
        return success

    def test_case_retrieval(self):
        """Test GET /api/cases/{case_id}"""
        if not self.case_id:
            self.log_result("Case Retrieval", False, "No case ID available")
            return False
            
        success, response = self.make_request("GET", f"/cases/{self.case_id}")
        
        case_matches = response.get("case_id") == self.case_id if success else False
        self.log_result("Case Retrieval", success and case_matches, 
                       f"Retrieved case: {response.get('case_name', 'unknown')}" if success 
                       else f"Error: {response.get('error', 'Failed')}")
        return success and case_matches

    def test_document_upload(self):
        """Test POST /api/cases/{case_id}/documents"""
        if not self.case_id:
            self.log_result("Document Upload", False, "No case ID available")
            return False
            
        # Create a small test file
        test_content = b"This is a test document for VettAI analysis.\nCompany: Test Corp\nRevenue: Rs 50 Lakhs"
        
        files = {
            'file': ('test_document.txt', test_content, 'text/plain')
        }
        
        success, response = self.make_request("POST", f"/cases/{self.case_id}/documents", 
                                            files=files, expected_status=200)
        
        if success:
            self.document_id = response.get("document_id")
            
        self.log_result("Document Upload", success, 
                       f"Uploaded document: {response.get('document_id', 'unknown')}" if success 
                       else f"Error: {response.get('error', 'Failed')}")
        return success

    def test_documents_list(self):
        """Test GET /api/cases/{case_id}/documents"""
        if not self.case_id:
            self.log_result("Documents List", False, "No case ID available")
            return False
            
        success, response = self.make_request("GET", f"/cases/{self.case_id}/documents")
        
        has_documents = isinstance(response, list) and len(response) > 0 if success else False
        self.log_result("Documents List", success, 
                       f"Found {len(response)} documents" if success and isinstance(response, list)
                       else f"Error: {response.get('error', 'Failed') if isinstance(response, dict) else 'Invalid response'}")
        return success

    def test_role_based_access(self):
        """Test role-based access control"""
        if not self.session_token:
            self.log_result("Role-Based Access", False, "No authentication")
            return False
            
        # Test accessing admin-only endpoint (should fail for regular user)
        success, response = self.make_request("GET", "/workspaces/current/users", expected_status=403)
        
        self.log_result("Role-Based Access", success, 
                       "Properly enforces role restrictions" if success 
                       else f"Access control bypassed: {response}")
        return success

    def cleanup_test_data(self):
        """Clean up test data from MongoDB"""
        try:
            import pymongo
            from pymongo import MongoClient
            
            client = MongoClient("mongodb://localhost:27017")
            db = client.test_database
            
            # Clean up test data
            if hasattr(self, 'user_data') and self.user_data:
                db.users.delete_many({"email": {"$regex": "test\\.user\\.*"}})
                db.user_sessions.delete_many({"session_token": {"$regex": "test_session_*"}})
                db.workspaces.delete_many({"sebi_registration_number": "INZ123456789"})
                if self.case_id:
                    db.cases.delete_many({"case_id": self.case_id})
                if self.document_id:
                    db.documents.delete_many({"document_id": self.document_id})
                
            print("🧹 Cleaned up test data")
            
        except Exception as e:
            print(f"⚠️ Cleanup warning: {e}")

    def run_all_tests(self):
        """Run comprehensive backend test suite"""
        print("🚀 Starting VettAI Backend API Tests")
        print(f"🌐 Backend URL: {self.base_url}")
        print("=" * 60)
        
        # Basic connectivity tests
        self.test_health_endpoint()
        
        # Auth tests  
        self.test_auth_session_exchange()
        self.test_auth_me_without_token()
        
        # Create test session for authenticated tests
        if self.create_test_session():
            self.test_auth_me_with_token()
            
            # Workspace tests
            self.test_workspace_creation_invalid_sebi()
            self.test_workspace_creation()
            
            # Cases tests
            self.test_cases_list_empty()
            self.test_case_creation()
            self.test_case_retrieval()
            
            # Document tests
            self.test_document_upload()
            self.test_documents_list()
            
            # Access control tests
            self.test_role_based_access()
        
        # Results summary
        print("=" * 60)
        print(f"📊 Test Results: {self.tests_passed}/{self.tests_run} passed")
        
        if self.tests_passed < self.tests_run:
            print("\n❌ Failed Tests:")
            for result in self.test_results:
                if result["status"] == "FAIL":
                    print(f"  - {result['test']}: {result['details']}")
        
        # Cleanup
        self.cleanup_test_data()
        
        return self.tests_passed == self.tests_run

def main():
    tester = VettAITester()
    success = tester.run_all_tests()
    
    # Export results for test report
    with open('/app/backend_test_results.json', 'w') as f:
        json.dump({
            "summary": f"{tester.tests_passed}/{tester.tests_run} tests passed",
            "success_rate": tester.tests_passed / tester.tests_run if tester.tests_run > 0 else 0,
            "results": tester.test_results,
            "timestamp": datetime.now().isoformat()
        }, f, indent=2)
    
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())