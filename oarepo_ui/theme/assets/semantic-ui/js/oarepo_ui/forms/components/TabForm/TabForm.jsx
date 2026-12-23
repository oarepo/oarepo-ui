// SPDX-FileCopyrightText: 2026 CESNET z.s.p.o.
// SPDX-License-Identifier: MIT

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import PropTypes from "prop-types";
import { i18next } from "@translations/oarepo_ui/i18next";
import { Grid, Header, Message, Transition } from "semantic-ui-react";
import { useDispatch, useSelector, shallowEqual } from "react-redux";
import { save } from "@js/invenio_rdm_records/src/deposit/state/actions/deposit";
import {
  useDepositFormAction,
  useFormConfig,
  useInitialRecord,
} from "../../hooks";
import { ShareDraftButton } from "@js/invenio_app_rdm/deposit/ShareDraftButton";
import { FormTabsProvider, FormFeedbackProvider } from "../../contexts";
import { FormTabs } from "../FormTabs";
import { FormSteps } from "../FormSteps";
import { TabContent } from "../TabContent";
import Overridable from "react-overridable";
import { buildUID } from "react-searchkit";
import {
  SaveButton,
  PreviewButton,
  DeleteButton,
} from "@js/invenio_rdm_records";
import { PublishButton } from "../PublishButton";
import { useFormikContext } from "formik";
import { resolveVisibleSections, resolveActiveSectionKey } from "../../util";

export const TabForm = ({ sections = [] }) => {
  const dispatch = useDispatch();
  const record = useSelector((state) => state.deposit.record);
  const actionState = useSelector((state) => state.deposit.actionState);
  const [feedbackDismissed, setFeedbackDismissed] = useState(false);
  useEffect(() => {
    setFeedbackDismissed(false);
  }, [actionState]);
  const formFeedbackContextValue = useMemo(
    () => ({
      dismissed: feedbackDismissed,
      setDismissed: setFeedbackDismissed,
    }),
    [feedbackDismissed]
  );
  const saveAction = useCallback(
    (values, params) => dispatch(save(values, params)),
    [dispatch]
  );

  const { overridableIdPrefix, permissions, formTitle, groupsEnabled } =
    useFormConfig();
  const { initialRecord } = useInitialRecord();
  const formik = useFormikContext();
  const { dirty, values } = formik;
  const reduxState = useSelector((state) => state);

  // Sections can be hidden dynamically.
  // Everything downstream as the tab menu, the step bar, the rendered content, the
  // error panel and next/back - receives this filtered list, so `activeStep`
  // always indexes into the visible sections and never into a hidden one.
  // We also compute if the given section is `readOnly`, this behaviour is used and explained in `TabContent.jsx`.
  const previousVisibleSectionsRef = useRef([]);
  const visibleSections = useMemo(() => {
    const next = resolveVisibleSections(sections, {
      formikValues: values,
      reduxState,
      record,
      initialRecord,
    });

    const previous = previousVisibleSectionsRef.current;
    const anyChange =
      next.length === previous.length &&
      next.every((section, i) => shallowEqual(section, previous[i]));

    if (!anyChange) {
      previousVisibleSectionsRef.current = next;
    }

    return previousVisibleSectionsRef.current;
  }, [sections, values, reduxState, record, initialRecord]);

  const sectionKeys = useMemo(
    () => visibleSections.map((s) => s.key),
    [visibleSections]
  );
  const sectionKeysRef = useRef(sectionKeys);
  useEffect(() => {
    sectionKeysRef.current = sectionKeys;
  }, [sectionKeys]);

  // The section the user is looking at is tracked by key, never by position.
  const [trackedSection, setTrackedSection] = useState(() => {
    // `?tab=` only sets the key once; writing the URL back is left to a single effect below.
    const params = new URLSearchParams(window.location.search);
    return params.get("tab") ?? sections[0]?.key ?? null;
  });
  const [contentVisible, setContentVisible] = useState(true);
  // pending step is the step you are switching to. The issue is that when you switch from tabs that both contain
  // a component that is wrapped in dnd provider, the cleanup functionality does not work well, and then
  // you get HTML5 backend error (that you cannot have two html5 backends). The solution is to fully unmount the content
  // the transition is just to make this less janky
  const [pendingSection, setPendingSection] = useState(null);

  const { handleAction: handleSave } = useDepositFormAction({
    action: saveAction,
  });

  // The tracked section can be hidden right now: its `hidden` predicate may have
  // flipped while the user was reading it, the save triggered by a tab change may
  // have flipped a record-based one, or `?tab=` may name a section that is not
  // reachable. Resolve it to a visible one during this render.
  const activeKey = resolveActiveSectionKey(
    sections,
    visibleSections,
    trackedSection
  );
  if (activeKey !== trackedSection) {
    setTrackedSection(activeKey);
  }
  const activeStep = Math.max(sectionKeys.indexOf(activeKey), 0);

  // Recompute on every redux action AND on every render (so formik changes flow through).
  // Result is a boolean, so referential identity is stable and re-renders are minimal.
  const tabsLocked = useSelector(
    (state) => !!visibleSections[activeStep]?.lockTabChange?.(formik, state)
  );

  const handleSetStep = useCallback(
    (index) => {
      // index into the visible sections, the list the tab menu was built from
      const key = sectionKeys[index];
      if (key === undefined) {
        return;
      }
      if (key === activeKey && pendingSection === null) {
        return;
      }
      if (tabsLocked) {
        return;
      }
      const currentSection = visibleSections[activeStep];
      // certain inputs in the form, like the file uploader or community selector, don't actually update the formik state on change, so we trigger a save when changing tabs if there are unsaved changes or if the current section requires it
      // mainly meant for files section and potentially communities. All the other inputs write to formik.
      const shouldSaveOnTabChange =
        typeof currentSection?.saveOnTabChange === "function"
          ? currentSection.saveOnTabChange({
              formikValues: values,
              reduxState,
              dirty,
              activeStep,
            })
          : currentSection?.saveOnTabChange;
      if (dirty || shouldSaveOnTabChange) {
        handleSave();
      }
      setPendingSection(key);
      setContentVisible(false);
    },
    [
      sectionKeys,
      handleSave,
      dirty,
      visibleSections,
      activeStep,
      activeKey,
      pendingSection,
      tabsLocked,
      values,
      reduxState,
    ]
  );

  const commitPendingStep = useCallback(() => {
    if (pendingSection !== null) {
      setTrackedSection(pendingSection);
      setPendingSection(null);
    }
    setContentVisible(true);
  }, [pendingSection]);

  // Single writer of ?tab=: it always names the section that is on screen, after
  // a tab change as well as after the active section was hidden and resolved to
  // its closest visible neighbour.
  useEffect(() => {
    if (!activeKey) return;
    const url = new URL(window.location);
    const params = new URLSearchParams(url.search);
    if (params.get("tab") === activeKey) return;

    params.set("tab", activeKey);
    url.search = params.toString();
    window.history.replaceState({}, "", url);
  }, [activeKey, sectionKeys]);

  useEffect(() => {
    if (visibleSections.length === 0) return;
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get("tab");
      if (sectionKeysRef.current.includes(tab)) setTrackedSection(tab);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [visibleSections.length]);

  const next = useCallback(() => {
    if (activeStep < visibleSections.length - 1) {
      handleSetStep(activeStep + 1);
    }
  }, [activeStep, visibleSections.length, handleSetStep]);

  const back = useCallback(() => {
    if (activeStep > 0) {
      handleSetStep(activeStep - 1);
    }
  }, [activeStep, handleSetStep]);

  const formTabContextValue = useMemo(
    () => ({
      activeStep,
      activeKey,
      setActiveStep: handleSetStep,
      next,
      back,
    }),
    [activeStep, activeKey, handleSetStep, next, back]
  );
  if (sections.length === 0) {
    return (
      <Message data-testid="tab-form-no-sections">
        <Message.Header>{i18next.t("No sections defined")}</Message.Header>
        <p>
          {i18next.t(
            "Please provide at least one section to render the TabForm."
          )}
        </p>
      </Message>
    );
  } else if (visibleSections.length === 0) {
    return (
      <Message data-testid="tab-form-no-visible-sections">
        <Message.Header>{i18next.t("No sections visible")}</Message.Header>
        <p>
          {i18next.t(
            "All sections are hidden, at least one section should be visible to render the TabForm."
          )}
        </p>
      </Message>
    );
  }
  return (
    <FormTabsProvider value={formTabContextValue}>
      <FormFeedbackProvider value={formFeedbackContextValue}>
        <Grid stackable className="tab-form container" data-testid="tab-form">
          {/* Mobile/Tablet: horizontal steps on top */}

          <Grid.Row
            className="mobile tablet only"
            centered
            data-testid="tab-form-steps-row"
          >
            <Grid.Column className="steps-container" width={16}>
              <Overridable
                id={buildUID(overridableIdPrefix, "TabForm.steps")}
                activeStep={activeStep}
                sections={visibleSections}
                onTabChange={handleSetStep}
                tabsLocked={tabsLocked}
              >
                <FormSteps
                  activeStep={activeStep}
                  sections={visibleSections}
                  onTabChange={handleSetStep}
                  tabsLocked={tabsLocked}
                />
              </Overridable>
            </Grid.Column>
          </Grid.Row>

          <Grid.Row>
            {/* Desktop: vertical tabs on left */}
            <Overridable
              id={buildUID(overridableIdPrefix, "TabForm.tabs")}
              activeStep={activeStep}
              sections={visibleSections}
              onTabChange={handleSetStep}
              tabsLocked={tabsLocked}
            >
              <Grid.Column
                className="computer only form-tabs-column"
                width={5}
                data-testid="tab-form-tabs-column"
              >
                {formTitle && (
                  <Overridable
                    id={buildUID(overridableIdPrefix, "TabForm.formTitle")}
                    formTitle={formTitle}
                  >
                    <Header as="h1" className="form-title">
                      {formTitle}
                    </Header>
                  </Overridable>
                )}
                <FormTabs
                  activeStep={activeStep}
                  sections={visibleSections}
                  onTabChange={handleSetStep}
                  tabsLocked={tabsLocked}
                />
                <Overridable
                  id={buildUID(
                    overridableIdPrefix,
                    "TabForm.FormMetadataSummary"
                  )}
                  record={record}
                  activeStep={activeStep}
                  sections={visibleSections}
                  onTabChange={handleSetStep}
                />
              </Grid.Column>
            </Overridable>

            {/* Content: full width on mobile/tablet, 11 cols on desktop */}
            <Overridable
              id={buildUID(overridableIdPrefix, "TabForm.content")}
              activeStep={activeStep}
              sections={visibleSections}
              next={next}
              back={back}
            >
              <Grid.Column
                computer={11}
                tablet={16}
                mobile={16}
                className="tab-content-column pl-0 pr-0"
                data-testid="tab-form-content-column"
              >
                <Transition
                  visible={contentVisible}
                  animation="fade"
                  duration={100}
                  onHide={commitPendingStep}
                  unmountOnHide
                >
                  <div>
                    <TabContent
                      activeStep={activeStep}
                      sections={visibleSections}
                      next={next}
                      back={back}
                    />
                  </div>
                </Transition>
              </Grid.Column>
            </Overridable>
          </Grid.Row>
          <Overridable id={buildUID(overridableIdPrefix, "TabForm.actions")}>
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
          </Overridable>
        </Grid>
      </FormFeedbackProvider>
    </FormTabsProvider>
  );
};

TabForm.propTypes = {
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
};

export default TabForm;
