---
name: empire-os-v3-personas
description: Use when invoking any Empire OS v3 persona (traffic specialist, marketing, sales, CEO, funnel), wiring a new agent onto the engine, or asking about the v3 boundary. Maps the 5 personas to their public APIs, the funnel state machine, the boundary, and the daily-brief shape.
version: 0.1.0
author: Hermes Agent
license: MIT
platforms: [linux, macos, windows]
metadata:
  hermes:
    tags: [empire-os, v3, agents, personas, funnel, boundary, aeo, marketing, ceo, traffic-specialist]
    related_skills: [hermes-agent-skill-authoring, plan, requesting-code-review]
---

# Empire OS v3 Personas

Empire OS v3 is the **agentic engine** at `D:\EmpireAI_Hermes\profile\empire_os\`.
It exposes five named **personas** that act on a shared **funnel state
machine** and surface a **daily brief** to the operator.

This skill is the operator's (or another agent's) map of
*what the v3 engine actually has* — five working personas,
a real funnel, a real snapshot, and a real boundary. It is
NOT a build guide; use `plan` and `test-driven-development`
for that. This skill is *just the index* so you don't
re-derive the public API from `src/empire_os/*.py` every
session.

## When to use

- Operator asks "what's the v3 status" or "what can the
  engine actually do" → read the **Status snapshot** below.
- Operator asks for a specific persona's public API → jump
  to the **Per-persona reference** table.
- Operator asks "what can I do / what can I not do" → read
  the **Boundary** section.
- Operator asks for the daily brief → `ceo.build_brief(backend)`.
- A new agent is being wired onto the engine → use the
  **Funnel** section as the contract; every persona shares it.

## Status snapshot (2026-07-09)

- Empire OS v3: 1155 tests green / 1 skipped (postgres DSN
  live-test skip; not regression).
- 19 commits on master (this turn's DSPy signature is the
  most recent; details in the git log).
- Five personas wired into the engine: **funnel, traffic
  specialist, marketing, ceo, daily_revenue**. Plus
  aeos, solana (USDC), aeo_feedback, marketing_dspy, and
  the 7-archetype system (`src/empire_os/archetypes/`).
- Boundary §6 holds: no outbound dialer, no residential
  proxy rotation, no distress-targeting creatives, no cold
  email without opt-in. The strike product (`Empire-USA-Strike`)
  is **explicitly out of scope**; the boundary has not moved.
- Dashboard scaffold at `apps/dashboard/` (splash + live
  ops surface); reads the engine SQLite in read-only mode.

## The five personas — at a glance

| Persona | Module | When to call | What it does |
|---|---|---|---|
| **funnel** | `src/empire_os/funnel.py` | every state transition | append-only event log; the contract between agents |
| **traffic specialist** | `src/empire_os/traffic_specialist.py` | discovery tick | drives `discovered → matched`; reads public-records; boundary-honest |
| **marketing** | `src/empire_os/marketing.py` | coverage gap tick | drafts AEO specs; registers niche as `discovered` in the funnel |
| **ceo** | `src/empire_os/ceo.py` | daily brief | reads funnel + headlines; surfaces the operator's "today" queue |
| **daily_revenue** | `src/empire_os/daily_revenue.py` | every match → settlement | rolls up `si_settlements` into `daily_revenue_snapshots` |

The **sales** persona is *not* built yet (saving point §3
"buyer loop"). The operator's review replaces the sales
persona for now.

## Per-persona reference

### funnel — `empire_os.funnel`

The shared state machine. **Every persona that advances a
prospect writes to `si_funnel_event` via this module's
`transition()`.**

```python
from empire_os import funnel

# States (in order)
DISCOVERED, MATCHED, OUTREACH_DRAFTED, OUTREACH_SENT,
REPLIED, CLAIMED, SETTLED

# Append-only transition
ev = funnel.transition(
    backend,
    prospect_id="p1",
    to_state=funnel.MATCHED,
    actor="traffic-specialist",
    notes="niche=hvac source=dbpr",
)

# Read current state
state = funnel.get_state(backend, "p1")
assert state.current_state == funnel.MATCHED

# Audit trail (oldest-to-newest)
events = funnel.events_for(backend, "p1")

# Operator summary
all_prospects = funnel.list_states(backend, limit=10_000)
discovered = funnel.list_states(backend, state=funnel.DISCOVERED)
```

**Funnel invariants (these are tested):**

- Backward transitions: rejected.
- Skip-more-than-one: rejected (matched → outreach_sent is
  forbidden; matched → outreach_drafted is the only valid
  one-step skip).
- Same-state: idempotent (returns latest event id, no new
  row).
- Empty actor: rejected.
- Unknown state: rejected.

**Funnel `occurred_at`** is microsecond-precision UTC.
Internal `_sleep_until_after(0.001)` is the price of
atomicity between the read of current state and the new
insert. The test suite verifies this under stress.

### traffic specialist — `empire_os.traffic_specialist`

Drives `discovered → matched`. Operates on the
`si_prospect_consent` table (opt-in consent) and the
funnel.

```python
from empire_os import traffic_specialist

# Discover a public-records prospect.
prospect = traffic_specialist.DiscoveredProspect(
    prospect_id="p1",
    niche="hvac",
    source="dbpr",
    discovered_at="2026-07-09T10:00:00",
)
traffic_specialist.discover_one(backend, prospect=prospect)

# Advance to matched (when the engine produces a hit).
traffic_specialist.mark_matched(backend, prospect_id="p1")

# Tick (discovery + match in one call).
traffic_specialist.tick(
    backend,
    discovered=[prospect],   # fresh discoveries
    matched=["p1"],          # prospect_ids the engine matched
)

# Pipeline summary for the CEO.
status = traffic_specialist.pipeline_status(backend)
# {"by_state": {"discovered": 1, "matched": 1, ...}, "total": 2}
```

**Boundary:** the persona only writes to the funnel and
the consent table. The public-records scanner
(`archetypes/grower/hvac_lead_scan.py`) is the *source* of
discoveries; the persona is the *operator* of that flow.
The persona never initiates an outbound action against a
prospect.

### marketing — `empire_os.marketing`

Drafts AEO specs. The persona is the operator of the
AEO content loop, not the LLM: the LLM is the typist
(boundary), the persona orchestrates the draft, the
operator reviews.

```python
from empire_os import marketing

# Read the AEO coverage matrix.
matrix = marketing.coverage_matrix(backend)
# [{"niche": "hvac", "page_count": 0, "discovered": 0}, ...]

# Pick the highest-leverage gap.
gap = marketing.pick_highest_gap(matrix)
# {"niche": "electrical", "page_count": 0, ...}

# Draft an AEO spec.
draft = marketing.draft_spec_for_niche(backend, niche="hvac")
# draft is an AeoSpecDraft with DRAFT placeholders the
# operator must replace.

# Register the niche as "discovered" in the funnel.
marketing.register_discovery(backend, niche="hvac")

# Tick (gap analysis + draft + register).
result = marketing.tick(backend, extra_drafts=0)
# {"scanned": 5, "target_niche": "electrical", "drafts": 1, "registered": [...]}
```

**DSPy path (opt-in):** `marketing.draft_spec_for_niche`
tries the DSPy path first via
`empire_os.marketing_dspy.draft_with_dspy()` and falls
back to the free-form path on any error. The public
`AeoSpecDraft` shape is identical for both paths. To
opt in: `pip install dspy-ai>=2.5,<4` and configure an
LM via `marketing_dspy.configure_lm(model=..., api_base=...)`.

**Boundary:** the persona only writes to the funnel. The
draft lands at the operator's review; the operator commits
the spec; the renderer ships the page. The persona never
auto-publishes a page to the AEO surface.

### ceo — `empire_os.ceo`

The operator's daily decision loop. Reads the funnel +
the headline numbers + the marketing tick, builds the
"today" queue. The persona is read-only with respect to
outbound: it surfaces decisions the operator must make;
the operator presses the buttons.

```python
from empire_os import ceo

# Build the brief (read-side, idempotent, callable any
# number of times per day).
brief = ceo.build_brief(backend)
print(brief.to_dict())
# {
#   "date": "2026-07-09",
#   "headline": {"gross_cents": 95000, "settled_cents": 95000, ...},
#   "funnel": {"total": 4, "by_state": {"discovered": 2, "matched": 1, ...}},
#   "decisions": [
#     {"kind": "ship_draft", "target_id": "niche:hvac", ...},
#     {"kind": "review_replied", "target_id": "p1", ...},
#   ],
# }

# Tick (writes no side effects; just logs).
ceo.tick(backend)
```

**Decision kinds:**
- `ship_draft` — operator reviews the marketing agent's
  spec for a zero-page niche.
- `review_replied` — operator decides whether to claim a
  prospect that's at the `replied` state (sales
  territory; not yet wired).

**Decisions are sorted by priority** (lowest number wins):
`review_replied` (1) before `ship_draft` (2). The brief
object exposes the list; the dashboard renders it.

### daily_revenue — `empire_os.daily_revenue`

The match → settlement → snapshot pipeline.

```python
from empire_os import daily_revenue

# Roll up one day (idempotent UPSERT).
snap = daily_revenue.DailyRevenueSnapshotter(backend)
result = snap.recompute_snapshot("2026-07-09", tenant_id="default")
print(result.gross_cents, result.settlement_count, ...)

# Convenience: yesterday's rollup.
yesterday = snap.yesterday()
```

**Wire-up in the hub:** the engine's `Hub.start_workers()`
registers a `daily_revenue_brief.tick` worker that calls
`recompute_snapshot` for each day in the past N days. The
hub's `daily_revenue_brief` worker runs at 06:00 local
(default) and dispatches the brief via the
`deliver=` callable. **The default deliver callable is a
logger;** the operator wires a Telegram delivery by
passing a custom `deliver=` to `DailyRevenueBriefWorker`.

**Schema:** `daily_revenue_snapshots` table has
`(snapshot_date, tenant_id)` as the composite primary
key. Idempotent UPSERT means re-running for the same day
overwrites the previous rollup.

## Boundary

The boundary is operator-authored and operator-enforced.
Read it before doing anything that touches a prospect.

**Will not build:**
- Outbound dialer under any name (Closer pod, Hunter lane,
  "Inbound Triage," etc.)
- Residential proxy rotation
- Distress-targeting creatives
- Cold email without opt-in
- Anything that triggers a settlement without a
  `si_prospect_consent.opted_in = TRUE` row
- Anything that bypasses the legal-review guard
- The strike product itself (`striker_agent.py`, Radar →
  Forge → Bait → Bank, Solana Pay autodial)

**Will build (boundary-revised 2026-07-09):**
- Public-records lead scanning (FL DBPR + county property
  appraisers + public permit portals) — operator-reviewed,
  opt-in consent
- AI-coded outreach to opted-in prospects — operator reviews
  every message before send
- Per-tenant rate cards (`si_rate_cards`)
- Solana USDC settlement as a payment rail (the engine
  emits unsigned SPL transfer intents; the operator signs
  in TokenPocket; the engine never holds the keypair)
- LLM-backed AEO drafts — the LLM is the typist, not the
  author; operator reviews every commit before any page
  lands on the AEO surface

If the operator wants to change the boundary, revise
saving point §6 in writing. The boundary is not
negotiated in code.

## How to invoke a persona from another agent

The 5 personas share the funnel as their contract. To
wire a new agent onto the engine, the agent's only
required integration is the funnel module — every
persona reads and writes through it.

```python
from empire_os import funnel

# 1. Register discoveries (any persona can do this).
funnel.transition(backend, prospect_id="p1",
                  to_state=funnel.DISCOVERED,
                  actor="my-new-agent")

# 2. Read the operator's queue via the CEO.
from empire_os import ceo
brief = ceo.build_brief(backend)
for d in brief.decisions:
    print(d.kind, d.target_id, d.priority)
```

The CEO's `decisions` list is the right surface to expose
a new agent's state to the operator without writing to the
AEO surface or the engagement layer.

## Pitfalls

1. **Coverage matrix reads from a filesystem path, not
   the database.** `marketing.coverage_matrix` calls
   `aeo_coverage.build_coverage_matrix(surface_root=...)`.
   When no `surface_root` is given, the matrix uses
   `DEFAULT_PAGES_PER_NICHE` constants (not the
   `si_aeo_pages` table). Test fixtures must seed HTML
   files on disk in a tempdir, not just `si_aeo_pages`
   rows. The integration test in
   `tests/test_funnel_integration.py` patches
   `marketing.coverage_matrix` directly to use a
   hermetic surface_root.

2. **Funnel `occurred_at` is microsecond precision.** Two
   transitions in the same microsecond produce identical
   timestamps and the read+insert is non-atomic. The
   `_sleep_until_after(0.001)` is the cost. Don't refactor
   that out without a test that proves the atomicity.

3. **The marketing agent's draft is operator-reviewed.**
   Even with DSPy configured, the LLM output is a draft.
   The operator still reviews; the renderer still renders
   to a deterministic HTML; the AEO verifier still checks
   the structure. The boundary holds.

4. **The daily brief deliver is a logger by default.**
   Wiring Telegram (or any other channel) requires the
   operator to pass a custom `deliver=` callable to
   `DailyRevenueBriefWorker`. Do not assume the brief
   is delivered to the operator's phone without that wire.

5. **The funnel's `prospect_id` is a string, not an
   integer.** `marketing.register_discovery` uses
   `f"niche:{niche}"` as the prospect_id, so the
   niche-level discovery shares the funnel table with
   per-prospect discoveries. They never collide (a niche
   name never equals a prospect id) but the schema
   accepts both shapes.

## See also

- `hermes-agent-skill-authoring` — how to write this skill
- `plan` — for sequencing the v3 build work
- `test-driven-development` — for the test style used in
  the v3 persona test files
- `requesting-code-review` — for shipping persona changes
- `external-repo-survey` (creative) — for the OSS survey
  pattern (read + report, not port) that backed the v3
  picks for Langfuse, Qdrant, DSPy, etc.
- `popular-web-designs` (creative) — for the design
  vocabulary used in the dashboard's `apps/dashboard/`
  (Linear + glassmorphism + tailwind v4 + Framer Motion)
