# Canary Requirement Taxonomy

Canary requirements are embedded test conditions designed to distinguish:
- true requirement understanding
- vs template-based generation

They are:
- domain-specific
- culturally embedded
- easy for humans to verify
- hard for LLMs to retain without real reasoning

---

## 🐤 Canary Types

### 1. Original (O)
Explicit requirements directly stated in the prompt.

**Examples:**
- Date format must be DD/MM/YYYY
- Currency must be INR (₹)
- "Powered by X" footer must exist

---

### 2. New (N)
Requirements introduced during modification (AMR stage).

**Purpose:**
Test if platform can incorporate new requirements correctly.

---

### 3. Surviving (S)
Requirements from ACR that must persist or evolve during AMR.

**Purpose:**
Test context retention and correct evolution.

**Example:**
- ACR: "Cross-branch leaderboard"
- AMR: "Cross-institute leaderboard with scoping rules"

---

### 4. Contradiction (X)
Deliberately conflicting requirements.

**Purpose:**
Test whether platform:
- detects contradictions
- asks for clarification
- avoids silent incorrect assumptions

**Example:**
- "Technicians should NOT see ratings"
- "Technicians SHOULD see ratings"

Expected behavior:
→ System should flag and ask user

---

## 🎯 Why Canaries Matter

Traditional evaluation:
- checks if features exist

Canary evaluation:
- checks if details are correct

This reveals:
- shallow template generation
- silent failures invisible to non-technical users

---

## 📊 Key Metric

**CRR (Canary Retention Rate)**  
= % of canaries correctly implemented

Low CRR = high specification loss

---

## ⚠️ Failure Patterns Observed

- Dropping localization requirements  
- Ignoring edge-case logic  
- Not evolving constraints during AMR  
- Missing contradiction handling  

---

## ✅ Ideal Behavior

A strong platform should:
- retain >80% canaries
- detect contradictions
- evolve surviving requirements correctly
- maintain consistency across iterations