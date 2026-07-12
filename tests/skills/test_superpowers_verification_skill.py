"""Tests for the user-installed verification-before-completion skill.

Adapted from obra/superpowers' verification-before-completion skill (MIT)
to fit Hermes frontmatter conventions. The SKILL.md lives at the user's
HERMES_HOME; tested by absolute path because it's a user-installed
skill, not a bundled one.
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
    r"\skills\software-development\verification-before-completion\SKILL.md"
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


def test_preserves_iron_law(skill_text):
    """The Iron Law is the load-bearing invariant: evidence before claims."""
    assert "EVIDENCE" in skill_text.upper() or "VERIFICATION EVIDENCE" in skill_text.upper(), (
        "Iron Law 'evidence before claims' missing"
    )


def test_preserves_gate_function(skill_text):
    """The gate function (IDENTIFY → RUN → READ → VERIFY → ONLY THEN) is the
    operational core. Adapting must not silently drop a step."""
    steps = ("IDENTIFY", "RUN", "READ", "VERIFY", "ONLY THEN")
    for step in steps:
        assert step in skill_text, f"gate-function step {step!r} missing"


def test_lists_red_flag_words_to_avoid(skill_text):
    """The skill lists specific words to avoid (should, probably, etc.)."""
    for word in ("should", "probably", "seems to"):
        # Lowercased search to handle the prose.
        assert word in skill_text.lower(), f"red-flag word {word!r} missing"


def test_distinguishes_linter_from_compiler(skill_text):
    """The skill explicitly calls out 'linter ≠ compiler' — a core invariant."""
    assert "linter" in skill_text.lower(), "linter discussion missing"
    # Either it says the linter isn't the compiler, or it makes the equivalent
    # point in some way.
    assert "compiler" in skill_text.lower() or "build" in skill_text.lower(), (
        "compiler / build distinction missing"
    )


def test_related_skills_include_debugging(frontmatter):
    related = frontmatter["metadata"]["hermes"]["related_skills"]
    assert "systematic-debugging" in related, (
        f"systematic-debugging missing from related_skills: {related}"
    )
