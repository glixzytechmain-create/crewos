# CrewOS — Dedicated Auth, 8-Digit Workspace IDs, Delegated Perks & Play-the-Role Plan

> **Summary:** Redesign CrewOS authentication and access governance into two dedicated entry portals (**Admin Portal** for organization sign-up/login and **Workspace Login** for strictly provisioned employees and department managers using an auto-generated **8-digit Workspace ID** + Email + Password), eliminate the top-bar role switcher, add **Admin-controlled employee creation with one-tap WhatsApp credential sharing**, **fully dynamic departments**, a **zero-default-power transferable perks system with immutable Admin Immunity**, and an Admin **"Play the Role"** studio operating across single or multiple workspaces.

---

## User Review & Critical Decisions

All three architectural choices from our Q&A are locked into this plan:

1. **Zero Self-Signup & No Google Login for Employees:** Employees and managers cannot register themselves and have no Google sign-up button. They authenticate strictly through **Workspace Login** using an **8-Digit Workspace ID + Email + Password** created by an Admin (or a delegated manager with the enrollment perk), with a **Share via WhatsApp** button wired to the phone number entered during account creation.
2. **Fully Dynamic Departments:** Zero preset or fixed departments. Admins (or delegated managers with the department perk) can create, rename, edit, and remove departments directly inside the same People & Accounts studio where employee accounts are provisioned and managed. Managers perform department-scoped logins bound to their assigned department(s).
3. **Zero-Default-Power Transferable Perks with Admin Immunity:** No separate signup exists for managers or special roles. Every non-admin account starts with strictly employee-level self-service access and **zero multi-user powers** until explicitly granted by an Admin. Admins can delegate literally any operational or administrative power to any employee **except authority over any Admin/Owner**.

> [!IMPORTANT]
> **One-Time Firebase Console Toggle Required for Email/Password Login:**
> Firebase provisioning enables Google Sign-In by default. Because employees (and optionally Admins) will authenticate with **Email + Password**, you will need to enable the **Email/Password** sign-in provider once inside your Firebase Console (`gen-lang-client-0110886228` -> **Authentication** -> **Sign-in method** -> **Email/Password** -> **Enable**). CrewOS will also detect `auth/operation-not-allowed` automatically and display an inline one-click link to that exact Firebase Console screen if it hasn't been enabled yet.

---

## 1. Overview & Core Concept

CrewOS shifts from a shared login + top-bar role switcher to a **strictly governed, production multi-tenant access model**:

- **Two Dedicated Authentication Doors:**
  - **Admin Portal (`/admin-auth` view):** Dedicated **Admin Sign Up** (creates a new organization + first workspace with an auto-generated 8-digit Workspace ID) and **Admin Sign In** (supports Email/Password and Google Sign-In for Admins who manage one or multiple workspaces).
  - **Workspace Login (`/workspace-auth` view):** Dedicated **Login-Only** portal for all non-admin personnel. No "Sign Up" tab, no Google button. Requires **8-Digit Workspace ID + Email + Password**. If the authenticated member is assigned department-scoped management powers across one or more dynamic departments, they explicitly select and enter their **Department Session** right at login (and can switch departments only via a dedicated department re-entry flow).
- **Auto-Generated 8-Digit Workspace ID:**
  - Every time an Admin creates a physical or virtual workspace, CrewOS generates a unique cryptographically random **8-digit numeric code** (e.g., `48291037`), displayed with a one-click copy badge on every workspace card and inside the credential share drawer.
- **Admin-Provisioned Employee Accounts & WhatsApp Handoff:**
  - Inside the unified **People, Departments & Perks Studio**, Admins (or delegated users with the `enroll_employees` perk) create employee accounts directly by entering: Full Name, Login Email, Initial Password (manual or one-click strong generator), WhatsApp Phone Number (with country code), Assigned Workspace(s), Assigned Dynamic Department(s), and any optional Perks.
  - Creating an account never logs out the Admin. Immediately upon creation, a **Credentials Ready — Share on WhatsApp** modal appears with a pre-formatted **Send via WhatsApp** button targeting the employee's entered phone number with their 8-digit Workspace ID, email, initial password, and department info.
- **Dynamic Departments & Department-Scoped Manager Sessions:**
  - Inside the exact same **People & Departments Studio**, Admins (or managers granted `manage_departments`) add, edit, color-tag, assign leads to, and delete departments dynamically.
  - Managers do not span multiple workspaces like Admins; they log into their specific 8-digit Workspace ID and bind into their assigned department session to operate strictly within their granted perks and department scope.
- **Zero-Default-Power Transferable Perks + Immutable Admin Immunity:**
  - Every newly created non-admin user starts with an empty permissions array (`[]`) — strictly able to manage only their own check-ins, own leave requests, own shifts/tasks, allowed chat channels, and visible hub docs.
  - Admins can toggle **any combination of granular perks** on any employee (creating custom roles/managers dynamically without rigid role silos):
    - *People & Governance:* `enroll_employees`, `remove_employees`, `manage_departments`, `manage_roles_and_perks`
    - *Operations & Approvals:* `issue_managerkey_pins`, `approve_leave`, `manage_shifts`, `manage_tasks`, `manage_geofences`
    - *Collaboration & Intelligence:* `manage_channels`, `manage_hub`, `view_analytics_audit`, `use_copilot`
  - **Admin Immunity (Hard Law):** Even if an Admin delegates `manage_roles_and_perks` and `remove_employees` to a senior manager, that manager can **never** edit, demote, strip perks from, or remove an Owner/Admin, nor elevate anyone (including themselves) to Owner/Admin. This is enforced both in the UI and inside Firestore security rules.
- **Admin "Play the Role" Studio:**
  - The old top-bar `Admin | Manager | Employee` switcher is **completely removed**.
  - Inside the **Admin Control Center**, a dedicated **"Play the Role"** workspace section lets the Admin step directly into every Manager and special-role tool—**ManagerKey PIN Desk, Leave Approvals, Shifts & Tasks, Attendance Check-In, Crew Chat, Workstation Hub, and Crew Copilot**—with an explicit scope toggle between a **Specific Workspace** (by 8-digit ID) or **All Workspaces (Multi-Workspace Command)**.

---

## 2. User Experience & Visual Design

### Visual System
- **Theme:** Obsidian-Dark maximalist command surface (`#07090F` deep charcoal canvas, `#0E131F` elevated glass panels, `#10B981` emerald pulse accents, `#F59E0B` amber approvals, `#38BDF8` sky telemetry) with full light-mode toggle support.
- **Typography:** `Bricolage Grotesque` for crisp geometric headers, `DM Sans` for body & controls, `JetBrains Mono` with `tabular-nums` for 8-digit Workspace IDs, ManagerKey PINs, timestamps, and live metrics.
- **Motion & Tactility:** Spring-physics transitions via `motion/react`, interactive Recharts workforce & department analytics, `cmdk` global command palette (`⌘K`) filtered strictly to the active user's granted perks, and `canvas-confetti` feedback on milestone workspace/account creation.
- **UI Cleanliness:** Zero decorative pulsing dots, zero static metadata pill clutter, zero `border-l-4` callout strips, generous `>=44px` touch targets for mobile employees, and `<=15%` sticky header/footer height on mobile screens.

### Dedicated Surfaces & User Flows

1. **Dedicated Entry Gateway (Pre-Auth):**
   - Full-bleed Obsidian-Dark split-panel auth screen with a crisp two-door mode switch:
     - **Workspace Login (Default Door for Staff):** 8-Digit Workspace ID input (monospace segmented/formatted 8-digit entry), Email, Password, and **Sign In to Workspace** CTA. Zero sign-up link, zero Google button. If the authenticated user holds management perks across assigned dynamic departments, a clean Step-2 **Select Assigned Department Session** card slides in immediately before entering the app.
     - **Admin Portal Door:** Dedicated tabs for **Admin Sign In** and **Create Admin Account** (Email/Password + Google Sign-In option). Creating a new Admin account immediately launches the Production Day-1 Organization & First Workspace setup, auto-generating the first 8-digit Workspace ID.

2. **Admin Control Center (Multi-Workspace Governance + Play the Role):**
   - **No role switcher in the top bar.** Clean top bar showing Organization name, active Workspace scope selector (or "All Workspaces"), `⌘K` search, theme toggle, and profile/sign-out.
   - **Workspaces & 8-Digit IDs:** Each workspace card prominently displays its unique `8-digit Workspace ID` with copy action, geofence radius & live map editor, and assigned headcount.
   - **Unified People, Dynamic Departments & Perks Studio:**
     - **Dynamic Departments Ribbon / Manager:** Create, edit, and delete custom departments right above/beside the staff directory (no fixed list).
     - **Provision Employee Drawer:** Name, Email, Password (with generator & visibility toggle), WhatsApp Number, Workspace assignment(s), Department assignment(s), and Perks Matrix checklist.
     - **One-Tap WhatsApp Handoff Modal:** Opens immediately after account creation showing the employee's 8-digit Workspace ID, Email, Initial Password, and a primary **Share on WhatsApp** button (`https://wa.me/<sanitizedPhone>?text=...`) plus a Copy Credentials button.
     - **Perks & Access Drawer per Employee:** Toggle any individual perk on/off, reassign dynamic departments/workspaces, or remove the employee. Admin/Owner rows display an immutable **Protected Admin** lock badge.
   - **Play the Role Section:** Dedicated navigation tab inside the Admin Control Center where the Admin picks **All Workspaces** or any **Specific Workspace** and operates every Manager & operational tool directly in one cohesive command view.

3. **Department Manager Workspace (Dynamically Unlocked by Perks):**
   - Rendered automatically when a non-admin signs in through **Workspace Login** with one or more management perks granted by the Admin and binds into their assigned department.
   - Only surfaces tabs matching their exact granted perks (e.g., if granted `enroll_employees` + `manage_departments`, they see the People & Departments Studio for their workspace with the WhatsApp share button, while Admin rows remain strictly read-only/immutable; if granted `issue_managerkey_pins` + `approve_leave`, they see the ManagerKey PIN Desk and Leave Queue for their department).
   - Includes a clean **Switch Department / Lock Session** control if assigned to multiple departments.

4. **Mobile-First Employee Surface (Zero-Power Default):**
   - Rendered automatically for regular employees with zero delegated perks (`permissions: []`).
   - Focused, thumb-friendly bottom navigation (`Check-In`, `My Shifts & Tasks`, `Leave`, `Crew Chat`, `Hub`) with zero management controls, zero role switchers, and zero access to other employees' private records. If an Admin grants a single perk (e.g., `manage_tasks`), only that exact capability unlocks dynamically in real time via Firestore listeners.

---

## 3. Key Product Decisions & Trade-Offs

| Decision | Chosen Strategy | Rationale & Trade-Off |
|---|---|---|
| **Creating Employee Email/Password Accounts Without Logging Out Admin** | Initialize a **secondary named Firebase App instance** (`crewos-provisioner`) solely to call `createUserWithEmailAndPassword`, capture the real Firebase `uid`, and immediately `signOut` the secondary app. | Keeps the Admin's primary Firebase session completely intact without requiring privileged server IAM credentials that are restricted on Starter-tier projects. Trade-off: requires Email/Password sign-in enabled in Firebase Console (clearly guided in UI). |
| **8-Digit Workspace ID Lookup Without Workspace Enumeration** | Maintain a lightweight `/workspaceCodes/{code8}` index collection allowing `get` only for exact 8-digit IDs (`allow list: if false`). | Lets employees authenticate cleanly with an 8-digit ID in O(1) while preventing anyone from scraping or listing other companies' workspaces. |
| **Database-Enforced Delegated Perks + Admin Immunity** | Mirror each member's `permissions` array and `departmentIds` onto `/orgs/{orgId}/userLinks/{uid}` alongside `role` and `status`. | Allows `firestore.rules` to verify granular delegated perks (e.g., `hasPerk(orgId, 'approve_leave')`) in a single O(1) lookup, and cryptographically enforce **Admin Immunity** so no delegated manager can ever alter an Admin/Owner document or escalate privileges. |
| **WhatsApp Credential Sharing Security** | Hold the initial password **strictly in ephemeral in-memory React state** inside the post-creation modal; build a sanitized `https://wa.me/<digits>?text=...` link and wipe it on close. | Zero plaintext passwords are ever written to Firestore, `localStorage`, or audit logs. Employees can change their password anytime via Firebase password reset/update once signed in. |

---

## 4. Technical Architecture & Data Strategy

### High-Level System Architecture

```
┌────────────────────────────────────────────────────────────────────────────┐
│                         CREWOS CLIENT APPLICATION                          │
│                                                                            │
│  ┌────────────────────────────────────┐  ┌──────────────────────────────┐  │
│  │        ADMIN PORTAL AUTH           │  │     WORKSPACE LOGIN AUTH     │  │
│  │  • Admin Sign Up & Admin Sign In   │  │  • 8-Digit Workspace ID      │  │
│  │  • Email/Password or Google        │  │  • Email + Password ONLY     │  │
│  │  • Multi-Workspace Creation        │  │  • Zero Self-Signup / Google │  │
│  └─────────────────┬──────────────────┘  │  • Dept Session Selector     │  │
│                    │                     └──────────────┬───────────────┘  │
│                    ▼                                    ▼                  │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │              SESSION & PERMISSION RESOLVER (CONTEXT)                 │  │
│  │  • Primary Firebase Auth (Active User Session)                       │  │
│  │  • Secondary Firebase Auth ("crewos-provisioner" — Employee Creation)│  │
│  │  • Live Firestore Listeners scoped by Org + Workspace + Perks        │  │
│  └──────┬───────────────────────────────┬──────────────────────┬────────┘  │
│         ▼                               ▼                      ▼           │
│  ┌─────────────────┐          ┌───────────────────┐  ┌──────────────────┐  │
│  │  ADMIN CONTROL  │          │  DELEGATED PERK / │  │  EMPLOYEE MOBILE │  │
│  │  • Multi-WS Ops │          │  DEPT MANAGER UI  │  │  • Zero Default  │  │
│  │  • 8-Digit IDs  │          │  • Locked to WS & │  │    Admin Powers  │  │
│  │  • People+Depts │          │    Assigned Dept  │  │  • Own Check-In, │  │
│  │  • Perks Matrix │          │  • Only Granted   │  │    Leave, Tasks, │  │
│  │  • WhatsApp CTA │          │    Perks Unlocked │  │    Chat & Hub    │  │
│  │  • Play the Role│          └───────────────────┘  └──────────────────┘  │
│  └────────┬────────┘                                                       │
└───────────┼────────────────────────────────────────────────────────────────┘
            │
            ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                   FIREBASE + TRUSTED EXPRESS BACKEND                       │
│                                                                            │
│  ┌───────────────────────────────┐    ┌─────────────────────────────────┐  │
│  │       CLOUD FIRESTORE         │    │     TRUSTED EXPRESS SERVER      │  │
│  │  • /workspaceCodes/{code8}    │    │  • Firebase ID Token Auth Gate  │  │
│  │  • /orgs/{orgId}/userLinks    │    │  • ManagerKey PIN Vault (TTL)   │  │
│  │  • /orgs/{orgId}/workspaces   │    │  • Crew Copilot (Gemini API)    │  │
│  │  • /orgs/{orgId}/departments  │    │  • Geofence & Role Verification │  │
│  │  • /orgs/{orgId}/members      │    └─────────────────────────────────┘  │
│  │  • Strict Admin Immunity Rules│                                         │
│  └───────────────────────────────┘                                         │
└────────────────────────────────────────────────────────────────────────────┘
```

### Core Data Entities (Firestore Collections)
- **Workspace Code Index (`/workspaceCodes/{code8}`):** Maps an auto-generated 8-digit numeric code (`"48291037"`) to `{ orgId, workspaceId, workspaceName, status }`. Supports exact `get` lookups only (`list` denied).
- **Organization (`/orgs/{orgId}`):** Root tenant record containing `name`, `slug`, `ownerUid`, `defaultTimezone`, and `createdAt`.
- **Workspace (`/orgs/{orgId}/workspaces/{workspaceId}`):** Physical or operational workspace containing `name`, `workspaceCode8` (unique 8-digit ID), `address`, `lat`, `lng`, `geofenceRadiusMeters`, and `status`.
- **Dynamic Department (`/orgs/{orgId}/departments/{departmentId}`):** Admin- or delegated-manager-defined department containing `workspaceId`, `name`, `description`, `accentColor`, `leadMemberId`, `createdBy`, and `updatedAt`.
- **Org User Link (`/orgs/{orgId}/userLinks/{uid}`):** O(1) authorization gate holding `uid`, `email`, `memberId`, `role` (`owner` | `admin` | `member`), `status` (`active` | `suspended`), `workspaceIds`, `departmentIds`, and `permissions` (array of granted perk keys).
- **Org Member (`/orgs/{orgId}/members/{memberId}`):** Full staff profile with `uid`, `fullName`, `email`, `whatsappPhone`, `role`, `title`, `workspaceIds`, `departmentIds`, `permissions`, `status`, and `createdBy`.
- **Operational Subcollections (`/orgs/{orgId}/...`):** Attendance events, ManagerKey requests, leave requests, shifts, tasks, channels/messages, workstation hub resources, and immutable audit logs — all scoped by `orgId`, `workspaceId`, and optional `departmentId`.

### Key Interactive Actions & Real-Time Flows
- **Admin Registration & Multi-Workspace Creation:** Generates a collision-checked 8-digit `workspaceCode8`, writes the workspace + `/workspaceCodes/{code8}` atomically in a Firestore batch, and logs an audit entry.
- **Workspace Login Verification Flow:** Authenticates via `signInWithEmailAndPassword` -> resolves `/workspaceCodes/{code8}` -> validates active `userLinks/{uid}` AND `workspaceId in workspaceIds`. If the account is inactive or does not belong to that 8-digit workspace, signs out immediately and returns an access-denied message. If the member has management perks and assigned departments, prompts them to pick their active department session.
- **Provision Employee + WhatsApp Handoff:** Validates inputs -> creates Firebase Auth user on the secondary provisioner app -> writes `members/{uid}`, `userLinks/{uid}`, and `auditLogs` atomically -> immediately opens the WhatsApp Share modal with a sanitized `https://wa.me/<digits>?text=...` deep link containing Workspace Name, 8-Digit Workspace ID, Email, and ephemeral Initial Password.
- **Dynamic Department & Perks Updates:** Atomically syncs any perk or department change to both `members/{uid}` and `userLinks/{uid}` so Firestore rules and the employee's live UI reflect newly granted or revoked powers within milliseconds.

### Security & Privacy Safeguards
- **Immutable Admin Immunity in Firestore Rules:** Every write rule on `members` and `userLinks` explicitly blocks any non-Owner/non-Admin from modifying or deleting a record where `resource.data.role in ['owner', 'admin']` or writing `request.resource.data.role in ['owner', 'admin']`.
- **Zero Plaintext Password Persistence & Safe Deep-Linking:** Initial employee passwords exist strictly in transient browser memory during the post-creation handoff and are never saved to Firestore; WhatsApp phone numbers are stripped to digits only and encoded safely into `https://wa.me/` URLs.
- **Strict Tenant & Perk Isolation:** Every Firestore collection and Express backend endpoint verifies the caller's Firebase ID token, active organization membership, workspace assignment, and exact required perk before reading or mutating any record.
