# Penetration Testing — Lab 05 Simulator
### Enumeration & Brute Force Authentication Mechanisms

An interactive, **fully browser-based** simulator for Lab #05 of **CYS480 Penetration Testing**
(Bachelor of Science in Cyber Security, 8th Semester — MUET Jamshoro, Dept. of Telecommunication Engineering).

It lets students work through the whole lab — enumeration, predictable reset tokens, HTTP Basic
Authentication cracking and OSINT — in a **safe, simulated environment**. There is **no backend and no
real target**: every "attack" runs against local mock data in the student's own browser. Students practise
*recognising and reasoning about* the tests that normally happen in a real security engagement, without
ever touching a live system.

---

## What's inside

| Task | Simulated exercise |
|------|--------------------|
| **1 — Setup** | A Linux terminal: start the lab machine, edit `/etc/hosts`, confirm `enum.thm` resolves with `curl`. |
| **2 — Concepts** | Spot-the-leak exercise comparing two login responses. |
| **3 — Verbose errors** | A mock login form (invalid-email vs invalid-password) + a simulated `script.py` enumeration run. |
| **4 — Reset tokens** | Request a reset, generate a `crunch` wordlist, run a Burp-Intruder-style attack, read the response-length anomaly, capture the flag. |
| **5 — Basic Auth** | Live Base64 decode, then an Intruder attack with `admin:` prefix + Base64 payload processing to find the HTTP 200. |
| **6 — OSINT** | A Google-Dork builder and a simulated Wayback/`waybackurls` lookup. |
| **7 — Conclusion** | Takeaways, a defensive cheat-sheet, and reflection questions. |

Every task includes the **lab-sheet questions** with answer boxes that **auto-save** in the browser,
an **auto-check** button, and a **model answer**. A progress bar and per-task ticks track completion.

---

## Running it

It's plain HTML/CSS/JavaScript — nothing to build or install.

**Option A — just open it.** Double-click `index.html`.

**Option B — GitHub Pages (recommended for students):**

1. Create a new GitHub repository and push these files to it:
   ```bash
   git init
   git add .
   git commit -m "Pentest Lab 05 simulator"
   git branch -M main
   git remote add origin https://github.com/<you>/<repo>.git
   git push -u origin main
   ```
2. In the repo: **Settings → Pages → Branch: `main` / root → Save**.
3. Your simulator will be live at `https://<you>.github.io/<repo>/` in a minute or two.

The included empty `.nojekyll` file tells GitHub Pages to serve the `assets/` folder as-is.

---

## Progress & privacy

Answers and completion are stored only in the student's browser (`localStorage`). Nothing is uploaded.
"Reset my progress" on the last task clears it. **Print / save as PDF** (also on the last task) produces
a submittable copy of the completed lab.

---

## A note on the flags & values

Because there is no real target, the flags and the "valid" credentials are fixed simulator values, chosen
to match the lab's teaching points. They are intentionally *not* the TryHackMe room's real answers — the
simulator teaches the technique and the reasoning, not a spoiler list.

---

## Ethics

Enumeration and brute-force testing are legal **only against systems you own or have explicit written
authorization to test** (e.g. under PECA 2016 in Pakistan and equivalent cybercrime law elsewhere). This
simulator exists so those skills can be learned without breaking that rule.

---

© 2026 CodePro / TechBridge Institute · built for MUET BSCYS teaching.
Credited: *Engr. Abrar Hussain*. Licensed under the MIT License (see `LICENSE`).
