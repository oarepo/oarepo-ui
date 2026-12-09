// SPDX-FileCopyrightText: 2026 CESNET z.s.p.o.
// SPDX-License-Identifier: MIT

import { Grid } from "semantic-ui-react";
import { useSelector } from "react-redux";
import Overridable from "react-overridable";
import { buildUID } from "react-searchkit";
import { ShareDraftButton } from "@js/invenio_app_rdm/deposit/ShareDraftButton";
import {
  SaveButton,
  PreviewButton,
  DeleteButton,
} from "@js/invenio_rdm_records";
import { useInitialRecord, useFormConfig } from "../../hooks";
import { PublishButton } from "../PublishButton";

export const TabFormActions = () => {
  const record = useSelector((state) => state.deposit.record);
  const { overridableIdPrefix, permissions, groupsEnabled } = useFormConfig();
  const { initialRecord } = useInitialRecord();

  return (
    <Grid.Row
      data-testid="tab-form-actions-row"
      className="form-actions-row"
    >
      <Overridable
        id={buildUID(overridableIdPrefix, "TabForm.DeleteButton")}
        permissions={permissions}
      >
        {permissions?.can_delete_draft && record?.id && (
          <DeleteButton />
        )}
      </Overridable>
      <Overridable
        id={buildUID(overridableIdPrefix, "TabForm.ShareDraftButton")}
        permissions={permissions}
        groupsEnabled={groupsEnabled}
        initialRecord={initialRecord}
      >
        <div className="share-draft-button-container">
          {(initialRecord.is_draft === null ||
            permissions.can_manage) && (
            <ShareDraftButton
              record={initialRecord}
              permissions={permissions}
              groupsEnabled={groupsEnabled}
            />
          )}
        </div>
      </Overridable>
      <Overridable
        id={buildUID(overridableIdPrefix, "TabForm.PreviewButton")}
      >
        <PreviewButton />
      </Overridable>
      <Overridable
        id={buildUID(overridableIdPrefix, "TabForm.SaveButton")}
      >
        <SaveButton />
      </Overridable>
      <Overridable
        id={buildUID(overridableIdPrefix, "TabForm.PublishButton")}
        record={initialRecord}
      >
        {/* Wrap in a div because the upstream @js/invenio_rdm_records PublishButton has `fluid` hard-coded in some variants. */}
        <div className="publish-button-container">
          <PublishButton record={initialRecord} />
        </div>
      </Overridable>
    </Grid.Row>
  );
};

export default TabFormActions;
