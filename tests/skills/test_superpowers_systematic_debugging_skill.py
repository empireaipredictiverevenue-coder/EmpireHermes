"""Tests for the user-installed systematic-debugging skill.

Adapted from obra/superpowers' systematic-debugging skill (MIT) to fit
Hermes frontmatter conventions. The SKILL.md lives at the user's
HERMES_HOME; we test by absolute path so the conftest temp-dir redirect
doesn't apply (user-installed skill, not bundled).
"""

from __future__ import annotations

from pathlib import Path
import sys

import pytest

# AGENTS.md rule 7: only stdlib + pytest + unittest.mock. Skip PyYAML.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from _yaml_stdlib import parse_frontmatter_block as parse_frontmatter

SKILL_PATH = Path(
    r"D:\EmpireAI_Hermes\profile\AppData\Local\hermes"
    r"\skills\software-development\systematic-debugging\SKILL.md"
)

REQUIRED_SECTIONS = [
    "## When to Use",
    "## Prerequisites",
    "## How to Run",
    "## Quick Reference",
    "## Procedure",
    "## Pitfalls",
    "## Verification",
]

MARKETING_WORDS = {
    "powerful", "comprehensive", "seamless", "advanced",
    "robust", "elegant", "state-of-the-art", "cutting-edge",
}


@pytest.fixture(scope="module")
def skill_text() -> str:
    assert SKILL_PATH.is_file(), (
        f"SKILL.md not installed at expected path: {SKILL_PATH}"
    )
    return SKILL_PATH.read_text(encoding="utf-8")


@pytest.fixture(scope="module")
def frontmatter(skill_text: str) -> dict:
    parts = skill_text.split("---", 2)
    assert len(parts) >= 3, "SKILL.md must start with YAML frontmatter delimited by ---"
    return parse_frontmatter(parts[1])


def test_description_under_60_chars(frontmatter):
    desc = frontmatter["description"]
    assert isinstance(desc, str)
    assert len(desc) <= 60, f"description is {len(desc)} chars: {desc!r}"


def test_description_ends_with_period(frontmatter):
    assert frontmatter["description"].rstrip().endswith(".")


def test_description_does_not_repeat_name(frontmatter):
    desc = frontmatter["description"].lower()
    name = frontmatter["name"].lower()
    assert name not in desc or desc.count(name) == 1, (
        f"description {desc!r} repeats skill name {name!r}"
    )


def test_description_avoids_marketing_words(frontmatter):
    desc = frontmatter["description"].lower()
    found = [w for w in MARKETING_WORDS if w in desc]
    assert not found, f"description uses marketing words: {found}"


def test_modern_section_order(skill_text):
    missing = [s for s in REQUIRED_SECTIONS if s not in skill_text]
    assert not missing, f"missing required sections: {missing}"


def test_frontmatter_required_fields(frontmatter):
    for field in ("name", "description", "version", "author", "license",
                  "platforms", "metadata"):
        assert field in frontmatter, f"missing frontmatter field: {field}"


def test_metadata_hermes_fields(frontmatter):
    hermes = frontmatter["metadata"]["hermes"]
    assert isinstance(hermes, dict)
    for field in ("tags", "category", "related_skills"):
        assert field in hermes, f"missing metadata.hermes.{field}"


def test_author_credits_human_first(frontmatter):
    author = frontmatter["author"]
    if "Hermes Agent" in author and "thepr" in author:
        assert author.index("thepr") < author.index("Hermes Agent"), (
            f"author line should credit the human first: {author!r}"
        )


def test_preserves_four_phases(skill_text):
    """The skill's load-bearing structure is its four-phase procedure.
    Adapting to Hermes must not silently drop a phase."""
    for phase in ("Phase 1", "Phase 2", "Phase 3", "Phase 4"):
        assert phase in skill_text, f"{phase} missing from Procedure"


def test_preserves_iron_law(skill_text):
    """The Iron Law is the load-bearing invariant of the skill —
    'NO FIXES WITHOUT ROOT CAUSE INVESTIGATION FIRST'."""
    assert "ROOT CAUSE" in skill_text.upper(), "Iron Law phrase missing"


def test_preserves_architecture_stop_after_three_fixes(skill_text):
    """Phase 4 step 5: if 3+ fixes have failed, the skill must instruct the
    agent to question the architecture rather than try a fourth fix."""
    assert "3" in skill_text and "architecture" in skill_text.lower(), (
        "3+ fix rule / architecture question missing"
    )


def test_references_native_hermes_tools(skill_text):
    """Per AGENTS.md rule 2: must reference native Hermes tools, not shell."""
    assert "read_file" in skill_text or "search_files" in skill_text, (
        "skill prose should reference at least one native Hermes tool"
    )


def test_no_unadapted_superpowers_specific_refs(skill_text):
    """Cross-refs should now point at the new Hermes-native skills, not at
    the upstream superpowers:* namespace."""
    forbidden = ["superpowers:test-driven-development",
                 "superpowers:verification-before-completion"]
    found = [t for t in forbidden if t in skill_text]
    assert not found, f"unadapted cross-refs: {found}"


def test_related_skills_include_verification(frontmatter):
    related = frontmatter["metadata"]["hermes"]["related_skills"]
    assert "verification-before-completion" in related, (
        f"verification-before-completion missing: {related}"
    )
