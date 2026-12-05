# Kaveri Snacks ERP -- Order-to-Audit Management System

> **Internship task:** Order-to-Audit System for a Small Food
> Manufacturer\
> **Organization referenced in the problem statement:** Centre for
> Digital Infrastructure, NIT Tiruchirappalli

## 1. Project Overview

Kaveri Snacks ERP is a prototype ERP application for a small South Indian
packaged-snacks manufacturer. It is intended to connect sales orders,
order verification, GST billing, dispatch, production, inventory,
costing, payments and audit reports in one workflow.

The central design principle is **enter each transaction once at its
source and record its downstream effects through traceable stock
movements**.

## 2. Problem Being Addressed

The problem statement describes disconnected processes for sales orders,
invoicing, stock tracking, production and month-end accounting. This can
cause re-entry errors, stock mismatches, unnoticed production wastage
and time-consuming audit preparation.

Kaveri Snacks ERP aims to connect two workflows:

-   **Sales:** order → verification → invoice → dispatch →
    finished-goods reduction → receivable/payment.
-   **Production:** purchase → raw-material receipt → issue against BOM
    → production run → finished-goods increase → variance and costing.

## 3. Technology Stack

> **Update this section to match the tools and services actually used in
> your generated application. Do not claim a technology that is not
> present in the code.**

-   Frontend: \[Enter actual frontend framework\]
-   Backend/API: \[Enter actual backend or state "Not separately
    implemented"\]
-   Database: \[Enter actual database\]
-   Invoice/PDF generation: \[Enter actual library or implementation\]
-   Charts/reporting: \[Enter actual library or implementation\]
-   Hosting: \[Enter deployment provider, or "Runs locally"\]

### Why this stack?

The selected stack should support a responsive interface for sales and
factory users, persistent records for business transactions, and
maintainable calculations for stock, GST and production. The final
choice should be documented according to the implementation that is
actually submitted.

## 4. Modules

Mark a feature as complete only after testing it in the application.

  -----------------------------------------------------------------------
  Module                  Intended functionality  Status
  ----------------------- ----------------------- -----------------------
  Dashboard               Orders, stock, variance \[Complete / Partial /
                          alerts and receivables  Not implemented\]
                          summary                 

  Master data             Products, customers,    \[Status\]
                          raw materials and BOM   

  Sales                   Create and view         \[Status\]
                          customer orders         

  Admin                   Verify orders and       \[Status\]
                          approve/reject them     

  Billing                 GST invoice and invoice \[Status\]
                          PDF                     

  Production              BOM-based material      \[Status\]
                          issue, output and       
                          wastage                 

  Inventory               Raw, packaging and      \[Status\]
                          finished-goods balances 
                          and ledger              

  Payments                Record collections and  \[Status\]
                          calculate outstanding   

  Reports                 Sales, stock,           \[Status\]
                          production, GST and     
                          receivables exports     

  Roles                   Salesman, admin and     \[Status\]
                          production access       
  -----------------------------------------------------------------------

## 5. Benchmark Scenario and Expected Results

The following figures use the exact benchmark data supplied in the
internship problem statement.

### Opening stock

  Item                   Opening quantity
  -------------------- ------------------
  Flour                            100 kg
  Cooking oil                        30 L
  Salt and spice mix                 5 kg
  200 g pouches                500 pieces
  Cartons                       30 pieces
  Murukku 200 g                50 packets

### Purchase and production

-   Purchase 60 kg of flour at ₹45/kg.
-   One Murukku 200 g batch has an expected yield of 200 packets.
-   Standard BOM: 40 kg flour, 10 L oil, 1.2 kg spice mix, 200 pouches
    and 10 cartons.
-   Actual issue/output: 40 kg flour, 10.5 L oil, 1.2 kg spice mix, 188
    good packets, 6 damaged pouches and 9 cartons used.

### Expected stock and variance results

  Check                                      Calculation                 Expected result
  ------------------------------------------ ------------------------- -----------------
  Flour closing                              100 + 60 − 40                        120 kg
  Oil closing                                30 − 10.5                            19.5 L
  Spice mix closing                          5 − 1.2                              3.8 kg
  Pouches closing                            500 − 188 − 6                    306 pieces
  Cartons closing                            30 − 9                            21 pieces
  Finished goods after production            50 + 188                        238 packets
  Finished goods after Retailer A dispatch   238 − 150                        88 packets
  Yield variance                             (188 − 200) / 200 × 100                 −6%
  Oil consumption variance                   (10.5 − 10) / 10 × 100                  +5%

### Sales, GST and collection

Retailer A is in Tamil Nadu and orders 150 packets at ₹50 each, before
tax.

  Description             Amount
  ------------------ -----------
  Taxable value        ₹7,500.00
  CGST at 2.5%           ₹187.50
  SGST at 2.5%           ₹187.50
  Invoice total        ₹7,875.00
  Payment received     ₹4,000.00
  Outstanding          ₹3,875.00

Distributor B is in Karnataka and orders 120 packets after Retailer A's
dispatch. Only 88 packets remain, so the application should flag a
shortage of 32 packets and prevent dispatch beyond available stock. If
an interstate invoice is raised, the exercise specifies IGST.

## 6. Costing Assumptions

For the benchmark calculation in the accompanying design note, flour is
valued using weighted-average cost after the purchase. Other material
rates are taken from the benchmark master data. Labour and gas/power are
allocated to this production run.

The resulting illustrative cost is approximately **₹31.14 per good
packet**, based on the stated assumptions. This is an example
calculation, not a claim about the application's actual output until
verified against the implementation.

## 7. Setup and Run Instructions

> Replace this section with the exact commands and environment variables
> generated by your platform. Never commit secret keys, passwords or
> private service credentials.

1.  Install the required runtime and dependencies listed by the project.
2.  Configure the database and required environment variables.
3.  Load the benchmark seed data.
4.  Start the application using the actual development command.
5.  Open the local or hosted URL in a browser.

**Hosted application:** [Kaveri Snacks ERP – Google AI Studio](https://aistudio.google.com/apps/64940d8d-6457-4dbd-8766-06651b0ad7ca?showAssistant=true&showPreview=true&fullscreenApplet=true)\
**Local run instructions:** The application is currently shared through the hosted Google AI Studio app link. Add local setup commands only if a runnable source-code repository is also provided.

## 8. Test Accounts

Create demo accounts for each implemented role. Use non-sensitive demo
credentials and change these values to match the actual application.

  -----------------------------------------------------------------------
  Role                    Demo username/email     Demo password
  ----------------------- ----------------------- -----------------------
  Salesman                \[Add test login\]      \[Add demo password\]

  Admin                   \[Add test login\]      \[Add demo password\]

  Production supervisor   \[Add test login\]      \[Add demo password\]

  Accountant/auditor (if  \[Add test login\]      \[Add demo password\]
  implemented)                                    
  -----------------------------------------------------------------------

## 9. Known Gaps and Assumptions

Document the actual gaps after testing. Potential items to check
include:

-   Offline order capture and later synchronization.
-   Partial dispatch, sales returns and credit notes.
-   Batch and expiry tracking.
-   Full statutory GST compliance and government portal integration.
-   Audit logs for edits to posted transactions.
-   Export compatibility with accounting software.
-   Role-based access enforcement on the backend, not only hiding
    frontend screens.

This prototype must not be represented as production-ready accounting or
statutory GST software unless those requirements have been independently
implemented and validated.

## 10. Demo Video

**Demo video:** [Watch the Kaveri Snacks ERP demonstration](https://youtu.be/Ci99yjBN2Eo)

The video should be no longer than 8 minutes and demonstrate the
benchmark scenario in order, including the salesman order-entry view and
admin view.

## 11. Repository and Submission

-   Public repository: **Add your GitHub/GitLab repository URL here**
-   Live application: [Kaveri Snacks ERP – Google AI Studio](https://aistudio.google.com/apps/64940d8d-6457-4dbd-8766-06651b0ad7ca?showAssistant=true&showPreview=true&fullscreenApplet=true)
-   Demo video: [YouTube demonstration](https://youtu.be/Ci99yjBN2Eo)
-   Design note: `DESIGN-NOTE.md`

Before submission, verify that the repository is public, setup
instructions work on a clean environment, test logins work, and the
benchmark scenario can be repeated.
