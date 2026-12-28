import { InjectionToken } from '@angular/core';
import type { StyleValueList } from '@ngx-formly/builder';

export enum ClassType {
  CLASS_NAME = 'className',
  FIELD_GROUP_CLASS_NAME = 'fieldGroupClassName',
}

export enum BreakpointAffix {
  PREFIX = 'prefix',
  INFIX = 'infix',
  SUFFIX = 'suffix',
}

export interface StyleDependency {
  type: ClassType;
  value: string;
}

export interface StyleOptionConfig {
  name: string;
  /** Explains the option without changing its generated classes. */
  description?: string;
  value?: string;
  variants: string[];
  /**
   * Takes its variants (whole classes) and labels from this list of the builder settings when the
   * list is set. One option per list, since the classes include the prefix. Only for configs
   * whose breakpoints are prefixes, such as Tailwind's `sm:`.
   */
  valueList?: StyleValueList;
  /**
   * Set when a value list replaced the variants: classes this prefix builds, such as `h-4` for
   * `h`, are replaced when a value is picked.
   */
  classPrefix?: string;
  /** Display labels keyed by variant; omitted labels fall back to the variant. */
  variantLabels?: Record<string, string>;
  hasBreakpoints?: boolean;
  spanWidth?: boolean;
  dependsOn?: StyleDependency;
  dependsOnParent?: StyleDependency;
}

export interface StylesConfig {
  /** Name displayed in Builder settings. */
  label?: string;
  breakpointAffix: BreakpointAffix;
  breakpoints: Breakpoint[];
  className: StyleOptionCategory[];
  fieldGroupClassName: StyleOptionCategory[];
}

export interface StyleOptionCategory {
  name: string;
  options: StyleOptionConfig[];
}

export interface Breakpoint {
  name: string;
  description: string;
  value: string;
}

export const CORE_STYLES_CONFIG = new InjectionToken<StylesConfig>('CORE_STYLES_CONFIG ');
