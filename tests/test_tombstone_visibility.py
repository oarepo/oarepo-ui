# SPDX-FileCopyrightText: 2026 CESNET z.s.p.o
# SPDX-License-Identifier: MIT

from __future__ import annotations

from unittest.mock import Mock

import pytest
from invenio_rdm_records.services.errors import RecordDeletedException

from oarepo_ui.resources.records import resource as resource_module
from oarepo_ui.resources.records.resource import RecordsUIResource


@pytest.mark.parametrize(
    ("visibility", "body", "status"),
    [
        ({"is_visible": True}, "tombstone page", 410),
        ({}, "tombstone page", 410),  # RDM treats a missing flag as visible
        ({"is_visible": False}, "not found page", 404),
    ],
)
def test_tombstone_follows_visibility(monkeypatch, visibility, body, status):
    ui = Mock()
    ui.catalog.render.return_value = "tombstone page"
    monkeypatch.setattr(resource_module, "current_oarepo_ui", ui)
    monkeypatch.setattr(resource_module, "not_found_error", lambda _error: ("not found page", 404))
    tombstone = {"removal_reason": {"id": "spam"}, "citation_text": "Doe, 2026", **visibility}
    error = RecordDeletedException({"id": "abc", "tombstone": tombstone})
    resource = Mock()
    resource._get_record.side_effect = error

    assert RecordsUIResource.tombstone(resource, error) == (body, status)
