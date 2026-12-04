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

"""Publishes setup.md as raw Markdown at the site root (/setup.md).

MkDocs compiles Markdown files under docs/ to HTML, so setup.md lives at the
repo root and is copied into site_dir after the build for coding agents to fetch
directly.
"""

from __future__ import annotations

import shutil
from pathlib import Path

from mkdocs.exceptions import PluginError


def on_post_build(config) -> None:
    """Copies setup.md to the built site root."""
    source = Path(config.config_file_path).parent / "setup.md"
    if not source.is_file():
        raise PluginError(f"Expected {source} to exist.")
    shutil.copyfile(source, Path(config["site_dir"]) / "setup.md")
