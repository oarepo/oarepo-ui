# SPDX-FileCopyrightText: 2025-2026 CESNET z.s.p.o
# SPDX-License-Identifier: MIT

"""Utilities for working with LESS components."""

from __future__ import annotations

import re
from importlib.metadata import entry_points
from pathlib import Path

from flask import current_app
from flask_webpackext import WebpackBundle
from invenio_assets.webpack import WebpackThemeBundle


def enumerate_assets() -> tuple[dict[str, str], list[Path]]:
    """Enumerate asset directories and their generated paths."""
    asset_dirs: list[Path] = []
    aliases: dict[str, str] = {}
    themes = current_app.config["APP_THEME"] or ["semantic-ui"]

    for ep in entry_points(group="invenio_assets.webpack"):
        webpack = ep.load()
        if isinstance(webpack, WebpackThemeBundle):
            for wp_theme_name, wp_theme in webpack.themes.items():
                if wp_theme_name in themes:
                    asset_dirs.append(Path(wp_theme.path))
                    aliases.update(wp_theme.aliases)
        elif isinstance(webpack, WebpackBundle):
            # theme-independent bundle (e.g. invenio-accounts >= 10 altcha widget)
            asset_dirs.append(Path(webpack.path))
            aliases.update(webpack.aliases)
        else:
            raise TypeError(f"Unsupported webpack bundle {ep.value!r}: {type(webpack)!r}")

    return aliases, asset_dirs


# regular expressions for parsing out components
COMPONENT_LIST_RE = re.compile(
    r"""
^
\s*
&        # start of import statement & { import "blah"; }
\s*
{
\s*
(
    @import\s+["'](.*?)["']
    \s*
    ;
)+
\s*
}""",
    re.MULTILINE | re.DOTALL | re.VERBOSE,
)

COMPONENT_RE = re.compile(
    r"""
\s*
@import\s+["'](.*?)["']
\s*
;
\s*
""",
    re.MULTILINE | re.DOTALL | re.VERBOSE,
)
