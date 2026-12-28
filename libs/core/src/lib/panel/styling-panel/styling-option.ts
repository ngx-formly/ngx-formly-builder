import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { get } from 'lodash-es';
import { MatSelect } from '@angular/material/select';
import { MatOption } from '@angular/material/core';
import { CoreFieldService } from '../../config/core-field.service';
import { CoreFormService } from '../../editor/core-form.service';
import { FieldPropertyWrapper } from '../../properties/property-wrapper';
import { PropertyChange, PropertyChangeType } from '../../properties/types';
import { Breakpoint, ClassType, CORE_STYLES_CONFIG, StyleOptionConfig } from './types';
import {
  classTokens,
  findVariant,
  formatVariant,
  removeInvalidDependencies,
  removeOptionClasses,
  styleOptions,
} from './utils';

@Component({
  selector: 'core-styling-option',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatSelect, MatOption, FormsModule, FieldPropertyWrapper],
  template: `
    <core-field-property-wrapper
      [label]="option().name"
      [description]="option().description"
      [labelForId]="selectId"
      [isClearable]="true"
      (clear)="clear()"
    >
      <mat-select
        class="w-full"
        [id]="selectId"
        [aria-label]="option().name"
        [ngModel]="selectedVariant()"
        [attr.aria-describedby]="option().description ? selectId + '-description' : undefined"
        (selectionChange)="selectVariant($event.value)"
      >
        @for (option of variantOptions(); track $index) {
          <mat-option [value]="option.value">{{ option.label }}</mat-option>
        }
      </mat-select>
    </core-field-property-wrapper>
    @if (option().description) {
      <p
        class="mt-1 text-xs text-muted-color"
        [id]="selectId + '-description'"
      >
        {{ option().description }}
      </p>
    }
  `,
})
export class StylingOption {
  readonly option = input.required<StyleOptionConfig>();
  readonly breakpoint = input.required<Breakpoint>();
  readonly classType = input.required<ClassType>();
  fieldChange = output<PropertyChange>();

  formService = inject(CoreFormService);
  fieldService = inject(CoreFieldService);
  stylesConfig = inject(CORE_STYLES_CONFIG);

  activeField = this.formService.activeField;
  classNamePath = this.fieldService.classNamePath;
  fieldGroupClassNamePath = this.fieldService.fieldGroupClassNamePath;
  breakpointAffix = this.stylesConfig.breakpointAffix;
  selectId = `styling-option-select-${Math.random().toString(36).substring(2, 15)}`;

  readonly classPath = computed(() =>
    this.classType() === ClassType.CLASS_NAME ? this.classNamePath : this.fieldGroupClassNamePath,
  );
  readonly classValue = computed(() =>
    this.activeField()
      ? ((get(this.activeField(), this.classPath()) as string | null | undefined) ?? '')
      : '',
  );
  readonly selectedVariant = computed(() =>
    findVariant(this.classValue(), this.option(), this.breakpoint(), this.breakpointAffix),
  );
  readonly variantOptions = computed(() =>
    this.option().variants.map((value) => ({
      value,
      label: this.option().variantLabels?.[value] ?? value,
    })),
  );

  selectVariant(variant: string): void {
    if (variant && !this.option().variants.includes(variant)) {
      return;
    }
    const formattedVariant = variant
      ? formatVariant(variant, this.option(), this.breakpoint(), this.breakpointAffix)
      : '';
    const remaining = removeOptionClasses(
      this.classValue(),
      this.option(),
      this.breakpoint(),
      this.breakpointAffix,
      this.stylesConfig.breakpoints,
      styleOptions(this.formService.styles(), this.classType(), this.breakpoint()),
    );

    if (
      variant &&
      variant === this.selectedVariant() &&
      classTokens(this.classValue()).length - classTokens(remaining).length === 1
    ) {
      return;
    }

    const field = this.activeField();
    if (!field) {
      return;
    }

    const previous = {
      [ClassType.CLASS_NAME]: (get(field, this.classNamePath) as string | null | undefined) ?? '',
      [ClassType.FIELD_GROUP_CLASS_NAME]:
        (get(field, this.fieldGroupClassNamePath) as string | null | undefined) ?? '',
    };

    const result = removeInvalidDependencies(
      previous,
      {
        ...previous,
        [this.classType()]: [remaining, formattedVariant].filter((token) => !!token).join(' '),
      },
      this.formService.styles(),
    );

    const changes: PropertyChange[] = [];
    for (const classType of [
      this.classType(),
      this.classType() === ClassType.CLASS_NAME
        ? ClassType.FIELD_GROUP_CLASS_NAME
        : ClassType.CLASS_NAME,
    ]) {
      if (result[classType] === previous[classType]) {
        continue;
      }

      const path =
        classType === ClassType.CLASS_NAME ? this.classNamePath : this.fieldGroupClassNamePath;
      changes.push(
        result[classType]
          ? { type: PropertyChangeType.VALUE, path, value: result[classType] }
          : { type: PropertyChangeType.CLEAR, path },
      );
    }

    for (const change of changes) {
      this.fieldChange.emit(change);
    }
  }

  protected clear(): void {
    this.selectVariant('');
  }
}
