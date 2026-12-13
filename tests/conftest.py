"""Keep all test execution isolated from the user's application database."""

import os
import tempfile
from pathlib import Path

_test_directory = tempfile.TemporaryDirectory(prefix="vision-tests-")
os.environ["DATABASE_PATH"] = str(Path(_test_directory.name) / "test.sqlite")
