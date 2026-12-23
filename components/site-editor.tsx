"use client";

import { useState } from "react";
import { ArrowLeft, Building2, CalendarDays, MapPin, Save } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useStore, Site, day, update } from "@/lib/store";
import { siteForm, SiteFields, sitePin } from "@/lib/sites";
import { Card, Field, ImageInput, go, toast } from "./ui";
import { LocationPicker } from "./site-map";

export default function SiteEditor({ original, copy = false }: { original?: Site; copy?: boolean }) {
  const { sites, patch } = useStore();
  const editing = original && !copy;
  const id = editing ? original.id : "S" + (100 + sites.length);
  const back = original ? "/sites/" + original.id : "/sites";
  const [photo, setPhoto] = useState(original?.photo || "");
  const [pin, setPin] = useState(() => original && sitePin(original));
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<SiteFields>({
    resolver: zodResolver(siteForm),
    defaultValues: {
      ...original,
      name: copy ? original?.name + " (copy)" : (original?.name ?? ""),
      ref: editing ? original.ref : "PRJ-" + (2401 + sites.length),
      start: original?.start ?? day(),
      end: original?.end ?? day(180),
      progress: editing ? original.progress : 0,
      team: editing ? original.team : "",
      postcode: original?.postcode ?? "",
    },
  });
  const save = handleSubmit((values) => {
    if (sites.some((s) => s.ref.toLowerCase() === values.ref.toLowerCase() && s.id !== id)) {
      setError("ref", { message: "Use a unique project number." }, { shouldFocus: true });
      return;
    }
    const site: Site = {
      ...values,
      id,
      photo,
      team: values.team ?? "",
      archived: editing ? original.archived : false,
      art: original?.art ?? sites.length % 5,
      ...pin,
    };
    patch(
      { sites: update(sites, site), scope: "" },
      { site: id, text: editing ? "Site updated" : "Site created", path: "/sites/" + id },
    );
    go("/sites/" + id);
    toast("Site saved");
  });
  function input(k: keyof SiteFields, label: string, placeholder = "", full = false) {
    const date = k === "start" || k === "end";
    return (
      <Field label={label} full={full}>
        <input
          type={date ? "date" : "text"}
          placeholder={placeholder}
          aria-invalid={!!errors[k]}
          aria-required={k !== "team"}
          {...register(k)}
        />
        {errors[k] && (
          <small role="alert" className="late">
            {errors[k]?.message}
          </small>
        )}
      </Field>
    );
  }
  const progress = Math.max(0, Math.min(100, watch("progress") || 0));
  return (
    <form className="site-editor" onSubmit={save} noValidate>
      <header className="pagehead">
        <div className="row">
          <button type="button" className="btn back-site" aria-label="Back" onClick={() => go(back)}>
            <ArrowLeft />
          </button>
          <h1>{copy ? "Duplicate site" : editing ? "Edit site" : "Add site"}</h1>
        </div>
        <div className="actions">
          <button type="button" className="btn" onClick={() => go(back)}>
            Cancel
          </button>
          <button type="submit" className="btn primary">
            <Save /> Save site
          </button>
        </div>
      </header>
      <div className="site-editor-panels">
        <Card
          className="project-fields"
          title={
            <>
              <span className="tile pink">
                <Building2 />
              </span>{" "}
              Project details
            </>
          }
        >
          <div className="formgrid">
            {input("name", "Site name", "e.g. Riverside Heights", true)}
            {input("ref", "Project number")}
            {input("lead", "Site manager", "Full name")}
            {editing && input("team", "Assigned personnel", "Names (optional)", true)}
          </div>
          <div className="formgrid site-dates">
            <h3 className="full">
              <CalendarDays /> Project timeline
            </h3>
            {input("start", "Start date")}
            {input("end", "Completion date")}
            <div className="project-percentage full">
              <label htmlFor="project-percent">Project progress</label>
              <input
                type="range"
                aria-label="Adjust progress"
                min="0"
                max="100"
                value={progress}
                style={{
                  background: `linear-gradient(90deg, var(--chart) ${progress}%, var(--line) ${progress}%)`,
                }}
                onChange={(e) => setValue("progress", e.target.valueAsNumber, { shouldValidate: true })}
              />
              <span>
                <input
                  id="project-percent"
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  aria-invalid={!!errors.progress}
                  {...register("progress", { valueAsNumber: true })}
                />
                %
              </span>
              {errors.progress && (
                <small className="late full" role="alert">
                  Enter a value from 0 to 100.
                </small>
              )}
            </div>
          </div>
          <div className="project-photo">
            <div>
              Site photo <small>(optional)</small>
            </div>
            <ImageInput label="Upload site photo" value={photo} set={setPhoto} />
          </div>
        </Card>
        <Card
          className="site-location"
          title={
            <>
              <span className="tile pink">
                <MapPin />
              </span>{" "}
              Site location
            </>
          }
        >
          <div className="formgrid">
            {input("address", "Street address", "Building number and street", true)}
            {input("city", "Town or city", "e.g. London")}
            {input("postcode", "Postcode", "e.g. SW1A 1AA")}
          </div>
          <LocationPicker pin={pin} onChange={setPin} postcode={watch("postcode")} />
        </Card>
      </div>
    </form>
  );
}
