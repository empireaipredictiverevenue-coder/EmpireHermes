"""Minimal stdlib-only YAML frontmatter reader.

The superpowers-adapted skills use a predictable frontmatter shape:
scalars, lists, and a single one-level-nested dict under ``metadata:``.
This module parses that shape without PyYAML so tests comply with
AGENTS.md rule 7 (stdlib + pytest + unittest.mock only).

Tested against the three installed SKILL.md files — kept narrow on
purpose. Falls back to ``None`` for fields it can't reliably model.
"""
from __future__ import annotations

import re
from typing import Any


def parse_frontmatter(text: str) -> dict[str, Any]:
    """Parse the YAML frontmatter between the leading ``---`` fences.

    Limited to the shape actually used by the installed skills:
    - string scalars (``name: brainstorming``)
    - lists via inline ``[a, b, c]`` or block ``- foo / - bar``
    - nested dicts at exactly one level (``metadata:`` then indented keys,
      including ``hermes:`` indented further with its own scalars/lists)

    Anything more exotic returns a string. Tests assert shape, not full
    YAML fidelity — that's what the upstream loader is for.
    """
    parts = text.split("---", 2)
    if len(parts) < 3:
        raise ValueError("frontmatter must be fenced by --- delimiters")
    raw = parts[1].strip()
    return _parse_block(raw, indent=0)


def parse_frontmatter_block(block: str) -> dict[str, Any]:
    """Parse an already-extracted YAML frontmatter block (no fences).

    Convenience for callers that have split out ``parts[1]`` themselves.
    Equivalent to ``parse_frontmatter`` minus the fence check.
    """
    return _parse_block(block.strip(), indent=0)


def _parse_block(raw: str, indent: int) -> dict[str, Any]:
    out: dict[str, Any] = {}
    lines = raw.splitlines()
    i = 0
    while i < len(lines):
        line = lines[i]
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            i += 1
            continue
        cur_indent = len(line) - len(line.lstrip())
        if cur_indent < indent:
            break
        # key: value or key: with nested block
        m = re.match(r"^(\s*)([^:]+):\s*(.*)$", line)
        if not m:
            i += 1
            continue
        _, key, value = m.groups()
        key = key.strip()
        value = value.strip()
        if value == "":
            # Nested block — collect lines indented strictly more than this key
            child_indent = cur_indent + 2
            block_lines = []
            j = i + 1
            while j < len(lines):
                next_line = lines[j]
                next_stripped = next_line.strip()
                if not next_stripped:
                    j += 1
                    continue
                next_indent = len(next_line) - len(next_line.lstrip())
                if next_indent < child_indent:
                    break
                block_lines.append(next_line[child_indent:])
                j += 1
            child_raw = "\n".join(block_lines)
            if "\n" in child_raw or child_raw.startswith("-"):
                out[key] = _parse_block(child_raw, indent=0) if "\n" in child_raw else _parse_list(child_raw)
            else:
                out[key] = _parse_block(child_raw, indent=0)
            i = j
            continue
        # Inline value
        if value.startswith("[") and value.endswith("]"):
            inner = value[1:-1].strip()
            if inner:
                out[key] = [_strip_quotes(v.strip()) for v in inner.split(",") if v.strip()]
            else:
                out[key] = []
        elif value.startswith('"') and value.endswith('"'):
            out[key] = value[1:-1]
        elif value.startswith("'") and value.endswith("'"):
            out[key] = value[1:-1]
        elif value in ("true", "True"):
            out[key] = True
        elif value in ("false", "False"):
            out[key] = False
        else:
            out[key] = _strip_quotes(value)
        i += 1
    return out


def _parse_list(raw: str) -> list[Any]:
    """Parse a block-style YAML list (each line ``- item``)."""
    out = []
    for line in raw.splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        if stripped.startswith("- "):
            out.append(_strip_quotes(stripped[2:].strip()))
        elif stripped == "-":
            out.append("")
    return out


def _strip_quotes(s: str) -> str:
    s = s.strip()
    if (s.startswith('"') and s.endswith('"')) or (s.startswith("'") and s.endswith("'")):
        return s[1:-1]
    return s
