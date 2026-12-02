# GotoCodes — Heaven for Devs 🚀

A modern fullstack web platform for **GotoCodes**: interactive learning modules, multi-category resources, Instagram short videos, gamified student learning, and an instant Admin Quick Studio — built for developers, by developers.

---

## 🎨 Latest Design & Architecture Updates

- **Minimalist Monochrome Dark Aesthetic**: Sleek Obsidian-black (`#050505`), pure crisp whites (`#FFFFFF`), and refined grayscale tones with glowing borders.
- **Solid Clean Button System**: Tactile flat and ghost aesthetic buttons that cleanly invert to solid white on hover with optimal contrast.
- **Headline Tech Logos**: Plain monochrome logos for **LeetCode**, **Python**, **JavaScript**, and **GitHub** directly framing the main headline (*"The Heaven for Developers."*).
- **Gamified Student Experience**:
  - Daily active streak counter (🔥)
  - XP progress bar with level progression (e.g., *Level 4: Syntax Sorcerer*)
  - Achievement badges earned (e.g., *Bug Hunter*, *DSA Pioneer*, *MERN Architect*)
  - Generous top spacing ensuring zero navbar overlap
- **Categorized Resource Library**: Filter by **PDF Documents**, **Ebooks & Guides**, **Handwritten Notes**, or **✨ All Resources**, with dynamic admin category creation and uniform card widths across all rows.
- **Bite-Sized Short Videos**: Compact vertical reel cards with direct Instagram links and upload placeholders.
- **Admin Quick Studio**: Floating bottom-right studio bar with instant item creation modals (`Add Module`, `Add Resource`, `Add Type`, `Short Video`) and a collapsible mini-pill toggle.
- **Experience & Community Stats**: Updated to **5+ Years of Experience** and **11K+ Active Devs / Students**.

---

## 📁 Project Structure

```
gotocodes/
└── nextjs-app/               # Unified Next.js Fullstack Application
    ├── src/
    │   ├── app/
    │   │   ├── page.tsx             # Main Landing Page (Hero, Modules, Resources, Videos, Pricing, About)
    │   │   ├── dashboard/page.tsx   # Gamified Student Dashboard
    │   │   ├── admin/page.tsx       # Comprehensive Admin Hub
    │   │   ├── login/page.tsx       # Auth Login
    │   │   ├── register/page.tsx    # Auth Registration
    │   │   ├── modules/[slug]/      # Interactive Module & Lesson Viewer
    │   │   ├── api/                 # Next.js API Routes (Auth, Modules, Resources, Videos, Settings)
    │   │   └── globals.css          # Cyber-Orange Design Tokens, 3D Buttons & Animations
    │   ├── components/
    │   │   ├── layout/              # Fixed SiteHeader, Navbar & Footer
    │   │   ├── sections/            # Hero, Modules, Resources, ShortVideos, Pricing, About
    │   │   ├── admin/               # AdminQuickBar, ModuleAddModal, ResourceAddModal, ShortVideoAddModal
    │   │   └── ui/                  # Button3D, GlowCard, Modal, ShootingStars
    │   ├── context/                 # AuthContext (JWT & Local State)
    │   ├── lib/                     # Axios Client & MongoDB Connection
    │   └── models/                  # Mongoose Schemas (User, Module, Resource, ResourceType, ShortVideo)
    └── public/
        └── icons/                   # LeetCode, JavaScript, Python, GitHub Tech Logos
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js**: v18 or newer (v20+ recommended)
- **MongoDB**: Local MongoDB instance (`mongodb://127.0.0.1:27017/gotocodes`) or MongoDB Atlas cloud URI

### 2. Installation
Open a terminal in the project directory:

```bash
cd nextjs-app
npm install
```

### 3. Environment Variables

**Backend (`backend/.env`):**
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/gotocodes
JWT_SECRET=your_super_secret_jwt_key_here
CLIENT_URL=http://localhost:3000
ADMIN_PASSWORD=your_strong_admin_password

# Payment Gateway (modular: razorpay)
PAYMENT_GATEWAY=razorpay

# Razorpay API Credentials (use rzp_test_... keys in Test Mode)
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=your_razorpay_webhook_secret
```

**Frontend (`nextjs-app/.env.local`):**
```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

### 4. Run Development Servers
```bash
# Terminal 1: Backend API
cd backend
npm install
npm run dev

# Terminal 2: Next.js Frontend
cd nextjs-app
npm install
npm run dev
```

The frontend runs at **http://localhost:3000** and the backend API at **http://localhost:5000**.

### 5. Production Build
```bash
cd nextjs-app
npm run build
npm start
```

---

## 💳 Razorpay Payment Integration Setup

GotoCodes uses **Razorpay Standard Checkout** via a modular payment gateway layer (`backend/services/payments/`):
- **Server-Side Order Creation** (`POST /api/payments/create-order`): Reads authoritative plan prices from MongoDB `SiteSettings` (never trusting frontend amounts).
- **Signature Verification** (`POST /api/payments/verify`): Verifies HMAC-SHA256 signatures using `RAZORPAY_KEY_SECRET` before unlocking `basic` or `premium` tiers.
- **Webhook Verification** (`POST /api/payments/webhook`): Independently verifies raw-body `x-razorpay-signature` headers using `RAZORPAY_WEBHOOK_SECRET` and handles `payment.captured`, `order.paid`, and `payment.failed` idempotently.
- **Admin Revenue & Pricing Control**: Monitor transactions, total revenue, and update `Basic` / `Premium` plan prices from **`/admin` → Payments & Revenue**.

### Webhook Configuration (Production & Local Testing)
1. In the **Razorpay Dashboard**, go to **Account & Settings → Webhooks → + Add New Webhook**.
2. Set **Webhook URL** to `https://<your-backend-domain>/api/payments/webhook`.
3. Set a strong **Secret** and copy it to `RAZORPAY_WEBHOOK_SECRET` in `backend/.env` (and your production host's environment variables).
4. Subscribe to events: `payment.captured`, `order.paid`, and `payment.failed`.

### Testing in Razorpay Test Mode
1. Toggle **Test Mode** ON in the Razorpay Dashboard and generate Test API Keys (`rzp_test_...`).
2. Add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` to `backend/.env` and restart the backend.
3. Log in as a student user, scroll to **Pricing**, click **Go Basic** or **Go Premium**, and complete checkout using Razorpay's test UPI (`success@razorpay`) or test card numbers.
4. Confirm the user's tier upgrades immediately and the transaction appears under **`/admin` → Payments & Revenue**.

---

## 🛡️ Admin Access & Controls
- Click the floating **Admin Studio** pill in the bottom-right corner to open quick-creation modals.
- Or navigate to **`/admin`** for the full management dashboard (content, tiers, pricing, transactions, revenue, and users).
