---
title: Security, from the basics to the AI era
promise: From how attacks work and the crypto underneath, through web, identity, cloud and supply chain, to securing AI agents and what is coming next.
forWho: Developers and ML engineers who want a real grounding in security, not only checklists. It needs no security background, but you should be comfortable programming, and some C helps.
order: 5
stages:
  - title: Foundations
    goal: Draw a threat model of your own app, explain how a buffer overflow works and what each defence against it does, and pick the right crypto for a job. About 90 to 110 hours.
    steps:
      - resource: shostack-worlds-shortest-threat-modeling
        why: Half an hour on the four questions to ask of everything that follows. Start here.
      - resource: berkeley-cs161-computer-security
        why: The main course of this stage. Watch the lectures and read the free textbook beside them, from principles and memory safety through crypto, web and network security. Project 1 is optional.
      - resource: pwn-college
        why: The hands-on half, as CS 161 reaches each topic. Do Linux Luminarium as far as you need it, then four modules of Intro to Cybersecurity, which are Web Security, Intercepting Communication, Cryptography and Access Control. Reverse Engineering, Binary Exploitation and Integrated Security are optional.
  - title: Building secure software
    goal: Find and fix the common web vulnerabilities in your own code, review an OAuth flow, and explain what a server must check when someone signs in with a passkey. About 50 to 60 hours.
    steps:
      - resource: portswigger-web-security-academy
        why: Most of this stage's hours. Do the apprentice labs, then some practitioner ones, for SQL injection, XSS, CSRF, authentication, access control, SSRF, OAuth, JWT and API testing, then look for each one in your own code.
      - resource: oauth-2-simplified
        why: Sign-in with Google, and most API access between services, runs on OAuth. Read the flows here, then RFC 9700 for the current security advice.
      - resource: tour-of-webauthn
        why: How passkeys work, down to what the server checks. passkeys.dev has the guides for adding them to an app.
      - resource: openssf-developing-secure-software
        why: Ties design, code review, testing and choosing dependencies into one process. Enrol when you're ready to finish it, since access lasts 90 days; the text stays free at lfd121.openssf.org.
  - title: Systems, cloud and production
    goal: Explain how sandboxing and privilege separation limit what a break-in can reach, spot cloud permissions that are too broad, trace how an attacker gets from a maintainer or a CI workflow to your users, and write the timeline of an incident. About 30 to 40 hours.
    steps:
      - resource: mit-6-5660-computer-systems-security
        why: A second pass on systems. Watch lectures 1 to 3, 5, 6, 11, 13 to 15 and 17, on threat models, isolation, privilege separation, supply chain, secure channels, authentication and agent security. The rest repeats CS 161 or is specialised.
      - resource: flaws-cloud
        why: A misconfigured cloud account is a common way in. Play both games. The second also lets you play the defender, working from the logs.
      - resource: xz-attack-timeline
        why: Supply chain attacks through people. An attacker spent two years earning the trust to become a maintainer. Russ Cox wrote this timeline, and his guest lecture in 6.5660 (lecture 11) covers supply chains more widely.
      - resource: tanstack-supply-chain-postmortem
        why: Supply chain attacks through CI. The maintainer's own account, from a fork's pull request to 84 published versions. The CI section of the field guide covers the defences.
      - resource: building-secure-reliable-systems
        why: Read chapters 2, 5 and 14 to 17, for adversaries, least privilege, deploying code, investigating systems, disaster planning and running a crisis.
  - title: Security in the AI era
    goal: Threat-model an agent with tools, say which combinations are unsafe, and review an LLM feature against the OWASP lists. About 15 to 20 hours.
    steps:
      - resource: willison-lethal-trifecta
        why: Three conditions that are dangerous together. Check every AI feature you build for them, and use the rest of this stage to take one away.
      - resource: owasp-top-10-llm-applications
        why: A common checklist of LLM risks. Two entries matter most if you train or load models, which are supply chain, including model files that run code when you load them, and poisoned data. Read the Top 10 for Agentic Applications with it.
      - resource: portswigger-web-llm-attacks
        why: The practice for this stage. Attack LLM features through their tools and through text they read, then do the MCP server vulnerabilities topic, also in the Academy.
      - resource: design-patterns-securing-llm-agents
        why: Filters alone have not stopped prompt injection, so this is about limiting what an agent can do. Read CaMeL from Google DeepMind next.
      - resource: mcp-security-best-practices
        why: MCP is a common way to give agents tools, and many of its attacks are the OAuth and SSRF problems from earlier stages.
  - title: What's coming
    goal: Say where your systems rely on RSA or elliptic curves, for key exchange and for signatures, and which of those can move to post-quantum today. About 5 hours.
    steps:
      - resource: anthropic-ai-orchestrated-espionage
        why: The first reported case of attackers handing most of an intrusion to an AI agent, from November 2025.
      - resource: ncsc-vulnerability-patch-wave
        why: The other side of AI finding bugs. Fixes will arrive faster than before, and this is how to keep up.
      - resource: cloudflare-post-quantum-2025
        why: How the move to post-quantum cryptography works, and why signatures are the harder half. It dates from October 2025; the next step has the update.
      - resource: cloudflare-fully-post-quantum-2027
        why: A short update. Cloudflare moved its target from 2029 to 2027, and no longer treats signatures as the part that can wait.
      - resource: rust-in-android
        why: Numbers from a large codebase on what changed after new code moved to Rust. The Rust course on this site is one way to start.
---

Plan on 190 to 235 hours, or 6 to 9 months at 6 to 8 hours a week. That's my estimate from lecture lengths and lab counts, not the courses' own. Stages 1 and 2 are the grounding. If you only have time for one more, do Stage 4. Every step is free, and a few ask for an account.

Do the practice in the same week as the lecture. For day-to-day habits on your laptop, keys and CI, use the [developer security field guide](https://bhimraj.com.np/blog/developer-security-field-guide) alongside this path.

To look things up rather than read through:

- **Any topic in depth:** Ross Anderson's [Security Engineering](https://www.cl.cam.ac.uk/archive/rja14/book.html) and [CyBOK](https://www.cybok.org/knowledgebase1_2/)
- **Checking a web app:** the [OWASP Top 10](https://top10.owasp.org/2025/) and [ASVS](https://asvs.owasp.org/) Level 1
- **How real attacks work:** [MITRE ATT&CK](https://attack.mitre.org/), [ATLAS](https://atlas.mitre.org/) for AI systems, and [NIST AI 100-2](https://csrc.nist.gov/pubs/ai/100/2/e2025/final) for attacks on ML models
- **When something breaks:** PagerDuty's [incident response guide](https://docs.pagerduty.com/ops-guides/incident-response-guide)

Kubernetes, malware analysis, Windows domain attacks and certifications are left out. Come back to them if your work needs them.
