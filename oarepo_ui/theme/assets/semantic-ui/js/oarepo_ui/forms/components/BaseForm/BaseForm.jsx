// SPDX-FileCopyrightText: 2023-2026 CESNET z.s.p.o.
// SPDX-License-Identifier: MIT

import PropTypes from "prop-types";
import { Formik } from "formik";
import { Form } from "semantic-ui-react";

export const BaseForm = ({ formik, onSubmit, children }) => (
  <Formik onSubmit={onSubmit} {...formik}>
    <Form noValidate>{children}</Form>
  </Formik>
);

BaseForm.propTypes = {
  onSubmit: PropTypes.func.isRequired,
  children: PropTypes.any.isRequired,
  // eslint-disable-next-line react/require-default-props
  formik: PropTypes.shape({
    initialValues: PropTypes.object.isRequired,
    validationSchema: PropTypes.object,
    validate: PropTypes.func,
  }),
};
