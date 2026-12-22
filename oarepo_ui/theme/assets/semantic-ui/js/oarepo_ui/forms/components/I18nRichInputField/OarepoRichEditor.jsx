// SPDX-FileCopyrightText: 2024-2026 CESNET z.s.p.o.
// SPDX-License-Identifier: MIT

import React from "react";
import { RichEditor } from "react-invenio-forms";
import { useFormikContext, getIn } from "formik";
import { useSanitizeInput } from "../../hooks";
import PropTypes from "prop-types";

export const toolBar =
  "blocks | bold italic | bullist numlist | outdent indent | undo redo";

export const OarepoRichEditor = ({ fieldPath, editorConfig = {} }) => {
  const { sanitizeInput, validEditorTags } = useSanitizeInput();

  const { values, setFieldValue, setFieldTouched } = useFormikContext();
  const fieldValue = getIn(values, fieldPath, "");
  return (
    <RichEditor
      initialValue={fieldValue}
      // the default is an empty string, which clears the editor on a re-render
      inputValue={null}
      optimized
      onBlur={(event, editor) => {
        const cleanedContent = sanitizeInput(editor.getContent());
        setFieldValue(fieldPath, cleanedContent);
        setFieldTouched(fieldPath, true);
      }}
      editorConfig={{
        valid_elements: validEditorTags,
        toolbar: toolBar,
        ...editorConfig,
      }}
    />
  );
};

OarepoRichEditor.propTypes = {
  fieldPath: PropTypes.string.isRequired,
  // eslint-disable-next-line react/require-default-props
  editorConfig: PropTypes.object,
};
