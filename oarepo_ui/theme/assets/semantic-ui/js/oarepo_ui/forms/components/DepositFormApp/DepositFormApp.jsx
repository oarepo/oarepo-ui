// SPDX-FileCopyrightText: 2025-2026 CESNET z.s.p.o.
// SPDX-License-Identifier: MIT

import React, { Component } from "react";
import {
  FormConfigProvider,
  FieldDataProvider,
  InitialRecordProvider,
} from "../../contexts";
import { Container } from "semantic-ui-react";
import { BrowserRouter as Router } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { buildUID } from "react-searchkit";
import Overridable, {
  OverridableContext,
  overrideStore,
} from "react-overridable";
import { BaseFormLayout } from "../BaseFormLayout";
import { Provider } from "react-redux";
import {
  RDMDepositApiClient,
  RDMDepositFileApiClient,
} from "@js/invenio_rdm_records/src/deposit/api/DepositApiClient";
import { RDMDepositRecordSerializer } from "@js/invenio_rdm_records/src/deposit/api/DepositRecordSerializer";
import { RDMDepositDraftsService } from "@js/invenio_rdm_records/src/deposit/api/DepositDraftsService";
import { RDMDepositFilesService } from "@js/invenio_rdm_records/src/deposit/api/DepositFilesService";
import { DepositService } from "@js/invenio_rdm_records/src/deposit/api/DepositService";
import { RDMUploadProgressNotifier } from "@js/invenio_rdm_records/src/deposit//components/UploadProgressNotifier";
import { configureStore } from "../../store";
import PropTypes from "prop-types";
import { depositReducer as oarepoDepositReducer } from "../../state/deposit/reducers";
import { severityChecksConfig } from "@js/invenio_app_rdm/deposit/config";
import { DepositBootstrap } from "@js/invenio_rdm_records/src/deposit/api/DepositBootstrap";

const queryClient = new QueryClient();

export class DepositFormApp extends Component {
  constructor(props) {
    super(props);
    this.overridableIdPrefix = props.config.overridableIdPrefix;
    this.sections = props.sections || [];
    const recordSerializer = props.recordSerializer
      ? props.recordSerializer
      : new RDMDepositRecordSerializer(
          props.config.default_locale,
          props.config.custom_fields.vocabularies
        );

    const apiHeaders = props.apiHeaders
      ? props.apiHeaders
      : {
          "vnd+json": {
            "Content-Type": "application/json",
            Accept: "application/vnd.inveniordm.v1+json",
          },
        };

    const additionalApiConfig = { headers: apiHeaders };

    const severityChecks = props.severityChecks ?? severityChecksConfig;

    const apiClient =
      props.apiClient ||
      new RDMDepositApiClient(
        additionalApiConfig,
        props.config.createUrl,
        recordSerializer
      );

    const fileApiClient =
      props.fileApiClient ||
      new RDMDepositFileApiClient(
        additionalApiConfig,
        props.config.default_transfer_type,
        props.config.enabled_transfer_types
      );

    const draftsService =
      props.draftsService || new RDMDepositDraftsService(apiClient);

    const filesService =
      props.filesService ||
      new RDMDepositFilesService(
        fileApiClient,
        props.config.fileUploadConcurrency
      );

    props.config.severityChecks = severityChecks;

    const service =
      props.depositService || new DepositService(draftsService, filesService);
    const appConfig = props.appConfig || {
      config: props.config,
      record: recordSerializer.deserialize(props.record),
      preselectedCommunity: props.preselectedCommunity,
      files: props.files,
      apiClient: apiClient,
      fileApiClient: fileApiClient,
      service: service,
      permissions: props.permissions,
      recordSerializer: recordSerializer,
    };

    this.config = props.config;
    this.initialRecordContextValue = { initialRecord: props.record };

    if (props?.record?.errors && props?.record?.errors.length > 0) {
      appConfig.errors = recordSerializer.deserializeErrors(
        props.record.errors
      );
    }

    const depositReducer = props.depositReducer || oarepoDepositReducer;
    const filesReducer = props.filesReducer || undefined;

    this.store = props.configureStore
      ? props.configureStore(appConfig)
      : configureStore(appConfig, depositReducer, filesReducer);

    const progressNotifier = new RDMUploadProgressNotifier(this.store.dispatch);
    filesService.setProgressNotifier(progressNotifier);

    this.overridableContextValue = {
      ...props.componentOverrides,
      ...overrideStore.getAll(),
    };
  }

  render() {
    const {
      ContainerComponent = null,
      record,
      preselectedCommunity,
      files,
      permissions,
      filesLocked,
      recordRestrictionGracePeriod,
      allowRecordRestriction,
      recordDeletion,
      groupsEnabled,
      allowEmptyFiles,
      useUppy,
      fileModification,
      sections,
      useWizardForm,
      formTitle,
    } = this.props;

    const Wrapper = ContainerComponent || React.Fragment;
    return (
      <Wrapper>
        <Provider store={this.store}>
          <QueryClientProvider client={queryClient}>
            <Router>
              <OverridableContext.Provider value={this.overridableContextValue}>
                <FormConfigProvider
                  value={{
                    config: this.config,
                    overridableIdPrefix: this.overridableIdPrefix,
                    record,
                    preselectedCommunity,
                    files,
                    permissions,
                    filesLocked,
                    recordRestrictionGracePeriod,
                    allowRecordRestriction,
                    recordDeletion,
                    groupsEnabled,
                    allowEmptyFiles,
                    useUppy,
                    fileModification,
                    formTitle,
                  }}
                >
                  <InitialRecordProvider value={this.initialRecordContextValue}>
                    <FieldDataProvider>
                      <Overridable
                        id={buildUID(
                          this.overridableIdPrefix,
                          "FormApp.layout"
                        )}
                      >
                        <Container className="rel-mt-1">
                          <DepositBootstrap>
                            <BaseFormLayout
                              sections={sections}
                              record={record}
                              useWizardForm={useWizardForm}
                            />
                          </DepositBootstrap>
                        </Container>
                      </Overridable>
                    </FieldDataProvider>
                  </InitialRecordProvider>
                </FormConfigProvider>
              </OverridableContext.Provider>
            </Router>
          </QueryClientProvider>
        </Provider>
      </Wrapper>
    );
  }
}

DepositFormApp.propTypes = {
  config: PropTypes.object.isRequired,
  record: PropTypes.object.isRequired,
  preselectedCommunity: PropTypes.object,
  files: PropTypes.object,
  permissions: PropTypes.object,
  filesLocked: PropTypes.bool,
  recordRestrictionGracePeriod: PropTypes.number.isRequired,
  allowRecordRestriction: PropTypes.bool.isRequired,
  recordDeletion: PropTypes.object.isRequired,
  groupsEnabled: PropTypes.bool.isRequired,
  allowEmptyFiles: PropTypes.bool,
  useUppy: PropTypes.bool,
  fileModification: PropTypes.object,
  /* eslint-disable react/require-default-props */
  severityChecks: PropTypes.object,
  sections: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      includesPaths: PropTypes.array,
      saveOnTabChange: PropTypes.oneOfType([PropTypes.bool, PropTypes.func]),
      sectionCompletion: PropTypes.func,
      sectionCompletionThreshold: PropTypes.number,
      /** `boolean | ({ formikValues, reduxState, record, initialRecord }) => boolean` - when truthy, the section is not rendered at all. */
      hidden: PropTypes.oneOfType([PropTypes.bool, PropTypes.func]),
      /** `boolean | ({ formikValues, reduxState, record, initialRecord }) => boolean` - when truthy, the section component gets `readOnly: true` and decides for itself what read-only looks like; the form disables nothing. */
      readOnly: PropTypes.oneOfType([PropTypes.bool, PropTypes.func]),
      /** (formik, reduxState) => boolean — when truthy on the active section, tab navigation is blocked. */
      lockTabChange: PropTypes.func,
      /** component({ record, formConfig, activeStep, next, back, initialRecord, readOnly }) => ReactNode */
      component: PropTypes.func.isRequired,
    })
  ),
  apiHeaders: PropTypes.object,
  errors: PropTypes.arrayOf(PropTypes.object),
  apiClient: PropTypes.object,
  fileApiClient: PropTypes.object,
  draftsService: PropTypes.object,
  filesService: PropTypes.object,
  depositService: PropTypes.object,
  recordSerializer: PropTypes.object,
  appConfig: PropTypes.object,
  configureStore: PropTypes.func,
  depositReducer: PropTypes.func,
  filesReducer: PropTypes.func,
  ContainerComponent: PropTypes.elementType,
  componentOverrides: PropTypes.object,
  useWizardForm: PropTypes.bool,
  formTitle: PropTypes.string,
};

DepositFormApp.defaultProps = {
  useWizardForm: false,
};
