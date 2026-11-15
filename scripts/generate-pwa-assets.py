#!/usr/bin/env python3
"""Back-compat entry point. Icons and splash come from the approved brand source."""

from pathlib import Path
import runpy

runpy.run_path(str(Path(__file__).with_name("generate-icons.py")), run_name="__main__")
