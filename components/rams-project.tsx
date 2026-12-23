import { Building2 } from "lucide-react";
import { type Rams, getSite, templates, draftText } from "@/lib/store";
import { categoryOf, sectionKeys } from "@/lib/rams";
import { Field, ProjectPicker } from "./ui";

export default function RamsProject({
  doc,
  locked,
  update,
  generating = false,
  error,
}: {
  doc: Rams;
  locked: boolean;
  update: (patch: Partial<Rams>) => void;
  generating?: boolean;
  error?: boolean;
}) {
  const site = getSite(doc.site);
  const label = generating ? "Work activity" : "Document title";
  function changeSite(id: string) {
    const index = templates.findIndex(([name]) => name === categoryOf(doc));
    const preset = index >= 0 ? draftText(index, site, templates[index][0]) : undefined;
    if (preset && sectionKeys.every((key) => doc[key] === preset[key])) {
      update({ site: id, ...draftText(index, getSite(id), templates[index][0]) });
    } else update({ site: id });
  }
  return (
    <div className="card rm-block">
      <h2>
        <Building2 />
        Project & activity
      </h2>
      <div className="formgrid">
        <ProjectPicker site={site} locked={locked} onChange={changeSite} />
        <Field label={label}>
          <input
            id="rm-title"
            value={doc.title}
            required
            aria-invalid={!!error}
            onChange={(e) => update({ title: e.target.value })}
            maxLength={150}
            placeholder="e.g. Reception refurbishment"
          />
          {error && (
            <span className="late" role="alert">
              Enter a {generating ? "work activity" : "document title"}.
            </span>
          )}
        </Field>
        <Field label="Work category">
          <select
            value={categoryOf(doc)}
            onChange={(e) => {
              const category = e.target.value;
              update({
                category,
                ...(generating && (!doc.title || templates.some((t) => t[0] === doc.title))
                  ? { title: category === "General works" ? "" : category }
                  : {}),
              });
            }}
          >
            <option>General works</option>
            {templates.map(([name]) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </Field>
        <Field label="Contractor (optional)">
          <input
            value={doc.contractor}
            onChange={(e) => update({ contractor: e.target.value })}
            placeholder="Company or trade"
            maxLength={120}
          />
        </Field>
      </div>
    </div>
  );
}
