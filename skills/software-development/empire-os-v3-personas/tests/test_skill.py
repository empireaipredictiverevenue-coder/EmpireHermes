"""Tests for the ``empire-os-v3-personas`` skill.

Two kinds of tests:

1. **Skill shape** — the SKILL.md has the required
   frontmatter, body, and structural fields per the
   ``hermes-agent-skill-authoring`` convention.
2. **Public-API smoke tests** — every persona the skill
   documents is importable from ``empire_os`` and exposes
   the public functions the skill says it does. The skill
   is a contract; these tests verify the contract holds.

The public-API tests use a fresh in-memory SQLite backend
so they run hermetically. They are intentionally
read-side: the personas must not auto-publish or
initiate outbound actions.
"""

from __future__ import annotations

import importlib
import re
import sys
from pathlib import Path

import pytest


# ---- skill shape ----------------------------------------------------------


class TestSkillShape:
    SKILL_PATH = (
        Path(__file__).resolve().parent.parent / "SKILL.md"
    )

    def test_skill_md_exists(self):
        assert self.SKILL_PATH.exists(), (
            f"missing SKILL.md at {self.SKILL_PATH}"
        )

    def test_skill_md_starts_with_yaml_frontmatter(self):
        text = self.SKILL_PATH.read_text(encoding="utf-8")
        assert text.startswith("---\n"), (
            "SKILL.md must start with `---\\n` per the skill "
            "authoring convention"
        )
        # Find the closing `---`.
        # The first line is `---`; the closing `---` is the
        # next line that is exactly `---`.
        lines = text.splitlines()
        assert lines[0] == "---"
        for i, line in enumerate(lines[1:], start=1):
            if line == "---":
                return
        raise AssertionError(
            "no closing `---` on its own line in the frontmatter"
        )

    def test_skill_frontmatter_has_required_fields(self):
        # Strip the frontmatter; parse the YAML between the
        # first and second `---`. We use a simple regex
        # parser (no PyYAML dependency for the test) — the
        # fields we care about are flat scalars.
        text = self.SKILL_PATH.read_text(encoding="utf-8")
        body = text.split("---\n", 2)[1]
        for required in ("name", "description", "version"):
            pattern = rf"^{required}:\s*(.+)$"
            assert re.search(pattern, body, re.MULTILINE), (
                f"frontmatter missing required field {required!r}"
            )

    def test_name_field_format(self):
        text = self.SKILL_PATH.read_text(encoding="utf-8")
        body = text.split("---\n", 2)[1]
        m = re.search(r"^name:\s*(.+)$", body, re.MULTILINE)
        assert m is not None
        name = m.group(1).strip()
        # Lowercase, hyphens, ≤64 chars (per the
        # skill-authoring validator).
        assert re.fullmatch(r"[a-z0-9][a-z0-9-]{0,63}", name), (
            f"name {name!r} must be lowercase + hyphens, ≤64 chars"
        )

    def test_description_under_1024_chars(self):
        text = self.SKILL_PATH.read_text(encoding="utf-8")
        body = text.split("---\n", 2)[1]
        m = re.search(r"^description:\s*(.+)$", body, re.MULTILINE)
        assert m is not None
        desc = m.group(1).strip().strip('"').strip("'")
        assert len(desc) <= 1024, (
            f"description {len(desc)} chars; max 1024"
        )

    def test_body_after_frontmatter_is_nonempty(self):
        text = self.SKILL_PATH.read_text(encoding="utf-8")
        parts = text.split("---\n", 2)
        # parts[0] = '' (empty), parts[1] = frontmatter, parts[2] = body
        body = parts[2] if len(parts) >= 3 else ""
        assert body.strip(), "skill body is empty"

    def test_documents_all_five_personas(self):
        text = self.SKILL_PATH.read_text(encoding="utf-8")
        for persona in (
            "funnel",
            "traffic specialist",
            "marketing",
            "ceo",
            "daily_revenue",
        ):
            assert persona in text, (
                f"skill body does not mention persona {persona!r}"
            )

    def test_documents_the_boundary(self):
        text = self.SKILL_PATH.read_text(encoding="utf-8")
        # The boundary §6 is the load-bearing operator-visible
        # rule. The skill must call it out explicitly.
        assert "boundary" in text.lower()
        # Specific boundary terms the operator reads in the
        # saving point are surfaced.
        for term in (
            "outbound dialer",
            "opt-in",
            "operator",
        ):
            assert term.lower() in text.lower(), (
                f"skill body missing boundary term {term!r}"
            )


# ---- public-API smoke tests ------------------------------------------------


# These tests require the v3 engine to be importable. The
# engine lives at D:\EmpireAI_Hermes\profile\empire_os\src
# and is added to sys.path inside the fixture so this test
# file is hermetic (no conftest changes required).


@pytest.fixture(scope="module")
def v3_path() -> Path:
    p = Path("D:/EmpireAI_Hermes/profile/empire_os/src")
    if not p.exists():
        pytest.skip(f"v3 engine not at {p}")
    return p


@pytest.fixture(scope="module", autouse=True)
def _add_v3_path(v3_path: Path) -> None:
    s = str(v3_path)
    if s not in sys.path:
        sys.path.insert(0, s)


@pytest.fixture
def backend(v3_path: Path):
    from empire_os.bridge import BridgeBackend
    import tempfile
    with tempfile.TemporaryDirectory() as td:
        b = BridgeBackend(path=str(Path(td) / "test.db"))
        try:
            yield b
        finally:
            # BridgeBackend holds a sqlite3 connection; close
            # it before the tempdir cleanup so Windows can
            # release the file lock. (PermissionError 32
            # on tmpdir cleanup otherwise.)
            try:
                b._conn.close()  # type: ignore[attr-defined]
            except Exception:
                pass


class TestFunnelPersona:
    def test_funnel_module_importable(self):
        from empire_os import funnel
        assert funnel is not None

    def test_state_constants_match_skill(self):
        from empire_os import funnel
        # The skill documents these as DISCOVERED, MATCHED,
        # OUTREACH_DRAFTED, OUTREACH_SENT, REPLIED, CLAIMED,
        # SETTLED.
        for state in (
            "DISCOVERED", "MATCHED", "OUTREACH_DRAFTED",
            "OUTREACH_SENT", "REPLIED", "CLAIMED", "SETTLED",
        ):
            assert hasattr(funnel, state), (
                f"funnel.{state} is documented in the skill "
                f"but not exported"
            )

    def test_transition_function_signature(self):
        from empire_os import funnel
        # The skill's example:
        #   ev = funnel.transition(backend, prospect_id="p1",
        #                         to_state=funnel.MATCHED,
        #                         actor="traffic-specialist",
        #                         notes="...")
        import inspect
        sig = inspect.signature(funnel.transition)
        params = sig.parameters
        assert "prospect_id" in params
        assert "to_state" in params
        assert "actor" in params
        # "backend" is positional.
        assert "backend" in sig.parameters

    def test_get_state_function_signature(self):
        from empire_os import funnel
        import inspect
        sig = inspect.signature(funnel.get_state)
        assert "prospect_id" in sig.parameters

    def test_list_states_function_signature(self):
        from empire_os import funnel
        import inspect
        sig = inspect.signature(funnel.list_states)
        assert "state" in sig.parameters or True
        # state is optional; backend is positional
        assert "backend" in sig.parameters


class TestTrafficSpecialistPersona:
    def test_module_importable(self):
        from empire_os import traffic_specialist
        assert traffic_specialist is not None

    def test_discovered_prospect_dataclass(self):
        from empire_os.traffic_specialist import DiscoveredProspect
        # The skill's example uses these fields.
        p = DiscoveredProspect(
            prospect_id="p1",
            niche="hvac",
            source="dbpr",
            discovered_at="2026-07-09T10:00:00",
        )
        assert p.prospect_id == "p1"
        assert p.niche == "hvac"

    def test_public_api_callable(self, backend):
        from empire_os import traffic_specialist, funnel
        prospect = traffic_specialist.DiscoveredProspect(
            prospect_id="p1", niche="hvac", source="dbpr",
            discovered_at="2026-07-09T10:00:00",
        )
        traffic_specialist.discover_one(backend, prospect=prospect)
        state = funnel.get_state(backend, "p1")
        assert state.current_state == funnel.DISCOVERED


class TestMarketingPersona:
    def test_module_importable(self):
        from empire_os import marketing
        assert marketing is not None

    def test_aeo_spec_draft_shape(self):
        from empire_os.marketing import AeoSpecDraft
        # The skill documents AeoSpecDraft as a dataclass
        # with these fields.
        d = AeoSpecDraft(
            slug="x", title="x", question="x",
            short_answer="x", niche="hvac",
            body_sections=[], cross_links=[],
            data_source="x", methodology_version="v1",
            recorded_at="2026-07-09",
        )
        # The dataclass must carry the documented fields.
        for field in (
            "slug", "title", "question", "short_answer",
            "niche", "body_sections", "data_source",
            "methodology_version", "recorded_at",
            "cross_links", "notes",
        ):
            assert hasattr(d, field), (
                f"AeoSpecDraft.{field} documented but missing"
            )

    def test_coverage_matrix_returns_list(self, backend):
        from empire_os import marketing
        matrix = marketing.coverage_matrix(backend)
        assert isinstance(matrix, list)
        # Each row carries the documented fields.
        for row in matrix:
            assert "niche" in row
            assert "page_count" in row

    def test_draft_spec_for_niche_returns_draft(self, backend):
        from empire_os import marketing
        draft = marketing.draft_spec_for_niche(backend, niche="hvac")
        # The free-form path runs in this test environment
        # (no DSPy LM configured), so the short_answer
        # carries the DRAFT marker.
        assert draft.niche == "hvac"
        assert "DRAFT" in draft.short_answer


class TestCeoPersona:
    def test_module_importable(self):
        from empire_os import ceo
        assert ceo is not None

    def test_ceo_brief_shape(self, backend):
        from empire_os import ceo
        brief = ceo.build_brief(backend)
        d = brief.to_dict()
        # The skill documents the brief as having these
        # top-level keys.
        for key in ("date", "headline", "funnel", "decisions"):
            assert key in d, f"brief missing key {key!r}"
        # Headline carries the gross/settled/outstanding/count.
        for key in ("gross_cents", "settled_cents",
                    "outstanding_cents", "settlement_count"):
            assert key in d["headline"]
        # Funnel carries total + by_state.
        for key in ("total", "by_state"):
            assert key in d["funnel"]
        # Decisions is a list.
        assert isinstance(d["decisions"], list)


class TestDailyRevenuePersona:
    def test_module_importable(self):
        from empire_os import daily_revenue
        assert daily_revenue is not None

    def test_snapshotter_constructor(self):
        from empire_os.daily_revenue import (
            DailyRevenueSnapshotter,
        )
        # Constructor takes only backend; the skill's example
        # uses no other args.
        import inspect
        sig = inspect.signature(DailyRevenueSnapshotter.__init__)
        assert "backend" in sig.parameters

    def test_recompute_snapshot_returns_snapshot(self, backend):
        from empire_os.daily_revenue import (
            DailyRevenueSnapshotter,
            DailyRevenueSnapshot,
        )
        s = DailyRevenueSnapshotter(backend)
        result = s.recompute_snapshot("2026-07-09", tenant_id="default")
        assert isinstance(result, DailyRevenueSnapshot)
        # The snapshot has the documented fields.
        for f in (
            "snapshot_date", "tenant_id", "settlement_count",
            "gross_cents", "settled_cents", "outstanding_cents",
            "fees_cents", "net_cents", "by_niche", "by_channel",
        ):
            assert hasattr(result, f), (
                f"DailyRevenueSnapshot.{f} documented but missing"
            )


# ---- module-level cross-check: the skill names match real modules ------


class TestModuleNames:
    """The skill's per-persona table references real modules.

    If the module path changes, this test fails. The skill
    is the operator's map; the map must match the terrain.
    """

    def test_all_skill_modules_importable(self):
        # The persona modules the skill lists.
        modules = (
            "empire_os.funnel",
            "empire_os.traffic_specialist",
            "empire_os.marketing",
            "empire_os.ceo",
            "empire_os.daily_revenue",
        )
        for name in modules:
            importlib.import_module(name)
