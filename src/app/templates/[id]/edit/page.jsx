import TemplateEditorPage from "@/components/TemplateEditor/TemplateEditorPage";

export default async function EditTemplatePage({ params }) {
  const { id } = await params;
  return <TemplateEditorPage id={id} />;
}
