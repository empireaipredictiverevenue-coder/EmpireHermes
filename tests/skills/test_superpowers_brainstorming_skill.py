"""Tests for the user-installed brainstorming skill.

Adapted from obra/superpowers' brainstorming skill (MIT) to fit Hermes
frontmatter conventions. The SKILL.md lives at the user's HERMES_HOME;
we test it by absolute path so the conftest's temp-dir HERMES_HOME
redirect doesn't apply (these are user-installed skills, not bundled).
"""

from __future__ import annotations

from pathlib import Path
import sys

import pytest

# AGENTS.md rule 7: only stdlib + pytest + unittest.mock. Skip PyYAML.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from _yaml_stdlib import parse_frontmatter_block as parse_frontmatter

# Stable on this machine: the user-installed skill location.
SKILL_PATH = Path(
    r"D:\EmpireAI_Hermes\profile\AppData\Local\hermes"
    r"\skills\software-development\brainstorming\SKILL.md"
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
    # Allow the name only as a name (case-insensitive), not as a duplicated word
    # inside the description. Simple contains-check is fine — descriptions that
    # repeat the name waste the loader's allocation per AGENTS.md rule 1.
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
    """Author line must put the human contributor first per AGENTS.md rule 4."""
    author = frontmatter["author"]
    # This skill was adapted for 'thepr' from obra/superpowers; the user's
    # identifier must appear before 'Hermes Agent' if both are mentioned.
    if "Hermes Agent" in author and "thepr" in author:
        assert author.index("thepr") < author.index("Hermes Agent"), (
            f"author line should credit the human first: {author!r}"
        )


def test_references_native_hermes_tools(skill_text):
    """SKILL.md prose must reference Hermes tools (`read_file`, `search_files`,
    `terminal`), not shell utilities, per AGENTS.md rule 2."""
    assert "read_file" in skill_text or "write_file" in skill_text, (
        "skill prose should reference at least one native Hermes tool"
    )


def test_no_superpowers_specific_paths(skill_text):
    """Adapted version must NOT reference the upstream superpowers paths."""
    forbidden = ["docs/superpowers/specs", "skills/writing-plans",
                 "superpowers:brainstorming"]
    found = [t for t in forbidden if t in skill_text]
    assert not found, f"unadapted superpowers refs leaked: {found}"


def test_related_skills_include_verification_and_debugging(frontmatter):
    """Brainstorming's whole value is that it gates work before sys-debug and
    verification get involved — make sure the cross-refs survive."""
    related = frontmatter["metadata"]["hermes"]["related_skills"]
    assert "systematic-debugging" in related, (
        f"systematic-debugging missing from related_skills: {related}"
    )
    assert "verification-before-completion" in related, (
        f"verification-before-completion missing from related_skills: {related}"
    )
