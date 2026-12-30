---
title: Systems that held up in production
promise: Twelve write-ups from teams running real systems, on what they were up against, what they chose and what it cost them.
forWho: Engineers who build or run backend systems and want to learn from real decisions rather than diagrams. Each step is an article, paper or talk you can finish in an evening.
startIf: If you build or run backend systems
order: 4
steps:
  - resource: dean-ladis-2009-keynote
    why: The orders of magnitude for memory, disk and network. Every later trade-off rests on them.
  - resource: site-reliability-engineering
    why: Read three chapters, Service Level Objectives, Embracing Risk and Load Balancing in the Datacenter, for the vocabulary the rest assume.
  - resource: stripe-idempotency
    why: The smallest decision with the biggest payoff, a request that is safe to retry.
  - resource: stripe-api-versioning
    why: How one codebase keeps years of old API versions working, and what that costs.
  - resource: discord-trillions-of-messages
    why: Changing the database under a live product without taking writes down.
  - resource: figma-databases-scale
    why: Where caching, read replicas, partitioning and sharding each start paying for themselves.
  - resource: shopify-deconstructing-the-monolith
    why: Why they didn't move to microservices, and where they drew the boundaries instead.
  - resource: whatsapp-billion-with-a-b
    why: What a very small team chose not to build to run at huge scale.
  - resource: netflix-automating-chaos-experiments
    why: Designing a failure experiment, with the blast radius, the stop conditions and what to measure.
  - resource: cloudflare-outage-july-2019
    why: A postmortem that goes from cause to mitigation to the fixes, with dates.
  - resource: zerodha-hello-world
    why: Why a boring, self-hosted stack wins when you pay the bill yourself.
  - resource: why-we-are-leaving-the-cloud
    why: The cost and control maths of leaving the cloud for steady workloads.
---

Read one a week. Afterwards, write four lines: the constraint, the decision, the trade-off they accepted, and what you would do differently. If you can't explain the trade-off to another engineer, read it again.

The list and the four-line habit started from a post by Dimitri Tarasowski. The sources are the teams' own write-ups.
