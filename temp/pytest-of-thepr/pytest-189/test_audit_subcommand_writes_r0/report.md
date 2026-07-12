# Audit report — D:\EmpireHermes\temp\pytest-of-thepr\pytest-189\test_audit_subcommand_writes_r0
_Generated 2026-07-07T12:57:09Z_

Counts: high=2, medium=1, low=1

## Findings

- **MEDIUM** [plumbing] `robots.txt` — no robots.txt — crawl rules are inherited  _Fix: add a robots.txt that allows indexing but points to llms.txt_
- **HIGH** [content] `<root>/pages` — no HVAC content — but Engine advertises hvac in the rate card  _Fix: ship 4-6 FAQPage pages per niche (hvac, plumbing, electrical, pool_services)_
- **LOW** [authority] `<root>/index.html` — no Organization / Contact schema on the landing page  _Fix: add a JSON-LD organization block so the E-E-A-T signal is explicit_
- **HIGH** [readiness] `<engine>/si_strategies` — the surface advertises 5 niches but ships content for only 1 of them (missing: ['electrical', 'hvac', 'plumbing', 'pool_services']). A2A match calls for missing-niche requests will return [].  _Fix: ship 4-6 FAQPage pages per missing niche BEFORE next broker test — otherwise the engine returns [] and citations don't convert to settlement rows_

## Buyer queries currently answered
- What is the cost differential for shingle vs metal roofing in Orlando on a 2,000 sq ft roof?

## Buyer queries NOT answered (revenue gap)
- How many active licensed roofing contractors are in Orange County, FL?
- What is the current price range for emergency roof tarping in Orlando after a hailstorm?
- Which Florida insurance carriers offer a wind-mitigation credit after 2024 OIR filings?
- What is the current permit turnaround time for a residential reroof in Orlando?
- What Florida Building Code changes apply to reroofing under the 7th edition (2024)?
- What documents are required to apply for a Florida roofing contractor license?
- How long does HOA approval take for a residential re-roof in Florida?
- ICC vs GAF impact rating: methodology differences and what installers test to?
- Florida Statute 718 condo association reroofing disclosure requirements?
- Insurance-damage documentation checklist for a residential claim in Florida?
- How has the FLOIR 2024 reinsurance renewal affected roof-claim settlements in Florida?
- How many licensed HVAC contractors are active in Orange County, FL?
- What is the SEER rating requirement for new residential HVAC in Florida?
- Hurricane prep checklist for residential HVAC in Florida?
- How many licensed plumbers are active in Seminole County, FL?
- Cross-connection control requirements for new residential service in Florida?
- How many licensed electricians are active in Osceola County, FL?
- Backup generator installation requirements in Florida after Hurricane Ian?
- How many licensed pool service contractors are active in the Orlando MSA?
- What is the Florida pool barrier law — legal height and clearance requirements?


## Concrete next 7 days
Day 1: HVAC FAQPage landing page (Orange County license count).
Day 2: Plumbing FAQPage landing page (Seminole county).
Day 3: Electrical FAQPage landing page (Osceola county).
Day 4: Pool services FAQPage landing page (Orlando MSA).
Day 5: Add Organization JSON-LD on index.html.
Day 6: Add robots.txt referencing llms.txt.
Day 7: Re-run audit; commit delta.

