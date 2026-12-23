# SPDX-FileCopyrightText: 2025-2026 CESNET z.s.p.o
# SPDX-License-Identifier: MIT

from __future__ import annotations

import json

from invenio_config.default import ALLOWED_HTML_ATTRS, ALLOWED_HTML_TAGS

from tests.util import _clean_unstable_fields


def test_deposit_edit(
    app,
    location,
    record_service,
    logged_client,
    users,
    draft_factory,
    extra_entry_points,
):
    draft = draft_factory(users[0].identity)

    with logged_client(users[0]).get(f"/simple-model/uploads/{draft['id']}") as resp:
        assert resp.status_code == 200
        assert "Link" in resp.headers

        response = json.loads(resp.text)
        mode = response.pop("mode", None)
        _clean_unstable_fields(response)

        expected_keys = {
            "theme",
            "forms_config",
            "searchbar_config",
            "record",
            "community",
            "community_ui",
            "community_use_jinja_header",
            "files",
            "preselectedCommunity",
            "files_locked",
            "extra_context",
            "ui_links",
            "permissions",
            "webpack_entry",
        }

        expected_permissions = {
            "can_delete_draft": True,
            "can_manage": True,
            "can_manage_files": True,
            "can_manage_record_access": True,
        }
        assert mode == "edit"
        assert set(response.keys()) >= expected_keys
        # Example: check a few key fields
        forms_config = response["forms_config"]
        assert forms_config["allowedHtmlTags"] == ALLOWED_HTML_TAGS
        assert forms_config["allowedHtmlAttrs"] == ALLOWED_HTML_ATTRS
        assert forms_config["current_locale"] == "en"
        assert forms_config["allowEmptyFiles"] is True
        assert forms_config["updateUrl"].endswith(f"/api/simple-model/{draft['id']}/draft")
        # Fresh draft: the bucket is unlocked, so files are not locked. Exposed via
        # the files_locked render kwarg (deposits-record-locked-files hidden input),
        # not inside forms_config.
        assert response["files_locked"] is False

        record = response["record"]
        assert record["id"] == draft["id"]
        assert "ui" in record
        assert "links" in record

        ui = response["record"].pop("ui")
        assert "created_date_l10n_full" in ui
        assert "created_date_l10n_long" in ui
        assert "created_date_l10n_medium" in ui
        assert "created_date_l10n_short" in ui
        assert "updated_date_l10n_full" in ui
        assert "updated_date_l10n_long" in ui
        assert "updated_date_l10n_medium" in ui
        assert "updated_date_l10n_short" in ui

        files = response.pop("files")
        assert files is not None
        assert not files["enabled"]
        assert isinstance(response["permissions"], dict)

        for key, value in expected_permissions.items():
            assert response["permissions"].get(key) == value


def test_deposit_edit_without_community(app, record_service, logged_client, users, draft_factory, extra_entry_points):
    """Test that no community is preselected for a draft that does not belong to one."""
    draft = draft_factory(users[0].identity)

    with logged_client(users[0]).get(f"/simple-model/uploads/{draft['id']}") as resp:
        assert resp.status_code == 200
        response = json.loads(resp.text)

        assert response["community"] is None
        assert response["community_ui"] is None
        assert response["preselectedCommunity"] is None


def test_deposit_edit_with_community(
    app, record_service, logged_client, draft_factory, extra_entry_points, community, community_owner
):
    """Test that preselectedCommunity is set for a draft which belongs to a community."""
    draft = draft_factory(community_owner.identity)
    # a draft gets a community through a community-submission review, which is what the
    # edit page reads (expanded.parent.review.receiver)
    record_service.review.update(
        community_owner.identity,
        draft["id"],
        {"receiver": {"community": str(community.id)}, "type": "community-submission"},
    )

    with logged_client(community_owner).get(f"/simple-model/uploads/{draft['id']}") as resp:
        assert resp.status_code == 200
        response = json.loads(resp.text)

        # Check that community data is present
        assert response["community"] is not None
        assert response["community_ui"] is not None
        assert response["preselectedCommunity"] is not None

        # Check that preselectedCommunity matches community_ui
        assert response["preselectedCommunity"] == response["community_ui"]

        # Check community metadata
        assert response["community_ui"]["slug"] == community.slug
