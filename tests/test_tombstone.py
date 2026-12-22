# SPDX-FileCopyrightText: 2026 CESNET z.s.p.o
# SPDX-License-Identifier: MIT

from __future__ import annotations

from http import HTTPStatus
from types import SimpleNamespace

import pytest
from invenio_access.permissions import system_identity
from invenio_rdm_records.services.errors import RecordDeletedException
from invenio_vocabularies.proxies import current_service as vocabulary_service
from invenio_vocabularies.records.api import Vocabulary

from oarepo_ui.resources.records.resource import removal_reason_title


@pytest.fixture(scope="module")
def spam_reason(app):
    vocabulary_service.create_type(system_identity, "removalreasons", "rem")
    vocabulary_service.create(
        system_identity,
        {"id": "spam", "type": "removalreasons", "title": {"en": "Spam"}},
    )
    Vocabulary.index.refresh()
    return "spam"


def deleted_record(*, is_visible: bool) -> dict:
    return {
        "id": "abcde-12345",
        "links": {"self_html": "https://127.0.0.1:5000/simple-model/records/abcde-12345"},
        "tombstone": {
            "removal_reason": {"id": "spam"},
            "note": "e2e",
            "citation_text": "Doe, J. (2026). A record.",
            "is_visible": is_visible,
        },
    }


@pytest.fixture
def rendered(monkeypatch):
    """Capture what the tombstone page is rendered with (the test model has no template)."""
    calls: list[dict] = []
    catalog = SimpleNamespace(render=lambda _macro, **kwargs: calls.append(kwargs) or "tombstone page")
    monkeypatch.setattr(
        "oarepo_ui.resources.records.resource.current_oarepo_ui",
        SimpleNamespace(catalog=catalog),
    )
    return calls


def tombstone_response(resource, monkeypatch, record: dict):
    def get_record(*_args, **_kwargs):
        raise RecordDeletedException(record)

    monkeypatch.setattr(resource, "_get_record", get_record)
    return resource.tombstone(RecordDeletedException(record))


def test_removal_reason_title(app, spam_reason):
    with app.test_request_context():
        assert removal_reason_title(spam_reason) == "Spam"
        # an id that is not in the vocabulary is shown as is
        assert removal_reason_title("not-a-reason") == "not-a-reason"


def test_visible_tombstone_is_gone(app, simple_model_ui_resource, spam_reason, rendered, monkeypatch):
    with app.test_request_context():
        body, status = tombstone_response(simple_model_ui_resource, monkeypatch, deleted_record(is_visible=True))
    assert status == HTTPStatus.GONE
    assert body == "tombstone page"
    assert rendered[0]["tombstone"]["Removal reason"] == "Spam"
    assert rendered[0]["tombstone"]["Note"] == "e2e"


@pytest.mark.parametrize("tombstone", [{}, {"removal_reason": None}])
def test_tombstone_with_missing_data(app, simple_model_ui_resource, rendered, monkeypatch, tombstone):
    # RDM leaves removal_reason out when none was given
    record = {**deleted_record(is_visible=True), "tombstone": {"is_visible": True, **tombstone}}
    with app.test_request_context():
        _body, status = tombstone_response(simple_model_ui_resource, monkeypatch, record)
    assert status == HTTPStatus.GONE
    assert rendered[0]["tombstone"]["Removal reason"] == ""
    assert rendered[0]["tombstone"]["Citation text"] == ""


def test_hidden_tombstone_is_not_found(app, simple_model_ui_resource, spam_reason, rendered, monkeypatch):
    with app.test_request_context():
        _body, status = tombstone_response(simple_model_ui_resource, monkeypatch, deleted_record(is_visible=False))
    assert status == HTTPStatus.NOT_FOUND
    assert rendered == []
