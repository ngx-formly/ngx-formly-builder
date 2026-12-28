import {
  LAYOUT_ROW_CLASS,
  type StyleValue,
  type StyleValueList,
  type StyleValues,
} from '@ngx-formly/builder';
import {
  Breakpoint,
  BreakpointAffix,
  ClassType,
  StyleOptionCategory,
  StyleOptionConfig,
  StylesConfig,
} from './types';
import { formatVariant, styleClasses } from './utils';

// A whole class takes a breakpoint only in front, as in Tailwind's `sm:h-48`; not `p-md-3`.
const takesLists = (styles: StylesConfig) => styles.breakpointAffix === BreakpointAffix.PREFIX;

/** The styles config with the variants of tagged options replaced by the given lists. */
export function applyStyleValues(styles: StylesConfig, values: StyleValues): StylesConfig {
  if (!Object.keys(values).length || !takesLists(styles)) {
    return styles;
  }

  const apply = (categories: StyleOptionCategory[]) =>
    categories.map((category) => ({
      ...category,
      options: category.options.map((option) => {
        const list = option.valueList && values[option.valueList];
        return list ? withValues(option, list) : option;
      }),
    }));

  return {
    ...styles,
    className: apply(styles.className),
    fieldGroupClassName: apply(styles.fieldGroupClassName),
  };
}

/** The classes each list offers before users change it, read from its first tagged option. */
export function defaultStyleValues(styles: StylesConfig): StyleValues {
  const values: StyleValues = {};
  if (!takesLists(styles)) {
    return values;
  }

  const noBreakpoint = { name: '', description: '', value: '' };
  for (const category of [...styles.className, ...styles.fieldGroupClassName]) {
    for (const option of category.options) {
      const { valueList, variants, variantLabels } = option;
      if (valueList && !values[valueList]) {
        values[valueList] = variants.map((variant) => {
          const value = formatVariant(variant, option, noBreakpoint, styles.breakpointAffix);
          const label = variantLabels?.[variant];
          return label === undefined ? { value } : { value, label };
        });
      }
    }
  }

  return values;
}

function withValues(
  { value, ...option }: StyleOptionConfig,
  list: StyleValue[],
): StyleOptionConfig {
  return {
    ...option,
    classPrefix: value,
    variants: list.map((entry) => entry.value),
    variantLabels: Object.fromEntries(
      // An empty label would show a blank choice: the value is shown instead.
      list.flatMap((entry) => (entry.label ? [[entry.value, entry.label]] : [])),
    ),
  };
}

export const STYLE_VALUE_LIST_NAMES: Record<StyleValueList, string> = {
  height: 'Height',
  width: 'Width',
  margin: 'Margin',
  marginX: 'Margin Horizontal',
  marginY: 'Margin Vertical',
  marginTop: 'Margin Top',
  marginBottom: 'Margin Bottom',
  marginLeft: 'Margin Left',
  marginRight: 'Margin Right',
  gap: 'Gap',
  gapX: 'Gap Horizontal',
  gapY: 'Gap Vertical',
  padding: 'Padding',
  paddingX: 'Padding Horizontal',
  paddingY: 'Padding Vertical',
  paddingTop: 'Padding Top',
  paddingBottom: 'Padding Bottom',
  paddingLeft: 'Padding Left',
  paddingRight: 'Padding Right',
};

export class StyleClassConflictError extends Error {}

const reservedRowMessage = `"${LAYOUT_ROW_CLASS}" is reserved for layout rows.`;

/** Check list overrides against the other choices that write to the same class string. */
export function validateStyleValues(styles: StylesConfig, values: StyleValues): void {
  const effective = applyStyleValues(styles, values);
  if (effective === styles) return;

  const overridden = (option: StyleOptionConfig) => option.valueList && values[option.valueList];
  const name = (option: StyleOptionConfig, breakpoint?: Breakpoint) => {
    const label = option.valueList ? STYLE_VALUE_LIST_NAMES[option.valueList] : option.name;
    return breakpoint ? `${label} (${breakpoint.name})` : label;
  };
  for (const type of Object.values(ClassType)) {
    const owners = new Map<string, { option: StyleOptionConfig; breakpoint: Breakpoint }>();
    for (const { token, option, breakpoint } of styleClasses(effective, type)) {
      // A custom breakpoint prefix can turn an otherwise valid class into the row marker.
      if (token === LAYOUT_ROW_CLASS && overridden(option)) {
        throw new StyleClassConflictError(reservedRowMessage);
      }
      const other = owners.get(token);
      if (other && (overridden(other.option) || overridden(option))) {
        const acrossBreakpoints = other.breakpoint !== breakpoint;
        const first = name(other.option, acrossBreakpoints ? other.breakpoint : undefined);
        const second = name(option, acrossBreakpoints ? breakpoint : undefined);
        throw new StyleClassConflictError(`"${token}" is offered by both ${first} and ${second}.`);
      }
      owners.set(token, { option, breakpoint });
    }
  }
}

/** Trimmed classes without empty labels, or the first problem found, for users to fix. */
export function cleanStyleValues(values: StyleValues): StyleValues | string {
  const clean: StyleValues = {};
  for (const [list, entries] of Object.entries(values) as [StyleValueList, StyleValue[]][]) {
    const name = STYLE_VALUE_LIST_NAMES[list];
    const seen = new Set<string>();
    clean[list] = [];
    for (const entry of entries) {
      const value = entry.value.trim();
      const label = entry.label?.trim();
      if (!value) {
        return `${name}: enter a class in every row.`;
      }

      if (!/^[^\s:]+$/.test(value)) {
        return `${name}: "${value}" cannot contain spaces or ":".`;
      }

      if (value === LAYOUT_ROW_CLASS) {
        return reservedRowMessage;
      }

      if (seen.has(value)) {
        return `${name}: "${value}" is listed twice.`;
      }

      seen.add(value);
      clean[list].push(label ? { value, label } : { value });
    }
  }

  return clean;
}
