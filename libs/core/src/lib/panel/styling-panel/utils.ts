import { LAYOUT_ROW_CLASS } from '@ngx-formly/builder';
import { Breakpoint, BreakpointAffix, ClassType, StyleOptionConfig, StylesConfig } from './types';

/** A class such as "constructor" only has a label if the catalogue defines one. */
export const variantLabel = ({ variantLabels }: StyleOptionConfig, variant: string) =>
  variantLabels && Object.hasOwn(variantLabels, variant) ? variantLabels[variant] : undefined;

export const formatVariant = (
  variant: string,
  option: StyleOptionConfig,
  bp: Breakpoint,
  bpAffix: BreakpointAffix,
) => {
  const optionValue = `${option.value ? `${option.value}-` : ''}`;
  switch (bpAffix) {
    case BreakpointAffix.PREFIX:
      // Leading HTML whitespace is outside the class read back by findVariant.
      return `${bp.value.replace(/^[\t\n\f\r ]+/, '')}${optionValue}${variant}`;
    case BreakpointAffix.INFIX:
      return `${optionValue}${bp.value ? `${bp.value}-` : ''}${variant}`;
    case BreakpointAffix.SUFFIX:
      return `${optionValue}${variant}${bp.value}`;
  }
};

export const findVariant = (
  source: string,
  option: StyleOptionConfig,
  bp: Breakpoint,
  bpAffix: BreakpointAffix,
) => {
  const variants = new Map(
    option.variants.map((variant) => [formatVariant(variant, option, bp, bpAffix), variant]),
  );
  for (const token of classTokens(source)) {
    if (variants.has(token)) {
      return variants.get(token);
    }
  }
  return undefined;
};

export const classTokens = (source: string): string[] =>
  source.split(/[\t\n\f\r ]+/).filter((token) => token.length > 0);

export const hasClass = (source: string, value: string): boolean =>
  classTokens(source).includes(value);

/** All breakpoints on a tab write their formatted classes to the same property. */
export function* styleClasses(config: StylesConfig, classType: ClassType) {
  for (const breakpoint of config.breakpoints) {
    for (const option of styleOptions(config, classType, breakpoint)) {
      for (const variant of option.variants) {
        const formatted = formatVariant(variant, option, breakpoint, config.breakpointAffix);
        for (const token of classTokens(formatted)) {
          yield { token, option, breakpoint };
        }
      }
    }
  }
}

/** Remove this selection and any unclaimed classes left behind by an earlier list. */
export const removeOptionClasses = (
  source: string,
  option: StyleOptionConfig,
  bp: Breakpoint,
  config: StylesConfig,
  classType: ClassType,
): string => {
  const classes = new Set(
    option.variants.map((variant) => formatVariant(variant, option, bp, config.breakpointAffix)),
  );
  const prefix = option.valueList && (option.classPrefix ?? option.value);
  const prefixed = { ...option, value: prefix };
  const builtFor = (token: string, breakpoint: Breakpoint) =>
    isClassOf(token, prefixed, breakpoint, config.breakpointAffix);
  const mightBeStale = (token: string) =>
    !!prefix &&
    !classes.has(token) &&
    builtFor(token, bp) &&
    !config.breakpoints.some((other) => other.value !== bp.value && builtFor(token, other));

  const tokens = classTokens(source);
  const stale = new Set(tokens.filter(mightBeStale));
  if (stale.size) {
    // Default Gap can offer sm-p-4 even when SM Padding no longer offers p-4.
    for (const other of styleClasses(config, classType)) {
      if (other.option.valueList === option.valueList && other.breakpoint.value === bp.value)
        continue;
      stale.delete(other.token);
      if (!stale.size) break;
    }
  }
  // A custom prefix such as "formly-builder" can also match the structural row marker.
  const remaining = tokens.filter(
    (token) => token === LAYOUT_ROW_CLASS || (!classes.has(token) && !stale.has(token)),
  );
  return remaining.length === tokens.length ? source : remaining.join(' ');
};

/** Whether the token is this option's class at this breakpoint for a value without a dash. */
const isClassOf = (
  token: string,
  option: StyleOptionConfig,
  bp: Breakpoint,
  bpAffix: BreakpointAffix,
): boolean => {
  const [before, after] = formatVariant('\0', option, bp, bpAffix).split('\0');
  const value = token.slice(before.length, token.length - after.length);
  return (
    token.length > before.length + after.length &&
    token.startsWith(before) &&
    token.endsWith(after) &&
    /^[^\s:]+$/.test(value) &&
    // A dash outside brackets means another option with a longer prefix, such as `gap-x-4`.
    !value.replace(/\[[^\]]*\]/g, '').includes('-')
  );
};

const styleOptions = (
  config: StylesConfig,
  classType: ClassType,
  breakpoint: Breakpoint,
): StyleOptionConfig[] =>
  config[classType]
    .flatMap((category) => category.options)
    .filter((option) => !breakpoint.value || option.hasBreakpoints);

export const removeInvalidDependencies = (
  previous: Record<ClassType, string>,
  candidate: Record<ClassType, string>,
  config: StylesConfig,
): Record<ClassType, string> => {
  const result = { ...candidate };
  let changed: boolean;
  do {
    changed = false;
    for (const classType of [ClassType.CLASS_NAME, ClassType.FIELD_GROUP_CLASS_NAME]) {
      for (const breakpoint of config.breakpoints) {
        const options = styleOptions(config, classType, breakpoint);
        for (const option of options) {
          const dependency = option.dependsOn;
          if (
            !dependency ||
            !hasClass(previous[dependency.type], dependency.value) ||
            hasClass(result[dependency.type], dependency.value)
          ) {
            continue;
          }
          const cleaned = removeOptionClasses(
            result[classType],
            option,
            breakpoint,
            config,
            classType,
          );
          if (cleaned !== result[classType]) {
            result[classType] = cleaned;
            changed = true;
          }
        }
      }
    }
  } while (changed);
  return result;
};
