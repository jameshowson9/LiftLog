import { useId } from "react";

interface Option<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  legend: string;
  /** Hide the legend visually but keep it for screen readers. */
  hideLegend?: boolean;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: "small" | "normal";
}

/** A radio group drawn as a segmented control. */
export function Segmented<T extends string>({
  legend,
  hideLegend,
  options,
  value,
  onChange,
  size = "normal",
}: Props<T>) {
  const name = useId();
  return (
    <fieldset className={`segmented segmented-${size}`}>
      <legend className={hideLegend ? "visually-hidden" : "segmented-legend"}>{legend}</legend>
      <div className="segmented-track">
        {options.map((opt) => (
          <label key={opt.value} className="segmented-option">
            <input
              type="radio"
              name={name}
              value={opt.value}
              checked={value === opt.value}
              onChange={() => onChange(opt.value)}
            />
            <span>{opt.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
