# Copyright 2026 Google LLC
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

"""Publishes each page's Markdown at the URL of its source file.

The llmstxt plugin writes a page's Markdown next to its HTML, so
``runtime/api-server.md`` becomes ``runtime/api-server/index.md``. This hook
copies that file to ``runtime/api-server.md``, mirroring ``docs/``, and leaves
the original in place for llms.txt and existing links. Pages under
``api-reference/`` are generated HTML and are skipped.
"""

from __future__ import annotations

import logging
import shutil
from pathlib import Path

from mkdocs.plugins import event_priority

log = logging.getLogger("mkdocs.hooks.markdown_urls")

SKIP_PREFIXES = ("api-reference/",)
# The home page is assembled from includes and has no Markdown view button.
SKIP_PAGES = {"index.md"}

_pages: list[tuple[str, str]] = []


def _is_skipped(src_uri: str) -> bool:
    return src_uri in SKIP_PAGES or src_uri.startswith(SKIP_PREFIXES)


def on_pre_build(config) -> None:
    """Resets per-build state so it cannot leak across ``mkdocs serve`` rebuilds."""
    _pages.clear()


def on_page_context(context, page, config, nav):
    if page.file.src_uri.endswith(".md") and not _is_skipped(page.file.src_uri):
        _pages.append((page.file.src_uri, page.file.dest_uri))
    return context


# Run after llmstxt's on_post_build, which writes the files copied here.
@event_priority(-100)
def on_post_build(config) -> None:
    site_dir = Path(config.site_dir)
    missing = []
    for src_uri, dest_uri in _pages:
        generated = (site_dir / dest_uri).with_suffix(".md")
        if not generated.is_file():
            missing.append(src_uri)
            continue
        target = site_dir / src_uri
        if target != generated:
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(generated, target)
    if missing:
        # A warning fails `mkdocs build --strict` in CI, so a page left out of
        # the llmstxt sections cannot ship with a dead "View as Markdown" link.
        log.warning(
            "No Markdown generated for %d page(s); add them to the llmstxt "
            "sections in mkdocs.yml: %s",
            len(missing),
            ", ".join(sorted(missing)),
        )
