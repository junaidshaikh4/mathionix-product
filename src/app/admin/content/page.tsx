import { StateForm } from "@/components/admin/StateForm";
import { CONTENT_FIELDS, getContent } from "@/lib/content";
import { requireAdmin } from "@/lib/session";
import { saveContentAction } from "../actions";

export const metadata = { title: "Website content" };

export default async function Content() {
  await requireAdmin("content");
  const c = await getContent();
  const groups = [...new Set(CONTENT_FIELDS.map((f) => f.group))];
  return (
    <>
      <h1>Website content</h1>
      <StateForm action={saveContentAction} submit="Save content">
        {groups.map((g) => (
          <fieldset key={g}><legend>{g}</legend>
            {CONTENT_FIELDS.filter((f) => f.group === g).map((f) => (
              <div className="field" key={f.key}>
                <label htmlFor={f.key}>{f.label}</label>
                {f.kind === "textarea" ? <textarea id={f.key} name={f.key} rows={3} maxLength={f.max} defaultValue={c[f.key]} /> : <input id={f.key} name={f.key} maxLength={f.max} defaultValue={c[f.key]} />}
              </div>
            ))}
          </fieldset>
        ))}
      </StateForm>
    </>
  );
}
