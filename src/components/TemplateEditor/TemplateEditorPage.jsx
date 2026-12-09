"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import useTemplatePrint from "./hooks/useTemplatePrint";
import TemplateDetails from "./components/TemplateDetails";
import EditorToolbar from "./components/EditorToolbar";
import PreviewPanel from "./components/PreviewPanel";
import TemplatePrintTarget from "./components/TemplatePrintTarget";
import PreviewDataEditor from "./components/PreviewDataEditor";
import PreviewJsonEditor from "./components/PreviewJsonEditor";
import SvgElementList from "./components/SvgElementList";
import SvgAttributeDetails from "./components/SvgAttributeDetails";
import SvgAttributeFooter from "./components/SvgAttributeFooter";
import SideTabs from "./components/SideTabs";
import SvgPlayground from "./components/SvgPlayground";
import useSvgPlayground from "./hooks/useSvgPlayground";
import useSvgAttributes from "./hooks/useSvgAttributes";
import usePreviewData from "./hooks/usePreviewData";
import useSvgPreview from "./hooks/useSvgPreview";
import useTemplatePersistence from "./hooks/useTemplatePersistence";
import useTemplateEditor from "./hooks/useTemplateEditor";
import { API_ERROR_DISPLAY, API_SAVE_DISPLAY } from "@/config/appConfig";

const EMPTY_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="208" height="343" viewBox="0 0 208 343">
  <rect width="208" height="343" fill="#ffffff"/>
  <text id="fname" x="104" y="170" text-anchor="middle" font-family="Arial" font-size="18">Sample Name</text>
</svg>`;

export default function TemplateEditorPage({ id }) {
  const router = useRouter();
  const isEdit = Boolean(id);

  // Adapts react-router's navigate(path, { replace }) signature used by
  // useTemplatePersistence to Next.js's router.push/replace.
  const navigate = (path, options) => {
    if (options?.replace) router.replace(path);
    else router.push(path);
  };

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [frontSvg, setFrontSvg] = useState(EMPTY_SVG);
  const [backSvg, setBackSvg] = useState("");
  const [appliedSvg, setAppliedSvg] = useState({ front: EMPTY_SVG, back: "" });
  const [side, setSide] = useState("front");
  const [editorMode, setEditorMode] = useState("svg");
  const [previewJson, setPreviewJson] = useState("");
  const [previewEditorView, setPreviewEditorView] = useState("attributes");

  // The playground is created below (it needs `side`), but persistence needs to
  // reach into it at save time. A ref breaks that cycle without reordering the
  // hooks.
  const playgroundRef = useRef(null);
  const resolvePendingSvg = useCallback(
    () => playgroundRef.current?.getPendingSvg() ?? null,
    [],
  );

  const { loading, saving, error, savedMessage, save } = useTemplatePersistence(
    {
      id,
      isEdit,
      navigate,
      name,
      description,
      frontSvg,
      backSvg,
      side,
      resolvePendingSvg,
      setName,
      setDescription,
      setFrontSvg,
      setBackSvg,
      setAppliedSvg,
    },
  );

  const currentSvg = side === "front" ? frontSvg : backSvg;
  const setCurrentSvg = side === "front" ? setFrontSvg : setBackSvg;

  const playground = useSvgPlayground({
    currentSvg,
    setCurrentSvg,
    // The playground is the editor in SVG Editor mode, so it is always on.
    open: true,
    side,
  });

  playgroundRef.current = playground;

  const { svgFieldSchema, previewData, updatePreviewField } = usePreviewData({
    currentSvg,
    previewJson,
    setPreviewJson,
  });

  const {
    config: SVG_ATTRIBUTE_EDITOR_CONFIG,
    selectedAttributeId,
    setSelectedAttributeId,
    categoryFilter,
    setCategoryFilter,
    attributeFilter,
    setAttributeFilter,
    svgAttributeElements,
    availableCategories,
    visibleSvgAttributeElements,
    selectedAttributeElement,
    attributeGroups,
    allowedAttributes,
    updateSvgAttribute,
    hasUnappliedAttributeChanges,
    applyAttributeChanges,
    discardAttributeChanges,
  } = useSvgAttributes({
    currentSvg,
    setCurrentSvg,
    side,
    appliedSvg,
    setAppliedSvg,
    previewData,
    setPreviewJson,
  });

  const handleTextareaChange = (event) => {
    const value = event.target.value;
    setCurrentSvg(value);
  };

  const { handleSideChange, handleModeChange } = useTemplateEditor({
    setSide,
    setEditorMode,
  });

  const preview = useSvgPreview({
    currentSvg,
    previewJson,
    previewEditorView,
    previewData,
  });

  const previewSrc = preview.src;

  const { printContentRef, printSvgSrc, printError, handlePrint } =
    useTemplatePrint({
      name,
      side,
      currentSvg,
      previewEditorView,
      previewJson,
      previewData,
    });

  if (loading) return <p className="app-muted">Loading template...</p>;

  return (
    <div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          marginBottom: 20,
        }}
      >
        <button
          type="button"
          className="btn"
          disabled={saving}
          onClick={() => router.push("/templates")}
        >
          ← Back
        </button>
        <h2
          style={{ margin: 0, fontFamily: "var(--k-serif)", fontWeight: 600 }}
        >
          {isEdit ? "Edit Template" : "New Template"}
        </h2>
      </div>

      {API_ERROR_DISPLAY.inline && error && (
        <div style={styles.error}>{error}</div>
      )}

      {API_SAVE_DISPLAY.inline && savedMessage && (
        <div style={styles.success}>{savedMessage}</div>
      )}
      {printError && <div style={styles.error}>{printError}</div>}

      <TemplatePrintTarget
        printContentRef={printContentRef}
        printSvgSrc={printSvgSrc}
        side={side}
      />

      <form onSubmit={save}>
        <TemplateDetails
          name={name}
          description={description}
          saving={saving}
          onNameChange={setName}
          onDescriptionChange={setDescription}
          styles={styles}
        />

        <section style={styles.section}>
          <EditorToolbar
            editorMode={editorMode}
            previewEditorView={previewEditorView}
            saving={saving}
            loading={loading}
            currentSvg={currentSvg}
            previewError={preview.error}
            onModeChange={handleModeChange}
            onPreviewEditorViewChange={setPreviewEditorView}
            onPrint={handlePrint}
            onCancel={() => router.push("/templates")}
            styles={styles}
          />
          <div>
            {editorMode === "svg" && (
              <div>
                <SideTabs
                  side={side}
                  frontSvg={frontSvg}
                  backSvg={backSvg}
                  saving={saving}
                  onSideChange={handleSideChange}
                  styles={styles}
                />

                <div style={styles.playgroundPanel}>
                  <SvgPlayground
                    source={playground.source}
                    sourceEdited={playground.sourceEdited}
                    elements={playground.elements}
                    selected={playground.selected}
                    selectedRef={playground.selectedRef}
                    values={playground.values}
                    canvas={playground.canvas}
                    pathSegments={playground.pathSegments}
                    pathPoints={playground.pathPoints}
                    transformParts={playground.transformParts}
                    textToggles={playground.textToggles}
                    textAnchors={playground.textAnchors}
                    textSpacing={playground.textSpacing}
                    moveBox={playground.moveBox}
                    previewSrc={playground.previewSrc}
                    previewError={playground.previewError}
                    saving={saving}
                    side={side}
                    onUpdatePathValue={playground.updatePathValue}
                    onMovePathPoint={playground.movePathPoint}
                    onDeletePathSegment={playground.deletePathSegment}
                    onUpdateTransformPart={playground.updateTransformPart}
                    onDragBy={playground.dragSelectedBy}
                    onSelect={playground.setSelectedRef}
                    onUpdateAttribute={playground.updateAttribute}
                    onUpdateElementId={playground.updateElementId}
                    onUpdateTextContent={playground.updateTextContent}
                    onUploadImage={playground.uploadImage}
                    onSourceChange={playground.onSourceChange}
                    onResetSelected={playground.resetSelected}
                    onReset={playground.resetShape}
                    onCopy={playground.copyMarkup}
                    onApply={playground.applyToTemplate}
                    styles={styles}
                  />
                </div>
              </div>
            )}

            {editorMode === "text" && (
              <div>
                {preview.error && (
                  <div style={styles.previewError}>{preview.error}</div>
                )}
                <div style={styles.editorGrid}>
                  <div
                    style={
                      previewEditorView === "attributes"
                        ? styles.attributeLeftColumn
                        : undefined
                    }
                  >
                    <div style={styles.editorTitle}>
                      {previewEditorView === "svg"
                        ? side === "front"
                          ? "Front SVG Source"
                          : "Back SVG Source"
                        : previewEditorView === "json"
                          ? "Preview Data (JSON)"
                          : previewEditorView === "attributes"
                            ? "Template Attributes"
                            : "Preview Data"}
                    </div>
                    {previewEditorView === "svg" ? (
                      <textarea
                        disabled={saving}
                        value={currentSvg}
                        onChange={handleTextareaChange}
                        placeholder={`Paste or edit the ${side} SVG here...`}
                        spellCheck="false"
                        style={styles.sourceTextarea}
                      />
                    ) : previewEditorView === "json" ? (
                      <PreviewJsonEditor
                        value={previewJson}
                        fallbackValue={previewData}
                        saving={saving}
                        onChange={setPreviewJson}
                        styles={styles}
                      />
                    ) : previewEditorView === "attributes" ? (
                      <div style={styles.attributeEditor}>
                        <SvgElementList
                          elements={visibleSvgAttributeElements}
                          selectedElementId={selectedAttributeElement?.id || ""}
                          saving={saving}
                          onSelect={setSelectedAttributeId}
                          styles={styles}
                        />
                        <SvgAttributeDetails
                          element={selectedAttributeElement}
                          allowedAttributes={allowedAttributes}
                          saving={saving}
                          categoryAttribute={
                            SVG_ATTRIBUTE_EDITOR_CONFIG.categoryAttribute
                          }
                          defaultCategory={
                            SVG_ATTRIBUTE_EDITOR_CONFIG.defaultCategory
                          }
                          onUpdate={updateSvgAttribute}
                          styles={styles}
                        />
                      </div>
                    ) : (
                      <PreviewDataEditor
                        fields={svgFieldSchema}
                        previewData={previewData}
                        saving={saving}
                        side={side}
                        onUpdateField={updatePreviewField}
                        styles={styles}
                      />
                    )}
                    {previewEditorView === "attributes" && (
                      <div style={styles.attributeFooter}>
                        <SvgAttributeFooter
                          svgAttributeElements={svgAttributeElements}
                          availableCategories={availableCategories}
                          categoryFilter={categoryFilter}
                          setCategoryFilter={setCategoryFilter}
                          attributeFilter={attributeFilter}
                          setAttributeFilter={setAttributeFilter}
                          attributeGroups={attributeGroups}
                          showDataCategoryFilter={
                            SVG_ATTRIBUTE_EDITOR_CONFIG.showDataCategoryFilter
                          }
                          showAttributeFilter={
                            SVG_ATTRIBUTE_EDITOR_CONFIG.showAttributeFilter
                          }
                          styles={styles}
                        />
                        <div style={styles.attributeFooterActions}>
                          <button
                            type="button"
                            className="btn"
                            disabled={saving || !hasUnappliedAttributeChanges}
                            title="Discard uncommitted attribute edits and restore the last applied baseline."
                            onClick={discardAttributeChanges}
                          >
                            Discard Changes
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary"
                            disabled={saving || !hasUnappliedAttributeChanges}
                            title="Apply these edits to the in-memory working SVG. Use Save to write them to the database."
                            onClick={applyAttributeChanges}
                          >
                            Apply Changes
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  <PreviewPanel
                    previewEditorView={previewEditorView}
                    previewSrc={previewSrc}
                    previewError={preview.error}
                    side={side}
                    styles={styles}
                  />
                </div>
              </div>
            )}
          </div>
        </section>
      </form>
    </div>
  );
}

const styles = {
  section: {
    border: "1px solid var(--k-border-soft)",
    borderRadius: "var(--k-radius)",
    background: "var(--k-panel)",
    padding: 14,
    marginBottom: 14,
  },
  detailsSection: {
    border: "1px solid var(--k-border-soft)",
    borderRadius: "var(--k-radius)",
    background: "var(--k-panel)",
    padding: "8px 14px 12px",
    marginBottom: 14,
  },
  sectionHeading: {
    margin: "2px 0 10px",
    fontSize: 16,
    fontFamily: "var(--k-serif)",
    fontWeight: 600,
    color: "var(--k-text)",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(240px, 1fr))",
    gap: 16,
  },
  input: {
    display: "block",
    width: "100%",
    boxSizing: "border-box",
    marginTop: 6,
    padding: "9px 10px",
    fontSize: 14,
    fontFamily: "inherit",
    borderRadius: "var(--k-radius)",
    border: "1px solid var(--k-border-soft)",
    background: "var(--k-panel-solid)",
    color: "var(--k-text)",
  },
  tabs: { display: "flex", gap: 8, marginBottom: 0 },
  toolbar: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 14,
    padding: 8,
    background: "var(--k-panel)",
    border: "1px solid var(--k-border-soft)",
    borderRadius: "var(--k-radius)",
    color: "var(--k-text)",
  },
  toolbarSpacer: { flex: 1 },
  sideTabBar: {
    display: "flex",
    gap: 6,
    marginBottom: 14,
    borderBottom: "1px solid var(--k-border-soft)",
  },
  sideTab: {
    padding: "10px 24px",
    border: "1px solid transparent",
    borderBottom: "2px solid transparent",
    borderRadius: 0,
    background: "transparent",
    color: "var(--k-text-dim)",
    fontWeight: 600,
    cursor: "pointer",
    marginBottom: -1,
  },
  sideTabActive: {
    padding: "10px 24px",
    border: "1px solid transparent",
    borderBottom: "2px solid var(--k-accent-bright)",
    borderRadius: 0,
    background: "transparent",
    color: "var(--k-text)",
    fontWeight: 600,
    cursor: "pointer",
    marginBottom: -1,
  },
  editorGrid: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
    gap: 12,
    alignItems: "stretch",
  },
  sourceTextarea: {
    width: "100%",
    height: 420,
    boxSizing: "border-box",
    resize: "vertical",
    padding: 10,
    fontFamily: "Consolas, monospace",
    fontSize: 12,
    whiteSpace: "pre",
    borderRadius: "var(--k-radius)",
    border: "1px solid var(--k-border-soft)",
    background: "var(--k-panel-solid)",
    color: "var(--k-text)",
  },
  viewSelect: {
    padding: "8px 10px",
    minWidth: 210,
    maxWidth: "100%",
    border: "1px solid var(--k-border-soft)",
    borderRadius: "var(--k-radius)",
    background: "var(--k-panel-solid)",
    color: "var(--k-text)",
    fontFamily: "inherit",
  },
  previewForm: {
    height: 420,
    overflowY: "auto",
    border: "1px solid var(--k-border-soft)",
    borderRadius: "var(--k-radius)",
    background: "var(--k-panel)",
    padding: 12,
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    gap: 12,
  },
  fieldRow: { display: "flex", flexDirection: "column", gap: 5 },
  fieldLabel: { fontWeight: 600, fontSize: 13, color: "var(--k-text)" },
  fieldInput: {
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    padding: "8px 9px",
    fontSize: 13,
    fontFamily: "inherit",
    borderRadius: "var(--k-radius)",
    border: "1px solid var(--k-border-soft)",
    background: "var(--k-panel-solid)",
    color: "var(--k-text)",
  },
  imageField: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 8,
  },
  fileInput: {
    width: "100%",
    minWidth: 0,
    fontSize: 13,
    color: "var(--k-text-dim)",
  },
  barcodeFields: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) minmax(130px, 0.8fr)",
    gap: 8,
  },
  attributeLeftColumn: {
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
  },
  attributeEditor: {
    height: 420,
    overflow: "hidden",
    border: "1px solid var(--k-border-soft)",
    borderRadius: "var(--k-radius)",
    display: "grid",
    gridTemplateColumns: "minmax(130px, 0.8fr) minmax(0, 1.6fr)",
  },
  attributePreviewColumn: {
    display: "flex",
    flexDirection: "column",
    minHeight: 470,
    minWidth: 0,
  },
  attributePreview: {
    flex: 1,
    minHeight: 420,
    border: "1px solid var(--k-border-soft)",
    background: "#e9edf2",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "auto",
    padding: 12,
    boxSizing: "border-box",
  },
  attributeElementList: {
    overflowY: "auto",
    padding: 10,
    borderRight: "1px solid var(--k-border-soft)",
    background: "var(--k-panel)",
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },
  attributeElement: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 3,
    padding: "8px",
    textAlign: "left",
    borderRadius: "var(--k-radius)",
    border: "1px solid var(--k-border-soft)",
    background: "var(--k-panel-solid)",
    color: "var(--k-text)",
    cursor: "pointer",
  },
  attributeElementActive: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 3,
    padding: "8px",
    textAlign: "left",
    borderRadius: "var(--k-radius)",
    border: "1px solid var(--k-accent)",
    background: "var(--k-accent-glow-strong)",
    color: "var(--k-text)",
    cursor: "pointer",
  },
  attributeElementInactive: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 3,
    padding: "8px",
    textAlign: "left",
    borderRadius: "var(--k-radius)",
    border: "1px solid var(--k-border-soft)",
    background: "var(--k-panel)",
    color: "var(--k-text-faint)",
    cursor: "pointer",
  },
  attributeElementInactiveActive: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 3,
    padding: "8px",
    textAlign: "left",
    borderRadius: "var(--k-radius)",
    border: "1px solid var(--k-accent-deep)",
    background: "var(--k-accent-glow)",
    color: "var(--k-text-dim)",
    cursor: "pointer",
  },
  attributeDetails: {
    overflowY: "auto",
    padding: 10,
    display: "flex",
    flexDirection: "column",
    gap: 10,
    color: "var(--k-text)",
  },
  attributeDetailsHeading: {
    fontWeight: 700,
    paddingBottom: 8,
    borderBottom: "1px solid var(--k-border-soft)",
    color: "var(--k-text)",
  },
  attributeField: {
    display: "grid",
    gridTemplateColumns: "minmax(120px, 1fr) minmax(0, 1fr)",
    alignItems: "center",
    gap: 10,
    fontSize: 13,
    color: "var(--k-text-dim)",
  },
  attributeFooter: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginTop: 8,
    padding: "8px 10px",
    border: "1px solid var(--k-border-soft)",
    borderRadius: "var(--k-radius)",
    background: "var(--k-panel)",
    minHeight: 44,
    boxSizing: "border-box",
  },
  attributeFilters: {
    display: "flex",
    flexWrap: "wrap",
    gap: 12,
    alignItems: "center",
    color: "var(--k-text-dim)",
  },
  filterDropdown: { position: "relative", minWidth: 150, fontSize: 12 },
  filterOptions: {
    position: "absolute",
    zIndex: 5,
    left: 0,
    bottom: "100%",
    minWidth: 190,
    padding: 8,
    background: "var(--k-panel-solid)",
    border: "1px solid var(--k-border-soft)",
    borderRadius: "var(--k-radius)",
    boxShadow: "0 18px 48px rgba(0, 0, 0, 0.34)",
    color: "var(--k-text)",
  },
  filterOption: {
    display: "flex",
    alignItems: "center",
    gap: 5,
    padding: "4px 0",
    whiteSpace: "nowrap",
  },
  attributeFooterActions: {
    display: "flex",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 8,
    marginLeft: "auto",
  },
  fieldHint: { margin: 0, color: "var(--k-text-faint)", fontSize: 13 },
  editorTitle: {
    fontWeight: 700,
    marginBottom: 6,
    color: "var(--k-text)",
  },
  preview: {
    minHeight: 420,
    border: "1px solid var(--k-border-soft)",
    background: "#e9edf2",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "auto",
    padding: 12,
    boxSizing: "border-box",
    borderRadius: "var(--k-radius)",
  },
  previewImage: { maxWidth: "100%", maxHeight: 390, objectFit: "contain" },
  secondaryButton: { padding: "10px 18px", cursor: "pointer" },
  primaryButton: { padding: "10px 18px", cursor: "pointer" },
  error: {
    color: "var(--k-err)",
    background: "rgba(248, 113, 113, 0.14)",
    border: "1px solid rgba(248, 113, 113, 0.35)",
    borderRadius: "var(--k-radius)",
    padding: 10,
    marginBottom: 16,
  },
  success: {
    color: "var(--k-ok)",
    background: "rgba(74, 222, 128, 0.14)",
    border: "1px solid rgba(74, 222, 128, 0.35)",
    borderRadius: "var(--k-radius)",
    padding: 10,
    marginBottom: 16,
  },

  // --- SVG Playground -----------------------------------------------------

  playgroundPanel: {
    padding: 14,
    marginBottom: 14,
    border: "1px solid var(--k-border-soft)",
    borderRadius: "var(--k-radius)",
    background: "var(--k-panel)",
    boxSizing: "border-box",
  },
  playgroundHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 8,
    color: "var(--k-text)",
  },

  // Three columns of one fixed-height row: element list, controls, preview.
  // The height lives on the grid track so each column's scroll area has a
  // definite size to resolve against instead of growing to its content.
  playgroundGrid3: {
    display: "grid",
    gridTemplateColumns:
      "minmax(150px, 0.7fr) minmax(0, 1.3fr) minmax(200px, 0.9fr)",
    gap: 16,
    gridTemplateRows: "520px",
    alignItems: "stretch",
    marginTop: 10,
  },
  playgroundListColumn: {
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
    minHeight: 0,
  },
  playgroundList: {
    flex: 1,
    minHeight: 0,
    overflowY: "auto",
    overflowX: "hidden",
    padding: 8,
    border: "1px solid var(--k-border-soft)",
    borderRadius: "var(--k-radius)",
    background: "var(--k-panel)",
    display: "block",
    boxSizing: "border-box",
  },
  playgroundControlsColumn: {
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
    minHeight: 0,
  },
  playgroundControls: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
    flex: 1,
    minHeight: 0,
    overflowY: "auto",
    padding: 12,
    border: "1px solid var(--k-border-soft)",
    borderRadius: "var(--k-radius)",
    background: "var(--k-panel)",
    boxSizing: "border-box",
  },
  playgroundPreviewColumn: {
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
    minHeight: 0,
  },
  playgroundPreview: {
    flex: 1,
    minHeight: 0,
    border: "1px solid var(--k-border-soft)",
    borderRadius: "var(--k-radius)",
    background: "#e9edf2",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "auto",
    padding: 12,
    boxSizing: "border-box",
  },
  // Separate from previewImage, which other panels share with a fixed cap:
  // here the badge should grow to fill the taller playground column.
  playgroundPreviewImage: {
    maxWidth: "100%",
    maxHeight: "100%",
    objectFit: "contain",
  },
  // Fixed-height footer slot under every column, so the bordered boxes above
  // them all end on the same line whether or not a column has a footer.
  playgroundColumnFooter: {
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
    height: 42,
    flexShrink: 0,
  },
  playgroundColumnFooterCaption: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    height: 42,
    flexShrink: 0,
    fontSize: 12,
    textAlign: "center",
    color: "var(--k-text-faint)",
  },

  // --- Element list ---
  playgroundLayerSection: {
    border: "1px solid var(--k-border-soft)",
    borderRadius: "var(--k-radius)",
    background: "var(--k-panel-solid)",
    overflow: "hidden",
    marginBottom: 6,
  },
  playgroundLayerName: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "6px 9px",
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: "0.05em",
    textTransform: "uppercase",
    color: "var(--k-text)",
    background: "var(--k-accent-glow)",
    cursor: "pointer",
    userSelect: "none",
  },
  playgroundLayerCount: {
    marginLeft: "auto",
    minWidth: 18,
    padding: "1px 6px",
    borderRadius: 10,
    fontSize: 10,
    fontWeight: 700,
    textAlign: "center",
    color: "var(--k-text-dim)",
    background: "var(--k-panel)",
    border: "1px solid var(--k-border-soft)",
  },
  playgroundLayerItems: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
    padding: "6px 7px 7px",
    borderTop: "1px solid var(--k-border-soft)",
  },
  playgroundCaret: {
    width: 10,
    flexShrink: 0,
    fontSize: 9,
    color: "var(--k-text-dim)",
  },
  playgroundItem: {
    display: "flex",
    alignItems: "baseline",
    gap: 8,
    width: "100%",
    padding: "5px 8px",
    textAlign: "left",
    borderRadius: "var(--k-radius)",
    border: "1px solid transparent",
    background: "transparent",
    color: "var(--k-text-dim)",
    cursor: "pointer",
  },
  playgroundItemActive: {
    display: "flex",
    alignItems: "baseline",
    gap: 8,
    width: "100%",
    padding: "5px 8px",
    textAlign: "left",
    borderRadius: "var(--k-radius)",
    border: "1px solid var(--k-accent)",
    background: "var(--k-accent-glow-strong)",
    color: "var(--k-text)",
    fontWeight: 600,
    cursor: "pointer",
  },
  playgroundItemLabel: {
    flex: 1,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: 13,
  },
  playgroundTagHint: {
    flexShrink: 0,
    fontFamily: "Consolas, monospace",
    fontSize: 10,
    color: "var(--k-text-faint)",
  },

  // --- Control rows ---
  playgroundRow: {
    display: "grid",
    gridTemplateColumns: "minmax(96px, 120px) minmax(0, 1fr) 76px",
    alignItems: "center",
    gap: 10,
    // Rows keep their natural height inside the scrolling column rather than
    // compressing until the controls overlap.
    flexShrink: 0,
    fontSize: 13,
    color: "var(--k-text-dim)",
  },
  playgroundLabel: { color: "var(--k-text-dim)" },
  playgroundSlider: {
    width: "100%",
    minWidth: 0,
    accentColor: "var(--k-accent)",
  },
  playgroundNumber: {
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    padding: "6px 8px",
    fontSize: 13,
    fontFamily: "inherit",
    borderRadius: "var(--k-radius)",
    border: "1px solid var(--k-border-soft)",
    background: "var(--k-panel-solid)",
    color: "var(--k-text)",
  },
  playgroundSwatchRow: {
    gridColumn: "2 / span 2",
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
  },
  playgroundInlineLabel: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    fontSize: 13,
    color: "var(--k-text-dim)",
  },
  playgroundSwatch: {
    width: 44,
    height: 26,
    padding: 0,
    cursor: "pointer",
    borderRadius: "var(--k-radius)",
    border: "1px solid var(--k-border-soft)",
    background: "var(--k-panel-solid)",
  },
  playgroundSampleText: {
    gridColumn: "2 / span 2",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    padding: "7px 9px",
    fontSize: 13,
    fontFamily: "inherit",
    borderRadius: "var(--k-radius)",
    border: "1px solid var(--k-accent)",
    background: "var(--k-panel-solid)",
    color: "var(--k-text)",
  },
  playgroundSelect: {
    gridColumn: "2 / span 2",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    padding: "7px 9px",
    fontSize: 13,
    fontFamily: "inherit",
    borderRadius: "var(--k-radius)",
    border: "1px solid var(--k-border-soft)",
    background: "var(--k-panel-solid)",
    color: "var(--k-text)",
    cursor: "pointer",
  },
  textToggle: {
    minWidth: 30,
    padding: "4px 9px",
    fontSize: 13,
    borderRadius: "var(--k-radius)",
    border: "1px solid var(--k-border-soft)",
    background: "var(--k-panel-solid)",
    color: "var(--k-text-dim)",
    cursor: "pointer",
  },
  textToggleOn: {
    minWidth: 30,
    padding: "4px 9px",
    fontSize: 13,
    borderRadius: "var(--k-radius)",
    border: "1px solid var(--k-accent)",
    background: "var(--k-accent-glow-strong)",
    color: "var(--k-text)",
    cursor: "pointer",
  },
  playgroundUploadRow: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    padding: 10,
    borderRadius: "var(--k-radius)",
    border: "1px dashed var(--k-border-soft)",
    background: "var(--k-panel-solid)",
  },
  playgroundUploadMeta: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
  },
  playgroundThumb: {
    maxWidth: 110,
    maxHeight: 70,
    objectFit: "contain",
    borderRadius: 4,
    border: "1px solid var(--k-border-soft)",
    background: "#e9edf2",
  },

  // --- Collapsible control groups (Attributes / Path points / Transform) ---
  playgroundGroup: {
    // flexShrink: 0 is what makes the column scroll. As a flex item the group
    // would otherwise be squashed to fit the column and clip its own content
    // against `overflow: hidden`, so nothing ever overflows and no scrollbar
    // appears. Keeping its natural height pushes the overflow up to the
    // scrolling parent instead.
    flexShrink: 0,
    borderRadius: "var(--k-radius)",
    border: "1px solid var(--k-border-soft)",
    background: "var(--k-panel-solid)",
    overflow: "hidden",
  },
  playgroundGroupHeader: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "6px 9px",
    background: "var(--k-accent-glow)",
    cursor: "pointer",
    userSelect: "none",
  },
  playgroundGroupTitle: {
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: "0.05em",
    textTransform: "uppercase",
    color: "var(--k-text)",
  },
  playgroundGroupHint: {
    flex: 1,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    textAlign: "right",
    fontFamily: "Consolas, monospace",
    fontSize: 11,
    fontWeight: 400,
    textTransform: "none",
    letterSpacing: 0,
    color: "var(--k-text-faint)",
  },
  playgroundGroupAction: { marginLeft: "auto", display: "flex" },
  // The header already separates the group from its controls, so the body
  // needs no indent or rule of its own.
  playgroundGroupBody: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    padding: 10,
    borderTop: "1px solid var(--k-border-soft)",
  },

  // --- Path editing ---
  // No border or background of its own: the enclosing group already frames it.
  pathEditor: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    maxHeight: 220,
    overflowY: "auto",
  },
  pathSegment: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    padding: "4px 5px",
    borderRadius: "var(--k-radius)",
    border: "1px solid transparent",
  },
  pathSegmentActive: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    padding: "4px 5px",
    borderRadius: "var(--k-radius)",
    border: "1px solid var(--k-accent)",
    background: "var(--k-accent-glow)",
  },
  pathSegmentIndex: {
    width: 18,
    flexShrink: 0,
    fontSize: 10,
    textAlign: "right",
    color: "var(--k-text-faint)",
  },
  pathSegmentLetter: {
    width: 16,
    flexShrink: 0,
    fontFamily: "Consolas, monospace",
    fontSize: 12,
    fontWeight: 700,
    textAlign: "center",
    color: "var(--k-accent-bright)",
    cursor: "help",
  },
  pathSegmentFields: {
    display: "flex",
    flex: 1,
    minWidth: 0,
    flexWrap: "wrap",
    gap: 5,
  },
  pathField: { display: "flex", alignItems: "center", gap: 3 },
  pathFieldLabel: {
    fontFamily: "Consolas, monospace",
    fontSize: 10,
    color: "var(--k-text-faint)",
  },
  pathFieldInput: {
    width: 58,
    boxSizing: "border-box",
    padding: "3px 5px",
    fontFamily: "Consolas, monospace",
    fontSize: 11,
    borderRadius: 3,
    border: "1px solid var(--k-border-soft)",
    background: "var(--k-panel)",
    color: "var(--k-text)",
  },
  pathDeleteButton: {
    flexShrink: 0,
    padding: "2px 7px",
    fontSize: 11,
    lineHeight: 1.4,
  },
  // The badge image and the handle overlay share this box, so the overlay's
  // viewBox maps 1:1 onto the rendered artwork.
  pathHandleStage: {
    position: "relative",
    display: "inline-flex",
    maxWidth: "100%",
    maxHeight: "100%",
  },
  pathHandleImage: {
    display: "block",
    maxWidth: "100%",
    maxHeight: "100%",
    objectFit: "contain",
  },
  pathHandleOverlay: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    overflow: "visible",
  },

  // --- Source + actions ---
  playgroundSourceGroup: { marginTop: 14 },
  playgroundTextRow: {
    display: "flex",
    flexDirection: "column",
    gap: 5,
    fontSize: 13,
    color: "var(--k-text-dim)",
  },
  playgroundTextInput: {
    width: "100%",
    boxSizing: "border-box",
    resize: "vertical",
    padding: "7px 8px",
    fontFamily: "Consolas, monospace",
    fontSize: 11,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
    borderRadius: "var(--k-radius)",
    border: "1px solid var(--k-border-soft)",
    background: "var(--k-panel-solid)",
    color: "var(--k-text)",
  },
  playgroundCode: {
    width: "100%",
    height: 260,
    boxSizing: "border-box",
    resize: "vertical",
    padding: 10,
    fontFamily: "Consolas, monospace",
    fontSize: 12,
    whiteSpace: "pre",
    overflowWrap: "normal",
    overflowX: "auto",
    borderRadius: "var(--k-radius)",
    border: "1px solid var(--k-border-soft)",
    background: "var(--k-panel-solid)",
    color: "var(--k-text)",
  },
  playgroundActions: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
  },
  playgroundStatus: {
    marginLeft: "auto",
    fontSize: 13,
    color: "var(--k-text-faint)",
  },

  previewError: {
    color: "var(--k-err)",
    background: "rgba(248, 113, 113, 0.14)",
    border: "1px solid rgba(248, 113, 113, 0.35)",
    borderRadius: "var(--k-radius)",
    padding: 8,
    marginTop: 8,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
  },
};
