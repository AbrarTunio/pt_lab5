/* =====================================================================
   Penetration Testing — Lab 05 Simulator  (Enumeration & Brute Force)
   MUET BSCYS / CYS480.  Fully client-side, simulated targets only.
   No real hosts are contacted; every "attack" runs against mock data.
   ===================================================================== */
(function () {
  "use strict";

  /* ----- Simulated truth for the fake target enum.thm --------------- */
  const SIM = {
    machineIp: "10.10.184.52",                 // handed out when "lab machine" starts
    hostsConfigured: false,
    validEmail: "j.smith@gmail.com",           // the one valid account in the wordlist
    resetToken: 147,                           // predictable numeric reset token (100–200)
    resetFlag: "THM{pr3dict4bl3_r3s3t_t0k3n}",
    basicUser: "admin",
    basicPass: "qwerty",                        // present in 500-worst-passwords
    basicFlag: "THM{b4s1c_4uth_i5_n0t_crypt0}",
  };

  /* ----- Progress store ---------------------------------------------- */
  const STORE_KEY = "ptlab05.progress.v1";
  const state = loadState();
  function loadState() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || { done: {}, answers: {} }; }
    catch (e) { return { done: {}, answers: {} }; }
  }
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {} }
  function markDone(id) { if (!state.done[id]) { state.done[id] = true; save(); renderNav(); updateProgress(); } }

  function toast(msg) {
    let t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(t._tm); t._tm = setTimeout(() => t.classList.remove("show"), 2200);
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ----- Question helper --------------------------------------------- */
  // check: either a list of keywords (any-of groups) or exact matcher.
  function questionBlock(qid, num, text, opts) {
    opts = opts || {};
    const saved = state.answers[qid] || "";
    const input = opts.short
      ? `<input class="ans" id="in-${qid}" value="${esc(saved)}" placeholder="${esc(opts.placeholder || "Your answer…")}">`
      : `<textarea id="in-${qid}" placeholder="${esc(opts.placeholder || "Type your answer in your own words…")}">${esc(saved)}</textarea>`;
    return `
      <div class="q" data-qid="${qid}">
        <div class="qh"><span class="qn">${num}</span><span class="qt">${text}</span></div>
        ${input}
        <div class="qactions">
          <button class="btn sm primary act-check">Check answer</button>
          <button class="btn sm act-model">Show model answer</button>
          <span class="verdict"></span>
        </div>
        ${opts.model ? `<div class="model"><b>Model answer.</b> ${opts.model}</div>` : ""}
      </div>`;
  }
  function wireQuestions(root, checks) {
    root.querySelectorAll(".q").forEach(q => {
      const qid = q.dataset.qid;
      const inp = q.querySelector("#in-" + qid);
      const verdict = q.querySelector(".verdict");
      const model = q.querySelector(".model");
      inp.addEventListener("input", () => { state.answers[qid] = inp.value; save(); });
      q.querySelector(".act-check").addEventListener("click", () => {
        const res = (checks[qid] || (() => ({ k: "near", m: "Saved — compare with the model answer." })))(inp.value.trim());
        verdict.className = "verdict " + res.k;
        verdict.innerHTML = (res.k === "ok" ? "✓ " : res.k === "near" ? "◐ " : "✕ ") + res.m;
        if (res.k === "ok") markDone("q:" + qid);
      });
      q.querySelector(".act-model").addEventListener("click", () => model && model.classList.toggle("show"));
    });
  }
  // keyword checker: groups = array of arrays; pass if every group has >=1 hit
  const kw = (groups, okMsg, nearMsg) => (v) => {
    const low = v.toLowerCase();
    if (v.length < 3) return { k: "no", m: "Write a little more." };
    const hits = groups.filter(g => g.some(w => low.includes(w))).length;
    if (hits >= groups.length) return { k: "ok", m: okMsg || "Correct — key points covered." };
    if (hits >= Math.ceil(groups.length / 2)) return { k: "near", m: nearMsg || "On the right track — check the model answer." };
    return { k: "no", m: "Not quite — see the model answer for the key idea." };
  };
  const exact = (accepted, okMsg) => (v) => {
    const norm = v.toLowerCase().replace(/\s+/g, "");
    return accepted.map(a => a.toLowerCase().replace(/\s+/g, "")).includes(norm)
      ? { k: "ok", m: okMsg || "Correct." }
      : { k: "no", m: "That isn't the value the simulator produced — retry the exercise above." };
  };

  /* ===================================================================
     TASK DEFINITIONS
     Each returns { title, short, render(el) }
     =================================================================== */
  const TASKS = [];

  /* ---- TASK 0 : Briefing -------------------------------------------- */
  TASKS.push({
    id: "intro", short: "Briefing",
    title: "Lab Briefing & Objectives",
    render(el) {
      el.innerHTML = `
        <div class="card">
          <span class="eyebrow">CYS480 · Penetration Testing · Lab 05</span>
          <h3>Enumeration & Brute Force Authentication</h3>
          <p class="lead">You are a junior penetration tester hired to assess <span class="kv">enum.thm</span>, a deliberately
          vulnerable web application. Your job is to find weaknesses in how it handles <b>who you are</b> (enumeration) and
          <b>proving who you are</b> (authentication), then write them up the way a real engagement report would.</p>
          <p>Everything in this simulator is <b>fake and local</b>. No real server is contacted. The point is to let you
          recognise these tests — the ones that "normally happen in cyber security" — and understand <i>why</i> each one works,
          so you can both perform and defend against them.</p>
          <div class="callout info"><b>How to use it.</b> Work top-to-bottom through the tasks on the left. Each task has a
          short concept, a hands-on exercise with a simulated tool, and the lab-sheet questions. Answer boxes auto-save in your
          browser, and a tick appears on each task as you complete its exercise.</div>
        </div>
        <div class="card">
          <h4>By the end of this lab you will be able to</h4>
          ${[
            "Identify valid usernames / emails from verbose error messages.",
            "Write and reason about a script that automates account enumeration.",
            "Brute-force a predictable password-reset token with an Intruder-style tool.",
            "Crack HTTP Basic Authentication by understanding Base64 encoding.",
            "Apply OSINT (Wayback Machine, Google Dorks) to a target.",
            "Explain the ethics and the defensive fixes for each weakness.",
          ].map((o, i) => `<div class="obj"><span class="n">${i + 1}</span><span>${o}</span></div>`).join("")}
        </div>
        <div class="card">
          <h4>Your toolkit in this room</h4>
          <ul class="clean">
            <li><b>Simulated terminal</b> — a Linux shell for setup and OSINT commands.</li>
            <li><b>Simulated browser</b> — renders the mock <span class="kv">enum.thm</span> pages.</li>
            <li><b>Intruder</b> — a Burp-Suite-style payload runner for the brute-force tasks.</li>
          </ul>
          <div class="callout danger"><b>Ethics & law.</b> Enumeration and brute-forcing real systems without
          <b>explicit written authorization</b> is a crime under laptop-misuse / cybercrime law (incl. Pakistan's PECA 2016).
          These techniques are practised here only against a consenting lab target.</div>
        </div>`;
    },
  });

  /* ---- TASK 1 : Environment setup ----------------------------------- */
  TASKS.push({
    id: "t1", short: "Task 1 · Setup",
    title: "Task 1 — Introduction & Environment Setup",
    render(el) {
      el.innerHTML = `
        <div class="card">
          <h3>Point your attack box at the target</h3>
          <p>The lab machine has no public DNS name. It is handed to you as a raw IP. To browse it by the friendly name
          <span class="kv">enum.thm</span>, you add a line to your local <span class="kv">/etc/hosts</span> file, which your
          machine checks <i>before</i> it ever asks a DNS server.</p>
          <ol class="steps-list">
            <li>Start the lab machine to get your <code>MACHINE_IP</code>.</li>
            <li>Map that IP to <code>enum.thm</code> in <code>/etc/hosts</code>.</li>
            <li>Confirm the site loads at <code>http://enum.thm</code>.</li>
          </ol>
          <div class="callout info">Try the commands below in the simulated shell. Useful ones:
          <code>startlab</code>, <code>cat /etc/hosts</code>,
          <code>echo "IP enum.thm" | sudo tee -a /etc/hosts</code>, <code>curl http://enum.thm</code>, <code>help</code>.</div>
        </div>
        <div class="terminal">
          <div class="bar"><span class="dot r"></span><span class="dot y"></span><span class="dot g"></span>
            <span class="title">root@attackbox: ~</span></div>
          <div class="screen" id="t1-screen"></div>
          <div class="term-input-row"><span class="ps">root@attackbox:~#</span>
            <input id="t1-input" autocomplete="off" spellcheck="false" placeholder="type a command, then Enter"></div>
        </div>
        <div class="card">
          <h4>Questions</h4>
          ${questionBlock("t1q1", "Q1", "What is the purpose of editing the /etc/hosts file before accessing enum.thm?", {
            model: "It creates a local hostname-to-IP mapping so your machine resolves <b>enum.thm</b> to the lab's "
              + "MACHINE_IP without any DNS server. The app only responds to the <b>enum.thm</b> host header, and the hosts "
              + "file is consulted before DNS, so it's how you reach a target that has no public DNS record.",
          })}
          ${questionBlock("t1q2", "Q2", "Why is it recommended to use the AttackBox for this room?", {
            model: "The AttackBox already sits inside the TryHackMe network with the VPN, Burp Suite, Hydra, Crunch and "
              + "the wordlists pre-installed, so it can reach the target directly with no local setup, VPN config or tool "
              + "installation on your own machine.",
          })}
        </div>`;

      const screen = el.querySelector("#t1-screen");
      const input = el.querySelector("#t1-input");
      const history = []; let hix = -1;
      let hostsLines = ["127.0.0.1\tlocalhost", "127.0.1.1\tattackbox"];
      let labStarted = false;

      const termEl = screen.closest(".terminal");
      const inputRow = termEl.querySelector(".term-input-row");
      function out(html) { screen.innerHTML += html + "\n"; screen.scrollTop = screen.scrollHeight; }
      function echoCmd(c) { out(`<span class="pr">root@attackbox</span>:<span class="pth">~</span># <span class="cmd">${esc(c)}</span>`); }
      out(`<span class="dim">Simulated AttackBox shell. Type <b>help</b> to begin. (Targets are fake / local.)</span>`);

      function applyHosts(text) {
        hostsLines = text.split("\n").map(s => s.replace(/\s+$/, "")).filter(s => s.trim().length);
        const row = hostsLines.find(l => /enum\.thm/.test(l));
        if (row) {
          const ip = (row.match(/([\d.]+)\s+enum\.thm/) || [])[1];
          SIM.hostsConfigured = (ip === SIM.machineIp);
          return { ip: ip, ok: SIM.hostsConfigured };
        }
        SIM.hostsConfigured = false; return null;
      }
      // simple working nano editor for /etc/hosts
      function openNano() {
        inputRow.style.display = "none";
        const ed = document.createElement("div");
        ed.style.cssText = "background:#0d1117;padding:10px 14px 14px;border-top:1px solid #222b36;";
        ed.innerHTML = `<div style="color:#8a9aab;font-family:var(--mono);font-size:11.5px;margin-bottom:6px;">`
          + `GNU nano — /etc/hosts &nbsp;·&nbsp; add a line like <b style="color:#d29922;">${SIM.machineIp} enum.thm</b></div>`;
        const ta = document.createElement("textarea");
        ta.value = hostsLines.join("\n"); ta.spellcheck = false;
        ta.style.cssText = "width:100%;height:94px;background:#0d1117;color:#fff;border:1px solid #30363d;border-radius:6px;"
          + "font-family:var(--mono);font-size:12.8px;padding:8px;resize:vertical;outline:none;box-sizing:border-box;";
        const btns = document.createElement("div"); btns.style.cssText = "margin-top:8px;display:flex;gap:8px;";
        btns.innerHTML = `<button class="btn sm primary" data-act="save">^O&nbsp; Save</button>`
          + `<button class="btn sm" data-act="exit">^X&nbsp; Exit</button>`;
        ed.appendChild(ta); ed.appendChild(btns); termEl.appendChild(ed); ta.focus();
        function close() { ed.remove(); inputRow.style.display = "flex"; input.focus(); }
        btns.querySelector('[data-act="save"]').addEventListener("click", () => {
          const res = applyHosts(ta.value);
          out(`<span class="dim">[ Wrote /etc/hosts ]</span>`);
          if (res && res.ok) out(`<span class="ok">[+]</span> enum.thm → ${res.ip}`);
          else if (res) out(`<span class="amber">[~]</span> enum.thm → ${res.ip} (not this session's MACHINE_IP ${SIM.machineIp})`);
          else out(`<span class="amber">[~]</span> No enum.thm entry found. Add: <b>${SIM.machineIp} enum.thm</b>`);
          close();
        });
        btns.querySelector('[data-act="exit"]').addEventListener("click", close);
      }

      function run(raw) {
        const c = raw.trim(); if (!c) return;
        echoCmd(c); history.unshift(c); hix = -1;
        const parts = c.split(/\s+/);
        const bare = c.replace(/^sudo\s+/, "");   // tolerate a leading sudo

        if (c === "help") {
          out(`Available: <span class="amber">startlab</span>, cat /etc/hosts, nano /etc/hosts, `
            + `echo "&lt;ip&gt; enum.thm" | sudo tee -a /etc/hosts, ping enum.thm, curl http://enum.thm, clear`); return;
        }
        if (bare === "clear") { screen.innerHTML = ""; return; }
        if (/^(startlab|start\s+lab(\s+machine)?)$/.test(bare)) {
          labStarted = true;
          out(`<span class="amber">[*]</span> Deploying target VM…`);
          out(`<span class="ok">[+]</span> Lab machine is up.  MACHINE_IP = <span class="amber">${SIM.machineIp}</span>`);
          out(`<span class="dim">Now add it to /etc/hosts and wait ~3 min before browsing.</span>`); return;
        }
        if (/^cat\s+\/etc\/hosts$/.test(bare)) { out(hostsLines.join("\n")); return; }

        // any editor on /etc/hosts opens the inline nano
        if (/^(nano|vi|vim|gedit|pico)\s+\/etc\/hosts$/.test(bare)) {
          if (!labStarted) out(`<span class="amber">[~]</span> tip: run <b>startlab</b> first to get your MACHINE_IP.`);
          openNano(); return;
        }

        // add a host entry — accept tee or >> redirection, with or without sudo
        if (/enum\.thm/.test(c) && /\/etc\/hosts/.test(c) && (/\btee\b/.test(c) || />>/.test(c))) {
          const mm = c.match(/([\d.]+|MACHINE_IP)\s+enum\.thm/i);
          if (!mm) { out(`<span class="red">[!]</span> Couldn't read the host entry. Use: echo "${SIM.machineIp} enum.thm" | sudo tee -a /etc/hosts`); return; }
          if (/machine_ip/i.test(mm[1])) { out(`<span class="amber">[~]</span> Replace <b>MACHINE_IP</b> with the real IP: <b>${SIM.machineIp}</b>`); return; }
          if (!labStarted) { out(`<span class="red">[!]</span> No MACHINE_IP yet. Run <b>startlab</b> first.`); return; }
          const ip = mm[1];
          hostsLines.push(`${ip}\tenum.thm`);
          SIM.hostsConfigured = (ip === SIM.machineIp);
          if (/\btee\b/.test(c)) out(`${ip} enum.thm`);   // tee echoes to stdout
          if (SIM.hostsConfigured) out(`<span class="ok">[+]</span> Entry added. enum.thm → ${ip}`);
          else out(`<span class="amber">[~]</span> Entry added, but ${ip} is not this session's MACHINE_IP (${SIM.machineIp}).`);
          return;
        }

        if (/^ping(\s|$)/.test(bare) && /enum\.thm/.test(c)) {
          if (SIM.hostsConfigured) out(`PING enum.thm (${SIM.machineIp}): 64 bytes, time=38.2 ms  <span class="ok">✓ resolves</span>`);
          else out(`<span class="red">ping: enum.thm: Name or service not known</span>  <span class="dim">(add it to /etc/hosts first)</span>`);
          return;
        }

        // curl enum.thm — tolerate missing scheme, trailing slash, https and flags
        if (/^curl(\s|$)/.test(bare) && /enum\.thm/.test(c)) {
          if (!SIM.hostsConfigured) {
            out(`<span class="red">curl: (6) Could not resolve host: enum.thm</span>`);
            out(`<span class="dim">Add the correct MACHINE_IP to /etc/hosts first.</span>`); return;
          }
          out(`&lt;!DOCTYPE html&gt;\n&lt;title&gt;ACME Portal&lt;/title&gt;\n&lt;h1&gt;Welcome to the ACME staff portal&lt;/h1&gt;`);
          out(`<span class="ok">[+]</span> Target reachable. Proceed to Task 2.`);
          markDone("t1"); return;
        }

        // known tools used in an unexpected form → a hint, not a scary "command not found"
        const known = ["echo", "curl", "ping", "cat", "nano", "vi", "vim", "sudo", "tee", "sh", "ls", "pwd", "clear", "gedit", "pico"];
        if (known.includes(parts[0])) {
          out(`<span class="amber">[~]</span> That tool exists, but not in this exact form here. Type <b>help</b> for the commands this lab uses.`); return;
        }
        out(`<span class="red">command not found:</span> ${esc(parts[0])}  <span class="dim">(type help)</span>`);
      }
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { run(input.value); input.value = ""; }
        else if (e.key === "ArrowUp") { if (hix < history.length - 1) input.value = history[++hix]; e.preventDefault(); }
        else if (e.key === "ArrowDown") { if (hix > 0) input.value = history[--hix]; else { hix = -1; input.value = ""; } }
      });

      wireQuestions(el, {
        t1q1: kw([["/etc/hosts", "hosts file", "local", "map", "resolve", "resolv"], ["dns", "ip", "hostname", "host header", "name"]]),
        t1q2: kw([["pre-install", "preinstall", "installed", "tools", "burp", "hydra", "vpn", "wordlist"], ["network", "vpn", "reach", "configured", "ready", "no setup"]]),
      });
    },
  });

  /* ---- TASK 2 : Authentication enumeration concepts ----------------- */
  TASKS.push({
    id: "t2", short: "Task 2 · Concepts",
    title: "Task 2 — Authentication Enumeration",
    render(el) {
      el.innerHTML = `
        <div class="card">
          <h3>Enumeration: making the app tell you who exists</h3>
          <p>Before guessing a password you need a valid <i>account</i> to guess against. Enumeration is the act of getting
          the application to confirm which usernames or emails are real — usually by watching how its responses differ.</p>
          <div class="concept">
            <div class="step"><div class="lbl">PROBLEM</div><p>An attacker has a huge list of emails but doesn't know which have accounts here.</p></div>
            <div class="step"><div class="lbl">PRINCIPLE</div><p>The app reacts <i>differently</i> to a real account vs a fake one — different text, status code, or timing.</p></div>
            <div class="step"><div class="lbl">RESULT</div><p>That difference is an oracle: the attacker filters the list down to confirmed targets.</p></div>
          </div>
          <h4>Where enumeration usually leaks</h4>
          <ul class="clean">
            <li><b>Login form</b> — "user not found" vs "wrong password".</li>
            <li><b>Registration</b> — "that email is already taken".</li>
            <li><b>Password reset</b> — "we sent a link" only when the account exists.</li>
            <li><b>Verbose errors & stack traces</b> — regex rules, field names, internal IDs.</li>
            <li><b>Breach data</b> — known emails tied to the organisation.</li>
          </ul>
        </div>
        <div class="card">
          <h4>Spot the leak</h4>
          <p>Two responses from the same login endpoint. Click the one that <b>confirms an account exists</b>.</p>
          <div id="t2-leak" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <button class="btn" data-leak="0" style="text-align:left;height:auto;padding:14px;flex-direction:column;align-items:flex-start;">
              <code>POST /login (bob@acme.com)</code>
              <span style="color:var(--bad);margin-top:6px;">HTTP 200 — "Email does not exist."</span></button>
            <button class="btn" data-leak="1" style="text-align:left;height:auto;padding:14px;flex-direction:column;align-items:flex-start;">
              <code>POST /login (jane@acme.com)</code>
              <span style="color:var(--warn);margin-top:6px;">HTTP 200 — "Invalid password."</span></button>
          </div>
          <div id="t2-leak-msg" class="resp-msg" style="margin-top:12px;"></div>
        </div>
        <div class="card">
          <h4>Questions</h4>
          ${questionBlock("t2q1", "Q1", "What type of error messages can unintentionally provide attackers with confirmation of valid usernames?", {
            model: "<b>Verbose / overly specific error messages</b> that distinguish cases — e.g. \"email does not exist\" "
              + "versus \"invalid password\". By telling the user exactly what was wrong, they confirm whether the account exists.",
          })}
          ${questionBlock("t2q2", "Q2", "Name two common web application features where username/email enumeration is likely to occur.", {
            model: "Any two of: <b>login form</b>, <b>registration / sign-up</b>, <b>password-reset (forgot password)</b>, "
              + "and verbose error pages. Registration and password reset are the classic pair.",
          })}
        </div>`;

      const msg = el.querySelector("#t2-leak-msg");
      el.querySelectorAll("#t2-leak [data-leak]").forEach(b => b.addEventListener("click", () => {
        if (b.dataset.leak === "1") {
          msg.className = "resp-msg show ok";
          msg.innerHTML = "✓ Correct. \"Invalid password\" admits the <b>email is valid</b> — only the password was wrong. "
            + "\"Email does not exist\" is a different message, so the two responses form an enumeration oracle.";
          markDone("t2");
        } else {
          msg.className = "resp-msg show err";
          msg.innerHTML = "✕ That response says the email <b>doesn't</b> exist. Look for the one that reveals the account "
            + "<i>is</i> real by complaining only about the password.";
        }
      }));
      wireQuestions(el, {
        t2q1: kw([["verbose", "specific", "detailed", "different", "distinct"], ["error", "message"]]),
        t2q2: kw([["login", "sign in", "sign-in", "registration", "register", "sign up", "sign-up", "reset", "forgot"], ["registration", "register", "reset", "forgot", "sign up", "sign-up", "login"]],
          "Correct — two valid features named.", "Name two distinct features (e.g. registration and password reset)."),
      });
    },
  });

  /* ---- TASK 3 : Verbose error enumeration + script ------------------ */
  TASKS.push({
    id: "t3", short: "Task 3 · Verbose errors",
    title: "Task 3 — Enumerating Users via Verbose Errors",
    render(el) {
      el.innerHTML = `
        <div class="card">
          <h3>Turn the oracle into a list of real accounts</h3>
          <p>The login at <span class="kv">/labs/verbose_login/</span> leaks: a wrong email says
          <i>"Email does not exist."</i>, a real email with a bad password says <i>"Invalid password."</i>
          First feel the leak by hand, then automate it.</p>
        </div>
        <div class="browser">
          <div class="chrome"><div class="dots"><i class="r"></i><i class="y"></i><i class="g"></i></div>
            <div class="url"><span class="lock">▲</span> http://enum.thm/labs/verbose_login/</div></div>
          <div class="viewport">
            <div class="webapp">
              <h5>ACME Portal</h5><div class="tag">Sign in to your account</div>
              <div class="field"><label>Email</label><input id="t3-email" placeholder="you@example.com"></div>
              <div class="field"><label>Password</label><input id="t3-pass" type="password" placeholder="••••••••"></div>
              <button class="btn primary" id="t3-login" style="width:100%;justify-content:center;">Sign in</button>
              <div class="resp-msg" id="t3-resp"></div>
            </div>
          </div>
        </div>
        <div class="card">
          <h4>Automate it — <code>script.py</code></h4>
          <p>Doing this by hand across thousands of emails is hopeless. The provided script sends each candidate with a
          throwaway password and watches for the <i>"Invalid password."</i> response, which flags a real account.</p>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:10px;">
            <label style="font-size:13px;color:var(--ink-soft);">Wordlist:</label>
            <span class="kv">usernames_gmail.com.txt</span>
            <span style="font-size:12px;color:var(--ink-faint);">(1,000 entries)</span>
            <button class="btn primary sm" id="t3-run">▶ python3 script.py usernames_gmail.com.txt</button>
          </div>
          <div class="terminal"><div class="bar"><span class="dot r"></span><span class="dot y"></span><span class="dot g"></span>
            <span class="title">enumeration run</span></div><div class="screen" id="t3-screen" style="min-height:90px;">
            <span class="dim">Click run to start the simulated enumeration.</span></div></div>
        </div>
        <div class="card">
          <h4>Questions</h4>
          ${questionBlock("t3q1", "Q1", "What is the valid email address found from the list?", {
            short: true, placeholder: "e.g. name@gmail.com",
            model: "The simulator's valid account is <b>" + SIM.validEmail + "</b> — the only candidate that returned "
              + "\"Invalid password.\" instead of \"Email does not exist.\"",
          })}
          ${questionBlock("t3q2", "Q2", "Why does the script use a random/placeholder password instead of trying to guess the correct one?", {
            model: "Because the goal here is <b>enumeration, not login</b>. Any password triggers the tell-tale difference "
              + "between \"email does not exist\" and \"invalid password\", so a random one is enough to confirm the account "
              + "exists. Guessing the real password is a separate brute-force step, and avoiding it keeps the run fast and "
              + "avoids triggering account lockouts.",
          })}
        </div>`;

      const resp = el.querySelector("#t3-resp");
      el.querySelector("#t3-login").addEventListener("click", () => {
        const email = (el.querySelector("#t3-email").value || "").trim().toLowerCase();
        resp.classList.add("show");
        if (!email) { resp.className = "resp-msg show err"; resp.textContent = "Enter an email."; return; }
        if (email === SIM.validEmail) { resp.className = "resp-msg show warn"; resp.innerHTML = "<b>Invalid password.</b> &nbsp;← account exists!"; }
        else { resp.className = "resp-msg show err"; resp.innerHTML = "<b>Email does not exist.</b>"; }
      });

      const screen = el.querySelector("#t3-screen");
      el.querySelector("#t3-run").addEventListener("click", () => {
        screen.innerHTML = ""; let i = 0;
        const sample = ["a.khan", "m.ali", "s.ahmed", "j.smith", "r.jones", "t.butt", "n.shah", "k.lee"];
        const line = (h) => { screen.innerHTML += h + "\n"; screen.scrollTop = screen.scrollHeight; };
        line(`<span class="dim">[*] loaded 1000 candidates · endpoint /labs/verbose_login/ · placeholder pw = "Xk9!zzz"</span>`);
        const tm = setInterval(() => {
          if (i >= sample.length) {
            clearInterval(tm);
            line(`<span class="ok">[+] HIT  ${SIM.validEmail}  → "Invalid password." (account confirmed)</span>`);
            line(`<span class="dim">[*] done · 1000 tested · 1 valid account found</span>`);
            markDone("t3"); return;
          }
          const u = sample[i++];
          line(`<span class="dim">[-] ${u}@gmail.com → "Email does not exist."</span>`);
        }, 230);
      });

      wireQuestions(el, {
        t3q1: exact([SIM.validEmail], "Correct — that's the only account that returned \"Invalid password.\""),
        t3q2: kw([["enumerat", "exist", "confirm", "valid", "identify"], ["not login", "don't need", "dont need", "any password", "random", "lockout", "placeholder", "separate", "fast"]]),
      });
    },
  });

  /* ---- TASK 4 : Predictable reset tokens (Intruder) ----------------- */
  TASKS.push({
    id: "t4", short: "Task 4 · Reset tokens",
    title: "Task 4 — Exploiting Vulnerable Password-Reset Logic",
    render(el) {
      el.innerHTML = `
        <div class="card">
          <h3>When the "random" token isn't</h3>
          <p>A password-reset link is only as safe as its token. This app emails a link like
          <span class="kv">reset_password.php?token=123</span> — a tiny 3-digit number. That is small enough to try
          <b>every</b> value. Classic reset flaws: predictable tokens, tokens that never expire, no binding to the account,
          and leaking the token over plain HTTP.</p>
          <ol class="steps-list">
            <li>Request a reset for <code>admin@admin.com</code> and read the link structure.</li>
            <li>Build a numeric wordlist 100–200 with <code>crunch</code>.</li>
            <li>Feed it to Intruder as the <code>token</code> payload and run.</li>
            <li>The correct token returns a <b>larger response</b> — use it to reset and grab the flag.</li>
          </ol>
        </div>
        <div class="card">
          <h4>Step 1 — Request the reset</h4>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
            <span class="kv">admin@admin.com</span>
            <button class="btn primary sm" id="t4-req">Submit reset request</button>
          </div>
          <div class="resp-msg" id="t4-req-msg" style="margin-top:10px;"></div>
        </div>
        <div class="card" id="t4-crunch-card" style="opacity:.5;pointer-events:none;">
          <h4>Step 2 — Generate the token wordlist</h4>
          <p>Only 3-digit numbers from 100 to 200 are possible. Generate them:</p>
          <div class="terminal"><div class="bar"><span class="dot r"></span><span class="dot y"></span><span class="dot g"></span>
            <span class="title">root@attackbox: ~</span></div><div class="screen" id="t4-crunch" style="min-height:70px;">
            <span class="dim">Run the crunch command below.</span></div>
            <div class="term-input-row"><span class="ps">root@attackbox:~#</span>
              <input id="t4-crunch-in" autocomplete="off" spellcheck="false" placeholder='crunch 3 3 -o otp.txt -t %%% -s 100 -e 200'></div>
          </div>
        </div>
        <div class="card" id="t4-intruder-card" style="opacity:.5;pointer-events:none;">
          <h4>Step 3 — Intruder attack</h4>
          <div class="intruder">
            <div class="tabs"><div class="t on">Positions</div><div class="t">Payloads</div><div class="t">Attack</div></div>
            <div class="body">
              <div class="req-view">GET /labs/predictable_tokens/reset_password.php?token=<span class="pos">§147§</span> HTTP/1.1
Host: enum.thm
Cookie: session=…</div>
              <p style="font-size:12.5px;color:var(--ink-soft);margin:0 0 10px;">Payload set: <span class="kv">otp.txt</span> (101 values).
              Click <b>Start attack</b> — the simulator sends each token and records the response length.</p>
              <button class="btn primary sm" id="t4-attack">Start attack</button>
              <div class="attack-scroll" id="t4-table-wrap" style="margin-top:12px;display:none;">
                <table class="attack-table"><thead><tr><th>#</th><th>Payload (token)</th><th>Status</th><th>Length</th><th>Note</th></tr></thead>
                <tbody id="t4-rows"></tbody></table>
              </div>
            </div>
          </div>
          <div class="resp-msg" id="t4-flag" style="margin-top:12px;"></div>
        </div>
        <div class="card">
          <h4>Questions</h4>
          ${questionBlock("t4q1", "Q1", "What is the flag?", { short: true, placeholder: "THM{…}",
            model: "In this simulator the reset flag is <span class='flag-pill'>" + SIM.resetFlag + "</span> — revealed after "
              + "resetting the admin password with token <b>" + SIM.resetToken + "</b>.",
          })}
          ${questionBlock("t4q2", "Q2", "Why is a 3-digit numeric token considered insecure compared to a longer, mixed-character token?", {
            model: "A 3-digit numeric token has only <b>1,000</b> possible values (000–999) — here just 101 — so it can be brute-"
              + "forced in seconds. A long token drawn from letters, digits and symbols has an astronomically larger keyspace "
              + "(e.g. 32 random chars ≈ 62³² possibilities), making exhaustive guessing infeasible. Secure tokens should be "
              + "long, cryptographically random, single-use and short-lived.",
          })}
        </div>`;

      const reqMsg = el.querySelector("#t4-req-msg");
      const crunchCard = el.querySelector("#t4-crunch-card");
      el.querySelector("#t4-req").addEventListener("click", () => {
        reqMsg.className = "resp-msg show ok";
        reqMsg.innerHTML = "✓ Reset requested. The app responds: <i>\"If the account exists, a reset link was sent.\"</i><br>"
          + "Intercepted link structure: <span class='kv'>reset_password.php?token=123</span> — a predictable 3-digit number.";
        crunchCard.style.opacity = "1"; crunchCard.style.pointerEvents = "auto";
        toast("Step 2 unlocked");
      });

      const crunchScreen = el.querySelector("#t4-crunch");
      const crunchIn = el.querySelector("#t4-crunch-in");
      const intruderCard = el.querySelector("#t4-intruder-card");
      crunchIn.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        const c = crunchIn.value.trim(); crunchIn.value = "";
        crunchScreen.innerHTML = `<span class="pr">root@attackbox</span>:<span class="pth">~</span># <span class="cmd">${esc(c)}</span>\n`;
        if (/crunch\s+3\s+3.*-s\s*100.*-e\s*200/.test(c) || /crunch\s+3\s+3/.test(c)) {
          crunchScreen.innerHTML += `Crunch will now generate the following amount of data: 404 bytes\n`
            + `<span class="ok">crunch: 100% completed generating output</span>\n`
            + `<span class="dim">otp.txt written · 101 lines (100…200)</span>`;
          intruderCard.style.opacity = "1"; intruderCard.style.pointerEvents = "auto";
          toast("Step 3 unlocked"); markDone("t4-crunch");
        } else {
          crunchScreen.innerHTML += `<span class="red">try: crunch 3 3 -o otp.txt -t %%% -s 100 -e 200</span>`;
        }
      });

      el.querySelector("#t4-attack").addEventListener("click", () => {
        const wrap = el.querySelector("#t4-table-wrap"); wrap.style.display = "block";
        const rows = el.querySelector("#t4-rows"); rows.innerHTML = "";
        let t = 100; const base = 1240;
        const tm = setInterval(() => {
          if (t > 200) {
            clearInterval(tm);
            const f = el.querySelector("#t4-flag"); f.className = "resp-msg show ok";
            f.innerHTML = "✓ Token <b>" + SIM.resetToken + "</b> returned the outlier length (the reset form, not an error). "
              + "Using it resets the admin password and reveals:<br><br><span class='flag-pill'>" + SIM.resetFlag + "</span>";
            markDone("t4");
            return;
          }
          const isHit = (t === SIM.resetToken);
          const len = isHit ? 3187 : base + ((t * 7) % 19);
          const tr = document.createElement("tr");
          if (isHit) tr.className = "hit";
          tr.innerHTML = `<td>${t - 99}</td><td>${t}</td><td>200</td><td>${len}</td><td>${isHit ? "◀ outlier — valid token" : "invalid token"}</td>`;
          rows.appendChild(tr);
          el.querySelector("#t4-table-wrap").scrollTop = 99999;
          t++;
        }, 28);
      });

      wireQuestions(el, {
        t4q1: exact([SIM.resetFlag], "✓ Correct flag."),
        t4q2: kw([["1000", "1,000", "101", "small", "few", "limited", "keyspace", "combination", "possib", "brute"], ["long", "random", "letter", "symbol", "mixed", "character", "larger", "crypto"]]),
      });
    },
  });

  /* ---- TASK 5 : HTTP Basic Auth (Intruder) -------------------------- */
  TASKS.push({
    id: "t5", short: "Task 5 · Basic Auth",
    title: "Task 5 — Exploiting HTTP Basic Authentication",
    render(el) {
      el.innerHTML = `
        <div class="card">
          <h3>Base64 is not encryption</h3>
          <p>HTTP Basic Auth (RFC 7617) puts <code>username:password</code> into the request, <b>Base64-encoded</b> in an
          <span class="kv">Authorization: Basic …</span> header. Base64 is reversible encoding, not a cipher — anyone who
          sees the header can decode the credentials instantly. Over plain HTTP that's a gift; and the login can still be
          brute-forced by encoding each guess the same way.</p>
          <div class="callout warn"><b>Try it:</b> the string <code>YWRtaW46cXdlcnR5</code> is Base64. Decode it below to see
          why "encoded" ≠ "protected".</div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <input class="ans" id="t5-b64" style="max-width:260px;" value="YWRtaW46cXdlcnR5">
            <button class="btn sm" id="t5-decode">Base64-decode →</button>
            <span class="kv" id="t5-b64-out">?</span>
          </div>
        </div>
        <div class="card">
          <h4>The attack</h4>
          <ol class="steps-list">
            <li>Hit <code>/labs/basic_auth/</code>, submit anything, capture the request.</li>
            <li>In Intruder, mark the Base64 blob in the <code>Authorization</code> header as the payload position.</li>
            <li>Payload = a password list; processing rule = prefix <code>admin:</code>, then Base64-encode.</li>
            <li>Remove <code>=</code> padding issues, start the attack, find the <b>HTTP 200</b>.</li>
          </ol>
          <div class="intruder" id="t5-intruder" style="opacity:.5;pointer-events:none;">
            <div class="tabs"><div class="t on">Payloads</div><div class="t">Attack</div></div>
            <div class="body">
              <div class="req-view">GET /labs/basic_auth/ HTTP/1.1
Host: enum.thm
Authorization: Basic <span class="pos">§YWRtaW46eHh4§</span></div>
              <p style="font-size:12.5px;color:var(--ink-soft);margin:0 0 8px;">Payload list: <span class="kv">500-worst-passwords.txt</span> ·
                Rule: <span class="kv">prefix "admin:"</span> → <span class="kv">Base64-encode</span></p>
              <button class="btn primary sm" id="t5-attack">Start attack</button>
              <div class="attack-scroll" id="t5-wrap" style="margin-top:12px;display:none;">
                <table class="attack-table"><thead><tr><th>#</th><th>Password tried</th><th>Authorization (Base64)</th><th>Status</th></tr></thead>
                <tbody id="t5-rows"></tbody></table>
              </div>
              <div class="resp-msg" id="t5-flag" style="margin-top:12px;"></div>
            </div>
          </div>
        </div>
        <div class="card">
          <h4>Questions</h4>
          ${questionBlock("t5q1", "Q1", "What is the flag?", { short: true, placeholder: "THM{…}",
            model: "The HTTP 200 came from <b>admin:" + SIM.basicPass + "</b>. Logging in reveals "
              + "<span class='flag-pill'>" + SIM.basicFlag + "</span>",
          })}
          ${questionBlock("t5q2", "Q2", "As an alternative to Burp Suite, briefly describe how Hydra could be used to brute-force this same HTTP Basic Authentication login.", {
            model: "Point Hydra at the host with the <b>http-get</b> module and a password list, fixing the username, e.g. "
              + "<code>hydra -l admin -P 500-worst-passwords.txt enum.thm http-get /labs/basic_auth/</code>. Hydra sends each "
              + "<code>admin:password</code> combination in the Base64 Authorization header automatically and reports the pair "
              + "that returns success (HTTP 200) instead of 401.",
          })}
        </div>`;

      const b64out = el.querySelector("#t5-b64-out");
      const intr = el.querySelector("#t5-intruder");
      el.querySelector("#t5-decode").addEventListener("click", () => {
        const v = el.querySelector("#t5-b64").value.trim();
        let dec; try { dec = atob(v); } catch (e) { dec = "⟂ not valid Base64"; }
        b64out.textContent = dec;
        if (dec.includes(":")) {
          intr.style.opacity = "1"; intr.style.pointerEvents = "auto";
          toast("See? Decoded instantly. Attack unlocked.");
          markDone("t5-b64");
        }
      });

      el.querySelector("#t5-attack").addEventListener("click", () => {
        const wrap = el.querySelector("#t5-wrap"); wrap.style.display = "block";
        const rows = el.querySelector("#t5-rows"); rows.innerHTML = "";
        const list = ["123456", "password", "12345678", "letmein", "football", "monkey", "qwerty", "dragon"];
        let i = 0;
        const tm = setInterval(() => {
          if (i >= list.length) {
            clearInterval(tm);
            const f = el.querySelector("#t5-flag"); f.className = "resp-msg show ok";
            f.innerHTML = "✓ <b>admin:" + SIM.basicPass + "</b> returned <b>HTTP 200</b>. Logging in reveals:<br><br>"
              + "<span class='flag-pill'>" + SIM.basicFlag + "</span>";
            markDone("t5"); return;
          }
          const pw = list[i++];
          const hit = (pw === SIM.basicPass);
          const b64 = btoa("admin:" + pw);
          const tr = document.createElement("tr");
          if (hit) tr.className = "hit200";
          tr.innerHTML = `<td>${i}</td><td>${pw}</td><td>${b64}</td><td>${hit ? "200 ✓" : "401"}</td>`;
          rows.appendChild(tr); wrap.scrollTop = 99999;
        }, 300);
      });

      wireQuestions(el, {
        t5q1: exact([SIM.basicFlag], "✓ Correct flag."),
        t5q2: kw([["hydra"], ["http-get", "http get", "-l", "-p", "module", "username", "wordlist", "password list", "list"]],
          "Correct — Hydra with the http-get module and a password list.", "Mention the http-get module and the password list."),
      });
    },
  });

  /* ---- TASK 6 : OSINT ------------------------------------------------ */
  TASKS.push({
    id: "t6", short: "Task 6 · OSINT",
    title: "Task 6 — OSINT (Open-Source Intelligence)",
    render(el) {
      el.innerHTML = `
        <div class="card">
          <h3>What the internet remembers</h3>
          <p>Before touching the target, attackers mine what is already public: archived pages and search-engine indexes.
          These can expose admin panels, backups, logs and old endpoints the owners thought were gone.</p>
          <div class="concept">
            <div class="step"><div class="lbl">WAYBACK MACHINE</div><p>Snapshots of a site over time — recover URLs, directories and files that were later deleted.</p></div>
            <div class="step"><div class="lbl">GOOGLE DORKS</div><p>Precise search operators (<code>site:</code>, <code>inurl:</code>, <code>filetype:</code>, <code>intitle:</code>) that surface exposed pages.</p></div>
            <div class="step"><div class="lbl">RESULT</div><p>A map of hidden attack surface — gathered without sending a single packet to the target.</p></div>
          </div>
        </div>
        <div class="card">
          <h4>Dork builder</h4>
          <p>Build a query to find an exposed <b>admin login page</b> on <span class="kv">acme.com</span>, then run it.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">
            <input class="ans" id="t6-dork" style="max-width:420px;font-family:var(--mono);" value="site:acme.com inurl:admin">
            <button class="btn primary sm" id="t6-search">Search (simulated)</button>
          </div>
          <div id="t6-results"></div>
          <h4 style="margin-top:18px;">Wayback lookup</h4>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">
            <span class="kv">waybackurls acme.com</span>
            <button class="btn sm" id="t6-way">Fetch snapshots</button>
          </div>
          <div class="payload-box" id="t6-way-out" style="display:none;"></div>
        </div>
        <div class="card">
          <h4>Questions</h4>
          ${questionBlock("t6q1", "Q1", "Give one example of a Google Dork that could reveal an exposed administrative login page.", {
            short: true, placeholder: "site:example.com inurl:admin",
            model: "Any dork combining a site filter with an admin path, e.g. <code>site:example.com inurl:admin</code>, "
              + "<code>inurl:admin intitle:login</code>, or <code>intitle:\"admin login\" site:example.com</code>.",
          })}
          ${questionBlock("t6q2", "Q2", "What kind of information can the Wayback Machine reveal that may no longer be visible on a live website?", {
            model: "Archived snapshots can expose <b>old or deleted URLs, directories, admin/login pages, backup and config "
              + "files, API endpoints, parameters and comments</b> that were removed from the live site but never truly taken "
              + "offline — giving attackers historical attack surface and leaked details.",
          })}
        </div>`;

      const results = el.querySelector("#t6-results");
      el.querySelector("#t6-search").addEventListener("click", () => {
        const q = el.querySelector("#t6-dork").value.toLowerCase();
        const good = q.includes("site:") && (q.includes("inurl:admin") || (q.includes("admin") && q.includes("login")) || q.includes("intitle:"));
        if (good) {
          results.innerHTML = `
            <div class="callout ok" style="margin-top:0;">1 sensitive result surfaced:</div>
            <div class="browser"><div class="chrome"><div class="dots"><i class="r"></i><i class="y"></i><i class="g"></i></div>
              <div class="url">http://enum.thm/admin/login.php</div></div>
              <div class="viewport" style="min-height:0;padding:14px 18px;">
                <div style="font-size:14px;color:var(--brand);font-weight:600;">ACME — Administrator Login</div>
                <div style="font-size:12px;color:var(--ink-faint);">enum.thm › /admin/login.php — indexed, not linked from the public site</div>
              </div></div>`;
          markDone("t6");
        } else {
          results.innerHTML = `<div class="callout warn" style="margin-top:0;">No admin page surfaced. Combine a
            <code>site:</code> filter with <code>inurl:admin</code> (or <code>intitle:login</code>) and try again.</div>`;
        }
      });

      const wayOut = el.querySelector("#t6-way-out");
      el.querySelector("#t6-way").addEventListener("click", () => {
        wayOut.style.display = "block";
        wayOut.textContent =
          "https://acme.com/index.html\n" +
          "https://acme.com/admin/login.php          ← removed from live site (2021)\n" +
          "https://acme.com/backup/db_2020.sql.gz    ← exposed backup\n" +
          "https://acme.com/old/config.bak           ← stale config\n" +
          "https://acme.com/api/v1/users?debug=true  ← forgotten debug endpoint";
        if (!state.done["t6"]) markDone("t6");
      });

      wireQuestions(el, {
        t6q1: (v) => {
          const low = v.toLowerCase();
          const ok = low.includes("site:") || low.includes("inurl:") || low.includes("intitle:") || low.includes("filetype:");
          return ok && low.includes("admin") || (ok && low.includes("login"))
            ? { k: "ok", m: "Correct — a valid admin-finding dork." }
            : { k: "no", m: "Use a Google operator (site:/inurl:/intitle:) with admin or login." };
        },
        t6q2: kw([["old", "delete", "remove", "archiv", "historic", "past", "backup", "forgotten"], ["url", "page", "directories", "director", "file", "endpoint", "admin", "config", "link"]]),
      });
    },
  });

  /* ---- TASK 7 : Conclusion ------------------------------------------ */
  TASKS.push({
    id: "t7", short: "Task 7 · Conclusion",
    title: "Task 7 — Conclusion & Defences",
    render(el) {
      el.innerHTML = `
        <div class="card">
          <h3>Key takeaways</h3>
          <ul class="clean">
            <li><b>Enumeration first.</b> Confirming real accounts removes guesswork and makes brute force far more efficient.</li>
            <li><b>Brute-force efficiency</b> depends on smart wordlists, tidy attack parameters, and awareness of rate-limiting and lockout.</li>
            <li><b>Ethics.</b> These techniques are legal only with explicit, written authorization.</li>
          </ul>
        </div>
        <div class="card">
          <h4>Defensive cheat-sheet (what fixes each task)</h4>
          <table class="attack-table" style="font-family:var(--sans);font-size:13px;">
            <thead><tr><th>Weakness</th><th>Fix</th></tr></thead>
            <tbody>
              <tr><td>Verbose errors</td><td>Generic message ("invalid email or password") for every failure; equalise timing.</td></tr>
              <tr><td>Enumeration</td><td>Same response on register/reset whether or not the account exists; rate-limit + CAPTCHA.</td></tr>
              <tr><td>Predictable reset token</td><td>Long, cryptographically-random, single-use, short-lived tokens bound to the account.</td></tr>
              <tr><td>HTTP Basic Auth</td><td>Enforce HTTPS; prefer modern auth; lockout/throttle repeated failures; MFA.</td></tr>
              <tr><td>OSINT exposure</td><td>Remove backups/configs from web root; robots & index hygiene; rotate leaked secrets.</td></tr>
            </tbody>
          </table>
        </div>
        <div class="card">
          <h4>Questions</h4>
          ${questionBlock("t7q1", "Q1", "Summarize in your own words why enumeration is typically performed before a brute-force attack rather than after.", {
            model: "Enumeration first confirms which accounts actually exist, so the attacker only brute-forces <b>real</b> "
              + "targets instead of wasting effort (and noise, and lockout risk) on thousands of non-existent ones. It narrows "
              + "the search space, making the later brute force faster, quieter and far more likely to succeed.",
          })}
          ${questionBlock("t7q2", "Q2", "List two defensive measures a web application could implement to mitigate the vulnerabilities covered in this lab.", {
            model: "Any two of: generic/uniform error messages; rate-limiting and account lockout; CAPTCHA on auth endpoints; "
              + "long cryptographically-random single-use reset tokens; enforce HTTPS; multi-factor authentication; remove "
              + "exposed backups/config from the web root.",
          })}
        </div>
        <div class="card">
          <div class="callout ok" id="t7-complete"><b>Finish line.</b> Complete every task's exercise to light up 100%. Then
          capture your screenshot of the full lab for submission, as the lab sheet asks.</div>
          <div style="margin-top:12px;display:flex;gap:10px;flex-wrap:wrap;">
            <button class="btn" id="t7-print">Print / save as PDF</button>
            <button class="btn ghost" id="t7-reset">Reset my progress</button>
          </div>
        </div>`;

      el.querySelector("#t7-print").addEventListener("click", () => window.print());
      el.querySelector("#t7-reset").addEventListener("click", () => {
        if (confirm("Clear all saved answers and progress in this browser?")) {
          state.done = {}; state.answers = {}; save(); location.reload();
        }
      });
      wireQuestions(el, {
        t7q1: kw([["confirm", "exist", "valid", "real", "narrow", "which account", "target"], ["efficien", "faster", "fewer", "waste", "noise", "lockout", "save time", "quieter", "success"]]),
        t7q2: kw([["generic", "uniform", "rate", "lockout", "captcha", "https", "mfa", "random token", "single-use", "throttl"], ["generic", "uniform", "rate", "lockout", "captcha", "https", "mfa", "random", "single-use", "throttl", "remove"]],
          "Correct — two solid defences.", "Name two distinct defences from the cheat-sheet."),
      });
      markDone("t7-read");
    },
  });

  /* ===================================================================
     SHELL: nav, routing, progress
     =================================================================== */
  const navEl = document.getElementById("nav");
  const panelsEl = document.getElementById("panels");
  const crumbEl = document.getElementById("crumb");
  const titleEl = document.getElementById("task-title");
  let current = 0;

  // completion is keyed off the interactive exercise of each task
  const EXERCISE_DONE = { intro: () => true, t1: () => state.done["t1"], t2: () => state.done["t2"],
    t3: () => state.done["t3"], t4: () => state.done["t4"], t5: () => state.done["t5"],
    t6: () => state.done["t6"], t7: () => state.done["t7-read"] };

  function renderNav() {
    navEl.innerHTML = TASKS.map((t, i) => {
      const done = EXERCISE_DONE[t.id] && EXERCISE_DONE[t.id]();
      return `<li class="${i === current ? "active" : ""} ${done ? "done" : ""}" data-i="${i}">
        <span class="ix">${i === 0 ? "✦" : i}</span><span class="tt">${t.short}</span><span class="chk">✓</span></li>`;
    }).join("");
    navEl.querySelectorAll("li").forEach(li => li.addEventListener("click", () => go(+li.dataset.i)));
  }
  function updateProgress() {
    const total = TASKS.length - 1; // exclude briefing
    let done = 0;
    TASKS.forEach(t => { if (t.id !== "intro" && EXERCISE_DONE[t.id] && EXERCISE_DONE[t.id]()) done++; });
    const pct = Math.round((done / total) * 100);
    document.getElementById("prog-fill").style.width = pct + "%";
    document.getElementById("prog-label").textContent = done + " / " + total + " tasks · " + pct + "%";
  }

  const built = {};
  function go(i) {
    current = i;
    const t = TASKS[i];
    let panel = document.getElementById("panel-" + t.id);
    if (!panel) {
      panel = document.createElement("div");
      panel.className = "panel"; panel.id = "panel-" + t.id;
      panelsEl.appendChild(panel);
    }
    if (!built[t.id]) { t.render(panel); built[t.id] = true; }
    panelsEl.querySelectorAll(".panel").forEach(p => p.classList.remove("active"));
    panel.classList.add("active");
    crumbEl.textContent = (i === 0 ? "Getting started" : "Task " + i + " of " + (TASKS.length - 1));
    titleEl.textContent = t.title;
    document.getElementById("btn-prev").disabled = (i === 0);
    document.getElementById("btn-next").disabled = (i === TASKS.length - 1);
    renderNav();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  document.getElementById("btn-prev").addEventListener("click", () => current > 0 && go(current - 1));
  document.getElementById("btn-next").addEventListener("click", () => current < TASKS.length - 1 && go(current + 1));

  renderNav(); updateProgress(); go(0);
  // refresh ticks whenever markDone fires (hooked via renderNav in markDone)
  window.addEventListener("focus", () => { renderNav(); updateProgress(); });
})();
