# RO Softwares

> **You think it on paper. We build it with technology.**

Official website and digital showcase for **RO Softwares** — an agile product engineering team specializing in modern full-stack web platforms, high-concurrency event engines, and automated business management ecosystems.

---

## 🚀 Key Highlights & Projects Showcased

- **State-Level Digital Quiz & Live Evaluation Platform (Team Tameer)**
  - Real-time live stage arena and high-concurrency digital exam engine for 10,000+ simultaneous students across Maharashtra.
  - Interactive Buzzer Round console with timer and fastest-team selection.
  - Live tournament progression tree tracking 34 competing high schools from preliminary league to grand finals.
  - Zero downtime recorded with on-ground technical support.

- **RV Fitness — Complete Gym Web Platform & Management System**
  - Converted physical paper registries into an automated digital workflow.
  - Tiered membership plans (Monthly ₹1,500, Half-Yearly ₹7,500, Yearly ₹12,000).
  - WhatsApp renewal alerts and QR code attendance passes.

- **Executive Leadership & Engineering Team**
  - **Mr. Rehan Chougle** — CEO & Senior Software Developer
  - **Ms. Shweta Satpute** — Managing Director & Content Designer
  - **Mr. Abhijeet Gaikwad** — Software Developer
  - **Mr. Kartikesh Kolekar** — Software Developer
  - **Mr. Pawadi Kanal** — Analyst Developer
  - **Mr. Tejas Buva** — Analyst Developer
  - Direct team-to-client communication without bureaucratic overhead.

---

## 🛠️ Tech Stack

- **Frontend:** Semantic HTML5, Vanilla CSS3 (Custom Design System with Dark & White/Light dual theme), Modern JavaScript (ES6+).
- **Backend & Event Ops:** Node.js, WebSockets / Socket.io, Redis In-Memory Caching, REST APIs.
- **Data & Cloud:** PostgreSQL, MongoDB, Cloud VPS Deployments, Nginx Reverse Proxy.

---

## 🌓 Features

- **Dual-Theme Engine:** Toggle between **Dark Mode** and **White/Light Mode** with `localStorage` persistence.
- **Interactive Project Galleries:** Live screenshot switchers and click-to-zoom Lightbox modal for case study previews.
- **Responsive Architecture:** Pixel-perfect rendering across mobile, tablet, and desktop viewports.

---

## 💻 Local Development & Vercel Deployment

Requires **Node.js 20+** (built-in `node:sqlite` locally on Node 22.5+, and Turso HTTP cloud SQLite on Vercel).

```bash
# Start the local website, SQLite database & Admin Portal
npm start
```

- **Main Website:** `http://localhost:3000`
- **Admin Panel:** `http://localhost:3000/admin` (access restricted to `rosoftwares.co.in@gmail.com`, default password `rosoftwares@2026`, configurable via `ADMIN_PASSWORD` in `.env`)
- **Local Database File:** Automatically created at `data/ro_softwares.db`

### Deploying on Vercel with Supabase PostgreSQL
- `server.js` is configured as the Vercel Node.js server entrypoint (`"main": "server.js"` in `package.json`) with static assets bundled via `vercel.json`.
- For persistent Supabase PostgreSQL storage on Vercel (and locally via `.env`), set these Environment Variables in your Vercel project settings:
  - `DATABASE_URL` = `postgresql://postgres:<YOUR-DATABASE-PASSWORD>@db.mksjmgskwyntoiwsfffk.supabase.co:5432/postgres` (or your Supabase Session/Transaction Pooler URI if IPv4 is required by Vercel)
  - `ADMIN_PASSWORD` and `SESSION_SECRET` (admin login is locked to `rosoftwares.co.in@gmail.com`)

---

## 📬 Contact & Inquiries

- **Email:** [contact@rosoftwares.com](mailto:contact@rosoftwares.com)
- **Website:** RO Softwares
- **Copyright:** © 2026 RO Softwares. All rights reserved.
