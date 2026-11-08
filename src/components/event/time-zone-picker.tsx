"use client";

import { useMemo } from "react";
import { cn } from "@/lib/cn";
import { timeZoneOptions } from "@/lib/time-zones";
import { GlobeIcon } from "../icons";
import { Select } from "../ui/field";

type TimeZonePickerProps = {
  id: string;
  value: string;
  onChange: (zone: string) => void;
  className?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
};

/** Native select of every IANA zone, labelled with its current offset. */
export function TimeZoneSelect({ id, value, onChange, className, ...aria }: TimeZonePickerProps) {
  const options = useMemo(() => timeZoneOptions(value), [value]);

  return (
    <Select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={className} {...aria}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </Select>
  );
}

/** "Showing times in …" control for viewers, with a reset back to the detected zone. */
export function ViewerZonePicker({
  value,
  detected,
  onChange,
  className,
}: {
  value: string;
  detected: string | null;
  onChange: (zone: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1.5", className)}>
      <label htmlFor="viewer-zone" className="inline-flex items-center gap-1.5 text-sm font-medium">
        <GlobeIcon className="size-4 text-primary" />
        Showing times in
      </label>
      <TimeZoneSelect id="viewer-zone" value={value} onChange={onChange} className="h-9 w-auto max-w-full min-w-0 text-sm sm:max-w-80" />
      {detected && detected !== value && (
        <button type="button" onClick={() => onChange(detected)} className="cursor-pointer text-sm font-medium text-primary underline-offset-4 hover:underline">
          Use my zone
        </button>
      )}
    </div>
  );
}
